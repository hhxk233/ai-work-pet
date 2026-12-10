/* Claude「花花娘」— rig description for PetEngine.
 * Model space is 1024×1024 units; tex/manifest.json places each texture in it (textures keep the drawing's
 * resolution, so they are a little larger than their model-space size).
 * Everything character-specific lives here: layer order, bones, skin weights, deformers, springs.
 * What she has that the others do not: very long loose hair that the head layer shares with the back-hair layer
 * (the head keeps everything above the rounded top of the back hair, and its lower side strands ride the same
 * hair springs), and a hair ornament on the viewer's right: a big flower and bow that can perk up or droop, ribbon
 * tails, a bead string ending in a long tassel, and an earring. No tail, no wings.
 */
(function (g) {
  'use strict';
  const { chainWeights, mix, sstep, clamp, lerp } = g.PetEngine;
  const D2R = Math.PI / 180;

  // ---- landmarks (model units) ----------------------------------------------------------------
  const HEAD_C = [501, 292], HEAD_R = [238, 208];            // ellipsoid used for the pseudo-3D turn
  const NECK = [504, 446];
  const HEAD_REST = 8, HEAD_SHIFT = -10;                    // degrees clockwise, model units
  const HAIR_X = [190, 322, 500, 678, 810], HAIR_Y = [492, 584, 678, 776];
  const ORN = [640, 200];                                    // where the flower and bow sit on the hair
  const FLOWER = [654, 151], BOW = [728, 254];
  const TASSEL = [[664, 262], [666, 332], [669, 404]];
  const EARRING = [[640, 368], [640, 404], [640, 441]];
  const RIBBON = [[742, 312], [746, 352], [749, 393]];

  const bones = [
    { name: 'root', px: 500, py: 905 },
    { name: 'legL', parent: 'root', px: 464, py: 780 }, { name: 'legR', parent: 'root', px: 552, py: 780 },
    { name: 'hip', parent: 'root', px: 500, py: 700 },
    { name: 'skirtL', parent: 'hip', px: 372, py: 640 }, { name: 'skirtC', parent: 'hip', px: 500, py: 655 }, { name: 'skirtR', parent: 'hip', px: 628, py: 640 },
    { name: 'chest', parent: 'hip', px: 500, py: 590 },
    { name: 'head', parent: 'chest', px: NECK[0], py: NECK[1] },
    // The drawing's head leans about 10 degrees (viewer-left eye lower). The user found that too crooked in motion, so the
    // head layer and everything on it hang on `skull`, which is turned back by HEAD_REST and re-centred by HEAD_SHIFT.
    // The back hair and drawn pose sprites stay on `head`, which has no offset.
    { name: 'skull', parent: 'head', px: NECK[0], py: NECK[1], rot: HEAD_REST * D2R, tx: HEAD_SHIFT },
    { name: 'orn', parent: 'skull', px: ORN[0], py: ORN[1] },
    { name: 'tassel0', parent: 'orn', px: TASSEL[0][0], py: TASSEL[0][1] }, { name: 'tassel1', parent: 'tassel0', px: TASSEL[1][0], py: TASSEL[1][1] },
    { name: 'ribbon0', parent: 'orn', px: RIBBON[0][0], py: RIBBON[0][1] }, { name: 'ribbon1', parent: 'ribbon0', px: RIBBON[1][0], py: RIBBON[1][1] },
    { name: 'earring0', parent: 'skull', px: EARRING[0][0], py: EARRING[0][1] }, { name: 'earring1', parent: 'earring0', px: EARRING[1][0], py: EARRING[1][1] },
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
    { bone: 'skirtL', tx: 322, ty: 838, k: 130, c: 11, hang: 0.5, limit: 0.14, wind: 0.3 },
    { bone: 'skirtC', tx: 500, ty: 845, k: 160, c: 12, hang: 0.5, limit: 0.09, wind: 0.15 },
    { bone: 'skirtR', tx: 678, ty: 838, k: 130, c: 11, hang: 0.5, limit: 0.14, wind: 0.3 },
    { bone: 'tassel0', tx: TASSEL[1][0], ty: TASSEL[1][1], k: 110, c: 6.5, hang: 0.9, limit: 0.22 },
    { bone: 'tassel1', tx: TASSEL[2][0], ty: TASSEL[2][1], k: 85, c: 5.5, hang: 0.9, limit: 0.4 },
    { bone: 'ribbon0', tx: RIBBON[1][0], ty: RIBBON[1][1], k: 150, c: 8, hang: 0.8, limit: 0.16, wind: 0.5 },
    { bone: 'ribbon1', tx: RIBBON[2][0], ty: RIBBON[2][1], k: 110, c: 6.5, hang: 0.8, limit: 0.28, wind: 0.8 },
    { bone: 'earring0', tx: EARRING[1][0], ty: EARRING[1][1], k: 130, c: 6, hang: 0.9, limit: 0.3 },
    { bone: 'earring1', tx: EARRING[2][0], ty: EARRING[2][1], k: 95, c: 5, hang: 0.9, limit: 0.45 },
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
  // how much a point of the head layer belongs to the ornament (flower and bow turn as one rigid piece)
  function ornW(x, y) {
    const f = 1 - sstep(62, 84, Math.hypot(x - FLOWER[0], y - FLOWER[1]));
    const bx = Math.abs(x - BOW[0]) / 70, by = Math.abs(y - (BOW[1] + 4)) / 74, b = 1 - sstep(0.82, 1.08, Math.max(bx, by));
    return Math.max(f, b * sstep(660, 684, x));
  }
  // Where the head layer's side hair meets the back hair. The back-hair layer starts at a rounded line (tex/manifest.json
  // `_line`); from a little above that line down, the head layer's hair rides the back hair's bones instead of the skull,
  // so the two layers stay in register when the skull is turned (its rest correction, a nod, a tilt). The face is exempt.
  // The line falls away steeply at the far sides; a steep line would give neighbouring mesh points opposite weights
  // (a saw-tooth edge), so its slope is limited to 0.5: at the sides the hand-over simply starts higher up.
  let LINE = null;
  function lineY(x) {
    if (!LINE) { const raw = g.CLAUDE_TEX._line; LINE = raw.map(p => [p[0], Math.min.apply(null, raw.map(q => q[1] + 0.5 * Math.abs(p[0] - q[0])))]); }
    const Ln = LINE; if (x <= Ln[0][0]) return Ln[0][1] - 0.5 * (Ln[0][0] - x);
    for (let i = 1; i < Ln.length; i++) if (x <= Ln[i][0]) { const a = Ln[i - 1], b = Ln[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
    const e = Ln[Ln.length - 1]; return e[1] - 0.5 * (x - e[0]);
  }
  const lowW = (x, y) => { const l = lineY(x); return sstep(l - 45, l + 20, y) * sstep(125, 185, Math.abs(x - 500)); };
  function headBind(x, y) {
    // bead string and tassel
    if (x > 650 && x < 686 && y > 236 && y < 412) { const w = sstep(240, 268, y) * (1 - sstep(680, 686, x)) * sstep(650, 655, x); return mix(chainWeights(x, y, TASSEL, ['tassel0', 'tassel1'], 'orn'), w, one('orn'), 1 - w); }
    // ribbon tails under the bow
    if (x > 716 && x < 784 && y > 304 && y < 402) { const w = sstep(306, 334, y); return mix(chainWeights(x, y, RIBBON, ['ribbon0', 'ribbon1'], 'orn'), w, one('orn'), 1 - w); }
    // earring
    if (x > 626 && x < 656 && y > 362 && y < 448) { const w = sstep(362, 380, y); return mix(chainWeights(x, y, EARRING, ['earring0', 'earring1'], 'skull'), w, one('skull'), 1 - w); }
    const o = ornW(x, y);
    if (o > 0) return mix(one('orn'), o, one('skull'), 1 - o);
    // side strands that hang below the head: hand them to the same springs the back hair uses, so the two layers move together
    const low = lowW(x, y);
    if (low > 0) return mix(hairBind(x, y), low, one('skull'), 1 - low);
    return one('skull');
  }

  // ---- whole-figure pose sprites (none yet; bound almost rigidly, as on GPT) --------------------
  function standBind(x, y) {
    const up = sstep(520, 420, y) * 0.45, gr = sstep(866, 896, y);
    return mix(one('head'), up, mix(one('hip'), 1 - gr, one('root'), gr), 1 - up);
  }
  function sitBind(x, y) {
    const up = sstep(620, 540, y) * 0.35, gr = sstep(820, 885, y);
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
  const EXT = () => g.CLAUDE_EXT || '.png';
  const T = (n, m) => Object.assign({ name: n, file: n + EXT() }, g.CLAUDE_TEX[n], m);

  const rig = {
    name: 'claude', size: 1024, view: { x: 50, y: -40, w: 900, h: 990 }, ground: 905,
    params: { headX: 0, headY: 0, headZ: 0, headTx: 0, headTy: 0, bodyZ: 0, lean: 0, bob: 0, breath: 0, eyeL: 1, eyeR: 1, mouth: 0,
      legL: 0, legR: 0, legLx: 0, legRx: 0, jump: 0, squash: 0, flower: 0, wind: 0 },
    bones, springs,
    build() {
      const F = g.CLAUDE_TEX._face, eyeCy = e => F[e].y0 + (F[e].y1 - F[e].y0) * 0.62;
      const face = { bind: () => one('skull'), aux: () => 1, deform: headDeform };
      this.layers = [
        T('hair_back', { z: 0, step: 26, bind: hairBind, aux: (x, y) => sstep(552, 446, y), deform: headDeform }),
        T('leg_l', { z: 2, step: 26, bind: () => one('legL') }), T('leg_r', { z: 3, step: 26, bind: () => one('legR') }),
        T('body', { z: 4, step: 20, bind: bodyBind }),
        // the dome turn fades out where the head layer's side strands hang below the chin, like the back hair behind them
        T('head', { z: 10, step: 22, bind: headBind, aux: (x, y) => 1 - lowW(x, y), deform: headDeform }),
        T('eye_l', { z: 11, step: 14, bind: () => one('skull'), deform: eyeDeform(eyeCy('eye_l'), 'eyeL') }), T('eye_r', { z: 11.1, step: 14, bind: () => one('skull'), deform: eyeDeform(eyeCy('eye_r'), 'eyeR') }),
        T('eye_l_closed', Object.assign({ z: 11.2, step: 14 }, face)), T('eye_r_closed', Object.assign({ z: 11.3, step: 14 }, face)),
        T('mouth_smile', Object.assign({ z: 12, step: 12 }, face)), T('mouth_open', { z: 12.1, step: 12, bind: () => one('skull'), deform: mouthDeform(F.mouth_open.cx, F.mouth_open.cy) }),
      ];
      this.rigLayers = this.layers.map(l => l.name);
      const PO = g.CLAUDE_POSES || {};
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
      B('orn').rot = P.flower * D2R;                                                    // positive = the flower droops outward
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
  g.ClaudeRig = rig;
})(typeof window !== 'undefined' ? window : globalThis);
