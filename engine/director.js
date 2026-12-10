// What If Studio — the director: one scene spec (JSON) -> a drawable, time-addressable scene.
// prepare() resolves the cast, action timelines, movement, props, camera keys and the blurred backdrop;
// drawWorld(ctx, p, t) paints the scene at any time t (the same t always gives the same frame).
'use strict';
(function () {
const W = 1920, H = 1080, FPS = 30;
const A = WIS.Actions, ST = WIS.Stick;
const BASE_H = 560;                       // a person's height in px at depth 0 in a wide shot
const GROUND = 935;                       // where feet stand at depth 0
const num = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
const bgCache = new Map();

function timeOf(v, sc, d = 0) {
  if (typeof v === 'number') return v; if (v == null) return d; const s = String(v).trim();
  if (s.endsWith('%')) return sc.dur * parseFloat(s) / 100;
  if (s.startsWith('end')) return sc.dur + (parseFloat(s.slice(3)) || 0);
  const f = parseFloat(s); return isFinite(f) ? f : d;
}
// ---------- backdrop: drawn once at half resolution, blurred, cached across scenes ----------
function backdrop(scene, story) {
  const env = WIS.ENV[scene.location] || WIS.ENV.void; const o = Object.assign({ time: scene.time || 'day', lighting: scene.lighting, extras: scene.location === 'airplane' ? scene.extras : undefined }, scene.env || {});
  const blur = num(scene.blur, num((story.config || {}).bgBlur, 6));
  const key = JSON.stringify([scene.location, o, blur]);
  if (bgCache.has(key)) return bgCache.get(key);
  const B = WIS.EnvBox, sc = .5, w = Math.ceil((B.X1 - B.X0) * sc), h = Math.ceil((B.Y1 - B.Y0) * sc);
  const raw = makeCanvas(w, h), rc = raw.getContext('2d');
  rc.scale(sc, sc); rc.translate(-B.X0, -B.Y0);
  try { env.draw(rc, o, rng(hashStr(scene.location || 'void'))); } catch (e) { console.error('env ' + scene.location + ': ' + e.message); }
  let out = raw;
  if (blur > 0) { out = makeCanvas(w, h); const oc = out.getContext('2d'); oc.filter = `blur(${blur * sc}px)`; oc.drawImage(raw, 0, 0); oc.filter = 'none'; }
  const r = { canvas: out, x: B.X0, y: B.Y0, w: B.X1 - B.X0, h: B.Y1 - B.Y0 };
  bgCache.set(key, r); if (bgCache.size > 8) bgCache.delete(bgCache.keys().next().value);
  return r;
}
// ---------- cast ----------
function lookOf(story, a) { const c = Object.assign({}, (story.cast || {})[a.id] || {}); if (a.outfit && a.outfit !== c.outfit) { delete c.col; delete c.pants; delete c.logo; } ['outfit', 'col', 'pants', 'hair', 'hat', 'hatCol', 'acc', 'accCol', 'glasses', 'shoes', 'logo', 'tie', 'scale'].forEach(k => { if (a[k] != null) c[k] = a[k]; }); return c; }
function actorTrack(a, sc, story) {
  const look = lookOf(story, a);
  const z = num(a.z, 0), s = BASE_H * num(look.scale, 1) * num(a.scale, 1) * (1 - z * .38) * num((story.config || {}).charScale, 1);
  const gy = a.y != null ? a.y * H : GROUND - z * 150;
  const base = { t: 0, do: a.do || a.action || 'idle', expr: a.expr, hold: a.hold, dir: a.dir, look: a.look };
  const acts = [base].concat((a.actions || []).map(x => Object.assign({}, x, { t: timeOf(x.at, sc) }))).sort((p, q) => p.t - q.t);
  // movement keys: an action with "to" walks/runs there
  const moves = []; let x = num(a.x, .5), dir = a.dir != null ? a.dir : 0;
  acts.forEach(k => { if (k.to != null) { const sp = k.do === 'run' ? .42 : k.do === 'float' || k.do === 'swim' ? .12 : .22; const d = k.dur != null ? timeOf(k.dur, sc) : Math.max(.5, Math.abs(k.to - x) / sp); moves.push({ t0: k.t, t1: k.t + d, x0: x, x1: k.to, dir: Math.sign(k.to - x) || dir }); k.until = k.t + d; x = k.to; } });
  return { id: a.id, key: a.as || a.id, a, look, z, s, gy, acts, moves, seed: hashStr(a.id || 'x') % 1000 };
}
function stateAt(tr, t, sc) {
  let x = num(tr.a.x, .5), dir = tr.a.dir != null ? tr.a.dir : 0, moving = null;
  for (const m of tr.moves) { if (t >= m.t1) { x = m.x1; dir = m.dir; } else if (t >= m.t0) { x = lerp(m.x0, m.x1, (t - m.t0) / (m.t1 - m.t0)); dir = m.dir; moving = m; break; } }
  // the active action, the one before it (for blending), and the sticky expression / dir / hold
  let cur = tr.acts[0], prev = null, expr = tr.acts[0].expr, hold = tr.acts[0].hold, look = tr.acts[0].look;
  for (const k of tr.acts) { if (k.t <= t) { if (k !== tr.acts[0]) { prev = cur; cur = k; } if (k.expr) expr = k.expr; if (k.hold !== undefined) hold = k.hold; if (k.dir != null) dir = k.dir; if (k.look) look = k.look; } }
  // an action with a duration (and no "to") falls back to the base action afterwards
  let act = cur.do || 'idle', since = t - cur.t;
  if (cur.dur != null && cur.to == null && t > cur.t + timeOf(cur.dur, sc)) { prev = cur; act = tr.acts[0].do || 'idle'; since = t - cur.t - timeOf(cur.dur, sc); }
  if (moving && !A.MOVING.has(act)) act = 'walk';
  if (!moving && A.MOVING.has(act) && cur.to != null && t >= (cur.until || 0)) act = cur.after || tr.acts[0].do || 'idle';
  return { x, dir, act, since, prevAct: prev ? (prev.do || 'idle') : null, expr, hold, look };
}
function poseOf(name, t, dir) { const f = A.A[name] || A.A.idle; return f(t, { dir }); }

function prepare(scene, story) {
  const sc = scene, tracks = (sc.actors || []).map(a => actorTrack(a, sc, story));
  const speakers = (sc.segments || []).filter(s => s.kind === 'dialogue');
  autoBeds(sc, tracks);
  autoSeats(sc, tracks);
  extrasOf(sc, story).forEach(a => { const tr = actorTrack(a, sc, story); tr.extra = true; tracks.push(tr); });
  const p = { scene: sc, story, tracks, bg: backdrop(sc, story), speakers, cam: null };
  p.cam = cameraTrack(sc, p);
  p.screenOf = key => screenOf(p, key, p._t || 0);
  return p;
}
// a lying actor gets a bed under them (hospital bed in a hospital) unless the scene already has one near them
const BED_TOP = { bed: .06, hospital_bed: .15, leaf_bed: .03, bunk: .12 };
const WILD = new Set(['jungle', 'river', 'crash_site', 'hut', 'cave', 'ocean']);
function autoBeds(sc, tracks) {
  sc.props = sc.props || [];
  tracks.forEach(tr => {
    const base = tr.acts[0].do || 'idle'; if (!A.LYING.has(base) || tr.a.y != null || tr.a.bed === false) return;
    let bed = sc.props.find(p => BED_TOP[p.type] != null && Math.abs(num(p.x, .5) - num(tr.a.x, .5)) < .2);
    if (!bed) { bed = { type: sc.location === 'hospital' ? 'hospital_bed' : sc.location === 'prison' ? 'bunk' : WILD.has(sc.location) ? 'leaf_bed' : 'bed', x: num(tr.a.x, .5), z: tr.z + .01, auto: true }; sc.props.push(bed); }
    if (tr.a.lieH == null) tr.a.lieH = BED_TOP[bed.type];
    if (tr.a.x == null) tr.a.x = num(bed.x, .5);
  });
}
// a sitting actor sits on the seat near them, or on a chair / bench / office chair made for them, or on the ground.
// The seat sits under the thighs (legs point the way the actor faces) and is drawn behind the actor.
// Wild and nature places (survival stories) sit on the ground by default; `sit=ground|seat` on the location line
// sets it for a shot, `seat=ground` / `seat=log` on an actor sets it for one person.
const SEAT_REACH = { chair: .1, office_chair: .1, stool: .1, bench: .3, couch: .45, bed: .4, hospital_bed: .4, bunk: .4, car: .3, log: .14, plane_seat: .12 };
const OUTDOOR = new Set(['park', 'street', 'city', 'suburb', 'beach', 'forest', 'mountain', 'desert', 'farm', 'snow']);
const DESKY = new Set(['office', 'lab', 'tv_studio', 'bank', 'courtroom']);
const SIT_GROUND = new Set([...WILD, 'canopy', 'hilltop', 'forest', 'beach', 'desert', 'mountain', 'snow', 'volcano', 'mars']);
function autoSeats(sc, tracks) {
  tracks.forEach(tr => {
    const base = tr.acts[0].do || 'idle'; if (!A.SEATED.has(base) || base === 'drive' || tr.a.y != null || tr.a.seat === false) return;
    if (tr.a.seat === 'ground') { tr.ground = true; return; }
    const x = num(tr.a.x, .5), fdir = tr.a.dir || 1, k = tr.s / (BASE_H * (1 - tr.z * .38)), off = fdir * .045 * tr.s / W;
    let seat = sc.props.find(p => SEAT_REACH[p.type] != null && Math.abs(num(p.x, .5) - x) < SEAT_REACH[p.type] && Math.abs(num(p.z, 0) - tr.z) < .25);
    if (seat) {
      if (['chair', 'office_chair', 'stool', 'plane_seat'].includes(seat.type)) { tr.a.x = num(seat.x, .5) - off; if (seat.dir == null) seat.dir = fdir; }
      if (num(seat.z, 0) <= tr.z) seat.z = tr.z + .02;
      return;
    }
    if (!tr.a.seat && (sc.sit === 'ground' || (sc.sit !== 'seat' && SIT_GROUND.has(sc.location)))) { tr.ground = true; return; }
    const type = tr.a.seat || (sc.location === 'crash_site' || sc.location === 'airplane' ? 'plane_seat' : WILD.has(sc.location) ? 'log' : OUTDOOR.has(sc.location) ? 'bench' : DESKY.has(sc.location) ? 'office_chair' : 'chair');
    sc.props.push({ type, x: x + off, z: tr.z + .02, dir: fdir, scale: k, auto: true });
  });
}
// background people ("extras=6" on the shot line): blurred, small, busy, so places feel lived in
const EXTRA_LOOK = {
  hospital: [['scrubs', '#2bb3a3'], ['scrubs', '#5aa9ff'], ['labcoat'], ['gown', '#a9cbe6']], office: [['suit', '#2b3040'], ['shirt', '#e9edf2'], ['sweater', '#7a8b99']],
  yard: [['jumpsuit', '#f08a24'], ['jumpsuit', '#e07a2a'], ['jumpsuit', '#f08a24'], ['tank', '#e9e5da'], ['uniform', '#28406e']],
  cellblock: [['jumpsuit', '#f08a24'], ['jumpsuit', '#e07a2a'], ['jumpsuit', '#f08a24'], ['uniform', '#28406e']], prison: [['jumpsuit', '#f08a24'], ['jumpsuit', '#e07a2a']],
  lab: [['labcoat'], ['labcoat'], ['shirt']], classroom: [['hoodie', '#f08a24'], ['tshirt', '#e5577a'], ['sweater', '#5aa469']],
};
const PALETTE = ['#e5577a', '#f08a24', '#5aa469', '#8b5cf6', '#e9c46a', '#2a9d8f', '#c0504d', '#7a8b99', '#f4a261', '#577590'];
function extrasOf(sc, story) {
  const n = Math.round(num(sc.extras, 0)); if (!n) return [];
  if (sc.location === 'airplane' && (sc.env || {}).view !== 'side') return [];   // the aisle view draws its own seated passengers
  const R = rng(hashStr((sc.id || '') + sc.location + n)); const looks = EXTRA_LOOK[sc.location];
  const busy = ['idle', 'talk', 'look', 'phone', 'think', 'nod', 'idle', 'talk', 'drink', 'wave'];
  const out = [];
  for (let i = 0; i < n; i++) {
    const z = .45 + R() * .45, x = .06 + (i + R() * .8) / n * .88; const L = looks ? looks[Math.floor(R() * looks.length)] : [['tshirt', 'hoodie', 'sweater', 'jacket', 'dress', 'shirt'][Math.floor(R() * 6)]];
    const a = { id: 'extra' + i, x, z, dir: R() < .5 ? -1 : 1, do: busy[Math.floor(R() * busy.length)], outfit: L[0], col: L[1] || PALETTE[Math.floor(R() * PALETTE.length)], hair: R() < .35 ? ['long', 'bun', 'ponytail', 'curly', 'spiky'][Math.floor(R() * 5)] : undefined };
    if (sc.location === 'airplane') { a.do = ['sit', 'sit_talk', 'sit_phone', 'sit_read', 'sit', 'sit_think'][Math.floor(R() * 6)]; a.dir = 1; a.seat = 'plane_seat'; out.push(a); continue; }   // passengers sit in their rows
    if (R() < .3) { const to = clamp(x + (R() < .5 ? -1 : 1) * (.25 + R() * .3), .02, .98); a.do = 'idle'; a.actions = [{ at: R() * 1.5, do: 'walk', to }]; a.dir = Math.sign(to - x) || 1; }
    out.push(a);
  }
  return out;
}
// ---------- camera ----------
const SHOT = { wide: 1, establishing: .95, full: 1.15, medium: 1.55, medium_close: 2.0, close: 2.55, closeup: 2.55, ecu: 3.4, group: 1.2, two_shot: 1.4 };
function frameFor(k, p, t) {
  const shot = k.shot || 'wide'; let zoom = SHOT[shot] || 1;
  const ids = k.focus ? [].concat(k.focus) : []; const trs = p.tracks.filter(tr => ids.includes(tr.key));
  if (!trs.length || shot === 'wide' || shot === 'establishing') {
    const cx = trs.length ? lerp(960, trs.reduce((a, tr) => a + stateAt(tr, t, p.scene).x * W, 0) / trs.length, .3) : 960;
    return { x: cx + num(k.dx, 0), y: 540 + num(k.dy, 0), zoom: zoom * num(k.zoom, 1) };
  }
  const xs = trs.map(tr => stateAt(tr, t, p.scene).x * W), s = Math.max(...trs.map(tr => tr.s)), gy = Math.max(...trs.map(tr => tr.gy));
  if (trs.length > 1) zoom = Math.min(zoom, W / (Math.max(...xs) - Math.min(...xs) + s * 1.1));
  zoom *= BASE_H / s * (shot === 'group' ? 1 : 1) * num(k.zoom, 1); zoom = clamp(zoom, 1, 5);
  const lift = shot === 'close' || shot === 'closeup' || shot === 'ecu' ? .74 : shot === 'medium_close' ? .66 : shot === 'medium' || shot === 'two_shot' ? .52 : .48;
  const st = stateAt(trs[0], t, p.scene); const lying = A.LYING.has(st.act); const lead = trs.length === 1 && st.dir ? st.dir * 70 / zoom : 0;
  return { x: (Math.max(...xs) + Math.min(...xs)) / 2 + lead + num(k.dx, 0), y: gy - s * (lying ? .3 : lift) + num(k.dy, 0), zoom };
}
const MOVE = {
  still: () => ({ z: 1, x: 0, y: 0 }), static: () => ({ z: 1, x: 0, y: 0 }),
  drift: (p) => ({ z: 1 + .03 * p, x: 14 * p, y: 0 }),
  push: (p) => ({ z: 1 + .1 * EASE.sine(p), x: 0, y: 0 }), push_in: (p) => MOVE.push(p),
  slow_push: (p) => ({ z: 1 + .05 * p, x: 0, y: 0 }),
  pull: (p) => ({ z: 1.1 - .1 * EASE.sine(p), x: 0, y: 0 }), pull_out: (p) => MOVE.pull(p),
  zoom_in: (p) => ({ z: 1 + .45 * EASE.inOut(clamp(p * 3)), x: 0, y: 0 }),
  pan_left: (p) => ({ z: 1.06, x: 90 * (1 - 2 * EASE.sine(p)), y: 0 }), pan_right: (p) => ({ z: 1.06, x: -90 * (1 - 2 * EASE.sine(p)), y: 0 }),
  tilt_up: (p) => ({ z: 1.06, x: 0, y: 70 * (1 - 2 * EASE.sine(p)) }), tilt_down: (p) => ({ z: 1.06, x: 0, y: -70 * (1 - 2 * EASE.sine(p)) }),
  shake: (p) => ({ z: 1.04, x: 0, y: 0, shake: 9 }),
};
function cameraTrack(sc, p) {
  const c = sc.camera || {}; const keys = (c.keys || [c]).map(k => Object.assign({}, k, { t: timeOf(k.at, sc) })).sort((a, b) => a.t - b.t);
  if (!keys.length || keys[0].t > 0) keys.unshift(Object.assign({}, keys[0] || {}, { t: 0 }));
  return keys;
}
function cameraAt(p, t) {
  const keys = p.cam; let i = 0; for (let j = 0; j < keys.length; j++) if (keys[j].t <= t) i = j;
  const k = keys[i], next = keys[i + 1]; const t1 = next ? next.t : p.scene.dur; const lp = clamp((t - k.t) / Math.max(.3, t1 - k.t));
  const f = frameFor(k, p, t); const mv = (MOVE[k.move || 'drift'] || MOVE.drift)(lp);
  let cam = { x: f.x + mv.x / f.zoom, y: f.y + mv.y / f.zoom, zoom: f.zoom * mv.z };
  // ease from the previous key's framing (a camera key is a smooth move unless it says cut)
  if (i > 0 && k.cut !== true) { const pk = keys[i - 1]; const pf = frameFor(pk, p, t); const pm = (MOVE[pk.move || 'drift'] || MOVE.drift)(1); const prev = { x: pf.x + pm.x / pf.zoom, y: pf.y + pm.y / pf.zoom, zoom: pf.zoom * pm.z }; const e = EASE.inOut(clamp((t - k.t) / num(k.ease, .6))); cam = { x: lerp(prev.x, cam.x, e), y: lerp(prev.y, cam.y, e), zoom: lerp(prev.zoom, cam.zoom, e) }; }
  const hh = num((p.story.config || {}).handheld, 3) * (mv.shake ? 3 : 1); cam.x += noise1(t * .5, 3) * hh; cam.y += noise1(t * .45, 7) * hh * .7; cam.rot = noise1(t * .3, 11) * .002;
  const tilt = num(p.scene.tilt, 0); if (tilt) { cam.rot += tilt * Math.PI / 180 * (1 + .07 * Math.sin(t * .9)); cam.zoom *= 1 + Math.abs(tilt) * .014; }   // a listing ship: the whole world leans and sways
  // fx shake / punch
  (p.scene.fx || []).forEach(fx => { const ft = t - timeOf(fx.at, p.scene); if (ft < 0) return; const d = num(fx.dur, .5); if (fx.type === 'shake' && ft < d) { const a = (1 - ft / d) * num(fx.amount, 16); cam.x += noise1(ft * 30, 1) * a; cam.y += noise1(ft * 30, 5) * a; } if (fx.type === 'punch' && ft < .45) cam.zoom *= 1 + .1 * Math.sin(Math.PI * ft / .45); });
  // keep the backdrop on screen
  const B = WIS.EnvBox, hw = W / 2 / cam.zoom, hh2 = H / 2 / cam.zoom; cam.x = clamp(cam.x, B.X0 * .9 + hw, B.X1 * .97 - hw); cam.y = clamp(cam.y, B.Y0 * .9 + hh2, B.Y1 * .97 - hh2);
  return cam;
}
function applyCam(ctx, cam, depth = 1) {
  const zl = 1 + (cam.zoom - 1) * depth; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.translate(W / 2, H / 2); ctx.rotate((cam.rot || 0) * depth); ctx.scale(zl, zl); ctx.translate(-(W / 2 + (cam.x - W / 2) * depth), -(H / 2 + (cam.y - H / 2) * depth));
}
// ---------- drawing ----------
// a sitter with no seat sits on the ground: hips down to the floor, knees up, feet flat in front
function onGround(tr, act, pose) {
  if (!tr.ground || !A.SEATED.has(act) || act === 'drive') return pose;
  return Object.assign({}, pose, { lL: [2.1, -1.38], lR: [1.95, -1.04], legMode: 'dir', dy: (pose.dy || 0) + .145 });
}
function drawActor(ctx, p, tr, t) {
  const sc = p.scene, st = stateAt(tr, t, sc);
  let pose = onGround(tr, st.act, A.resolve(poseOf(st.act, st.since + tr.seed * .01, st.dir), st.dir));
  if (st.prevAct && st.since < .28) { const pp = onGround(tr, st.prevAct, A.resolve(poseOf(st.prevAct, t + tr.seed * .01, st.dir), st.dir)); pose = A.blend(pp, pose, EASE.inOut(st.since / .28)); }
  const raw = (A.A[st.act] || A.A.idle)(st.since, { dir: st.dir });
  const face = Object.assign({}, raw.face && !st.expr ? raw.face : {}, st.expr ? { expr: st.expr } : {}, (raw.face && st.expr && raw.face.look) ? { look: raw.face.look } : {});
  if (!face.expr && raw.face && raw.face.expr && !st.expr) face.expr = raw.face.expr;
  if (st.look) face.look = st.look;
  const bt = (t + tr.seed * .37) % 3.7; if (bt < .12 && !face.eyes) face.blink = 1 - Math.abs(bt - .06) / .06;
  const talk = p.speakers.some(sg => sg.speaker === tr.id && t >= sg.s && t <= sg.e) || !!raw.talk;
  let hold = st.hold !== undefined ? st.hold : raw.hold; if (hold && typeof hold === 'object' && hold.type == null) hold = null;
  const lying = A.LYING.has(st.act) || st.act === 'fall' && st.since > .45 || st.act === 'faint' && st.since > .45;
  const L = tr.look; const y = tr.gy - (lying ? num(tr.a.lieH, 0) * tr.s : 0);
  WIS.Stick.drawStick(ctx, { x: st.x * W, y, s: tr.s, dir: st.dir, pose, face, outfit: L.outfit || 'tshirt', col: L.col, pants: L.pants, hair: L.hair, hat: L.hat, hatCol: L.hatCol, acc: L.acc, accCol: L.accCol, glasses: L.glasses, shoes: L.shoes, logo: L.logo, tie: L.tie, hold, holdHand: hold && hold.hand, t, talk, alpha: tr.a.alpha, shadow: !lying && tr.a.y == null });
}
function drawProp(ctx, p, pr, t) {
  const sc = p.scene, at = timeOf(pr.at, sc, 0); if (t < at) return; const lt = t - at;
  const z = num(pr.z, 0), s = BASE_H * (1 - z * .38) * num(pr.scale, 1);
  let x = num(pr.x, .5) * W, y = pr.y != null ? pr.y * H : GROUND - z * 150, k = 1, rot = 0, alpha = 1;
  const an = pr.anim || (pr.at != null ? 'pop' : null);
  if (an === 'pop') k = EASE.back(clamp(lt / .3)); else if (an === 'drop') y -= (1 - EASE.bounce(clamp(lt / .7))) * 700; else if (an === 'grow') k = EASE.out(clamp(lt / 1.2)); else if (an === 'fade') alpha = clamp(lt / .4); else if (an === 'spin') rot = lt * 2; else if (an === 'float') y += Math.sin(lt * 2) * 12; else if (an === 'slide') x += (1 - EASE.out(clamp(lt / .6))) * (pr.from === 'right' ? 1 : -1) * -900;
  if (pr.to) { const d = num(pr.dur, 1); const e = EASE.inOut(clamp(lt / d)); x = lerp(x, num(pr.to.x, pr.x) * W, e); if (pr.to.y != null) y = lerp(y, pr.to.y * H, e); }
  if (pr.until != null && t > timeOf(pr.until, sc)) { const o = clamp(1 - (t - timeOf(pr.until, sc)) / .3); if (o <= 0) return; alpha *= o; }
  const opts = Object.assign({}, pr); if (pr.count) { const c = pr.count; const ct = clamp((t - timeOf(c.at, sc, 0)) / num(c.dur, 2)); opts.n = Math.round(lerp(num(c.from, 1), num(c.to, 10), EASE.out(ct))); }
  const fn = WIS.Props.P[pr.type]; if (!fn) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); ctx.scale(s * k, s * k); if (rot) ctx.rotate(rot); if (pr.flip) ctx.scale(-1, 1);
  if (pr.shadow !== false && pr.y == null) { ellipse(ctx, 0, .004, .25, .03); ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fill(); }
  fn(ctx, opts, t); ctx.restore();
}
function drawWorld(ctx, p, t) {
  const cam = cameraAt(p, t); p._cam = cam; p._t = t;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  applyCam(ctx, cam, .85); const b = p.bg; ctx.drawImage(b.canvas, b.x, b.y, b.w, b.h);
  applyCam(ctx, cam, 1);
  // back to front: props and actors sorted by depth (z), props first at equal depth
  const items = [];
  (p.scene.props || []).forEach(pr => items.push({ z: num(pr.z, 0) + (pr.front ? -.5 : 0) + .001, dz: num(pr.z, 0), fn: c => drawProp(c, p, pr, t) }));
  p.tracks.forEach(tr => items.push({ z: tr.z, dz: tr.z, fn: c => drawActor(c, p, tr, t) }));
  items.sort((a, b) => b.z - a.z);
  // depth of field: things far back (z >= .4) and right in front of the lens (z <= -.4) are drawn soft, like a real lens
  const dof = num(p.scene.dof, num((p.story.config || {}).dof, 5));
  const far = dof > 0 ? items.filter(it => it.dz >= .4) : [], fg = dof > 0 ? items.filter(it => it.dz <= -.4) : [];
  const mid = items.filter(it => !far.includes(it) && !fg.includes(it));
  const soft = (list, px) => { if (!list.length) return; const L = layer(); L.ctx.setTransform(1, 0, 0, 1, 0, 0); L.ctx.clearRect(0, 0, W, H); applyCam(L.ctx, cam, 1); list.forEach(it => it.fn(L.ctx)); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.filter = `blur(${px.toFixed(1)}px)`; ctx.drawImage(L.canvas, 0, 0); ctx.filter = 'none'; ctx.restore(); applyCam(ctx, cam, 1); };
  soft(far, dof * Math.sqrt(cam.zoom));
  mid.forEach(it => it.fn(ctx));
  soft(fg, dof * 2.4 * Math.sqrt(cam.zoom));
  drawFX(ctx, p, t);
}
let LAYER = null;
function layer() { if (!LAYER) { const c = makeCanvas(W, H); LAYER = { canvas: c, ctx: c.getContext('2d') }; } return LAYER; }
// keep a thing drawn near a head inside the picture: world point -> screen, clamped to the frame, -> world point
function onScreen(p, wx, wy, r) {
  const cam = p._cam; if (!cam) return [wx, wy]; const z = cam.zoom, rr = r * z;
  const sx = W / 2 + (wx - cam.x) * z, sy = H / 2 + (wy - cam.y) * z;
  let nx = clamp(sx, rr + 40, W - rr - 40), ny = clamp(sy, rr + 40, H - rr - 230);
  if (sy < rr + 40) nx = clamp(sx + (sx < W / 2 ? 1 : 1) * rr * 1.4, rr + 40, W - rr - 40);   // no room above: move beside the head
  return [cam.x + (nx - W / 2) / z, cam.y + (ny - H / 2) / z];
}
// ---------- fx: particles and pops in world space (around a target actor when given) ----------
function targetPos(p, key, t) { const tr = p.tracks.find(x => x.key === key); if (!tr) return null; const st = stateAt(tr, t, p.scene); return { x: st.x * W, y: tr.gy, s: tr.s, head: tr.gy - tr.s * .8 }; }
const FX = {
  shake: () => { }, punch: () => { },
  flash: (c, f, lt) => { if (lt > .35) return; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = `rgba(255,255,255,${(1 - lt / .35) * .85})`; c.fillRect(0, 0, W, H); c.restore(); },
  confetti: (c, f, lt) => { const R = rng(5), cols = ['#ff5a4f', '#ffd23f', '#5ee35a', '#5aa9ff', '#c86bff']; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < 120; i++) { const x = R() * W, y = -40 + (lt * (180 + R() * 220) + R() * 600) % (H + 80), a = lt * 6 + i; c.save(); c.translate(x + Math.sin(a) * 20, y); c.rotate(a); c.fillStyle = cols[i % 5]; c.fillRect(-9, -5, 18, 10); c.restore(); } c.restore(); },
  money_rain: (c, f, lt) => { const R = rng(8); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < 40; i++) { const x = R() * W, y = -80 + (lt * (160 + R() * 160) + R() * 900) % (H + 160), a = Math.sin(lt * 3 + i) * .6; c.save(); c.translate(x, y); c.rotate(a); rrect(c, -50, -25, 100, 50, 6); fillStroke(c, '#6dbb63', 4, '#1b1b1f'); text(c, '$', 0, 2, 34, '#2f6b2a', null, 0, 'Poppins', 700); c.restore(); } c.restore(); },
  rain: (c, f, lt) => { const R = rng(2); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.strokeStyle = 'rgba(200,220,255,.55)'; c.lineWidth = 3; for (let i = 0; i < 220; i++) { const x = R() * (W + 200), y = (lt * 1400 + R() * H) % H; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 12, y + 40); c.stroke(); } c.restore(); },
  snow: (c, f, lt) => { const R = rng(3); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 160; i++) { const x = (R() * W + Math.sin(lt + i) * 30), y = (lt * (60 + R() * 60) + R() * H) % H; circle(c, x, y, 2 + R() * 4); c.fill(); } c.restore(); },
  sparkles: (c, f, lt, p, t) => { const tp = f.target ? targetPos(p, f.target, t) : { x: W / 2, y: 700, s: 400, head: 400 }; if (!tp) return; const R = rng(6); for (let i = 0; i < 9; i++) { const a = R() * TAU, d = tp.s * (.25 + R() * .3), k = ((lt * 1.3 + R()) % 1); const x = tp.x + Math.cos(a) * d, y = tp.head + Math.sin(a) * d * .8; const r = 18 * Math.sin(k * Math.PI); if (r > 1) { c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fillStyle = '#fff6b0'; c.fill(); } } },
  hearts: (c, f, lt, p, t) => { const tp = f.target ? targetPos(p, f.target, t) : null; if (!tp) return; for (let i = 0; i < 5; i++) { const k = ((lt * .7 + i / 5) % 1); c.save(); c.globalAlpha = Math.sin(k * Math.PI); c.translate(tp.x + Math.sin(i * 2 + lt) * tp.s * .2, tp.head - k * tp.s * .5); c.scale(tp.s * .05, tp.s * .05); WIS.ICON.heart(c, 0); c.restore(); } },
  zzz: (c, f, lt, p, t) => { const tp = f.target ? targetPos(p, f.target, t) : null; if (!tp) return; const q = onScreen(p, tp.x + tp.s * (f.dx != null ? f.dx : .15), tp.head - tp.s * .2 + (f.dy || 0) * tp.s, tp.s * .14); c.save(); c.translate(q[0], q[1] + tp.s * .1); c.scale(tp.s / 500, tp.s / 500); WIS.ICON.zzz(c, lt); c.restore(); },
  sweat: (c, f, lt, p, t) => { const tp = f.target ? targetPos(p, f.target, t) : null; if (!tp) return; for (let i = 0; i < 3; i++) { const k = ((lt * 1.6 + i / 3) % 1); const side = i % 2 ? 1 : -1; const x = tp.x + side * tp.s * (.15 + k * .12), y = tp.head - tp.s * .12 + k * tp.s * .1; c.save(); c.globalAlpha = 1 - k; c.translate(x, y); c.scale(tp.s / 500, tp.s / 500); c.beginPath(); c.moveTo(0, -18); c.quadraticCurveTo(12, 0, 0, 8); c.quadraticCurveTo(-12, 0, 0, -18); c.fillStyle = '#8fd8ff'; c.fill(); c.restore(); } },
  question: (c, f, lt, p, t) => { const tp = f.target ? targetPos(p, f.target, t) : null; if (!tp) return; const k = EASE.back(clamp(lt / .3)); c.save(); const q = onScreen(p, tp.x + tp.s * .22, tp.head - tp.s * .3, tp.s * .17); c.translate(q[0], q[1] + Math.sin(lt * 3) * 6); c.scale(k * tp.s / 600, k * tp.s / 600); WIS.ICON.question(c); c.restore(); },
  exclaim: (c, f, lt, p, t) => { const tp = f.target ? targetPos(p, f.target, t) : null; if (!tp) return; const k = EASE.back(clamp(lt / .25)); c.save(); const q = onScreen(p, tp.x + tp.s * .22, tp.head - tp.s * .3, tp.s * .17); c.translate(q[0], q[1]); c.scale(k * tp.s / 600, k * tp.s / 600); WIS.ICON.exclaim(c); c.restore(); },
  idea: (c, f, lt, p, t) => { const tp = f.target ? targetPos(p, f.target, t) : null; if (!tp) return; const k = EASE.back(clamp(lt / .3)); c.save(); const q = onScreen(p, tp.x, tp.head - tp.s * .38, tp.s * .19); c.translate(q[0], q[1]); c.scale(k * tp.s / 700, k * tp.s / 700); WIS.ICON.idea(c); c.restore(); },
  anger: (c, f, lt, p, t) => { const tp = f.target ? targetPos(p, f.target, t) : null; if (!tp) return; const k = 1 + Math.sin(lt * 12) * .1; c.save(); const q = onScreen(p, tp.x + tp.s * .17, tp.head - tp.s * .17, tp.s * .06); c.translate(q[0], q[1]); c.scale(k * tp.s / 500, k * tp.s / 500); for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2); c.beginPath(); c.moveTo(6, 6); c.quadraticCurveTo(18, 6, 22, 22); c.lineWidth = 7; c.strokeStyle = '#ff3b3b'; c.lineCap = 'round'; c.stroke(); c.restore(); } c.restore(); },
  puff: (c, f, lt, p, t) => { const tp = f.target ? targetPos(p, f.target, t) : { x: (f.x || .5) * W, y: GROUND, s: 400 }; if (!tp || lt > .8) return; for (let i = 0; i < 5; i++) puff(c, tp.x + (i - 2) * tp.s * .12 * (1 + lt), tp.y - tp.s * .05 - lt * 40, tp.s * .1 * (1 + lt), '#efe9df', i + 1, 1 - lt / .8); },
  flood: (c, f, lt) => {   // water rising over the bottom of the frame: level 0-1 of the frame height, rise = seconds to fill
    const lv = num(f.level, .22) * (f.rise ? EASE.out(clamp(lt / num(f.rise, 3))) : clamp(lt / .4)); if (lv <= 0) return; const top = H * (1 - lv);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); const g = c.createLinearGradient(0, top, 0, H); g.addColorStop(0, 'rgba(70,150,210,.62)'); g.addColorStop(1, 'rgba(18,60,110,.82)');
    c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 20) c.lineTo(x, top + Math.sin(x * .012 + lt * 2.4) * 9 + Math.sin(x * .031 - lt * 1.7) * 4); c.lineTo(W, H); c.closePath(); c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(230,245,255,.75)'; c.lineWidth = 5; c.beginPath(); for (let x = 0; x <= W; x += 20) { const y = top + Math.sin(x * .012 + lt * 2.4) * 9 + Math.sin(x * .031 - lt * 1.7) * 4; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
    c.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 26; i++) { const x = (i * 211 + lt * 40 * (i % 3 + 1)) % W, y = top + 30 + ((i * 97) % 100) / 100 * (H - top - 40); c.fillRect(x, y, 40 + (i % 4) * 20, 4); }
    c.restore(); },
  speedlines: (c, f, lt) => { if (lt > num(f.dur, 1)) return; const R = rng(4); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 5; for (let i = 0; i < 40; i++) { const a = R() * TAU, r0 = 420 + R() * 200 + (lt * 900) % 200; c.beginPath(); c.moveTo(960 + Math.cos(a) * r0, 540 + Math.sin(a) * r0); c.lineTo(960 + Math.cos(a) * (r0 + 300), 540 + Math.sin(a) * (r0 + 300)); c.stroke(); } c.restore(); },
  glow: (c, f, lt, p, t) => { const tp = f.target ? targetPos(p, f.target, t) : null; if (!tp) return; const g = c.createRadialGradient(tp.x, tp.y - tp.s * .5, tp.s * .1, tp.x, tp.y - tp.s * .5, tp.s * .9); g.addColorStop(0, rgba(f.col || '#fff6b0', .55)); g.addColorStop(1, rgba(f.col || '#fff6b0', 0)); c.fillStyle = g; c.fillRect(tp.x - tp.s, tp.y - tp.s * 1.5, tp.s * 2, tp.s * 2); },
};
function drawFX(ctx, p, t) {
  (p.scene.fx || []).forEach(f => { const at = timeOf(f.at, p.scene, 0), lt = t - at; if (lt < 0) return; if (f.until != null && t > timeOf(f.until, p.scene)) return; const fn = FX[f.type]; if (fn) { ctx.save(); fn(ctx, f, lt, p, t); ctx.restore(); } });
}
function drawOverlays(ctx, p, t) {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  (p.scene.overlays || []).forEach(o => { const at = timeOf(o.at, p.scene, 0); if (t < at) return; let alpha = 1; if (o.until != null) { const u = timeOf(o.until, p.scene); if (t > u + .25) return; if (t > u) alpha = 1 - (t - u) / .25; } const fn = WIS.OV[o.type]; if (!fn) return; ctx.save(); ctx.globalAlpha = alpha; fn(ctx, o, t - at, p.scene, p); ctx.restore(); });
  ctx.restore();
}
// where an actor is on screen (for labels, icons and QC)
function screenOf(p, key, t) {
  const tr = p.tracks.find(x => x.key === key); if (!tr) return null; const cam = p._cam || cameraAt(p, t); const st = stateAt(tr, t, p.scene);
  const wx = st.x * W, lying = A.LYING.has(st.act); const top = tr.gy - tr.s * (lying ? .3 : .96), head = tr.gy - tr.s * (lying ? .2 : .8);
  const tx = v => W / 2 + (v - cam.x) * cam.zoom, ty = v => H / 2 + (v - cam.y) * cam.zoom;
  return { x: tx(wx), headTop: ty(top), head: [tx(wx), ty(head)], scale: tr.s * cam.zoom / BASE_H, feet: ty(tr.gy) };
}
function probe(p, t) {
  const actors = p.tracks.filter(tr => !tr.extra).map(tr => { const s = screenOf(p, tr.key, t); return { key: tr.key, head: s.head, headTop: s.headTop, scale: s.scale, onScreen: s.x > -40 && s.x < W + 40 && s.head[1] > -60 && s.head[1] < H + 60 }; });
  return { actors, cam: p._cam };
}
WIS.Director = { prepare, drawWorld, drawFX, drawOverlays, probe, screenOf, timeOf, cameraAt, FX, SHOT, MOVE, BASE_H, GROUND };
WIS.FXNames = Object.keys(FX);
})();
