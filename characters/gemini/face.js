/* Pet face life (NB3 parted heads; shared by GPT, later Claude and Gemini): the face's own life. Eyes that dart and come back, and short expression moments while idle.
 * Works on the parameter object the director builds each frame (after the engine's blink), so blinks still happen.
 * Expressions are parameter sets on the parted head; new face sheets (batch 2) add more slots, the scheduler stays.
 * Usage: const face = DeepSeekFace(); director idle hook: (o, c) => { motions.idle(o, c); face.idle(o, c); }
 *        face.play('wink') for a reaction (click, event); face.look(x, y) / face.look(null) to follow a point. */
(function (g) {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sm = u => u * u * (3 - 2 * u);
  // value(u) for u in [0,1] over the moment: in 18%, hold, out 22%
  const env = (u, a = 0.18, b = 0.22) => u < a ? sm(u / a) : u > 1 - b ? sm((1 - u) / b) : 1;

  // each moment: duration (s) and what it does to the parameters at full strength (k = envelope 0..1, u = progress)
  const MOMENTS = {
    wink:     { dur: 0.9, w: 3, fn: (o, k) => { o.eyeR = Math.min(o.eyeR, 1 - k); if (k > 0.5) o.mCat = 1; o.brow += 0.25 * k; o.headZ += 3 * k; } },
    smug:     { dur: 2.4, w: 3, fn: (o, k) => { o.eyeL = Math.min(o.eyeL, 1 - 0.42 * k); o.eyeR = Math.min(o.eyeR, 1 - 0.42 * k); if (k > 0.5) o.mCat = 1; o.brow -= 0.35 * k; o.headY -= 0.12 * k; o.headZ -= 2.5 * k; } },
    pout:     { dur: 2.2, w: 2, fn: (o, k) => { o.pout = Math.max(o.pout, k); o.brow -= 0.45 * k; o.headZ += 2 * k; } },
    gasp:     { dur: 1.3, w: 2, fn: (o, k, u) => { o.surprise = Math.max(o.surprise, k); o.brow += k; o.eyeY -= 0.25 * k; o.headY -= 0.15 * k; } },
    hum:      { dur: 2.6, w: 3, fn: (o, k, u) => { o.mouth = Math.max(o.mouth, k * (0.35 + 0.25 * Math.sin(u * 40))); o.brow += 0.3 * k; o.headZ += 3.5 * k * Math.sin(u * 9); } },
    peek:     { dur: 2.2, w: 3, fn: (o, k, u) => { const s = u < 0.5 ? -1 : 1; o.eyeX = s * 0.85 * k; o.headX += s * 0.35 * k; o.brow += 0.15 * k; } },
    blep:     { dur: 1.6, w: 2, fn: (o, k) => { if (k > 0.5) { o.eSmile = 1; o.mBlep = 1; } o.headZ += 4 * k; } },
    sparkle:  { dur: 1.8, w: 1, fn: (o, k) => { if (k > 0.5) { o.mGrin = 1; } o.star = Math.max(o.star || 0, k); o.brow += 0.3 * k; } },
    giggle:   { dur: 1.5, w: 2, fn: (o, k, u) => { if (k > 0.5) { o.eSmile = 1; o.mGrin = 1; } o.blush = Math.max(o.blush || 0, 0.5 * k); o.headZ += 3 * k * Math.sin(u * 30); } },
    huff:     { dur: 2.0, w: 1, fn: (o, k) => { if (k > 0.5) o.bAngry = 1; o.pout = Math.max(o.pout, k); o.headX -= 0.25 * k; o.headZ -= 3 * k; } },
    doze:     { dur: 3.4, w: 0, fn: (o, k, u) => { const d = Math.min(1, u * 2.2) * (u > 0.82 ? 0 : 1); o.eyeL = Math.min(o.eyeL, 1 - 0.58 * d * k); o.eyeR = Math.min(o.eyeR, 1 - 0.58 * d * k); o.headY += 0.35 * d * k; if (u > 0.82) { o.surprise = Math.max(o.surprise, k * 0.6); o.brow += 0.8 * k; } } },
  };

  g.NB3Face = g.NB3Face || function (opts = {}) {
    const st = { gx: 0, gy: 0, tx: 0, ty: 0, nextSac: 1.5, m: null, mt: 0, nextM: 6 + 6 * Math.random(), quiet: 0, target: null };
    const pick = r => { let tot = 0; for (const k in MOMENTS) tot += MOMENTS[k].w; let x = r() * tot; for (const k in MOMENTS) { x -= MOMENTS[k].w; if (x <= 0) return k; } return 'wink'; };
    return {
      play(name) { if (MOMENTS[name]) { st.m = name; st.mt = 0; } },
      look(x, y) { st.target = x == null ? null : [clamp(x, -1, 1), clamp(y, -1, 1)]; },
      // call from the director's idle hook; c = { t, dt, r }; busy = an action clip is playing (no idle moments then)
      idle(o, c, busy) {
        const { t, dt, r } = c;
        // eyes: hold, then dart (fast) to a new point; back to the viewer often
        if (st.target) { st.tx = st.target[0]; st.ty = st.target[1]; }
        else if (t > st.nextSac) { const home = r() < 0.45; st.tx = home ? 0 : (r() * 2 - 1) * 0.7; st.ty = home ? 0 : (r() * 2 - 1) * 0.45; st.nextSac = t + 0.7 + r() * 2.6; }
        const k = 1 - Math.exp(-dt * (st.target ? 9 : 22)); st.gx += (st.tx - st.gx) * k; st.gy += (st.ty - st.gy) * k;
        o.eyeX = st.gx; o.eyeY = st.gy;
        if (opts.headFollow) { o.headX += opts.headFollow * st.gx; o.headY += opts.headFollow * 0.6 * st.gy; }   // fixed irises: the head does the looking
        // moments
        st.quiet = busy ? 0 : st.quiet + dt;
        if (!st.m && !busy && t > st.nextM) { st.m = st.quiet > 60 && r() < 0.5 ? 'doze' : pick(r); st.mt = 0; }
        if (st.m) {
          const M = MOMENTS[st.m]; st.mt += dt; const u = Math.min(1, st.mt / M.dur);
          M.fn(o, env(u), u);
          if (u >= 1) { if (st.m === 'doze') st.quiet = 0; st.m = null; st.nextM = t + 7 + r() * 11; }
        }
      },
      MOMENTS,
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
