// What If Studio — on-screen graphics drawn over the picture (screen pixels, not moved by the camera):
// counter ("BOOKS READ 33,582"), big number / word, title card, chapter card, label, date, timer, bar, checklist,
// compare, chart, icons. Every overlay: { type, at, until?, ... } with times in scene seconds.
'use strict';
(function () {
const W = 1920, H = 1080;
const YEL = '#ffd23f', GRN = '#5ee35a', RED = '#ff5a4f';
const POS = { top: [960, 150], top_left: [380, 150], top_right: [1540, 150], center: [960, 470], left: [430, 470], right: [1490, 470], bottom: [960, 800] };
function fmt(v, o) {
  const dec = o.decimals != null ? o.decimals : (Math.abs(o.to - (o.from || 0)) < 10 && (o.to % 1) ? 1 : 0);
  let s = Number(v).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  if (o.short) { const a = Math.abs(v); s = a >= 1e12 ? (v / 1e12).toFixed(1) + 'T' : a >= 1e9 ? (v / 1e9).toFixed(1) + 'B' : a >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : a >= 1e3 ? Math.round(v).toLocaleString('en-US') : s; s = s.replace('.0', ''); }
  return (o.prefix || '') + s + (o.suffix || '');
}
// top, unless a face is up there: then the free top corner
function autoPos(o, p) {
  if (o._pos) return o._pos; o._pos = 'top';
  if (p && p.tracks) { const t0 = p._t || 0; for (const tr of p.tracks) { const s = p.screenOf(tr.key); if (s && s.headTop < 300 && Math.abs(s.x - 960) < 420) { o._pos = s.x < 960 ? 'top_right' : 'top_left'; break; } } }
  return o._pos;
}
// ---------- themes: `theme: prison` in the script header restyles the cards, tags, stamps and numbers to fit the story ----------
const TH = () => WIS.THEME || null;
const ACC = () => (TH() && TH().accent) || YEL;
const HFONT = () => (TH() && TH().font) || 'Poppins';
function hazard(ctx, x, y, w, h, a = '#f2c230', b = '#16161a', step = 34) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = a; ctx.fillRect(x, y, w, h); ctx.fillStyle = b;
  for (let i = -h; i < w + h; i += step * 2) { ctx.beginPath(); ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + step, y + h); ctx.lineTo(x + i + step + h, y); ctx.lineTo(x + i + h, y); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
function rivets(ctx, x, y, w, h, gap = 120) { const dot = (cx, cy) => { circle(ctx, cx, cy, 7); ctx.fillStyle = '#9aa1a9'; ctx.fill(); circle(ctx, cx - 2, cy - 2, 2.5); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fill(); };
  for (let xx = x + 22; xx <= x + w - 20; xx += gap) { dot(xx, y + 18); dot(xx, y + h - 18); } for (let yy = y + 18 + gap; yy < y + h - 40; yy += gap) { dot(x + 22, yy); dot(x + w - 22, yy); } }
function steelPlate(ctx, x, y, w, h, col = '#3a3f47') { const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, shade(col, .12)); g.addColorStop(1, shade(col, -.18)); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,255,255,.04)'; for (let i = 0; i < 60; i++) { const r = ((i * 7919) % 997) / 997, q = ((i * 104729) % 991) / 991; ctx.fillRect(x + r * w, y + q * h, 3 + r * 5, 2); }
  ctx.lineWidth = 6; ctx.strokeStyle = '#7d848c'; ctx.strokeRect(x + 3, y + 3, w - 6, h - 6); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.strokeRect(x + 9, y + 9, w - 18, h - 18); }
function stamp(ctx, str, x, y, size, col, rot, k) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); const s = 1 + (1 - k) * .8; ctx.scale(s, s); ctx.globalAlpha *= k; ctx.font = `400 ${size}px Anton`; const w = ctx.measureText(str).width + 50;
  ctx.lineWidth = 6; ctx.strokeStyle = col; ctx.strokeRect(-w / 2, -size * .72, w, size * 1.42); ctx.lineWidth = 2; ctx.strokeRect(-w / 2 + 8, -size * .72 + 8, w - 16, size * 1.42 - 16);
  text(ctx, str, 0, 2, size, col, null, 0, 'Anton', 400); ctx.restore(); }
