/* GPT「白龙娘」— Nano Banana 3 build (2026-12-12), after 大肥鱼's (deepseek_nb3_20261210_v01).
 * Same skeleton, springs, wings, tail, legs and sitting/lying sprites as the published GPT rig; the single head layer is
 * replaced by parts cut from NB3 sheets (back hair, horns, elf ears, bare head, eye whites, irises clipped to them,
 * lashes, brows, mouths, front hair, knot ornament with its tassel, ahoge), the torso is the armless NB3 torso, and every
 * standing action is an arm layer, so the live face keeps blinking, looking and making faces during actions.
 * Face slots and arm slots are winner-take-all weights (> 0.5 shows that drawing; hard switch, never a dissolve).
 */
(function (g) {
  'use strict';
  const { chainWeights, mix, sstep, clamp, lerp } = g.PetEngine;
  const D2R = Math.PI / 180;
  const TURN = g.NB3_TURN || { yaw: 0.28, pitch: 0.22, pitchPos: 0.11, back: 0.45, ear: 0.85, horn: 0.8, front: 1.18, orn: 0.7, ahoge: 0.9, feat: 1.06 };

  // ---- landmarks (model units) ----------------------------------------------------------------
  const HEAD_C = [503, 338], HEAD_R = [250, 222];
  const HAIR_X = [212, 330, 500, 668, 786], HAIR_Y = [548, 652, 756, 866];
  const TAIL = [[562, 696], [600, 780], [660, 850], [740, 870], [790, 830], [802, 780], [800, 738]];
  const AHOGE = [[482, 164], [474, 114], [552, 104]];
  const WING_L = [[412, 602], [300, 600], [150, 716]], WING_R = [[598, 602], [706, 600], [852, 716]];
  const TASSEL = [[668, 400], [668, 450], [668, 510]];

  const bones = [
    { name: 'root', px: 500, py: 905 },
    { name: 'legL', parent: 'root', px: 459, py: 800 }, { name: 'legR', parent: 'root', px: 545, py: 850 },
    { name: 'hip', parent: 'root', px: 500, py: 770 },
    { name: 'skirtL', parent: 'hip', px: 360, py: 700 }, { name: 'skirtC', parent: 'hip', px: 500, py: 720 }, { name: 'skirtR', parent: 'hip', px: 640, py: 700 },
    { name: 'tail0', parent: 'root', px: TAIL[0][0], py: TAIL[0][1] }, { name: 'tail1', parent: 'tail0', px: TAIL[1][0], py: TAIL[1][1] },
    { name: 'tail2', parent: 'tail1', px: TAIL[2][0], py: TAIL[2][1] }, { name: 'tail3', parent: 'tail2', px: TAIL[3][0], py: TAIL[3][1] },
    { name: 'tail4', parent: 'tail3', px: TAIL[4][0], py: TAIL[4][1] }, { name: 'tail5', parent: 'tail4', px: TAIL[5][0], py: TAIL[5][1] },
    { name: 'chest', parent: 'hip', px: 500, py: 660 },
    { name: 'wingL0', parent: 'chest', px: WING_L[0][0], py: WING_L[0][1] }, { name: 'wingL1', parent: 'wingL0', px: WING_L[1][0], py: WING_L[1][1] },
    { name: 'wingR0', parent: 'chest', px: WING_R[0][0], py: WING_R[0][1] }, { name: 'wingR1', parent: 'wingR0', px: WING_R[1][0], py: WING_R[1][1] },
    { name: 'head', parent: 'chest', px: 500, py: 504 },
    { name: 'earL', parent: 'head', px: 350, py: 440 }, { name: 'earR', parent: 'head', px: 652, py: 434 },
    { name: 'tassel0', parent: 'head', px: TASSEL[0][0], py: TASSEL[0][1] }, { name: 'tassel1', parent: 'tassel0', px: TASSEL[1][0], py: TASSEL[1][1] },
    { name: 'ahoge0', parent: 'head', px: AHOGE[0][0], py: AHOGE[0][1] }, { name: 'ahoge1', parent: 'ahoge0', px: AHOGE[1][0], py: AHOGE[1][1] },
  ];
  const springs = [];
  HAIR_X.forEach((x, c) => {
    for (let k = 0; k < 3; k++) {
      bones.push({ name: 'hair' + c + k, parent: k ? 'hair' + c + (k - 1) : 'head', px: x, py: HAIR_Y[k] });
      const outer = (c === 0 || c === 4) ? 1 : (c === 2 ? 0.5 : 0.8);
      springs.push({ bone: 'hair' + c + k, tx: x, ty: HAIR_Y[k + 1], k: (120 - k * 22) / outer, c: 13 - k * 1.5, hang: k === 0 ? 0.7 : 0.3, limit: 0.12 + k * 0.04, wind: 0.35 + k * 0.2 });
    }
  });
  springs.push(
    { bone: 'skirtL', tx: 300, ty: 880, k: 130, c: 11, hang: 0.5, limit: 0.16, wind: 0.3 },
    { bone: 'skirtC', tx: 500, ty: 885, k: 160, c: 12, hang: 0.5, limit: 0.10, wind: 0.15 },
    { bone: 'skirtR', tx: 700, ty: 880, k: 130, c: 11, hang: 0.5, limit: 0.16, wind: 0.3 },
    { bone: 'tail4', tx: TAIL[5][0], ty: TAIL[5][1], k: 220, c: 16, limit: 0.05 },
    { bone: 'tail5', tx: TAIL[6][0], ty: TAIL[6][1], k: 85, c: 6.5, limit: 0.5 },
    { bone: 'earL', tx: 240, ty: 440, k: 300, c: 14, limit: 0.25 },
    { bone: 'earR', tx: 768, ty: 432, k: 300, c: 14, limit: 0.25 },
    { bone: 'tassel0', tx: TASSEL[1][0], ty: TASSEL[1][1], k: 120, c: 6, hang: 0.9, limit: 0.3 },
    { bone: 'tassel1', tx: TASSEL[2][0], ty: TASSEL[2][1], k: 90, c: 5, hang: 0.9, limit: 0.45 },
    { bone: 'ahoge0', tx: AHOGE[1][0], ty: AHOGE[1][1], k: 230, c: 8.5, limit: 0.17 },
    { bone: 'ahoge1', tx: AHOGE[2][0], ty: AHOGE[2][1], k: 170, c: 7, limit: 0.2 },
  );

  // ---- skin weights -----------------------------------------------------------------------------
  const one = n => [[n, 1]];
  function hairBind(x, y) {
    let c = 0; while (c < HAIR_X.length - 2 && x > HAIR_X[c + 1]) c++;
    const u = clamp((x - HAIR_X[c]) / (HAIR_X[c + 1] - HAIR_X[c]), 0, 1), us = u * u * (3 - 2 * u);
    const col = k => chainWeights(HAIR_X[k], y, HAIR_Y.map(v => [HAIR_X[k], v]), [0, 1, 2].map(i => 'hair' + k + i), 'head');
    return mix(col(c), 1 - us, col(c + 1), us);
  }
  function bodyBind(x, y) {
    const up = sstep(735, 610, y);
    const base = [['chest', up], ['hip', 1 - up]];
    const sk = sstep(705, 885, y) * 0.9;
    if (sk <= 0) return base;
    const l = sstep(520, 380, x), r = sstep(480, 620, x), c = Math.max(0, 1 - l - r);
    return mix(base, 1 - sk, [['skirtL', l], ['skirtC', c], ['skirtR', r]], sk);
  }
  const wingBind = (J, a) => (x, y) => { const d = Math.hypot(x - J[0][0], y - J[0][1]), w = sstep(10, 60, d); return mix(one(a), w, one('chest'), 1 - w); };
  const tailBind = (x, y) => chainWeights(x, y, TAIL, ['tail0', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5'], 'root');
  // arm layers: the torso's weights; raised hands and anything at face height go with the head
  function armBind(x, y) { const w = sstep(560, 470, y) * 0.85; return w > 0 ? mix(one('head'), w, bodyBind(x, y), 1 - w) : bodyBind(x, y); }
  const ahogeBind = (x, y) => { const d = Math.hypot(x - AHOGE[0][0], y - AHOGE[0][1]), w = sstep(6, 34, d); return mix(chainWeights(x, y, AHOGE, ['ahoge0', 'ahoge1'], 'head'), w, one('head'), 1 - w); };
  // the knot flower sits on the head; the cord and tassel below it swing
  const ornBind = (x, y) => { const w = sstep(TASSEL[0][1] - 20, TASSEL[0][1] + 25, y); return mix(chainWeights(x, y, TASSEL, ['tassel0', 'tassel1'], 'head'), w, one('head'), 1 - w); };
  const EYE_SLOTS = ['smile', 'flat', 'dizzy'], BROW_SLOTS = ['angry', 'worried'], MOUTH_SLOTS = ['grin', 'cat', 'blep', 'wail', 'chew', 'a', 'i', 'u', 'e', 'o'];
  const ARMS = ['idle', 'wave_a', 'wave_b', 'think', 'stretch_mid', 'cheer', 'phone', 'cheeks', 'peace', 'yawn', 'pat', 'salute', 'heart',
    'cookie_hold', 'cookie_bite', 'pout', 'mug_hold', 'mug_sip', 'plush'];
  const cap = n => n[0].toUpperCase() + n.slice(1);
  const winner = (P, pre, names) => { let best = null, bw = 0.5; for (const n of names) { const v = P[pre + n] || 0; if (v > bw) { bw = v; best = n; } } return best; };

  // ---- whole-figure sprites (sitting / lying, the standing closed-laptop hug): as published ----------------
  const TAIL_CURL = (x, y) => x > 770 && y > 715 && y < 860;
  function tipBind(x, y, base) {
    if (!TAIL_CURL(x, y)) return base;
    const w = sstep(770, 800, x) * sstep(715, 735, y) * sstep(860, 840, y);
    return mix(base, 1 - w, chainWeights(x, y, TAIL, ['tail0', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5'], 'root'), w);
  }
  function standBind(x, y) { const up = sstep(560, 460, y) * 0.45, gr = sstep(866, 896, y); return tipBind(x, y, mix(one('head'), up, mix(one('hip'), 1 - gr, one('root'), gr), 1 - up)); }
  function sitBind(x, y) { const up = sstep(640, 560, y) * 0.35, gr = sstep(820, 885, y); return tipBind(x, y, mix(one('head'), up, mix(one('hip'), 1 - gr, one('root'), gr), 1 - up)); }
  function lieBind(x, y) { const gr = sstep(800, 880, y); return mix(one('hip'), 1 - gr, one('root'), gr); }

  // ---- rest-space deformers: the head as a dome (as 大肥鱼's NB3 build) -----------------------------
  function head3d(x, y, yaw, pitch, o, zk) {
    const u = (x - HEAD_C[0]) / HEAD_R[0], v = (y - HEAD_C[1]) / HEAD_R[1]; const r2 = u * u + v * v;
    const z = (r2 < 1 ? (1 - r2) * (0.55 + 0.45 * (1 - r2)) : 0) * (zk == null ? 1 : zk);
    const ca = Math.cos(yaw), sa = Math.sin(yaw), cb = Math.cos(pitch), sb = Math.sin(pitch);
    const x1 = u * ca + z * sa, z1 = -u * sa + z * ca, y1 = v * cb - z1 * sb;
    o[0] = HEAD_C[0] + x1 * HEAD_R[0]; o[1] = HEAD_C[1] + y1 * HEAD_R[1];
  }
  const tmp = [0, 0];
  const yp = P => [P.headX * TURN.yaw, P.headY * (P.headY > 0 ? TURN.pitchPos : TURN.pitch)];
  const domeK = zk => (L, P) => { const [yaw, pitch] = yp(P), r = L.rest, o = L.pre, a = L.aux;
    for (let k = 0; k < L.n; k++) { head3d(r[2 * k], r[2 * k + 1], yaw, pitch, tmp, zk); const w = a[k]; o[2 * k] = lerp(r[2 * k], tmp[0], w); o[2 * k + 1] = lerp(r[2 * k + 1], tmp[1], w); } };
  function eyePart(e, key, squash, gaze) {
    const cy = e.cy + e.h * 0.24;
    return (L, P) => { const [yaw, pitch] = yp(P), r = L.rest, o = L.pre, open = clamp(P[key], 0, 1), s = squash ? lerp(0.12, 1, open) : 1;
      // gaze stays inside the drawn opening: the iris can only slide as far as there is white beside it (inner corners have
      // no lid line to hide a cut, user 2026-12-12 "眼睛轮廓有重影"), and not up (Flow drew the iris's lower edge flat under the lid)
      const gx = gaze ? clamp(P.eyeX * e.w * 0.12, -Math.max(0, (e.roomL || 0) - 0.5), Math.max(0, (e.roomR || 0) - 0.5)) : 0, gy = gaze ? clamp(P.eyeY * e.h * 0.10, -1, e.h * 0.06) + (1 - open) * e.h * 0.10 : 0;
      for (let k = 0; k < L.n; k++) { head3d(r[2 * k] + gx, cy + (r[2 * k + 1] - cy) * s + gy, yaw, pitch, tmp); o[2 * k] = tmp[0]; o[2 * k + 1] = tmp[1]; } };
  }
  const browDeform = key => (L, P) => { const [yaw, pitch] = yp(P), r = L.rest, o = L.pre, dy = -6 * P.brow + 2.2 * (1 - clamp(P[key], 0, 1));
    for (let k = 0; k < L.n; k++) { head3d(r[2 * k], r[2 * k + 1] + dy, yaw, pitch, tmp); o[2 * k] = tmp[0]; o[2 * k + 1] = tmp[1]; } };
  const mouthDeform = (cx, cy) => (L, P) => { const [yaw, pitch] = yp(P), r = L.rest, o = L.pre; const s = lerp(0.3, 1, clamp(P.mouth, 0, 1)), sx = lerp(0.8, 1, clamp(P.mouth, 0, 1));
    for (let k = 0; k < L.n; k++) { head3d(cx + (r[2 * k] - cx) * sx, cy + (r[2 * k + 1] - cy) * s, yaw, pitch, tmp); o[2 * k] = tmp[0]; o[2 * k + 1] = tmp[1]; } };
  const EXT = () => g.GPT_EXT || '.png';
  const TX = () => g.GPT_NB3_TEX;
  const T = (n, m) => Object.assign({ name: n, file: n + EXT() }, TX()[n], m);

  const rig = {
    name: 'gpt_nb3', size: 1024, view: { x: 50, y: -40, w: 900, h: 990 }, ground: 905,
    params: { headX: 0, headY: 0, headZ: 0, headTx: 0, headTy: 0, bodyZ: 0, lean: 0, bob: 0, breath: 0, eyeL: 1, eyeR: 1, mouth: 0,
      legL: 0, legR: 0, legLx: 0, legRx: 0, jump: 0, squash: 0, tail: 0, wingL: 0, wingR: 0, earL: 0, earR: 0, wind: 0,
      eyeX: 0, eyeY: 0, brow: 0, pout: 0, surprise: 0,
      eSmile: 0, eFlat: 0, eDizzy: 0, tears: 0, star: 0, bAngry: 0, bWorried: 0, blush: 0, sweat: 0,
      mGrin: 0, mCat: 0, mBlep: 0, mWail: 0, mChew: 0, mA: 0, mI: 0, mU: 0, mE: 0, mO: 0,
      ...Object.fromEntries(ARMS.slice(1).map(n => ['a' + cap(n), 0])) },
    bones, springs,
    build() {
      const X = TX(), E = X._eyes, MO = X._mouth; { const L = Math.min(E.l.roomL || 0, E.r.roomL || 0), R = Math.min(E.l.roomR || 0, E.r.roomR || 0); E.l.roomL = E.r.roomL = L; E.l.roomR = E.r.roomR = R; }   // both eyes share one gaze range: one eye never moves alone (user 2026-12-14)
      const feat = { bind: () => one('head'), aux: () => 1, deform: domeK(TURN.feat) };
      this.layers = [
        T('hair_back', { z: 0, step: 26, bind: hairBind, aux: (x, y) => sstep(610, 505, y), deform: domeK(TURN.back) }),
        T('wing_l', { z: 0.5, step: 18, bind: wingBind(WING_L, 'wingL0') }), T('wing_r', { z: 0.6, step: 18, bind: wingBind(WING_R, 'wingR0') }),
        T('tail', { z: 1, step: 16, bind: tailBind }),
        T('skirt_back', { z: 1.5, step: 30, bind: () => one('hip') }),
        T('leg_l', { z: 2, step: 26, bind: () => one('legL') }), T('leg_r', { z: 3, step: 26, bind: () => one('legR') }),
        T('body', { z: 4, step: 20, bind: bodyBind }),
        T('ear_l', { z: 8, step: 16, bind: (x, y) => { const w = sstep(360, 250, x); return [['earL', w], ['head', 1 - w]]; }, aux: () => 1, deform: domeK(TURN.ear) }),
        T('ear_r', { z: 8.1, step: 16, bind: (x, y) => { const w = sstep(640, 750, x); return [['earR', w], ['head', 1 - w]]; }, aux: () => 1, deform: domeK(TURN.ear) }),
        T('horns', { z: 9, step: 20, bind: () => one('head'), aux: () => 1, deform: domeK(TURN.horn) }),
        T('head_base', { z: 10, step: 22, bind: () => one('head'), aux: () => 1, deform: domeK(1) }),
        T('sclera_l', { z: 10.5, step: 12, bind: () => one('head'), deform: eyePart(E.l, 'eyeL', true, false), clip: { id: 1, write: true } }),
        T('sclera_r', { z: 10.51, step: 12, bind: () => one('head'), deform: eyePart(E.r, 'eyeR', true, false), clip: { id: 2, write: true } }),
        T('iris_l', { z: 10.6, step: 12, bind: () => one('head'), deform: eyePart(E.l, 'eyeL', false, true), clip: { id: 1 } }),
        T('iris_r', { z: 10.61, step: 12, bind: () => one('head'), deform: eyePart(E.r, 'eyeR', false, true), clip: { id: 2 } }),
        T('star_l', { z: 10.65, step: 12, bind: () => one('head'), deform: eyePart(E.l, 'eyeL', false, true), clip: { id: 1 } }),
        T('star_r', { z: 10.66, step: 12, bind: () => one('head'), deform: eyePart(E.r, 'eyeR', false, true), clip: { id: 2 } }),
        T('lash_l', { z: 10.8, step: 12, bind: () => one('head'), deform: eyePart(E.l, 'eyeL', true, false) }), T('lash_r', { z: 10.81, step: 12, bind: () => one('head'), deform: eyePart(E.r, 'eyeR', true, false) }),
        T('tears_l', Object.assign({ z: 10.85, step: 12 }, feat)), T('tears_r', Object.assign({ z: 10.86, step: 12 }, feat)),
        T('eye_l_closed', Object.assign({ z: 10.9, step: 12 }, feat)), T('eye_r_closed', Object.assign({ z: 10.91, step: 12 }, feat)),
        ...EYE_SLOTS.flatMap((n, i) => ['l', 'r'].map((sd, j) => T('eye_' + n + '_' + sd, Object.assign({ z: 10.92 + 0.01 * i + 0.005 * j, step: 12 }, feat)))),
        T('brow_l', { z: 11, step: 12, bind: () => one('head'), deform: browDeform('eyeL') }), T('brow_r', { z: 11.01, step: 12, bind: () => one('head'), deform: browDeform('eyeR') }),
        ...BROW_SLOTS.flatMap((n, i) => ['l', 'r'].map((sd, j) => T('brow_' + n + '_' + sd, { z: 11.02 + 0.01 * i + 0.005 * j, step: 12, bind: () => one('head'), deform: browDeform(sd === 'l' ? 'eyeL' : 'eyeR') }))),
        T('blush_strong', Object.assign({ z: 11.5, step: 14 }, feat)),
        T('mouth_closed', Object.assign({ z: 12, step: 10 }, feat)), T('mouth_open', { z: 12.1, step: 10, bind: () => one('head'), deform: mouthDeform(MO.cx, MO.cy) }),
        T('mouth_pout', Object.assign({ z: 12.2, step: 10 }, feat)), T('mouth_surprised', Object.assign({ z: 12.3, step: 10 }, feat)),
        ...MOUTH_SLOTS.map((n, i) => T('mouth_' + n, Object.assign({ z: 12.4 + 0.01 * i, step: 10 }, feat))),
        T('front_hair', { z: 13, step: 22, bind: hairBind, aux: (x, y) => sstep(610, 505, y), deform: domeK(TURN.front) }),
        T('ahoge', { z: 13.5, step: 14, bind: ahogeBind, aux: () => 1, deform: domeK(TURN.ahoge) }),
        T('ornament', { z: 13.6, step: 14, bind: ornBind, aux: (x, y) => sstep(TASSEL[0][1] + 30, TASSEL[0][1] - 10, y), deform: domeK(TURN.orn) }),
        T('fx_sweat', { z: 14.3, step: 12, bind: () => one('head'), aux: () => 1, deform: domeK(TURN.front) }),
        ...ARMS.map(n => T('arms_' + n, { z: X['arms_' + n].front ? 14.2 : 4.5, step: 18, bind: armBind })),
      ];
      this.rigLayers = this.layers.map(l => l.name);
      const PO = g.GPT_NB3_POSES || {};
      this.sprites = Object.keys(PO);
      for (const n of this.sprites) {
        const p = PO[n], sit = p.kind !== 'stand', lie = p.kind === 'lie';
        this.layers.push({ name: n, file: 'poses/' + n + EXT(), x: p.x, y: p.y, w: p.w, h: p.h, z: 30, step: 24, alpha: 0,
          bind: lie ? lieBind : sit ? sitBind : standBind, aux: () => 0, deform: domeK(1) });
      }
      return this;
    },
    pose(pet, P) {
      const B = n => pet.bones[pet.boneIx[n]], Ly = pet.layerIx;
      const root = B('root'); root.ty = -P.jump; root.sy = 1 - P.squash; root.sx = 1 + P.squash * 0.55;
      const hip = B('hip'); hip.ty = P.bob; hip.rot = P.bodyZ * 0.35 * D2R; hip.tx = P.lean * 0.4;
      const chest = B('chest'); chest.rot = P.bodyZ * 0.65 * D2R; chest.tx = P.lean * 0.6; chest.sy = 1 + 0.014 * P.breath; chest.sx = 1 + 0.010 * P.breath;
      const head = B('head'); head.rot = P.headZ * D2R; head.tx = P.headTx; head.ty = P.headTy - 1.2 * P.breath + 10 * Math.max(0, P.headY) + 0.3 * Math.abs(P.headZ);
      B('legL').ty = -P.legL; B('legL').tx = P.legLx; B('legR').ty = -P.legR; B('legR').tx = P.legRx;
      B('tail4').rot = P.tail * 0.18 * D2R; B('tail5').rot = P.tail * 1.5 * D2R;
      B('wingL0').rot = P.wingL * 1.3 * D2R; B('wingR0').rot = -P.wingR * 1.3 * D2R;
      B('earL').rot = P.earL * D2R; B('earR').rot = P.earR * D2R;
      pet.wind = P.wind;
      if (Ly) {
        const es = winner(P, 'e', ['Smile', 'Flat', 'Dizzy']);
        for (const [sd, key] of [['l', 'eyeL'], ['r', 'eyeR']]) { const a = es ? 0 : (P[key] > 0.24 ? 1 : 0);
          // open and closed eyes switch at one point (no cross-fade: the half-faded pair drew a grey double lash line mid-blink)
          Ly['iris_' + sd].alpha = Ly['sclera_' + sd].alpha = Ly['lash_' + sd].alpha = a;
          Ly['eye_' + sd + '_closed'].alpha = es ? 0 : 1 - a;
          for (const n of EYE_SLOTS) Ly['eye_' + n + '_' + sd].alpha = es === cap(n) ? 1 : 0;
          Ly['tears_' + sd].alpha = 0.6 * clamp(P.tears, 0, 1) * a; Ly['star_' + sd].alpha = clamp(P.star, 0, 1) * a; }
        const bs = winner(P, 'b', ['Angry', 'Worried']);
        for (const sd of 'lr') { Ly['brow_' + sd].alpha = bs ? 0 : 1; Ly['brow_angry_' + sd].alpha = bs === 'Angry' ? 1 : 0; Ly['brow_worried_' + sd].alpha = bs === 'Worried' ? 1 : 0; }
        const ms = winner(P, 'm', MOUTH_SLOTS.map(cap)), mk = ms ? 0 : 1;
        for (const n of MOUTH_SLOTS) Ly['mouth_' + n].alpha = ms && ms.toLowerCase() === n ? 1 : 0;
        const om = Math.max(P.pout, P.surprise) > 0.5 ? (P.pout >= P.surprise ? 'pout' : 'surprised') : P.mouth > 0.25 ? 'open' : 'closed';
        for (const n of ['open', 'closed', 'pout', 'surprised']) Ly['mouth_' + n].alpha = mk * (om === n ? 1 : 0);
        Ly.blush_strong.alpha = clamp(P.blush, 0, 1); Ly.fx_sweat.alpha = clamp(P.sweat, 0, 1);
        const arm = winner(P, 'a', ARMS.slice(1).map(cap));
        for (const n of ARMS) Ly['arms_' + n].alpha = (arm ? arm.toLowerCase() === n : n === 'idle') ? 1 : 0;
        const ps = pet.poseState || { cur: 'rig', prev: null, u: 1 }; let resort = false;
        const rigOn = ps.cur === 'rig' || (ps.prev === 'rig' && ps.u < 0.72 && !ps.cut);
        for (const n of this.rigLayers) Ly[n].visible = rigOn;
        for (const n of this.sprites) {
          const L = Ly[n]; let a = 0, z = 30;
          if (n === ps.cur) { a = (ps.prev && !ps.cut) ? sstep(0, 0.7, ps.u) : 1; z = 31; } else if (n === ps.prev && ps.u < 1 && !ps.cut) a = 1 - sstep(0.45, 1, ps.u);
          L.alpha = a; if (L.z !== z) { L.z = z; resort = true; }
        }
        if (resort) pet.layers.sort((a, b) => a.z - b.z);
      }
    },
  };
  g.GPTNB3Rig = rig;
})(typeof window !== 'undefined' ? window : globalThis);
