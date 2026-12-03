"""What If Studio — sound effects, synthesised in code (no downloads, no licences to track).
From Football Cartoon Studio, after the stick-figure skill's audio.py.
A WAV/MP3 with the same name in assets/audio/sfx/ (or <project>/audio/sfx/) replaces the synthetic one.
    sfx.py list            -> names
    sfx.py render <name>   -> writes <name>.wav to preview it
"""
import numpy as np
from scipy import signal

SR = 48000
_rng = np.random.default_rng(7)


def T(n): return np.arange(n) / SR
def N(d): return int(d * SR)
def noise(n): return _rng.standard_normal(n)
def bp(x, lo, hi, o=2): b, a = signal.butter(o, [lo / (SR / 2), min(hi / (SR / 2), .99)], 'band'); return signal.lfilter(b, a, x)
def lp(x, f, o=2): b, a = signal.butter(o, min(f / (SR / 2), .99), 'low'); return signal.lfilter(b, a, x)
def hp(x, f, o=2): b, a = signal.butter(o, f / (SR / 2), 'high'); return signal.lfilter(b, a, x)
def env(n, a=.005, d=.2, k=4): t = T(n); return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) * k / max(d, 1e-4))
def norm(x, peak=.9): m = np.max(np.abs(x)) or 1; return x / m * peak
def place(buf, x, at):
    i = int(at * SR)
    if i >= len(buf): return
    if i < 0: x = x[-i:]; i = 0
    j = min(len(buf), i + len(x)); buf[i:j] += x[:j - i]
def sweep(f0, f1, d): n = N(d); f = np.geomspace(max(f0, 1), max(f1, 1), n); return np.sin(2 * np.pi * np.cumsum(f) / SR)
def reverb(x, d=1.2, mix=.25):
    n = N(d); ir = noise(n) * np.exp(-T(n) * 5 / d); ir = lp(ir, 5000); ir /= np.sqrt(np.sum(ir ** 2))
    y = signal.fftconvolve(x, ir)[:len(x) + n]; out = np.zeros(len(y)); out[:len(x)] += x * (1 - mix); return out + y * mix

LIB = {}
def sfx(f): LIB[f.__name__] = f; return f

@sfx
def whoosh(d=.45): n = N(d); x = noise(n); k = np.linspace(0, 1, n); e = np.sin(np.pi * k) ** 1.5; return norm((bp(x, 300, 1500) * (1 - k) + bp(x, 1500, 7000) * k) * e, .7)
@sfx
def whip(): return whoosh(.3)
@sfx
def swish(): n = N(.25); return norm(hp(noise(n), 3000) * np.sin(np.pi * np.linspace(0, 1, n)) ** 2, .5)
@sfx
def kick(): n = N(.3); t = T(n); x = sweep(180, 60, .3) * np.exp(-t * 22); x += lp(noise(n), 2500) * np.exp(-t * 60) * .9; return norm(x, .95)
@sfx
def ball_bounce(): n = N(.2); t = T(n); return norm(sweep(140, 80, .2) * np.exp(-t * 30) + bp(noise(n), 400, 2000) * np.exp(-t * 80) * .4, .7)
@sfx
def net(): n = N(.9); t = T(n); x = bp(noise(n), 2000, 8000) * np.exp(-t * 5) * .6; x += bp(noise(n), 200, 800) * np.exp(-t * 8) * .5; return norm(x, .6)
@sfx
def whistle(pattern='long'):
    def blast(d):
        n = N(d); t = T(n); f = 2850 + 60 * np.sin(2 * np.pi * 34 * t)
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) + .25 * np.sin(4 * np.pi * np.cumsum(f) / SR) + bp(noise(n), 2500, 3500) * .35
        return x * np.minimum(1, t / .02) * np.minimum(1, (d - t) / .04)
    if pattern == 'long': return norm(blast(.9), .55)
    out = np.zeros(N(2.2)); place(out, blast(.18), 0); place(out, blast(.18), .3); place(out, blast(1.2), .65); return norm(out, .55)
@sfx
def final_whistle(): return whistle('final')
def crowd_bed(d, excite=.5, seed=1):
    r = np.random.default_rng(seed); n = N(d); t = T(n)
    x = bp(r.standard_normal(n), 250, 3200, 2) * 1.0 + bp(r.standard_normal(n), 900, 2200, 2) * .6
    mod = lp(r.standard_normal(n), 3) ; mod = mod / (np.max(np.abs(mod)) or 1)
    return x * (.75 + .25 * mod) * excite
