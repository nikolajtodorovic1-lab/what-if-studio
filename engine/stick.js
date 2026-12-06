// What If Studio — the stick person: a black round head with big white eyes, a simple coloured body (hoodie, scrubs,
// suit ...), thick limbs, black hands and shoes. Units: the figure is 1 tall, feet at (0,0), y grows downward.
// drawStick(ctx, o): o = { x, y, s (height px), dir (-1 left, 0 front, 1 right), pose, face, look, look:[x,y], outfit, hair, hat, acc, hold, t }
'use strict';
(function () {
const HEADC = '#151517', SKIN = '#151517', LIMB = .044, OL = .0065;
const HR = .158, HY = -.80;                 // head radius + centre
const SH = [.088, -.615], HIP = [.052, -.37];
const UA = .16, FA = .15, TH = .19, SN = .18;

// ---------- outfits: torso fill, sleeves, pants, extra detail ----------
const OUTFITS = {
  tshirt:   { sleeve: 'short', pants: '#2c3445' },
  hoodie:   { sleeve: 'long', pants: '#2c3445', hood: true, pocket: true, strings: true },
  sweater:  { sleeve: 'long', pants: '#33394a', collar: 'round' },
  jacket:   { sleeve: 'long', pants: '#2c3445', zip: true, collar: 'up' },
  scrubs:   { sleeve: 'short', pants: 'same', vneck: true, pocketL: true },
  labcoat:  { sleeve: 'long', pants: '#2f3a4f', coat: '#f4f5f7', under: '#7fb3e8' },
  suit:     { sleeve: 'long', pants: 'same', suit: true, shirt: '#f4f4f4', tie: '#c8323c' },
  shirt:    { sleeve: 'long', pants: '#2c3445', collar: 'shirt', buttons: true },
  dress:    { sleeve: 'short', pants: null, skirt: 'knee' },
  gown:     { sleeve: 'short', pants: null, skirt: 'knee', dots: true, col: '#a9cbe6' },     // hospital gown
  pajamas:  { sleeve: 'long', pants: 'same', stripes: true },
  uniform:  { sleeve: 'long', pants: 'same', belt: true, badge: true, pocketL: true },
  astronaut:{ sleeve: 'long', pants: 'same', col: '#eef0f3', bulky: true, pack: true, belt: true },
  chef:     { sleeve: 'long', pants: '#2c3445', col: '#f6f6f2', double: true },
  vest:     { sleeve: 'short', pants: '#3a4f74', hiVis: true },                                // construction worker
  tank:     { sleeve: 'none', pants: 'shorts', tank: true },
  jumpsuit: { sleeve: 'long', pants: 'same', zip: true, col: '#f08a24' },                       // prisoner / mechanic
  robe:     { sleeve: 'long', pants: null, skirt: 'long', trim: '#f2c94c' },                     // king, wizard, judge
  apron:    { sleeve: 'short', pants: '#2c3445', apron: '#f3efe6' },
  none:     { sleeve: 'none', pants: null },
};
const DEFAULT_COL = { tshirt: '#3b82f6', hoodie: '#3b82f6', sweater: '#c0504d', jacket: '#3f5f8f', scrubs: '#2bb3a3', labcoat: '#f4f5f7', suit: '#2b3040', shirt: '#e9edf2', dress: '#e5577a', gown: '#a9cbe6', pajamas: '#7aa7e0', uniform: '#28406e', astronaut: '#eef0f3', chef: '#f6f6f2', vest: '#f08a24', tank: '#e94b3c', jumpsuit: '#f08a24', robe: '#7b2d8e', apron: '#5aa469', none: '#151517' };

function limb(ox, oy, side, a1, a2, l1, l2) {
  const ex = ox + side * Math.sin(a1) * l1, ey = oy + Math.cos(a1) * l1;
  const b = a1 + a2, hx = ex + side * Math.sin(b) * l2, hy = ey + Math.cos(b) * l2;
  return [[ox, oy], [ex, ey], [hx, hy], b];
}
// two-bone IK. bend 0 (default) = the natural elbow: of the two solutions, the one whose elbow hangs lower and
// further out from the body (a real elbow never points up across the face or into the chest)
function ik(side, sx, sy, tx, ty, l1, l2, bend = 0) {
  const vx = tx - sx, vy = ty - sy; let d = Math.hypot(vx, vy);
  d = clamp(d, Math.abs(l1 - l2) + 1e-4, (l1 + l2) * .999);
  const at = Math.atan2(side * vx, vy);
  const al = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const be = Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
  const sol = b => [at + b * al, -b * (Math.PI - be)];
  if (bend) return sol(bend);
  const score = b => { const a1 = at + b * al; return Math.cos(a1) + .45 * Math.sin(a1); };   // lower + outward
  return sol(score(1) >= score(-1) ? 1 : -1);
}
function seg(ctx, pts, w, col) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke();
}
function limbTube(ctx, p, cols, w) {   // p = [root, joint, end]; cols = [upper colour, lower colour]
  seg(ctx, [p[0], p[1], p[2]], w + OL * 2, '#0c0c0e');
  seg(ctx, [p[0], p[1]], w, cols[0]);
  seg(ctx, [p[1], p[2]], w, cols[1]);
  if (cols[0] !== cols[1] && cols[1] === SKIN) { // sleeve cuff
    const dx = p[1][0] - p[0][0], dy = p[1][1] - p[0][1], L = Math.hypot(dx, dy) || 1;
    seg(ctx, [[p[1][0] - dx / L * .012, p[1][1] - dy / L * .012], [p[1][0], p[1][1]]], w + .004, cols[0]);
  }
}

// ---------- the figure ----------
function drawStick(ctx, o) {
  const s = o.s || 520, dir = o.dir || 0, P = o.pose || POSES.idle, F = o.face || {};
  const ofit = OUTFITS[o.outfit || 'tshirt'] || OUTFITS.tshirt;
  const col = o.col || ofit.col || DEFAULT_COL[o.outfit || 'tshirt'] || '#3b82f6';
  const pantsCol = o.pants || (ofit.pants === 'same' ? col : ofit.pants === 'shorts' ? '#2c3445' : ofit.pants);
  ctx.save(); ctx.translate(o.x, o.y);
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  if (o.shadow !== false && !P.rot) { ctx.save(); ctx.scale(s, s); ellipse(ctx, 0, .004, .2, .03); ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fill(); ctx.restore(); }
  ctx.scale(s, s);
  if (P.rot) { ctx.translate(0, HIP[1]); ctx.rotate(P.rot); ctx.translate(0, -HIP[1]); }
  ctx.translate(0, P.dy || 0);
  ctx.translate(0, HIP[1]); ctx.rotate(P.lean || 0); ctx.translate(0, -HIP[1]);
  const legMode = P.legMode || (P.walk ? 'dir' : 'side'), armMode = P.armMode || (P.walk ? 'dir' : 'side');
  const fdir = dir || 1;
  // back-pack / hood / long hair sit behind the body
  if (ofit.pack) { rrect(ctx, -.15 - fdir * .02, -.64, .3, .3, .05); fillStroke(ctx, '#d9dce1', OL * 1.4, '#0c0c0e'); }
  if (o.hair === 'long' || o.hair === 'pigtails') drawHairBack(ctx, o.hair, dir);
  if (o.acc && [].concat(o.acc).includes('cape')) { pathPts(ctx, [[-.12, -.62], [.12, -.62], [.2, -.08], [-.2, -.08]]); fillStroke(ctx, o.accCol || '#c8323c', OL * 1.4, '#0c0c0e'); }
  // legs
  const legs = {};
  for (const [k, side] of [['L', -1], ['R', 1]]) {
    const [a1, a2] = P[k === 'L' ? 'lL' : 'lR'] || [.08, 0];
    const sd = legMode === 'dir' ? fdir : side;
    legs[k] = limb(side * HIP[0], HIP[1], sd, a1, a2, TH, SN);
  }
  const legCols = pantsCol ? (ofit.pants === 'shorts' ? [pantsCol, SKIN] : [pantsCol, pantsCol]) : [SKIN, SKIN];
  for (const k of ['L', 'R']) {
    const p = legs[k]; limbTube(ctx, p, legCols, LIMB * (ofit.bulky ? 1.25 : 1));
    // shoe
    const fx = p[2][0], fy = p[2][1], toe = legMode === 'dir' || dir ? fdir : (k === 'L' ? -1 : 1);
    ctx.save(); ctx.translate(fx, fy); ellipse(ctx, toe * .022, .004, .048, .026); ctx.fillStyle = o.shoes || '#0c0c0e'; ctx.fill(); ctx.restore();
  }
  // skirt / coat tails (over the legs)
  const torso = () => { ctx.beginPath(); ctx.roundRect(-.108, -.668, .216, .352, [.095, .095, .065, .065]); };   // long capsule hoodie body
  if (ofit.coat) { pathPts(ctx, [[-.11, -.42], [.11, -.42], [.125, -.2], [-.125, -.2]]); fillStroke(ctx, ofit.coat, OL * 1.6, '#0c0c0e'); seg(ctx, [[0, -.42], [0, -.2]], .006, '#c9ced6'); }
  // arms: compute first, draw the back one before the torso when the figure is in profile
  const arms = {};
  const sleeveCol = ofit.coat || col;
  const armCols = ofit.sleeve === 'long' ? [sleeveCol, sleeveCol] : ofit.sleeve === 'short' ? [sleeveCol, SKIN] : [SKIN, SKIN];
  for (const [k, side] of [['L', -1], ['R', 1]]) {
    const spec = P[k === 'L' ? 'aL' : 'aR'] || [.15, -.1];
    const sd = armMode === 'dir' ? fdir : side;
    let a1, a2;
    if (spec.ik) [a1, a2] = ik(sd, side * SH[0], SH[1], spec.ik[0] * (spec.abs ? 1 : 1), spec.ik[1], UA, FA, spec.bend || 0);
    else [a1, a2] = spec;
    arms[k] = limb(side * SH[0], SH[1], sd, a1, a2, UA, FA);
  }
  const back = dir ? (dir > 0 ? 'L' : 'R') : null;
  const drawArm = k => {
    const p = arms[k];
    if (o.hold && o.holdBehind && k === (o.holdHand || 'R')) drawHeld(ctx, o, p, k);
    limbTube(ctx, p, armCols, LIMB * (ofit.bulky ? 1.25 : 1));
    circle(ctx, p[2][0], p[2][1], ofit.bulky ? .036 : .029); ctx.fillStyle = ofit.bulky ? '#e3e6ea' : '#0c0c0e'; ctx.fill();
    if (ofit.bulky) { ctx.lineWidth = OL; ctx.strokeStyle = '#0c0c0e'; ctx.stroke(); }
    if (o.hold && !o.holdBehind && (k === (o.holdHand || 'R') || o.holdHand === 'both' && k === 'R')) drawHeld(ctx, o, p, k);
  };
  if (back) drawArm(back);
  // torso
  torso(); fillStroke(ctx, ofit.coat || col, OL * 1.6, '#0c0c0e');
  ctx.save(); torso(); ctx.clip(); torsoDetail(ctx, ofit, col, o); ctx.restore();
  ctx.save(); torso(); ctx.clip();
  { const g = ctx.createLinearGradient(-.11, 0, .11, 0); g.addColorStop(0, 'rgba(0,0,0,.16)'); g.addColorStop(.55, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(255,220,170,.16)'); ctx.fillStyle = g; ctx.fillRect(-.12, -.7, .24, .42); }
  if (ofit.hood) { ctx.fillStyle = shade(col, -.16); ctx.fillRect(-.12, -.345, .24, .04); }
  ctx.restore();
  torso(); ctx.lineWidth = OL * 1.6; ctx.strokeStyle = '#0c0c0e'; ctx.stroke();
  if (ofit.skirt) {
    const L = ofit.skirt === 'long' ? .3 : .17, fl = .05 + (P.walk ? .01 : 0);
    pathPts(ctx, [[-.105, -.45], [.105, -.45], [.13 + fl, -.4 + L + .02], [-.13 - fl, -.4 + L + .02]]);
    fillStroke(ctx, col, OL * 1.6, '#0c0c0e');
    if (ofit.dots) dotsIn(ctx, () => pathPts(ctx, [[-.105, -.45], [.105, -.45], [.13 + fl, -.4 + L + .02], [-.13 - fl, -.4 + L + .02]]), '#ffffff');
    if (ofit.trim) { seg(ctx, [[-.13 - fl, -.4 + L + .005], [.13 + fl, -.4 + L + .005]], .02, ofit.trim); }
  }
  if (ofit.hood) { ctx.beginPath(); ctx.ellipse(0, -.655, .085, .03, 0, 0, Math.PI); fillStroke(ctx, shade(col, -.18), OL * 1.2, '#0c0c0e'); }
  [].concat(o.acc || []).forEach(a => accessory(ctx, a, o, col));
  // head
  ctx.save(); ctx.translate(0, HY + HR * .7); ctx.rotate(P.head || 0); ctx.translate(0, -(HY + HR * .7));
  if (o.hair && o.hair !== 'long' && o.hair !== 'pigtails') drawHairTop(ctx, o.hair, dir);
  if (o.hat === 'helmet') { circle(ctx, 0, HY, HR * 1.42); ctx.fillStyle = 'rgba(200,225,255,.35)'; ctx.fill(); }
  circle(ctx, 0, HY, HR); if (o.rim === false) ctx.fillStyle = HEADC; else { const rg = ctx.createLinearGradient(HR * .7, HY - HR * .7, -HR * .2, HY + HR * .3); rg.addColorStop(0, 'rgba(255,205,150,.95)'); rg.addColorStop(1, HEADC); ctx.fillStyle = rg; } ctx.fill();
  if (o.rim !== false) { ctx.save(); circle(ctx, 0, HY, HR); ctx.clip(); circle(ctx, -HR * .042, HY + HR * .036, HR * .99); ctx.fillStyle = HEADC; ctx.fill();
    const hg = ctx.createRadialGradient(HR * .35, HY - HR * .45, 0, HR * .35, HY - HR * .45, HR * .9); hg.addColorStop(0, 'rgba(255,255,255,.07)'); hg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = hg; ctx.fillRect(-HR, HY - HR, HR * 2, HR * 2); ctx.restore(); }
  drawFace(ctx, F, o, dir);
  if (o.hat) drawHat(ctx, o.hat, o.hatCol, dir);
  ctx.restore();
  for (const k of ['L', 'R']) if (k !== back) drawArm(k);
  ctx.restore();
  return { hands: { L: arms.L[2], R: arms.R[2] } };
}
function dotsIn(ctx, pathFn, c) { ctx.save(); pathFn(); ctx.clip(); ctx.fillStyle = rgba(c, .6); for (let y = -.7; y < .1; y += .045) for (let x = -.2; x < .2; x += .045) { circle(ctx, x + ((y * 100 | 0) % 2 ? .02 : 0), y, .008); ctx.fill(); } ctx.restore(); }
function torsoDetail(ctx, f, col, o) {
  const dk = shade(col, -.2);
  ctx.fillStyle = 'rgba(0,0,0,.10)'; ctx.fillRect(.05, -.7, .1, .4);                       // soft side shade
  if (f.tank) { ctx.fillStyle = SKIN; ctx.beginPath(); ctx.ellipse(-.1, -.66, .05, .07, 0, 0, TAU); ctx.ellipse(.1, -.66, .05, .07, 0, 0, TAU); ctx.fill(); }
  if (f.vneck) { pathPts(ctx, [[-.045, -.67], [.045, -.67], [0, -.59]]); ctx.fillStyle = SKIN; ctx.fill(); }
  if (f.under) { pathPts(ctx, [[-.05, -.67], [.05, -.67], [0, -.53]]); ctx.fillStyle = f.under; ctx.fill(); seg(ctx, [[-.05, -.67], [0, -.53], [.05, -.67]], .008, '#c9ced6'); }
  if (f.collar === 'round') { ctx.beginPath(); ctx.ellipse(0, -.665, .05, .02, 0, 0, Math.PI); ctx.lineWidth = .012; ctx.strokeStyle = dk; ctx.stroke(); }
  if (f.collar === 'shirt') { pathPts(ctx, [[-.05, -.665], [0, -.635], [-.02, -.61]]); ctx.fillStyle = '#fff'; ctx.fill(); pathPts(ctx, [[.05, -.665], [0, -.635], [.02, -.61]]); ctx.fill(); }
  if (f.collar === 'up') { seg(ctx, [[-.05, -.67], [-.03, -.63]], .02, dk); seg(ctx, [[.05, -.67], [.03, -.63]], .02, dk); }
  if (f.buttons) for (let i = 0; i < 4; i++) { circle(ctx, 0, -.6 + i * .06, .006); ctx.fillStyle = dk; ctx.fill(); }
  if (f.zip) seg(ctx, [[0, -.66], [0, -.34]], .007, dk);
  if (f.pocket) { rrect(ctx, -.06, -.47, .12, .07, .02); ctx.fillStyle = dk; ctx.fill(); }
  if (f.pocketL) { rrect(ctx, -.085, -.59, .045, .04, .006); ctx.lineWidth = .006; ctx.strokeStyle = dk; ctx.stroke(); }
  if (f.strings) { seg(ctx, [[-.025, -.655], [-.03, -.57]], .007, '#f2f2f2'); seg(ctx, [[.025, -.655], [.03, -.57]], .007, '#f2f2f2'); }
  if (f.stripes) for (let x = -.12; x < .12; x += .045) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x, -.7, .018, .4); }
  if (f.dots) dotsIn(ctx, () => { ctx.beginPath(); ctx.rect(-.2, -.7, .4, .4); }, '#ffffff');
  if (f.suit) {
    pathPts(ctx, [[-.06, -.67], [.06, -.67], [0, -.5]]); ctx.fillStyle = f.shirt; ctx.fill();
    pathPts(ctx, [[-.012, -.655], [.012, -.655], [.016, -.53], [0, -.5], [-.016, -.53]]); ctx.fillStyle = o.tie || f.tie; ctx.fill();
    seg(ctx, [[-.06, -.67], [-.02, -.52]], .008, shade(col, .15)); seg(ctx, [[.06, -.67], [.02, -.52]], .008, shade(col, .15));
  }
  if (f.belt) { ctx.fillStyle = '#1c1c1c'; ctx.fillRect(-.2, -.385, .4, .03); ctx.fillStyle = '#d9b44a'; ctx.fillRect(-.016, -.388, .032, .036); }
  if (f.badge) { star5(ctx, -.055, -.57, .022, 0, '#e8c04a', .004); }
  if (f.double) for (const y of [-.6, -.54, -.48]) for (const x of [-.035, .035]) { circle(ctx, x, y, .008); ctx.fillStyle = '#9aa0a8'; ctx.fill(); }
  if (f.hiVis) { ctx.fillStyle = '#e8e8e8'; ctx.fillRect(-.2, -.5, .4, .025); ctx.fillRect(-.075, -.7, .025, .4); ctx.fillRect(.05, -.7, .025, .4); }
  if (f.apron) { rrect(ctx, -.08, -.6, .16, .3, .02); ctx.fillStyle = f.apron; ctx.fill(); }
  if (f.trim) { ctx.fillStyle = f.trim; ctx.fillRect(-.018, -.7, .036, .4); }
  if (f.bulky) { ctx.fillStyle = '#c8ccd2'; ctx.fillRect(-.05, -.6, .1, .06); circle(ctx, -.03, -.57, .01); ctx.fillStyle = '#e0453a'; ctx.fill(); circle(ctx, 0, -.57, .01); ctx.fillStyle = '#3b82f6'; ctx.fill(); }
  if (o.logo) { text(ctx, o.logo, 0, -.52, .07, '#fff', null, 0, 'Poppins', 700); }
}
function accessory(ctx, a, o, col) {
  if (a === 'stethoscope') { ctx.beginPath(); ctx.moveTo(-.06, -.665); ctx.quadraticCurveTo(-.07, -.52, -.01, -.5); ctx.moveTo(.06, -.665); ctx.quadraticCurveTo(.07, -.55, .03, -.52); ctx.lineWidth = .01; ctx.strokeStyle = '#8b95a3'; ctx.stroke(); circle(ctx, -.01, -.5, .016); fillStroke(ctx, '#c9ced6', .005, '#0c0c0e'); }
  else if (a === 'tie') { pathPts(ctx, [[-.012, -.655], [.012, -.655], [.016, -.53], [0, -.5], [-.016, -.53]]); fillStroke(ctx, o.accCol || '#c8323c', .004, '#0c0c0e'); }
  else if (a === 'badge' || a === 'nametag') { rrect(ctx, .03, -.6, .055, .03, .005); fillStroke(ctx, '#ffffff', .004, '#0c0c0e'); }
  else if (a === 'backpack') { seg(ctx, [[-.07, -.66], [-.08, -.45]], .014, '#3a3a3a'); seg(ctx, [[.07, -.66], [.08, -.45]], .014, '#3a3a3a'); }
  else if (a === 'medal') { seg(ctx, [[-.05, -.665], [0, -.56], [.05, -.665]], .01, '#c8323c'); circle(ctx, 0, -.545, .025); fillStroke(ctx, '#f2c94c', .005, '#0c0c0e'); }
  else if (a === 'scarf') { rrect(ctx, -.08, -.68, .16, .04, .02); fillStroke(ctx, o.accCol || '#c8323c', .004, '#0c0c0e'); rrect(ctx, .02, -.67, .035, .12, .01); fillStroke(ctx, o.accCol || '#c8323c', .004, '#0c0c0e'); }
  else if (a === 'necklace') { ctx.beginPath(); ctx.ellipse(0, -.66, .05, .04, 0, 0, Math.PI); ctx.lineWidth = .007; ctx.strokeStyle = '#f2c94c'; ctx.stroke(); }
}
function drawHairBack(ctx, h, dir) {
  ctx.fillStyle = HEADC;
  if (h === 'long') { const ox = -dir * .03; ctx.beginPath(); ctx.moveTo(ox - HR * 1.1, HY); ctx.arc(ox, HY, HR * 1.1, Math.PI, 0); ctx.lineTo(ox + HR * 1.12, HY + .19); ctx.quadraticCurveTo(ox, HY + .23, ox - HR * 1.12, HY + .19); ctx.closePath(); ctx.fill(); }
  if (h === 'pigtails') { for (const sx of [-1, 1]) { ellipse(ctx, sx * HR * 1.15, HY + .07, .05, .09, sx * .3); ctx.fill(); } }
}
function drawHairTop(ctx, h, dir) {
  ctx.fillStyle = HEADC;
  if (h === 'bun') { circle(ctx, -dir * .02, HY - HR * 1.05, .065); ctx.fill(); }
  else if (h === 'ponytail') { ellipse(ctx, -(dir || 1) * HR * 1.05, HY - .02, .05, .1, -(dir || 1) * .5); ctx.fill(); }
  else if (h === 'spiky') { const pts = []; for (let i = 0; i <= 6; i++) { const a = Math.PI * (1.08 + i * .14); pts.push([Math.cos(a) * HR * .95, HY + Math.sin(a) * HR * .95]); pts.push([Math.cos(a + .07) * HR * 1.35, HY + Math.sin(a + .07) * HR * 1.35]); } pathPts(ctx, pts); ctx.fill(); }
  else if (h === 'curly' || h === 'afro') { const k = h === 'afro' ? 1.32 : 1.12; for (let i = 0; i < 9; i++) { const a = Math.PI * (1.0 + i / 8); circle(ctx, Math.cos(a) * HR * k * .92, HY + Math.sin(a) * HR * k * .92, HR * (h === 'afro' ? .42 : .3)); ctx.fill(); } }
  else if (h === 'mohawk') { pathPts(ctx, [[-.03, HY - HR * .9], [0, HY - HR * 1.6], [.03, HY - HR * .9]]); ctx.fill(); }
  else if (h === 'bald') { /* nothing */ }
}
function drawHat(ctx, h, c, dir) {
  const k = .005, top = HY - HR;
  ctx.lineJoin = 'round';
  if (h === 'cap') { ctx.beginPath(); ctx.arc(0, HY - .01, HR * 1.03, Math.PI, 0); ctx.closePath(); fillStroke(ctx, c || '#e0453a', k, '#0c0c0e'); ellipse(ctx, (dir || 1) * HR * .9, HY - .015, HR * .62, .02); fillStroke(ctx, shade(c || '#e0453a', -.2), k, '#0c0c0e'); }
  else if (h === 'beanie') { ctx.beginPath(); ctx.arc(0, HY - .02, HR * 1.04, Math.PI, 0); ctx.closePath(); fillStroke(ctx, c || '#3b82f6', k, '#0c0c0e'); rrect(ctx, -HR * 1.08, HY - .05, HR * 2.16, .05, .02); fillStroke(ctx, shade(c || '#3b82f6', -.2), k, '#0c0c0e'); circle(ctx, 0, top - .045, .03); fillStroke(ctx, '#ffffff', k, '#0c0c0e'); }
  else if (h === 'hardhat') { ctx.beginPath(); ctx.arc(0, HY - .02, HR * 1.06, Math.PI, 0); ctx.closePath(); fillStroke(ctx, c || '#f2c230', k, '#0c0c0e'); rrect(ctx, -HR * 1.3, HY - .035, HR * 2.6, .03, .015); fillStroke(ctx, c || '#f2c230', k, '#0c0c0e'); }
  else if (h === 'chef') { rrect(ctx, -HR * .85, top - .15, HR * 1.7, .2, .04); fillStroke(ctx, '#fafafa', k, '#0c0c0e'); for (const x of [-.07, 0, .07]) { circle(ctx, x, top - .15, .06); fillStroke(ctx, '#fafafa', k, '#0c0c0e'); } rrect(ctx, -HR * .9, top - .02, HR * 1.8, .05, .01); fillStroke(ctx, '#fafafa', k, '#0c0c0e'); }
  else if (h === 'surgical') { ctx.beginPath(); ctx.arc(0, HY - .015, HR * 1.05, Math.PI * 1.02, -Math.PI * .02); ctx.closePath(); fillStroke(ctx, c || '#2bb3a3', k, '#0c0c0e'); }
  else if (h === 'crown') { pathPts(ctx, [[-.1, top + .02], [-.11, top - .09], [-.055, top - .04], [0, top - .11], [.055, top - .04], [.11, top - .09], [.1, top + .02]]); fillStroke(ctx, '#f2c94c', k, '#0c0c0e'); circle(ctx, 0, top - .03, .014); ctx.fillStyle = '#e0453a'; ctx.fill(); }
  else if (h === 'party') { pathPts(ctx, [[-.08, top + .03], [.02, top - .2], [.09, top + .03]]); fillStroke(ctx, c || '#b46cf0', k, '#0c0c0e'); circle(ctx, .02, top - .2, .025); ctx.fillStyle = '#f2c230'; ctx.fill(); }
  else if (h === 'tophat') { rrect(ctx, -.09, top - .17, .18, .17, .01); fillStroke(ctx, c || '#2a2a33', k, '#7a7f8a'); rrect(ctx, -.15, top - .01, .3, .03, .01); fillStroke(ctx, c || '#2a2a33', k, '#7a7f8a'); ctx.fillStyle = '#c8323c'; ctx.fillRect(-.09, top - .05, .18, .025); }
  else if (h === 'cowboy') { ctx.beginPath(); ctx.ellipse(0, top + .02, .24, .045, 0, 0, TAU); fillStroke(ctx, c || '#9a6a3a', k, '#0c0c0e'); rrect(ctx, -.1, top - .12, .2, .14, .05); fillStroke(ctx, c || '#9a6a3a', k, '#0c0c0e'); }
  else if (h === 'grad') { pathPts(ctx, [[-.2, top - .02], [0, top - .09], [.2, top - .02], [0, top + .05]]); fillStroke(ctx, '#23232b', k, '#8a8f9a'); seg(ctx, [[.0, top - .02], [.14, top + .06]], .008, '#f2c94c'); }
  else if (h === 'police') { rrect(ctx, -HR * 1.05, top - .07, HR * 2.1, .1, .03); fillStroke(ctx, c || '#28406e', k, '#0c0c0e'); ellipse(ctx, (dir || 0) * .05, top + .03, HR * 1.05, .025); fillStroke(ctx, '#151517', k, '#0c0c0e'); star5(ctx, 0, top - .025, .025, 0, '#e8c04a', .003); }
  else if (h === 'helmet') { circle(ctx, 0, HY, HR * 1.42); ctx.lineWidth = .02; ctx.strokeStyle = '#eef0f3'; ctx.stroke(); ctx.lineWidth = .005; ctx.strokeStyle = '#0c0c0e'; ctx.stroke(); ctx.beginPath(); ctx.arc(0, HY, HR * 1.25, Math.PI * 1.15, Math.PI * 1.45); ctx.lineWidth = .02; ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.stroke(); }
  else if (h === 'headphones') { ctx.beginPath(); ctx.arc(0, HY, HR * 1.12, Math.PI * 1.05, -Math.PI * .05); ctx.lineWidth = .02; ctx.strokeStyle = c || '#e0453a'; ctx.stroke(); for (const sx of [-1, 1]) { rrect(ctx, sx * HR * 1.08 - .03, HY - .03, .06, .08, .02); fillStroke(ctx, c || '#e0453a', k, '#0c0c0e'); } }
  else if (h === 'glasses' || h === 'sunglasses') { /* drawn with the face */ }
  else if (h === 'bow') { const x = HR * .6, y = top + .02; pathPts(ctx, [[x, y], [x - .06, y - .04], [x - .06, y + .04]]); fillStroke(ctx, c || '#e5577a', k, '#0c0c0e'); pathPts(ctx, [[x, y], [x + .06, y - .04], [x + .06, y + .04]]); fillStroke(ctx, c || '#e5577a', k, '#0c0c0e'); }
  else if (h === 'halo') { ctx.beginPath(); ctx.ellipse(0, top - .05, .1, .025, 0, 0, TAU); ctx.lineWidth = .014; ctx.strokeStyle = '#f7d65a'; ctx.stroke(); }
  else if (h === 'wizard') { pathPts(ctx, [[-.15, top + .03], [.03, top - .28], [.15, top + .03]]); fillStroke(ctx, c || '#3d3a9e', k, '#0c0c0e'); star5(ctx, 0, top - .07, .03, 0, '#f2c94c', .003); }
  else if (h === 'viking') { ctx.beginPath(); ctx.arc(0, HY - .01, HR * 1.05, Math.PI, 0); ctx.closePath(); fillStroke(ctx, '#9aa3ad', k, '#0c0c0e'); for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * HR * .9, HY - .06); ctx.quadraticCurveTo(sx * HR * 1.6, HY - .1, sx * HR * 1.5, HY - .25); ctx.quadraticCurveTo(sx * HR * 1.3, HY - .12, sx * HR * .8, HY - .1); fillStroke(ctx, '#f3ead7', k, '#0c0c0e'); } }
}

