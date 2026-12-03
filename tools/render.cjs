#!/usr/bin/env node
// What If Studio — renders a story timeline scene by scene in headless Chromium (Playwright) and
// encodes each scene to its own MP4 (h264_nvenc on NVIDIA GPUs, libx264 otherwise). Scenes are cached by a hash
// of everything that affects their pixels, so editing one scene re-renders only that scene.
//
//   node render.cjs scenes  <timeline.json> <outDir> [--only s001,s004] [--force] [--workers N] [--encoder auto|nvenc|x264]
//   node render.cjs stills  <timeline.json> <outDir> <s001@1.5,s004@50%,...>
//   node render.cjs probe   <timeline.json> <outFile.json>        (actor positions + validation, no video)
//   node render.cjs validate <timeline.json>
'use strict';
const path = require('path'), fs = require('fs'), crypto = require('crypto'), { spawn, spawnSync } = require('child_process'), url = require('url'), os = require('os');
const STUDIO = path.resolve(__dirname, '..');
function req(name) { for (const p of [path.join(STUDIO, 'node_modules', name), name]) { try { return require(p); } catch (e) { /* next */ } } throw new Error(`cannot load ${name}: run install.ps1 (or "npm install" in the what-if-studio folder)`); }
const { chromium } = req('playwright');
const FPS = 30, W = 1920, H = 1080;

const args = process.argv.slice(2);
const mode = args[0];
const flag = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
const cfg = (() => { try { return JSON.parse(fs.readFileSync(path.join(STUDIO, 'config.json'), 'utf8')); } catch (e) { return {}; } })();
const R = cfg.render || {};

