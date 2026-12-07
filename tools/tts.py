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
        samples, sr = self.k.create(spoken(text)[0], voice=voice, speed=speed, lang=lang)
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


# ---------- numbers: the voice gets words ("89,000" -> "eighty-nine thousand"), the captions keep the digits ----------
_ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
_BIG = [(10 ** 12, 'trillion'), (10 ** 9, 'billion'), (10 ** 6, 'million'), (1000, 'thousand')]
_ORD = {'one': 'first', 'two': 'second', 'three': 'third', 'five': 'fifth', 'eight': 'eighth', 'nine': 'ninth', 'twelve': 'twelfth'}
_SCALE = {'k': 'thousand', 'm': 'million', 'b': 'billion', 'bn': 'billion', 't': 'trillion'}


def say_int(n):
    if n < 0: return 'minus ' + say_int(-n)
    if n < 20: return _ONES[n]
    if n < 100: return _TENS[n // 10] + ('-' + _ONES[n % 10] if n % 10 else '')
    if n < 1000: return _ONES[n // 100] + ' hundred' + (' ' + say_int(n % 100) if n % 100 else '')
    for v, name in _BIG:
        if n >= v: return say_int(n // v) + ' ' + name + (' ' + say_int(n % v) if n % v else '')


def say_year(n):
    if 2000 <= n < 2010: return say_int(n)
    hi, lo = divmod(n, 100)
    return say_int(hi) + (' hundred' if lo == 0 else ' oh ' + _ONES[lo] if lo < 10 else ' ' + say_int(lo))


def say_number(s, year_ok=True):
    """'89,000' 'eighty-nine thousand' | '3.5' 'three point five' | '1964' 'nineteen sixty-four' | '1st' 'first'"""
    m = re.fullmatch(r'(\d+)(st|nd|rd|th)', s)
    if m:
        w = say_int(int(m.group(1))); last = re.split(r'[ -]', w)[-1]
        o = _ORD.get(last) or (last[:-1] + 'ieth' if last.endswith('y') else last + 'th')
        return w[:len(w) - len(last)] + o
    if re.fullmatch(r'\d{4}', s) and year_ok and 1100 <= int(s) <= 2099: return say_year(int(s))
    if re.fullmatch(r'\d{1,3}(,\d{3})+|\d+', s): return say_int(int(s.replace(',', '')))
    m = re.fullmatch(r'(\d[\d,]*)\.(\d+)', s)
    if m: return say_int(int(m.group(1).replace(',', ''))) + ' point ' + ' '.join(_ONES[int(d)] for d in m.group(2))
    return None


def spoken_word(tok):
    """one script word -> what the voice should say (often the same word)"""
    m = re.fullmatch(r'([^\w]*)(\d{1,2}):(\d{2})([^\w]*)', tok)          # clock times: 3:13 -> three thirteen, 3:05 -> three oh five
    if m:
        h, mi = int(m.group(2)), int(m.group(3))
        w = say_int(h) + (" o'clock" if mi == 0 else ' oh ' + _ONES[mi] if mi < 10 else ' ' + say_int(mi))
        return m.group(1) + w + m.group(4)
    m = re.fullmatch(r'([^\w$£€]*)([$£€]?)(\d[\d,.]*\d|\d)(st|nd|rd|th|%|k|m|b|bn|t|s)?([^\w]*)', tok, re.I)
    if not m: return tok
    pre, cur, num, suf, post = m.groups(); suf = (suf or '').lower()
    trail = ''
    while num and num[-1] in ',.': trail = num[-1] + trail; num = num[:-1]
    w = say_number(num + suf if suf in ('st', 'nd', 'rd', 'th') else num, year_ok=not cur and suf not in _SCALE and suf != '%')
    if w is None: return tok
    if suf in _SCALE: w += ' ' + _SCALE[suf]
    elif suf == '%': w += ' percent'
    elif suf == 's': w = (w[:-1] + 'ies') if w.endswith('y') else w + 's'      # 1960s, 90s
    if cur: w += {'$': ' dollars', '£': ' pounds', '€': ' euros'}[cur]
    return pre + w + trail + post


def spoken(text):
    """the line as the voice says it, and for each script word how many spoken words it became"""
    toks = text.split(); outs = [spoken_word(t) for t in toks]
    return ' '.join(outs), [len(o.split()) for o in outs]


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
    heard = [[x, h[1]] for h in heard if h[0] for x in spoken_word(h[0]).split()]   # the recogniser writes digits: spell them the same way
    script_words = text.split(); say, counts = spoken(text)
    sw = say.split()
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
    first, k = [], 0                                 # script word i starts where its first spoken word starts
    for c in counts: first.append(k); k += max(1, c)
    out = []
    for i, w in enumerate(script_words):
        s0 = start[first[i]]; nxt = start[first[i + 1]] if i + 1 < len(script_words) else dur
        cap = 1.2 * max(1, counts[i])
        out.append({'w': w, 's': round(s0, 3), 'e': round(max(s0 + .06, min(nxt, s0 + cap) - .02), 3)})
    return out, f'parakeet {matched}/{len(sw)}'


def is_ref(v):
    return isinstance(v, str) and v.lower().endswith(('.wav', '.mp3', '.flac', '.ogg', '.m4a'))


def chatterbox_ref(voice, kind, story_dir):
    """the reference clip Chatterbox copies: None = its own default voice (the narrator), a file the script names
    (`voice: me.wav`), or for characters a short clip of their Kokoro voice so each character sounds different"""
    if is_ref(voice):
        for base in (story_dir, common.ROOT, ''):
            p = os.path.join(base, voice) if base else voice
            if os.path.exists(p): return os.path.abspath(p)
        raise SystemExit(f'voice file not found: {voice}')
    if kind == 'narration' or not voice: return None
    d = os.path.join(common.home(), 'voices'); os.makedirs(d, exist_ok=True)
    p = os.path.join(d, f'kokoro_{voice}.wav')
    if not os.path.exists(p):
        import soundfile as sf
        k = Kokoro(); v = voice if voice in k.voices else 'am_adam'
        a, sr = k.k.create('Hello there. I have been waiting for you all day, and honestly, I have so much to tell you about what happened this morning.', voice=v, speed=1.0, lang='en-gb' if v[:1] == 'b' else 'en-us')
        sf.write(p, a, sr)
    return p


def tempo(src, dst, speed):
    """trim the silence and change the speed without changing the pitch (Chatterbox has no speed control)"""
    import soundfile as sf
    a, sr = sf.read(src, dtype='float32'); a = trim(a, sr)
    if abs(speed - 1) < .005:
        sf.write(dst, a, sr); return len(a) / sr
    tmp = dst + '.tmp.wav'; sf.write(tmp, a, sr)
    common.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-filter:a', f'atempo={speed:.4f}', dst]); os.remove(tmp)
    return sf.info(dst).duration


def chatterbox_batch(items, v, clips_dir):
    """items: [(raw_wav, text, ref)] -> raw clips. A take is made again with another seed (up to `retries` takes) when
    the recogniser does not hear it right, or when its pitch is far from that voice's usual pitch (Chatterbox now and
    then speaks a line as a different-sounding person); the best take wins."""
    import math
    py = common.chatterbox_python()
    worker = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'chatterbox_worker.py')
    best, target = {}, {}
    pending = list(items)
    tol = float(v.get('pitch_tolerance', .16))           # |ln(f0 / usual)|: .16 = about 17 % off
    def good(raw, sc, f0, ref):
        t = target.get(ref)
        return sc >= .92 and (not t or not f0 or abs(math.log(f0 / t)) <= tol)
    def rank(raw, sc, f0, ref):
        t = target.get(ref); off = abs(math.log(f0 / t)) if t and f0 else 0
        return (sc >= .92) + (off <= tol) - off * .5 + sc * .3
    for attempt in range(int(v.get('retries', 5))):
        if not pending: break
        jobs = [{'text': spoken(t)[0], 'out': raw + f'.take{attempt}.wav', 'ref': ref, 'seed': 1 + attempt * 101,
                 'exaggeration': v.get('exaggeration', .5), 'cfg': v.get('cfg', .5), 'temperature': v.get('temperature', .65)} for raw, t, ref in pending]
        jf = os.path.join(clips_dir, '_jobs.json'); json.dump(jobs, open(jf, 'w', encoding='utf8'))
        print(f'  chatterbox: {len(jobs)} lines' + (f' (take {attempt + 1}, lines that came out wrong)' if attempt else ''), flush=True)
        r = subprocess.run([py, worker, jf], capture_output=True, text=True, encoding='utf8', errors='replace')
        if r.returncode != 0: raise SystemExit('Chatterbox failed:\n' + (r.stderr or r.stdout)[-1500:])
        f0s = json.load(open(jf + '.f0.json')) if os.path.exists(jf + '.f0.json') else [0] * len(jobs)
        if attempt == 0:   # the usual pitch of each voice: median over its first takes, or remembered from earlier runs
            store = os.path.join(common.home(), 'voices', 'pitch.json'); os.makedirs(os.path.dirname(store), exist_ok=True)
            known = json.load(open(store)) if os.path.exists(store) else {}
            by = {}
            for (raw, t, ref), f in zip(pending, f0s):
                if f: by.setdefault(str(ref), []).append(f)
            for ref_s, fs in by.items():
                if len(fs) >= 8: known[ref_s] = sorted(fs)[len(fs) // 2]
            json.dump(known, open(store, 'w'), indent=1)
            target = {ref: known.get(str(ref)) for _, _, ref in pending}
        again = []
        for (raw, t, ref), j, f0 in zip(pending, jobs, f0s):
            _, how = align(j['out'], t)
            m = re.match(r'parakeet (\d+)/(\d+)', how); score = int(m.group(1)) / max(1, int(m.group(2))) if m else 0
            if raw not in best or rank(raw, score, f0, ref) > rank(raw, best[raw][0], best[raw][2], ref):
                if raw in best and os.path.exists(best[raw][1]): os.remove(best[raw][1])
                best[raw] = (score, j['out'], f0)
            else: os.remove(j['out'])
            if not good(raw, best[raw][0], best[raw][2], ref): again.append((raw, t, ref))
        pending = again
    for raw, (score, take, f0) in best.items():
        if os.path.exists(raw): os.remove(raw)
        os.replace(take, raw)
        if score < .92: print(f'  !! still not clear after all takes ({score:.0%} heard): {os.path.basename(raw)}')
    if pending: print(f'  !! {len(pending)} line(s) kept the closest take; pitch still off')


def run(story_dir, engine=None, force=False, do_align=True):
    story = json.load(open(os.path.join(story_dir, 'story.json'), encoding='utf8'))
    cfg = common.config()
    v = dict(cfg['voice']); v.update(story.get('voice') or {})
    if engine and engine != v.get('engine'):      # remember a --engine choice so the timeline finds these clips
        story.setdefault('voice', {})['engine'] = engine; v['engine'] = engine
        json.dump(story, open(os.path.join(story_dir, 'story.json'), 'w', encoding='utf8'), indent=1, ensure_ascii=False)
    if v.get('engine', 'chatterbox') == 'chatterbox' and not common.chatterbox_python():
        print('voice: Chatterbox is not installed (run install.ps1) - using Kokoro')
    engine = common.voice_engine(v)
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
            key = timeline.clip_key(sg['text'], voice, speed, engine)
            if engine == 'sapi' and not str(voice).lower().startswith('microsoft'):
                voice = v.get('sapi_voice', '')
            wav = os.path.join(clips_dir, key + '.wav')
            stale = re.search(r'\d', sg['text']) and manifest.get(key, {}).get('said') != spoken(sg['text'])[0] and engine != 'sapi'
            if not force and key in manifest and os.path.exists(wav) and not stale:
                continue
            todo.append((key, sg['text'], voice, wav, sg['kind']))
    print(f'voice: {engine}, {total} lines, {len(todo)} to synthesise, {total - len(todo)} cached')
    if engine == 'chatterbox':
        # raw takes are cached by text + voice only, so `wis fit` changing the speed just re-times them (fast)
        raws, need = {}, []
        narr = timeline.voice_for({'kind': 'narration'}, story, chars)
        for key, text, voice, wav, kind in todo:
            ref = chatterbox_ref(voice, 'narration' if voice == narr else kind, story_dir)
            raw = os.path.join(clips_dir, 'cb_' + timeline.clip_key(text, f'{voice}|{v.get("exaggeration", .5)}|{v.get("cfg", .5)}|{v.get("temperature", .65)}|v2', 1.0, 'chatterbox-raw') + '.wav')
            raws[key] = raw
            if force or not os.path.exists(raw): need.append((raw, text, ref))
        need = list({r[0]: r for r in need}.values())
        if need: chatterbox_batch(need, v, clips_dir)
    for n, (key, text, voice, wav, kind) in enumerate(todo, 1):
        if engine == 'chatterbox':
            dur, words = tempo(raws[key], wav, speed), None
        else:
            if tts is None:
                tts = Kokoro() if engine == 'kokoro' else Sapi()
            dur, words = tts.say(text, voice, speed, lang, wav)
        how = 'engine'
        if words is None:
            words, how = align(wav, text) if do_align else (timeline.estimate_words(text, dur)[0], 'estimated')
        manifest[key] = {'file': os.path.relpath(wav, story_dir).replace('\\', '/'), 'dur': round(dur, 3), 'words': words, 'voice': voice, 'text': text, 'engine': engine, 'timing': how, 'said': spoken(text)[0]}
        print(f'  [{n}/{len(todo)}] {dur:5.2f}s {str(voice)[:11]:<11} {how:<16} {text[:70]}')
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
