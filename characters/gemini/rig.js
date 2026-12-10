/* Gemini「猫娘」— rig description for PetEngine.
 * Model space is 1024×1024 units; tex/manifest.json places each texture in it (textures keep the drawing's
 * resolution, so they are a little larger than their model-space size).
 * Everything character-specific lives here: layer order, bones, skin weights, deformers, springs.
 * What she has that the others do not: two cat ears and an ahoge on the head, a fluffy tail that is alive (it
 * hangs in the air on the viewer's right and is driven as well as sprung), short skirt with the legs in view, and
 * two star pendants on chains that are painted on the body layer and swing on their own small bones.
 */
(function (g) {
  'use strict';
  const { chainWeights, mix, sstep, clamp, lerp } = g.PetEngine;
  const D2R = Math.PI / 180;

  // ---- landmarks (model units) ----------------------------------------------------------------
  const HEAD_C = [497, 338], HEAD_R = [222, 174];            // ellipsoid used for the pseudo-3D turn
  const NECK = [505, 497];
  const HEAD_REST = 10, HEAD_SHIFT = -11;                    // degrees clockwise, model units
  const HAIR_X = [172, 312, 500, 688, 800], HAIR_Y = [542, 632, 722, 812];
  const TAIL = [[582, 739], [605, 784], [655, 819], [724, 841], [776, 812], [783, 757]];   // root (hidden behind the skirt) ... the fluffy tip
  const AHOGE = [[438, 172], [388, 117], [337, 128]];
  const EAR_L = [[313, 259], [255, 174]], EAR_R = [[573, 186], [590, 83]];                 // base, tip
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
    // The drawing's head leans about 12 degrees (viewer-left eye lower). The user found that too crooked in motion, so the
    // head layer and everything on it hang on `skull`, which is turned back by HEAD_REST and re-centred by HEAD_SHIFT.
    // The back hair and drawn pose sprites stay on `head`, which has no offset.
    { name: 'skull', parent: 'head', px: NECK[0], py: NECK[1], rot: HEAD_REST * D2R, tx: HEAD_SHIFT },
    { name: 'earL', parent: 'skull', px: EAR_L[0][0], py: EAR_L[0][1] }, { name: 'earR', parent: 'skull', px: EAR_R[0][0], py: EAR_R[0][1] },
    { name: 'ahoge0', parent: 'skull', px: AHOGE[0][0], py: AHOGE[0][1] }, { name: 'ahoge1', parent: 'ahoge0', px: AHOGE[1][0], py: AHOGE[1][1] },
  ];
  const springs = [];
  // five hair strands, three segments each. Long heavy hair: stiff, well damped and all strands alike, so it sways
  // as one mass (strands with different settings drift out of phase and read as jelly; learned on GPT).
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
  // Where the head layer's side hair meets the back hair. The back-hair layer starts at a rounded line (tex/manifest.json
  // `_line`); from a little above that line down, the head layer's hair rides the back hair's bones instead of the skull,
  // so the two layers stay in register when the skull is turned (its rest correction, a nod, a tilt). The face is exempt.
  // The line falls away steeply at the far sides; a steep line would give neighbouring mesh points opposite weights
  // (a saw-tooth edge), so its slope is limited to 0.5: at the sides the hand-over simply starts higher up.
  let LINE = null;
  function lineY(x) {
    if (!LINE) { const raw = g.GEMINI_TEX._line; LINE = raw.map(p => [p[0], Math.min.apply(null, raw.map(q => q[1] + 0.5 * Math.abs(p[0] - q[0])))]); }
    const Ln = LINE; if (x <= Ln[0][0]) return Ln[0][1] - 0.5 * (Ln[0][0] - x);
    for (let i = 1; i < Ln.length; i++) if (x <= Ln[i][0]) { const a = Ln[i - 1], b = Ln[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
    const e = Ln[Ln.length - 1]; return e[1] - 0.5 * (x - e[0]);
  }
  const lowW = (x, y) => { const l = lineY(x); return sstep(l - 45, l + 20, y) * sstep(118, 200, Math.abs(x - 500)); };
  function headBind(x, y) {
    if (x > 318 && x < 456 && y < 170) {
      const d = Math.hypot(x - AHOGE[0][0], y - AHOGE[0][1]); const w = sstep(6, 34, d) * sstep(170, 158, y);
      if (w > 0) return mix(chainWeights(x, y, AHOGE, ['ahoge0', 'ahoge1'], 'skull'), w, one('skull'), 1 - w);
    }
    const wl = earW(x, y, EAR_L); if (wl > 0) return [['earL', wl], ['skull', 1 - wl]];
    const wr = earW(x, y, EAR_R); if (wr > 0) return [['earR', wr], ['skull', 1 - wr]];
    // side strands that hang below the head: hand them to the same springs the back hair uses, so the two layers move together
    const low = lowW(x, y);
    if (low > 0) return mix(hairBind(x, y), low, one('skull'), 1 - low);
    return one('skull');
  }

  // ---- whole-figure pose sprites (none yet; bound almost rigidly, as on GPT) --------------------
  function standBind(x, y) {
    const up = sstep(560, 460, y) * 0.45, gr = sstep(866, 896, y);
    return mix(one('head'), up, mix(one('hip'), 1 - gr, one('root'), gr), 1 - up);
  }
  function sitBind(x, y) {
    const up = sstep(640, 560, y) * 0.35, gr = sstep(820, 885, y);
    return mix(one('head'), up, mix(one('hip'), 1 - gr, one('root'), gr), 1 - up);
  }
  function lieBind(x, y) { const gr = sstep(800, 880, y); return mix(one('hip'), 1 - gr, one('root'), gr); }

  // ---- rest-space deformers ---------------------------------------------------------------------
  // How far the face slides over the head when she looks or walks sideways. GPT and DeepSeek use 0.2 and 0.16; the user
  // found that warp too visible on these two (2026-12-08), so the turn is about half of that here.
  const TURN = 0.105, NOD = 0.12;
  function head3d(x, y, yaw, pitch, o) {
    const u = (x - HEAD_C[0]) / HEAD_R[0], v = (y - HEAD_C[1]) / HEAD_R[1]; const r2 = u * u + v * v;
    const z = r2 < 1 ? (1 - r2) * (0.55 + 0.45 * (1 - r2)) : 0;
    const ca = Math.cos(yaw), sa = Math.sin(yaw), cb = Math.cos(pitch), sb = Math.sin(pitch);
    const x1 = u * ca + z * sa, z1 = -u * sa + z * ca, y1 = v * cb - z1 * sb;
    o[0] = HEAD_C[0] + x1 * HEAD_R[0]; o[1] = HEAD_C[1] + y1 * HEAD_R[1];
  }
  const tmp = [0, 0];
  function headDeform(L, P) {
    const yaw = P.headX * TURN, pitch = P.headY * NOD, r = L.rest, o = L.pre, a = L.aux;
    for (let k = 0; k < L.n; k++) { head3d(r[2 * k], r[2 * k + 1], yaw, pitch, tmp); const w = a[k]; o[2 * k] = lerp(r[2 * k], tmp[0], w); o[2 * k + 1] = lerp(r[2 * k + 1], tmp[1], w); }
  }
  function eyeDeform(cy, key) {
    return (L, P) => {
      const yaw = P.headX * TURN, pitch = P.headY * NOD, r = L.rest, o = L.pre; const s = lerp(0.12, 1, clamp(P[key], 0, 1));
      for (let k = 0; k < L.n; k++) { head3d(r[2 * k], cy + (r[2 * k + 1] - cy) * s, yaw, pitch, tmp); o[2 * k] = tmp[0]; o[2 * k + 1] = tmp[1]; }
    };
  }
  function mouthDeform(cx, cy) {
    return (L, P) => {
      const yaw = P.headX * TURN, pitch = P.headY * NOD, r = L.rest, o = L.pre; const s = lerp(0.3, 1, clamp(P.mouth, 0, 1)), sx = lerp(0.8, 1, clamp(P.mouth, 0, 1));
      for (let k = 0; k < L.n; k++) { head3d(cx + (r[2 * k] - cx) * sx, cy + (r[2 * k + 1] - cy) * s, yaw, pitch, tmp); o[2 * k] = tmp[0]; o[2 * k + 1] = tmp[1]; }
    };
  }
  const EXT = () => g.GEMINI_EXT || '.png';
  const T = (n, m) => Object.assign({ name: n, file: n + EXT() }, g.GEMINI_TEX[n], m);

  const rig = {
    name: 'gemini', size: 1024, view: { x: 50, y: -40, w: 900, h: 990 }, ground: 905,
    params: { headX: 0, headY: 0, headZ: 0, headTx: 0, headTy: 0, bodyZ: 0, lean: 0, bob: 0, breath: 0, eyeL: 1, eyeR: 1, mouth: 0,
      legL: 0, legR: 0, legLx: 0, legRx: 0, jump: 0, squash: 0, tail: 0, earL: 0, earR: 0, wind: 0 },
    bones, springs,
    build() {
      const F = g.GEMINI_TEX._face, eyeCy = e => F[e].y0 + (F[e].y1 - F[e].y0) * 0.62;
      const face = { bind: () => one('skull'), aux: () => 1, deform: headDeform };
      this.layers = [
        T('hair_back', { z: 0, step: 26, bind: hairBind, aux: (x, y) => sstep(602, 497, y), deform: headDeform }),
        T('tail', { z: 1, step: 16, bind: tailBind }),
        T('skirt_back', { z: 1.5, step: 30, bind: () => one('hip') }),
        T('leg_l', { z: 2, step: 26, bind: () => one('legL') }), T('leg_r', { z: 3, step: 26, bind: () => one('legR') }),
        T('body', { z: 4, step: 18, bind: bodyBind }),
        // the dome turn fades out where the head layer's side strands hang below the chin, like the back hair behind them
        T('head', { z: 10, step: 22, bind: headBind, aux: (x, y) => 1 - lowW(x, y), deform: headDeform }),
        T('eye_l', { z: 11, step: 14, bind: () => one('skull'), deform: eyeDeform(eyeCy('eye_l'), 'eyeL') }), T('eye_r', { z: 11.1, step: 14, bind: () => one('skull'), deform: eyeDeform(eyeCy('eye_r'), 'eyeR') }),
        T('eye_l_closed', Object.assign({ z: 11.2, step: 14 }, face)), T('eye_r_closed', Object.assign({ z: 11.3, step: 14 }, face)),
        T('mouth_smile', Object.assign({ z: 12, step: 12 }, face)), T('mouth_open', { z: 12.1, step: 12, bind: () => one('skull'), deform: mouthDeform(F.mouth_open.cx, F.mouth_open.cy) }),
      ];
      this.rigLayers = this.layers.map(l => l.name);
      const PO = g.GEMINI_POSES || {};
      this.sprites = Object.keys(PO);
      for (const n of this.sprites) {
        const p = PO[n], sit = p.kind !== 'stand', lie = p.kind === 'lie';
        this.layers.push({ name: n, file: 'poses/' + n + EXT(), x: p.x, y: p.y, w: p.w, h: p.h, z: 30, step: 24, alpha: 0,
          bind: lie ? lieBind : sit ? sitBind : standBind, aux: () => 0, deform: headDeform });
      }
      return this;
    },
    // parameters -> bone transforms and layer visibility
    pose(pet, P) {
      const B = n => pet.bones[pet.boneIx[n]], Ly = pet.layerIx;
      const root = B('root'); root.ty = -P.jump; root.sy = 1 - P.squash; root.sx = 1 + P.squash * 0.55;
      const hip = B('hip'); hip.ty = P.bob; hip.rot = P.bodyZ * 0.35 * D2R; hip.tx = P.lean * 0.4;
      const chest = B('chest'); chest.rot = P.bodyZ * 0.65 * D2R; chest.tx = P.lean * 0.6; chest.sy = 1 + 0.014 * P.breath; chest.sx = 1 + 0.010 * P.breath;
      const head = B('head'); head.rot = P.headZ * D2R; head.tx = P.headTx; head.ty = P.headTy - 1.2 * P.breath + 9 * Math.max(0, P.headY) + 0.3 * Math.abs(P.headZ);   // chin stays tucked over the collar
      B('legL').ty = -P.legL; B('legL').tx = P.legLx; B('legR').ty = -P.legR; B('legR').tx = P.legRx;
      // positive tail = the tip lifts and curls in (the tail points to the viewer's right, so that is a counter-clockwise turn)
      B('tail1').rot = -P.tail * 0.30 * D2R; B('tail2').rot = -P.tail * 0.45 * D2R; B('tail3').rot = -P.tail * 0.6 * D2R; B('tail4').rot = -P.tail * 0.7 * D2R;
      B('earL').rot = P.earL * D2R; B('earR').rot = P.earR * D2R;
      pet.wind = P.wind;
      if (Ly) {
        Ly.eye_l.alpha = sstep(0.10, 0.30, P.eyeL); Ly.eye_l_closed.alpha = 1 - sstep(0.16, 0.36, P.eyeL);
        Ly.eye_r.alpha = sstep(0.10, 0.30, P.eyeR); Ly.eye_r_closed.alpha = 1 - sstep(0.16, 0.36, P.eyeR);
        Ly.mouth_open.alpha = sstep(0.05, 0.35, P.mouth); Ly.mouth_smile.alpha = 1 - sstep(0.15, 0.4, P.mouth);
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
  g.GeminiRig = rig;
})(typeof window !== 'undefined' ? window : globalThis);
