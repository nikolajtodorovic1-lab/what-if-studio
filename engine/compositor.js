// What If Studio — compositor: scene cache, transitions, colour grade, word-by-word captions, validation.
// Page API used by tools/render.cjs: WIS.boot(story) -> {errors}, WIS.renderFrame(sceneIndex, frame), WIS.grab(q), WIS.probe(i, t)
'use strict';
(function () {
const W = 1920, H = 1080, FPS = 30;
const canvas = document.getElementById('c'); canvas.width = W; canvas.height = H;
const out = canvas.getContext('2d');
const bufA = makeCanvas(W, H), bufB = makeCanvas(W, H), ctxA = bufA.getContext('2d'), ctxB = bufB.getContext('2d');
const cache = new Map();
let STORY = null;

function boot(story) {
  STORY = story; cache.clear();
  story.config = Object.assign({ captions: true, captionY: 885, captionSize: 74, highlight: '#5ee35a', bgBlur: 6, handheld: 3, vignette: .22, charScale: 1 }, story.config || {});
  story.cast = story.cast || {};
  story.scenes.forEach(sc => { sc._chunks = chunks(sc); });
  return { errors: validate(story), scenes: story.scenes.length };
}
function prep(i) {
  if (cache.has(i)) return cache.get(i);
  const p = WIS.Director.prepare(STORY.scenes[i], STORY);
  cache.set(i, p); if (cache.size > 3) cache.delete(cache.keys().next().value);
  return p;
}
// ---------- grade ----------
const LIGHT = {
  day: {}, none: {}, indoor: { mul: ['#ffe9c8', .08] }, warm: { mul: ['#ffd9a8', .14] }, night: { mul: ['#6d78b8', .3], vig: .4 },
  evening: { over: ['#ff9a4a', .14], vig: .3 }, dark: { mul: ['#5a5b75', .45], vig: .6 }, cold: { mul: ['#9cc2ff', .18] },
  dream: { over: ['#ffffff', .12], vig: .35 }, flashback: { sepia: .7, vig: .55 }, danger: { over: ['#ff2a2a', .16], vig: .5 }, toxic: { over: ['#7aff5a', .14], vig: .45 },
};
function grade(ctx, sc) {
  const L = LIGHT[sc.lighting] || (sc.time === 'night' ? LIGHT.night : sc.time === 'evening' ? LIGHT.evening : LIGHT.day);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (L.sepia) { ctx.globalCompositeOperation = 'color'; ctx.fillStyle = `rgba(150,110,60,${L.sepia})`; ctx.fillRect(0, 0, W, H); }
  if (L.mul) { ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = L.mul[1]; ctx.fillStyle = L.mul[0]; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  if (L.over) { ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = rgba(L.over[0], L.over[1] * 2); ctx.fillRect(0, 0, W, H); }
  ctx.globalCompositeOperation = 'source-over';
  const vig = L.vig != null ? L.vig : STORY.config.vignette;
  if (vig > 0) { const g = ctx.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, W * .72); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(6,4,14,${vig})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
}
// ---------- captions: short word groups, words appear as they are spoken, one key word in green ----------
const STOP = new Set('the a an and or but of to in on at for with from by as is are was were be been being it its this that these those you your yours i me my we our they them their he she his her him not no so if then than just very can will would could should do does did have has had into out up down over about after before what when where which who whom why how all any each every some more most other such only own same too also there here because while until again further once both few nor off very ever even still yet much many lot lots get got let make made thing things way really going gonna like well now'.split(' '));
const clean = w => w.replace(/^[^\p{L}\p{N}$]+|[^\p{L}\p{N}%']+$/gu, '');
function chunks(sc) {
  const ws = (sc.words || []).filter(w => clean(w.w)); const out = []; let cur = null;
  ws.forEach((w, i) => {
    const prev = ws[i - 1];
    const brk = !cur || cur.words.length >= 4 || (cur.text + ' ' + clean(w.w)).length > 24 || (prev && /[.,?!;:]$/.test(prev.w)) || (prev && prev.seg !== w.seg) || (prev && w.s - prev.e > .5);
    if (brk) { cur = { words: [w], text: clean(w.w), s: w.s, e: w.e }; out.push(cur); } else { cur.words.push(w); cur.text += ' ' + clean(w.w); cur.e = w.e; }
  });
  out.forEach((c, i) => {
    const n = out[i + 1]; c.end = n && n.s - c.e < .6 ? n.s : c.e + .35;
    let hi = c.words.findIndex(w => w.hl);
    if (hi < 0 && !c.words.some(w => w.nohl)) {
      let best = -1, score = 0;
      c.words.forEach((w, j) => { const t = clean(w.w).toLowerCase(); let s = /\d/.test(t) ? 100 : STOP.has(t) ? 0 : t.length >= 4 ? t.length : 0; if (s > score) { score = s; best = j; } });
      hi = c.words.length >= 2 || score >= 100 ? best : -1;
    }
    c.hi = hi;
  });
  return out;
}
function drawCaptions(ctx, sc, t) {
  if (!STORY.config.captions || sc.captions === false || !sc._chunks) return;
  const c = sc._chunks.find(c => t >= c.s - .05 && t < c.end); if (!c) return;
  const size = STORY.config.captionSize, y = STORY.config.captionY;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.font = `700 ${size}px Poppins`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const parts = c.words.map(w => clean(w.w)); const space = ctx.measureText(' ').width; const widths = parts.map(p => ctx.measureText(p).width);
  let total = widths.reduce((a, b) => a + b, 0) + space * (parts.length - 1); let k = Math.min(1, 1600 / total);
  let x = W / 2 - total * k / 2;
  c.words.forEach((w, j) => {
    const vis = t >= w.s - .04; if (!vis) { x += (widths[j] + space) * k; return; }
    const pop = EASE.back(clamp((t - w.s + .04) / .14)); const sz = size * k * (.8 + .2 * pop);
    const cx = x + widths[j] * k / 2; const col = j === c.hi ? STORY.config.highlight : '#ffffff';
    ctx.save(); ctx.translate(cx, y); ctx.font = `700 ${sz}px Poppins`; ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5; ctx.lineJoin = 'round'; ctx.lineWidth = sz * .17; ctx.strokeStyle = '#0d0d10'; ctx.strokeText(parts[j], 0, 0);
    ctx.shadowColor = 'transparent'; ctx.fillStyle = col; ctx.fillText(parts[j], 0, 0); ctx.restore();
    x += (widths[j] + space) * k;
  });
  ctx.restore();
}
function renderSceneTo(ctx, i, t) {
  const p = prep(i), sc = STORY.scenes[i];
  WIS.Director.drawWorld(ctx, p, t);
  grade(ctx, sc);
  WIS.Director.drawOverlays(ctx, p, t);
  drawCaptions(ctx, sc, t);
  if (STORY.config.watermark) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = .75; text(ctx, STORY.config.watermark, W - 36, H - 34, 30, '#fff', '#111', 6, 'Poppins', 700, 'right', 'bottom'); ctx.restore(); }
}
// ---------- transitions (inside the incoming scene's first frames) ----------
const TR = { cut: 0, whip: .32, dissolve: .45, fade: .7, zoom: .4, flash: .3, slide: .4 };
function transitionOf(sc) { const tr = typeof sc.transition === 'object' && sc.transition ? sc.transition : { type: sc.transition || 'cut' }; return { type: tr.type || 'cut', dur: tr.dur != null ? tr.dur : (TR[tr.type || 'cut'] || 0) }; }
function blurBlit(src, dx, blur, alpha = 1) { const n = blur > 2 ? 9 : 1; out.save(); out.setTransform(1, 0, 0, 1, 0, 0); for (let k = 0; k < n; k++) { const off = n > 1 ? (k / (n - 1) - .5) * blur : 0; out.globalAlpha = alpha / (n > 1 ? (k + 1) * .5 + .5 : 1); out.drawImage(src, dx + off, 0); } out.restore(); }
function renderFrame(i, f) {
  const sc = STORY.scenes[i], t = f / FPS; const tr = transitionOf(sc);
  if (i === 0 || tr.dur <= 0 || t >= tr.dur || tr.type === 'cut') { renderSceneTo(out, i, t); return; }
  const prev = STORY.scenes[i - 1], k = t / tr.dur;
  renderSceneTo(ctxA, i, t); renderSceneTo(ctxB, i - 1, prev.dur + t);
  out.save(); out.setTransform(1, 0, 0, 1, 0, 0); out.fillStyle = '#000'; out.fillRect(0, 0, W, H);
  if (tr.type === 'whip') { const e = EASE.inOut(k); blurBlit(bufB, -e * W, 300 * Math.sin(k * Math.PI)); blurBlit(bufA, (1 - e) * W, 300 * Math.sin(k * Math.PI)); }
  else if (tr.type === 'slide') { const e = EASE.inOut(k); out.drawImage(bufB, -e * W * .3, 0); out.drawImage(bufA, (1 - e) * W, 0); }
  else if (tr.type === 'dissolve') { out.drawImage(bufB, 0, 0); out.globalAlpha = smooth(k); out.drawImage(bufA, 0, 0); }
  else if (tr.type === 'fade') { if (k < .5) { out.drawImage(bufB, 0, 0); out.fillStyle = `rgba(0,0,0,${smooth(k * 2)})`; out.fillRect(0, 0, W, H); } else { out.drawImage(bufA, 0, 0); out.fillStyle = `rgba(0,0,0,${1 - smooth((k - .5) * 2)})`; out.fillRect(0, 0, W, H); } }
  else if (tr.type === 'zoom') { const e = EASE.in(k); out.save(); out.translate(W / 2, H / 2); out.scale(1 + e * .8, 1 + e * .8); out.globalAlpha = 1 - smooth(k); out.drawImage(bufB, -W / 2, -H / 2); out.restore(); out.save(); out.translate(W / 2, H / 2); const s2 = .82 + .18 * EASE.out(k); out.scale(s2, s2); out.globalAlpha = smooth(k); out.drawImage(bufA, -W / 2, -H / 2); out.restore(); }
  else if (tr.type === 'flash') { out.drawImage(k < .5 ? bufB : bufA, 0, 0); out.fillStyle = `rgba(255,255,255,${1 - Math.abs(k - .5) * 2})`; out.fillRect(0, 0, W, H); }
  else out.drawImage(bufA, 0, 0);
  out.restore();
}
// ---------- validation: every name a scene uses must exist ----------
function validate(story) {
  const errs = []; const A = WIS.Actions.A, P = WIS.Props.P, HP = WIS.Props.held;
  (story.scenes || []).forEach((sc, i) => {
    const id = sc.id || `#${i}`; const e = m => errs.push(`${id}: ${m}`);
    if (!(sc.dur > 0)) e(`duration must be > 0 (got ${sc.dur})`);
    if (!WIS.ENV[sc.location]) e(`unknown location "${sc.location}" (known: ${Object.keys(WIS.ENV).join(', ')})`);
    if (sc.lighting && !LIGHT[sc.lighting]) e(`unknown lighting "${sc.lighting}"`);
    const keys = new Set();
    (sc.actors || []).forEach(a => {
      keys.add(a.as || a.id); const L = Object.assign({}, (story.cast || {})[a.id] || {}, a);
      if (L.outfit && !WIS.Stick.OUTFITS[L.outfit]) e(`actor "${a.id}": unknown outfit "${L.outfit}"`);
      if (L.hat && !WIS.Stick.hats.includes(L.hat)) e(`actor "${a.id}": unknown hat "${L.hat}"`);
      if (L.hair && !WIS.Stick.hairs.includes(L.hair)) e(`actor "${a.id}": unknown hair "${L.hair}"`);
      [a.do || a.action].concat((a.actions || []).map(x => x.do)).filter(Boolean).forEach(n => { if (!A[n]) e(`actor "${a.id}": unknown action "${n}"`); });
      [a.expr].concat((a.actions || []).map(x => x.expr)).filter(Boolean).forEach(n => { if (!WIS.Stick.EXPR[n]) e(`actor "${a.id}": unknown expression "${n}"`); });
      [a.hold].concat((a.actions || []).map(x => x.hold)).filter(Boolean).forEach(h => { const ty = typeof h === 'string' ? h : h.type; if (ty && !HP[ty]) e(`actor "${a.id}": unknown held prop "${ty}"`); });
    });
    (sc.props || []).forEach(p => { if (!P[p.type]) e(`unknown prop "${p.type}"`); });
    (sc.fx || []).forEach(f => { if (!WIS.Director.FX[f.type]) e(`unknown fx "${f.type}"`); if (f.target && !keys.has(f.target)) e(`fx "${f.type}" targets "${f.target}", who is not in the scene`); });
    (sc.overlays || []).forEach(o => { if (!WIS.OV[o.type]) e(`unknown overlay "${o.type}"`); if (o.type === 'icon' && !WIS.ICON[o.icon || o.name || 'check']) e(`unknown icon "${o.icon}"`); if (o.target && !keys.has(o.target)) e(`overlay "${o.type}" targets "${o.target}", who is not in the scene`); });
    const cam = sc.camera || {}; (cam.keys || [cam]).forEach(k => { if (k.shot && !WIS.Director.SHOT[k.shot]) e(`unknown camera shot "${k.shot}"`); if (k.move && !WIS.Director.MOVE[k.move]) e(`unknown camera move "${k.move}"`); [].concat(k.focus || []).forEach(x => { if (!keys.has(x)) e(`camera focus "${x}" is not in the scene`); }); });
    if (!(transitionOf(sc).type in TR)) e(`unknown transition "${transitionOf(sc).type}"`);
  });
  return errs;
}
WIS.boot = boot; WIS.renderFrame = renderFrame; WIS.validate = validate; WIS.LIGHT = LIGHT; WIS.TRANSITIONS = TR;
WIS.grab = (q = .92) => canvas.toDataURL('image/jpeg', q);
WIS.probe = (i, t) => { renderFrame(i, Math.round(t * FPS)); return WIS.Director.probe(prep(i), t); };
WIS.catalog = () => ({ locations: Object.keys(WIS.ENV), actions: WIS.Actions.names, expressions: Object.keys(WIS.Stick.EXPR), outfits: WIS.Stick.outfits, hats: WIS.Stick.hats, hair: WIS.Stick.hairs, accessories: WIS.Stick.accs, props: WIS.Props.names, held: WIS.Props.heldNames, fx: WIS.FXNames, overlays: WIS.OVNames, icons: WIS.iconNames, shots: Object.keys(WIS.Director.SHOT), moves: Object.keys(WIS.Director.MOVE), lighting: Object.keys(LIGHT), transitions: Object.keys(TR) });
window.WIS_READY = true;
})();
