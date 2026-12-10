// What If Studio — locations. Each one paints a detailed, illustrated backdrop in world pixels (the 1920x1080 frame,
// plus a margin for camera moves). The director renders it once per scene at half resolution and blurs it, so the
// sharp stick people stand in front of a soft, out-of-focus world (the "what if" look).
// env(ctx, o, R): o = { time: 'day'|'night'|'evening', col, wall, text, ... }, R = seeded random.
'use strict';
(function () {
const X0 = -320, X1 = 2240, Y0 = -180, Y1 = 1260, FLOOR = 760;
const O = 'rgba(20,20,26,.55)';
const fs = (c, f, lw = 3) => fillStroke(c, f, lw, O);
const rect = (c, x, y, w, h, f, r = 0, lw = 0) => { rrect(c, x, y, w, h, r); fillStroke(c, f, lw, O); };
const S = Math.sin;
function grad(c, y0, y1, a, b, x0 = X0, x1 = X1) { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(x0, y0, x1 - x0, y1 - y0); }
function num0(v) { const n = parseFloat(v); return isFinite(n) ? n : 0; }
function skyCols(o) { return o.time === 'night' ? ['#0d1633', '#28386b'] : o.time === 'evening' ? ['#ff9a5c', '#ffd59a'] : ['#6fb7f0', '#cfe9fb']; }
function sky(c, o, y1 = FLOOR) { const [a, b] = skyCols(o); grad(c, Y0, y1, a, b); if (o.time === 'night') { const R = rng(9); c.fillStyle = '#fff'; for (let i = 0; i < 160; i++) { circle(c, X0 + R() * (X1 - X0), Y0 + R() * (y1 - Y0) * .8, R() * 2.2 + .5); c.fill(); } } }
function clouds(c, o, y = 140, n = 6, seed = 3) { if (o.time === 'night') return; const R = rng(seed); for (let i = 0; i < n; i++) { const x = X0 + (i + R() * .6) * (X1 - X0) / n, yy = y + R() * 160, s = 50 + R() * 50; c.fillStyle = 'rgba(255,255,255,.92)'; for (const [dx, dy, r] of [[-1.1, .2, .7], [-.4, -.2, 1], [.4, -.05, .85], [1.1, .25, .6]]) { circle(c, x + dx * s, yy + dy * s, r * s); c.fill(); } } }
function sunMoon(c, o, x = 1500, y = 170) { if (o.time === 'night') { circle(c, x, y, 55); c.fillStyle = '#f4f1de'; c.fill(); circle(c, x + 22, y - 12, 50); c.fillStyle = skyCols(o)[0]; c.fill(); } else { const g = c.createRadialGradient(x, y, 30, x, y, 200); g.addColorStop(0, 'rgba(255,240,170,.9)'); g.addColorStop(1, 'rgba(255,240,170,0)'); c.fillStyle = g; c.fillRect(x - 200, y - 200, 400, 400); circle(c, x, y, 70); c.fillStyle = o.time === 'evening' ? '#ffcf6a' : '#fff4b8'; c.fill(); } }
function windowView(c, o, x, y, w, h, kind = 'city') {
  c.save(); rrect(c, x, y, w, h, 6); c.clip();
  const [a, b] = skyCols(o); grad(c, y, y + h, a, b, x, x + w);
  if (kind === 'city') { const R = rng(x | 0); for (let i = 0; i < 7; i++) { const bw = w / 5 + R() * 40, bh = h * (.3 + R() * .5), bx = x + i * w / 6 - 20; rect(c, bx, y + h - bh, bw, bh, o.time === 'night' ? '#1d2440' : '#9bb3cf'); if (o.time === 'night') { c.fillStyle = '#ffd86a'; for (let k = 0; k < 8; k++) if (R() > .45) c.fillRect(bx + 10 + (k % 3) * bw / 3.5, y + h - bh + 15 + Math.floor(k / 3) * 30, 10, 14); } } }
  else if (kind === 'trees') { c.fillStyle = o.time === 'night' ? '#1c3a2a' : '#7cc46d'; c.fillRect(x, y + h * .7, w, h * .3); for (let i = 0; i < 5; i++) { circle(c, x + i * w / 4, y + h * .68, w / 6); c.fillStyle = o.time === 'night' ? '#21452f' : '#5fae58'; c.fill(); } }
  else if (kind === 'sky') { clouds(c, o, y + 30, 2, x | 0); }
  c.restore();
  rrect(c, x, y, w, h, 6); c.lineWidth = 16; c.strokeStyle = '#f7f4ee'; c.stroke(); c.lineWidth = 3; c.strokeStyle = O; c.stroke();
  c.fillStyle = '#f7f4ee'; c.fillRect(x + w / 2 - 6, y, 12, h); c.fillRect(x, y + h / 2 - 6, w, 12);
  rect(c, x - 20, y + h, w + 40, 18, '#f7f4ee', 3, 3);
}
function frame(c, x, y, w, h, col = '#e0a24a', seed = 1) { rect(c, x, y, w, h, '#6b4a33', 4, 3); const R = rng(seed); c.save(); rrect(c, x + 12, y + 12, w - 24, h - 24, 2); c.clip(); grad(c, y, y + h, ['#9fd3f5', '#f6d38f', '#c5e3b5'][seed % 3], ['#fdf3dc', '#f1a65c', '#6bb36b'][seed % 3], x, x + w); c.fillStyle = col; circle(c, x + w * (.3 + R() * .4), y + h * .45, Math.min(w, h) * .18); c.fill(); c.fillStyle = 'rgba(60,90,60,.6)'; c.beginPath(); c.moveTo(x, y + h); c.lineTo(x + w * .4, y + h * .55); c.lineTo(x + w * .7, y + h * .8); c.lineTo(x + w, y + h * .6); c.lineTo(x + w, y + h); c.fill(); c.restore(); }
function floorBoards(c, col = '#b9875a', y = FLOOR) { grad(c, y, Y1, shade(col, .08), shade(col, -.12)); c.strokeStyle = 'rgba(60,30,10,.18)'; c.lineWidth = 3; for (let i = 0; i < 12; i++) { const yy = y + Math.pow(i / 12, 1.6) * (Y1 - y); c.beginPath(); c.moveTo(X0, yy); c.lineTo(X1, yy); c.stroke(); } for (let i = -10; i < 20; i++) { c.beginPath(); c.moveTo(960 + i * 60, y); c.lineTo(960 + i * 260, Y1); c.stroke(); } }
function tiles(c, col = '#e9eef2', y = FLOOR, size = 120) { grad(c, y, Y1, col, shade(col, -.1)); c.strokeStyle = 'rgba(0,0,0,.08)'; c.lineWidth = 3; for (let i = 0; i < 10; i++) { const yy = y + Math.pow(i / 10, 1.5) * (Y1 - y); c.beginPath(); c.moveTo(X0, yy); c.lineTo(X1, yy); c.stroke(); } for (let i = -14; i < 26; i++) { c.beginPath(); c.moveTo(960 + i * size * .55, y); c.lineTo(960 + i * size * 2.2, Y1); c.stroke(); } }
function wall(c, col, y1 = FLOOR) { grad(c, Y0, y1, shade(col, .06), shade(col, -.05)); }
function baseboard(c, y = FLOOR, col = '#f4f1ea') { rect(c, X0, y - 26, X1 - X0, 28, col, 0, 2); }
function rug(c, x, y, w, h, col) { ellipse(c, x, y, w, h); fs(c, col, 3); ellipse(c, x, y, w * .8, h * .75); c.lineWidth = 8; c.strokeStyle = shade(col, .2); c.stroke(); }
function shelfBooks(c, x, y, w, h, R) { const cols = ['#c0392b', '#2e6fb7', '#e0a83a', '#3e8e4e', '#7b4bb0', '#d9732b', '#23998c', '#c94a6d', '#efe6d2', '#384a6b']; let bx = x + 6; while (bx < x + w - 14) { const bw = 14 + R() * 18, bh = h * (.65 + R() * .3); rect(c, bx, y + h - bh, bw, bh, cols[Math.floor(R() * cols.length)], 2, 2); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(bx + 3, y + h - bh + 12, bw - 6, 4); bx += bw + 2; if (R() < .06) { c.save(); c.translate(bx + 8, y + h); c.rotate(-.25); rect(c, 0, -bh * .9, 16, bh * .9, cols[Math.floor(R() * cols.length)], 2, 2); c.restore(); bx += 26; } } }
function bookcase(c, x, y, w, h, R, rows = 5) { rect(c, x, y, w, h, '#7a4b2c', 4, 3); const rh = (h - 20) / rows; for (let r = 0; r < rows; r++) { rect(c, x + 10, y + 10 + r * rh, w - 20, rh - 8, '#5a3520', 2, 0); shelfBooks(c, x + 10, y + 10 + r * rh, w - 20, rh - 10, R); rect(c, x + 6, y + 10 + (r + 1) * rh - 10, w - 12, 10, '#8a5a3b', 2, 2); } }
function hills(c, y, col, amp = 60, seed = 1) { const R = rng(seed); c.beginPath(); c.moveTo(X0, Y1); c.lineTo(X0, y); for (let x = X0; x <= X1; x += 80) c.lineTo(x, y - amp * (.5 + .5 * S(x * .004 + seed) * S(x * .0017 + R()))); c.lineTo(X1, Y1); c.closePath(); c.fillStyle = col; c.fill(); }
function treeBlob(c, x, y, s, col = '#4f9d4a', trunk = '#7a4f2e') { rect(c, x - s * .08, y - s * .6, s * .16, s * .6, trunk, 4, 2); for (const [dx, dy, r] of [[0, -.95, .38], [-.28, -.75, .28], [.28, -.75, .28], [0, -.68, .3]]) { circle(c, x + dx * s, y + dy * s, r * s); fs(c, col, 2); } }
function buildings(c, o, y, R, far = false) { for (let x = X0; x < X1;) { const w = 140 + R() * 160, h = (far ? 260 : 380) + R() * (far ? 260 : 380); const col = o.time === 'night' ? (far ? '#20284a' : '#2a335a') : (far ? '#b7c8dc' : ['#d98c6a', '#e8c7a0', '#9fb6cc', '#c9a7d8', '#e3d4b6', '#8fb6a8'][Math.floor(R() * 6)]); rect(c, x, y - h, w, h, col, 4, far ? 0 : 3); if (!far) { const lit = o.time === 'night'; for (let wy = y - h + 30; wy < y - 60; wy += 64) for (let wx = x + 20; wx < x + w - 40; wx += 52) { c.fillStyle = lit ? (R() > .4 ? '#ffd86a' : '#3a456e') : 'rgba(220,240,255,.85)'; c.fillRect(wx, wy, 28, 38); } } x += w + 8; } }
// ---------- rainforest pieces (jungle, river, crash_site, hut) ----------
function leaf(c, x, y, s, a, col) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(s * .5, -s * .3, s, 0); c.quadraticCurveTo(s * .5, s * .3, 0, 0); fs(c, col, 2); c.beginPath(); c.moveTo(s * .05, 0); c.lineTo(s * .92, 0); c.lineWidth = 2; c.strokeStyle = 'rgba(0,0,0,.22)'; c.stroke(); c.restore(); }
function fern(c, x, y, s, col) { for (let i = 0; i < 7; i++) leaf(c, x, y, s * (.75 + (i % 3) * .12), -Math.PI / 2 + (i - 3) * .36, col); }
function jungleBack(c, o, R, floor = 800) {
  const n = o.time === 'night', ev = o.time === 'evening';
  grad(c, Y0, floor, n ? '#06121a' : ev ? '#c07a3e' : '#6fae6e', n ? '#0e2419' : ev ? '#5a6a30' : '#bfe0a0');
  for (let i = 0; i < 24; i++) { const x = X0 + i * 112 + R() * 80; c.fillStyle = n ? 'rgba(18,48,36,.6)' : 'rgba(60,110,70,.45)'; c.fillRect(x, Y0, 16 + R() * 26, floor - Y0); }
  for (let i = 0; i < 34; i++) { circle(c, X0 + R() * (X1 - X0), Y0 + R() * 300, 90 + R() * 130); c.fillStyle = n ? 'rgba(12,38,28,.85)' : ['rgba(66,128,76,.75)', 'rgba(86,150,84,.7)'][i % 2]; c.fill(); }
  if (!n) { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const x = 180 + i * 360 + R() * 120, g = c.createLinearGradient(x, Y0, x - 320, floor); g.addColorStop(0, ev ? 'rgba(255,190,120,.26)' : 'rgba(255,246,196,.24)'); g.addColorStop(1, 'rgba(255,246,196,0)'); c.fillStyle = g; pathPts(c, [[x, Y0], [x + 80 + R() * 70, Y0], [x - 170, floor], [x - 340, floor]]); c.fill(); } c.restore(); }
  const trunk = n ? '#24261e' : '#7a5a3e';
  for (let i = 0; i < 7; i++) { const x = X0 + 160 + i * 380 + R() * 140, w = 48 + R() * 52, col = shade(trunk, (R() - .5) * .25); rect(c, x - w / 2, Y0, w, floor - Y0 + 10, col, 0, 3); pathPts(c, [[x - w / 2 + 2, floor - 130], [x - w * 1.7, floor + 12], [x - w / 2 + 2, floor + 12]]); fs(c, col); pathPts(c, [[x + w / 2 - 2, floor - 130], [x + w * 1.7, floor + 12], [x + w / 2 - 2, floor + 12]]); fs(c, col); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(x + w * .15, Y0, w * .3, floor - Y0); }
  c.lineCap = 'round';
  for (let i = 0; i < 16; i++) { const x = X0 + R() * (X1 - X0), len = 260 + R() * 460, bx = x + (R() - .5) * 60; c.beginPath(); c.moveTo(x, Y0); c.quadraticCurveTo(x + (R() - .5) * 180, Y0 + len * .6, bx, Y0 + len); c.lineWidth = 6 + R() * 6; c.strokeStyle = n ? '#1b3624' : '#3f7a3a'; c.stroke(); for (let k = 0; k < 4; k++) { ellipse(c, bx + (R() - .5) * 50, Y0 + len * (.3 + k * .18), 20, 9, R() * 3); c.fillStyle = n ? '#21442d' : '#5fae58'; c.fill(); } }
  for (let i = 0; i < 10; i++) fern(c, X0 + 60 + i * 270 + R() * 80, floor + 8, 150 + R() * 90, n ? '#183a24' : ['#2f7a3c', '#3f8a44', '#4f9d4a'][i % 3]);
  for (let i = 0; i < 28; i++) leaf(c, X0 + i * 96 + R() * 60, Y0 + 30 + R() * 140, 120 + R() * 100, R() * TAU, n ? '#1a3826' : ['#3f8a44', '#4f9d4a', '#2f7a3c'][i % 3]);
}
function jungleFloor(c, o, R, y = 790) {
  const n = o.time === 'night'; grad(c, y, Y1, n ? '#18281a' : '#5f7d36', n ? '#0d170f' : '#3a5424');
  for (let i = 0; i < 70; i++) { ellipse(c, X0 + R() * (X1 - X0), y + 20 + R() * (Y1 - y - 20), 14 + R() * 22, 6 + R() * 6, R() * 3); c.fillStyle = n ? 'rgba(60,50,30,.5)' : ['#8a6a2e', '#a07a34', '#6a8a34', '#b0843a'][i % 4]; c.fill(); }
  for (const x of [X0 + 110, 60, 1860, X1 - 120]) fern(c, x, y + 50 + R() * 40, 230, n ? '#1d4429' : '#3f8a44');
}
function riverWater(c, o, R, y0, y1) {
  const n = o.time === 'night'; grad(c, y0, y1, n ? '#22302c' : '#4f8f8a', n ? '#141c1a' : '#2c5a58');
  c.strokeStyle = n ? 'rgba(180,200,220,.18)' : 'rgba(255,255,240,.35)'; c.lineWidth = 4; for (let i = 0; i < 9; i++) { const yy = y0 + 14 + i * (y1 - y0) / 9; c.beginPath(); for (let x = X0; x < X1; x += 24) { const v = yy + S(x * .015 + i * 2) * 3; x === X0 ? c.moveTo(x, v) : c.lineTo(x, v); } c.setLineDash([60 + i * 10, 90]); c.stroke(); } c.setLineDash([]);
  c.beginPath(); c.moveTo(X0, y0 + 16); for (let x = X0; x <= X1; x += 40) c.lineTo(x, y0 - 40 - Math.abs(S(x * .013)) * 50 - R() * 18); c.lineTo(X1, y0 + 16); c.closePath(); c.fillStyle = n ? '#0f2418' : '#2a5e32'; c.fill();
  c.fillStyle = n ? 'rgba(15,36,24,.5)' : 'rgba(42,94,50,.35)'; c.fillRect(X0, y0 + 14, X1 - X0, 40);
  for (let i = 0; i < 40; i++) { const x = X0 + R() * (X1 - X0), yy = y0 + 60 + R() * (y1 - y0 - 70); c.fillStyle = n ? 'rgba(200,220,255,.25)' : 'rgba(255,255,230,.55)'; c.fillRect(x, yy, 30 + R() * 70, 4); }
}
function wreck(c, o, x, y, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  rect(c, -40, -250, 600, 230, '#eef1f4', 110, 4); c.fillStyle = '#2f5ea8'; c.fillRect(-30, -150, 580, 26); for (let i = 0; i < 7; i++) { rect(c, 40 + i * 70, -210, 34, 44, '#3a4a63', 16, 3); }
  pathPts(c, [[-40, -250], [10, -210], [-20, -170], [20, -120], [-10, -70], [30, -40], [-40, -20]]); fs(c, '#262a30');
  rect(c, 560, -330, 120, 150, '#eef1f4', 10, 4); c.fillStyle = '#2f5ea8'; c.fillRect(580, -310, 80, 40);
  pathPts(c, [[150, -40], [520, -10], [560, 20], [140, 10]]); fs(c, '#b9c1ca');
  for (let i = 0; i < 4; i++) { circle(c, 30 + i * 46, -290 - i * 60, 40 + i * 18); c.fillStyle = `rgba(90,90,90,${.35 - i * .07})`; c.fill(); }
  c.restore();
}
function hutShape(c, o, x, y) {
  for (const dx of [-170, -60, 60, 170]) rect(c, x + dx - 9, y - 130, 18, 140, '#6b4a2e', 2, 2);
  rect(c, x - 200, y - 150, 400, 26, '#8a6a42', 4, 3); for (let i = 0; i < 9; i++) rect(c, x - 180 + i * 41, y - 360, 38, 212, i % 2 ? '#9a7448' : '#8a6a42', 2, 2);
  rect(c, x - 60, y - 320, 90, 150, '#2a1f16', 4, 3);
  pathPts(c, [[x - 260, y - 340], [x, y - 520], [x + 260, y - 340]]); fs(c, '#c9a35a', 4); c.strokeStyle = 'rgba(90,60,20,.35)'; c.lineWidth = 3; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(x - 240 + i * 40, y - 345); c.lineTo(x - 120 + i * 20, y - 470); c.stroke(); }
}

