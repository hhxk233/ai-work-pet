/* Gemini「猫娘」— Nano Banana 3 build (2026-12-14), on the route of GPT's, 大肥鱼's and Claude's NB3 builds.
 * Same skeleton, hair and skirt springs, live tail, star pendants (painted on the body, on their own small bones), legs,
 * the inside of the skirt and the whole-figure pose sprites as the published Gemini rig (2026-12-08/10); the single head
 * layer is replaced by parts cut from NB3 sheets (back hair, bare head, eye whites, irises clipped to them in her two
 * colours, lashes, brows, mouths, front hair, two cat ears, hair buns, the crystal star hairpin, ahoge), the torso is the
 * armless NB3 torso, the tail is the NB3 tail, and every standing action is an arm layer, so the live face keeps
 * blinking, looking and making faces during actions.
 * The drawing's head leans about 11 degrees; as in the published rig everything on the head hangs on `skull`, which
 * turns 10 degrees of it back (user 2026-12-08: "感觉头有点太歪了"). The upper hair rides the skull and its lower part
 * the hair springs.
 * Face slots and arm slots are winner-take-all weights (> 0.5 shows that drawing; hard switch, never a dissolve).
 */
(function (g) {
  'use strict';
  const { chainWeights, mix, sstep, clamp, lerp } = g.PetEngine;
  const D2R = Math.PI / 180;
  // the user found a strong head-turn warp too visible on this character (2026-12-08), so the turn is gentler than GPT's
  const TURN = g.NB3_TURN || { yaw: 0.16, pitch: 0.14, pitchPos: 0.08, back: 0.45, front: 1.1, orn: 0.75, feat: 1.04 };

  // ---- landmarks (model units, rest space: the drawing's leaning head) --------------------------------
  const HEAD_C = [492, 347], HEAD_R = [215, 168];
  const NECK = [509, 503];
  const HEAD_REST = g.NB3_HEAD_REST != null ? g.NB3_HEAD_REST : 3, HEAD_SHIFT = g.NB3_HEAD_SHIFT != null ? g.NB3_HEAD_SHIFT : -4;   // the drawing's measured lean (eye line), turned back in full
  const HAIR_X = [172, 312, 500, 688, 800], HAIR_Y = [542, 632, 722, 812];
  const TAIL = [[582, 739], [605, 784], [655, 819], [724, 841], [776, 812], [783, 757]];   // root (hidden behind the skirt) ... the fluffy tip
  const AHOGE = [[480, 180], [447, 122], [385, 118]];
  const EAR_L = [[352, 236], [291, 152]], EAR_R = [[604, 224], [630, 102]];                 // base, tip
  const PEND_L = [[279, 712], [282, 776], [285, 852]], PEND_R = [[696, 720], [698, 772], [699, 828]];

  const bones = [
    { name: 'root', px: 500, py: 905 },
    { name: 'legL', parent: 'root', px: 443, py: 780 }, { name: 'legR', parent: 'root', px: 548, py: 780 },
    { name: 'hip', parent: 'root', px: 500, py: 668 },
    { name: 'skirtL', parent: 'hip', px: 396, py: 640 }, { name: 'skirtC', parent: 'hip', px: 500, py: 650 }, { name: 'skirtR', parent: 'hip', px: 604, py: 640 },
    { name: 'pendL0', parent: 'hip', px: PEND_L[0][0], py: PEND_L[0][1] }, { name: 'pendL1', parent: 'pendL0', px: PEND_L[1][0], py: PEND_L[1][1] },
    { name: 'pendR0', parent: 'hip', px: PEND_R[0][0], py: PEND_R[0][1] }, { name: 'pendR1', parent: 'pendR0', px: PEND_R[1][0], py: PEND_R[1][1] },
    { name: 'tail0', parent: 'hip', px: TAIL[0][0], py: TAIL[0][1] }, { name: 'tail1', parent: 'tail0', px: TAIL[1][0], py: TAIL[1][1] },
    { name: 'tail2', parent: 'tail1', px: TAIL[2][0], py: TAIL[2][1] }, { name: 'tail3', parent: 'tail2', px: TAIL[3][0], py: TAIL[3][1] },
    { name: 'tail4', parent: 'tail3', px: TAIL[4][0], py: TAIL[4][1] },
    { name: 'chest', parent: 'hip', px: 500, py: 585 },
    { name: 'head', parent: 'chest', px: NECK[0], py: NECK[1] },
    { name: 'skull', parent: 'head', px: NECK[0], py: NECK[1], rot: HEAD_REST * D2R, tx: HEAD_SHIFT },
    { name: 'earL', parent: 'skull', px: EAR_L[0][0], py: EAR_L[0][1] }, { name: 'earR', parent: 'skull', px: EAR_R[0][0], py: EAR_R[0][1] },
    { name: 'ahoge0', parent: 'skull', px: AHOGE[0][0], py: AHOGE[0][1] }, { name: 'ahoge1', parent: 'ahoge0', px: AHOGE[1][0], py: AHOGE[1][1] },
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
    { bone: 'skirtL', tx: 348, ty: 756, k: 150, c: 11, hang: 0.5, limit: 0.16, wind: 0.3 },
    { bone: 'skirtC', tx: 500, ty: 760, k: 170, c: 12, hang: 0.5, limit: 0.10, wind: 0.15 },
    { bone: 'skirtR', tx: 652, ty: 756, k: 150, c: 11, hang: 0.5, limit: 0.16, wind: 0.3 },
    { bone: 'pendL0', tx: PEND_L[1][0], ty: PEND_L[1][1], k: 95, c: 4.5, hang: 0.95, limit: 0.3 },
    { bone: 'pendL1', tx: PEND_L[2][0], ty: PEND_L[2][1], k: 80, c: 4, hang: 0.95, limit: 0.35 },
    { bone: 'pendR0', tx: PEND_R[1][0], ty: PEND_R[1][1], k: 95, c: 4.5, hang: 0.95, limit: 0.3 },
    { bone: 'pendR1', tx: PEND_R[2][0], ty: PEND_R[2][1], k: 80, c: 4, hang: 0.95, limit: 0.35 },
    // the tail is driven by the `tail` parameter; the springs add the follow-through of the fluffy end
    { bone: 'tail2', tx: TAIL[3][0], ty: TAIL[3][1], k: 150, c: 9, limit: 0.14 },
    { bone: 'tail3', tx: TAIL[4][0], ty: TAIL[4][1], k: 110, c: 7.5, limit: 0.22 },
    { bone: 'tail4', tx: TAIL[5][0], ty: TAIL[5][1], k: 85, c: 6.5, limit: 0.3 },
    { bone: 'earL', tx: EAR_L[1][0], ty: EAR_L[1][1], k: 300, c: 14, limit: 0.22 },
    { bone: 'earR', tx: EAR_R[1][0], ty: EAR_R[1][1], k: 300, c: 14, limit: 0.22 },
    { bone: 'ahoge0', tx: AHOGE[1][0], ty: AHOGE[1][1], k: 200, c: 8, limit: 0.2 },
    { bone: 'ahoge1', tx: AHOGE[2][0], ty: AHOGE[2][1], k: 150, c: 6.5, limit: 0.28 },
  );

  // ---- skin weights -----------------------------------------------------------------------------
  const one = n => [[n, 1]];
  function hairBind(x, y) {
    let c = 0; while (c < HAIR_X.length - 2 && x > HAIR_X[c + 1]) c++;
    const u = clamp((x - HAIR_X[c]) / (HAIR_X[c + 1] - HAIR_X[c]), 0, 1), us = u * u * (3 - 2 * u);
    const col = k => chainWeights(HAIR_X[k], y, HAIR_Y.map(v => [HAIR_X[k], v]), [0, 1, 2].map(i => 'hair' + k + i), 'head');
    return mix(col(c), 1 - us, col(c + 1), us);
  }
  // a pendant: a thin chain, then a star; everything within its width rides the pendant's two bones
  function pendW(x, y, J) {
    if (y < J[0][1] - 4) return 0;
    const t = clamp((y - J[0][1]) / (J[2][1] - J[0][1]), 0, 1.2), cx = lerp(J[0][0], J[2][0], Math.min(t, 1));
    const hw = lerp(12, 36, sstep(J[0][1] + 26, J[0][1] + 46, y));
    return sstep(J[0][1] - 4, J[0][1] + 10, y) * (1 - sstep(hw, hw + 10, Math.abs(x - cx)));
  }
  function bodyBind(x, y) {
    const up = sstep(652, 560, y);                       // chest vs hip
    let base = [['chest', up], ['hip', 1 - up]];
    const sk = sstep(640, 752, y) * 0.9;                 // the ruffles follow the skirt springs
    if (sk > 0) { const l = sstep(520, 400, x), r = sstep(480, 600, x), c = Math.max(0, 1 - l - r); base = mix(base, 1 - sk, [['skirtL', l], ['skirtC', c], ['skirtR', r]], sk); }
    const wl = pendW(x, y, PEND_L); if (wl > 0) return mix(chainWeights(x, y, PEND_L, ['pendL0', 'pendL1'], 'hip'), wl, base, 1 - wl);
    const wr = pendW(x, y, PEND_R); if (wr > 0) return mix(chainWeights(x, y, PEND_R, ['pendR0', 'pendR1'], 'hip'), wr, base, 1 - wr);
    return base;
  }
  const tailBind = (x, y) => chainWeights(x, y, TAIL, ['tail0', 'tail1', 'tail2', 'tail3', 'tail4'], 'hip');
  // an ear turns on its base: weight grows along the ear's own axis and falls off to the sides
  function earW(x, y, E) {
    const ax = E[1][0] - E[0][0], ay = E[1][1] - E[0][1], l2 = ax * ax + ay * ay, dx = x - E[0][0], dy = y - E[0][1];
    const t = (dx * ax + dy * ay) / l2, perp = Math.abs(dx * ay - dy * ax) / Math.sqrt(l2);
    return sstep(-0.05, 0.4, t) * (1 - sstep(54, 72, perp));
  }
  const earBind = (E, n) => (x, y) => { const w = earW(x, y, E); return [[n, w], ['skull', 1 - w]]; };
  const ahogeBind = (x, y) => { const d = Math.hypot(x - AHOGE[0][0], y - AHOGE[0][1]), w = sstep(6, 34, d); return mix(chainWeights(x, y, AHOGE, ['ahoge0', 'ahoge1'], 'skull'), w, one('skull'), 1 - w); };
  // hair layers: the upper part (scalp, fringe) rides the skull, the lower part the hair springs
  const SK = (lo, hi) => (x, y) => { const s = sstep(hi, lo, y); return s >= 1 ? one('skull') : s <= 0 ? hairBind(x, y) : mix(one('skull'), s, hairBind(x, y), 1 - s); };
  const backBind = SK(500, 830), frontBind = SK(500, 830);   // long hand-over from skull to hair springs: no step in the outline where the straightened head meets the hanging hair
  // arm layers: the torso's weights; raised hands and anything at face height go with the head (the skull: hands at the
  // cheeks, forehead or mouth stay on the face it was drawn against)
  function armBind(x, y) { const w = sstep(560, 470, y) * 0.85; return w > 0 ? mix(one('skull'), w, bodyBind(x, y), 1 - w) : bodyBind(x, y); }
  const EYE_SLOTS = ['smile', 'flat', 'dizzy'], BROW_SLOTS = ['angry', 'worried'], MOUTH_SLOTS = ['grin', 'cat', 'blep', 'wail', 'chew', 'a', 'i', 'u', 'e', 'o'];
  const ARMS = ['idle', 'wave_a', 'wave_b', 'think', 'stretch_mid', 'cheer', 'phone', 'cheeks', 'peace', 'yawn', 'pat', 'salute', 'heart',
    'milk', 'notes', 'paws', 'shy', 'star'];
  const cap = n => n[0].toUpperCase() + n.slice(1);
  const winner = (P, pre, names) => { let best = null, bw = 0.5; for (const n of names) { const v = P[pre + n] || 0; if (v > bw) { bw = v; best = n; } } return best; };

  // ---- whole-figure sprites (sitting, lying, jumping, laptop, ...): the published drawings, bound almost rigidly ----
  function standBind(x, y) { const up = sstep(560, 460, y) * 0.45, gr = sstep(866, 896, y); return mix(one('head'), up, mix(one('hip'), 1 - gr, one('root'), gr), 1 - up); }
  function sitBind(x, y) { const up = sstep(640, 560, y) * 0.35, gr = sstep(820, 885, y); return mix(one('head'), up, mix(one('hip'), 1 - gr, one('root'), gr), 1 - up); }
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
  const EXT = () => g.GEMINI_EXT || '.png';
  const TX = () => g.GEMINI_NB3_TEX;
  const T = (n, m) => Object.assign({ name: n, file: n + EXT() }, TX()[n], m);

  const rig = {
    name: 'gemini_nb3', size: 1024, view: { x: 50, y: -40, w: 900, h: 990 }, ground: 905,
    params: { headX: 0, headY: 0, headZ: 0, headTx: 0, headTy: 0, bodyZ: 0, lean: 0, bob: 0, breath: 0, eyeL: 1, eyeR: 1, mouth: 0,
      legL: 0, legR: 0, legLx: 0, legRx: 0, jump: 0, squash: 0, tail: 0, earL: 0, earR: 0, wind: 0,
      eyeX: 0, eyeY: 0, brow: 0, pout: 0, surprise: 0,
      eSmile: 0, eFlat: 0, eDizzy: 0, tears: 0, star: 0, bAngry: 0, bWorried: 0, blush: 0, sweat: 0,
      mGrin: 0, mCat: 0, mBlep: 0, mWail: 0, mChew: 0, mA: 0, mI: 0, mU: 0, mE: 0, mO: 0,
      ...Object.fromEntries(ARMS.slice(1).map(n => ['a' + cap(n), 0])) },
    bones, springs,
    build() {
      const X = TX(), E = X._eyes, MO = X._mouth, sk = () => one('skull'), feat = { bind: sk, aux: () => 1, deform: domeK(TURN.feat) };
      this.layers = [
        T('hair_back', { z: 0, step: 24, bind: backBind, aux: (x, y) => sstep(600, 497, y), deform: domeK(TURN.back) }),
        T('tail', { z: 1, step: 16, bind: tailBind }),
        T('skirt_back', { z: 1.5, step: 30, bind: () => one('hip') }),
        T('leg_l', { z: 2, step: 26, bind: () => one('legL') }), T('leg_r', { z: 3, step: 26, bind: () => one('legR') }),
        T('body', { z: 4, step: 20, bind: bodyBind }),
        T('buns', { z: 8, step: 16, bind: sk, aux: () => 1, deform: domeK(TURN.orn) }),
        T('ear_l', { z: 8.5, step: 16, bind: earBind(EAR_L, 'earL'), aux: () => 1, deform: domeK(TURN.orn) }),
        T('ear_r', { z: 8.6, step: 16, bind: earBind(EAR_R, 'earR'), aux: () => 1, deform: domeK(TURN.orn) }),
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
        T('brow_l', { z: 11, step: 12, bind: sk, deform: browDeform('eyeL') }), T('brow_r', { z: 11.01, step: 12, bind: sk, deform: browDeform('eyeR') }),
        ...BROW_SLOTS.flatMap((n, i) => ['l', 'r'].map((sd, j) => T('brow_' + n + '_' + sd, { z: 13.07 + 0.01 * i + 0.005 * j, step: 12, bind: sk, deform: browDeform(sd === 'l' ? 'eyeL' : 'eyeR') }))),
        T('blush_strong', { z: 10.3, step: 14, bind: sk, aux: () => 1, deform: domeK(1) }),
        T('mouth_closed', Object.assign({ z: 12, step: 10 }, feat)), T('mouth_open', { z: 12.1, step: 10, bind: sk, deform: mouthDeform(MO.cx, MO.cy) }),
        T('mouth_pout', Object.assign({ z: 12.2, step: 10 }, feat)), T('mouth_surprised', Object.assign({ z: 12.3, step: 10 }, feat)),
        ...MOUTH_SLOTS.map((n, i) => T('mouth_' + n, Object.assign({ z: 12.4 + 0.01 * i, step: 10 }, feat))),
        T('front_hair', { z: 13, step: 20, bind: frontBind, aux: (x, y) => sstep(600, 497, y), deform: domeK(TURN.front) }),
        T('tip_l', { z: 13.02, step: 10, bind: sk, deform: eyePart(E.l, 'eyeL', true, false) }), T('tip_r', { z: 13.03, step: 10, bind: sk, deform: eyePart(E.r, 'eyeR', true, false) }),   // outer lash tips over the side locks
        T('ahoge', { z: 13.5, step: 14, bind: ahogeBind, aux: () => 1, deform: domeK(TURN.orn) }),
        T('star', { z: 13.6, step: 14, bind: sk, aux: () => 1, deform: domeK(TURN.orn) }),
        T('fx_sweat', { z: 14.3, step: 12, bind: sk, aux: () => 1, deform: domeK(TURN.front) }),
        ...ARMS.map(n => T('arms_' + n, { z: 14.2, step: 18, bind: armBind })),
        T('arms_idle_l', { z: 14.21, step: 18, bind: armBind }), T('arms_idle_r', { z: 14.22, step: 18, bind: armBind }),   // the fist that stays put in a one-arm action   // an arm layer holds only the arm pixels that showed in its sheet, so it can lie over the hair: the locks that turn with the head never cover the hands
      ];
      this.rigLayers = this.layers.map(l => l.name);
      const PO = g.GEMINI_NB3_POSES || {};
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
      // positive tail = the tip lifts and curls in (the tail points to the viewer's right, so that is a counter-clockwise turn)
      B('tail1').rot = -P.tail * 0.30 * D2R; B('tail2').rot = -P.tail * 0.45 * D2R; B('tail3').rot = -P.tail * 0.6 * D2R; B('tail4').rot = -P.tail * 0.7 * D2R;
      B('earL').rot = P.earL * D2R; B('earR').rot = P.earR * D2R;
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
  g.GeminiNB3Rig = rig;
})(typeof window !== 'undefined' ? window : globalThis);
