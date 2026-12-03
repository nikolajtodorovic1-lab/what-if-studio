"""What If Studio — voiceover: one audio clip per spoken line, with word timings.

  tts.py <story_dir> [--engine kokoro|sapi] [--force] [--no-align]

* kokoro (default): Kokoro-82M through kokoro-onnx, fully local and free. Voices: am_michael, am_adam, am_eric,
  am_liam, am_onyx, am_puck, am_fenrir, bm_george, bm_lewis, bm_daniel, bm_fable, af_heart, af_bella, af_nicole,
  af_sarah, bf_emma, bf_isabella, bf_alice ... (narrator and per-character voices are set in config/story/character).
* sapi: the Windows built-in voices (System.Speech) - no download at all; word timings come straight from the engine.
Word timings for Kokoro clips come from NVIDIA Parakeet (sherpa-onnx), the same aligner the stick-figure engine uses,
matched back to the script words. Without the aligner they are estimated from syllables (good enough for lip flaps).
Every clip is cached in audio/clips/<hash>.wav (+ .words.json), keyed by text + voice + speed + engine, so editing
one line re-voices only that line.
"""
import json, os, re, sys, glob, subprocess, difflib, tempfile, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common, timeline

SR_OUT = 24000


def trim(samples, sr, thr=0.008):
    import numpy as np
    a = np.abs(samples)
    idx = np.where(a > thr)[0]
    if not len(idx):
        return samples
    return samples[max(0, idx[0] - int(.03 * sr)): idx[-1] + int(.08 * sr)]


class Kokoro:
    def __init__(self):
        from kokoro_onnx import Kokoro as K
        m = common.models_dir()
        model, voices = os.path.join(m, 'kokoro-v1.0.onnx'), os.path.join(m, 'voices-v1.0.bin')
        if not (os.path.exists(model) and os.path.exists(voices)):
            raise SystemExit(f'Kokoro model missing in {m}: run install.ps1 (it downloads ~350 MB once)')
        kw = {}
        try:
            from kokoro_onnx import EspeakConfig
            import espeakng_loader
            data = espeakng_loader.get_data_path()
            if len(data) > 100:      # espeak-ng fails on long data paths: use a short copy
                short = os.path.join(tempfile.gettempdir(), 'kokoro-espeak-ng-data')
                if not os.path.exists(os.path.join(short, 'phontab')):
                    shutil.rmtree(short, ignore_errors=True); shutil.copytree(data, short)
                data = short
            kw['espeak_config'] = EspeakConfig(lib_path=espeakng_loader.get_library_path(), data_path=data)
        except Exception:
            pass
        self.k = K(model, voices, **kw)
        self.voices = set(self.k.get_voices())

    def say(self, text, voice, speed, lang, out_wav):
        import soundfile as sf
        if voice not in self.voices:
            print(f'  voice "{voice}" not in Kokoro, using am_michael')
            voice = 'am_michael'
        samples, sr = self.k.create(text, voice=voice, speed=speed, lang=lang)
        samples = trim(samples, sr)
        sf.write(out_wav, samples, sr)
        return len(samples) / sr, None


class Sapi:
    """Windows System.Speech through PowerShell; returns exact word boundaries."""
    PS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sapi_tts.ps1')

    def say(self, text, voice, speed, lang, out_wav):
        tf = out_wav + '.txt'
        open(tf, 'w', encoding='utf8').write(text)
        js = out_wav + '.sapi.json'
        rate = int(round((speed - 1.0) * 10))
        r = subprocess.run(['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', self.PS, tf, out_wav, js, voice or '', str(rate)], capture_output=True, text=True)
        os.remove(tf)
        if r.returncode != 0 or not os.path.exists(js):
            raise RuntimeError('SAPI failed: ' + (r.stderr or r.stdout)[-400:])
        info = json.load(open(js, encoding='utf-8-sig'))  # Windows PowerShell 5.1 writes a BOM; os.remove(js)
        words = [{'w': w['w'], 's': round(w['s'], 3), 'e': round(w['e'], 3)} for w in info['words']]
        return info['dur'], words


_rec = None


def recognizer():
    global _rec
    if _rec is None:
        import sherpa_onnx
        d = glob.glob(os.path.join(common.models_dir(), 'sherpa-onnx-nemo-parakeet*'))
        if not d:
            return None
        d = d[0]
        _rec = sherpa_onnx.OfflineRecognizer.from_transducer(encoder=f'{d}/encoder.int8.onnx', decoder=f'{d}/decoder.int8.onnx', joiner=f'{d}/joiner.int8.onnx', tokens=f'{d}/tokens.txt', model_type='nemo_transducer')
    return _rec


