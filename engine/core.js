// What If Studio — core helpers (math, easing, keyframes, drawing primitives).
// Derived from the stick-figure skill (claude-animation-skills) and Football Cartoon Studio.
'use strict';
const WIS = window.WIS = window.WIS || {};
WIS.W = 1920; WIS.H = 1080; WIS.FPS = 30;
const INK = WIS.INK = '#141114';
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const inv = (a, b, v) => (b === a ? 1 : clamp((v - a) / (b - a)));
const smooth = t => t * t * (3 - 2 * t);
const EASE = {
  linear: t => t,
  in: t => t * t * t,
  out: t => 1 - Math.pow(1 - t, 3),
  inOut: t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  sine: t => .5 - Math.cos(Math.PI * t) / 2,
  back: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  elastic: t => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - .75) * TAU / 3) + 1),
  bounce: t => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375; return n * (t -= 2.625 / d) * t + .984375; },
};
const ease = EASE.inOut;
// keyframes [[t, v, easeName?], ...]; v number or array
function kf(t, keys, fn = ease) {
  if (!keys.length) return 0;
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1, e1] = keys[i + 1];
    if (t <= t1) {
      const f = typeof e1 === 'string' ? EASE[e1] : (e1 || fn);
      const e = f(inv(t0, t1, t));
      if (Array.isArray(v0)) return v0.map((x, j) => lerp(x, v1[j], e));
      return lerp(v0, v1, e);
    }
  }
  return keys[keys.length - 1][1];
}
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }
function hashStr(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
// smooth deterministic noise in [-1,1]
function noise1(t, seed = 0) { return Math.sin(t * 1.31 + seed * 3.7) * .5 + Math.sin(t * 2.71 + seed * 1.3 + 1.7) * .3 + Math.sin(t * 5.13 + seed * .7 + .4) * .2; }
function shake(t, amp, freq = 1, seed = 0) { return [amp * noise1(t * 6 * freq, seed), amp * noise1(t * 6 * freq, seed + 9)]; }

// colour helpers
function hexToRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgbToHex(r, g, b) { return '#' + [r, g, b].map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join(''); }
function shade(hex, k) { // k<0 darker, k>0 lighter
  const [r, g, b] = hexToRgb(hex);
  if (k < 0) return rgbToHex(r * (1 + k), g * (1 + k), b * (1 + k));
  return rgbToHex(r + (255 - r) * k, g + (255 - g) * k, b + (255 - b) * k);
}
function mix(a, b, t) { const A = hexToRgb(a), B = hexToRgb(b); return rgbToHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)); }
function rgba(hex, a) { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; }

// ---------- drawing primitives ----------
function pathPts(ctx, pts, close = true) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); if (close) ctx.closePath(); }
function smoothPath(ctx, pts, close = true) { // quadratic smoothing through midpoints
  const n = pts.length; ctx.beginPath();
  if (!close) { ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < n - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); } ctx.lineTo(pts[n - 1][0], pts[n - 1][1]); return; }
  const m = (i) => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2];
  let s = m(n - 1); ctx.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) { const e = m(i); ctx.quadraticCurveTo(pts[i][0], pts[i][1], e[0], e[1]); }
  ctx.closePath();
}
function fillStroke(ctx, fill, lw = 5, stroke = INK) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw > 0) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
}
function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(.01, r), 0, TAU); }
function ellipse(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(.01, rx), Math.max(.01, ry), rot, 0, TAU); }
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function strokeLine(ctx, pts, lw, col = INK, cap = 'round') { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.lineCap = cap; ctx.lineJoin = 'round'; ctx.stroke(); }
// a limb: outline pass then colour pass (call both passes for a group to merge outlines)
function tube(ctx, pts, w, col, ol = 5, pass = 3) {
  if (pass & 1) strokeLine(ctx, pts, w + ol * 2, INK);
  if (pass & 2) strokeLine(ctx, pts, w, col);
}
function text(ctx, str, x, y, size, fill = '#fff', stroke = INK, sw = 0, font = 'Anton', weight = 400, align = 'center', base = 'middle') {
  ctx.font = `${weight} ${size}px ${font}`; ctx.textAlign = align; ctx.textBaseline = base;
  if (sw) { ctx.lineWidth = sw; ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.strokeText(str, x, y); }
  ctx.fillStyle = fill; ctx.fillText(str, x, y);
}
function fitText(ctx, str, maxW, size, font = 'Anton', weight = 400) { ctx.font = `${weight} ${size}px ${font}`; const w = ctx.measureText(str).width; return w > maxW ? size * maxW / w : size; }
// cel shading: darken one side of a closed path (drawPath must build the path)
function celShade(ctx, drawPath, x0, y0, w, h, side = 1, amt = .14, frac = .38, col = '30,12,30') {
  ctx.save(); drawPath(); ctx.clip(); ctx.fillStyle = `rgba(${col},${amt})`;
  if (side > 0) ctx.fillRect(x0 + w * (1 - frac), y0 - 5, w * frac + 10, h + 10); else ctx.fillRect(x0 - 10, y0 - 5, w * frac + 10, h + 10);
  ctx.restore();
}
function burst(ctx, x, y, r, n = 12, fill = '#ffd23a', seed = 5, inner = .55, lw) {
  const R = rng(seed); const pts = [];
  for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU; const rr = i % 2 ? r * inner * (.85 + R() * .3) : r * (.8 + R() * .4); pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
  pathPts(ctx, pts); fillStroke(ctx, fill, lw || r * .06);
}
function star5(ctx, x, y, r, rot = 0, fill = '#ffe14d', lw) {
  const pts = []; for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + i * Math.PI / 5; const rr = i % 2 ? r * .45 : r; pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
  pathPts(ctx, pts); fillStroke(ctx, fill, lw == null ? r * .15 : lw);
}
function puff(ctx, x, y, r, col = '#f3efe6', seed = 3, alpha = 1) {
  if (alpha <= 0) return; const R = rng(seed); ctx.save(); ctx.globalAlpha = alpha; const b = [];
  for (let i = 0; i < 6; i++) { const a = R() * TAU, d = r * (.3 + R() * .5); b.push([x + Math.cos(a) * d, y + Math.sin(a) * d * .7, r * (.35 + R() * .3)]); }
  ctx.beginPath(); b.forEach(q => { ctx.moveTo(q[0] + q[2], q[1]); ctx.arc(q[0], q[1], q[2], 0, TAU); }); ctx.lineWidth = r * .1; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); b.forEach(q => { ctx.moveTo(q[0] + q[2], q[1]); ctx.arc(q[0], q[1], q[2], 0, TAU); }); ctx.fillStyle = col; ctx.fill(); ctx.restore();
}
// offscreen canvas factory
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }

Object.assign(WIS, { TAU, clamp, lerp, inv, smooth, EASE, ease, kf, rng, hashStr, noise1, shake, hexToRgb, rgbToHex, shade, mix, rgba,
  pathPts, smoothPath, fillStroke, circle, ellipse, rrect, strokeLine, tube, text, fitText, celShade, burst, star5, puff, makeCanvas });
