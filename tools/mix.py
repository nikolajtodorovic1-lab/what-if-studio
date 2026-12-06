"""What If Studio — the sound mix: voice + sound effects + music -> build/mix.wav (48 kHz stereo).

* voice clips are placed at the times the timeline gave them (the same clock the picture uses),
* sound effects come from the scenes ("sfx": [{"at": "w:goal", "name": "crowd_roar"}]) plus an automatic layer
  that follows the picture (whip transitions whoosh, kicks thud, punches hit, stadium scenes get crowd ambience...),
* music is composed per mood (music.py) or taken from a file, and ducked under the voice with a smooth envelope,
* everything is summed in float, peak-limited, and written once; loudness (-14 LUFS for YouTube) is set at the mux.
Also writes build/subtitles.srt from the word timings (upload it to YouTube as captions).
"""
import json, os, sys, math
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common, sfx as SFX, music as MUSIC
from scipy import signal
SR = 48000
ACT_MOOD = {'hook': 'epic', 'intro': 'calm', 'introduction': 'calm', 'background': 'calm', 'context': 'calm', 'development': 'upbeat', 'rise': 'upbeat',
            'conflict': 'tense', 'twist': 'mystery', 'turning_point': 'mystery', 'climax': 'epic', 'triumph': 'triumph', 'conclusion': 'triumph', 'outro': 'calm', 'sad': 'sad'}


def db(x): return 10 ** (x / 20)
def is_crowd(name): return name.startswith('crowd_') or name == 'applause'


