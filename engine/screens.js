// What If Studio — screens inside the picture: a phone, tablet, laptop, TV, info card or half of a split screen.
// The screen can show a live mini-scene (a video call with mom in her kitchen, the news on TV, someone in another city),
// a chat that fills up message by message, a search page that types itself, or a big line of text.
//   { type: 'inset', device: 'phone', pos: 'right', scene: { location, actors: [...] } | items: [..] | search: '..' | text: '..' }
'use strict';
(function () {
const W = 1920, H = 1080, YEL = '#ffd23f';
const num = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
let BUF = null;
function buf() { if (!BUF) { const c = makeCanvas(W, H); BUF = { canvas: c, ctx: c.getContext('2d') }; } return BUF; }
// inner screen size, corner radius, bezel
const DEV = {
  phone: { w: 390, h: 780, r: 46, bez: 16 }, tablet: { w: 760, h: 540, r: 34, bez: 24 }, laptop: { w: 860, h: 520, r: 12, bez: 22 },
  tv: { w: 920, h: 518, r: 8, bez: 26 }, card: { w: 900, h: 540, r: 24, bez: 0 }, half: { w: 920, h: 980, r: 26, bez: 0 },
};
const POSX = { left: 480, center: 960, right: 1440 };
function box(o) {
  const d = DEV[o.device] || DEV.phone, k = num(o.size, 1), w = d.w * k, h = d.h * k;
  let cx = o.x != null ? o.x * W : POSX[o.pos || 'right'] || 1440, cy = o.y != null ? o.y * H : o.device === 'phone' ? 500 : 450;
  if (o.device === 'half') { cx = o.pos === 'left' ? 490 : 1430; cy = 540; }
  return { cx, cy, w, h, d, x0: cx - w / 2, y0: cy - h / 2 };
}
function wrap(ctx, str, maxW) { const out = []; let line = ''; String(str).split(/\s+/).forEach(w => { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }); if (line) out.push(line); return out; }
const cap = s => String(s || '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

// ---------- what is on the screen ----------
function drawLive(ctx, o, b, sc, p) {
  if (!o._p) { const sub = Object.assign({ id: (sc.id || 's') + '_inset', dur: sc.dur, segments: sc.segments || [] }, o.scene); sub.dur = sc.dur; o._p = WIS.Director.prepare(sub, p.story); }
  const B = buf(), t = p._t || 0; WIS.Director.drawWorld(B.ctx, o._p, t);
  const people = o._p.tracks.filter(tr => !tr.extra), solo = people.length === 1;
  // one person: a tighter, face-first crop (head about a third down), like a real video call or news shot
  const zf = num(o.zoom, solo ? ({ phone: .8, tv: .7, laptop: .72, tablet: .75, card: .8, half: .9 }[o.device] || .8) : 1);
  const ar = b.w / b.h; let sh = H * zf, sw = sh * ar; if (sw > W) { sw = W; sh = sw / ar; }
  let fx = W / 2, hy = H * .4;
  if (solo) { const s = o._p.screenOf(people[0].key); if (s) { fx = s.x; hy = s.head[1]; } }
  const sx = clamp(fx - sw / 2, 0, W - sw), sy = solo ? clamp(hy - sh * (o.device === 'phone' ? .4 : .36), 0, H - sh) : (H - sh) * .5;
  ctx.drawImage(B.canvas, sx, sy, sw, sh, b.x0, b.y0, b.w, b.h);
  if (o.device === 'phone' && o.call !== false) callUI(ctx, o, b, t - num(o._at, 0));
  if (o.device === 'tv' && o.live !== false) { rrect(ctx, b.x0 + 24, b.y0 + 22, 92, 40, 8); ctx.fillStyle = '#e0312b'; ctx.fill(); text(ctx, 'LIVE', b.x0 + 70, b.y0 + 43, 26, '#fff', null, 0, 'Poppins', 700); if (o.text) { ctx.fillStyle = 'rgba(10,10,20,.82)'; ctx.fillRect(b.x0, b.y0 + b.h - 74, b.w, 74); ctx.fillStyle = '#e0312b'; ctx.fillRect(b.x0, b.y0 + b.h - 74, 12, 74); text(ctx, String(o.text).toUpperCase(), b.x0 + 34, b.y0 + b.h - 36, fitText(ctx, String(o.text).toUpperCase(), b.w - 70, 36, 'Poppins', 700), '#fff', null, 0, 'Poppins', 700, 'left'); } }
}
function callUI(ctx, o, b, lt) {
  const g = ctx.createLinearGradient(0, b.y0, 0, b.y0 + 170); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(b.x0, b.y0, b.w, 170);
  const who = o.text || cap(((o.scene || {}).actors || [{}])[0].id || 'Video call');
  text(ctx, who, b.cx, b.y0 + 78, fitText(ctx, who, b.w - 60, 38, 'Poppins', 700), '#fff', null, 0, 'Poppins', 700);
  const s = Math.max(0, Math.floor(lt + num(o.start, 0))); text(ctx, `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`, b.cx, b.y0 + 118, 26, 'rgba(255,255,255,.85)', null, 0, 'Poppins', 700);
  const y = b.y0 + b.h - 80; for (const [dx, col] of [[-110, 'rgba(255,255,255,.25)'], [0, '#e0312b'], [110, 'rgba(255,255,255,.25)']]) { circle(ctx, b.cx + dx, y, 36); ctx.fillStyle = col; ctx.fill(); }
  ctx.save(); ctx.translate(b.cx, y); ctx.rotate(Math.PI * .75); rrect(ctx, -20, -7, 40, 14, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
  // self view in the corner
  rrect(ctx, b.x0 + b.w - 118, b.y0 + b.h - 290, 96, 136, 14); ctx.fillStyle = '#3a4a63'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.roundRect(b.x0 + b.w - 118, b.y0 + b.h - 290, 96, 136, 14); ctx.clip(); circle(ctx, b.x0 + b.w - 70, b.y0 + b.h - 232, 26); ctx.fillStyle = '#151517'; ctx.fill(); rrect(ctx, b.x0 + b.w - 102, b.y0 + b.h - 200, 64, 60, 20); ctx.fillStyle = o.selfCol || '#3b82f6'; ctx.fill(); ctx.restore();
}
function drawChat(ctx, o, b, lt, sc) {
  ctx.fillStyle = '#efe9e1'; ctx.fillRect(b.x0, b.y0, b.w, b.h);
  ctx.fillStyle = '#f8f8fa'; ctx.fillRect(b.x0, b.y0, b.w, 120); ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(b.x0, b.y0 + 120, b.w, 3);
  circle(ctx, b.x0 + 62, b.y0 + 72, 28); ctx.fillStyle = '#151517'; ctx.fill(); text(ctx, o.text || 'Messages', b.x0 + 104, b.y0 + 72, 30, '#151517', null, 0, 'Poppins', 700, 'left');
  const items = o.items || []; const gap = o.gap || Math.max(.6, (sc.dur - num(o._at, 0) - .6) / Math.max(1, items.length));
  ctx.font = '700 27px Poppins'; let y = b.y0 + 150; const shown = [];
  items.forEach((it, i) => { const t0 = i * gap; if (lt < t0) return; const me = /^me:/i.test(it); const str = it.replace(/^(me|them):\s*/i, ''); const lines = wrap(ctx, str, b.w * .62); shown.push({ me, lines, k: EASE.back(clamp((lt - t0) / .25)) }); });
  const total = shown.reduce((a, m) => a + m.lines.length * 36 + 40, 0); y -= Math.max(0, total - (b.h - 180));   // scroll up when full
  shown.forEach(m => { const bw = Math.max(...m.lines.map(l => ctx.measureText(l).width)) + 40, bh = m.lines.length * 36 + 22; const x = m.me ? b.x0 + b.w - 22 - bw : b.x0 + 22;
    ctx.save(); ctx.translate(x + (m.me ? bw : 0), y + bh / 2); ctx.scale(m.k, m.k); ctx.translate(-(x + (m.me ? bw : 0)), -(y + bh / 2));
    rrect(ctx, x, y, bw, bh, 20); ctx.fillStyle = m.me ? '#3b82f6' : '#ffffff'; ctx.fill(); m.lines.forEach((l, j) => text(ctx, l, x + 20, y + 29 + j * 36, 27, m.me ? '#fff' : '#151517', null, 0, 'Poppins', 700, 'left')); ctx.restore(); y += bh + 18; });
}
function drawBrowser(ctx, o, b, lt) {
  ctx.fillStyle = '#ffffff'; ctx.fillRect(b.x0, b.y0, b.w, b.h); ctx.fillStyle = '#e9ecf1'; ctx.fillRect(b.x0, b.y0, b.w, 58);
  for (let i = 0; i < 3; i++) { circle(ctx, b.x0 + 30 + i * 26, b.y0 + 29, 8); ctx.fillStyle = ['#ff5f57', '#febc2e', '#28c840'][i]; ctx.fill(); }
  rrect(ctx, b.x0 + 120, b.y0 + 12, b.w - 150, 34, 17); ctx.fillStyle = '#fff'; ctx.fill(); text(ctx, o.url || 'www.search.com', b.x0 + 142, b.y0 + 30, 20, '#7b8494', null, 0, 'Poppins', 700, 'left');
  const q = String(o.search || ''), n = Math.min(q.length, Math.floor(Math.max(0, lt - .3) * 16)), typed = q.slice(0, n), done = n >= q.length;
  const top = b.y0 + (done && !o.error ? 110 : b.h * .42);
  if (!done || o.error) text(ctx, o.brand || 'Search', b.cx, top - 70, 62, '#3b82f6', null, 0, 'Poppins', 700);
  rrect(ctx, b.x0 + 60, top - 28, b.w - 120, 56, 28); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#d5dae3'; ctx.stroke();
  text(ctx, typed + (Math.floor(lt * 2) % 2 && !done ? '|' : ''), b.x0 + 92, top, 26, '#151517', null, 0, 'Poppins', 700, 'left');
  if (!done) return; const lt2 = lt - .3 - q.length / 16;
  if (o.error) { const k = EASE.back(clamp(lt2 / .3)); ctx.save(); ctx.translate(b.cx, top + 120); ctx.scale(k, k); text(ctx, String(o.error), 0, 0, fitText(ctx, String(o.error), b.w - 80, 40, 'Poppins', 700), '#e0312b', null, 0, 'Poppins', 700); ctx.restore(); return; }
  for (let i = 0; i < 4; i++) { const k = clamp((lt2 - i * .15) / .3); if (k <= 0) continue; ctx.globalAlpha = k; const y = top + 60 + i * 92; rrect(ctx, b.x0 + 60, y, (b.w - 120) * .45, 18, 9); ctx.fillStyle = '#3b6fe0'; ctx.fill(); rrect(ctx, b.x0 + 60, y + 32, (b.w - 120) * (.9 - (i % 2) * .2), 12, 6); ctx.fillStyle = '#c9ced8'; ctx.fill(); rrect(ctx, b.x0 + 60, y + 54, (b.w - 120) * .6, 12, 6); ctx.fill(); ctx.globalAlpha = 1; }
}
function drawText(ctx, o, b, lt) {
  if (WIS.THEME && WIS.THEME.title === 'prison' && o.device === 'card') {   // a manila case file: paper, red stamp heading, typed lines
    ctx.fillStyle = '#d8c79c'; ctx.fillRect(b.x0, b.y0, b.w, b.h); ctx.fillStyle = 'rgba(120,90,40,.12)'; for (let i = 0; i < 40; i++) ctx.fillRect(b.x0 + ((i * 7919) % 997) / 997 * b.w, b.y0 + ((i * 104729) % 991) / 991 * b.h, 30, 3);
    ctx.fillStyle = '#c2ad78'; ctx.fillRect(b.x0, b.y0, b.w, 16); ctx.fillStyle = '#16161a'; for (let x = b.x0; x < b.x0 + b.w; x += 60) ctx.fillRect(x, b.y0 + b.h - 14, 30, 14);
    const lines = String(o.text || '').split('/').map(s => s.trim()); const k = EASE.back(clamp(lt / .35)); ctx.save(); ctx.translate(b.cx, b.cy); ctx.scale(k, k);
    const sz = Math.min(...lines.map((l, i) => fitText(ctx, l, b.w - 100, i ? 66 : 84, 'Anton', 400)));
    lines.forEach((l, i) => { const y = (i - (lines.length - 1) / 2) * sz * 1.25; if (i === 0 && lines.length > 1) { ctx.save(); ctx.rotate(-.03); ctx.font = `400 ${sz}px Anton`; const tw = ctx.measureText(l).width + 40; ctx.lineWidth = 5; ctx.strokeStyle = '#b3261e'; ctx.strokeRect(-tw / 2, y - sz * .62, tw, sz * 1.24); text(ctx, l, 0, y, sz, '#b3261e', null, 0, 'Anton', 400); ctx.restore(); } else text(ctx, l, 0, y, sz * (lines.length > 1 ? .9 : 1), '#24211c', null, 0, 'Anton', 400); });
    ctx.restore(); return;
  }
  const g = ctx.createLinearGradient(0, b.y0, 0, b.y0 + b.h); g.addColorStop(0, o.col || '#1d2440'); g.addColorStop(1, shade(o.col || '#1d2440', -.4)); ctx.fillStyle = g; ctx.fillRect(b.x0, b.y0, b.w, b.h);
  const lines = String(o.text || '').split('/').map(s => s.trim()); const sz = Math.min(...lines.map(l => fitText(ctx, l, b.w - 80, o.device === 'phone' ? 54 : 80, 'Poppins', 700)));
  const k = EASE.back(clamp(lt / .35)); ctx.save(); ctx.translate(b.cx, b.cy); ctx.scale(k, k);
  if (o.icon && WIS.ICON[o.icon]) { ctx.save(); ctx.translate(0, -sz * (lines.length * .6 + 1.1)); ctx.scale(.9, .9); WIS.ICON[o.icon](ctx, lt); ctx.restore(); }
  lines.forEach((l, i) => WIS.shadowText(ctx, l, 0, (i - (lines.length - 1) / 2) * sz * 1.2, sz, i ? '#fff' : (o.textCol || YEL)));
  ctx.restore();
}
// ---------- the device around it ----------
function frame(ctx, o, b) {
  const d = b.d, bz = d.bez * num(o.size, 1);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 46; ctx.shadowOffsetY = 20;
  if (o.device === 'laptop') { pathPts(ctx, [[b.x0 - bz - 70, b.y0 + b.h + bz], [b.x0 + b.w + bz + 70, b.y0 + b.h + bz], [b.x0 + b.w + bz + 30, b.y0 + b.h + bz + 34], [b.x0 - bz - 30, b.y0 + b.h + bz + 34]]); ctx.fillStyle = '#c9ced6'; ctx.fill(); }
  if (o.device === 'tv') { ctx.fillStyle = '#26262c'; ctx.fillRect(b.cx - 26, b.y0 + b.h + bz, 52, 60); rrect(ctx, b.cx - 160, b.y0 + b.h + bz + 52, 320, 18, 9); ctx.fill(); }
  if (bz > 0) { rrect(ctx, b.x0 - bz, b.y0 - bz, b.w + bz * 2, b.h + bz * 2, d.r + bz * .6); ctx.fillStyle = o.device === 'laptop' ? '#2a2c33' : '#16161c'; ctx.fill(); }
  else { rrect(ctx, b.x0, b.y0, b.w, b.h, d.r); ctx.fillStyle = '#10121a'; ctx.fill(); }
  ctx.restore();
  if (bz > 0) { rrect(ctx, b.x0 - bz, b.y0 - bz, b.w + bz * 2, b.h + bz * 2, d.r + bz * .6); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.stroke(); }
}
function glass(ctx, o, b) {
  const d = b.d; rrect(ctx, b.x0, b.y0, b.w, b.h, d.r);
  if (o.device === 'card' && WIS.THEME && WIS.THEME.title === 'neon') { ctx.save(); ctx.shadowColor = WIS.THEME.glow; ctx.shadowBlur = 30; ctx.lineWidth = 6; ctx.strokeStyle = o.border || WIS.THEME.glow; ctx.stroke(); ctx.stroke(); ctx.restore(); }
  else if (o.device === 'card' || o.device === 'half') { ctx.lineWidth = 5; ctx.strokeStyle = o.device === 'card' ? (o.border || (WIS.THEME && WIS.THEME.title === 'prison' ? '#16161a' : WIS.THEME && WIS.THEME.title === 'ship' ? '#ff8a1f' : YEL)) : 'rgba(255,255,255,.9)'; ctx.stroke(); }
  if (o.device === 'phone') { rrect(ctx, b.cx - 60, b.y0 + 14, 120, 30, 15); ctx.fillStyle = '#0b0b0f'; ctx.fill(); }
  const g = ctx.createLinearGradient(b.x0, b.y0, b.x0 + b.w, b.y0 + b.h); g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(.35, 'rgba(255,255,255,0)'); ctx.save(); rrect(ctx, b.x0, b.y0, b.w, b.h, d.r); ctx.clip(); ctx.fillStyle = g; ctx.fillRect(b.x0, b.y0, b.w, b.h); ctx.restore();
}
function inset(ctx, o, lt, sc, p) {
  o.device = o.device || 'phone'; o._at = p ? (p._t || 0) - lt : 0;
  const k = EASE.out(clamp(lt / .45)); if (k <= 0) return; const b = box(o);
  ctx.save(); ctx.globalAlpha *= k; ctx.translate(0, (1 - k) * 140 + Math.sin(lt * 1.1) * (o.device === 'half' ? 0 : 4));
  const tilt = num(o.tilt, o.device === 'phone' ? (o.pos === 'left' ? .03 : -.03) : 0); ctx.translate(b.cx, b.cy); ctx.rotate(tilt * k); ctx.translate(-b.cx, -b.cy);
  frame(ctx, o, b);
  ctx.save(); rrect(ctx, b.x0, b.y0, b.w, b.h, b.d.r); ctx.clip();
  const card = o.device === 'card' && o.text && (o.scene || o.items);
  const inner = card ? Object.assign({}, b, { y0: b.y0 + 70, h: b.h - 70, cy: b.cy + 35 }) : b;
  if (o.scene && p) drawLive(ctx, o, inner, sc, p); else if (o.items) drawChat(ctx, o, inner, lt, sc); else if (o.search != null) drawBrowser(ctx, o, inner, lt); else drawText(ctx, o, inner, lt);
  const pz = WIS.THEME && WIS.THEME.title === 'prison';
  const nz = WIS.THEME && WIS.THEME.title === 'neon';
  if (card && nz) { ctx.fillStyle = '#1c0c30'; ctx.fillRect(b.x0, b.y0, b.w, 70); const ht = String(o.text).toUpperCase(); text(ctx, ht, b.cx, b.y0 + 38, fitText(ctx, ht, b.w - 60, 34, 'Poppins', 700), WIS.THEME.glow, null, 0, 'Poppins', 700); }
  else if (card && WIS.THEME && WIS.THEME.title === 'ship') { ctx.fillStyle = '#0f2440'; ctx.fillRect(b.x0, b.y0, b.w, 70); ctx.fillStyle = '#ff8a1f'; ctx.fillRect(b.x0, b.y0 + 64, b.w, 6); const ht = String(o.text).toUpperCase(); text(ctx, ht, b.cx, b.y0 + 38, fitText(ctx, ht, b.w - 60, 40, 'Anton', 400), '#ffffff', null, 0, 'Anton', 400); }
  else if (card) { ctx.fillStyle = pz ? '#2b2f35' : '#12142a'; ctx.fillRect(b.x0, b.y0, b.w, 70); const ht = String(o.text).toUpperCase(); text(ctx, ht, b.cx, b.y0 + 38, fitText(ctx, ht, b.w - 60, pz ? 40 : 34, pz ? 'Anton' : 'Poppins', pz ? 400 : 700), pz ? WIS.THEME.accent : YEL, null, 0, pz ? 'Anton' : 'Poppins', pz ? 400 : 700); }
  if (o.device === 'half' && o.text) { ctx.font = '700 34px Poppins'; const tw = ctx.measureText(String(o.text).toUpperCase()).width + 44; rrect(ctx, b.x0 + 24, b.y0 + 24, tw, 54, 27); ctx.fillStyle = 'rgba(10,12,24,.75)'; ctx.fill(); text(ctx, String(o.text).toUpperCase(), b.x0 + 46, b.y0 + 52, 34, '#fff', null, 0, 'Poppins', 700, 'left'); }
  ctx.restore(); glass(ctx, o, b); ctx.restore();
}
WIS.OV.inset = inset; WIS.OVNames = Object.keys(WIS.OV); WIS.DEVICES = Object.keys(DEV);
})();
