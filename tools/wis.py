"""What If Studio — command line (`wis` on Windows: wis.cmd).

  wis doctor                          check every dependency and say how to fix what is missing
  wis board <project>                 projects/<project>/script.txt -> story.json (prints words + estimated length)
  wis voice <project> [--engine sapi] voice every line (cached per line) + word timings
  wis fit <project> [--minutes 8]     match the target length: adjusts the voice speed and the pauses, re-voices
  wis timeline <project> [--silent]   lay out shots on the voice clock (silent = estimate, no audio needed)
  wis validate <project>              check every name a shot uses exists
  wis review <project>                stills of every ~8th shot on one contact sheet (look before the full render)
  wis stills <project> [s001@50%,...] render still frames to projects/<project>/previews/
  wis render <project> [--only s003,s007] [--force] [--workers 6] [--encoder nvenc|x264]
  wis mix <project>                   voice + sound effects + music -> build/mix.wav (+ subtitles.srt)
  wis final <project>                 join the shots, add the mix, normalise loudness -> output/<project>.mp4
  wis qc <project>                    quality report + contact sheet
  wis build <project> [--preview]     board, voice, fit, timeline, validate, render, mix, final, qc
  wis catalog                         every location, action, expression, outfit, prop, overlay, fx, camera name
A <project> is a folder name under projects/ or a path.
"""
import json, os, sys, subprocess, shutil, re, time, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common
ROOT = common.ROOT
TOOLS = os.path.join(ROOT, 'tools')


def project_path(s):
    if os.path.isdir(s) and (os.path.exists(os.path.join(s, 'script.txt')) or os.path.exists(os.path.join(s, 'story.json'))): return os.path.abspath(s)
    return os.path.join(ROOT, 'projects', s) if os.sep not in s and '/' not in s else os.path.abspath(s)


def node(*args, check=True):
    r = subprocess.run([common.node(), *map(str, args)])
    if check and r.returncode: raise SystemExit(r.returncode)
    return r.returncode


def flag(args, name, default=None):
    if f'--{name}' in args:
        i = args.index(f'--{name}')
        return args[i + 1] if i + 1 < len(args) and not args[i + 1].startswith('--') else True
    return default


def slug_of(pd): return re.sub(r'[^a-z0-9]+', '-', os.path.basename(os.path.normpath(pd)).lower()).strip('-')


