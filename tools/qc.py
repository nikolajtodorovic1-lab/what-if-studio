"""What If Studio — automatic quality control.

For every scene: the file exists and has exactly the frames the timeline asked for; the picture is not blank;
it actually moves (frame differences); every actor's head is on screen and not cut off at the sampled times;
voice lines sit inside their scene; render/validation errors are surfaced. For the final video: duration of picture
and sound agree to within a frame, sound is present and not clipped, loudness is near the target.
Writes build/qc_report.md + .json, preview frames in build/previews/ and contact sheets (story + per-scene strips).
Exit code 0 = no failures (warnings allowed).
"""
import json, os, sys, subprocess
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common
FPS, W, H = 30, 1920, 1080


def grab(mp4, t, w=192, h=108):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{max(0, t):.3f}', '-i', mp4, '-frames:v', '1', '-vf', f'scale={w}:{h},format=gray', '-f', 'rawvideo', '-'], capture_output=True)
    if len(r.stdout) != w * h: return None
    return np.frombuffer(r.stdout, np.uint8).reshape(h, w).astype(np.float32)


def still(mp4, t, out):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{max(0, t):.3f}', '-i', mp4, '-frames:v', '1', '-vf', 'scale=640:360', '-q:v', '4', out], capture_output=True)
    return os.path.exists(out)


