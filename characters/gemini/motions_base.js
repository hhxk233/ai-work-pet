/* Gemini「猫娘」— what only this character does. Idle, walking and clip playback are engine/director.js.
 * Actions are timelines of drawn poses (tex/poses/); the click reaction needs no extra drawing. */
(function (g) {
  'use strict';
  const { track, sstep } = g.PetEngine;
  const TAU = Math.PI * 2;
  const { win, dips } = g.PetEngine.motion;

  const CLIPS = {
    // 招手：像招财猫一样抬起爪子 → 一下一下地招 → 放下
    wave: {
      dur: 3.9, soft: true,
      poses: [[0.25, 'wave0'], [0.8, 'wave1'], [1.25, 'wave0'], [1.7, 'wave1'], [2.15, 'wave0'], [2.6, 'wave1'], [3.05, 'wave0'], [3.5, 'rig']],
      fn(t) {
        const on = win(0.3, 3.45, t, 0.25), sw = Math.sin((t - 0.35) * TAU / 0.9);
        return { bob: 4.5 * dips([0.25, 3.5], t) - 1.8 * on * Math.abs(sw), headZ: on * 1.8 * sw, bodyZ: on * 1.2 * sw };
      },
    },
    // 喝牛奶：捧着瓶子看 → 咕嘟咕嘟喝 → 歇一下 → 再喝 → 收起
    milk: {
      dur: 9.0, soft: true,
      poses: [[0.25, 'milk0'], [1.6, 'milk1'], [4.0, 'milk0'], [5.1, 'milk1'], [7.4, 'milk0'], [8.5, 'rig']],
      fn(t) {
        const drink = win(1.7, 3.95, t, 0.2) + win(5.2, 7.35, t, 0.2), hold = win(0.3, 8.45, t, 0.3);
        return { bob: 4.5 * dips([0.25, 8.5], t) + 1.8 * dips([1.6, 4.0, 5.1, 7.4], t) + drink * 0.7 * Math.sin(t * TAU * 2.4), headZ: hold * 0.8 * Math.sin(t * TAU * 0.4) - drink * 1.2, bodyZ: hold * 0.5 * Math.sin(t * TAU * 0.4 + 0.5) };
      },
    },
    // 洗脸：用爪子蹭蹭脸颊 → 举到耳朵边蹭，耳朵被压下去 → 再蹭脸颊 → 再蹭耳朵 → 收起
    // (No licking: the user found the first sheet's tongue figure odd. wash2 and wash3 are the rub-only sheet wash_v2.)
    wash: {
      dur: 7.6, soft: true,
      poses: [[0.25, 'wash2'], [1.9, 'wash3'], [3.6, 'wash2'], [5.0, 'wash3'], [6.7, 'wash2'], [7.1, 'rig']],
      fn(t) {
        const rub = win(0.35, 7.0, t, 0.25);
        return { bob: 4.5 * dips([0.25, 7.1], t) + 1.6 * dips([1.9, 3.6, 5.0, 6.7], t) + rub * 0.7 * Math.sin(t * TAU * 1.6 + 0.8), headZ: rub * 1.6 * Math.sin(t * TAU * 1.6), bodyZ: rub * 0.6 * Math.sin(t * TAU * 1.6 + 0.4) };
      },
    },
    // 打盹：抱着尾巴坐着犯困 → 团成一团睡着 → 醒来坐起 → 收起
    nap: {
      dur: 11.6,
      poses: [[0.3, 'nap0'], [3.9, 'nap1'], [9.7, 'nap0'], [11.1, 'rig']],
      fn(t) {
        const doze = win(0.4, 3.85, t, 0.4) + win(9.8, 11.05, t, 0.3), lie = win(4.0, 9.65, t, 0.4);
        const nod = Math.pow(0.5 - 0.5 * Math.cos(t * TAU / 1.7), 3);                      // slow droop, quick recovery
        return { bob: 4.5 * dips([0.3, 11.1], t) + 3 * dips([3.9, 9.7], t) + doze * 2.5 * nod, headZ: doze * 2.4 * nod, squash: -0.014 * lie * Math.sin(t * TAU / 3.4) + 0.006 * doze * nod };
      },
    },
    // 思考：托着下巴“唔…” → 竖起手指“想到了！”耳朵一竖，轻跳一下 → 收起
    think: {
      dur: 6.3,
      poses: [[0.3, 'think0'], [3.6, 'think1'], [5.7, 'rig']],
      fn(t) {
        const hold = win(0.4, 3.55, t, 0.4), hop = track([[3.65, 0], [3.83, 1, 'out'], [4.2, 0, 'in']], t) * (t > 3.65 ? 1 : 0);
        return { bob: 4.5 * dips([0.3, 5.7], t), jump: 14 * hop, squash: track([[3.5, 0], [3.64, 0.035, 'io'], [3.76, -0.03, 'out'], [4.18, -0.01], [4.3, 0.035, 'out'], [4.7, 0, 'io']], t),
          headZ: hold * (1.6 + 1.0 * Math.sin(t * TAU * 0.45)), bodyZ: hold * 0.6 * Math.sin(t * TAU * 0.45 + 0.5) };
      },
    },
    // 记笔记：低头写 → 铅笔抵着嘴想一想 → 接着写 → 收起
    notes: {
      dur: 9.6,
      poses: [[0.3, 'notes0'], [3.4, 'notes1'], [5.6, 'notes0'], [9.1, 'rig']],
      fn(t) {
        const write = win(0.4, 3.35, t, 0.3) + win(5.7, 9.05, t, 0.3), think = win(3.5, 5.55, t, 0.3);
        const burst = 0.5 + 0.5 * Math.sin(t * 1.9) > 0.3 ? 1 : 0.3;                       // writes a few words, stops, writes on
        return { bob: 4.5 * dips([0.3, 9.1], t) + 2 * dips([3.4, 5.6], t) + write * burst * 0.4 * Math.sin(t * TAU * 5.0), headZ: write * 0.8 * Math.sin(t * 1.1) + think * (1.2 + 0.9 * Math.sin(t * TAU * 0.55)), bodyZ: write * 0.4 * Math.sin(t * 1.1 + 0.5) };
      },
    },
    // 盯屏幕：坐着看平板 → 凑近，一只耳朵转开 → 接着看 → 收起
    screen: {
      dur: 9.8,
      poses: [[0.3, 'screen0'], [3.6, 'screen1'], [6.2, 'screen0'], [9.3, 'rig']],
      fn(t) {
        const watch = win(0.5, 9.25, t, 0.4), lean = win(3.7, 6.15, t, 0.3);
        return { bob: 4.5 * dips([0.3, 9.3], t) + 2.2 * dips([3.6, 6.2], t), headZ: watch * 0.7 * Math.sin(t * TAU * 0.3) + lean * 0.8 * Math.sin(t * TAU * 0.9), bodyZ: 0 };
      },
    },
    // 被指出问题：耳朵垂下、脸红对手指 → 捂脸 → 再对手指 → 收起
    shy: {
      dur: 7.2,
      poses: [[0.3, 'shy0'], [2.8, 'shy1'], [5.0, 'shy0'], [6.7, 'rig']],
      fn(t) {
        const fid = win(0.4, 2.75, t, 0.3) + win(5.1, 6.65, t, 0.3), hide = win(2.9, 4.95, t, 0.25);
        return { bob: 4.5 * dips([0.3, 6.7], t) + 2 * dips([2.8, 5.0], t) + hide * 0.7 * Math.sin(t * TAU * 3.2), squash: 0.01 * (fid + hide),
          headZ: fid * 1.0 * Math.sin(t * TAU * 0.6) + hide * 1.6 * Math.sin(t * TAU * 1.6), bodyZ: fid * 0.8 * Math.sin(t * TAU * 0.6 + 0.5) + hide * 0.8 * Math.sin(t * TAU * 1.6 + 0.4) };
      },
    },
    // 扑星星：伏低盯着，屁股扭两下 → 一跃 → 扑住，开心 → 收起
    star: {
      dur: 7.4, cut: true,
      poses: [[0.3, 'star0'], [2.75, 'star1'], [6.9, 'rig']],
      fn(t) {
        const stalk = win(0.5, 2.3, t, 0.3), hop = t > 2.45 && t < 2.95 ? Math.sin((t - 2.45) / 0.5 * Math.PI) : 0, got = win(3.0, 6.85, t, 0.3);
        return { bob: 4.5 * dips([0.3, 6.9], t), jump: 30 * hop, bodyZ: stalk * 2.4 * Math.sin(t * TAU * 2.6) * sstep(1.2, 1.6, t),      // the wiggle before the pounce
          squash: track([[2.2, 0], [2.42, 0.05, 'io'], [2.52, -0.04, 'out'], [2.9, -0.01], [3.02, 0.05, 'out'], [3.4, 0, 'io']], t) - 0.008 * got * Math.sin(t * TAU * 1.4), headZ: got * 1.4 * Math.sin(t * TAU * 0.9) };
      },
    },
    // 猫式伸懒腰：趴下前爪往前伸、打哈欠 → 坐起来举手 → 收起
    stretch: {
      dur: 6.6,
      poses: [[0.3, 'stretch0'], [3.3, 'stretch1'], [6.1, 'rig']],
      fn(t) {
        const low = win(0.4, 3.25, t, 0.5), up = win(3.4, 6.05, t, 0.4);
        return { bob: 4.5 * dips([0.3, 6.1], t) + 3 * dips([3.3], t), squash: 0.02 * low * (0.5 - 0.5 * Math.cos((t - 0.4) * TAU / 2.9)) - 0.025 * up, headZ: up * 1.2 * Math.sin(t * 1.9), bodyZ: up * 0.8 * Math.sin(t * 1.9 + 0.5) };
      },
    },
    // 跳：先蹲，再跳起来，落地回弹
    jump: {
      dur: 1.9, cut: true,
      poses: [[0.12, 'jump0'], [0.5, 'jump1'], [1.12, 'jump0'], [1.42, 'rig']],
      fn(t) {
        const air = t > 0.5 && t < 1.12 ? Math.sin((t - 0.5) / 0.62 * Math.PI) : 0;
        return { jump: 72 * air, squash: track([[0, 0], [0.12, 0], [0.42, 0.05, 'io'], [0.52, -0.05, 'out'], [1.08, -0.02, 'io'], [1.16, 0.06, 'out'], [1.45, 0, 'io']], t) };
      },
    },
    // 点一下的回应：眯眼笑着轻轻一跳，耳朵一竖，尾巴弯成开心的弧线
    happy: {
      dur: 1.8, poses: [],
      fn(t) {
        const hop = track([[0.12, 0], [0.3, 1, 'out'], [0.7, 0, 'in']], t) * (t > 0.12 ? 1 : 0);
        const up = track([[0, 0], [0.25, 1, 'out'], [1.2, 1], [1.7, 0, 'io']], t);                       // tail held up in a happy curl
        return {
          jump: hop * 20, bob: track([[0, 0], [0.12, 5, 'io'], [0.3, 0, 'out'], [0.7, 0], [0.82, 3, 'out'], [1.2, 0, 'io']], t),
          squash: track([[0, 0], [0.12, 0.045, 'io'], [0.24, -0.03, 'out'], [0.68, -0.01], [0.82, 0.04, 'out'], [1.2, 0, 'io']], t),
          mouth: track([[0, 0], [0.1, 1, 'out'], [1.3, 1], [1.65, 0, 'io']], t), eyeMax: track([[0, 1], [0.1, 0, 'in'], [1.25, 0], [1.43, 1, 'out']], t),
          headZ: track([[0, 0], [0.3, 4, 'out'], [0.8, -3, 'io'], [1.3, 0, 'io']], t),
          tail: 26 * up + 7 * up * Math.sin(t * TAU * 2.6),
          earL: 7 * hop - 4 * up, earR: -7 * hop + 4 * up,                                               // ears flatten on the hop, then stand up
        };
      },
    },
  };

  // Idle: the tail is never quite still (a slow sway with a quicker flick of the tip now and then); one ear
  // twitches once in a while; long hair in a light breeze.
  function idle(o, c) {
    const t = c.t, r = c.r, st = c.state;
    o.wind *= 0.3;                                                         // long heavy hair: a breeze, not a gust
    o.headZ *= 0.6;                                                        // the user found the head too tilted: sway less
    let tl = 7 * Math.sin(t * 0.85) + 3 * Math.sin(t * 2.1 + 0.6);
    const fk = st.flick || (st.flick = { t: -1, next: 3.2 });
    if (fk.t < 0 && t > fk.next) fk.t = 0;
    if (fk.t >= 0) { fk.t += c.dt; tl += 12 * track([[0, 0], [0.16, 1, 'out'], [0.36, -0.35, 'io'], [0.6, 0.3, 'io'], [0.95, 0, 'io']], fk.t); if (fk.t > 0.95) { fk.t = -1; fk.next = t + 5 + r() * 7; } }
    o.tail = tl;
    const tw = st.twitch || (st.twitch = { t: -1, side: 0, next: 5 }); if (tw.t < 0 && t > tw.next) { tw.t = 0; tw.side = r() < 0.5 ? 0 : 1; }
    if (tw.t >= 0) { tw.t += c.dt; const a = track([[0, 0], [0.08, 1, 'out'], [0.18, -0.4, 'io'], [0.3, 0.5, 'io'], [0.5, 0, 'io']], tw.t) * 9; if (tw.side) o.earR = a; else o.earL = -a; if (tw.t > 0.5) { tw.t = -1; tw.next = t + 4 + r() * 7; } }
  }
  // Walking: the tail is carried a little higher and swings against the steps; the ears bounce.
  function walk(c) {
    return { tail: 8 + 7 * Math.sin(c.ph - 1.2) - c.dir * 3, earL: -3 * Math.abs(c.s), earR: 3 * Math.abs(c.s), headZ: -1.4 * Math.sin(c.ph - 0.9) + c.dir * 0.8 };   // smaller head roll than the shared walk
  }
  g.GeminiMotionsBase = { CLIPS, idle, walk };
})(typeof window !== 'undefined' ? window : globalThis);