def doctor():
    ok = True
    def chk(name, good, fix):
        nonlocal ok
        print(f"  [{'ok' if good else '!!'}] {name}" + ('' if good else f'\n       fix: {fix}')); ok = ok and good
    print('What If Studio - doctor')
    chk('ffmpeg', bool(shutil.which('ffmpeg')), 'winget install Gyan.FFmpeg   (then open a new terminal)')
    chk('ffprobe', bool(shutil.which('ffprobe')), 'comes with ffmpeg')
    nv = shutil.which('ffmpeg') and subprocess.run(['ffmpeg', '-hide_banner', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=256x256:r=30:d=0.2', '-c:v', 'h264_nvenc', '-f', 'null', '-'], capture_output=True).returncode == 0
    print(f"  [{'ok' if nv else '--'}] NVIDIA NVENC {'available (GPU encoding)' if nv else 'not available: libx264 (CPU) will be used'}")
    nd = shutil.which('node'); ver = subprocess.run(['node', '--version'], capture_output=True, text=True).stdout.strip() if nd else ''
    chk(f'Node.js {ver}', bool(nd) and int((ver.lstrip('v').split('.')[0] or 0)) >= 18, 'winget install OpenJS.NodeJS.LTS')
    chk('Playwright (node_modules)', os.path.isdir(os.path.join(ROOT, 'node_modules', 'playwright')), 'run install.ps1  (or: npm install)')
    pwd = os.path.join(os.environ.get('LOCALAPPDATA', os.path.expanduser('~/.cache')), 'ms-playwright')
    chk('Playwright Chromium', os.path.isdir(pwd) and any(d.startswith('chromium') for d in os.listdir(pwd)), 'npx playwright install chromium')
    venv = os.path.join(common.home(), 'venv', 'Scripts' if os.name == 'nt' else 'bin', 'python.exe' if os.name == 'nt' else 'python')
    chk(f'Python venv ({venv})', os.path.exists(venv), 'run install.ps1')
    try:
        import numpy, scipy, soundfile  # noqa
        chk('numpy / scipy / soundfile', True, '')
    except ImportError:
        chk('numpy / scipy / soundfile (run wis through wis.cmd so the venv is used)', False, 'run install.ps1')
    m = common.models_dir()
    chk('Kokoro voice model', os.path.exists(os.path.join(m, 'kokoro-v1.0.onnx')) and os.path.exists(os.path.join(m, 'voices-v1.0.bin')), 'run install.ps1 (downloads ~350 MB once), or use --engine sapi')
    chk('Parakeet word-timing model', bool(glob.glob(os.path.join(m, 'sherpa-onnx-nemo-parakeet*'))), 'run install.ps1 (downloads ~650 MB once)')
    try:
        import kokoro_onnx, sherpa_onnx  # noqa
        chk('kokoro-onnx + sherpa-onnx import', True, '')
    except Exception as e:
        chk(f'kokoro-onnx + sherpa-onnx import ({str(e)[:80]})', False, 'run install.ps1; keep WIS_HOME on a short path (Windows MAX_PATH)')
    cb = common.chatterbox_python()
    print(f"  [{'ok' if cb else '--'}] Chatterbox voice {'(' + cb + ')' if cb else 'not installed: Kokoro will be used. Run install.ps1 to add it'}")
    print('all good' if ok else 'some checks failed (see fixes above)')
    return ok


def concat_and_mux(pd):
    tl = json.load(open(os.path.join(pd, 'build', 'timeline.json'), encoding='utf8'))
    scenes = os.path.join(pd, 'build', 'scenes')
    missing = [s['id'] for s in tl['scenes'] if not os.path.exists(os.path.join(scenes, s['id'] + '.mp4'))]
    if missing: raise SystemExit(f'shots not rendered yet: {", ".join(missing[:20])}  ->  wis render {os.path.basename(pd)}')
    lst = os.path.join(pd, 'build', 'concat.txt')
    with open(lst, 'w', encoding='utf8') as f:
        for s in tl['scenes']: f.write("file '" + os.path.join(scenes, s['id'] + '.mp4').replace('\\', '/').replace("'", "'\\''") + "'\n")
    video = os.path.join(pd, 'build', 'video.mp4')
    common.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', '-movflags', '+faststart', video])
    mix = os.path.join(pd, 'build', 'mix.wav')
    if not os.path.exists(mix): raise SystemExit('no mix yet: wis mix ' + os.path.basename(pd))
    A = common.config()['audio']
    p1 = subprocess.run(['ffmpeg', '-hide_banner', '-i', mix, '-af', f"loudnorm=I={A['lufs']}:TP={A['true_peak']}:LRA=11:print_format=json", '-f', 'null', '-'], capture_output=True, text=True).stderr
    m = json.loads(p1[p1.rindex('{'):p1.rindex('}') + 1])
    ln = (f"loudnorm=I={A['lufs']}:TP={A['true_peak']}:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
          f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true,aresample=48000")
    os.makedirs(os.path.join(ROOT, 'output'), exist_ok=True)
    out = os.path.join(ROOT, 'output', slug_of(pd) + '.mp4')
    common.run(['ffmpeg', '-v', 'error', '-y', '-i', video, '-i', mix, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', ln, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-t', f"{tl['duration']:.3f}", '-movflags', '+faststart', out + '.part.mp4'])
    os.replace(out + '.part.mp4', out)
    srt = os.path.join(pd, 'build', 'subtitles.srt')
    if os.path.exists(srt): shutil.copy(srt, os.path.join(ROOT, 'output', slug_of(pd) + '.srt'))
    d = common.ffprobe_duration(out)
    tgt = tl.get('target_minutes')
    print(f'final video: {out}  ({d:.2f} s = {int(d // 60)}:{int(d % 60):02d})' + (f'  target {tgt:g} min, off by {d - tgt * 60:+.1f} s' if tgt else ''))
    return out


def review(pd):
    tl = os.path.join(pd, 'build', 'timeline.json')
    T = json.load(open(tl, encoding='utf8')); sc = T['scenes']
    step = max(1, len(sc) // 24)
    pick = [s['id'] for s in sc[::step]][:24]
    lst = ','.join(f'{i}@60%' for i in pick)
    out = os.path.join(pd, 'previews')
    for f in glob.glob(os.path.join(out, 's*_*.jpg')): os.remove(f)
    node(os.path.join(TOOLS, 'render.cjs'), 'stills', tl, out, lst)
    items = []
    for sid in pick:
        f = sorted(glob.glob(os.path.join(out, sid + '_*.jpg')))
        s = next(x for x in sc if x['id'] == sid)
        if f: items.append({'img': f[-1], 'label': sid, 'sub': f"{s.get('location')} | {' '.join(w['w'] for w in s.get('words', [])[:6])}", 'status': 'ok'})
    ij = os.path.join(out, 'review_items.json'); json.dump(items, open(ij, 'w', encoding='utf8'))
    sheet = os.path.join(out, 'review_sheet.jpg')
    node(os.path.join(TOOLS, 'sheet.cjs'), ij, sheet, '4')
    print(f'review: {len(items)} shots -> {sheet}')


def fit(pd, minutes=None):
    """land the video on the target length: change the voice speed (re-voice), then share the rest out as pauses"""
    import timeline, tts
    sp = os.path.join(pd, 'story.json'); story = json.load(open(sp, encoding='utf8'))
    target = float(minutes or story.get('target_minutes') or 0) * 60
    if not target: print('fit: no target length (add "minutes: 8" to script.txt or pass --minutes)'); return
    tl, _ = timeline.build(pd)
    if tl['audio']['estimated_lines']: tts.run(pd); tl, _ = timeline.build(pd)
    for rnd in range(3):
        total = tl['duration']; n = len(tl['scenes'])
        voice = sum(v['dur'] for v in tl['audio']['voice'])
        speed = float((story.get('voice') or {}).get('speed', common.config()['voice']['speed']))
        print(f'fit: {total:.1f} s now, target {target:.0f} s ({total - target:+.1f} s), voice speed {speed:.3f}')
        if abs(total - target) <= max(2.0, target * .004): break
        rest = total - voice                                     # pauses + holds
        want_voice = voice + (target - total) * .85 if abs(total - target) > target * .02 else voice
        new_speed = max(.92, min(1.1, speed * voice / max(1, want_voice)))
        if abs(new_speed - speed) > .004:
            story.setdefault('voice', {})['speed'] = round(new_speed, 3)
            json.dump(story, open(sp, 'w', encoding='utf8'), indent=1, ensure_ascii=False)
            tts.run(pd); tl, _ = timeline.build(pd); continue
        # fine tune: the hold after each shot's last line
        T = dict(common.config()['timing']); T.update(story.get('timing') or {})
        hold = float(T['hold']) + (target - total) / n
        story.setdefault('timing', {})['hold'] = round(max(.12, min(1.6, hold)), 3)
        json.dump(story, open(sp, 'w', encoding='utf8'), indent=1, ensure_ascii=False)
        tl, _ = timeline.build(pd)
    total = tl['duration']
    if abs(total - target) > target * .03:
        wps = sum(len(v.get('text', '').split()) for sc in tl['scenes'] for v in sc.get('segments', [])) / max(1, sum(v['dur'] for v in tl['audio']['voice']))
        print(f'fit: still {total - target:+.0f} s off: {"add" if total < target else "cut"} about {abs(total - target) * wps:.0f} words to the script')
    print(f'fit: {total:.1f} s = {int(total // 60)}:{int(total % 60):02d} (target {int(target // 60)}:{int(target % 60):02d})')


def main(argv):
    if not argv or argv[0] in ('-h', '--help', 'help'): print(__doc__); return
    cmd, args = argv[0], argv[1:]
    if cmd == 'doctor': sys.exit(0 if doctor() else 1)
    if cmd == 'catalog':
        r = subprocess.run([common.node(), os.path.join(TOOLS, 'render.cjs'), 'catalog', '-'], capture_output=True, text=True)
        open(os.path.join(TOOLS, 'catalog.json'), 'w', encoding='utf8').write(r.stdout); print(r.stdout); return
    if not args: print(__doc__); sys.exit(1)
    pd = project_path(args[0])
    tl = os.path.join(pd, 'build', 'timeline.json')
    if cmd == 'board':
        import board
        _, errs = board.run(os.path.join(pd, 'script.txt'), pd); sys.exit(1 if errs else 0)
    if not os.path.exists(os.path.join(pd, 'story.json')): raise SystemExit(f'no story.json in {pd}: run  wis board {args[0]}')
    if cmd == 'voice':
        import tts; tts.run(pd, flag(args, 'engine'), bool(flag(args, 'force'))); return
    if cmd == 'fit': fit(pd, flag(args, 'minutes')); return
    if cmd == 'timeline':
        import timeline
        t, p = timeline.build(pd, bool(flag(args, 'silent'))); print(f"{len(t['scenes'])} shots, {t['duration']:.1f} s ({t['duration'] / 60:.2f} min) -> {p}"); return
    if cmd == 'validate': node(os.path.join(TOOLS, 'render.cjs'), 'validate', tl); return
    if cmd == 'review': review(pd); return
    if cmd == 'stills':
        node(os.path.join(TOOLS, 'render.cjs'), 'stills', tl, os.path.join(pd, 'previews'), args[1] if len(args) > 1 and not args[1].startswith('--') else 'all'); return
    if cmd == 'render':
        extra = []
        for k in ('only', 'workers', 'encoder'):
            v = flag(args, k)
            if v: extra += [f'--{k}', str(v)]
        if flag(args, 'force'): extra.append('--force')
        rc = node(os.path.join(TOOLS, 'render.cjs'), 'scenes', tl, os.path.join(pd, 'build', 'scenes'), *extra, check=False)
        if rc: raise SystemExit(f'some shots failed: see {os.path.join(pd, "build", "scenes")}\\*.error.txt, fix, then  wis render {os.path.basename(pd)} --only <ids>')
        return
    if cmd == 'mix':
        import mix; mix.run(pd); return
    if cmd == 'final': concat_and_mux(pd); return
    if cmd == 'qc':
        import qc
        rep = qc.run(pd, os.path.join(ROOT, 'output', slug_of(pd) + '.mp4')); sys.exit(1 if rep['failures'] else 0)
    if cmd == 'build':
        t0 = time.time(); preview = bool(flag(args, 'preview'))
        rest = [a for a in args[1:] if a != '--preview']
        steps = ([['board']] if os.path.exists(os.path.join(pd, 'script.txt')) else []) + ([['timeline', '--silent']] if preview else [['voice'], ['fit']]) + [['validate'], ['render'] + rest, ['mix'], ['final'], ['qc']]
        for st in steps:
            print(f'\n=== {st[0]} ===', flush=True)
            r = subprocess.run([sys.executable, os.path.abspath(__file__), st[0], pd] + st[1:])
            if r.returncode and st[0] != 'qc': raise SystemExit(f'step "{st[0]}" failed (exit {r.returncode}); fix and re-run: wis build {os.path.basename(pd)}  (finished steps are cached)')
        print(f'\nbuild finished in {(time.time() - t0) / 60:.1f} min'); return
    print(__doc__); sys.exit(1)


if __name__ == '__main__':
    main(sys.argv[1:])
