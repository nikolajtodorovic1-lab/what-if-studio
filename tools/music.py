"""What If Studio — background music, composed in code per mood (royalty-free by construction).
Moods: curious, playful, wonder, epic, upbeat, tense, sad, triumph, mystery, calm, dark. A story can change mood per scene; sections crossfade.
A real track can be used instead: story.json "music": {"file": "audio/music.mp3"} (it is looped and ducked the same way).
"""
import numpy as np
from scipy import signal
SR = 48000
NOTE = lambda n: 440.0 * 2 ** ((n - 69) / 12)
MOODS = {
    #           bpm  root scale     progression (scale degrees)          drums   pluck  pad   bass  bright
    'epic':    (92,  50, 'minor', [[0, 5, 2, 6], [0, 5, 3, 4]],            'big',  .5,   .9,   .8,   .55),
    'upbeat':  (116, 55, 'major', [[0, 4, 5, 3], [0, 5, 3, 4]],            'pop',  .9,   .45,  .7,   .8),
    'tense':   (84,  45, 'minor', [[0, 0, 1, 0], [0, 6, 5, 6]],            'pulse', .25, .8,   .9,   .35),
    'sad':     (68,  52, 'minor', [[0, 5, 3, 4], [5, 3, 0, 4]],            None,   .7,   .7,   .4,   .45),
    'triumph': (100, 53, 'major', [[0, 4, 5, 3], [3, 4, 0, 0]],            'big',  .6,   .85,  .8,   .75),
    'mystery': (76,  47, 'minor', [[0, 1, 0, 6], [0, 3, 1, 0]],            'pulse', .45, .7,   .6,   .3),
    'calm':    (80,  48, 'major', [[0, 5, 3, 4], [0, 3, 5, 4]],            None,   .6,   .6,   .5,   .5),
    'curious': (104, 55, 'major', [[0, 3, 4, 3], [5, 3, 1, 4]],            'light', .95, .35,  .6,   .75),
    'playful': (120, 53, 'major', [[0, 3, 4, 0], [5, 1, 4, 4]],            'light', 1.0, .3,   .7,   .85),
    'wonder':  (84,  52, 'major', [[0, 4, 5, 3], [0, 2, 3, 4]],            None,   .75,  .85,  .45,  .8),
    'dark':    (70,  45, 'minor', [[0, 5, 0, 6], [0, 3, 1, 0]],            'pulse', .3,  .9,   .9,   .25),
}
SCALES = {'major': [0, 2, 4, 5, 7, 9, 11], 'minor': [0, 2, 3, 5, 7, 8, 10]}
_r = np.random.default_rng(11)


def lp(x, f): b, a = signal.butter(2, min(f / (SR / 2), .99), 'low'); return signal.lfilter(b, a, x)
def hp(x, f): b, a = signal.butter(2, f / (SR / 2), 'high'); return signal.lfilter(b, a, x)
def add(buf, x, i):
    if i >= len(buf): return
    j = min(len(buf), i + len(x)); buf[i:j] += x[:j - i]


def tone(f, d, kind, bright=.5):
    n = int(d * SR); t = np.arange(n) / SR
    if kind == 'pad':
        x = sum(np.sin(2 * np.pi * f * k * (1 + dt) * t) / k ** (1.6 - bright * .6) for k in range(1, 6) for dt in (-.003, .003))
        return x * np.minimum(1, t / .6) * np.minimum(1, (d - t) / .5) * .12
    if kind == 'pluck':
        x = sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * (3 + k * 2.5)) / k for k in range(1, 7))
        return x * np.minimum(1, t / .004) * .22
    if kind == 'bass':
        x = np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)
        return x * np.minimum(1, t / .01) * np.exp(-t * 1.2) * np.minimum(1, (d - t) / .05) * .35
    return np.zeros(n)


def drum(kind):
    if kind == 'kick': n = int(.35 * SR); t = np.arange(n) / SR; f = np.geomspace(150, 45, n); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * .7
    if kind == 'snare': n = int(.25 * SR); t = np.arange(n) / SR; return (hp(_r.standard_normal(n), 1200) * .5 + np.sin(2 * np.pi * 190 * t) * .4) * np.exp(-t * 18) * .45
    if kind == 'hat': n = int(.06 * SR); t = np.arange(n) / SR; return hp(_r.standard_normal(n), 7000) * np.exp(-t * 70) * .18
    if kind == 'tom': n = int(.6 * SR); t = np.arange(n) / SR; f = np.geomspace(110, 70, n); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5) * .6
    return np.zeros(1)