// ---------- faces ----------
const EXPR = {
  neutral: {}, calm: { mouth: 'smile_s' }, happy: { mouth: 'smile' }, smile: { mouth: 'smile' }, excited: { eyes: 'wide', mouth: 'grin' },
  laughing: { eyes: 'happy', mouth: 'grin' }, proud: { eyes: 'happy', mouth: 'smile' }, love: { eyes: 'heart', mouth: 'smile' }, starry: { eyes: 'star', mouth: 'grin' },
  sad: { lid: 'sad', mouth: 'frown' }, cry: { lid: 'sad', mouth: 'wavy', tears: true }, worried: { lid: 'sad', mouth: 'wavy' }, nervous: { mouth: 'teeth', sweat: true },
  angry: { lid: 'angry', mouth: 'frown' }, furious: { lid: 'angry', mouth: 'teeth' }, determined: { lid: 'angry_s', mouth: 'flat' },
  shocked: { eyes: 'wide', mouth: 'o' }, surprised: { eyes: 'wide', mouth: 'o_s' }, scared: { eyes: 'wide', pupil: .45, mouth: 'wavy', sweat: true }, terrified: { eyes: 'wide', pupil: .35, mouth: 'teeth', sweat: true },
  sleepy: { lid: 'half', mouth: 'flat' }, tired: { lid: 'half', mouth: 'frown' }, bored: { lid: 'half', mouth: 'flat' }, sleeping: { eyes: 'closed', mouth: 'o_s' },
  thinking: { look: [.5, -.7], mouth: 'flat' }, confused: { lid: 'one', mouth: 'wavy' }, suspicious: { lid: 'half', look: [.8, 0], mouth: 'flat' }, smug: { lid: 'half', mouth: 'smirk' },
  sick: { lid: 'half', mouth: 'wavy', sweat: true }, pain: { eyes: 'tight', mouth: 'teeth' }, disgusted: { lid: 'angry_s', mouth: 'wavy' }, dizzy: { eyes: 'spiral', mouth: 'wavy' },
  dead: { eyes: 'x', mouth: 'flat' }, relieved: { eyes: 'closed', mouth: 'smile' }, embarrassed: { lid: 'sad', mouth: 'smile_s', blush: true }, crazy: { eyes: 'wide', pupil: .3, mouth: 'grin' },
};
const BROW = { worried: .5, scared: .55, terrified: .6, nervous: .45, sad: .5, cry: .5, sick: .4, embarrassed: .35, confused: .3, pain: 0, surprised: null, shocked: null, excited: null, wide: null, determined: -.35, suspicious: -.2, disgusted: -.3, smug: -.1, thinking: .2 };
function drawFace(ctx, F, o, dir) {
  const E = Object.assign({}, EXPR[F.expr] || {}, F);
  const shift = dir * .045, ex = .062, ey = HY - .005;
  const look = E.look || o.look || [dir * .6, 0];
  const kind = E.eyes || 'normal';
  const blink = E.blink || 0;
  for (const side of [-1, 1]) {
    const x = side * ex * (dir ? .9 : 1) + shift, y = ey;
    const rx = .046 * (kind === 'wide' ? 1.18 : 1), ry = .058 * (kind === 'wide' ? 1.18 : 1);
    ctx.lineCap = 'round';
    if (kind === 'happy') { ctx.beginPath(); ctx.arc(x, y + .018, .036, Math.PI * 1.12, Math.PI * 1.88); ctx.lineWidth = .017; ctx.strokeStyle = '#fff'; ctx.stroke(); continue; }
    if (kind === 'closed') { ctx.beginPath(); ctx.arc(x, y - .01, .034, Math.PI * .15, Math.PI * .85); ctx.lineWidth = .015; ctx.strokeStyle = '#fff'; ctx.stroke(); continue; }
    if (kind === 'tight') { seg(ctx, [[x - side * .035, y - .025], [x + side * .025, y], [x - side * .035, y + .025]], .015, '#fff'); continue; }
    if (kind === 'x') { seg(ctx, [[x - .028, y - .028], [x + .028, y + .028]], .015, '#fff'); seg(ctx, [[x + .028, y - .028], [x - .028, y + .028]], .015, '#fff'); continue; }
    if (kind === 'heart') { ctx.save(); ctx.translate(x, y); ctx.scale(.045, .045); ctx.beginPath(); ctx.moveTo(0, .9); ctx.bezierCurveTo(-1.4, -.1, -.7, -1.2, 0, -.4); ctx.bezierCurveTo(.7, -1.2, 1.4, -.1, 0, .9); ctx.fillStyle = '#ff4d6d'; ctx.fill(); ctx.restore(); continue; }
    if (kind === 'star') { star5(ctx, x, y, .045, 0, '#ffe14d', 0); continue; }
    if (kind === 'spiral') { ctx.beginPath(); const rot = (o.t || 0) * 8 * side; for (let a = 0; a < 13; a += .3) { const r = .003 + a * .0033; const px = x + Math.cos(a + rot) * r, py = y + Math.sin(a + rot) * r; a ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.lineWidth = .009; ctx.strokeStyle = '#fff'; ctx.stroke(); continue; }
    ctx.save();
    ellipse(ctx, x, y, rx, ry * (1 - blink * .9)); ctx.fillStyle = '#fbfbfb'; ctx.fill();
    ellipse(ctx, x, y, rx, ry * (1 - blink * .9)); ctx.clip();
    const pr = rx * (E.pupil || .52);
    const px = x + look[0] * (rx - pr) * .9, py = y + look[1] * (ry - pr) * .9;
    circle(ctx, px, py, pr); ctx.fillStyle = '#111'; ctx.fill();
    circle(ctx, px - pr * .35, py - pr * .4, pr * .3); ctx.fillStyle = '#fff'; ctx.fill();
    // lids (head colour) for expressions
    const lid = E.lid; ctx.fillStyle = HEADC;
    if (!lid && !blink) { const br = E.brow != null ? E.brow : BROW[F.expr];   // + = inner end up (worried), - = inner end down (angry)
      if (br != null) { const yi = y - ry * (.78 + br * .5), yo = y - ry * (.78 - br * .2); pathPts(ctx, [[x - side * (rx + .02), yi - .03], [x + side * (rx + .02), yo - .03], [x + side * (rx + .02), yo], [x - side * (rx + .02), yi]]); ctx.fill(); } }
    if (lid === 'half') ctx.fillRect(x - rx - .01, y - ry - .01, rx * 2 + .02, ry * 1.05);
    if (lid === 'sad') { pathPts(ctx, [[x - side * (rx + .01), y - ry - .02], [x + side * (rx + .01), y - ry - .02], [x + side * (rx + .01), y - ry * .1]]); ctx.fill(); }
    if (lid === 'angry' || lid === 'angry_s') { const k = lid === 'angry' ? .1 : .5; pathPts(ctx, [[x - side * (rx + .01), y - ry - .02], [x + side * (rx + .01), y - ry - .02], [x - side * (rx + .01), y - ry * k]]); ctx.fill(); }
    if (lid === 'one' && side === 1) ctx.fillRect(x - rx - .01, y - ry - .01, rx * 2 + .02, ry * .8);
    ctx.restore();
  }
  // glasses
  if (o.hat === 'glasses' || o.glasses) { for (const side of [-1, 1]) { const x = side * ex * (dir ? .9 : 1) + shift; rrect(ctx, x - .058, ey - .066, .116, .12, .03); ctx.lineWidth = .011; ctx.strokeStyle = '#d7dbe0'; ctx.stroke(); } seg(ctx, [[-ex + .058 + shift, ey - .02], [ex - .058 + shift, ey - .02]], .01, '#d7dbe0'); }
  if (o.hat === 'sunglasses') { for (const side of [-1, 1]) { const x = side * ex * (dir ? .9 : 1) + shift; rrect(ctx, x - .06, ey - .05, .12, .085, [.01, .01, .04, .04]); ctx.fillStyle = '#0a0a0a'; ctx.fill(); ctx.lineWidth = .008; ctx.strokeStyle = '#9aa0a8'; ctx.stroke(); seg(ctx, [[x - .03, ey - .03], [x - .01, ey - .01]], .008, 'rgba(255,255,255,.7)'); } }
  // mouth (white on the black head)
  const m = o.talk ? (['o_s', 'smile_s', 'o', 'flat'][Math.floor((o.t || 0) * 11) % 4]) : (E.mouth || 'none');
  const mx = shift * 1.1, my = HY + .085;
  ctx.lineCap = 'round'; ctx.strokeStyle = '#fff'; ctx.lineWidth = .013;
  if (m === 'smile') { ctx.beginPath(); ctx.arc(mx, my - .035, .04, .45, Math.PI - .45); ctx.stroke(); }
  else if (m === 'smile_s') { ctx.beginPath(); ctx.arc(mx, my - .025, .026, .5, Math.PI - .5); ctx.stroke(); }
  else if (m === 'frown') { ctx.beginPath(); ctx.arc(mx, my + .03, .032, Math.PI + .6, -.6); ctx.stroke(); }
  else if (m === 'flat') seg(ctx, [[mx - .022, my], [mx + .022, my]], .012, '#fff');
  else if (m === 'smirk') { ctx.beginPath(); ctx.moveTo(mx - .025, my + .004); ctx.quadraticCurveTo(mx + .01, my + .014, mx + .035, my - .016); ctx.stroke(); }
  else if (m === 'wavy') { ctx.beginPath(); for (let i = 0; i <= 8; i++) { const xx = mx - .032 + i * .008, yy = my + Math.sin(i * 1.6) * .006; i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); } ctx.lineWidth = .01; ctx.stroke(); }
  else if (m === 'o' || m === 'o_s') { ellipse(ctx, mx, my + .005, m === 'o' ? .022 : .014, m === 'o' ? .028 : .017); ctx.fillStyle = '#fff'; ctx.fill(); ellipse(ctx, mx, my + .008, m === 'o' ? .013 : .007, m === 'o' ? .017 : .009); ctx.fillStyle = '#6b1e2a'; ctx.fill(); }
  else if (m === 'grin') { ctx.beginPath(); ctx.moveTo(mx - .045, my - .012); ctx.quadraticCurveTo(mx, my - .002, mx + .045, my - .012); ctx.quadraticCurveTo(mx + .035, my + .05, mx, my + .05); ctx.quadraticCurveTo(mx - .035, my + .05, mx - .045, my - .012); ctx.fillStyle = '#fff'; ctx.fill(); ellipse(ctx, mx, my + .033, .022, .011); ctx.fillStyle = '#e0607a'; ctx.fill(); }
  else if (m === 'teeth') { rrect(ctx, mx - .036, my - .014, .072, .03, .01); ctx.fillStyle = '#fff'; ctx.fill(); seg(ctx, [[mx - .036, my + .001], [mx + .036, my + .001]], .004, '#151517'); for (const xx of [-.018, 0, .018]) seg(ctx, [[mx + xx, my - .014], [mx + xx, my + .016]], .004, '#151517'); }
  if (E.blush) { for (const sx of [-1, 1]) { ellipse(ctx, sx * .1 + shift, HY + .05, .03, .015); ctx.fillStyle = 'rgba(255,110,130,.55)'; ctx.fill(); } }
  if (E.sweat) { const x = HR * .85, y = HY - HR * .55; ctx.beginPath(); ctx.moveTo(x, y - .04); ctx.quadraticCurveTo(x + .03, y, x, y + .02); ctx.quadraticCurveTo(x - .03, y, x, y - .04); ctx.fillStyle = '#8fd8ff'; ctx.fill(); }
  if (E.tears) { const k = ((o.t || 0) * 1.4) % 1; for (const side of [-1, 1]) { const x = side * ex + shift, y = ey + .05 + k * .1; ctx.globalAlpha = 1 - k; ellipse(ctx, x, y, .012, .018); ctx.fillStyle = '#7cc8ff'; ctx.fill(); ctx.globalAlpha = 1; seg(ctx, [[x, ey + .04], [x, ey + .05 + k * .08]], .012, 'rgba(124,200,255,.8)'); } }
}