def align(wav, text):
    """word timings for one clip: Parakeet hears the words, difflib maps them onto the script (kit/words.py method)"""
    import numpy as np, soundfile as sf
    rec = recognizer()
    a, sr = sf.read(wav, dtype='float32')
    if a.ndim > 1:
        a = a.mean(1)
    dur = len(a) / sr
    if rec is None:
        return timeline.estimate_words(text, dur)[0], 'estimated'
    if sr != 16000:
        n = int(len(a) * 16000 / sr); a = np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype(np.float32); sr = 16000
    s = rec.create_stream(); s.accept_waveform(sr, a); rec.decode_stream(s); r = s.result
    heard = []
    for tok, ts in zip(r.tokens, r.timestamps):
        if tok.startswith((' ', '▁')) or not heard:
            heard.append([tok.strip(' ▁'), float(ts)])
        else:
            heard[-1][0] += tok
    heard = [h for h in heard if h[0]]
    sw = text.split()
    nm = lambda w: re.sub(r'[^a-z0-9]', '', w.lower())
    sm = difflib.SequenceMatcher(a=[nm(w) for w in sw], b=[nm(h[0]) for h in heard], autojunk=False)
    start = [None] * len(sw)
    matched = 0
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            start[blk.a + k] = heard[blk.b + k][1]; matched += 1
    if matched < max(1, len(sw) * .35):            # recogniser lost: fall back to an even spread
        return timeline.estimate_words(text, dur)[0], 'estimated'
    for i in range(len(sw)):
        if start[i] is None:
            lo = next((j for j in range(i - 1, -1, -1) if start[j] is not None), None)
            hi = next((j for j in range(i + 1, len(sw)) if start[j] is not None), None)
            if lo is not None and hi is not None:
                start[i] = start[lo] + (start[hi] - start[lo]) * (i - lo) / (hi - lo)
            elif lo is not None:
                start[i] = min(dur - .05, start[lo] + .25)
            else:
                start[i] = 0.0
    out = []
    for i, w in enumerate(sw):
        e = start[i + 1] if i + 1 < len(sw) else dur
        out.append({'w': w, 's': round(start[i], 3), 'e': round(max(start[i] + .06, min(e, start[i] + 1.2) - .02), 3)})
    return out, f'parakeet {matched}/{len(sw)}'


def run(story_dir, engine=None, force=False, do_align=True):
    story = json.load(open(os.path.join(story_dir, 'story.json'), encoding='utf8'))
    cfg = common.config()
    v = dict(cfg['voice']); v.update(story.get('voice') or {})
    engine = engine or v.get('engine', 'kokoro')
    speed, lang = float(v.get('speed', 1.0)), v.get('lang', 'en-us')
    chars = story.get('cast') or {}
    clips_dir = os.path.join(story_dir, 'audio', 'clips'); os.makedirs(clips_dir, exist_ok=True)
    mpath = os.path.join(story_dir, 'audio', 'manifest.json')
    manifest = json.load(open(mpath, encoding='utf8')) if os.path.exists(mpath) else {}
    tts = None
    todo, total = [], 0
    for sc in story['scenes']:
        for sg in timeline.segments_of(sc):
            total += 1
            voice = timeline.voice_for(sg, story, chars)
            if engine == 'sapi' and not str(voice).lower().startswith('microsoft'):
                voice = v.get('sapi_voice', '')
            key = timeline.clip_key(sg['text'], timeline.voice_for(sg, story, chars), speed, v.get('engine', 'kokoro'))
            wav = os.path.join(clips_dir, key + '.wav')
            if not force and key in manifest and os.path.exists(wav):
                continue
            todo.append((key, sg['text'], voice, wav))
    print(f'voice: {engine}, {total} lines, {len(todo)} to synthesise, {total - len(todo)} cached')
    for n, (key, text, voice, wav) in enumerate(todo, 1):
        if tts is None:
            tts = Kokoro() if engine == 'kokoro' else Sapi()
        dur, words = tts.say(text, voice, speed, lang, wav)
        how = 'engine'
        if words is None:
            words, how = align(wav, text) if do_align else (timeline.estimate_words(text, dur)[0], 'estimated')
        manifest[key] = {'file': os.path.relpath(wav, story_dir).replace('\\', '/'), 'dur': round(dur, 3), 'words': words, 'voice': voice, 'text': text, 'engine': engine, 'timing': how}
        print(f'  [{n}/{len(todo)}] {dur:5.2f}s {voice:<11} {how:<16} {text[:70]}')
        if n % 10 == 0:
            json.dump(manifest, open(mpath, 'w', encoding='utf8'), indent=0)
    json.dump(manifest, open(mpath, 'w', encoding='utf8'), indent=0)
    return manifest


if __name__ == '__main__':
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument('story_dir'); ap.add_argument('--engine'); ap.add_argument('--force', action='store_true'); ap.add_argument('--no-align', action='store_true')
    a = ap.parse_args()
    run(a.story_dir, a.engine, a.force, not a.no_align)