function canopyView(c, o, R, floor) {
  const n = o.time === 'night', ev = o.time === 'evening'; sky(c, o, 640); clouds(c, o, 40, 5, 4);
  const cols = n ? ['#1a3a2a', '#14301f', '#0f2618', '#0b1d13'] : ev ? ['#8a9a6a', '#5e7e48', '#41683a', '#2e532c'] : ['#8cc59a', '#62a86c', '#45904c', '#2f7638'];
  for (let L = 0; L < 4; L++) { const y = 470 + L * 150; c.fillStyle = cols[L]; for (let i = 0; i < 40; i++) { const x = X0 + i * 66 + R() * 40, r = 50 + R() * 40 + L * 22; circle(c, x, y + R() * 50, r); c.fill(); } c.fillRect(X0, y + 40, X1 - X0, Y1 - y); c.fillStyle = n ? 'rgba(10,20,30,.18)' : 'rgba(255,255,255,.14)'; c.fillRect(X0, y - 20, X1 - X0, 30);
    for (let i = 0; i < 14 + L * 4; i++) { const x = X0 + R() * (X1 - X0), yy = y + 30 + R() * 120; circle(c, x, yy, 22 + L * 8 + R() * 18); c.fillStyle = shade(cols[L], .12); c.fill(); } }
}
// ---------- cruise ship pieces (ship_deck, cabin, bridge, atrium, engine_room, ocean) ----------
function seaBand(c, o, R, y0, y1) {
  const n = o.time === 'night', ev = o.time === 'evening';
  grad(c, y0, y1, n ? '#16284a' : ev ? '#c98a6a' : '#4a8fcc', n ? '#050b18' : ev ? '#34466e' : '#1c4c82');
  if (n) { c.fillStyle = 'rgba(240,240,220,.28)'; for (let i = 0; i < 16; i++) { const yy = y0 + 8 + i * (y1 - y0) / 16, w = 30 + i * 9; c.fillRect(1550 - w / 2 + S(i * 2.3) * 20, yy, w, 3 + i * .3); } }
  c.lineWidth = 3; for (let i = 0; i < 60; i++) { const f = Math.pow(R(), 1.5), yy = y0 + 8 + f * (y1 - y0 - 8), x = X0 + R() * (X1 - X0), w = 24 + f * 160; c.strokeStyle = n ? 'rgba(160,190,255,.2)' : 'rgba(255,255,255,.45)'; c.beginPath(); c.moveTo(x, yy); c.quadraticCurveTo(x + w / 2, yy - 4 - f * 6, x + w, yy); c.stroke(); }
}
function lifeboatShape(c, x, y, s, col = '#ff7a1a') {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.beginPath(); c.moveTo(-140, -40); c.quadraticCurveTo(-130, -104, -60, -108); c.lineTo(60, -108); c.quadraticCurveTo(130, -104, 140, -40); c.closePath(); fs(c, '#f4f1ea');
  for (let i = -3; i <= 3; i++) rect(c, i * 34 - 11, -92, 22, 20, '#2b3a55', 6, 2);
  c.beginPath(); c.moveTo(-165, -42); c.lineTo(165, -42); c.quadraticCurveTo(155, 28, 100, 36); c.lineTo(-100, 36); c.quadraticCurveTo(-155, 28, -165, -42); c.closePath(); fs(c, col);
  c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(-150, -18, 300, 9); c.restore();
}
function shipSilhouette(c, x, y, s, ang) {
  c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s);
  pathPts(c, [[-520, -60], [480, -60], [560, -130], [600, -130], [520, 40], [-500, 40]]); fs(c, '#1c2433', 3);
  c.fillStyle = '#c0392b'; c.fillRect(-500, 10, 1010, 14);
  const deck = (y0, x0, x1, col) => { rect(c, x0, y0, x1 - x0, 46, col, 6, 3); for (let wx = x0 + 18; wx < x1 - 18; wx += 26) { c.fillStyle = (wx * 7 + y0) % 5 > 1 ? '#ffd77a' : '#3a4256'; c.fillRect(wx, y0 + 16, 12, 14); } };
  deck(-106, -470, 430, '#eef1f4'); deck(-152, -420, 360, '#e6eaee'); deck(-198, -360, 280, '#dde2e8'); deck(-244, -260, 160, '#d4dae1');
  rect(c, -80, -330, 90, 90, '#eef1f4', 10, 3); c.fillStyle = '#c0392b'; c.fillRect(-80, -330, 90, 22);
  c.restore();
}
function lifeRing(c, x, y, r) { for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(x, y, r, i * TAU / 8, (i + 1) * TAU / 8); c.arc(x, y, r * .55, (i + 1) * TAU / 8, i * TAU / 8, true); c.closePath(); c.fillStyle = i % 2 ? '#f4f1ea' : '#e0453a'; c.fill(); } c.lineWidth = 3; c.strokeStyle = O; circle(c, x, y, r); c.stroke(); circle(c, x, y, r * .55); c.stroke(); }
function pipe(c, x0, y0, x1, y1, col, w = 34) { seg(c, x0, y0, x1, y1, '#1b1f22', w + 6); seg(c, x0, y0, x1, y1, col, w); seg(c, x0, y0 - (x1 !== x0 ? w * .25 : 0), x1, y1 - (x1 !== x0 ? w * .25 : 0), 'rgba(255,255,255,.18)', w * .2); }
const ENV = {
  void: { floor: 1080, draw(c, o) { const col = o.col || '#2b2f45'; const g = c.createRadialGradient(960, 480, 100, 960, 540, 1500); g.addColorStop(0, shade(col, .25)); g.addColorStop(1, shade(col, -.35)); c.fillStyle = g; c.fillRect(X0, Y0, X1 - X0, Y1 - Y0); } },
  studio: { floor: 860, draw(c, o) { const col = o.col || '#e9e3d6'; const g = c.createRadialGradient(960, 520, 100, 960, 540, 1400); g.addColorStop(0, shade(col, .2)); g.addColorStop(1, shade(col, -.25)); c.fillStyle = g; c.fillRect(X0, Y0, X1 - X0, Y1 - Y0); } },
  bedroom: { draw(c, o, R) {
    wall(c, o.wall || '#a9c3d9'); for (let x = X0; x < X1; x += 90) { c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(x, Y0, 40, FLOOR - Y0); }
    windowView(c, o, 1240, 170, 420, 360, 'city'); frame(c, 330, 200, 220, 170, '#f08a24', 1); frame(c, 590, 250, 150, 200, '#ffffff', 2);
    floorBoards(c, '#b9875a'); baseboard(c); rug(c, 960, 960, 520, 120, '#d57a6b');
    rect(c, 120, 560, 330, 220, '#9a6a42', 8, 3); for (let k = 0; k < 3; k++) { rect(c, 140, 580 + k * 64, 290, 52, '#b07d52', 6, 2); circle(c, 285, 606 + k * 64, 8); fs(c, '#e8c04a', 2); }
    rect(c, 1780, 640, 160, 150, '#8a5a3b', 6, 3); c.save(); c.translate(1860, 640); c.scale(420, 420); WIS.Props.P.lamp(c, { on: o.time === 'night' }); c.restore();
  } },
  living_room: { draw(c, o, R) {
    wall(c, o.wall || '#e8d5b7'); for (let y = 120; y < FLOOR; y += 260) { c.fillStyle = 'rgba(0,0,0,.03)'; c.fillRect(X0, y, X1 - X0, 120); }
    windowView(c, o, 130, 160, 380, 380, 'trees'); frame(c, 820, 180, 300, 210, '#f2c94c', 0); frame(c, 1160, 220, 160, 160, '#e0453a', 2);
    floorBoards(c, '#a87a52'); baseboard(c); rug(c, 980, 950, 700, 140, '#7d9ac9');
    c.save(); c.translate(980, 800); c.scale(560, 560); WIS.Props.P.couch(c, { col: o.col || '#d0694f' }); c.restore();
    c.save(); c.translate(1680, 790); c.scale(500, 500); WIS.Props.P.plant(c, {}); c.restore(); c.save(); c.translate(560, 790); c.scale(520, 520); WIS.Props.P.lamp(c, { on: o.time !== 'day' }); c.restore();
  } },
  kitchen: { draw(c, o, R) {
    wall(c, o.wall || '#f2e6cf'); c.strokeStyle = 'rgba(0,0,0,.07)'; c.lineWidth = 2; for (let y = 420; y < 620; y += 40) { c.beginPath(); c.moveTo(X0, y); c.lineTo(X1, y); c.stroke(); } for (let x = X0; x < X1; x += 60) { c.beginPath(); c.moveTo(x, 420); c.lineTo(x, 620); c.stroke(); }
    for (let x = 80; x < 1500; x += 230) { rect(c, x, 110, 210, 260, o.col || '#6fa38a', 6, 3); circle(c, x + 180, 340, 8); fs(c, '#d9dde2'); }
    windowView(c, o, 1560, 150, 340, 300, 'trees');
    rect(c, X0, 620, X1 - X0, 40, '#f4f1ea', 0, 3); for (let x = 60; x < 1520; x += 230) { rect(c, x, 660, 210, 120, shade(o.col || '#6fa38a', -.08), 4, 3); rect(c, x + 80, 690, 50, 10, '#d9dde2', 4, 0); }
    rect(c, 700, 560, 260, 60, '#3a3d44', 6, 3); for (const x of [760, 900]) { ellipse(c, x, 560, 40, 8); fs(c, '#222'); }
    tiles(c, '#e3d7c3'); c.save(); c.translate(1900, 780); c.scale(560, 560); WIS.Props.P.fridge(c, {}); c.restore();
  } },
  office: { draw(c, o, R) {
    wall(c, o.wall || '#dfe5ea'); windowView(c, o, 250, 120, 1400, 430, 'city');
    for (let x = 250; x <= 1650; x += 350) { c.fillStyle = '#c9d1d8'; c.fillRect(x - 6, 120, 12, 430); }
    tiles(c, '#9aa7b4', FLOOR, 160); baseboard(c, FLOOR, '#c9d1d8');
    for (const x of [200, 1500]) { rect(c, x, 560, 360, 210, '#8c96a3', 6, 3); rect(c, x, 560, 360, 18, '#6f7a88', 4, 0); }
    c.save(); c.translate(380, 780); c.scale(500, 500); WIS.Props.P.computer(c, {}); c.restore(); c.save(); c.translate(1680, 780); c.scale(500, 500); WIS.Props.P.computer(c, { screen: '#7fd18a' }); c.restore();
    c.save(); c.translate(1000, 780); c.scale(560, 560); WIS.Props.P.plant(c, {}); c.restore();
  } },
  classroom: { draw(c, o, R) {
    wall(c, o.wall || '#efe2c4');
    rect(c, 360, 130, 1200, 500, '#7a5638', 8, 3); rect(c, 385, 155, 1150, 450, o.board || '#2f5d4a', 4, 0);
    c.save(); c.globalAlpha = .7; c.strokeStyle = '#f4f4ea'; c.lineWidth = 5; c.lineCap = 'round';
    if (o.text) { String(o.text).split('\\n').forEach((l, i) => text(c, l, 960, 260 + i * 95, 70, 'rgba(244,244,234,.85)', null, 0, 'Poppins', 700)); }
    else { for (let i = 0; i < 4; i++) { c.beginPath(); for (let x = 0; x < 380; x += 12) { const y = 230 + i * 85 + S(x * .09 + i) * 6; x ? c.lineTo(480 + x, y) : c.moveTo(480 + x, y); } c.stroke(); } c.beginPath(); c.arc(1260, 330, 90, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(1170, 470); c.lineTo(1350, 470); c.moveTo(1260, 380); c.lineTo(1260, 560); c.stroke(); text(c, 'E = mc²', 1290, 520, 52, 'rgba(244,244,234,.85)', null, 0, 'Poppins', 700); }
    c.restore(); rect(c, 380, 600, 1160, 22, '#8a5a3b', 4, 3);
    circle(c, 1760, 200, 70); fs(c, '#fdfaf2', 6); seg(c, 1760, 200, 1760, 150); seg(c, 1760, 200, 1795, 210);
    for (const [x, col] of [[110, '#f08a24'], [1700, '#5aa469']]) { rect(c, x, 330, 150, 200, col, 4, 3); rect(c, x + 20, 350, 110, 70, 'rgba(255,255,255,.6)', 3, 0); }
    floorBoards(c, '#c79a6a'); baseboard(c);
    for (const [x, y, s] of [[260, 980, 1], [1660, 980, 1], [620, 860, .75], [1300, 860, .75]]) { c.save(); c.translate(x, y); c.scale(s, s); rect(c, -150, -170, 300, 26, '#d8b07a', 6, 3); rect(c, -130, -146, 18, 146, '#7c858f', 3, 2); rect(c, 112, -146, 18, 146, '#7c858f', 3, 2); c.restore(); }
  } },
  library: { draw(c, o, R) {
    wall(c, o.wall || '#6b4a35');
    for (let x = X0; x < X1; x += 330) bookcase(c, x + 10, -60, 310, 830, R, 6);
    const g = c.createRadialGradient(960, 300, 50, 960, 400, 1100); g.addColorStop(0, 'rgba(255,220,150,.25)'); g.addColorStop(1, 'rgba(0,0,0,.25)'); c.fillStyle = g; c.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
    floorBoards(c, '#8c5a38'); rug(c, 960, 980, 760, 150, '#9c3b3b');
    c.save(); c.translate(1500, 820); c.scale(520, 520); WIS.Props.P.table(c, { col: '#7a4b2c' }); WIS.Props.P.book_stack(c, { n: 5 }); c.restore();
  } },
  hospital: { draw(c, o, R) {
    wall(c, o.wall || '#cfe4e2'); rect(c, X0, 520, X1 - X0, 16, '#9cc7c2', 0, 0);
    windowView(c, o, 1280, 130, 460, 340, 'sky');
    for (let x = 140; x < 700; x += 26) { c.fillStyle = (x / 26 | 0) % 2 ? '#7fb3c9' : '#8fc0d4'; c.fillRect(x, 80, 26, 640); } rect(c, 130, 64, 580, 18, '#9aa3ad', 6, 2);
    rect(c, 860, 220, 160, 220, '#f7f9fa', 6, 3); circle(c, 940, 300, 36); fs(c, '#e0453a', 0); c.fillStyle = '#fff'; c.fillRect(930, 270, 20, 60); c.fillRect(910, 290, 60, 20);
    tiles(c, '#dfe8ea', FLOOR, 140); baseboard(c, FLOOR, '#a9c9c6');
    rect(c, 1080, 560, 200, 210, '#e9eef2', 8, 3); rect(c, 1100, 600, 160, 14, '#c9d3dc', 4, 0); rect(c, 1100, 660, 160, 14, '#c9d3dc', 4, 0);
    c.save(); c.translate(1760, 930); c.scale(540, 540); WIS.Props.P.heart_monitor(c, {}, 0); c.restore(); c.save(); c.translate(790, 930); c.scale(540, 540); WIS.Props.P.iv_stand(c, {}); c.restore();
  } },
  lab: { draw(c, o, R) {
    wall(c, o.wall || '#e4ecf1'); for (let x = X0; x < X1; x += 120) { c.strokeStyle = 'rgba(0,0,0,.05)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, Y0); c.lineTo(x, FLOOR); c.stroke(); }
    for (const x of [140, 1500]) { rect(c, x, 140, 380, 230, '#20303f', 8, 3); c.strokeStyle = '#5fe0c8'; c.lineWidth = 5; c.beginPath(); for (let i = 0; i < 40; i++) { const xx = x + 20 + i * 8.5, yy = 260 + S(i * .5 + x) * 50 * Math.cos(i * .13); i ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke(); }
    rect(c, 640, 180, 640, 24, '#c9d1d8', 4, 3); rect(c, 640, 330, 640, 24, '#c9d1d8', 4, 3);
    const cols = ['#5fe0c8', '#f25f8a', '#f2c230', '#6fa8ff', '#9be05f'];
    for (let i = 0; i < 9; i++) { const x = 680 + i * 66, col = cols[i % 5]; rect(c, x, 110, 36, 70, 'rgba(220,240,250,.8)', 8, 2); rect(c, x, 140, 36, 40, col, 6, 0); rect(c, x + 6, 262, 30, 68, 'rgba(220,240,250,.8)', 6, 2); rect(c, x + 6, 290, 30, 40, cols[(i + 2) % 5], 5, 0); }
    rect(c, X0, 600, X1 - X0, 40, '#2d3a48', 0, 3); rect(c, X0, 640, X1 - X0, 130, '#dfe5ea', 0, 3);
    for (let i = 0; i < 6; i++) { const x = 300 + i * 260, col = cols[i % 5]; c.beginPath(); c.moveTo(x - 20, 520); c.lineTo(x - 20, 470); c.lineTo(x + 20, 470); c.lineTo(x + 20, 520); c.lineTo(x + 50, 600); c.lineTo(x - 50, 600); c.closePath(); fs(c, 'rgba(225,240,250,.85)'); c.beginPath(); c.moveTo(x - 33, 560); c.lineTo(x + 33, 560); c.lineTo(x + 50, 600); c.lineTo(x - 50, 600); c.closePath(); c.fillStyle = col; c.fill(); }
    tiles(c, '#cdd6dd', FLOOR, 140);
  } },
  street: { floor: 820, draw(c, o, R) {
    sky(c, o, 820); sunMoon(c, o, 1650, 140); clouds(c, o, 80, 5);
    buildings(c, o, 700, rng(4), true); buildings(c, o, 760, rng(7));
    rect(c, X0, 740, X1 - X0, 80, '#c9c4ba', 0, 3); c.strokeStyle = 'rgba(0,0,0,.12)'; for (let x = X0; x < X1; x += 120) { c.beginPath(); c.moveTo(x, 740); c.lineTo(x - 30, 820); c.stroke(); }
    grad(c, 820, Y1, '#5b6068', '#43474e'); c.fillStyle = '#f2f2e8'; for (let x = X0; x < X1; x += 260) c.fillRect(x, 1010, 140, 16);
    for (const x of [300, 1380]) { rect(c, x, 330, 18, 420, '#3a3f47', 4, 2); rect(c, x - 40, 320, 100, 22, '#3a3f47', 8, 2); if (o.time === 'night') { const g = c.createRadialGradient(x + 10, 350, 10, x + 10, 500, 300); g.addColorStop(0, 'rgba(255,220,130,.5)'); g.addColorStop(1, 'rgba(255,220,130,0)'); c.fillStyle = g; c.fillRect(x - 300, 300, 620, 500); } }
    for (const x of [700, 1800]) treeBlob(c, x, 760, 260, o.time === 'night' ? '#244a35' : '#5fae58');
  } },
  city: { floor: 820, draw(c, o, R) { ENV.street.draw(c, o, R); } },
  suburb: { floor: 840, draw(c, o, R) {
    sky(c, o, 840); sunMoon(c, o, 300, 160); clouds(c, o, 100, 5);
    hills(c, 640, o.time === 'night' ? '#1f3b2b' : '#8fcf7a', 50, 3);
    for (const [x, col, roof] of [[150, '#f1d9b5', '#c0503c'], [820, '#cfe0f1', '#4f6d9a'], [1500, '#f4e0e8', '#9a4f6d']]) { c.save(); c.translate(x + 280, 760); c.scale(470, 470); WIS.Props.P.house(c, { col, roof }); c.restore(); }
    grad(c, 760, 840, '#7cc46d', '#5fae58'); rect(c, X0, 820, X1 - X0, 40, '#d9d3c7', 0, 3); grad(c, 860, Y1, '#5b6068', '#43474e');
    for (const x of [620, 1340, 2040]) treeBlob(c, x, 800, 240, o.time === 'night' ? '#244a35' : '#4f9d4a');
  } },
  park: { floor: 800, draw(c, o, R) {
    sky(c, o, 800); sunMoon(c, o, 1600, 150); clouds(c, o, 90, 6);
    hills(c, 560, o.time === 'night' ? '#1d3a2a' : '#9ad48a', 60, 2); hills(c, 640, o.time === 'night' ? '#21452f' : '#7cc46d', 40, 5);
    for (let i = 0; i < 9; i++) treeBlob(c, X0 + 120 + i * 300 + R() * 80, 700 + R() * 40, 220 + R() * 90, o.time === 'night' ? '#244a35' : ['#4f9d4a', '#5fae58', '#3f8a44'][i % 3]);
    grad(c, 740, Y1, '#7cc46d', '#5a9e4c'); c.beginPath(); c.moveTo(700, 740); c.lineTo(1220, 740); c.lineTo(1700, Y1); c.lineTo(250, Y1); c.closePath(); c.fillStyle = '#e1cfa6'; c.fill();
    rect(c, 1500, 700, 300, 22, '#9a6a3a', 6, 3); rect(c, 1500, 650, 300, 22, '#9a6a3a', 6, 3); rect(c, 1520, 720, 16, 60, '#555', 2, 2); rect(c, 1764, 720, 16, 60, '#555', 2, 2);
  } },
  forest: { floor: 800, draw(c, o, R) {
    grad(c, Y0, 800, o.time === 'night' ? '#0d1a22' : '#bfe3c6', o.time === 'night' ? '#16302a' : '#e7f3d8');
    for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 12; i++) { const x = X0 + i * 230 + R() * 120, s = 300 + layer * 120 + R() * 80; const col = o.time === 'night' ? ['#1b3a2e', '#173328', '#122a20'][layer] : ['#8cc78a', '#5fae58', '#3f8a44'][layer]; rect(c, x - s * .05, 760 - s * .9, s * .1, s, shade(col, -.35), 6, 0); pathPts(c, [[x - s * .35, 760 - s * .35], [x, 760 - s * 1.25], [x + s * .35, 760 - s * .35]]); c.fillStyle = col; c.fill(); }
    grad(c, 760, Y1, o.time === 'night' ? '#1f3b2b' : '#6fae5a', o.time === 'night' ? '#162a1f' : '#4d8a42');
  } },
  beach: { floor: 780, draw(c, o, R) {
    sky(c, o, 620); sunMoon(c, o, 1450, 200); clouds(c, o, 80, 4);
    grad(c, 560, 760, o.time === 'night' ? '#1a2d55' : '#3aa6d8', o.time === 'night' ? '#24407a' : '#7fd0ea'); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 5; for (let i = 0; i < 6; i++) { c.beginPath(); for (let x = X0; x < X1; x += 30) { const y = 600 + i * 28 + S(x * .02 + i) * 5; x === X0 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); }
    grad(c, 740, Y1, '#f3dca6', '#e2c07e'); c.beginPath(); for (let x = X0; x <= X1; x += 30) c.lineTo(x, 745 + S(x * .01) * 10); c.lineTo(X1, 770); c.lineTo(X0, 770); c.fillStyle = 'rgba(255,255,255,.6)'; c.fill();
    c.save(); c.translate(250, 900); c.strokeStyle = '#8a5a3b'; c.lineWidth = 34; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(40, -300, -20, -560); c.stroke(); for (let i = 0; i < 6; i++) { c.save(); c.translate(-20, -560); c.rotate(i / 6 * TAU); ellipse(c, 120, 0, 140, 34, .3); fs(c, '#4f9d4a'); c.restore(); } c.restore();
    rect(c, 1500, 880, 260, 18, '#e0453a', 6, 3);
  } },
  desert: { floor: 780, draw(c, o, R) {
    sky(c, o, 780); sunMoon(c, o, 1500, 190);
    hills(c, 640, o.time === 'night' ? '#4a3a52' : '#f2c27a', 80, 4); hills(c, 720, o.time === 'night' ? '#5a4560' : '#e9ad62', 60, 7);
    grad(c, 760, Y1, o.time === 'night' ? '#6a5068' : '#f0b86a', o.time === 'night' ? '#4a3a52' : '#d9964f');
    for (const [x, s] of [[300, 1], [1650, .8]]) { c.save(); c.translate(x, 800); c.scale(s, s); rect(c, -30, -320, 60, 320, '#5fae58', 30, 3); rect(c, -110, -220, 40, 120, '#5fae58', 20, 3); rect(c, -110, -120, 100, 36, '#5fae58', 18, 3); rect(c, 70, -260, 40, 110, '#5fae58', 20, 3); rect(c, 20, -170, 90, 36, '#5fae58', 18, 3); c.restore(); }
  } },
  mountain: { floor: 800, draw(c, o, R) {
    sky(c, o, 800); sunMoon(c, o, 1600, 160); clouds(c, o, 120, 4);
    for (const [x, h, col] of [[300, 620, '#8a9bb5'], [900, 760, '#7387a3'], [1500, 680, '#8a9bb5'], [2100, 560, '#9fb0c8']]) { pathPts(c, [[x - 520, 800], [x, 800 - h], [x + 520, 800]]); c.fillStyle = col; c.fill(); pathPts(c, [[x - 130, 800 - h * .75], [x, 800 - h], [x + 130, 800 - h * .75], [x + 60, 800 - h * .7], [x, 800 - h * .78], [x - 60, 800 - h * .7]]); c.fillStyle = '#ffffff'; c.fill(); }
    grad(c, 780, Y1, '#8fc47a', '#5f9a50');
  } },
  snow: { floor: 800, draw(c, o, R) {
    sky(c, Object.assign({}, o), 800); clouds(c, o, 100, 3);
    for (const [x, h] of [[400, 500], [1100, 640], [1800, 520]]) { pathPts(c, [[x - 500, 800], [x, 800 - h], [x + 500, 800]]); c.fillStyle = '#dfe9f3'; c.fill(); }
    grad(c, 760, Y1, '#f4f8fc', '#d5e3ef'); c.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 140; i++) { circle(c, X0 + R() * (X1 - X0), Y0 + R() * 1100, R() * 5 + 2); c.fill(); }
    for (const x of [200, 1700]) { c.save(); c.translate(x, 820); pathPts(c, [[-120, 0], [0, -380], [120, 0]]); fs(c, '#2f6b4a'); pathPts(c, [[-80, -170], [0, -380], [80, -170]]); fs(c, '#ffffff'); c.restore(); }
  } },
  space: { floor: 1080, draw(c, o, R) {
    grad(c, Y0, Y1, '#05060f', '#141432'); const g = c.createRadialGradient(500, 300, 50, 500, 300, 900); g.addColorStop(0, 'rgba(120,70,190,.35)'); g.addColorStop(1, 'rgba(120,70,190,0)'); c.fillStyle = g; c.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
    for (let i = 0; i < 380; i++) { c.fillStyle = `rgba(255,255,255,${.4 + R() * .6})`; circle(c, X0 + R() * (X1 - X0), Y0 + R() * (Y1 - Y0), R() * 2.4 + .4); c.fill(); }
    if (o.planet !== false) { const px = o.px || 1550, py = o.py || 820, pr = o.pr || 420; circle(c, px, py, pr); c.fillStyle = '#2f7fd0'; c.fill(); c.save(); circle(c, px, py, pr); c.clip(); c.fillStyle = '#5fb35a'; for (let i = 0; i < 7; i++) { ellipse(c, px - pr + R() * pr * 2, py - pr + R() * pr * 2, 60 + R() * 140, 40 + R() * 90, R() * 3); c.fill(); } c.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 6; i++) { ellipse(c, px - pr + R() * pr * 2, py - pr + R() * pr * 2, 80 + R() * 120, 14 + R() * 18, R()); c.fill(); } const sh = c.createLinearGradient(px - pr, 0, px + pr, 0); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,20,.55)'); c.fillStyle = sh; c.fillRect(px - pr, py - pr, pr * 2, pr * 2); c.restore(); circle(c, px, py, pr + 14); c.lineWidth = 18; c.strokeStyle = 'rgba(120,190,255,.35)'; c.stroke(); }
    circle(c, 300, 200, 70); c.fillStyle = '#d9d6cf'; c.fill(); for (const [dx, dy, r] of [[-20, -10, 14], [25, 20, 10], [10, -30, 8]]) { circle(c, 300 + dx, 200 + dy, r); c.fillStyle = '#bcb8af'; c.fill(); }
  } },
  mars: { floor: 800, draw(c, o, R) { grad(c, Y0, 800, '#e8a271', '#f3c9a1'); circle(c, 1500, 180, 60); c.fillStyle = 'rgba(255,240,210,.9)'; c.fill(); hills(c, 640, '#c96a3d', 90, 2); hills(c, 720, '#b85a31', 50, 6); grad(c, 760, Y1, '#c8643a', '#a84f2b'); for (let i = 0; i < 18; i++) { ellipse(c, X0 + R() * (X1 - X0), 800 + R() * 400, 20 + R() * 50, 12 + R() * 25); c.fillStyle = '#8f4122'; c.fill(); } } },
  underwater: { floor: 860, draw(c, o, R) {
    grad(c, Y0, Y1, '#3fb2d9', '#0b3d6b'); c.save(); c.globalAlpha = .18; c.fillStyle = '#ffffff'; for (let i = 0; i < 7; i++) { const x = X0 + i * 380; pathPts(c, [[x, Y0], [x + 120, Y0], [x + 420, 1000], [x + 260, 1000]]); c.fill(); } c.restore();
    grad(c, 840, Y1, '#e2cf96', '#bfa66a'); for (let i = 0; i < 14; i++) { const x = X0 + i * 190 + R() * 60; c.strokeStyle = ['#3f9a5a', '#5fbf6a', '#2f7a4a'][i % 3]; c.lineWidth = 18; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, 880); for (let k = 1; k < 8; k++) c.lineTo(x + S(k) * 20, 880 - k * (40 + R() * 20)); c.stroke(); }
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3; for (let i = 0; i < 40; i++) { circle(c, X0 + R() * (X1 - X0), Y0 + R() * 1000, 4 + R() * 10); c.stroke(); }
  } },
  gym: { draw(c, o, R) {
    wall(c, o.wall || '#3c4452'); rect(c, X0, 300, X1 - X0, 220, '#4a5568', 0, 0); c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(X0, 380, X1 - X0, 40); text(c, 'NO PAIN NO GAIN', 960, 400, 60, 'rgba(242,194,48,.75)', null, 0, 'Anton', 400);
    rect(c, 200, 560, 560, 20, '#9aa3ad', 4, 2); for (let i = 0; i < 6; i++) { circle(c, 260 + i * 90, 620, 40); fs(c, '#2a2a2a'); circle(c, 260 + i * 90, 620, 12); fs(c, '#888'); } rect(c, 200, 660, 560, 20, '#9aa3ad', 4, 2);
    rect(c, 1250, 120, 600, 420, 'rgba(190,215,235,.35)', 6, 6);
    tiles(c, '#2b2f36', FLOOR, 200); rect(c, 700, 860, 520, 80, '#3a6fb7', 10, 3);
  } },
  restaurant: { draw(c, o, R) {
    wall(c, o.wall || '#b5523b'); for (let x = X0; x < X1; x += 70) { c.fillStyle = 'rgba(0,0,0,.06)'; c.fillRect(x, Y0, 3, FLOOR); }
    rect(c, 600, 120, 720, 330, '#2d2a26', 8, 3); text(c, o.text || 'MENU', 960, 180, 54, '#f2c94c', null, 0, 'Anton', 400); for (let i = 0; i < 5; i++) { text(c, ['BURGER', 'PIZZA', 'FRIES', 'SALAD', 'SODA'][i], 760, 250 + i * 40, 30, '#f3efe6', null, 0, 'Poppins', 700, 'left'); text(c, `$${(4 + i * 2.5).toFixed(2)}`, 1160, 250 + i * 40, 30, '#f3efe6', null, 0, 'Poppins', 700, 'right'); }
    for (const x of [300, 960, 1620]) { seg(c, x, Y0, x, 40, '#222', 3); pathPts(c, [[x - 60, 100], [x + 60, 100], [x + 30, 40], [x - 30, 40]]); fs(c, '#f2c94c'); const g = c.createRadialGradient(x, 110, 10, x, 200, 260); g.addColorStop(0, 'rgba(255,220,140,.5)'); g.addColorStop(1, 'rgba(255,220,140,0)'); c.fillStyle = g; c.fillRect(x - 260, 100, 520, 400); }
    rect(c, X0, 560, X1 - X0, 40, '#7a4b2c', 0, 3); rect(c, X0, 600, X1 - X0, 170, '#9a6a42', 0, 3);
    floorBoards(c, '#4a3328'); for (const x of [260, 1660]) { c.save(); c.translate(x, 960); c.scale(560, 560); WIS.Props.P.table(c, { col: '#e9e2d4' }); c.restore(); }
  } },
  club: { draw(c, o, R) {   // a night club / party: purple walls, neon strips, a backlit bar, a disco ball, light beams. o.text = neon sign
    grad(c, Y0, FLOOR, '#1a0b2e', '#2a0f3d'); for (let x = X0; x < X1; x += 90) { c.fillStyle = 'rgba(255,255,255,.025)'; c.fillRect(x, Y0, 4, FLOOR - Y0); }
    const neonLine = (x0, y0, x1, y1, col, lw = 10) => { c.save(); c.shadowColor = col; c.shadowBlur = 30; c.lineCap = 'round'; c.lineWidth = lw; c.strokeStyle = col; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.stroke(); c.lineWidth = lw * .35; c.strokeStyle = '#fff'; c.stroke(); c.restore(); };
    neonLine(X0, 40, X1, 40, '#ff2bd6'); neonLine(X0, 420, X1, 420, '#2ee6ff', 7);
    for (let i = 0; i < 5; i++) { const x = 120 + i * 420; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createLinearGradient(x, Y0, x + (i % 2 ? 260 : -260), FLOOR); const col = ['255,43,214', '46,230,255', '255,210,31', '160,90,255', '255,43,214'][i]; g.addColorStop(0, `rgba(${col},.35)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.beginPath(); c.moveTo(x - 14, Y0); c.lineTo(x + 14, Y0); c.lineTo(x + (i % 2 ? 420 : -100), FLOOR); c.lineTo(x + (i % 2 ? 100 : -420), FLOOR); c.closePath(); c.fill(); c.restore(); }
    rect(c, 380, 180, 1160, 200, '#120820', 10, 3); for (let i = 0; i < 18; i++) { const x = 420 + i * 62, h = 70 + R() * 60; rect(c, x, 360 - h, 26, h, ['#2ee6ff', '#ff2bd6', '#ffd21f', '#7cff6b', '#a05aff'][i % 5] + '99', 6, 2); rect(c, x + 8, 360 - h - 20, 10, 24, '#ddd', 3, 1); }
    rect(c, 380, 360, 1160, 16, '#3a2450', 0, 2);
    const sign = o.text || 'OPEN LATE'; c.save(); c.shadowColor = '#ff2bd6'; c.shadowBlur = 34; text(c, sign, 960, 110, 90, '#ff8be8', null, 0, 'Poppins', 700); text(c, sign, 960, 110, 90, '#ffe3f8', null, 0, 'Poppins', 700); c.restore();
    for (const x of [200, 1720]) { seg(c, x, Y0, x, 40, '#444', 3); circle(c, x, 110, 60); c.fillStyle = '#c9c9d6'; c.fill(); for (let i = 0; i < 40; i++) { const a = R() * TAU, r = R() * 55; c.fillStyle = ['#fff', '#2ee6ff', '#ff2bd6', '#ffd21f'][i % 4]; c.fillRect(x + Math.cos(a) * r - 5, 110 + Math.sin(a) * r - 5, 10, 10); } }
    rect(c, X0, 560, X1 - X0, 200, '#24103a', 0, 3); rect(c, X0, 550, X1 - X0, 22, '#3a2450', 0, 3); neonLine(X0, 575, X1, 575, '#ff2bd6', 6);
    grad(c, FLOOR, Y1, '#1b0d2a', '#0c0614'); for (let i = 0; i < 26; i++) { ellipse(c, X0 + R() * (X1 - X0), FLOOR + 60 + R() * (Y1 - FLOOR - 80), 70 + R() * 90, 18 + R() * 14); c.fillStyle = ['rgba(255,43,214,.16)', 'rgba(46,230,255,.14)', 'rgba(255,210,31,.12)'][i % 3]; c.fill(); }
  } },
  supermarket: { draw(c, o, R) {
    wall(c, o.wall || '#f2f2ee'); rect(c, X0, 60, X1 - X0, 60, '#e0453a', 0, 0); text(c, o.text || 'SUPERMARKET', 960, 92, 44, '#fff', null, 0, 'Anton', 400);
    const cols = ['#e0453a', '#3b82f6', '#f2c230', '#5aa469', '#f08a24', '#e5577a', '#8e5ac8', '#ffffff'];
    for (const [x0, w] of [[X0 + 40, 1000], [1240, 1000]]) { rect(c, x0, 170, w, 600, '#d9dde2', 4, 3); for (let r = 0; r < 4; r++) { const y = 180 + r * 148; rect(c, x0 + 8, y + 128, w - 16, 14, '#b8bfc7', 2, 2); for (let x = x0 + 16; x < x0 + w - 50; x += 42 + R() * 10) { const h = 60 + R() * 60, col = cols[Math.floor(R() * cols.length)]; rect(c, x, y + 128 - h, 36, h, col, 4, 2); rect(c, x + 6, y + 128 - h * .7, 24, h * .3, 'rgba(255,255,255,.7)', 2, 0); } } }
    tiles(c, '#e8ebee', FLOOR, 160);
  } },
  courtroom: { draw(c, o, R) {
    wall(c, '#7a4b2c'); for (let x = X0; x < X1; x += 240) { rect(c, x + 20, 60, 200, 640, '#8a5a3b', 6, 3); rect(c, x + 40, 80, 160, 280, '#6b4228', 4, 0); }
    rect(c, 700, 120, 520, 300, '#d9b44a', 260, 3); circle(c, 960, 270, 110); fs(c, '#c9a13a'); text(c, '⚖', 960, 280, 120, '#7a4b2c', null, 0, 'Poppins', 700);
    rect(c, 520, 470, 880, 300, '#5a3520', 8, 3); rect(c, 540, 490, 840, 40, '#7a4b2c', 4, 0);
    floorBoards(c, '#6b4228'); for (const x of [260, 1660]) { rect(c, x - 20, 350, 12, 420, '#b8860b', 4, 2); rect(c, x - 8, 360, 120, 160, ['#2e5aa8', '#c0392b'][x > 900 ? 1 : 0], 6, 2); }
  } },
  prison: { draw(c, o, R) {
    wall(c, '#8d939a'); c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 3; for (let y = 0; y < FLOOR; y += 70) { c.beginPath(); c.moveTo(X0, y); c.lineTo(X1, y); c.stroke(); for (let x = X0 + ((y / 70) % 2) * 70; x < X1; x += 140) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 70); c.stroke(); } }
    rect(c, 1500, 150, 220, 180, '#cfe3f2', 4, 3); for (let x = 1520; x < 1720; x += 40) rect(c, x, 150, 10, 180, '#3a3f47', 3, 0);
    rect(c, 150, 620, 560, 140, '#7d8a96', 6, 3); rect(c, 150, 600, 560, 30, '#e9ecef', 6, 3);
    tiles(c, '#6f757c', FLOOR, 160); c.save(); for (let x = X0; x < X1; x += 120) { rect(c, x, Y0, 26, Y1 - Y0, 'rgba(40,44,50,.85)', 8, 0); } rect(c, X0, 80, X1 - X0, 26, 'rgba(40,44,50,.85)', 0, 0); c.restore();
  } },
  stage: { floor: 820, draw(c, o, R) {
    grad(c, Y0, 820, '#2a0e18', '#3d1422'); for (let x = X0; x < X1; x += 90) { const g = c.createLinearGradient(x, 0, x + 90, 0); g.addColorStop(0, '#8e1b2b'); g.addColorStop(.5, '#c52d40'); g.addColorStop(1, '#8e1b2b'); c.fillStyle = g; c.fillRect(x, Y0, 90, 820 - Y0); }
    rect(c, X0, Y0, X1 - X0, 200, '#6e1420', 0, 0); for (let x = X0; x < X1; x += 180) { c.beginPath(); c.arc(x + 90, 20, 90, 0, Math.PI); c.fillStyle = '#7e1826'; c.fill(); }
    for (const x of [500, 1420]) { const g = c.createRadialGradient(x, 820, 20, x, 820, 500); g.addColorStop(0, 'rgba(255,240,190,.45)'); g.addColorStop(1, 'rgba(255,240,190,0)'); c.fillStyle = g; c.fillRect(x - 500, 300, 1000, 900); }
    grad(c, 800, Y1, '#7a4b2c', '#4a2c1a');
  } },
  tv_studio: { floor: 820, draw(c, o, R) {
    grad(c, Y0, 820, '#16213a', '#22345a'); for (let i = 0; i < 9; i++) { rect(c, 140 + i * 190, 150, 160, 100, ['#2f6fd0', '#3b82f6', '#2bb3a3'][i % 3], 6, 2); }
    rect(c, 560, 300, 800, 420, '#0d1426', 12, 4); c.save(); rrect(c, 580, 320, 760, 380, 8); c.clip(); grad(c, 320, 700, '#2f7fd0', '#123a7a', 580, 1340); text(c, o.text || 'BREAKING NEWS', 960, 510, 70, '#fff', null, 0, 'Anton', 400); c.restore();
    grad(c, 800, Y1, '#222a3c', '#141a28'); rect(c, 560, 760, 800, 120, '#d9dde2', 10, 3); rect(c, 560, 760, 800, 22, '#e0453a', 6, 0);
  } },
  bank: { draw(c, o, R) {
    wall(c, '#e9e2d0'); for (let x = X0 + 60; x < X1; x += 330) { rect(c, x, 80, 70, 690, '#f4efe2', 8, 3); rect(c, x - 14, 70, 98, 30, '#d9d0bb', 4, 2); }
    circle(c, 1500, 400, 230); fs(c, '#9aa3ad', 8); circle(c, 1500, 400, 170); fs(c, '#b8bfc7', 4); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; seg(c, 1500, 400, 1500 + Math.cos(a) * 120, 400 + Math.sin(a) * 120, '#5e6670', 14); } circle(c, 1500, 400, 40); fs(c, '#5e6670');
    rect(c, 180, 520, 900, 250, '#7a4b2c', 8, 3); rect(c, 180, 500, 900, 36, '#9a6a42', 6, 3); for (let x = 240; x < 1060; x += 200) rect(c, x, 300, 12, 210, '#c9a13a', 3, 2);
    tiles(c, '#d9cfb8', FLOOR, 180);
  } },
  ship_deck: { floor: 800, draw(c, o, R) {   // the open promenade deck: sea and sky behind a white railing, lifeboats hanging overhead
    const n = o.time === 'night'; sky(c, o, 560); clouds(c, o, 80, 4, 5); sunMoon(c, o, 1550, 230); seaBand(c, o, R, 560, 800);
    rect(c, X0, Y0, X1 - X0, 60 - Y0, '#e9edf1', 0, 3); c.fillStyle = '#cfd6de'; c.fillRect(X0, 40, X1 - X0, 20);
    for (let i = 0; i < 6; i++) { const x = X0 + 180 + i * 470; seg(c, x - 150, 60, x - 150, 160, '#8d949c', 10); seg(c, x + 150, 60, x + 150, 160, '#8d949c', 10); seg(c, x - 150, 160, x - 120, 150, '#8d949c', 6); lifeboatShape(c, x, 250, 1); }
    if (n) for (let x = X0; x < X1; x += 60) { circle(c, x + 30, 70 + Math.abs(S(x * .01)) * 22, 7); c.fillStyle = '#ffe9a8'; c.fill(); }
    for (let x = X0 + 20; x < X1; x += 96) seg(c, x, 640, x, 800, '#f4f1ea', 9);
    for (const y of [690, 740]) seg(c, X0, y, X1, y, '#f4f1ea', 7);
    rect(c, X0, 626, X1 - X0, 22, '#a0703f', 8, 3); lifeRing(c, 1720, 720, 58);
    floorBoards(c, '#b98a5a', 800);
  } },
  cabin: { draw(c, o, R) {   // a cruise cabin: wood panels, two brass portholes with the sea outside, a warm lamp
    wall(c, '#efe3cc'); rect(c, X0, 520, X1 - X0, 240, '#8a5a3b', 0, 2); c.strokeStyle = 'rgba(40,20,10,.25)'; c.lineWidth = 3; for (let x = X0; x < X1; x += 160) { c.beginPath(); c.moveTo(x, 520); c.lineTo(x, FLOOR); c.stroke(); }
    for (const x of [520, 1400]) { c.save(); circle(c, x, 320, 100); c.clip(); sky(c, o, 340); seaBand(c, o, R, 340, 440); c.restore(); c.lineWidth = 26; c.strokeStyle = '#c9a24a'; circle(c, x, 320, 110); c.stroke(); c.lineWidth = 3; c.strokeStyle = O; circle(c, x, 320, 124); c.stroke(); circle(c, x, 320, 97); c.stroke(); for (let i = 0; i < 8; i++) { circle(c, x + Math.cos(i * TAU / 8) * 111, 320 + Math.sin(i * TAU / 8) * 111, 5); c.fillStyle = '#8a6a2a'; c.fill(); } }
    frame(c, 880, 200, 160, 130, '#e0a24a', 2);
    for (const x of [200, 1720]) { const g = c.createRadialGradient(x, 300, 10, x, 300, 260); g.addColorStop(0, 'rgba(255,214,140,.55)'); g.addColorStop(1, 'rgba(255,214,140,0)'); c.fillStyle = g; c.fillRect(x - 260, 40, 520, 520); rect(c, x - 30, 270, 60, 60, '#f6e2b8', 20, 3); }
    grad(c, FLOOR, Y1, '#2f4a7a', '#1f3358'); for (let i = 0; i < 60; i++) { circle(c, X0 + R() * (X1 - X0), FLOOR + 20 + R() * (Y1 - FLOOR), 5); c.fillStyle = 'rgba(224,180,90,.35)'; c.fill(); }
    baseboard(c, FLOOR, '#6b4a33');
  } },
  bridge: { draw(c, o, R) {   // the ship's bridge: a wall of windows onto the sea, consoles with radar screens. o.alarm = red light
    grad(c, Y0, FLOOR, '#1a2333', '#232e42');
    for (let i = 0; i < 6; i++) { const x = X0 + 40 + i * 430; c.save(); rrect(c, x, 60, 400, 400, 8); c.clip(); sky(c, o, 330); seaBand(c, o, R, 330, 460); c.restore(); rrect(c, x, 60, 400, 400, 8); c.lineWidth = 16; c.strokeStyle = '#0e1420'; c.stroke(); }
    rect(c, X0, 500, X1 - X0, 200, '#2b3546', 10, 3); rect(c, X0, 486, X1 - X0, 30, '#3a465a', 6, 3);
    for (let i = 0; i < 8; i++) { const x = X0 + 90 + i * 320; rect(c, x, 530, 210, 120, '#06121a', 8, 3);
      if (i % 3 === 0) { for (const r of [20, 38, 54]) { circle(c, x + 105, 590, r); c.lineWidth = 2; c.strokeStyle = 'rgba(80,255,140,.6)'; c.stroke(); } seg(c, x + 105, 590, x + 150, 560, 'rgba(120,255,160,.9)', 3); }
      else if (i % 3 === 1) { c.strokeStyle = 'rgba(90,200,255,.8)'; c.lineWidth = 3; c.beginPath(); for (let k = 0; k < 9; k++) c.lineTo(x + 15 + k * 22, 620 - R() * 60); c.stroke(); }
      else { for (let k = 0; k < 4; k++) { c.fillStyle = ['#ffb020', '#5ee35a', '#5aa9ff', '#ff5a4f'][k]; c.fillRect(x + 20, 545 + k * 24, 40 + R() * 120, 12); } }
      for (let k = 0; k < 5; k++) { circle(c, x + 20 + k * 40, 675, 8); c.fillStyle = ['#ff5a4f', '#ffd23f', '#5ee35a'][k % 3]; c.fill(); } }
    if (o.alarm) { const g = c.createRadialGradient(960, 0, 50, 960, 200, 1200); g.addColorStop(0, 'rgba(255,40,30,.35)'); g.addColorStop(1, 'rgba(255,40,30,0)'); c.fillStyle = g; c.fillRect(X0, Y0, X1 - X0, Y1 - Y0); }
    grad(c, 700, Y1, '#3a4252', '#262c38');
  } },
  atrium: { draw(c, o, R) {   // the ship's grand atrium: gold balconies, columns, a glass lift, a chandelier, a red carpet
    grad(c, Y0, FLOOR, '#f3e3c3', '#e2c493');
    for (const y of [60, 300]) { c.fillStyle = 'rgba(120,80,30,.12)'; c.fillRect(X0, y + 34, X1 - X0, 120); rect(c, X0, y, X1 - X0, 34, '#d8b26a', 0, 3); for (let x = X0; x < X1; x += 40) seg(c, x, y + 34, x, y + 110, 'rgba(160,120,50,.55)', 4); seg(c, X0, y + 110, X1, y + 110, '#c9a35a', 8); }
    for (const x of [60, 640, 1280, 1860]) { rect(c, x - 34, Y0, 68, FLOOR - Y0, '#f6ecd8', 4, 3); rect(c, x - 50, 440, 100, 30, '#d8b26a', 4, 3); }
    for (const x of [360, 1560]) { rect(c, x - 60, Y0, 120, FLOOR - Y0 - 20, 'rgba(150,205,235,.45)', 10, 3); rect(c, x - 52, 250, 104, 150, 'rgba(230,245,255,.6)', 8, 2); }
    const g = c.createRadialGradient(960, 60, 20, 960, 60, 420); g.addColorStop(0, 'rgba(255,240,190,.8)'); g.addColorStop(1, 'rgba(255,240,190,0)'); c.fillStyle = g; c.fillRect(540, Y0, 840, 520);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 10 - r * 2; i++) { const x = 960 + (i - (9 - r * 2) / 2) * 36, y = -20 + r * 46; seg(c, x, y - 40, x, y, 'rgba(160,120,50,.6)', 2); circle(c, x, y + 8, 10); c.fillStyle = '#fff6d8'; c.fill(); }
    grad(c, FLOOR, Y1, '#f1e8da', '#d6c6ad'); pathPts(c, [[760, FLOOR], [1160, FLOOR], [1420, Y1], [500, Y1]]); fs(c, '#a3242e', 3); pathPts(c, [[790, FLOOR], [1130, FLOOR], [1380, Y1], [540, Y1]]); c.lineWidth = 6; c.strokeStyle = '#d8b26a'; c.stroke();
    baseboard(c, FLOOR, '#c9a35a');
  } },
  engine_room: { draw(c, o, R) {   // pipes, valves, gauges and two huge engines; o.alarm = red light
    grad(c, Y0, FLOOR, '#3b4a48', '#2a3533');
    pipe(c, X0, 40, X1, 40, '#8f9a96', 40); pipe(c, X0, 120, X1, 120, '#b35a3a', 30); pipe(c, X0, 190, X1, 190, '#c9a23a', 22);
    for (const x of [300, 820, 1100, 1640]) { pipe(c, x, Y0, x, FLOOR, '#7d8884', 30); circle(c, x, 260 + (x % 3) * 40, 34); fs(c, '#d63a2a'); for (let k = 0; k < 4; k++) seg(c, x, 260 + (x % 3) * 40, x + Math.cos(k * 1.57) * 30, 260 + (x % 3) * 40 + Math.sin(k * 1.57) * 30, '#7a1a12', 5); }
    for (const x of [X0 + 120, 1360]) { rect(c, x, 380, 560, 380, '#5b6966', 14, 4); for (let k = 0; k < 6; k++) rect(c, x + 30 + k * 86, 420, 60, 140, '#46524f', 6, 2); rect(c, x + 30, 600, 500, 40, '#e0b43a', 4, 2); c.fillStyle = '#1b1f22'; for (let k = 0; k < 10; k++) { c.beginPath(); c.moveTo(x + 40 + k * 50, 600); c.lineTo(x + 64 + k * 50, 600); c.lineTo(x + 44 + k * 50, 640); c.lineTo(x + 20 + k * 50, 640); c.fill(); } }
    for (const x of [960, 1080]) { circle(c, x, 330, 46); fs(c, '#f4f1ea', 4); seg(c, x, 330, x + 28, 300, '#d63a2a', 5); }
    if (o.alarm) { const g = c.createRadialGradient(960, 0, 50, 960, 200, 1200); g.addColorStop(0, 'rgba(255,40,30,.4)'); g.addColorStop(1, 'rgba(255,40,30,0)'); c.fillStyle = g; c.fillRect(X0, Y0, X1 - X0, Y1 - Y0); }
    grad(c, FLOOR, Y1, '#4a5452', '#2e3533'); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 3; for (let x = X0; x < X1; x += 60) { c.beginPath(); c.moveTo(x, FLOOR); c.lineTo(x + (x - 960) * .4, Y1); c.stroke(); }
  } },
  ship_corridor: { draw(c, o, R) {   // a long cabin corridor: cream walls, numbered cabin doors, brass handrail, patterned carpet
    wall(c, o.wall || '#efe5d0'); for (let x = X0 + 60; x < X1; x += 360) { rect(c, x, 200, 150, 560, '#8a5a3b', 6, 3); rect(c, x + 14, 214, 122, 532, '#9c6a46', 4, 2); circle(c, x + 120, 500, 9); c.fillStyle = '#d8b26a'; c.fill(); rect(c, x + 35, 150, 80, 36, '#d8b26a', 6, 2); text(c, String(7100 + ((x - X0) / 360 | 0) * 2), x + 75, 170, 22, '#3a2a10', null, 0, 'Poppins', 700); }
    for (let x = X0 + 240; x < X1; x += 360) { const g = c.createRadialGradient(x, 120, 5, x, 120, 160); g.addColorStop(0, 'rgba(255,224,160,.6)'); g.addColorStop(1, 'rgba(255,224,160,0)'); c.fillStyle = g; c.fillRect(x - 160, Y0, 320, 400); rect(c, x - 24, 100, 48, 30, '#f6e2b8', 10, 2); }
    seg(c, X0, 560, X1, 560, '#c9a24a', 12); grad(c, FLOOR, Y1, '#7a2230', '#55161f'); c.strokeStyle = 'rgba(216,178,106,.35)'; c.lineWidth = 4; for (let i = 0; i < 6; i++) { const yy = FLOOR + 30 + i * 80; c.beginPath(); c.moveTo(X0, yy); c.lineTo(X1, yy); c.stroke(); }
    baseboard(c, FLOOR, '#6b4a33');
  } },
  ocean: { floor: 820, draw(c, o, R) {   // open sea from a lifeboat; the ship far away, listing (o.list degrees, o.ship=0 hides it)
    sky(c, o, 520); clouds(c, o, 60, 4, 8); sunMoon(c, o, 1550, 150);
    if (String(o.ship) !== '0') shipSilhouette(c, 520, 560, .55, (parseFloat(o.list) || 14) * Math.PI / 180);
    seaBand(c, o, R, 520, Y1);
  } },
  cockpit: { floor: 880, draw(c, o, R) {   // a jet cockpit: angled windows onto the sky, glowing screens, throttles. o.alarm = red light
    grad(c, Y0, Y1, '#1b1f27', '#11141a');
    c.save(); c.beginPath(); c.moveTo(X0 + 60, 90); c.lineTo(900, 60); c.lineTo(900, 430); c.lineTo(X0 + 180, 470); c.closePath(); c.moveTo(1020, 60); c.lineTo(X1 - 60, 90); c.lineTo(X1 - 180, 470); c.lineTo(1020, 430); c.closePath(); c.clip(); sky(c, o, 470); clouds(c, o, 230, 5, 4); c.restore();
    c.strokeStyle = '#2a303b'; c.lineWidth = 26; c.beginPath(); c.moveTo(X0 + 60, 90); c.lineTo(900, 60); c.lineTo(900, 430); c.lineTo(X0 + 180, 470); c.closePath(); c.moveTo(1020, 60); c.lineTo(X1 - 60, 90); c.lineTo(X1 - 180, 470); c.lineTo(1020, 430); c.closePath(); c.stroke();
    rect(c, X0, Y0, X1 - X0, 50, '#262b34', 0, 0); for (let x = 300; x < 1700; x += 60) { circle(c, x, 28, 7); c.fillStyle = ['#ffb020', '#d9dee6', '#5ee35a'][(x / 60 | 0) % 3]; c.fill(); }
    rect(c, X0, 470, X1 - X0, 60, '#2b303a', 20, 3); rect(c, X0, 520, X1 - X0, 260, '#22262e', 6, 3);
    for (let i = 0; i < 6; i++) { const x = X0 + 160 + i * 380; rect(c, x, 555, 200, 170, '#05080d', 10, 3);
      if (i % 2 === 0) { c.save(); rrect(c, x + 10, 565, 180, 150, 6); c.clip(); grad(c, 565, 640, '#2f7fe0', '#2f7fe0'); grad(c, 640, 715, '#8a5a2b', '#8a5a2b'); seg(c, x + 10, 640, x + 190, 640, '#fff', 3); seg(c, x + 70, 640, x + 130, 640, '#ffd23f', 6); c.restore(); }
      else { c.strokeStyle = 'rgba(90,230,255,.85)'; c.lineWidth = 3; c.beginPath(); c.arc(x + 100, 650, 55, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); seg(c, x + 100, 650, x + 100 + 50 * Math.cos(-1.1 - R()), 650 + 50 * Math.sin(-1.1 - R()), '#fff', 3); text(c, String(300 + (R() * 600 | 0)), x + 100, 700, 22, '#5ee35a', null, 0, 'Poppins', 700); } }
    if (o.code) { rect(c, 900, 735, 120, 40, '#05080d', 6, 2); text(c, String(o.code), 960, 757, 26, '#ffb020', null, 0, 'Poppins', 700); }
    if (o.alarm) { const g = c.createRadialGradient(960, 0, 50, 960, 200, 1200); g.addColorStop(0, 'rgba(255,40,30,.35)'); g.addColorStop(1, 'rgba(255,40,30,0)'); c.fillStyle = g; c.fillRect(X0, Y0, X1 - X0, Y1 - Y0); }
    grad(c, 780, Y1, '#2c313b', '#1c2027');
  } },
  airport: { floor: 860, draw(c, o, R) {   // the tarmac: a terminal far away, floodlights, a parked jet with its door. o.police = flashing lights, o.stairs = airstairs at the door
    sky(c, o, 520); grad(c, 420, 520, '#2a3140', '#343c4c');
    for (let x = X0; x < X1; x += 260) { rect(c, x, 400, 240, 120, '#3b4352', 4, 0); for (let k = 0; k < 6; k++) { c.fillStyle = 'rgba(255,220,150,.75)'; c.fillRect(x + 14 + k * 37, 430, 24, 50); } }
    for (const x of [X0 + 200, 960, X1 - 200]) { seg(c, x, 520, x, 140, '#5a6270', 8); rect(c, x - 40, 120, 80, 28, '#e8eef6', 6, 2); const g = c.createRadialGradient(x, 140, 10, x, 400, 700); g.addColorStop(0, 'rgba(255,245,210,.30)'); g.addColorStop(1, 'rgba(255,245,210,0)'); c.fillStyle = g; c.fillRect(x - 700, 120, 1400, Y1); }
    c.save(); c.beginPath(); c.moveTo(X0 - 50, 520); c.lineTo(1500, 520); c.quadraticCurveTo(1760, 525, 1820, 640); c.quadraticCurveTo(1760, 760, 1500, 770); c.lineTo(X0 - 50, 770); c.closePath(); c.fillStyle = '#eef1f5'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#1b2230'; c.stroke(); c.clip();
    c.fillStyle = '#1f4fa0'; c.fillRect(X0 - 50, 690, 2000, 30); for (let x = X0 + 40; x < 1440; x += 70) { rrect(c, x, 600, 34, 44, 14); c.fillStyle = 'rgba(255,225,160,.9)'; c.fill(); } c.restore();
    rect(c, 1260, 580, 90, 170, '#dfe4ea', 12, 4);
    grad(c, 770, Y1, '#3c414a', '#2b2f36'); c.strokeStyle = '#ffd23f'; c.lineWidth = 10; c.setLineDash([60, 50]); c.beginPath(); c.moveTo(X0, 960); c.lineTo(X1, 960); c.stroke(); c.setLineDash([]);
    if (o.stairs) { c.fillStyle = '#8b95a3'; c.beginPath(); c.moveTo(1270, 750); c.lineTo(1340, 750); c.lineTo(1560, 860); c.lineTo(1440, 860); c.closePath(); c.fill(); for (let k = 0; k < 7; k++) seg(c, 1290 + k * 34, 752 + k * 16, 1350 + k * 34, 752 + k * 16, '#5c6574', 4); }
    if (o.police) for (const x of [X0 + 140, 520, X1 - 300]) { rect(c, x - 110, 800, 220, 70, '#e8ecf2', 16, 4); rect(c, x - 70, 765, 140, 45, '#2a3344', 12, 3); rect(c, x - 110, 828, 220, 14, '#1f4fa0', 0, 0); rect(c, x - 40, 752, 36, 14, '#ff3b30', 4, 2); rect(c, x + 4, 752, 36, 14, '#2f6bff', 4, 2);
      for (const [dx, col] of [[-22, 'rgba(255,40,40,.95)'], [22, 'rgba(40,110,255,.95)']]) { const g = c.createRadialGradient(x + dx, 759, 4, x + dx, 759, 420); g.addColorStop(0, col); g.addColorStop(.35, col.replace('.95', '.35')); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x + dx - 420, 339, 840, 840); } }
  } },
  airplane: { floor: 860, draw(c, o, R) {   // a jet cabin seen down the aisle: rows of seats shrinking to the back, bins, a glowing ceiling, windows, passengers (extras=)
    if (o.view === 'side') return ENV.airplane_side.draw(c, o, R);
    const dim = o.time === 'night' || o.lighting === 'dark' || o.lighting === 'danger', VX = 960, VY = 420, ZF = 10;
    const P = (x, y, z) => [VX + x / z, VY + y / z];
    const poly = (pts, fill, stroke, lw) => { c.beginPath(); pts.forEach(([x, y, z], i) => { const [a, b] = P(x, y, z); i ? c.lineTo(a, b) : c.moveTo(a, b); }); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.lineWidth = lw || 3; c.strokeStyle = stroke; c.stroke(); } };
    const WALL = dim ? '#5d6676' : '#e3e6eb', BIN = dim ? '#7a8493' : '#f3f4f6', SEAT = '#2a5aa8', SEATD = '#1d427f', COVER = dim ? '#c7ccd4' : '#f7f8fa';
    grad(c, Y0, Y1, WALL, dim ? '#4b5362' : '#d2d6dd');
    // ceiling: a glowing cove between the bins
    poly([[-640, -640, .8], [640, -640, .8], [640, -640, ZF], [-640, -640, ZF]], dim ? '#3e4a66' : '#f6e7c8');
    const cg = c.createLinearGradient(0, Y0, 0, VY); cg.addColorStop(0, dim ? 'rgba(90,130,255,.35)' : 'rgba(255,214,150,.55)'); cg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = cg; c.beginPath(); const [a1, b1] = P(-640, -640, .8), [a2] = P(640, -640, .8), [a3, b3] = P(640, -640, ZF), [a4] = P(-640, -640, ZF); c.moveTo(a1, b1); c.lineTo(a2, b1); c.lineTo(a3, b3); c.lineTo(a4, b3); c.closePath(); c.fill();
    for (let z = 1; z < ZF; z += .55) poly([[-640, -640, z], [640, -640, z], [640, -640, z + .06], [-640, -640, z + .06]], dim ? 'rgba(140,170,255,.35)' : 'rgba(255,255,255,.6)');
    for (const sgn of [-1, 1]) {
      // overhead bins: a sloped face from the ceiling edge down to the lip
      poly([[sgn * 640, -640, .8], [sgn * 1180, -260, .8], [sgn * 1180, -260, ZF], [sgn * 640, -640, ZF]], BIN, 'rgba(40,50,70,.25)', 2);
      for (let z = .8; z < ZF; z += .5) { const [x0, y0] = P(sgn * 640, -640, z), [x1, y1] = P(sgn * 1180, -260, z); seg(c, x0, y0, x1, y1, 'rgba(40,50,70,.22)', Math.max(1, 3 / z)); }
      poly([[sgn * 1180, -260, .8], [sgn * 1180, -225, .8], [sgn * 1180, -225, ZF], [sgn * 1180, -260, ZF]], dim ? '#2b3242' : '#9aa3b1');
      // sidewall with windows
      poly([[sgn * 1180, -225, .8], [sgn * 1180, 560, .8], [sgn * 1180, 560, ZF], [sgn * 1180, -225, ZF]], dim ? '#687182' : '#eceef2', 'rgba(40,50,70,.15)', 2);
      const [sa, sb] = skyCols(o);
      for (let z = 1.15; z < ZF; z += .48) { const [x, y] = P(sgn * 1180, -60, z); const w = 30 / z, h = 130 / z; c.save(); c.beginPath(); c.ellipse(x, y, w, h / 2, 0, 0, Math.PI * 2); c.fillStyle = dim ? '#4c5464' : '#c9cfd8'; c.fill(); c.beginPath(); c.ellipse(x, y, w * .7, h * .4, 0, 0, Math.PI * 2); const g = c.createLinearGradient(0, y - h / 2, 0, y + h / 2); g.addColorStop(0, sa); g.addColorStop(1, sb); c.fillStyle = g; c.fill(); c.restore(); }
    }
    // floor and the aisle carpet
    poly([[-1180, 560, .8], [1180, 560, .8], [1180, 560, ZF], [-1180, 560, ZF]], dim ? '#3a4150' : '#8a93a2');
    poly([[-210, 560, .8], [210, 560, .8], [210, 560, ZF], [-210, 560, ZF]], dim ? '#1f2a48' : '#2d4a86');
    for (const sgn of [-1, 1]) poly([[sgn * 210, 560, .8], [sgn * 185, 560, .8], [sgn * 185, 560, ZF], [sgn * 210, 560, ZF]], dim ? '#ffd88a' : '#e9edf3');
    // the back wall: galley curtain
    poly([[-1180, -640, ZF], [1180, -640, ZF], [1180, 560, ZF], [-1180, 560, ZF]], dim ? '#545c6b' : '#e8eaee'); poly([[-190, -420, ZF], [190, -420, ZF], [190, 560, ZF], [-190, 560, ZF]], '#23366b');
    // seat rows, back to front; seats face the camera
    const pax = Math.min(.85, num0(o.extras) / 7), PR = rng(77), cols = ['#e5577a', '#f08a24', '#5aa469', '#8b5cf6', '#e9c46a', '#2a9d8f', '#c0504d', '#7a8b99', '#f4a261'];
    const rows = []; for (let z = ZF - .6; z >= 1.02; z -= .38) rows.push(z);
    for (const z of rows) for (const sgn of [-1, 1]) for (const sx of [330, 620, 910]) {
      const x = sgn * sx; const L = (xx, yy) => P(x + xx, yy, z);
      const [bx, by] = L(-130, 20), [ex, ey] = L(130, 340); rect(c, bx, by, ex - bx, ey - by, SEAT, 26 / z, Math.max(1, 4 / z)); const [hx, hy] = L(-112, 34), [hx2, hy2] = L(112, 110); rect(c, hx, hy, hx2 - hx, hy2 - hy, COVER, 14 / z, 0);
      if (PR() < pax && z > 1.3) { const [px, py] = L(0, 0), r = 74 / z; const [qx, qy] = L(-80, 60), [qx2, qy2] = L(80, 320); rect(c, qx, qy, qx2 - qx, qy2 - qy, cols[(PR() * cols.length) | 0], 30 / z, Math.max(1, 4 / z)); circle(c, px, py, r); c.fillStyle = '#15161a'; c.fill(); for (const d of [-1, 1]) { circle(c, px + d * r * .36, py - r * .05, r * .28); c.fillStyle = '#fff'; c.fill(); circle(c, px + d * r * .36, py - r * .02, r * .12); c.fillStyle = '#15161a'; c.fill(); } }
      const [cx0, cy0] = L(-135, 330), [cx1, cy1] = L(135, 400); rect(c, cx0, cy0, cx1 - cx0, cy1 - cy0, SEATD, 20 / z, Math.max(1, 4 / z));
      for (const d of [-1, 1]) { const [ax, ay] = L(d * 150 - 18, 230), [ax2, ay2] = L(d * 150 + 18, 400); rect(c, ax, ay, ax2 - ax, ay2 - ay, dim ? '#8a92a0' : '#dfe3ea', 8 / z, Math.max(1, 2 / z)); }
      const [lx, ly] = L(-100, 400), [lx2, ly2] = L(100, 560); seg(c, lx, ly, lx, ly2, '#6b7584', Math.max(1, 6 / z)); seg(c, lx2, ly, lx2, ly2, '#6b7584', Math.max(1, 6 / z));
    }
    if (dim) { const g = c.createLinearGradient(0, Y0, 0, Y1); g.addColorStop(0, 'rgba(40,70,160,.18)'); g.addColorStop(1, 'rgba(10,15,40,.25)'); c.fillStyle = g; c.fillRect(X0, Y0, X1 - X0, Y1 - Y0); }
    rect(c, 900, 160, 120, 40, '#0f5132', 6, 2); text(c, 'EXIT', 960, 180, 26, '#5bff9a', null, 0, 'Poppins', 800);
  } },
  airplane_side: { floor: 860, draw(c, o, R) {   // side view of a jet cabin (`@ airplane view=side`): curved sidewall with oval windows, overhead bins, seat rows, aisle carpet, EXIT sign
    const dim = o.time === 'night' || o.light === 'dark';
    grad(c, Y0, Y1, dim ? '#7d8796' : '#e9ecf1', dim ? '#5e6775' : '#d3d8e0');
    // ceiling + overhead bins
    grad(c, Y0, 150, dim ? '#6a7382' : '#f6f7f9', dim ? '#5b6472' : '#e4e8ee');
    for (let x = X0 - 40; x < X1; x += 300) { c.save(); c.beginPath(); c.moveTo(x, 70); c.lineTo(x + 292, 70); c.lineTo(x + 292, 190); c.quadraticCurveTo(x + 146, 215, x, 190); c.closePath(); c.fillStyle = dim ? '#8a93a1' : '#fbfcfd'; c.fill(); c.lineWidth = 4; c.strokeStyle = 'rgba(30,40,60,.35)'; c.stroke(); c.restore(); rect(c, x + 110, 168, 72, 12, '#9aa3b0', 6, 0); }
    rect(c, X0, 198, X1 - X0, 16, dim ? '#3b6fd8' : '#c9d3e2', 0, 0); if (dim) { const g = c.createLinearGradient(0, 198, 0, 330); g.addColorStop(0, 'rgba(80,130,255,.45)'); g.addColorStop(1, 'rgba(80,130,255,0)'); c.fillStyle = g; c.fillRect(X0, 198, X1 - X0, 132); }
    for (let x = X0 + 110; x < X1; x += 300) { rect(c, x, 214, 80, 22, '#c3cad4', 8, 2); for (const d of [-18, 0, 18]) { circle(c, x + 40 + d, 225, 5); c.fillStyle = d === 0 ? '#ffd27a' : '#eef2f7'; c.fill(); } }
    // sidewall with oval windows and shades
    grad(c, 236, 560, dim ? '#7a8392' : '#eef0f4', dim ? '#6b7483' : '#e0e4ea');
    for (let x = X0 + 70, k = 0; x < X1; x += 250, k++) { rrect(c, x - 6, 276, 112, 160, 54); c.fillStyle = dim ? '#5a6270' : '#cfd5de'; c.fill(); c.save(); rrect(c, x + 8, 290, 84, 132, 42); c.clip(); const [a, b] = skyCols(o); grad(c, 290, 422, a, b); clouds(c, o, 330, 2, k + 3); if (k % 3 === 1) rect(c, x + 8, 290, 84, 66, dim ? '#4b5260' : '#e9ecf0', 0, 0); c.restore(); rrect(c, x + 8, 290, 84, 132, 42); c.lineWidth = 6; c.strokeStyle = dim ? '#4a5160' : '#b8c0cb'; c.stroke(); }
    // seat rows in profile (headrest covers, armrests)
    for (let x = X0 - 20; x < X1; x += 250) { c.save(); c.translate(x, 0);
      c.fillStyle = '#26457e'; c.beginPath(); c.moveTo(40, 480); c.quadraticCurveTo(30, 470, 52, 462); c.lineTo(92, 462); c.quadraticCurveTo(104, 470, 96, 486); c.lineTo(112, 700); c.lineTo(58, 700); c.closePath(); c.fill(); c.lineWidth = 4; c.strokeStyle = '#18294d'; c.stroke();
      rect(c, 44, 462, 56, 46, dim ? '#c9ced6' : '#f7f8fa', 12, 2);
      rect(c, 70, 690, 150, 46, '#2f5296', 14, 3); rect(c, 96, 650, 110, 14, '#6b7584', 6, 2); rect(c, 104, 734, 12, 70, '#5b6472', 3, 0); rect(c, 186, 734, 12, 70, '#5b6472', 3, 0);
      c.restore(); }
    // EXIT sign
    rect(c, 1520, 118, 120, 44, '#0f5132', 6, 3); text(c, 'EXIT', 1580, 141, 30, '#5bff9a', null, 0, 'Poppins', 800);
    // aisle carpet with floor-path lights
    grad(c, 800, Y1, dim ? '#2e3a58' : '#3e4f78', dim ? '#232c44' : '#2f3c5e'); c.fillStyle = 'rgba(255,255,255,.06)'; for (let x = X0; x < X1; x += 40) for (let y = 820; y < Y1; y += 40) if (((x + y) / 40 | 0) % 2) c.fillRect(x, y, 20, 20);
    for (let x = X0 + 30; x < X1; x += 90) { rect(c, x, 806, 30, 8, dim ? '#ffe28a' : '#d9dee6', 4, 0); }
  } },
  car: { floor: 1080, draw(c, o, R) {
    sky(c, o, 700); clouds(c, o, 120, 3); buildings(c, o, 700, rng(5), true); grad(c, 690, 800, '#6b7078', '#555a62');
    c.fillStyle = '#2a2d34'; c.fillRect(X0, Y0, X1 - X0, 60); c.fillRect(X0, Y0, 160, Y1 - Y0); c.fillRect(1760, Y0, X1 - 1760, Y1 - Y0); grad(c, 760, Y1, '#33363e', '#24262c');
    c.save(); c.translate(560, 980); circle(c, 0, 0, 230); c.lineWidth = 44; c.strokeStyle = '#1b1c20'; c.stroke(); seg(c, -220, 0, 220, 0, '#1b1c20', 40); c.restore();
  } },
  bathroom: { draw(c, o, R) {
    wall(c, o.wall || '#d7eef0'); c.strokeStyle = 'rgba(0,0,0,.08)'; c.lineWidth = 3; for (let y = 400; y < FLOOR; y += 70) { c.beginPath(); c.moveTo(X0, y); c.lineTo(X1, y); c.stroke(); } for (let x = X0; x < X1; x += 70) { c.beginPath(); c.moveTo(x, 400); c.lineTo(x, FLOOR); c.stroke(); }
    rect(c, 700, 120, 420, 330, '#cfe7f5', 20, 6); c.fillStyle = 'rgba(255,255,255,.4)'; pathPts(c, [[740, 160], [860, 160], [760, 400], [740, 400]]); c.fill();
    rect(c, 720, 560, 380, 60, '#f7f9fa', 20, 3); rect(c, 800, 620, 220, 150, '#e9eef2', 10, 3);
    tiles(c, '#bcd8dc', FLOOR, 120); c.save(); c.translate(1600, 780); c.scale(560, 560); WIS.Props.P.toilet(c, {}); c.restore();
  } },
  farm: { floor: 800, draw(c, o, R) {
    sky(c, o, 800); sunMoon(c, o, 1700, 150); clouds(c, o, 100, 5);
    hills(c, 600, '#9ad48a', 50, 1); for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#e9c46a' : '#d9b45a'; c.beginPath(); c.moveTo(X0, 640 + i * 12); c.lineTo(X1, 620 + i * 12); c.lineTo(X1, 632 + i * 12); c.lineTo(X0, 652 + i * 12); c.fill(); }
    c.save(); c.translate(1400, 760); rect(c, -260, -360, 520, 360, '#c0392b', 6, 4); pathPts(c, [[-300, -350], [0, -560], [300, -350]]); fs(c, '#8e2a20'); rect(c, -90, -220, 180, 220, '#f3efe6', 4, 3); seg(c, -90, -220, 90, 0, '#c0392b', 12); seg(c, 90, -220, -90, 0, '#c0392b', 12); c.restore();
    grad(c, 760, Y1, '#7cc46d', '#5a9e4c'); for (let x = X0; x < 900; x += 100) rect(c, x, 700, 14, 110, '#c9a36a', 3, 2); rect(c, X0, 720, 1200, 12, '#c9a36a', 3, 2); rect(c, X0, 760, 1200, 12, '#c9a36a', 3, 2);
  } },
  hallway: { draw(c, o, R) {
    wall(c, o.wall || '#e9e0c8'); for (let x = X0; x < X1; x += 120) { rect(c, x, 230, 110, 540, o.col || '#3b82f6', 6, 3); for (let k = 0; k < 4; k++) rect(c, x + 30, 260 + k * 14, 50, 6, shade(o.col || '#3b82f6', -.2), 2, 0); rect(c, x + 80, 470, 10, 40, '#d9dde2', 4, 0); }
    rect(c, X0, 140, X1 - X0, 40, '#cdbf9c', 0, 0); tiles(c, '#d6cdb8', FLOOR, 160);
  } },
  volcano: { floor: 820, draw(c, o, R) {
    grad(c, Y0, 820, '#3a1a1a', '#b5452a'); for (let i = 0; i < 5; i++) { circle(c, 900 + i * 60 + R() * 60, 120 - i * 40, 80 + i * 30); c.fillStyle = 'rgba(60,50,50,.65)'; c.fill(); }
    pathPts(c, [[200, 820], [820, 260], [1100, 260], [1720, 820]]); c.fillStyle = '#4a2f2a'; c.fill(); pathPts(c, [[820, 260], [1100, 260], [1050, 300], [880, 300]]); c.fillStyle = '#ff7a2a'; c.fill();
    c.strokeStyle = '#ff9a3a'; c.lineWidth = 26; c.lineCap = 'round'; c.beginPath(); c.moveTo(960, 280); c.quadraticCurveTo(900, 500, 760, 760); c.stroke(); c.beginPath(); c.moveTo(1000, 290); c.quadraticCurveTo(1100, 520, 1260, 780); c.stroke();
    grad(c, 800, Y1, '#3d2a26', '#2a1c1a');
  } },
  cave: { floor: 820, draw(c, o, R) { grad(c, Y0, Y1, '#3a3330', '#1d1a18'); for (let i = 0; i < 14; i++) { const x = X0 + i * 190 + R() * 60; pathPts(c, [[x - 70, Y0], [x, Y0 + 180 + R() * 200], [x + 70, Y0]]); c.fillStyle = '#2a2523'; c.fill(); } const g = c.createRadialGradient(960, 600, 50, 960, 600, 900); g.addColorStop(0, 'rgba(255,190,110,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(X0, Y0, X1 - X0, Y1 - Y0); grad(c, 800, Y1, '#4a403a', '#2a2420'); } },
  canopy: { floor: 1300, draw(c, o, R) { canopyView(c, o, R, 1300); } },
  hilltop: { floor: 900, draw(c, o, R) { canopyView(c, o, R, 900); const n = o.time === 'night'; c.beginPath(); c.moveTo(X0, Y1); c.lineTo(X0, 960); c.quadraticCurveTo(960, 840, X1, 960); c.lineTo(X1, Y1); c.closePath(); c.fillStyle = n ? '#2a2a1e' : '#6e6a3a'; c.fill(); for (let i = 0; i < 26; i++) { const x = X0 + R() * (X1 - X0); fern(c, x, 900 + Math.abs(x - 960) * .07 + 40 + R() * 60, 80 + R() * 60, n ? '#1d4429' : '#4f8a3a'); } } },
  jungle: { floor: 800, draw(c, o, R) { jungleBack(c, o, R, 800); jungleFloor(c, o, R, 790); } },
  river: { floor: 830, draw(c, o, R) {
    jungleBack(c, o, R, 600); riverWater(c, o, R, 580, 810);
    const n = o.time === 'night'; grad(c, 800, Y1, n ? '#2a2418' : '#8a6a3e', n ? '#16120c' : '#5e4626'); c.beginPath(); for (let x = X0; x <= X1; x += 40) c.lineTo(x, 800 + S(x * .01) * 8); c.lineTo(X1, 830); c.lineTo(X0, 830); c.fillStyle = n ? 'rgba(60,70,60,.5)' : 'rgba(200,180,130,.5)'; c.fill();
    for (const x of [X0 + 140, 1900]) for (let k = 0; k < 9; k++) { c.beginPath(); c.moveTo(x + k * 14, 860); c.quadraticCurveTo(x + k * 14 + 20, 700, x + k * 22 - 30, 640 + R() * 40); c.lineWidth = 7; c.strokeStyle = n ? '#1d3a26' : '#5f8a3a'; c.stroke(); }
  } },
  crash_site: { floor: 800, draw(c, o, R) {
    jungleBack(c, o, R, 800); jungleFloor(c, o, R, 790);
    for (let i = 0; i < 5; i++) { c.save(); c.translate(200 + i * 340 + R() * 80, 780); c.rotate((R() - .5) * 1.2); rect(c, -90, -10, 180, 20, '#6b4a2e', 8, 2); c.restore(); }
    wreck(c, o, 1300, 790, 1.05); rect(c, 140, 700, 380, 30, '#b9c1ca', 6, 3); pathPts(c, [[140, 700], [60, 640], [520, 700]]); fs(c, '#9aa3ad');
  } },
  hut: { floor: 830, draw(c, o, R) {
    jungleBack(c, o, R, 600); riverWater(c, o, R, 580, 810);
    const n = o.time === 'night'; grad(c, 800, Y1, n ? '#2a2418' : '#8a6a3e', n ? '#16120c' : '#5e4626');
    hutShape(c, o, 380, 800); c.save(); c.translate(1500, 760); c.scale(260, 260); WIS.Props.P.canoe(c, {}); c.restore();
    if (n) { const g = c.createRadialGradient(345, 560, 10, 345, 560, 220); g.addColorStop(0, 'rgba(255,200,110,.5)'); g.addColorStop(1, 'rgba(255,200,110,0)'); c.fillStyle = g; c.fillRect(125, 340, 440, 440); }
  } },
  // ---------- prison pieces (yard, cellblock, prison_gate) ----------
  yard: { floor: 800, draw(c, o, R) {
    const n = o.time === 'night'; sky(c, o, 800); clouds(c, o, 60, 4, 7); hills(c, 470, n ? '#2b2a3a' : '#b9a58a', 50, 4);
    rect(c, X0, 300, X1 - X0, 500, n ? '#3e434c' : '#a7adb4', 0, 0); for (let x = X0; x < X1; x += 160) { c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(x, 300, 6, 500); }
    rect(c, X0, 290, X1 - X0, 24, n ? '#4a505a' : '#bfc5cc', 0, 2);
    for (let x = X0; x < X1; x += 46) { c.beginPath(); c.arc(x, 270, 22, 0, Math.PI * 2); c.lineWidth = 4; c.strokeStyle = '#7d848c'; c.stroke(); }
    for (const x of [-80, 1960]) { rect(c, x, -40, 70, 340, '#6f757c', 4, 3); rect(c, x - 70, -120, 210, 100, '#5d636b', 6, 3); rect(c, x - 50, -100, 170, 50, n ? '#ffd86a' : '#2a3038', 4, 0); pathPts(c, [[x - 90, -120], [x + 35, -190], [x + 160, -120]]); fs(c, '#4a5058'); }
    for (const x of [420, 1500]) { rect(c, x, 80, 14, 230, '#555b63', 3, 2); rect(c, x - 40, 60, 94, 34, '#444a52', 6, 2); if (n) { const g = c.createRadialGradient(x + 7, 90, 10, x + 7, 400, 600); g.addColorStop(0, 'rgba(255,245,200,.35)'); g.addColorStop(1, 'rgba(255,245,200,0)'); c.fillStyle = g; c.fillRect(x - 600, 60, 1200, 900); } }
    if (o.text) { rect(c, 760, 360, 400, 90, '#e8e2cf', 6, 3); text(c, o.text, 960, 408, 40, '#2a2a2a', null, 0, 'Anton', 400); }
    c.strokeStyle = 'rgba(60,66,74,.55)'; c.lineWidth = 3; for (let x = X0; x < X1; x += 36) { c.beginPath(); c.moveTo(x, 520); c.lineTo(x + 60, 700); c.stroke(); c.beginPath(); c.moveTo(x + 60, 520); c.lineTo(x, 700); c.stroke(); }
    for (let x = X0; x < X1; x += 300) rect(c, x, 500, 12, 210, '#5d636b', 3, 2); rect(c, X0, 500, X1 - X0, 10, '#5d636b', 0, 0);
    grad(c, 700, Y1, n ? '#4a4d52' : '#b8b3a6', n ? '#35373b' : '#9c968a'); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 6; c.beginPath(); c.moveTo(X0, 900); c.lineTo(X1, 900); c.stroke();
    rect(c, 1580, 730, 260, 26, '#3a3f47', 6, 3); for (const x of [1600, 1800]) rect(c, x, 754, 14, 50, '#2a2e35', 2, 2); rect(c, 1560, 690, 30, 60, '#555', 4, 2); rect(c, 1830, 690, 30, 60, '#555', 4, 2); rect(c, 1585, 712, 250, 10, '#777', 3, 0);
    for (let i = 0; i < 3; i++) { rect(c, 150 + i * 160, 740, 120, 20, '#7a7f87', 4, 2); rect(c, 160 + i * 160, 758, 10, 40, '#5d636b', 2, 0); rect(c, 250 + i * 160, 758, 10, 40, '#5d636b', 2, 0); }
  } },
  cellblock: { draw(c, o, R) {
    const n = o.time === 'night'; wall(c, n ? '#4b5058' : '#9aa0a7'); const op = o.open ? 1 : 0;
    for (const [y0, h] of [[-150, 380], [330, 430]]) {
      for (let x = X0 + 40; x < X1; x += 260) {
        rect(c, x, y0, 220, h, n ? '#20242a' : '#3a3f47', 4, 3); rect(c, x + 20, y0 + 40, 70, 60, n ? '#ffd86a' : '#6f757c', 2, 0);
        rect(c, x + 120, y0 + h - 120, 90, 24, '#7d848c', 2, 2);
        const dx = op * 170; c.save(); rrect(c, x, y0, 220, h, 4); c.clip(); for (let b = 0; b < 8; b++) rect(c, x + 8 + b * 27 + dx, y0, 9, h, '#8d949c', 3, 1); rect(c, x + dx, y0 + h * .45, 220, 12, '#8d949c', 2, 1); c.restore();
        text(c, String(y0 < 0 ? 300 + Math.round((x - X0) / 260) : 200 + Math.round((x - X0) / 260) + 10), x + 110, y0 + 26, 24, '#e8e2cf', null, 0, 'Poppins', 700);
      }
    }
    rect(c, X0, 230, X1 - X0, 40, '#5d636b', 0, 3); for (let x = X0; x < X1; x += 70) rect(c, x, 270, 8, 60, '#5d636b', 2, 0); rect(c, X0, 300, X1 - X0, 10, '#5d636b', 0, 0);
    for (let x = X0 + 300; x < X1; x += 700) { rect(c, x, -170, 160, 24, '#e9ecef', 6, 2); if (n) { const g = c.createRadialGradient(x + 80, -150, 10, x + 80, 300, 700); g.addColorStop(0, 'rgba(220,240,255,.25)'); g.addColorStop(1, 'rgba(220,240,255,0)'); c.fillStyle = g; c.fillRect(x - 620, -170, 1400, 1300); } }
    tiles(c, n ? '#4a4d52' : '#8d8f93', FLOOR, 160); c.fillStyle = 'rgba(230,200,60,.55)'; c.fillRect(X0, FLOOR + 30, X1 - X0, 10);
  } },
  prison_gate: { floor: 800, draw(c, o, R) {
    const n = o.time === 'night'; sky(c, o, 800); clouds(c, o, 80, 4, 2); hills(c, 520, n ? '#2b2a3a' : '#c9a578', 70, 6);
    rect(c, X0, 280, X1 - X0, 520, n ? '#3e434c' : '#8d939a', 0, 3); for (let x = X0; x < X1; x += 180) { c.fillStyle = 'rgba(0,0,0,.1)'; c.fillRect(x, 280, 8, 520); }
    for (let x = X0; x < X1; x += 46) { c.beginPath(); c.arc(x, 262, 20, 0, Math.PI * 2); c.lineWidth = 4; c.strokeStyle = '#7d848c'; c.stroke(); }
    for (const x of [380, 1400]) { rect(c, x, 60, 140, 740, n ? '#4a505a' : '#7d848c', 6, 3); rect(c, x - 30, 20, 200, 70, '#5d636b', 6, 3); rect(c, x + 30, 120, 80, 50, n ? '#ffd86a' : '#2a3038', 4, 0); }
    rect(c, 620, 360, 680, 440, '#2a2e35', 8, 3); for (let b = 0; b < 16; b++) rect(c, 640 + b * 41, 380, 12, 420, '#8d949c', 3, 1); rect(c, 620, 560, 680, 16, '#8d949c', 2, 1);
    rect(c, 560, 250, 800, 90, '#e8e2cf', 8, 3); const t = String(o.text || 'BLACKRIDGE PENITENTIARY').split('\\n'); t.forEach((l, i) => text(c, l, 960, 300 + i * 34 - (t.length - 1) * 17, t.length > 1 && i ? 24 : 46, '#2a2a2a', null, 0, i ? 'Poppins' : 'Anton', i ? 700 : 400));
    grad(c, 790, Y1, n ? '#3a3830' : '#d8c39a', n ? '#2a2822' : '#b9a172'); c.beginPath(); c.moveTo(700, 800); c.lineTo(1220, 800); c.lineTo(1700, Y1); c.lineTo(220, Y1); c.closePath(); c.fillStyle = n ? '#2e3036' : '#6f7378'; c.fill();
    c.strokeStyle = '#f2d24a'; c.lineWidth = 10; c.setLineDash([60, 50]); c.beginPath(); c.moveTo(960, 805); c.lineTo(960, Y1); c.stroke(); c.setLineDash([]);
  } },
  map: { floor: 1080, draw(c, o, R) {
    grad(c, Y0, Y1, '#6fb7e0', '#4f9bc9'); c.fillStyle = 'rgba(255,255,255,.15)'; for (let x = X0; x < X1; x += 120) c.fillRect(x, Y0, 2, Y1 - Y0); for (let y = Y0; y < Y1; y += 120) c.fillRect(X0, y, X1 - X0, 2);
    const land = '#9fd38a'; const blob = (pts) => { smoothPath(c, pts); c.fillStyle = land; c.fill(); c.lineWidth = 4; c.strokeStyle = '#5f9a50'; c.stroke(); };
    blob([[200, 180], [520, 120], [700, 260], [620, 420], [520, 520], [420, 470], [300, 380], [220, 300]]); blob([[480, 560], [620, 600], [640, 780], [560, 980], [480, 900], [440, 700]]);
    blob([[880, 160], [1080, 140], [1120, 260], [1000, 330], [900, 300]]); blob([[900, 380], [1100, 360], [1160, 520], [1100, 760], [980, 820], [920, 600]]);
    blob([[1140, 140], [1600, 120], [1780, 260], [1700, 420], [1500, 470], [1300, 420], [1180, 300]]); blob([[1560, 680], [1760, 660], [1800, 800], [1640, 840], [1560, 780]]);
  } },
};
WIS.ENV = ENV; WIS.EnvBox = { X0, X1, Y0, Y1, FLOOR };
function seg(c, x1, y1, x2, y2, col = O, w = 4) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'round'; c.stroke(); }
})();