def run(story_dir, final=None):
    tl = json.load(open(os.path.join(story_dir, 'build', 'timeline.json'), encoding='utf8'))
    Q = common.config()['qc']
    sdir = os.path.join(story_dir, 'build', 'scenes'); pdir = os.path.join(story_dir, 'build', 'previews'); os.makedirs(pdir, exist_ok=True)
    rows, sheet = [], []
    for sc in tl['scenes']:
        sid = sc['id']; mp4 = os.path.join(sdir, sid + '.mp4'); issues, warns = [], []
        f0, f1 = round(sc['start'] * FPS), round((sc['start'] + sc['dur']) * FPS); want = f1 - f0
        err = os.path.join(sdir, sid + '.error.txt')
        if os.path.exists(err): issues.append('render failed: ' + open(err, encoding='utf8').read().split('\n')[1][:200])
        if not os.path.exists(mp4):
            issues.append('scene video missing'); rows.append({'id': sid, 'status': 'fail', 'issues': issues, 'warnings': warns}); continue
        got = common.ffprobe_frames(mp4)
        if got != want: issues.append(f'frame count {got} != {want}')
        # blank / motion
        tr = sc.get('transition'); trt = tr.get('type') if isinstance(tr, dict) else (tr or 'cut')
        trd = {'cut': 0, 'whip': .32, 'dissolve': .45, 'fade': .7, 'zoom': .4, 'flash': .3, 'slide': .4}.get(trt, .8)
        if isinstance(tr, dict) and tr.get('dur') is not None: trd = float(tr['dur'])
        t_lo = min(sc['dur'] * .5, trd + .1)
        ts = [t_lo + (sc['dur'] * .95 - t_lo) * k for k in (0, .25, .5, .75, 1)]
        fr = [grab(mp4, t) for t in ts]
        if any(f is None for f in fr): issues.append('could not decode frames')
        else:
            std = min(float(f.std()) for f in fr)
            if std < Q['min_luma_std']: issues.append(f'frame looks blank (luma std {std:.1f})')
            motion = [float(np.abs(fr[i + 1] - fr[i]).mean()) for i in range(len(fr) - 1)]
            short = [grab(mp4, sc['dur'] * .5 + .25)]
            micro = float(np.abs(short[0] - fr[2]).mean()) if short[0] is not None else 0
            if max(motion) < Q['min_motion'] and micro < Q['min_motion'] * .5: issues.append(f'no visible movement (max diff {max(motion):.2f})')
            elif max(motion) < Q['min_motion'] * 2: warns.append(f'very little movement (max diff {max(motion):.2f})')
        # actor placement from the renderer's probes
        pj = os.path.join(sdir, sid + '.probe.json')
        if os.path.exists(pj):
            pr = json.load(open(pj, encoding='utf8'))
            cam = sc.get('camera') or {}; keys = cam.get('keys') or [cam]
            for p in pr['probes']:
                key = [k for k in keys if float(k.get('at', 0) or 0) <= p['t'] + 1e-6][-1] if keys else {}
                focus = key.get('focus'); focus = set([focus] if isinstance(focus, str) else focus or [])
                shot = key.get('shot', 'wide')
                acts = p.get('actors', [])
                if acts and not any(a['onScreen'] for a in acts) and not any(x.get('to') for a in sc.get('actors', []) for x in a.get('actions', [])):
                    warns.append(f"no actor on screen at {p['t']}s")
                for a in acts:
                    hx, hy = a['head']; r = 90 * a['scale']
                    if not a['onScreen'] and a['key'] in focus: issues.append(f"{a['key']} is the camera focus but off screen at {p['t']}s")
                    elif a['onScreen'] and hy - r < -r * .5 and shot not in ('close', 'closeup', 'ecu', 'medium_close'): warns.append(f"{a['key']}'s head is cut at the top at {p['t']}s")
            for line in pr.get('logs', []):
                if 'error' in line.lower(): issues.append('page error: ' + line[:200])
        # voice inside scene
        for sg in sc.get('segments', []):
            if sg['e'] > sc['dur'] + .01: issues.append(f'line "{sg["text"][:30]}..." runs past the scene end')
        if sc['dur'] > 22: warns.append(f'long scene ({sc["dur"]:.1f}s) - consider a camera key or a split')
        if len(sc.get('actors', [])) == 0 and not sc.get('props') and not sc.get('overlays'): warns.append('no actors, props or overlays')
        mid = os.path.join(pdir, f'{sid}.jpg'); still(mp4, sc['dur'] * .5, mid)
        for k, t in (('a', .12), ('c', .88)): still(mp4, sc['dur'] * t, os.path.join(pdir, f'{sid}_{k}.jpg'))
        status = 'fail' if issues else 'warn' if warns else 'ok'
        rows.append({'id': sid, 'status': status, 'issues': issues, 'warnings': warns, 'dur': sc['dur']})
        cam = (sc.get('camera') or {}); shot = cam.get('shot') or ((cam.get('keys') or [{}])[0].get('shot')) or 'wide'
        sheet.append({'img': mid, 'label': f'{sid}  {sc["dur"]:.1f}s', 'sub': f'{sc.get("location")} | {shot}', 'status': status})
    # final video
    fin = {}
    if final and os.path.exists(final):
        r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,duration,sample_rate', '-of', 'json', final], capture_output=True, text=True)
        st = json.loads(r.stdout or '{}').get('streams', [])
        v = next((s for s in st if s['codec_type'] == 'video'), {}); a = next((s for s in st if s['codec_type'] == 'audio'), {})
        vd, ad = float(v.get('duration', 0) or 0), float(a.get('duration', 0) or 0)
        fin = {'file': final, 'video': f"{v.get('codec_name')} {v.get('width')}x{v.get('height')} @ {v.get('r_frame_rate')}", 'audio': f"{a.get('codec_name')} {a.get('sample_rate')} Hz", 'video_s': vd, 'audio_s': ad, 'timeline_s': tl['duration'], 'issues': []}
        if v.get('width') != W or v.get('height') != H: fin['issues'].append('not 1920x1080')
        if v.get('r_frame_rate') != '30/1': fin['issues'].append('not 30 fps')
        if a.get('codec_name') != 'aac': fin['issues'].append('audio is not AAC')
        if abs(vd - ad) > 1.5 / FPS + .03: fin['issues'].append(f'audio/video length differ by {abs(vd - ad):.3f}s')
        if abs(vd - tl['duration']) > 2 / FPS: fin['issues'].append(f'video is {vd:.2f}s, timeline is {tl["duration"]:.2f}s')
        ld = subprocess.run(['ffmpeg', '-v', 'info', '-i', final, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
        try:
            summ = ld[ld.rindex('Summary:'):]
            fin['lufs'] = float(summ.split('I:')[1].split('LUFS')[0]); fin['true_peak'] = float(summ.split('Peak:')[1].split('dBFS')[0])
            if abs(fin['lufs'] - common.config()['audio']['lufs']) > 2: fin['issues'].append(f"loudness {fin['lufs']} LUFS")
            if fin['true_peak'] > -0.5: fin['issues'].append(f"true peak {fin['true_peak']} dBFS (risk of clipping)")
        except Exception:
            fin['issues'].append('could not measure loudness')
    nfail = sum(r['status'] == 'fail' for r in rows) + (1 if fin.get('issues') else 0); nwarn = sum(r['status'] == 'warn' for r in rows)
    rep = {'title': tl['title'], 'scenes': rows, 'final': fin, 'failures': nfail, 'warnings': nwarn}
    json.dump(rep, open(os.path.join(story_dir, 'build', 'qc_report.json'), 'w', encoding='utf8'), indent=1)
    md = [f"# QC report: {tl['title']}", '', f"{len(rows)} scenes, {tl['duration']:.1f} s ({tl['duration'] / 60:.2f} min). **{nfail} failures, {nwarn} warnings.**", '']
    if fin:
        md += ['## Final video', f"- {fin['file']}", f"- video {fin['video']}, {fin['video_s']:.2f} s; audio {fin['audio']}, {fin['audio_s']:.2f} s; loudness {fin.get('lufs')} LUFS, true peak {fin.get('true_peak')} dBFS"] + [f'- **{x}**' for x in fin['issues']] + ['']
    md += ['## Scenes', '', '| scene | status | notes |', '|---|---|---|']
    for r in rows:
        md.append(f"| {r['id']} | {r['status']} | {'; '.join(r['issues'] + r['warnings']) or ''} |")
    md += ['', 'Re-render a shot: `wis render <project> --only s012` then `wis final <project>`.']
    open(os.path.join(story_dir, 'build', 'qc_report.md'), 'w', encoding='utf8').write('\n'.join(md))
    items = os.path.join(story_dir, 'build', 'sheet_items.json'); json.dump(sheet, open(items, 'w'))
    subprocess.run([common.node(), os.path.join(common.STUDIO, 'tools', 'sheet.cjs'), items, os.path.join(story_dir, 'build', 'contact_sheet.jpg'), str(Q['contact_cols'])])
    print(f"QC: {len(rows)} scenes, {nfail} failures, {nwarn} warnings -> {os.path.join(story_dir, 'build', 'qc_report.md')}")
    for r in rows:
        if r['status'] != 'ok': print(f"  {r['id']} {r['status']}: {'; '.join(r['issues'] + r['warnings'])[:220]}")
    if fin.get('issues'): print('  final:', '; '.join(fin['issues']))
    return rep


if __name__ == '__main__':
    rep = run(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
    sys.exit(1 if rep['failures'] else 0)