def load_audio(path):
    import soundfile as sf
    a, sr = sf.read(path, dtype='float32', always_2d=True)
    if sr != SR:
        g = math.gcd(sr, SR); a = signal.resample_poly(a, SR // g, sr // g, axis=0).astype(np.float32)
    return a


def find_sfx_file(name, story_dir):
    for d in [os.path.join(story_dir, 'audio', 'sfx'), os.path.join(common.STUDIO, 'assets', 'audio', 'sfx')]:
        for ext in ('.wav', '.mp3', '.ogg', '.flac'):
            p = os.path.join(d, name + ext)
            if os.path.exists(p): return p
    return None


def auto_sfx(tl):
    """sound that follows the picture, so a video gets a full soundtrack without listing every sound"""
    out = []
    for sc in tl['scenes']:
        s0, d = sc['start'], sc['dur']
        tr = sc.get('transition'); trt = tr.get('type') if isinstance(tr, dict) else tr
        if trt == 'whip': out.append(('whip', s0 - .05, .5))
        elif trt in ('zoom', 'slide'): out.append(('whoosh', s0 - .1, .4))
        elif trt == 'flash': out.append(('sparkle', s0, .4))
        loc = sc.get('location')
        if loc in ('street', 'city'): out.append((('traffic', d), s0, .16))
        if loc in ('beach', 'underwater'): out.append((('waves', d), s0, .2))
        if loc == 'hospital': out.append(('monitor_beep', s0 + .3, .12))
        for f in sc.get('fx', []) or []:
            t = s0 + float(f.get('at', 0) or 0); ty = f.get('type')
            if ty in ('punch', 'shake'): out.append(('impact', t, .4))
            elif ty == 'flash': out.append(('camera_shutter', t, .4))
            elif ty == 'confetti': out.append(('applause', t, .3))
            elif ty == 'money_rain': out.append(('cash', t, .4))
            elif ty == 'exclaim': out.append(('pop', t, .4))
            elif ty == 'question': out.append(('boing', t, .3))
            elif ty == 'idea': out.append(('ding', t, .35))
            elif ty in ('sparkles', 'hearts'): out.append(('sparkle', t, .3))
            elif ty == 'speedlines': out.append(('whoosh', t, .35))
            elif ty == 'puff': out.append(('thud', t, .35))
            elif ty == 'rain': out.append((('rain', min(d, 8.0)), t, .25))
        for o in sc.get('overlays', []) or []:
            t = s0 + float(o.get('at', 0) or 0); ty = o.get('type')
            if ty == 'counter': out.append((('ticks', min(2.4, max(.6, float(o.get('dur') or 1.6)))), t, .22)); out.append(('pop', t, .3))
            elif ty in ('big', 'flash_text'): out.append(('impact', t, .3))
            elif ty in ('title', 'chapter'): out.append(('sting', t, .4))
            elif ty in ('label', 'date', 'icon', 'bar', 'timer'): out.append(('pop', t, .3))
            elif ty == 'list': out.append(('pop', t, .25))
            elif ty == 'cross_out': out.append(('record_scratch', t, .3))
            elif ty == 'chart': out.append(('riser', t, .2))
        for p in sc.get('props', []) or []:
            if p.get('at') is not None:
                an = p.get('anim') or 'pop'; t = s0 + float(p.get('at') or 0)
                out.append(('thud' if an == 'drop' else 'pop', t + (.55 if an == 'drop' else 0), .3))
        for a in sc.get('actors', []) or []:
            for act in a.get('actions', []) or []:
                at = act.get('at'); t = s0 + float(at or 0) if not isinstance(at, str) else s0
                dd = act.get('do')
                if dd in ('jump', 'shocked', 'surprised'): out.append(('swish', t, .25))
                elif dd in ('fall', 'faint'): out.append(('thud', t + .4, .45))
                elif dd == 'cheer' or dd == 'celebrate': out.append(('sparkle', t, .25))
                elif dd in ('walk', 'run') and act.get('to') is not None: out.append((('footsteps', 1.6), t, .2))
                elif dd == 'sneeze' or dd == 'cough': out.append(('pop', t, .2))
    return out


def subtitles(tl, path):
    def ts(x):
        x = max(0, x); h = int(x // 3600); m = int(x % 3600 // 60); s = x % 60
        return f'{h:02d}:{m:02d}:{int(s):02d},{int(round((s - int(s)) * 1000)):03d}'
    cues = []
    for sc in tl['scenes']:
        segs = sc.get('segments', [])
        for si, sg in enumerate(segs):
            ws = [w for w in sc['words'] if w.get('seg') == si]
            line, start, first = [], None, True
            who = (sg.get('speaker') or '').replace('_', ' ').title() if sg['kind'] == 'dialogue' else ''
            for i, w in enumerate(ws):
                if start is None: start = w['s']
                line.append(w['w'])
                if len(' '.join(line)) > 38 or w['w'][-1:] in '.?!' or i == len(ws) - 1:
                    cues.append((sc['start'] + start, sc['start'] + w['e'] + .1, (f'{who}: ' if who and first else '') + ' '.join(line)))
                    line, start, first = [], None, False
    with open(path, 'w', encoding='utf8') as f:
        for i, (a, b, t) in enumerate(cues, 1):
            f.write(f'{i}\n{ts(a)} --> {ts(b)}\n{t}\n\n')
    return len(cues)


def run(story_dir):
    tl = json.load(open(os.path.join(story_dir, 'build', 'timeline.json'), encoding='utf8'))
    story = json.load(open(os.path.join(story_dir, 'story.json'), encoding='utf8'))
    A = dict(common.config()['audio']); A.update(story.get('audio') or {})
    total = tl['duration']; n = int(round(total * SR))
    vo = np.zeros(n, np.float32)
    for v in tl['audio']['voice']:
        a = load_audio(os.path.join(story_dir, v['file'])).mean(1)
        # level every take to the same speech loudness (RMS of the voiced part), so lines never jump louder/quieter
        act = np.abs(a) > .02
        if act.sum() > SR * .2:
            r = float(np.sqrt(np.mean(a[act] ** 2))); a = a * min(4.0, max(.25, .12 / max(r, 1e-6)))
        i = int(round(v['start'] * SR)); j = min(n, i + len(a)); vo[i:j] += a[:j - i]
    fx = np.zeros((n, 2), np.float32)
    fxc = np.zeros((n, 2), np.float32)      # crowd bus: long broadband noise masks the voice, so it gets its own level and deeper ducking
    events = [((s['name'], s.get('dur')), s['at'], s.get('gain', 1.0)) for s in tl['audio']['sfx']]
    if A.get('auto_sfx', True):
        # an automatic roar/applause is dropped when the scene already has a crowd sound within 2 s (they stacked up)
        crowd_at = [at for (nm, _), at, _ in events if is_crowd(nm)]
        events += [e for e in auto_sfx(tl) if not (is_crowd(e[0][0] if isinstance(e[0], tuple) else e[0]) and not (e[0][0] if isinstance(e[0], tuple) else e[0]) == 'crowd_ambience'
                                                     and any(abs(e[1] - t) < 2 for t in crowd_at))]
    missing = set()
    for name, at, g in events:
        nm, d = (name if isinstance(name, tuple) else (name, None))
        f = find_sfx_file(nm, story_dir)
        try:
            x = load_audio(f) if f else SFX.make(nm, d=d)[:, None].repeat(2, 1)
        except KeyError:
            missing.add(nm); continue
        if x.ndim == 1: x = x[:, None].repeat(2, 1)
        i = int(at * SR)
        if i < 0: x = x[-i:]; i = 0
        j = min(n, i + len(x)); (fxc if is_crowd(nm) else fx)[i:j] += x[:j - i] * g
    if missing:
        print('unknown sound effects (skipped, add a file to studio/assets/audio/sfx/ or fix the name):', ', '.join(sorted(missing)))
    # music
    M = tl['audio'].get('music') or {}
    if M.get('file'):
        bed = load_audio(os.path.join(story_dir, M['file']))
        reps = int(np.ceil(n / len(bed))); bed = np.tile(bed, (reps, 1))[:n]
        fo = int(3 * SR); bed[-fo:] *= np.linspace(1, 0, fo)[:, None]
    elif M.get('mood') != 'none':
        secs, last = [], None
        ids = {sc['id']: sc for sc in tl['scenes']}
        explicit = {s['scene']: s['mood'] for s in M.get('sections', [])}
        for sc in tl['scenes']:
            mood = explicit.get(sc['id']) or (ACT_MOOD.get(sc.get('act'), None) if not M.get('sections') else None)
            if mood is None and last is None: mood = M.get('mood', 'epic')
            if mood and mood != last: secs.append((sc['start'], mood)); last = mood
        bed = MUSIC.compose(secs, total, A.get('music_fade', 2.5))
        print('music sections:', ', '.join(f'{m}@{t:.0f}s' for t, m in secs))
    else:
        bed = np.zeros((n, 2), np.float32)
    bed = bed[:n] if len(bed) >= n else np.pad(bed, ((0, n - len(bed)), (0, 0)))
    # duck the music (and the ambience a little) under the voice
    e = np.abs(vo); win = int(.05 * SR)
    e = np.sqrt(signal.lfilter(np.ones(win) / win, 1, e ** 2))
    e = np.clip(e / (np.percentile(e[e > 1e-4], 90) if np.any(e > 1e-4) else 1), 0, 1)
    att, rel = 1 - math.exp(-1 / (.08 * SR / 64)), 1 - math.exp(-1 / (.5 * SR / 64))
    sm = np.zeros_like(e[::64]); cur = 0.0
    for k, v in enumerate(e[::64]):
        cur += (v - cur) * (att if v > cur else rel); sm[k] = cur
    env = np.interp(np.arange(n), np.arange(len(sm)) * 64, sm).astype(np.float32)
    duck = db(A['duck_db'] * env)
    crowd = db(A['sfx_gain_db'] + A.get('crowd_gain_db', -6)) * (1 - A.get('crowd_duck', .65) * env)
    mixL = vo * db(A['voice_gain_db']) + fx[:, 0] * db(A['sfx_gain_db']) * (1 - .35 * env) + fxc[:, 0] * crowd + bed[:, 0] * db(A['music_gain_db']) * duck
    mixR = vo * db(A['voice_gain_db']) + fx[:, 1] * db(A['sfx_gain_db']) * (1 - .35 * env) + fxc[:, 1] * crowd + bed[:, 1] * db(A['music_gain_db']) * duck
    mix = np.stack([mixL, mixR], 1)
    peak = float(np.max(np.abs(mix))) or 1.0
    if peak > .89: mix *= .89 / peak           # never clip; final loudness is set by the 2-pass loudnorm at the mux
    import soundfile as sf
    out = os.path.join(story_dir, 'build', 'mix.wav')
    sf.write(out, mix.astype(np.float32), SR, subtype='FLOAT')
    nsub = subtitles(tl, os.path.join(story_dir, 'build', 'subtitles.srt'))
    print(f'mix: {total:.2f}s, {len(tl["audio"]["voice"])} voice clips, {len(events)} sound effects, peak {20 * math.log10(peak):.1f} dBFS -> {out}; {nsub} subtitle cues')
    return out


if __name__ == '__main__':
    run(sys.argv[1])