function engineHash() { const h = crypto.createHash('sha1'); const d = path.join(STUDIO, 'engine'); fs.readdirSync(d).filter(f => f.endsWith('.js') || f.endsWith('.html')).sort().forEach(f => h.update(fs.readFileSync(path.join(d, f)))); return h.digest('hex').slice(0, 12); }
function pickEncoder(want) {
  if (want === 'x264') return 'x264';
  const probe = spawnSync('ffmpeg', ['-hide_banner', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=256x256:r=30:d=0.2', '-c:v', 'h264_nvenc', '-f', 'null', '-'], { encoding: 'utf8' });
  if (probe.status === 0) return 'nvenc';
  if (want === 'nvenc') console.log('warning: h264_nvenc is not usable here, falling back to libx264');
  return 'x264';
}
function encArgs(enc, out) {
  const common = ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-'];
  const v = enc === 'nvenc' ? ['-c:v', 'h264_nvenc', '-preset', 'p5', '-tune', 'hq', '-rc', 'vbr', '-cq', String(R.cq || 19), '-b:v', '0', '-profile:v', 'high']
    : ['-c:v', 'libx264', '-preset', R.x264preset || 'medium', '-crf', String(R.crf || 18), '-profile:v', 'high'];
  return common.concat(v, ['-pix_fmt', 'yuv420p', '-r', String(FPS), '-g', '60', '-movflags', '+faststart', out]);
}
async function openPage(browser, story, extraJs) {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const logs = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', e => logs.push(`[pageerror] ${e.message}`));
  await page.goto(url.pathToFileURL(path.join(STUDIO, 'engine', 'index.html')).href);
  await page.waitForFunction(() => window.WIS_READY);
  await page.evaluate(() => window.WIS_FONTS);
  for (const js of extraJs) await page.addScriptTag({ path: js });
  const res = await page.evaluate(s => WIS.boot(s), story);
  page._logs = logs;
  return { page, res };
}
function loadStory(tl) {
  if (!tl || !fs.existsSync(tl)) return { story: { scenes: [], characters: {}, teams: {} }, extra: [], dir: process.cwd() };
  const story = JSON.parse(fs.readFileSync(tl, 'utf8'));
  const dir = path.dirname(path.resolve(tl));
  const extra = (story.customJs || []).map(f => path.resolve(dir, f)).filter(f => fs.existsSync(f));
  return { story, extra, dir };
}
function sceneHash(story, i, eng, enc) {
  const sc = story.scenes[i]; const h = crypto.createHash('sha1');
  h.update(eng + enc + JSON.stringify(story.config || {}) + JSON.stringify(sc));
  const prev = story.scenes[i - 1]; if (prev && sc.transition && sc.transition !== 'cut') h.update(JSON.stringify(prev));
  h.update(JSON.stringify(story.cast || {}));
  (story.customJs || []).forEach(f => { try { h.update(fs.readFileSync(path.resolve(story._dir, f))); } catch (e) { } });
  return h.digest('hex').slice(0, 16);
}
const frameSpan = (sc) => [Math.round(sc.start * FPS), Math.round((sc.start + sc.dur) * FPS)];

async function renderScenes(tl, outDir) {
  const { story, extra, dir } = loadStory(tl); story._dir = dir;
  fs.mkdirSync(outDir, { recursive: true });
  const enc = pickEncoder(flag('encoder', R.encoder || 'auto'));
  const eng = engineHash();
  const only = flag('only') ? String(flag('only')).split(',') : null, force = !!flag('force');
  const todo = [];
  story.scenes.forEach((sc, i) => {
    const id = sc.id || `s${String(i + 1).padStart(3, '0')}`; sc.id = id;
    if (only && !only.includes(id)) return;
    const hash = sceneHash(story, i, eng, enc), mp4 = path.join(outDir, id + '.mp4'), hf = path.join(outDir, id + '.hash');
    if (!force && fs.existsSync(mp4) && fs.existsSync(hf) && fs.readFileSync(hf, 'utf8') === hash) return;
    todo.push({ i, id, hash, mp4, hf });
  });
  const workers = Math.max(1, Math.min(Number(flag('workers', R.workers || Math.max(2, Math.min(8, Math.floor(os.cpus().length / 3))))), todo.length || 1));
  console.log(`encoder ${enc} | engine ${eng} | ${story.scenes.length} scenes, ${todo.length} to render, ${story.scenes.length - todo.length} cached | ${workers} workers`);
  if (!todo.length) return { failed: [] };
  const gpu = R.chromiumGpu === false ? [] : ['--enable-gpu-rasterization', '--ignore-gpu-blocklist'];
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files', ...gpu] });
  const failed = []; let next = 0; const T0 = Date.now(); let framesDone = 0;
  const totalFrames = todo.reduce((a, j) => { const [f0, f1] = frameSpan(story.scenes[j.i]); return a + f1 - f0; }, 0);
  async function worker(w) {
    const { page, res } = await openPage(browser, story, extra);
    if (res.errors.length && w === 0) { console.log('validation errors:\n  ' + res.errors.join('\n  ')); }
    while (next < todo.length) {
      const job = todo[next++]; const sc = story.scenes[job.i]; const [f0, f1] = frameSpan(sc); const n = f1 - f0;
      const tmp = job.mp4.replace(/\.mp4$/, '.part.mp4'); const t0 = Date.now();
      try {
        const scErr = res.errors.filter(e => e.startsWith(job.id + ':')); if (scErr.length) throw new Error('scene spec is invalid:\n  ' + scErr.join('\n  '));
        const ff = spawn('ffmpeg', encArgs(enc, tmp), { stdio: ['pipe', 'ignore', 'pipe'] }); let ffErr = '';
        ff.stderr.on('data', d => { ffErr += d; }); const done = new Promise(r => ff.on('close', r));
        for (let f = 0; f < n; f++) {
          const d = await page.evaluate(([i, f]) => { WIS.renderFrame(i, f); return WIS.grab(.93); }, [job.i, f]);
          if (!ff.stdin.write(Buffer.from(d.slice(d.indexOf(',') + 1), 'base64'))) await new Promise(r => ff.stdin.once('drain', r));
          framesDone++;
        }
        ff.stdin.end(); const code = await done;
        if (code !== 0) throw new Error('ffmpeg failed: ' + ffErr.trim().slice(-400));
        fs.renameSync(tmp, job.mp4); fs.writeFileSync(job.hf, job.hash);
        const pr = await page.evaluate(([i, d]) => [.1, .5, .9].map(k => Object.assign({ t: +(d * k).toFixed(2) }, WIS.probe(i, d * k))), [job.i, sc.dur]);
        fs.writeFileSync(path.join(outDir, job.id + '.probe.json'), JSON.stringify({ id: job.id, frames: n, dur: sc.dur, probes: pr, logs: page._logs.splice(0) }, null, 1));
        try { fs.unlinkSync(path.join(outDir, job.id + '.error.txt')); } catch (e) { }
        const el = (Date.now() - T0) / 1000, rate = framesDone / el;
        console.log(`[w${w}] ${job.id} ${n} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s | ${framesDone}/${totalFrames} frames, ${rate.toFixed(1)} fps, eta ${((totalFrames - framesDone) / Math.max(.1, rate)).toFixed(0)}s`);
      } catch (e) {
        failed.push(job.id); try { fs.unlinkSync(tmp); } catch (_) { }
        fs.writeFileSync(path.join(outDir, job.id + '.error.txt'), `${job.id} failed to render\n${e.stack || e}\n\npage log:\n${page._logs.join('\n')}\n\nre-render with: wis render <project> --only ${job.id}\n`);
        console.log(`[w${w}] FAILED ${job.id}: ${String(e.message || e).split('\n')[0]}  (details: ${job.id}.error.txt)`);
      }
    }
    await page.close();
  }
  await Promise.all(Array.from({ length: workers }, (_, w) => worker(w)));
  await browser.close();
  console.log(`rendered ${todo.length - failed.length}/${todo.length} scenes in ${((Date.now() - T0) / 1000).toFixed(0)}s` + (failed.length ? ` | FAILED: ${failed.join(', ')}` : ''));
  return { failed };
}
async function stills(tl, outDir, list) {
  const { story, extra } = loadStory(tl); fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const { page, res } = await openPage(browser, story, extra);
  if (res.errors.length) console.log('validation errors:\n  ' + res.errors.join('\n  '));
  const ids = story.scenes.map((s, i) => s.id || `s${String(i + 1).padStart(3, '0')}`);
  const items = list === 'all' ? story.scenes.map((s, i) => `${ids[i]}@50%`) : list.split(',');
  for (const it of items) {
    const [id, at] = it.split('@'); const i = ids.indexOf(id); if (i < 0) { console.log('no scene', id); continue; }
    const sc = story.scenes[i]; const t = String(at || '50%').endsWith('%') ? sc.dur * parseFloat(at || '50') / 100 : parseFloat(at);
    const d = await page.evaluate(([i, f]) => { WIS.renderFrame(i, f); return WIS.grab(.9); }, [i, Math.min(Math.round(t * FPS), Math.round(sc.dur * FPS) - 1)]);
    const f = path.join(outDir, `${id}_${t.toFixed(2)}.jpg`); fs.writeFileSync(f, Buffer.from(d.slice(d.indexOf(',') + 1), 'base64')); console.log('wrote', f);
  }
  if (page._logs.length) console.log(page._logs.join('\n'));
  await browser.close();
}
async function validateOnly(tl) {
  const { story, extra } = loadStory(tl);
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const { page, res } = await openPage(browser, story, extra);
  const cat = await page.evaluate(() => WIS.catalog());
  await browser.close();
  return { errors: res.errors, catalog: cat };
}
(async () => {
  try {
    if (mode === 'scenes') { const r = await renderScenes(args[1], args[2]); process.exit(r.failed.length ? 2 : 0); }
    else if (mode === 'stills') await stills(args[1], args[2], args[3] || 'all');
    else if (mode === 'validate' || mode === 'catalog') { const r = await validateOnly(args[1]); if (mode === 'catalog') console.log(JSON.stringify(r.catalog, null, 1)); else { console.log(r.errors.length ? r.errors.join('\n') : 'valid'); process.exit(r.errors.length ? 3 : 0); } }
    else { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 9).join('\n')); process.exit(1); }
  } catch (e) { console.error(e.stack || e); process.exit(1); }
})();