@sfx
def crowd_ambience(d=8.0): return norm(crowd_bed(d, .6), .35)
@sfx
def crowd_roar(d=3.5): n = N(d); t = T(n); e = np.minimum(1, t / .35) * np.exp(-np.maximum(0, t - .6) * 1.0); return norm(crowd_bed(d, 1, 3) * e + hp(noise(n), 2500) * e * .25, .85)
@sfx
def crowd_cheer(d=2.2): return crowd_roar(d)
@sfx
def crowd_gasp(d=1.4):
    n = N(d); t = T(n); x = noise(n); y = np.zeros(n); f = np.linspace(1400, 500, n)
    for k in range(0, n, 2400): sl = slice(k, k + 2400); y[sl] = bp(x[sl], max(200, f[k] * .7), f[k] * 1.3)
    return norm(y * np.minimum(1, t / .08) * np.exp(-t * 2.2), .7)
@sfx
def crowd_boo(d=2.0): n = N(d); t = T(n); x = bp(noise(n), 160, 480, 3) * (1 + .3 * np.sin(2 * np.pi * 5 * t)); return norm(x * np.minimum(1, t / .3) * np.minimum(1, (d - t) / .4), .7)
@sfx
def applause(d=3.0):
    n = N(d); out = np.zeros(n); r = np.random.default_rng(5)
    for _ in range(int(d * 180)):
        c = bp(r.standard_normal(N(.03)), 800, 6000) * np.exp(-T(N(.03)) * 120); place(out, c * (.5 + r.random()), r.random() * d)
    t = T(n); return norm(out * np.minimum(1, t / .2) * np.minimum(1, (d - t) / .6), .6)
@sfx
def camera_shutter(): n = N(.12); t = T(n); x = hp(noise(n), 2000) * (np.exp(-t * 90) + np.exp(-np.maximum(0, t - .05) * 120) * (t > .05)); return norm(x, .6)
@sfx
def camera_flashes(d=1.6):
    out = np.zeros(N(d)); r = np.random.default_rng(9)
    for _ in range(9): place(out, camera_shutter() * (.4 + .6 * r.random()), r.random() * (d - .15))
    return norm(out, .55)
@sfx
def pop(): n = N(.12); t = T(n); return norm(sweep(500, 1400, .12) * np.exp(-t * 40), .6)
@sfx
def boing(): n = N(.5); t = T(n); f = 220 * (1 + .35 * np.sin(2 * np.pi * 9 * t) * np.exp(-t * 3)) * (1 + t); return norm(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5), .55)
@sfx
def ding(f=1568): n = N(1.2); t = T(n); return norm((np.sin(2 * np.pi * f * t) + .4 * np.sin(2 * np.pi * f * 2.76 * t)) * np.exp(-t * 4), .45)
@sfx
def sparkle():
    out = np.zeros(N(.9))
    for i, f in enumerate([2093, 2637, 3136, 4186]): place(out, ding(f)[:N(.6)] * .5, i * .06)
    return norm(out, .4)
@sfx
def impact(): n = N(1.6); t = T(n); x = sweep(90, 30, 1.6) * np.exp(-t * 3) + lp(noise(n), 800) * np.exp(-t * 12) * .8; return norm(reverb(x, 1.5, .3), .95)
@sfx
def sting():
    n = N(2.2); t = T(n); x = impact()[:n] * .8
    for f in [110, 164.8, 220, 261.6]: x += np.sign(np.sin(2 * np.pi * f * t)) * .08 * np.exp(-t * 1.6)
    return norm(lp(x, 3000), .9)
@sfx
def riser(d=2.5): n = N(d); t = T(n); x = sweep(200, 1600, d) * .3 + bp(noise(n), 800, 6000) * .4 * (t / d); return norm(x * (t / d) ** 2, .6)
@sfx
def heartbeat():
    out = np.zeros(N(.9))
    def thump(): n = N(.25); t = T(n); return sweep(70, 40, .25) * np.exp(-t * 18)
    place(out, thump(), 0); place(out, thump() * .7, .22); return norm(out, .8)
@sfx
def footsteps(d=2.0, rate=2.2):
    out = np.zeros(N(d)); r = np.random.default_rng(2)
    for k in np.arange(0, d - .1, 1 / rate): n = N(.08); place(out, bp(noise(n), 300, 2500) * np.exp(-T(n) * 60) * (.6 + .4 * r.random()), k)
    return norm(out, .5)
@sfx
def door(): n = N(.6); t = T(n); x = lp(noise(n), 400) * np.exp(-t * 10) + sweep(120, 60, .6) * np.exp(-t * 12) * .6; return norm(x, .7)
@sfx
def phone_ring():
    out = np.zeros(N(2.4)); n = N(.8); t = T(n); tone = (np.sin(2 * np.pi * 440 * t) + np.sin(2 * np.pi * 480 * t)) * (np.sin(2 * np.pi * 20 * t) > 0)
    place(out, tone, 0); place(out, tone, 1.2); return norm(out, .4)