def section(mood, dur, seed=0):
    bpm, root, scale, progs, drums, kp, kpad, kb, bright = MOODS.get(mood, MOODS['curious'])
    sc = SCALES[scale]; beat = 60 / bpm; bar = beat * 4
    n = int(dur * SR) + SR; L = np.zeros(n); Rr = np.zeros(n)
    r = np.random.default_rng(seed + 3)
    nb = int(np.ceil(dur / bar)) + 1
    for b in range(nb):
        prog = progs[(b // 4) % len(progs)]; deg = prog[b % 4]
        chord = [root + 12 + sc[(deg + k) % 7] + 12 * ((deg + k) // 7) for k in (0, 2, 4)]
        t0 = int(b * bar * SR)
        if kpad:
            for m in chord: p = tone(NOTE(m), bar + .4, 'pad', bright) * kpad; add(L, p, t0); add(Rr, p, t0 + 300)
        if kb:
            for k in range(4 if bpm > 95 else 2):
                add(L, tone(NOTE(chord[0] - 24), beat * (4 / (4 if bpm > 95 else 2)), 'bass') * kb, t0 + int(k * bar / (4 if bpm > 95 else 2) * SR));
        if kp:
            arp = chord + [chord[0] + 12]
            for k in range(8):
                if r.random() < .82:
                    m = arp[(k * 3 + b) % len(arp)] + 12; v = tone(NOTE(m), beat * .9, 'pluck', bright) * kp * (.7 + .3 * r.random())
                    pan = .3 + .4 * r.random(); add(L, v * (1 - pan), t0 + int(k * beat / 2 * SR)); add(Rr, v * pan, t0 + int(k * beat / 2 * SR))
        if drums:
            for k in range(4):
                tk = t0 + int(k * beat * SR)
                if drums == 'big':
                    if k in (0, 2): add(L, drum('kick'), tk); add(Rr, drum('kick'), tk)
                    if k == 3 and b % 2: add(L, drum('tom') * .7, tk); add(Rr, drum('tom') * .7, tk)
                    if k in (1, 3): add(L, drum('snare') * .6, tk); add(Rr, drum('snare') * .6, tk)
                elif drums == 'pop':
                    add(L, drum('kick'), tk); add(Rr, drum('kick'), tk)
                    if k in (1, 3): add(L, drum('snare'), tk); add(Rr, drum('snare'), tk)
                    for h in (0, 1): add(L, drum('hat'), tk + int(h * beat / 2 * SR)); add(Rr, drum('hat') * .8, tk + int(h * beat / 2 * SR))
                elif drums == 'light':
                    if k in (0, 2): add(L, drum('kick') * .45, tk); add(Rr, drum('kick') * .45, tk)
                    if k in (1, 3): add(L, drum('snare') * .35, tk); add(Rr, drum('snare') * .35, tk)
                    add(L, drum('hat') * .7, tk + int(beat / 2 * SR)); add(Rr, drum('hat') * .6, tk + int(beat / 2 * SR))
                elif drums == 'pulse':
                    add(L, drum('kick') * .6, tk); add(Rr, drum('kick') * .6, tk)
    st = np.stack([L, Rr], 1)[:int(dur * SR)]
    return st


def compose(sections, total, fade=2.5, seed=1):
    """sections: [(start_s, mood)] -> stereo float32 bed of `total` seconds with crossfades"""
    out = np.zeros((int(total * SR), 2), np.float32)
    secs = sorted(sections) or [(0, 'curious')]
    for i, (t0, mood) in enumerate(secs):
        t1 = secs[i + 1][0] if i + 1 < len(secs) else total
        a, b = max(0, t0 - fade / 2), min(total, t1 + fade / 2)
        if b - a <= .2: continue
        x = section(mood, b - a, seed + i)
        n = len(x); k = np.ones(n); f = int(fade * SR)
        if i: k[:f] = np.linspace(0, 1, min(f, n))[:len(k[:f])]
        if i + 1 < len(secs): k[-f:] = np.minimum(k[-f:], np.linspace(1, 0, min(f, n)))
        i0 = int(a * SR); j = min(len(out), i0 + n); out[i0:j] += (x[:j - i0] * k[:j - i0, None]).astype(np.float32)
    # gentle overall shape: fade in/out
    fi = int(1.5 * SR); out[:fi] *= np.linspace(0, 1, fi)[:, None]; fo = int(3 * SR); out[-fo:] *= np.linspace(1, 0, fo)[:, None]
    m = np.max(np.abs(out)) or 1
    return out / m * .8
