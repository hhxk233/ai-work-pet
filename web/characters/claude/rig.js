/* Claude「花花娘」— Nano Banana 3 build (2026-12-22, second set of sheets from the upright master), on the route of GPT's and 大肥鱼's NB3 builds.
 * Same skeleton, hair and skirt springs, ornament chains, legs and whole-figure pose sprites as the published Claude rig
 * (2026-12-08/09); the single head layer is replaced by parts cut from NB3 sheets (back hair, bare head, eye whites,
 * irises clipped to them, lashes, brows, mouths, front hair with its long side locks, the flower-bow-tassel ornament,
 * earrings), the torso is the armless NB3 torso, and every standing action is an arm layer, so the live face keeps
 * blinking, looking and making faces during actions.
 * The head is drawn upright (user 2026-12-21, master "就用最右边！"), so nothing is turned back. The upper hair rides the skull and its
 * lower part the hair springs.
 * Face slots and arm slots are winner-take-all weights (> 0.5 shows that drawing; hard switch, never a dissolve).
 */
(function (g) {
  'use strict';
  const { chainWeights, mix, sstep, clamp, lerp } = g.PetEngine;
  const D2R = Math.PI / 180;
  // the user found a strong head-turn warp too visible on this character (2026-12-08), so the turn is gentler than GPT's
  const TURN = g.NB3_TURN || { yaw: 0.16, pitch: 0.14, pitchPos: 0.08, back: 0.45, front: 1.1, orn: 0.75, feat: 1.04 };

  // ---- landmarks (model units, rest space: the drawing's leaning head) --------------------------------
  const HEAD_C = [515, 298], HEAD_R = [232, 206];
  const NECK = [513, 456];
  const HEAD_REST = 0, HEAD_SHIFT = 0;
  const HAIR_X = [190, 322, 513, 690, 816], HAIR_Y = [492, 584, 678, 776];
  const ORN = [676, 216], FLOWER = [683, 208], BOW = [752, 318];
  const TASSEL = [[688, 290], [687, 380], [685, 462]];
  const RIBBON = [[752, 388], [754, 424], [756, 462]];
  const EAR_R = [[641, 418], [640, 452], [639, 494]], EAR_L = [[389, 410], [389, 446], [389, 486]];

  const bones = [
    { name: 'root', px: 500, py: 905 },
    { name: 'legL', parent: 'root', px: 464, py: 780 }, { name: 'legR', parent: 'root', px: 552, py: 780 },
    { name: 'hip', parent: 'root', px: 500, py: 700 },
    { name: 'skirtL', parent: 'hip', px: 372, py: 640 }, { name: 'skirtC', parent: 'hip', px: 500, py: 655 }, { name: 'skirtR', parent: 'hip', px: 628, py: 640 },
    { name: 'chest', parent: 'hip', px: 500, py: 590 },
    { name: 'head', parent: 'chest', px: NECK[0], py: NECK[1] },
    { name: 'skull', parent: 'head', px: NECK[0], py: NECK[1], rot: HEAD_REST * D2R, tx: HEAD_SHIFT },
    { name: 'orn', parent: 'skull', px: ORN[0], py: ORN[1] },
    { name: 'tassel0', parent: 'orn', px: TASSEL[0][0], py: TASSEL[0][1] }, { name: 'tassel1', parent: 'tassel0', px: TASSEL[1][0], py: TASSEL[1][1] },
    { name: 'ribbon0', parent: 'orn', px: RIBBON[0][0], py: RIBBON[0][1] }, { name: 'ribbon1', parent: 'ribbon0', px: RIBBON[1][0], py: RIBBON[1][1] },
    { name: 'earR0', parent: 'skull', px: EAR_R[0][0], py: EAR_R[0][1] }, { name: 'earR1', parent: 'earR0', px: EAR_R[1][0], py: EAR_R[1][1] },
    { name: 'earL0', parent: 'skull', px: EAR_L[0][0], py: EAR_L[0][1] }, { name: 'earL1', parent: 'earL0', px: EAR_L[1][0], py: EAR_L[1][1] },
  ];
  const springs = [];
  // long heavy hair: stiff, well damped and all strands alike, so it sways as one mass (learned on GPT)
  HAIR_X.forEach((x, c) => {
    for (let k = 0; k < 3; k++) {
      bones.push({ name: 'hair' + c + k, parent: k ? 'hair' + c + (k - 1) : 'head', px: x, py: HAIR_Y[k] });
      const outer = (c === 0 || c === 4) ? 1 : (c === 2 ? 0.5 : 0.8);
      springs.push({ bone: 'hair' + c + k, tx: x, ty: HAIR_Y[k + 1], k: (120 - k * 22) / outer, c: 13 - k * 1.5, hang: k === 0 ? 0.7 : 0.3, limit: 0.12 + k * 0.04, wind: 0.35 + k * 0.2 });
    }
  });
  springs.push(
    { bone: 'skirtL', tx: 322, ty: 838, k: 130, c: 11, hang: 0.5, limit: 0.14, wind: 0.3 },
    { bone: 'skirtC', tx: 500, ty: 845, k: 160, c: 12, hang: 0.5, limit: 0.09, wind: 0.15 },
    { bone: 'skirtR', tx: 678, ty: 838, k: 130, c: 11, hang: 0.5, limit: 0.14, wind: 0.3 },
    { bone: 'tassel0', tx: TASSEL[1][0], ty: TASSEL[1][1], k: 110, c: 6.5, hang: 0.9, limit: 0.22 },
    { bone: 'tassel1', tx: TASSEL[2][0], ty: TASSEL[2][1], k: 85, c: 5.5, hang: 0.9, limit: 0.4 },
    { bone: 'ribbon0', tx: RIBBON[1][0], ty: RIBBON[1][1], k: 150, c: 8, hang: 0.8, limit: 0.16, wind: 0.5 },
    { bone: 'ribbon1', tx: RIBBON[2][0], ty: RIBBON[2][1], k: 110, c: 6.5, hang: 0.8, limit: 0.28, wind: 0.8 },
    { bone: 'earR0', tx: EAR_R[1][0], ty: EAR_R[1][1], k: 130, c: 6, hang: 0.9, limit: 0.3 },
    { bone: 'earR1', tx: EAR_R[2][0], ty: EAR_R[2][1], k: 95, c: 5, hang: 0.9, limit: 0.45 },
    { bone: 'earL0', tx: EAR_L[1][0], ty: EAR_L[1][1], k: 130, c: 6, hang: 0.9, limit: 0.3 },
    { bone: 'earL1', tx: EAR_L[2][0], ty: EAR_L[2][1], k: 95, c: 5, hang: 0.9, limit: 0.45 },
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
    const up = sstep(660, 548, y);                       // chest vs hip
    const base = [['chest', up], ['hip', 1 - up]];
    const sk = sstep(640, 830, y) * 0.9;                 // the layered hem follows the skirt springs
    if (sk <= 0) return base;
    const l = sstep(520, 390, x), r = sstep(480, 610, x), c = Math.max(0, 1 - l - r);
    return mix(base, 1 - sk, [['skirtL', l], ['skirtC', c], ['skirtR', r]], sk);
  }
  // hair layers: the upper part (scalp, fringe) rides the skull, the lower part the hair springs
  const SK = (lo, hi) => (x, y) => { const s = sstep(hi, lo, y); return s >= 1 ? one('skull') : s <= 0 ? hairBind(x, y) : mix(one('skull'), s, hairBind(x, y), 1 - s); };
  const backBind = SK(470, 800), frontBind = SK(470, 800);   // long hand-over from skull to hair springs: no step in the outline where the straightened head meets the hanging hair
  // arm layers: the torso's weights; raised hands and anything at face height go with the head (the skull: hands at the
  // cheeks, forehead or mouth stay on the face it was drawn against)
  function armBind(x, y) { const w = sstep(520, 430, y) * 0.85; return w > 0 ? mix(one('skull'), w, bodyBind(x, y), 1 - w) : bodyBind(x, y); }
  // the flower and bow turn as one rigid piece on `orn`; the bead string with its tassel and the ribbon tails swing
  function ornW(x, y) {
    const f = 1 - sstep(62, 84, Math.hypot(x - FLOWER[0], y - FLOWER[1]));
    const bx = Math.abs(x - BOW[0]) / 70, by = Math.abs(y - (BOW[1] + 4)) / 74, b = 1 - sstep(0.82, 1.08, Math.max(bx, by));
    return Math.max(f, b * sstep(660, 684, x));
  }
  function ornBind(x, y) {
    if (x < 712 && y > 282) { const w = sstep(284, 312, y); return mix(chainWeights(x, y, TASSEL, ['tassel0', 'tassel1'], 'orn'), w, one('orn'), 1 - w); }
    if (x >= 712 && y > 378) { const w = sstep(380, 408, y); return mix(chainWeights(x, y, RIBBON, ['ribbon0', 'ribbon1'], 'orn'), w, one('orn'), 1 - w); }
    const o = ornW(x, y); return o >= 1 ? one('orn') : mix(one('orn'), o, one('skull'), 1 - o);
  }
  const earBind = (J, n) => (x, y) => { const w = sstep(J[0][1], J[0][1] + 16, y); return mix(chainWeights(x, y, J, [n + '0', n + '1'], 'skull'), w, one('skull'), 1 - w); };
  const EYE_SLOTS = ['smile', 'flat', 'dizzy'], BROW_SLOTS = ['angry', 'worried'], MOUTH_SLOTS = ['grin', 'cat', 'blep', 'wail', 'chew', 'a', 'i', 'u', 'e', 'o'];
  const ARMS = ['idle', 'wave_a', 'wave_b', 'think', 'stretch_mid', 'cheer', 'phone', 'cheeks', 'peace', 'yawn', 'pat', 'salute', 'heart',
    'tea_hold', 'tea_sip', 'book', 'smug', 'sigh', 'whale'];
  const cap = n => n[0].toUpperCase() + n.slice(1);
  const winner = (P, pre, names) => { let best = null, bw = 0.5; for (const n of names) { const v = P[pre + n] || 0; if (v > bw) { bw = v; best = n; } } return best; };

  // ---- whole-figure sprites (sitting, lying, jumping, laptop, ...): the published drawings, bound almost rigidly ----
  function standBind(x, y) { const up = sstep(520, 420, y) * 0.45, gr = sstep(866, 896, y); return mix(one('head'), up, mix(one('hip'), 1 - gr, one('root'), gr), 1 - up); }
  function sitBind(x, y) { const up = sstep(620, 540, y) * 0.35, gr = sstep(820, 885, y); return mix(one('head'), up, mix(one('hip'), 1 - gr, one('root'), gr), 1 - up); }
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
  // One eye's parts. The iris follows the gaze as far as 大肥鱼's does (12% of the eye's width, 10% of its height; user 2026-12-21
  // "向deepseek看齐"), by the same amount in both eyes so they always look together, and is clipped by the eye white. Every part of
  // the eye, iris included, closes together towards the lower lid, so a half-closed eye is the same drawing lowered.
  const gazeXY = () => { const e = TX()._eyes; return [(e.l.w + e.r.w) * 0.06, (e.l.h + e.r.h) * 0.05]; };
  function eyePart(e, key, squash, gaze) {
    const cy = e.y + e.h * 0.92, [GAZE_X, GAZE_Y] = gazeXY(), inn = key === 'eyeL' ? 1 : -1, rim = inn > 0 ? e.x + e.w : e.x;
    return (L, P) => { const [yaw, pitch] = yp(P), r = L.rest, o = L.pre, open = clamp(P[key], 0, 1), s = (squash || e.fixed) ? lerp(0.12, 1, open) : 1;
      const gx = gaze ? clamp(P.eyeX, -1, 1) * GAZE_X * open : 0, gy = gaze ? clamp(P.eyeY, -1, 1) * GAZE_Y * open : 0;
      // towards the nose there is hardly any white: the iris' near rim moves less than its middle (it turns away, foreshortened), so its outline is never cut off
      const nose = gx * inn > 0;
      for (let k = 0; k < L.n; k++) { let f = 1; if (nose) { const u = clamp((rim - r[2 * k]) * inn / (e.w * 0.55), 0, 1); f = lerp(0.28, 1, u * u * (3 - 2 * u)); }
        head3d(r[2 * k] + gx * f, cy + (r[2 * k + 1] - cy) * s + gy, yaw, pitch, tmp); o[2 * k] = tmp[0]; o[2 * k + 1] = tmp[1]; } };
  }
  const browDeform = key => (L, P) => { const [yaw, pitch] = yp(P), r = L.rest, o = L.pre, dy = -6 * P.brow + 2.2 * (1 - clamp(P[key], 0, 1));
    for (let k = 0; k < L.n; k++) { head3d(r[2 * k], r[2 * k + 1] + dy, yaw, pitch, tmp); o[2 * k] = tmp[0]; o[2 * k + 1] = tmp[1]; } };
  const mouthDeform = (cx, cy) => (L, P) => { const [yaw, pitch] = yp(P), r = L.rest, o = L.pre; const s = lerp(0.3, 1, clamp(P.mouth, 0, 1)), sx = lerp(0.8, 1, clamp(P.mouth, 0, 1));
    for (let k = 0; k < L.n; k++) { head3d(cx + (r[2 * k] - cx) * sx, cy + (r[2 * k + 1] - cy) * s, yaw, pitch, tmp); o[2 * k] = tmp[0]; o[2 * k + 1] = tmp[1]; } };
  const EXT = () => g.CLAUDE_EXT || '.png';
  const TX = () => g.CLAUDE_NB3_TEX;
  const T = (n, m) => Object.assign({ name: n, file: n + EXT() }, TX()[n], m);

  const rig = {
    name: 'claude_nb3', size: 1024, view: { x: 50, y: -40, w: 900, h: 990 }, ground: 905,
    params: { headX: 0, headY: 0, headZ: 0, headTx: 0, headTy: 0, bodyZ: 0, lean: 0, bob: 0, breath: 0, eyeL: 1, eyeR: 1, mouth: 0,
      legL: 0, legR: 0, legLx: 0, legRx: 0, jump: 0, squash: 0, flower: 0, wind: 0,
      eyeX: 0, eyeY: 0, brow: 0, pout: 0, surprise: 0,
      eSmile: 0, eFlat: 0, eDizzy: 0, tears: 0, star: 0, bAngry: 0, bWorried: 0, blush: 0, sweat: 0,
      mGrin: 0, mCat: 0, mBlep: 0, mWail: 0, mChew: 0, mA: 0, mI: 0, mU: 0, mE: 0, mO: 0,
      ...Object.fromEntries(ARMS.slice(1).map(n => ['a' + cap(n), 0])) },
    bones, springs,
    build() {
      const X = TX(), E = X._eyes, MO = X._mouth, sk = () => one('skull'), feat = { bind: sk, aux: () => 1, deform: domeK(TURN.feat) };
      this.layers = [
        T('hair_back', { z: 0, step: 24, bind: backBind, aux: (x, y) => sstep(560, 446, y), deform: domeK(TURN.back) }),
        T('hem_back', { z: 1.5, step: 20, bind: bodyBind }),
        T('leg_l', { z: 2, step: 26, bind: () => one('legL') }), T('leg_r', { z: 3, step: 26, bind: () => one('legR') }),
        T('body', { z: 4, step: 20, bind: bodyBind }),
        T('head_base', { z: 10, step: 22, bind: sk, aux: () => 1, deform: domeK(1) }),
        T('sclera_l', { z: 10.5, step: 12, bind: sk, deform: eyePart(E.l, 'eyeL', true, false), clip: { id: 1, write: true } }),
        T('sclera_r', { z: 10.51, step: 12, bind: sk, deform: eyePart(E.r, 'eyeR', true, false), clip: { id: 2, write: true } }),
        T('iris_l', { z: 10.6, step: 6, bind: sk, deform: eyePart(E.l, 'eyeL', false, true), clip: { id: 1 } }),
        T('iris_r', { z: 10.61, step: 6, bind: sk, deform: eyePart(E.r, 'eyeR', false, true), clip: { id: 2 } }),
        T('star_l', { z: 10.65, step: 6, bind: sk, deform: eyePart(E.l, 'eyeL', false, true), clip: { id: 1 } }),
        T('star_r', { z: 10.66, step: 6, bind: sk, deform: eyePart(E.r, 'eyeR', false, true), clip: { id: 2 } }),
        T('lash_l', { z: 10.8, step: 12, bind: sk, deform: eyePart(E.l, 'eyeL', true, false) }), T('lash_r', { z: 10.81, step: 12, bind: sk, deform: eyePart(E.r, 'eyeR', true, false) }),
        T('tears_l', Object.assign({ z: 10.85, step: 12 }, feat)), T('tears_r', Object.assign({ z: 10.86, step: 12 }, feat)),
        T('eye_l_closed', Object.assign({ z: 10.9, step: 12 }, feat)), T('eye_r_closed', Object.assign({ z: 10.91, step: 12 }, feat)),
        ...EYE_SLOTS.flatMap((n, i) => ['l', 'r'].map((sd, j) => T('eye_' + n + '_' + sd, Object.assign({ z: 10.92 + 0.01 * i + 0.005 * j, step: 12 }, feat)))),
        T('brow_l', { z: 13.05, step: 12, bind: sk, deform: browDeform('eyeL') }), T('brow_r', { z: 13.055, step: 12, bind: sk, deform: browDeform('eyeR') }),
        ...BROW_SLOTS.flatMap((n, i) => ['l', 'r'].map((sd, j) => T('brow_' + n + '_' + sd, { z: 13.07 + 0.01 * i + 0.005 * j, step: 12, bind: sk, deform: browDeform(sd === 'l' ? 'eyeL' : 'eyeR') }))),
        T('blush_strong', { z: 10.3, step: 14, bind: sk, aux: () => 1, deform: domeK(1) }),
        T('mouth_closed', Object.assign({ z: 12, step: 10 }, feat)), T('mouth_open', { z: 12.1, step: 10, bind: sk, deform: mouthDeform(MO.cx, MO.cy) }),
        T('mouth_pout', Object.assign({ z: 12.2, step: 10 }, feat)), T('mouth_surprised', Object.assign({ z: 12.3, step: 10 }, feat)),
        ...MOUTH_SLOTS.map((n, i) => T('mouth_' + n, Object.assign({ z: 12.4 + 0.01 * i, step: 10 }, feat))),
        T('front_hair', { z: 13, step: 20, bind: frontBind, aux: (x, y) => sstep(560, 446, y), deform: domeK(TURN.front) }),
        T('tip_l', { z: 13.02, step: 10, bind: sk, deform: eyePart(E.l, 'eyeL', true, false) }), T('tip_r', { z: 13.03, step: 10, bind: sk, deform: eyePart(E.r, 'eyeR', true, false) }),   // outer lash tips over the side locks
        T('ear', { z: 12.9, step: 10, bind: sk, aux: () => 1, deform: domeK(TURN.front) }),
        T('earring_r', { z: 13.4, step: 10, bind: earBind(EAR_R, 'earR'), aux: () => 1, deform: domeK(TURN.orn) }),
        T('flower', { z: 13.6, step: 12, bind: ornBind, aux: (x, y) => sstep(TASSEL[0][1] + 30, TASSEL[0][1] - 10, y), deform: domeK(TURN.orn) }),
        T('fx_sweat', { z: 14.3, step: 12, bind: sk, aux: () => 1, deform: domeK(TURN.front) }),
        ...ARMS.map(n => T('arms_' + n, { z: 14.2, step: 18, bind: armBind })),
        T('arms_idle_l', { z: 14.21, step: 18, bind: armBind }), T('arms_idle_r', { z: 14.22, step: 18, bind: armBind }),   // the fist that stays put in a one-arm action   // an arm layer holds only the arm pixels that showed in its sheet, so it can lie over the hair: the locks that turn with the head never cover the hands
      ];
      this.rigLayers = this.layers.map(l => l.name);
      const PO = g.CLAUDE_NB3_POSES || {};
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
      const head = B('head'); head.rot = P.headZ * D2R; head.tx = P.headTx; head.ty = P.headTy - 1.2 * P.breath + 9 * Math.max(0, P.headY) + 0.3 * Math.abs(P.headZ);
      B('legL').ty = -P.legL; B('legL').tx = P.legLx; B('legR').ty = -P.legR; B('legR').tx = P.legRx;
      B('orn').rot = P.flower * D2R;                                                    // positive = the flower droops outward
      pet.wind = P.wind;
      if (Ly) {
        const es = winner(P, 'e', ['Smile', 'Flat', 'Dizzy']);
        for (const [sd, key] of [['l', 'eyeL'], ['r', 'eyeR']]) { const a = es ? 0 : (P[key] > 0.24 ? 1 : 0);
          // open and closed eyes switch at one point (no cross-fade: the half-faded pair drew a grey double lash line mid-blink)
          Ly['iris_' + sd].alpha = Ly['sclera_' + sd].alpha = Ly['lash_' + sd].alpha = Ly['tip_' + sd].alpha = a;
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
        const act = arm ? arm.toLowerCase() : 'idle', stay = TX()['arms_' + act].idle;
        for (const n of ARMS) Ly['arms_' + n].alpha = act === n ? 1 : 0;
        Ly.arms_idle_l.alpha = stay === 'l' ? 1 : 0; Ly.arms_idle_r.alpha = stay === 'r' ? 1 : 0;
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
  g.ClaudeNB3Rig = rig;
})(typeof window !== 'undefined' ? window : globalThis);