@sfx
def scribble(d=.8): n = N(d); t = T(n); return norm(bp(noise(n), 1500, 6000) * (.5 + .5 * np.sin(2 * np.pi * 14 * t)) * np.sin(np.pi * t / d), .4)
@sfx
def plane(d=4.0): n = N(d); t = T(n); x = lp(noise(n), 900) + bp(noise(n), 2000, 5000) * .4; return norm(x * np.sin(np.pi * t / d) ** 1.2, .6)
@sfx
def engine(d=3.0): n = N(d); t = T(n); x = np.sign(np.sin(2 * np.pi * 42 * t)) * .3 + lp(noise(n), 300); return norm(lp(x, 500) * np.minimum(1, t / .5) * np.minimum(1, (d - t) / .5), .5)
@sfx
def cash(): out = np.zeros(N(1.0)); place(out, ding(2637)[:N(.8)], .05); place(out, hp(noise(N(.1)), 3000) * np.exp(-T(N(.1)) * 50) * .5, 0); return norm(out, .5)
@sfx
def record_scratch(): n = N(.5); t = T(n); f = 300 + 900 * np.abs(np.sin(2 * np.pi * 3 * t)); return norm(bp(noise(n), 400, 3000) * np.sin(2 * np.pi * np.cumsum(f) / SR * .02) * np.exp(-t * 2), .6)
@sfx
def tick(): n = N(.05); t = T(n); return norm(hp(noise(n), 3000) * np.exp(-t * 200) + np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 150) * .5, .5)
@sfx
def clock(d=3.0):
    out = np.zeros(N(d))
    for k in np.arange(0, d, .5): place(out, tick(), k)
    return out
@sfx
def drumroll(d=2.0): n = N(d); t = T(n); x = bp(noise(n), 200, 4000) * (.6 + .4 * np.abs(np.sin(2 * np.pi * 14 * t))) * (t / d + .3); return norm(x, .6)
@sfx
def fanfare():
    n = N(2.6); t = T(n); out = np.zeros(n)
    for i, (f, at) in enumerate([(392, 0), (523.3, .18), (659.3, .36), (784, .54)]):
        m = N(2.6 - at); tt = T(m); tone = sum(np.sin(2 * np.pi * f * k * tt) / k for k in range(1, 7)) * np.minimum(1, tt / .03) * np.exp(-tt * (1.2 if i == 3 else 5))
        place(out, tone * .3, at)
    return norm(reverb(out, 1.2, .25), .7)
@sfx
def punch(): n = N(.25); t = T(n); return norm(sweep(160, 50, .25) * np.exp(-t * 20) + lp(noise(n), 1500) * np.exp(-t * 50) * .8, .9)
@sfx
def thud(): return punch()
@sfx
def glass(): return ding(3136)
@sfx
def bell(): return ding(880)
@sfx
def slide(): return whoosh(.7)

@sfx
def ticks(d=1.6):
    out = np.zeros(N(d)); k = 0.0
    while k < d - .05:
        place(out, tick() * .8, k); k += .045 + .12 * (k / d) ** 2
    return norm(out, .45)
@sfx
def traffic(d=6.0): n = N(d); t = T(n); x = lp(noise(n), 500) * (.6 + .4 * np.sin(2 * np.pi * t / 3.1) ** 2) + bp(noise(n), 900, 2500) * .15; return norm(x * np.minimum(1, t / .8) * np.minimum(1, (d - t) / .8), .4)
@sfx
def waves(d=6.0): n = N(d); t = T(n); x = lp(noise(n), 900) * (.35 + .65 * np.sin(2 * np.pi * t / 5.0) ** 4); return norm(x * np.minimum(1, t / .8) * np.minimum(1, (d - t) / .8), .45)
@sfx
def rain(d=6.0): n = N(d); t = T(n); x = hp(noise(n), 1500) * .5 + bp(noise(n), 300, 1200) * .2; return norm(x * np.minimum(1, t / .5) * np.minimum(1, (d - t) / .5), .35)
@sfx
def monitor_beep(): out = np.zeros(N(2.2)); n = N(.12); t = T(n); b = np.sin(2 * np.pi * 1000 * t) * np.minimum(1, t / .005) * np.minimum(1, (.12 - t) / .01); place(out, b, 0); place(out, b, 1.0); place(out, b, 2.0); return norm(out, .3)

def make(name, **kw):
    if name not in LIB: raise KeyError(f'unknown sfx "{name}" (known: {", ".join(sorted(LIB))})')
    import inspect
    f = LIB[name]; ok = {k: v for k, v in kw.items() if k in inspect.signature(f).parameters and v is not None}
    return f(**ok).astype(np.float32)

if __name__ == '__main__':
    import sys, soundfile as sf
    if len(sys.argv) > 1 and sys.argv[1] == 'render':
        sf.write(sys.argv[2] + '.wav', make(sys.argv[2]), SR); print('wrote', sys.argv[2] + '.wav')
    else:
        print(' '.join(sorted(LIB)))