function padlock(ctx, lt) { ctx.save(); const open = clamp((lt - .9) / .3); ctx.translate(0, 0); ctx.lineWidth = 16; ctx.strokeStyle = '#b9c0c8'; ctx.beginPath(); ctx.arc(0, -40 - open * 22, 40, Math.PI, 0); ctx.lineTo(40, -10 - open * 22); ctx.moveTo(-40, -40 - open * 22); ctx.lineTo(-40, -10); ctx.stroke();
  rrect(ctx, -62, -14, 124, 92, 12); ctx.fillStyle = '#f08a24'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#16161a'; ctx.stroke(); circle(ctx, 0, 22, 12); ctx.fillStyle = '#16161a'; ctx.fill(); ctx.fillRect(-5, 22, 10, 30); ctx.restore(); }
// the prison title / chapter card: bars drop over the scene, a searchlight sweeps, a riveted steel slab with hazard tape,
// a stencil headline and a red rubber stamp. Headline = text (the chapter's name), stamp = kicker (CHAPTER 2, 14 MONTHS EARLIER)
function shipTitle(ctx, o, lt) {   // a chapter card for sea stories: a navy plate bobbing on waves, a life ring, white stencil headline
  const sway = Math.sin(lt * 1.5) * .018, bob = Math.sin(lt * 1.9) * 8;
  ctx.save(); const sea = ctx.createLinearGradient(0, H * .62, 0, H); sea.addColorStop(0, 'rgba(20,70,130,.0)'); sea.addColorStop(1, 'rgba(8,30,64,.85)'); ctx.fillStyle = sea; ctx.fillRect(0, H * .62, W, H * .38);
  ctx.strokeStyle = 'rgba(200,230,255,.35)'; ctx.lineWidth = 4; for (let r = 0; r < 5; r++) { ctx.beginPath(); for (let x = 0; x <= W; x += 24) { const y = H * .74 + r * 60 + Math.sin(x * .01 + lt * 2 + r) * 10; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); } ctx.restore();
  const e = EASE.back(clamp(lt / .5)); if (e <= 0) return; ctx.save(); ctx.translate(960, 520 + bob); ctx.rotate(sway); ctx.scale(.85 + .15 * e, .85 + .15 * e); ctx.globalAlpha *= clamp(lt / .3);
  const cw = 1240, ch = 520, x0 = -cw / 2, y0 = -ch / 2 + 40; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20; rrect(ctx, x0, y0, cw, ch, 26); ctx.fillStyle = '#0f2440'; ctx.fill(); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.lineWidth = 8; ctx.strokeStyle = '#f4f1ea'; ctx.stroke(); rrect(ctx, x0 + 18, y0 + 18, cw - 36, ch - 36, 18); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,138,31,.8)'; ctx.stroke();
  ctx.save(); ctx.translate(0, y0); ctx.rotate(lt * .6); for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(0, 0, 96, i * Math.PI / 4, (i + 1) * Math.PI / 4); ctx.arc(0, 0, 54, (i + 1) * Math.PI / 4, i * Math.PI / 4, true); ctx.closePath(); ctx.fillStyle = i % 2 ? '#f4f1ea' : '#e0453a'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#1b1b1f'; ctx.stroke(); } ctx.restore();
  const head = String(o.text || o.kicker || '').toUpperCase(), sub = o.text ? String(o.kicker || '').toUpperCase() : '';
  const words = head.split(' '); let lines = [head]; if (head.length > 22) { const mid = Math.ceil(words.length / 2); lines = [words.slice(0, mid).join(' '), words.slice(mid).join(' ')]; }
  const sz = Math.min(...lines.map(l => fitText(ctx, l, cw - 160, lines.length > 1 ? 100 : 136, 'Anton', 400)));
  lines.forEach((l, i) => text(ctx, l, 0, y0 + ch / 2 + 20 + (i - (lines.length - 1) / 2) * sz * 1.08, sz, '#ffffff', '#06111f', 10, 'Anton', 400));
  if (sub) { ctx.font = '400 40px Anton'; const tw = ctx.measureText(sub).width + 60; rrect(ctx, -tw / 2, y0 + ch - 92, tw, 60, 30); ctx.fillStyle = '#ff8a1f'; ctx.fill(); text(ctx, sub, 0, y0 + ch - 61, 40, '#1b1b1f', null, 0, 'Anton', 400); }
  ctx.restore();
}
function prisonTitle(ctx, o, lt, k) {
  const sweep = ((lt * .35) % 1.4) - .2; const sx = sweep * W; const g = ctx.createRadialGradient(sx, -200, 40, sx, 500, 900); g.addColorStop(0, 'rgba(235,245,255,.28)'); g.addColorStop(1, 'rgba(235,245,255,0)');
  ctx.save(); ctx.beginPath(); ctx.moveTo(sx - 40, -200); ctx.lineTo(sx + 40, -200); ctx.lineTo(sx + 420, H); ctx.lineTo(sx - 420, H); ctx.closePath(); ctx.fillStyle = g; ctx.fill(); ctx.restore();
  const drop = EASE.bounce ? EASE.bounce(clamp(lt / .7)) : EASE.out(clamp(lt / .7));
  ctx.save(); ctx.translate(0, (drop - 1) * H); for (let x = 40; x < W; x += 128) { const bg = ctx.createLinearGradient(x, 0, x + 26, 0); bg.addColorStop(0, '#1b1e23'); bg.addColorStop(.45, '#6f767f'); bg.addColorStop(1, '#16181c'); ctx.fillStyle = bg; ctx.fillRect(x, 0, 26, H); }
  for (const y of [120, H - 150]) { ctx.fillStyle = '#2a2e35'; ctx.fillRect(0, y, W, 26); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(0, y, W, 4); } ctx.restore();
  const e = EASE.back(clamp((lt - .15) / .5)); if (e <= 0) return; ctx.save(); ctx.translate(960, 520); ctx.scale(.85 + .15 * e, .85 + .15 * e); ctx.globalAlpha *= clamp((lt - .15) / .3);
  const cw = 1220, ch = 600, x0 = -cw / 2, y0 = -ch / 2; ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 24; ctx.fillStyle = '#2b2f35'; ctx.fillRect(x0, y0, cw, ch); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  steelPlate(ctx, x0, y0, cw, ch, '#353a42'); hazard(ctx, x0 + 12, y0 + 12, cw - 24, 34); hazard(ctx, x0 + 12, y0 + ch - 46, cw - 24, 34); rivets(ctx, x0, y0 + 30, cw, ch - 60, 150);
  ctx.save(); ctx.translate(0, -150); ctx.scale(.8, .8); padlock(ctx, lt); ctx.restore();
  const head = String(o.text || o.kicker || '').toUpperCase(), sub = o.text ? String(o.kicker || '').toUpperCase() : '';
  const words = head.split(' '); let lines = [head]; if (head.length > 22) { const mid = Math.ceil(words.length / 2); lines = [words.slice(0, mid).join(' '), words.slice(mid).join(' ')]; }
  const sz = Math.min(...lines.map(l => fitText(ctx, l, cw - 180, lines.length > 1 ? 96 : 130, 'Anton', 400)));
  lines.forEach((l, i) => { const y = 20 + (i - (lines.length - 1) / 2) * sz * 1.08; text(ctx, l, 4, y + 5, sz, 'rgba(0,0,0,.6)', null, 0, 'Anton', 400); text(ctx, l, 0, y, sz, '#eef0f2', null, 0, 'Anton', 400); });
  if (sub) stamp(ctx, sub, 0, 20 + (lines.length > 1 ? sz * 1.08 : sz * .55) + 70, 50, '#e0453a', -.05, clamp((lt - .55) / .2));
  ctx.restore();
}
// ---------- the neon theme: dark glass, glowing pink tubes, yellow numbers (social / comedy stories) ----------
const NEON = () => TH() && TH().title === 'neon';
const GLOW = () => (TH() && TH().glow) || '#ff2bd6';
const GLOW2 = () => (TH() && TH().glow2) || '#2ee6ff';
function tube(ctx, col, lw = 6, blur = 26) { ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = blur; ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.stroke(); ctx.stroke(); ctx.shadowBlur = 0; ctx.lineWidth = lw * .4; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke(); ctx.restore(); }
function glowPass(ctx, str, x, y, size, font, weight, align = 'center') { ctx.save(); ctx.shadowColor = GLOW(); ctx.shadowBlur = size * .45; text(ctx, str, x, y, size, GLOW(), null, 0, font, weight, align); ctx.restore(); }
function glass(ctx, x, y, w, h, r = 26) { rrect(ctx, x, y, w, h, r); ctx.fillStyle = 'rgba(18,8,34,.86)'; ctx.fill(); }
// the neon title / chapter card: the tube flickers on, a glass panel, a glowing headline and a yellow tag
function neonTitle(ctx, o, lt) {
  ctx.fillStyle = 'rgba(12,4,26,.5)'; ctx.fillRect(0, 0, W, H);
  const on = lt < .12 ? 0 : lt < .2 ? 1 : lt < .26 ? .2 : lt < .34 ? 1 : lt < .38 ? .4 : 1;
  for (let i = 0; i < 30; i++) { const r = ((i * 7919) % 997) / 997, q = ((i * 104729) % 991) / 991; const yy = ((q * H - lt * 40 * (1 + r)) % H + H) % H; circle(ctx, r * W, yy, 2 + r * 3); ctx.fillStyle = i % 3 ? `rgba(255,80,220,${.25 + q * .4})` : `rgba(80,230,255,${.25 + q * .4})`; ctx.fill(); }
  const e = EASE.back(clamp(lt / .45)); ctx.save(); ctx.translate(960, 510); ctx.scale(.88 + .12 * e, .88 + .12 * e);
  const cw = 1240, ch = 560; glass(ctx, -cw / 2, -ch / 2, cw, ch, 44); ctx.globalAlpha *= .25 + .75 * on; rrect(ctx, -cw / 2, -ch / 2, cw, ch, 44); tube(ctx, GLOW(), 8, 40);
  rrect(ctx, -cw / 2 + 24, -ch / 2 + 24, cw - 48, ch - 48, 30); tube(ctx, GLOW2(), 3, 16); ctx.globalAlpha = 1;
  const head = String(o.text || o.kicker || ''), sub = o.text ? String(o.kicker || '') : '';
  const words = head.split(' '); let lines = [head]; if (head.length > 22) { const mid = Math.ceil(words.length / 2); lines = [words.slice(0, mid).join(' '), words.slice(mid).join(' ')]; }
  const sz = Math.min(...lines.map(l => fitText(ctx, l, cw - 180, lines.length > 1 ? 92 : 128, 'Poppins', 700)));
  const top = sub ? -40 : 0;
  lines.forEach((l, i) => { const y = top + (i - (lines.length - 1) / 2) * sz * 1.1; glowPass(ctx, l, 0, y, sz, 'Poppins', 700); text(ctx, l, 0, y, sz, '#ffffff', '#2a0d3a', sz * .05, 'Poppins', 700); });
  if (sub) { const k2 = EASE.back(clamp((lt - .4) / .3)); if (k2 > 0) { ctx.save(); ctx.translate(0, top + (lines.length > 1 ? sz * 1.1 : sz * .6) + 70); ctx.scale(k2, k2); ctx.font = '700 46px Poppins'; const tw = ctx.measureText(sub.toUpperCase()).width + 70;
    rrect(ctx, -tw / 2, -38, tw, 76, 38); ctx.fillStyle = ACC(); ctx.shadowColor = 'rgba(255,210,31,.7)'; ctx.shadowBlur = 24; ctx.fill(); ctx.shadowBlur = 0; text(ctx, sub.toUpperCase(), 0, 2, 46, '#1e1030', null, 0, 'Poppins', 700); ctx.restore(); } }
  ctx.restore();
}
function popIn(lt) { return lt < 0 ? 0 : EASE.back(clamp(lt / .28)); }
function shadowText(ctx, str, x, y, size, fill, font = 'Poppins', weight = 700, align = 'center', sw) {
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = size * .18; ctx.shadowOffsetY = size * .06;
  text(ctx, str, x, y, size, fill, '#101014', sw == null ? size * .16 : sw, font, weight, align); ctx.restore();
  text(ctx, str, x, y, size, fill, '#101014', 0, font, weight, align);
}
let TB = null;
const OV = {
  // the signature what-if counter: white label over a big yellow number that counts up
  counter(ctx, o, lt, sc, p) {
    const [x, y] = POS[o.pos || autoPos(o, p)] || POS.top; const k = popIn(lt); if (k <= 0) return;
    const d = o.dur != null ? o.dur : Math.max(.6, Math.min(3, (o.until != null ? o.until : sc.dur) - (o.at || 0) - .3));
    const pe = EASE.out(clamp(lt / d)); const v = (o.from || 0) + ((o.to || 0) - (o.from || 0)) * (o.ease === 'linear' ? clamp(lt / d) : pe);
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    if (o.label) shadowText(ctx, String(o.label).toUpperCase(), 0, -62, 46, '#ffffff');
    if (NEON()) glowPass(ctx, fmt(o.round === false ? v : Math.round(v * Math.pow(10, o.decimals || 0)) / Math.pow(10, o.decimals || 0), o), 0, 22, o.size || 112, 'Poppins', 700);
    shadowText(ctx, fmt(o.round === false ? v : Math.round(v * Math.pow(10, o.decimals || 0)) / Math.pow(10, o.decimals || 0), o), 0, 22, o.size || 112, o.col || ACC(), HFONT(), HFONT() === 'Anton' ? 400 : 700);
    ctx.restore();
  },
  big(ctx, o, lt) { // a big word or number in the middle
    const [x, y] = POS[o.pos || 'center'] || POS.center; const k = popIn(lt); if (k <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.rotate((o.tilt || 0) * k);
    const bf = o.font || HFONT(), bw = bf === 'Anton' ? 400 : 700; const sz = fitText(ctx, o.text, o.maxW || (/left|right/.test(o.pos || '') ? 760 : 1500), o.size || 150, bf, bw);   // a side word never runs off the frame
    if (NEON()) glowPass(ctx, o.text, 0, 0, sz, bf, bw);
    shadowText(ctx, o.text, 0, 0, sz, o.col || ACC(), bf, bw);
    if (o.sub) shadowText(ctx, o.sub, 0, sz * .62, sz * .34, '#ffffff');
    ctx.restore();
  },
  title(ctx, o, lt, sc) { // chapter card: the scene blurred behind a framed dark card, glowing title, yellow tag
    const a = clamp(lt / .35); if (a <= 0) return; const out = o.until != null ? clamp((o.until - (o.at || 0) - lt) / .35) : 1, k = Math.min(a, out);
    if (!TB) { TB = makeCanvas(W / 4, H / 4); }
    const tb = TB.getContext('2d'); tb.filter = 'blur(6px) brightness(.62) saturate(1.2)'; tb.drawImage(ctx.canvas, 0, 0, W / 4, H / 4); tb.filter = 'none';
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = k; ctx.drawImage(TB, 0, 0, W, H);
    if (TH() && TH().title === 'prison') { prisonTitle(ctx, o, lt, k); ctx.restore(); return; }
    if (TH() && TH().title === 'ship') { shipTitle(ctx, o, lt); ctx.restore(); return; }
    if (NEON()) { neonTitle(ctx, o, lt); ctx.restore(); return; }
    for (let i = 0; i < 26; i++) { const r = ((i * 7919) % 997) / 997, q = ((i * 104729) % 991) / 991; circle(ctx, r * W, (q * H - lt * 18 * (1 + r)) % H + (q * H - lt * 18 * (1 + r) < 0 ? H : 0), 1.5 + r * 2.5); ctx.fillStyle = `rgba(255,220,160,${.25 + q * .4})`; ctx.fill(); }
    const e = EASE.back(clamp(lt / .5)), s2 = .9 + .1 * e; ctx.translate(960, 500); ctx.scale(s2, s2);
    const cw = 1080, ch = 640; rrect(ctx, -cw / 2, -ch / 2, cw, ch, 34); ctx.fillStyle = 'rgba(28,22,30,.92)'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#d9a94a'; ctx.stroke();
    rrect(ctx, -cw / 2 + 22, -ch / 2 + 22, cw - 44, ch - 44, 22); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(217,169,74,.45)'; ctx.stroke();
    const gl = ctx.createRadialGradient(0, -180, 0, 0, -180, 120); gl.addColorStop(0, 'rgba(255,200,90,.45)'); gl.addColorStop(1, 'rgba(255,200,90,0)'); ctx.fillStyle = gl; ctx.fillRect(-140, -310, 280, 260);
    ctx.save(); ctx.translate(0, -170); const fl = (h, w, c, ph) => { const sw = Math.sin(lt * 9 + ph) * .08; ctx.beginPath(); ctx.moveTo(w * sw, -h); ctx.bezierCurveTo(w * .9, -h * .45, w, h * .05, 0, h * .32); ctx.bezierCurveTo(-w, h * .05, -w * .9, -h * .45, w * sw, -h); ctx.fillStyle = c; ctx.fill(); };
    ctx.shadowColor = 'rgba(255,150,40,.9)'; ctx.shadowBlur = 30; fl(78, 46, '#ff7a1a', 0); ctx.shadowBlur = 0; fl(58, 32, '#ffb21e', 1.3); fl(36, 18, '#ffe9a0', 2.1); ctx.restore();
    const big = String(o.kicker || '').toUpperCase(), name = String(o.text || '').toUpperCase();
    const sz = fitText(ctx, big || name, cw - 160, 150, 'Poppins', 700);
    ctx.save(); ctx.shadowColor = 'rgba(70,110,255,.9)'; ctx.shadowBlur = 26; text(ctx, big || name, 0, 10, sz, '#ffffff', '#1a1f4a', sz * .06, 'Poppins', 700); ctx.restore();
    if (big && name) { ctx.font = '700 46px Poppins'; const tw = Math.min(cw - 120, ctx.measureText(name).width + 60); rrect(ctx, -tw / 2, 120, tw, 72, 14); ctx.fillStyle = YEL; ctx.fill(); text(ctx, name, 0, 158, fitText(ctx, name, tw - 40, 46, 'Poppins', 700), '#2a2010', null, 0, 'Poppins', 700); }
    ctx.restore();
  },
  chapter(ctx, o, lt) { o = Object.assign({ kicker: o.n != null ? `PART ${o.n}` : o.kicker }, o); OV.title(ctx, o, lt); },
  label(ctx, o, lt, sc, p) { // a tag pointing at an actor or a spot: { text, target | x,y }
    const k = popIn(lt); if (k <= 0) return; let x = o.x != null ? o.x * W : 960, y = o.y != null ? o.y * H : 300;
    if (o.target && p) { const a = p.screenOf(o.target); if (a) { x = clamp(a.x, 200, W - 200); y = clamp(a.headTop - 70, 70, H - 300); } }
    if (TH() && TH().title === 'prison') { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.rotate(-.02); ctx.font = '400 46px Anton'; const w = ctx.measureText(o.text).width + 60;
      ctx.fillStyle = o.col || ACC(); ctx.fillRect(-w / 2, -40, w, 70); ctx.lineWidth = 4; ctx.strokeStyle = '#16161a'; ctx.strokeRect(-w / 2, -40, w, 70); pathPts(ctx, [[-16, 30], [16, 30], [0, 50]]); ctx.fillStyle = o.col || ACC(); ctx.fill();
      text(ctx, o.text, 0, -4, 46, '#16161a', null, 0, 'Anton', 400); ctx.restore(); return; }
    if (NEON()) { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.font = '700 44px Poppins'; const w = ctx.measureText(o.text).width + 60;
      rrect(ctx, -w / 2, -38, w, 68, 34); ctx.fillStyle = o.col || GLOW(); ctx.shadowColor = o.col || GLOW(); ctx.shadowBlur = 30; ctx.fill(); ctx.shadowBlur = 0; pathPts(ctx, [[-16, 28], [16, 28], [0, 48]]); ctx.fill();
      text(ctx, o.text, 0, -3, 44, '#ffffff', null, 0, 'Poppins', 700); ctx.restore(); return; }
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.font = '700 44px Poppins'; const w = ctx.measureText(o.text).width + 50;
    rrect(ctx, -w / 2, -38, w, 66, 16); ctx.fillStyle = o.col || '#ffffff'; ctx.fill(); pathPts(ctx, [[-16, 26], [16, 26], [0, 46]]); ctx.fill();
    text(ctx, o.text, 0, -4, 44, o.textCol || '#151517', null, 0, 'Poppins', 700); ctx.restore();
  },
  date(ctx, o, lt, sc) { // "DAY 3" / "YEAR 2050" stamp, top left
    const k = popIn(lt); if (k <= 0) return;
    if (TH() && TH().title === 'prison') { ctx.save(); ctx.translate(90 + (1 - k) * -260, sc && sc.chapter ? 160 : 110); ctx.font = '400 60px Anton'; const w = ctx.measureText(o.text).width + 90;
      steelPlate(ctx, 0, -52, w, 104, '#2b2f35'); ctx.fillStyle = o.col || ACC(); ctx.fillRect(10, -42, 16, 84); text(ctx, o.text, 48, 4, 60, '#eef0f2', null, 0, 'Anton', 400, 'left'); ctx.restore(); return; }
    if (NEON()) { ctx.save(); ctx.translate(90 + (1 - k) * -260, sc && sc.chapter ? 160 : 110); ctx.font = '700 54px Poppins'; const w = ctx.measureText(o.text).width + 70;
      glass(ctx, 0, -46, w, 92, 22); rrect(ctx, 0, -46, w, 92, 22); tube(ctx, o.col || GLOW(), 4, 22); text(ctx, o.text, w / 2, 2, 54, '#fff', null, 0, 'Poppins', 700); ctx.restore(); return; }
    ctx.save(); ctx.translate(90 + (1 - k) * -200, sc && sc.chapter ? 150 : 100); ctx.font = '700 54px Poppins'; const w = ctx.measureText(o.text).width + 60;
    rrect(ctx, 0, -44, w, 88, 14); ctx.fillStyle = 'rgba(10,10,16,.7)'; ctx.fill(); rrect(ctx, 0, -44, 14, 88, [14, 0, 0, 14]); ctx.fillStyle = o.col || YEL; ctx.fill();
    text(ctx, o.text, 37, 2, 54, '#fff', null, 0, 'Poppins', 700, 'left'); ctx.restore();
  },
  timer(ctx, o, lt, sc) { // a clock counting time: from/to in seconds, minutes or hours ({unit})
    const k = popIn(lt); if (k <= 0) return; const d = o.dur || Math.max(.6, (sc.dur - (o.at || 0)) * .8); const v = lerp(o.from || 0, o.to || 0, EASE.inOut(clamp(lt / d)));
    const unit = o.unit || 'h'; let s; if (unit === 'clock') { const m = Math.floor(v) % 1440; s = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; } else s = `${Math.floor(v).toLocaleString('en-US')} ${({ s: 'SEC', m: 'MIN', h: 'HOURS', d: 'DAYS', y: 'YEARS' })[unit] || unit}`;
    const fin = unit === 'clock' ? s : `${Math.floor(Math.max(o.from || 0, o.to || 0)).toLocaleString('en-US')} ${({ s: 'SEC', m: 'MIN', h: 'HOURS', d: 'DAYS', y: 'YEARS' })[unit] || unit}`;
    ctx.font = '700 72px Poppins'; const tw = ctx.measureText(fin).width; let [x, y] = POS[o.pos || 'top_right'] || POS.top_right; x = clamp(x, 280, W - 60 - (tw - 110)); // the clock sits left of the text and never overlaps it
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    circle(ctx, -170, 0, 44); fillStroke(ctx, '#fff', 7, '#101014'); const a = lt * 4; strokeLine(ctx, [[-170, 0], [-170 + Math.sin(a) * 30, -Math.cos(a) * 30]], 6, '#101014'); strokeLine(ctx, [[-170, 0], [-170 + Math.sin(a / 12) * 20, -Math.cos(a / 12) * 20]], 8, '#101014');
    if (o.label) shadowText(ctx, String(o.label).toUpperCase(), -106, -50, 36, '#fff', 'Poppins', 700, 'left');
    shadowText(ctx, s, -106, 14, 72, o.col || YEL, 'Poppins', 700, 'left'); ctx.restore();
  },
  bar(ctx, o, lt, sc) { // a meter: { label, from, to (0..100) }
    const k = popIn(lt); if (k <= 0) return; const d = o.dur || 1.2; const v = clamp(lerp(o.from != null ? o.from : 0, o.to != null ? o.to : 100, EASE.out(clamp(lt / d))) / 100);
    const [x, y] = POS[o.pos || 'top'] || POS.top; ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    if (o.label) shadowText(ctx, String(o.label).toUpperCase(), 0, -64, 42, '#fff');
    rrect(ctx, -300, -26, 600, 52, 26); fillStroke(ctx, 'rgba(10,10,16,.6)', 6, '#fff');
    const col = o.col || (v > .5 ? GRN : v > .2 ? YEL : RED); rrect(ctx, -292, -18, Math.max(36, 584 * v), 36, 18); ctx.fillStyle = col; ctx.fill();
    shadowText(ctx, `${Math.round(v * 100)}%`, 0, 64, 40, '#fff'); ctx.restore();
  },
  list(ctx, o, lt, sc) { // items appear one by one: { items: [..], gap: s }
    const items = o.items || []; const gap = o.gap || Math.max(.5, (sc.dur - (o.at || 0) - .5) / Math.max(1, items.length)); const x0 = o.x != null ? o.x * W : 1180;
    const pr = TH() && TH().title === 'prison';
    items.forEach((it, i) => { const k = popIn(lt - i * gap); if (k <= 0) return; ctx.save(); ctx.translate(x0, 300 + i * 110); ctx.scale(k, k);
      if (pr) { ctx.fillStyle = o.col || ACC(); ctx.fillRect(-32, -32, 64, 64); ctx.lineWidth = 4; ctx.strokeStyle = '#16161a'; ctx.strokeRect(-32, -32, 64, 64); text(ctx, String(i + 1), 0, 3, 46, '#16161a', null, 0, 'Anton', 400); shadowText(ctx, String(it).replace(/^\d+\.\s*/, ''), 60, 0, 54, '#fff', 'Anton', 400, 'left'); ctx.restore(); return; }
      if (NEON()) { circle(ctx, 0, 0, 32); ctx.fillStyle = 'rgba(18,8,34,.9)'; ctx.fill(); circle(ctx, 0, 0, 32); tube(ctx, o.col || GLOW(), 5, 20); text(ctx, String(i + 1), 0, 2, 36, ACC(), null, 0, 'Poppins', 700); shadowText(ctx, String(it).replace(/^\d+\.\s*/, ''), 58, 0, 52, '#fff', 'Poppins', 700, 'left'); ctx.restore(); return; }
      circle(ctx, 0, 0, 30); ctx.fillStyle = o.col || GRN; ctx.fill(); text(ctx, o.icon || '✓', 0, 2, 38, '#fff', null, 0, 'Poppins', 700); shadowText(ctx, it, 56, 0, 52, '#fff', 'Poppins', 700, 'left'); ctx.restore(); });
  },
  compare(ctx, o, lt) { // two columns: { left:{label,value}, right:{label,value} }
    const k = popIn(lt); if (k <= 0) return;
    if (TH() && TH().title === 'prison') { ctx.save(); ctx.globalAlpha = k;
      for (const [side, d, col] of [[-1, o.left || {}, o.colL || '#d9dde2'], [1, o.right || {}, o.colR || RED]]) { const x = 960 + side * 400; steelPlate(ctx, x - 300, 90, 600, 230, '#2b2f35'); text(ctx, String(d.label || '').toUpperCase(), x, 140, 42, ACC(), null, 0, 'Anton', 400); shadowText(ctx, String(d.value || ''), x, 240, 110, col, 'Anton', 400); }
      circle(ctx, 960, 205, 56); ctx.fillStyle = '#16161a'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = ACC(); ctx.stroke(); text(ctx, 'VS', 960, 209, 54, ACC(), null, 0, 'Anton', 400); ctx.restore(); return; }
    if (NEON()) { ctx.save(); ctx.globalAlpha = k;
      for (const [side, d, col, tc] of [[-1, o.left || {}, o.colL || '#ffffff', GLOW2()], [1, o.right || {}, o.colR || ACC(), GLOW()]]) { const x = 960 + side * 400; glass(ctx, x - 290, 90, 580, 230, 30); rrect(ctx, x - 290, 90, 580, 230, 30); tube(ctx, tc, 5, 26);
        text(ctx, String(d.label || '').toUpperCase(), x, 145, 40, tc, null, 0, 'Poppins', 700); shadowText(ctx, String(d.value || ''), x, 240, fitText(ctx, String(d.value || ''), 520, 96, 'Poppins', 700), col); }
      circle(ctx, 960, 205, 54); ctx.fillStyle = 'rgba(18,8,34,.95)'; ctx.fill(); circle(ctx, 960, 205, 54); tube(ctx, ACC(), 5, 20); text(ctx, 'VS', 960, 208, 48, ACC(), null, 0, 'Poppins', 700); ctx.restore(); return; }
    ctx.save(); ctx.globalAlpha = k;
    for (const [side, d, col] of [[-1, o.left || {}, o.colL || '#5aa9ff'], [1, o.right || {}, o.colR || RED]]) { const x = 960 + side * 430; shadowText(ctx, String(d.label || '').toUpperCase(), x, 150, 44, '#fff'); shadowText(ctx, String(d.value || ''), x, 245, 96, col); }
    shadowText(ctx, 'VS', 960, 200, 70, YEL); ctx.restore();
  },
  chart(ctx, o, lt) { // a line that grows: { values: [..], label, col }
    const vs = o.values || [1, 2, 4, 8, 16]; const p = EASE.inOut(clamp(lt / (o.dur || 1.8))); const sh = o.pos === 'center' ? 0 : o.pos === 'left' ? -330 : 330; const x0 = 560 + sh, x1 = 1360 + sh, y0 = 640, y1 = 200; /* right of a person standing at x .3 by default */ const mx = Math.max(...vs), mn = Math.min(0, ...vs);
    ctx.save(); ctx.globalAlpha = clamp(lt / .3); rrect(ctx, x0 - 60, y1 - 90, x1 - x0 + 120, y0 - y1 + 150, 24); ctx.fillStyle = 'rgba(10,10,16,.6)'; ctx.fill();
    strokeLine(ctx, [[x0, y1 - 10], [x0, y0], [x1 + 10, y0]], 6, '#fff');
    if (o.label) shadowText(ctx, String(o.label).toUpperCase(), (x0 + x1) / 2, y1 - 45, 40, '#fff');
    const pts = vs.map((v, i) => [x0 + i / (vs.length - 1) * (x1 - x0), y0 - (v - mn) / (mx - mn || 1) * (y0 - y1)]);
    const n = p * (pts.length - 1), i = Math.floor(n), f = n - i; const draw = pts.slice(0, i + 1); if (i < pts.length - 1) draw.push([lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f)]);
    if (draw.length > 1) strokeLine(ctx, draw, 12, o.col || (vs[vs.length - 1] >= vs[0] ? GRN : RED)); const e = draw[draw.length - 1]; circle(ctx, e[0], e[1], 14); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
  },
  icon(ctx, o, lt, sc, p) { // a big pop-up symbol: check, cross, question, exclaim, heart, money, skull, warning, idea, zzz, arrow_up, arrow_down
    const k = popIn(lt); if (k <= 0) return; let x = o.x != null ? o.x * W : 1500, y = o.y != null ? o.y * H : 300;
    if (o.target && p) { const a = p.screenOf(o.target); if (a) { x = clamp(a.x + (o.dx || 120), 110, W - 110); y = clamp(a.headTop - 40, 110, H - 330); } }
    ctx.save(); ctx.translate(x, y + Math.sin(lt * 3) * 6); ctx.scale(k * (o.size || 1), k * (o.size || 1)); ICON[o.icon || o.name || 'check'](ctx, lt); ctx.restore();
  },
  cross_out(ctx, o, lt) { const p = EASE.out(clamp(lt / .3)); if (p <= 0) return; const r = o.r || 300, x = (o.x != null ? o.x : .5) * W, y = (o.y != null ? o.y : .45) * H; ctx.save(); strokeLine(ctx, [[x - r, y - r * .6], [x - r + 2 * r * p, y - r * .6 + 1.2 * r * p]], 30, RED); if (p > .5) strokeLine(ctx, [[x + r, y - r * .6], [x + r - 2 * r * (p - .5) * 2, y - r * .6 + 1.2 * r * (p - .5) * 2]], 30, RED); ctx.restore(); },
  flash_text(ctx, o, lt) { const k = popIn(lt); if (k <= 0) return; ctx.save(); ctx.translate(960, 540); ctx.rotate(-.06); ctx.scale(k, k); const sz = fitText(ctx, o.text, 1600, o.size || 200, 'Anton', 400); shadowText(ctx, String(o.text).toUpperCase(), 0, 0, sz, o.col || YEL, 'Anton', 400); ctx.restore(); },
  // an interactive-story choice: { a, ta, b, tb, n, title }: two options, each with the video time to jump to.
  // Sits over two `inset half` screens; keeps the bottom free for captions. A countdown bar runs along the top.
  choice(ctx, o, lt, sc) {
    const k = popIn(lt); if (k <= 0) return;
    const d = Math.max(1, (sc.dur || 8) - (o.at || 0) - .2), left = clamp(1 - lt / d);
    ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, 0, W, 16); ctx.fillStyle = left < .25 ? RED : YEL; ctx.fillRect(0, 0, W * left, 16); ctx.restore();
    ctx.save(); ctx.translate(960, 112); ctx.scale(k, k);
    const hdr = String(o.title || 'WHAT DO YOU DO?').toUpperCase(); ctx.font = '400 80px Anton'; const hw = Math.min(1240, ctx.measureText(hdr).width + 130);
    rrect(ctx, -hw / 2, -56, hw, 112, 56); ctx.fillStyle = 'rgba(12,14,26,.9)'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = YEL; ctx.stroke();
    if (o.n != null) { const kk = `CHOICE ${o.n}`; ctx.font = '700 28px Poppins'; const kw = ctx.measureText(kk).width + 40; rrect(ctx, -kw / 2, -78, kw, 42, 21); ctx.fillStyle = YEL; ctx.fill(); text(ctx, kk, 0, -56, 28, '#1a1408', null, 0, 'Poppins', 700); }
    text(ctx, hdr, 0, 8, fitText(ctx, hdr, hw - 90, 72, 'Anton', 400), '#fff', null, 0, 'Anton', 400);
    ctx.restore();
    const kb = popIn(lt - .25); if (kb > 0) { ctx.save(); ctx.translate(960, 470); ctx.scale(kb * (1 + Math.sin(lt * 5) * .04), kb * (1 + Math.sin(lt * 5) * .04)); circle(ctx, 0, 0, 70); ctx.fillStyle = '#12142a'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.stroke(); text(ctx, 'OR', 0, 4, 60, YEL, null, 0, 'Anton', 400); ctx.restore(); }
    [['A', o.a, o.ta, '#3b82f6', 490], ['B', o.b, o.tb, '#f08a24', 1430]].forEach(([L, label, time, col, cx], i) => {
      const kk = popIn(lt - .45 - i * .2); if (kk <= 0) return;
      ctx.save(); ctx.translate(cx, 790); ctx.scale(kk, kk);
      rrect(ctx, -420, -92, 840, 184, 30); ctx.fillStyle = 'rgba(12,14,26,.92)'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = col; ctx.stroke();
      circle(ctx, -338, -30, 50); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.stroke(); text(ctx, L, -338, -26, 62, '#fff', null, 0, 'Anton', 400);
      const lab = String(label || '').toUpperCase(); text(ctx, lab, -266, -34, fitText(ctx, lab, 650, 50, 'Poppins', 700), '#fff', null, 0, 'Poppins', 700, 'left');
      const keep = i === 0 && o.keep !== false, jt = keep ? 'KEEP WATCHING' : 'SKIP TO ' + (time || '?:??'); ctx.font = '700 40px Poppins'; const pw = ctx.measureText(jt).width + 96, px = -pw / 2 + 40;
      const glow = .5 + .5 * Math.sin(lt * 4 + i); rrect(ctx, px, 14, pw, 62, 31); ctx.fillStyle = YEL; ctx.shadowColor = `rgba(255,210,63,${.4 + glow * .5})`; ctx.shadowBlur = 24; ctx.fill(); ctx.shadowBlur = 0;
      pathPts(ctx, [[px + 26, 29], [px + 54, 45], [px + 26, 61]]); ctx.fillStyle = '#1a1408'; ctx.fill();
      text(ctx, jt, px + 66, 46, 40, '#1a1408', null, 0, 'Poppins', 700, 'left');
      ctx.restore();
    });
  },
  // the end of a branch: { text, kind: best|good|okay|bad, n, of, back: '2:14', backText }
  ending(ctx, o, lt) {
    const a = clamp(lt / .6); if (a <= 0) return;
    ctx.save(); ctx.globalAlpha = a * .62; ctx.fillStyle = '#05060c'; ctx.fillRect(0, 0, W, H); ctx.restore();
    const kind = o.kind || 'bad', col = { best: YEL, good: GRN, okay: '#5ab8ff', bad: RED }[kind] || RED;
    const k = EASE.back(clamp(lt / .5)); ctx.save(); ctx.translate(960, 270); ctx.scale(k, k); shadowText(ctx, 'THE END', 0, 0, 180, '#fff', 'Anton', 400); ctx.restore();
    const k2 = popIn(lt - .35); if (k2 > 0) { ctx.save(); ctx.translate(960, 430); ctx.scale(k2, k2); const s = String(o.text || '').toUpperCase(); shadowText(ctx, s, 0, 0, fitText(ctx, s, 1500, 84, 'Anton', 400), col, 'Anton', 400); ctx.restore(); }
    const k3 = popIn(lt - .6); if (k3 > 0) {
      ctx.save(); ctx.translate(960, 545); ctx.scale(k3, k3); const tag = `ENDING ${o.n || '?'} OF ${o.of || '?'}  ·  ${kind.toUpperCase()} ENDING`;
      ctx.font = '700 38px Poppins'; const tw = ctx.measureText(tag).width + 70; rrect(ctx, -tw / 2, -36, tw, 72, 36); ctx.fillStyle = 'rgba(12,14,26,.9)'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = col; ctx.stroke();
      text(ctx, tag, 0, 2, 38, col, null, 0, 'Poppins', 700);
      if (kind === 'best' || kind === 'good') for (let i = -1; i <= 1; i++) star5(ctx, i * 80, -435, 34, Math.sin(lt * 2 + i) * .2, kind === 'best' ? YEL : '#d9dde2', 4);
      ctx.restore();
    }
    const k4 = popIn(lt - .9); if (k4 > 0 && o.back) {
      ctx.save(); ctx.translate(960, 690); ctx.scale(k4, k4); const s = (o.backText || 'TRY ANOTHER PATH:') + '  JUMP TO ' + o.back;
      ctx.font = '700 40px Poppins'; const pw = ctx.measureText(s).width + 100; rrect(ctx, -pw / 2, -36, pw, 72, 36); ctx.fillStyle = YEL; ctx.shadowColor = 'rgba(255,210,63,.7)'; ctx.shadowBlur = 26; ctx.fill(); ctx.shadowBlur = 0;
      pathPts(ctx, [[-pw / 2 + 30, -16], [-pw / 2 + 58, 0], [-pw / 2 + 30, 16]]); ctx.fillStyle = '#1a1408'; ctx.fill(); text(ctx, s, 22, 2, 40, '#1a1408', null, 0, 'Poppins', 700);
      ctx.restore();
    }
  },
  notify(ctx, o, lt, sc) { // a phone push notification: notify "+$100" "Lily hates you" app=BANK n=2 (n = stack slot)
    const life = o.hold != null ? +o.hold : 2.6; const inK = EASE.back(clamp(lt / .35)), outK = o.hold === 'all' ? 1 : clamp((life - lt) / .3); const k = Math.min(inK, outK); if (k <= 0) return;
    const slot = (o.n || 1) - 1, w = 820, h = 150, x = 960 - w / 2, y = 40 + slot * 168 + (k - 1) * 220; const nn = NEON();
    ctx.save(); ctx.globalAlpha = clamp(k * 1.5); ctx.translate(960, 40); ctx.scale(1.22, 1.22); ctx.translate(-960, -40);   // big enough to read on a phone
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10; rrect(ctx, x, y, w, h, 34); ctx.fillStyle = nn ? 'rgba(22,10,40,.94)' : 'rgba(248,248,252,.96)'; ctx.fill(); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    if (nn) { rrect(ctx, x, y, w, h, 34); tube(ctx, o.col || GLOW(), 4, 26); }
    rrect(ctx, x + 26, y + 30, 90, 90, 22); ctx.fillStyle = o.icol || '#2fbf5b'; ctx.fill(); text(ctx, o.icon || '$', x + 71, y + 77, 62, '#fff', null, 0, 'Poppins', 700);
    text(ctx, String(o.app || 'BANK').toUpperCase() + ' · now', x + 140, y + 42, 26, nn ? 'rgba(230,210,255,.75)' : '#8a8f98', null, 0, 'Poppins', 700, 'left');
    text(ctx, o.text || '', x + 140, y + 86, fitText(ctx, o.text || '', w - 170, 50, 'Poppins', 700), nn ? ACC() : '#16a34a', null, 0, 'Poppins', 700, 'left');
    if (o.sub) text(ctx, o.sub, x + 140, y + 124, 28, nn ? '#ffffff' : '#3a3f47', null, 0, 'Poppins', 700, 'left');
    ctx.restore();
  },
  subscribe(ctx, o, lt) { // end-screen call to action: a thumbs-up and a red SUBSCRIBE button with a bell; a cursor clicks both
    const k = popIn(lt); if (k <= 0) return; const [x, y] = POS[o.pos || 'center'] || POS.center; const nn = NEON();
    const like = clamp((lt - .7) / .15), sub = clamp((lt - 1.5) / .15), ring = lt > 1.7 ? Math.sin((lt - 1.7) * 18) * Math.max(0, 1 - (lt - 1.7) / 1.2) * .5 : 0;
    ctx.save(); ctx.translate(x + 60, y); ctx.scale(k * 1.15, k * 1.15);
    // the like button
    rrect(ctx, -470, -60, 280, 120, 60); ctx.fillStyle = like > 0 ? (nn ? GLOW() : '#2f6bff') : 'rgba(255,255,255,.95)'; if (nn) { ctx.shadowColor = GLOW(); ctx.shadowBlur = like * 30; } ctx.fill(); ctx.shadowBlur = 0;
    ctx.save(); ctx.translate(-410, 2); ctx.scale(1 + like * .25 * (1 - clamp((lt - .85) / .3)), 1 + like * .25 * (1 - clamp((lt - .85) / .3)));
    const fg = like > 0 ? '#fff' : '#16161c'; rrect(ctx, -30, -6, 20, 40, 4); ctx.fillStyle = fg; ctx.fill(); ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(4, -38); ctx.quadraticCurveTo(18, -44, 18, -26); ctx.lineTo(14, -8); ctx.lineTo(34, -8); ctx.quadraticCurveTo(46, -6, 42, 8); ctx.lineTo(36, 30); ctx.quadraticCurveTo(32, 36, 24, 36); ctx.lineTo(-6, 36); ctx.closePath(); ctx.fill(); ctx.restore();
    text(ctx, o.likes || 'LIKE', -290, 4, 38, like > 0 ? '#fff' : '#16161c', null, 0, 'Poppins', 700);
    // the subscribe button
    const subCol = sub > 0 ? '#3a3a44' : '#e62117'; rrect(ctx, -170, -60, 460, 120, 60); ctx.fillStyle = subCol; ctx.fill();
    text(ctx, sub > 0 ? 'SUBSCRIBED' : 'SUBSCRIBE', 40, 4, 46, '#fff', null, 0, 'Poppins', 700);
    ctx.save(); ctx.translate(360, 0); ctx.rotate(ring); circle(ctx, 0, 0, 56); ctx.fillStyle = nn ? 'rgba(18,8,34,.92)' : 'rgba(255,255,255,.95)'; ctx.fill(); if (nn) { circle(ctx, 0, 0, 56); tube(ctx, ACC(), 4, 18); }
    const bc = nn ? ACC() : '#16161c'; ctx.beginPath(); ctx.moveTo(-22, 16); ctx.quadraticCurveTo(-18, 10, -18, -4); ctx.quadraticCurveTo(-18, -26, 0, -28); ctx.quadraticCurveTo(18, -26, 18, -4); ctx.quadraticCurveTo(18, 10, 22, 16); ctx.closePath(); ctx.fillStyle = bc; ctx.fill(); circle(ctx, 0, 22, 7); ctx.fill(); ctx.restore();
    // the cursor: glides to LIKE, clicks, then to SUBSCRIBE, clicks
    const p1 = EASE.inOut(clamp((lt - .2) / .5)), p2 = EASE.inOut(clamp((lt - 1) / .5)); let cx = lerp(lerp(150, -380, p1), 60, p2), cy = lerp(lerp(260, 20, p1), 20, p2); const press = (lt > .65 && lt < .8) || (lt > 1.45 && lt < 1.6) ? .85 : 1;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(press * 1.6, press * 1.6); pathPts(ctx, [[0, 0], [0, 34], [9, 26], [16, 40], [22, 37], [15, 24], [27, 24]]); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#111'; ctx.stroke(); ctx.restore();
    ctx.restore();
  },
  quote(ctx, o, lt) { const k = clamp(lt / .4); if (k <= 0) return;
    if (TH() && TH().title === 'prison') { const e = EASE.back(clamp(lt / .45)); ctx.save(); ctx.translate(960, 235); ctx.rotate(-.025); ctx.scale(e, e); const w = 1150, h = 250;   // a note scrawled on a torn page, taped to the wall
      ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 14; ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); for (let x = -w / 2; x <= w / 2; x += 40) ctx.lineTo(x, -h / 2 + ((x * 13) % 7)); ctx.lineTo(w / 2, h / 2); for (let x = w / 2; x >= -w / 2; x -= 40) ctx.lineTo(x, h / 2 - ((x * 7) % 9)); ctx.closePath(); ctx.fillStyle = '#e9e2cf'; ctx.fill(); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.strokeStyle = 'rgba(80,110,160,.25)'; ctx.lineWidth = 2; for (let y = -h / 2 + 60; y < h / 2 - 20; y += 48) { ctx.beginPath(); ctx.moveTo(-w / 2 + 20, y); ctx.lineTo(w / 2 - 20, y); ctx.stroke(); }
      for (const x of [-w / 2 + 70, w / 2 - 70]) { ctx.save(); ctx.translate(x, -h / 2); ctx.rotate(x < 0 ? -.5 : .5); ctx.fillStyle = 'rgba(230,220,180,.75)'; ctx.fillRect(-70, -20, 140, 40); ctx.restore(); }
      const q = '"' + o.text + '"'; const sz = fitText(ctx, q, w - 140, 66, 'Anton', 400); text(ctx, q, 0, o.by ? -24 : -4, sz, '#1e1c1a', null, 0, 'Anton', 400); if (o.by) text(ctx, '- ' + o.by, 0, 70, 36, '#b3261e', null, 0, 'Anton', 400); ctx.restore(); return; }
    if (NEON()) { const e = EASE.back(clamp(lt / .4)); ctx.save(); ctx.translate(960, 200); ctx.scale(e, e); const q = '"' + o.text + '"'; const sz = fitText(ctx, q, 1080, 64, 'Poppins', 700); ctx.font = `700 ${sz}px Poppins`; const w = Math.min(1200, ctx.measureText(q).width + 120), h = o.by ? 190 : 150;
      glass(ctx, -w / 2, -h / 2, w, h, 40); ctx.beginPath(); ctx.moveTo(-60, h / 2 - 2); ctx.lineTo(-20, h / 2 + 46); ctx.lineTo(10, h / 2 - 2); ctx.fillStyle = 'rgba(18,8,34,.86)'; ctx.fill(); rrect(ctx, -w / 2, -h / 2, w, h, 40); tube(ctx, GLOW(), 5, 28);
      text(ctx, q, 0, o.by ? -22 : 0, sz, '#fff', null, 0, 'Poppins', 700); if (o.by) text(ctx, '- ' + o.by, 0, 46, 34, ACC(), null, 0, 'Poppins', 700); ctx.restore(); return; }
    ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = 'rgba(10,10,16,.6)'; rrect(ctx, 260, 330, 1400, 300, 30); ctx.fill(); const sz = fitText(ctx, '"' + o.text + '"', 1260, 62, 'Poppins', 700); shadowText(ctx, '"' + o.text + '"', 960, 450, sz, '#fff'); if (o.by) shadowText(ctx, '- ' + o.by, 960, 560, 40, YEL); ctx.restore(); },
};
const ICON = {
  check: c => { circle(c, 0, 0, 70); fillStroke(c, GRN, 8, '#101014'); strokeLine(c, [[-32, 0], [-8, 26], [36, -26]], 18, '#fff'); },
  cross: c => { circle(c, 0, 0, 70); fillStroke(c, RED, 8, '#101014'); strokeLine(c, [[-28, -28], [28, 28]], 18, '#fff'); strokeLine(c, [[28, -28], [-28, 28]], 18, '#fff'); },
  question: c => text(c, '?', 0, 0, 170, YEL, '#101014', 14, 'Poppins', 700),
  exclaim: c => text(c, '!', 0, 0, 170, RED, '#101014', 14, 'Poppins', 700),
  heart: (c, t) => { const k = 1 + Math.sin(t * 7) * .06; c.scale(60 * k, 60 * k); c.beginPath(); c.moveTo(0, .9); c.bezierCurveTo(-1.4, -.1, -.7, -1.2, 0, -.4); c.bezierCurveTo(.7, -1.2, 1.4, -.1, 0, .9); fillStroke(c, '#ff4d6d', .1, '#101014'); },
  money: c => { rrect(c, -90, -50, 180, 100, 14); fillStroke(c, '#6dbb63', 8, '#101014'); text(c, '$', 0, 2, 80, '#2f6b2a', null, 0, 'Poppins', 700); },
  skull: c => { circle(c, 0, -15, 62); fillStroke(c, '#f3efe6', 8, '#101014'); rrect(c, -36, 30, 72, 40, 10); fillStroke(c, '#f3efe6', 8, '#101014'); for (const s of [-1, 1]) { circle(c, s * 24, -15, 18); c.fillStyle = '#101014'; c.fill(); } },
  warning: c => { pathPts(c, [[0, -80], [84, 64], [-84, 64]]); fillStroke(c, YEL, 10, '#101014'); text(c, '!', 0, 14, 90, '#101014', null, 0, 'Poppins', 700); },
  idea: c => { const g = c.createRadialGradient(0, -10, 10, 0, -10, 130); g.addColorStop(0, 'rgba(255,240,140,.7)'); g.addColorStop(1, 'rgba(255,240,140,0)'); c.fillStyle = g; c.fillRect(-130, -140, 260, 260); circle(c, 0, -20, 55); fillStroke(c, '#ffe86a', 8, '#101014'); rrect(c, -26, 32, 52, 34, 6); fillStroke(c, '#9aa3ad', 6, '#101014'); },
  zzz: (c, t) => { for (let i = 0; i < 3; i++) { const k = ((t * .8 + i / 3) % 1); c.globalAlpha = Math.sin(k * Math.PI); text(c, 'Z', i * 34 + k * 30, -k * 120, 50 + i * 14, '#fff', '#101014', 8, 'Poppins', 700); } c.globalAlpha = 1; },
  arrow_up: c => { pathPts(c, [[0, -90], [70, -10], [28, -10], [28, 80], [-28, 80], [-28, -10], [-70, -10]]); fillStroke(c, GRN, 8, '#101014'); },
  arrow_down: c => { pathPts(c, [[0, 90], [70, 10], [28, 10], [28, -80], [-28, -80], [-28, 10], [-70, 10]]); fillStroke(c, RED, 8, '#101014'); },
  fire: (c, t) => { const f = Math.sin(t * 18) * 6; c.beginPath(); c.moveTo(0, 70); c.bezierCurveTo(-70, 60, -60, -10, -20, -50 + f); c.bezierCurveTo(-10, -20, 10, -20, 0, -90 - f); c.bezierCurveTo(50, -40, 70, 40, 0, 70); fillStroke(c, '#ff8a2a', 8, '#101014'); },
  clock: (c, t) => { circle(c, 0, 0, 70); fillStroke(c, '#fff', 8, '#101014'); strokeLine(c, [[0, 0], [Math.sin(t * 3) * 48, -Math.cos(t * 3) * 48]], 8, '#101014'); strokeLine(c, [[0, 0], [30, 0]], 10, '#101014'); },
  globe: (c, t) => { circle(c, 0, 0, 70); fillStroke(c, '#3b82f6', 8, '#101014'); c.save(); circle(c, 0, 0, 66); c.clip(); c.fillStyle = '#5fb35a'; for (const [x, y, r] of [[-20, -20, 28], [30, 15, 24], [-5, 40, 18]]) { ellipse(c, ((x + t * 20) % 140 + 140) % 140 - 70, y, r, r * .7); c.fill(); } c.restore(); },
  brain: c => { for (const [x, y, r] of [[-30, -20, 40], [20, -30, 42], [40, 10, 36], [-35, 20, 36], [5, 25, 38]]) { circle(c, x, y, r); fillStroke(c, '#ff9ab5', 7, '#101014'); } },
  battery_low: c => { rrect(c, -80, -40, 150, 80, 12); fillStroke(c, '#fff', 8, '#101014'); rrect(c, 72, -16, 14, 32, 4); c.fillStyle = '#101014'; c.fill(); rrect(c, -70, -30, 30, 60, 6); c.fillStyle = RED; c.fill(); },
  star: c => star5(c, 0, 0, 80, 0, YEL, 8),
  trophy: c => { c.scale(300, 300); c.translate(0, .2); WIS.Props.P.trophy(c, {}); },
};
WIS.OV = OV; WIS.OVNames = Object.keys(OV); WIS.ICON = ICON; WIS.iconNames = Object.keys(ICON); WIS.shadowText = shadowText;
})();