// ---------- held props (drawn at the hand, rotated with the forearm) ----------
function drawHeld(ctx, o, p, k) {
  const h = typeof o.hold === 'string' ? { type: o.hold } : o.hold; const fn = WIS.Props && WIS.Props.held[h.type];
  if (!fn) return;
  ctx.save(); ctx.translate(p[2][0], p[2][1]);
  fn(ctx, h, o.t || 0, k, p[3]);
  ctx.restore();
}

// ---------- poses ----------
const POSES = {
  idle: { aL: [.12, -.08], aR: [.12, -.08], lL: [.07, 0], lR: [.07, 0] },
};
WIS.Stick = { drawStick, OUTFITS, EXPR, POSES, ik, HR, HY, SH, HIP, UA, FA, TH, SN, DEFAULT_COL, outfits: Object.keys(OUTFITS), hats: ['cap', 'beanie', 'hardhat', 'chef', 'surgical', 'crown', 'party', 'tophat', 'cowboy', 'grad', 'police', 'helmet', 'headphones', 'glasses', 'sunglasses', 'bow', 'halo', 'wizard', 'viking'], hairs: ['long', 'pigtails', 'bun', 'ponytail', 'spiky', 'curly', 'afro', 'mohawk', 'bald'], accs: ['stethoscope', 'tie', 'badge', 'nametag', 'backpack', 'medal', 'scarf', 'necklace', 'cape'] };
})();
