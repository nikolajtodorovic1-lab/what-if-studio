// What If Studio — actions: every action is a pose that changes over time. pose(t, a) -> { aL, aR, lL, lR, lean, dy, head, rot, walk, face?, hold? }
// Arm/leg angles: [shoulder (0 = straight down, + = away from the body), elbow (+ = further out, - = folds in/up)].
// { ik: [x, y] } puts the hand at a point in body units (x right, y down, feet at 0, head centre at -0.80).
'use strict';
(function () {
const S = Math.sin, PI = Math.PI;
const breathe = t => S(t * 2.1) * .004;
const legsStand = (t, k = 1) => ({ lL: [.07, 0], lR: [.07, 0] });
const walkLegs = (t, sp = 8, amp = .5) => ({ lL: [S(t * sp) * amp, -Math.max(0, S(t * sp + 1.2)) * .8], lR: [-S(t * sp) * amp, -Math.max(0, -S(t * sp + 1.2)) * .8] });
const walkArms = (t, sp = 8, amp = .5) => ({ aL: [-S(t * sp) * amp, -.35], aR: [S(t * sp) * amp, -.35] });
const sit = { lL: [1.5, -1.5], lR: [1.42, -1.42], legMode: 'dir', dy: .185 };
const P = (o) => o;

const A = {
  idle: (t) => P({ aL: [.13 + S(t * 1.3) * .015, -.1], aR: [.13 + S(t * 1.1 + 1) * .015, -.1], ...legsStand(t), dy: breathe(t) }),
  stand: (t) => A.idle(t),
  talk: (t) => P({ aL: [.16 + S(t * 2.3) * .04, -.18], aR: { ik: [.23 + S(t * 3.1) * .025, -.6 + S(t * 4.2) * .04] }, ...legsStand(t), dy: breathe(t), head: S(t * 2.7) * .04 }),
  explain: (t) => P({ aL: { ik: [-.23 + S(t * 2.6 + 1) * .025, -.6 + S(t * 3.4) * .04] }, aR: { ik: [.24 + S(t * 3.1) * .025, -.62 + S(t * 4.2) * .04] }, ...legsStand(t), dy: breathe(t), head: S(t * 2.2) * .04 }),
  point: (t, a) => { const r = (a.dir || 1) >= 0; const arm = [1.42 + S(t * 2) * .02, -.05]; return P({ [r ? 'aR' : 'aL']: arm, [r ? 'aL' : 'aR']: [.15, -.1], ...legsStand(t), dy: breathe(t) }); },
  point_up: (t) => P({ aR: [2.75, .05], aL: [.15, -.1], ...legsStand(t), dy: breathe(t), face: { look: [.3, -.8] } }),
  present: (t, a) => { const r = (a.dir || 1) >= 0; return P({ [r ? 'aR' : 'aL']: [1.05, -.35], [r ? 'aL' : 'aR']: [.15, -.1], ...legsStand(t), dy: breathe(t) }); },
  wave: (t) => P({ aR: [2.45, .35 + S(t * 11) * .35], aL: [.14, -.1], ...legsStand(t), dy: breathe(t) }),
  think: (t) => P({ aR: { ik: [.03, -.655] }, aL: { ik: [.06, -.5] }, ...legsStand(t), head: .07 + S(t * 1.2) * .02, dy: breathe(t), face: { look: [.5, -.75] } }),
  scratch_head: (t) => P({ aR: { ik: [.13, -.93 + S(t * 14) * .012] }, aL: [.13, -.1], ...legsStand(t), head: -.06, face: { expr: 'confused' } }),
  shrug: (t) => P({ aL: { ik: [-.27, -.58] }, aR: { ik: [.27, -.58] }, ...legsStand(t), dy: -.01 + breathe(t), head: .1 }),
  cheer: (t) => P({ aL: [2.65 + S(t * 9) * .12, .25], aR: [2.65 - S(t * 9) * .12, .25], ...legsStand(t), dy: -Math.abs(S(t * 6.5)) * .05, face: { expr: 'excited' } }),
  celebrate: (t) => A.cheer(t),
  clap: (t) => { const k = (S(t * 16) + 1) / 2; return P({ aL: { ik: [-.01 - k * .07, -.55] }, aR: { ik: [.01 + k * .07, -.55] }, ...legsStand(t), face: { expr: 'happy' } }); },
  shocked: (t, a) => P({ aL: [1.05, -.5], aR: [1.05, -.5], ...legsStand(t), lean: -(a.dir || 0) * .05 - .0, dy: -Math.max(0, S(Math.min(t, .3) / .3 * PI)) * .04, face: { expr: 'shocked' } }),
  surprised: (t, a) => A.shocked(t, a),
  panic: (t) => P({ aL: { ik: [-.13, -.9] }, aR: { ik: [.13, -.9] }, ...legsStand(t), lean: S(t * 22) * .025, face: { expr: 'terrified' } }),
  facepalm: (t) => P({ aR: { ik: [.02, -.8] }, aL: [.12, -.1], ...legsStand(t), head: .14, face: { expr: 'tired' } }),
  sad: (t, a) => P({ aL: [.04, -.05], aR: [.04, -.05], ...legsStand(t), lean: (a.dir || 0) * .04, head: .13, dy: .01 + breathe(t) * .5, face: { expr: 'sad', look: [0, .6] } }),
  cry: (t) => P({ aL: { ik: [-.06, -.79] }, aR: { ik: [.06, -.79] }, ...legsStand(t), head: .1, dy: .01 + Math.abs(S(t * 9)) * .006, face: { expr: 'cry' } }),
  angry: (t) => P({ aL: [.38, -.6], aR: [.38, -.6], ...legsStand(t), lean: S(t * 25) * .012, face: { expr: 'angry' } }),
  scared: (t) => P({ aL: { ik: [-.08, -.74] }, aR: { ik: [.1, -.72] }, lL: [.25, -.4], lR: [.25, -.4], dy: .04, lean: S(t * 20) * .015, face: { expr: 'scared' } }),
  cower: (t) => A.scared(t),
  sick: (t, a) => P({ aR: { ik: [.03, -.45] }, aL: { ik: [-.02, -.47] }, ...legsStand(t), lean: (a.dir || 0) * .06 + S(t * 1.5) * .02, head: .1, face: { expr: 'sick' } }),
  cough: (t) => { const k = Math.max(0, S(t * 7)); return P({ aR: { ik: [.04, -.72] }, aL: [.1, -.1], ...legsStand(t), lean: k * .06, head: k * .12, face: { expr: 'pain' } }); },
  tired: (t, a) => P({ aL: [.03, -.03], aR: [.03, -.03], lL: [.1, -.1], lR: [.1, -.1], dy: .02, lean: (a.dir || 0) * .05, head: .18 + S(t * .8) * .03, face: { expr: 'tired' } }),
  yawn: (t) => P({ aL: [2.6, .3], aR: [2.6, .3], ...legsStand(t), head: -.1, face: { eyes: 'closed', mouth: 'o' } }),
  stretch: (t) => A.yawn(t),
  look: (t, a) => P({ aR: { ik: [.11 + (a.dir || 0) * .02, -.86] }, aL: [.13, -.1], ...legsStand(t), face: { look: [a.dir || .6, 0] } }),
  gather: (t) => { const k = (S(t * 2.6) + 1) / 2; return P({ aR: { ik: [.3 + k * .06, -.12 - k * .1] }, aL: { ik: [.02, -.42] }, lL: [1.25, -2.1], lR: [1.05, -1.95], legMode: 'dir', dy: .2, lean: .22, head: .18, face: { look: [.6, .8] }, hold: { type: 'sticks', hand: 'L' } }); },
  scoop: (t) => { const k = clamp((S(t * 1.8) + 1) / 1.3); return P({ aR: { ik: [lerp(.3, .1, k), lerp(-.08, -.6, k)] }, aL: { ik: [lerp(.26, .08, k), lerp(-.08, -.6, k)] }, lL: [1.25, -2.1], lR: [1.05, -1.95], legMode: 'dir', dy: .2, lean: .15 * (1 - k), head: -k * .1 + .1 }); },
  pour: (t) => P({ aR: { ik: [-.18, -.74] }, aL: [1.35, -.05], ...legsStand(t), dy: breathe(t), head: .1, face: { look: [.7, .3] }, hold: { type: 'fuel', hand: 'R' } }),
  light: (t) => P({ aR: { ik: [.3, -.18] }, aL: { ik: [.22, -.22] }, lL: [1.25, -2.1], lR: [1.05, -1.95], legMode: 'dir', dy: .2, lean: .2, head: .2, face: { look: [.6, .9] }, hold: { type: 'lighter', hand: 'R' } }),
  search: (t, a) => P({ aR: { ik: [.11, -.86] }, aL: [.13, -.1], ...legsStand(t), head: S(t * 1.3) * .12, face: { look: [S(t * 1.3) * .9, 0] } }),
  count: (t) => P({ aR: [2.25, .25], aL: [.13, -.1], ...legsStand(t), dy: breathe(t) }),
  hands_hips: (t) => P({ aL: { ik: [-.12, -.39] }, aR: { ik: [.12, -.39] }, ...legsStand(t), dy: breathe(t), face: { expr: 'proud' } }),
  proud: (t) => A.hands_hips(t),
  arms_crossed: (t) => P({ aL: { ik: [.07, -.52] }, aR: { ik: [-.07, -.5] }, ...legsStand(t), dy: breathe(t) }),
  pray: (t) => P({ aL: { ik: [-.005, -.6] }, aR: { ik: [.005, -.6] }, ...legsStand(t), head: .08, face: { eyes: 'closed' } }),
  hug: (t) => P({ aL: { ik: [-.2, -.55] }, aR: { ik: [.2, -.55] }, ...legsStand(t), face: { expr: 'laughing' } }),
  walk: (t, a) => P({ ...walkArms(t), ...walkLegs(t), dy: -Math.abs(S(t * 8)) * .012, walk: true }),
  run: (t, a) => P({ aL: [-S(t * 13) * .9, -1.5], aR: [S(t * 13) * .9, -1.5], ...walkLegs(t, 13, .8), dy: -Math.abs(S(t * 13)) * .03, lean: (a.dir || 1) * .12, walk: true }),
  jump: (t) => P({ aL: [2.3, .3], aR: [2.3, .3], lL: [.15, -.5 * Math.abs(S(t * 5))], lR: [.15, -.5 * Math.abs(S(t * 5))], dy: -Math.abs(S(t * 5)) * .16, face: { expr: 'excited' } }),
  dance: (t) => P({ aL: [1.2 + S(t * 7) * .9, -.8 + S(t * 7) * .6], aR: [1.2 - S(t * 7) * .9, -.8 - S(t * 7) * .6], lL: [.15 + S(t * 7) * .15, -.15], lR: [.15 - S(t * 7) * .15, -.15], lean: S(t * 7) * .07, dy: -Math.abs(S(t * 7)) * .02, face: { expr: 'laughing' } }),
  exercise: (t) => { const k = (S(t * 7) + 1) / 2; return P({ aL: [.2 + k * 2.6, .1], aR: [.2 + k * 2.6, .1], lL: [.07 + k * .3, 0], lR: [.07 + k * .3, 0], dy: -k * .03, face: { expr: 'determined' } }); },
  lift: (t) => { const k = (S(t * 3) + 1) / 2; return P({ aL: [1.3 + k * 1.4, -1.6 + k * 1.6], aR: [1.3 + k * 1.4, -1.6 + k * 1.6], lL: [.18, -.1], lR: [.18, -.1], face: { expr: 'pain' }, hold: { type: 'barbell', hand: 'both' } }); },
  nod: (t) => P({ ...A.idle(t), head: Math.max(0, S(t * 7)) * .14, face: { expr: 'happy' } }),
  shake_head: (t) => P({ ...A.idle(t), head: S(t * 9) * .12, face: { look: [S(t * 9) * .8, 0] } }),
  fall: (t, a) => { const k = EASE.in(clamp(t / .45)); return P({ aL: [1.5 + k, -.5], aR: [1.5 + k, -.5], lL: [.3, -.2], lR: [-.1, -.2], rot: -(a.dir || 1) * k * PI / 2, dy: k * .02, face: { expr: k > .9 ? 'dizzy' : 'shocked' } }); },
  faint: (t, a) => A.fall(t, a),
  dizzy: (t) => P({ ...A.idle(t), lean: S(t * 3) * .08, head: S(t * 3 + 1) * .12, face: { expr: 'dizzy' } }),
  float: (t) => P({ aL: [1.3 + S(t * 1.1) * .25, -.4], aR: [1.3 + S(t * 1.3 + 1) * .25, -.4], lL: [.35 + S(t * .9) * .15, -.3], lR: [.3 + S(t * 1.2) * .15, -.4], rot: S(t * .45) * .35, dy: S(t * .9) * .03 }),
  swim: (t, a) => P({ aL: [PI * .5 + S(t * 6) * 1.3, -.2], aR: [PI * .5 - S(t * 6) * 1.3, -.2], lL: [S(t * 9) * .3, 0], lR: [-S(t * 9) * .3, 0], rot: -(a.dir || 1) * PI / 2 * .9, walk: true }),
  // seated / lying
  sit: (t) => P({ aL: { ik: [-.13, -.37] }, aR: { ik: [.13, -.37] }, ...sit, dy: sit.dy + breathe(t) }),
  sit_talk: (t) => P({ ...A.talk(t), ...sit }),
  sit_think: (t) => P({ ...A.think(t), ...sit }),
  sit_sad: (t, a) => P({ ...A.sad(t, a), ...sit, lean: (a.dir || 0) * .08 }),
  sit_type: (t) => P({ aL: { ik: [-.05 + S(t * 13) * .01, -.43]  }, aR: { ik: [.14 + S(t * 11 + 1) * .01, -.43] }, ...sit, face: { look: [.4, .5] } }),
  type: (t) => A.sit_type(t),
  sit_read: (t) => P({ ...A.read(t), ...sit }),
  sit_phone: (t) => P({ ...A.phone(t), ...sit }),
  sit_eat: (t) => P({ ...A.eat(t), ...sit }),
  drive: (t) => P({ aL: { ik: [.1, -.5 + S(t * 1.5) * .01] }, aR: { ik: [.2, -.52 - S(t * 1.5) * .01] }, ...sit, face: { look: [.8, 0] } }),
  lie: (t, a) => P({ aL: [.15, -.05], aR: [.15, -.05], lL: [.03, 0], lR: [.03, 0], rot: -(a.dir || 1) * PI / 2, dy: breathe(t) * 2 }),
  sleep: (t, a) => P({ ...A.lie(t, a), face: { expr: 'sleeping' } }),
  lie_sick: (t, a) => P({ ...A.lie(t, a), face: { expr: 'sick' } }),
  // hands busy
  read: (t) => P({ aL: { ik: [-.07, -.47] }, aR: { ik: [.07, -.47] }, ...legsStand(t), head: .05, dy: breathe(t), face: { look: [.2, .7] }, hold: { type: 'book', hand: 'R' } }),
  phone: (t) => P({ aR: { ik: [.06, -.56] }, aL: [.12, -.1], ...legsStand(t), head: .07, dy: breathe(t), face: { look: [.2, .8] }, hold: { type: 'phone', hand: 'R' } }),
  call: (t) => P({ aR: { ik: [.16, -.8] }, aL: [.13, -.1], ...legsStand(t), dy: breathe(t), hold: { type: 'phone', hand: 'R', ear: true }, talk: true }),
  eat: (t) => { const k = (S(t * 4) + 1) / 2; return P({ aR: { ik: [lerp(.15, .06, k), lerp(-.5, -.66, k)] }, aL: [.12, -.1], ...legsStand(t), face: { mouth: k > .7 ? 'o' : 'smile_s' }, hold: { type: 'burger', hand: 'R' } }); },
  drink: (t) => { const k = clamp((S(t * 1.6) + 1) / 1.4); return P({ aR: { ik: [lerp(.15, .07, k), lerp(-.5, -.645, k)] }, aL: [.12, -.1], ...legsStand(t), head: -k * .1, hold: { type: 'cup', hand: 'R' } }); },
  write: (t) => P({ aR: { ik: [.12 + S(t * 9) * .02, -.44 + S(t * 13) * .008] }, aL: { ik: [-.04, -.44] }, ...legsStand(t), head: .1, face: { look: [.3, .8] }, hold: { type: 'pen', hand: 'R' } }),
  hold: (t) => P({ aL: { ik: [-.1, -.5] }, aR: { ik: [.1, -.5] }, ...legsStand(t), dy: breathe(t) }),
  hold_up: (t) => P({ aR: [2.6, .1], aL: [.13, -.1], ...legsStand(t), dy: breathe(t), face: { expr: 'proud' } }),
  give: (t, a) => { const r = (a.dir || 1) >= 0; return P({ [r ? 'aR' : 'aL']: [1.25, -.2], [r ? 'aL' : 'aR']: [.13, -.1], ...legsStand(t), dy: breathe(t) }); },
  carry: (t) => P({ aL: { ik: [-.11, -.55] }, aR: { ik: [.11, -.55] }, ...walkLegs(t, 6, .35), walk: true, legMode: 'dir', armMode: 'side', dy: -Math.abs(S(t * 6)) * .01 }),
  push: (t, a) => P({ aL: [1.45, -.1], aR: [1.45, -.1], armMode: 'dir', lL: [.4, -.1], lR: [-.25, -.05], legMode: 'dir', lean: (a.dir || 1) * .15, face: { expr: 'pain' } }),
  throw: (t, a) => { const k = clamp(t / .5); return P({ aR: [lerp(-1.2, 1.9, EASE.out(k)), -.3], aL: [.6, -.3], armMode: 'dir', ...legsStand(t), lean: (a.dir || 1) * lerp(-.05, .1, k) }); },
  shoot: (t, a) => P({ aR: [1.5, 0], aL: [1.45, -.05], armMode: 'dir', ...legsStand(t), face: { expr: 'determined' } }),
  sneak: (t, a) => P({ aL: [.9, -1.6], aR: [1.1, -1.7], armMode: 'dir', ...walkLegs(t, 4, .35), legMode: 'dir', dy: .03, lean: (a.dir || 1) * .08, face: { expr: 'suspicious' } }),
};
// what a hand-held pose wants to hold by default (overridden by the actor's own "hold")
const NAMES = Object.keys(A);
const SEATED = new Set(['sit', 'sit_talk', 'sit_think', 'sit_sad', 'sit_type', 'type', 'sit_read', 'sit_phone', 'sit_eat', 'drive']);
const LYING = new Set(['lie', 'sleep', 'lie_sick']);
const MOVING = new Set(['walk', 'run', 'carry', 'sneak', 'swim']);

// resolve ik limbs into angles so two poses can be blended
function resolve(p, dir) {
  const out = Object.assign({}, p); const fdir = dir || 1;
  const armMode = p.armMode || (p.walk ? 'dir' : 'side');
  for (const [k, side] of [['aL', -1], ['aR', 1]]) {
    const v = p[k]; if (!v) { out[k] = [.13, -.1]; continue; }
    if (v.ik) { const sd = armMode === 'dir' ? fdir : side; out[k] = WIS.Stick.ik(sd, side * WIS.Stick.SH[0], WIS.Stick.SH[1], v.ik[0], v.ik[1], WIS.Stick.UA, WIS.Stick.FA, v.bend || 0); }
  }
  out.lL = p.lL || [.07, 0]; out.lR = p.lR || [.07, 0];
  return out;
}
function blend(a, b, k) {
  if (k >= 1) return b; if (k <= 0) return a;
  const o = Object.assign({}, b);
  for (const key of ['aL', 'aR', 'lL', 'lR']) o[key] = [lerp(a[key][0], b[key][0], k), lerp(a[key][1], b[key][1], k)];
  for (const key of ['lean', 'dy', 'head', 'rot']) o[key] = lerp(a[key] || 0, b[key] || 0, k);
  if ((a.armMode || (a.walk ? 'dir' : 'side')) !== (b.armMode || (b.walk ? 'dir' : 'side')) && k < .5) { o.armMode = a.armMode || (a.walk ? 'dir' : 'side'); }
  if ((a.legMode || (a.walk ? 'dir' : 'side')) !== (b.legMode || (b.walk ? 'dir' : 'side')) && k < .5) { o.legMode = a.legMode || (a.walk ? 'dir' : 'side'); }
  return o;
}
WIS.Actions = { A, names: NAMES, resolve, blend, SEATED, LYING, MOVING };
})();
