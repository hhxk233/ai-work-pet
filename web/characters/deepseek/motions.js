/* 大肥鱼 (NB3 build, 2026-12-11): action clips on arm layers with the live parted head.
 *
 * Standing actions switch only an arm drawing (a<Name> weights, winner-take-all in the rig, hard cut riding on a small
 * squash), so she keeps blinking, looking around and making faces while she eats, waves or reads her phone.
 * Sitting and lying poses (laptop, typing, rest, lying on the big whale) are still whole drawings from v05.
 * Face slots: eSmile/eFlat/eDizzy (eyes), bAngry/bWorried, mGrin/mCat/mBlep/mWail/mChew/mA..mO, blush, sweat, tears, star.
 */
(function (g) {
  'use strict';
  const { track, sstep } = g.PetEngine;
  const TAU = Math.PI * 2;
  const { win, dips } = g.PetEngine.motion;
  const M = g.DeepSeekMotions;                                 // the v05 clips for the sitting / lying poses, idle and walk
  const on = (t, ...w) => w.some(([a, b]) => t >= a && t < b) ? 1 : 0;   // a hard 0/1 over windows
  const pop = (ts, t) => track([[0, 0]].concat(...ts.map(x => [[x - 0.001, 0], [x + 0.06, 0.03, 'out'], [x + 0.18, -0.012, 'io'], [x + 0.32, 0, 'io']])), t);   // squash-and-settle at each arm switch
  const sway = (t, f, a) => a * Math.sin(t * TAU * f);

  const CLIPS = {
    // 吃白米饭：端碗 → 舀一勺送到嘴边（张嘴）→ 鼓着腮帮子嚼，眯眼笑 → 三口 → 收起
    rice: {
      dur: 12.7, poses: [],
      fn(t) {
        const spoon = on(t, [2.5, 3.3], [5.6, 6.4], [8.7, 9.5]), held = on(t, [0.25, 12.25]);
        const chew = win(3.35, 4.9, t) + win(6.45, 8.0, t) + win(9.55, 11.1, t), open = win(2.75, 3.3, t, 0.12) + win(5.85, 6.4, t, 0.12) + win(8.95, 9.5, t, 0.12);
        return {
          aRice_hold: held * (1 - spoon), aRice_spoon: spoon,
          squash: pop([0.25, 2.5, 3.3, 5.6, 6.4, 8.7, 9.5, 12.25], t),
          mChew: chew > 0.3 ? 1 : 0, eSmile: chew > 0.3 ? 1 : 0, blush: 0.5 * chew, mouth: open, eyeY: 0.55 * (held - chew) * (1 - open), eyeX: -0.25 * (held - chew),
          bob: 4.5 * dips([0.25, 12.25], t) + chew * 1.5 * Math.sin(t * TAU * 3.1),
          headZ: chew * 2 * Math.sin(t * TAU * 1.55) - open * 2, headY: 0.12 * (held - chew) - 0.1 * open, headX: -0.08 * held,
          tail: chew * 10 * Math.sin(t * TAU * 1.1) + 4,
        };
      },
    },
    // 思考：拳头抵下巴，眯眼往上看“唔…” → 想到了！星星眼，举手欢呼跳一下
    think: {
      dur: 6.9, poses: [],
      fn(t) {
        const hold = win(0.35, 4.5, t, 0.4), idea = on(t, [4.6, 6.4]), hop = track([[4.75, 0], [4.95, 1, 'out'], [5.4, 0, 'in']], t) * (t > 4.75 ? 1 : 0);
        return {
          aThink: on(t, [0.3, 4.6]), aCheer: idea, squash: pop([0.3, 4.6, 6.4], t) + track([[4.6, 0], [4.72, 0.05, 'io'], [4.84, -0.035, 'out'], [5.35, -0.01], [5.5, 0.045, 'out'], [5.85, 0, 'io']], t),
          eyeMax: 1 - 0.42 * hold, eyeY: -0.7 * hold, eyeX: 0.45 * hold, bWorried: hold > 0.5 ? 1 : 0, pout: 0.6 * hold,
          star: idea, mGrin: idea, headZ: hold * (5.5 + 1.3 * Math.sin((t - 1.2) * TAU * 0.5)), headY: -0.12 * hold, headX: -0.1 * hold, bodyZ: -1.6 * hold,
          jump: hop * 24, tail: hold * (-6 + 4 * Math.sin(t * TAU * 0.45)) + hop * 14, earL: -12 * hop, earR: 12 * hop,
          bob: 4.5 * dips([0.3, 6.4], t),
        };
      },
    },
    // 挥手：手举到脸旁左右摆，笑着打招呼
    wave: {
      dur: 3.9, poses: [],
      fn(t) {
        const w = win(0.3, 3.45, t, 0.25), ph = Math.floor((t - 0.3) / 0.42) % 2;
        return {
          aWave_a: on(t, [0.3, 3.5]) * (ph ? 0 : 1), aWave_b: on(t, [0.3, 3.5]) * ph, squash: pop([0.3, 3.5], t),
          mGrin: w > 0.5 ? 1 : 0, eyeX: 0, eyeY: 0, headZ: w * 3.5 * Math.sin((t - 0.3) * TAU / 0.84), bodyZ: w * 1.4 * Math.sin((t - 0.3) * TAU / 0.84), headX: 0.06 * w,
          tail: w * 10 * Math.sin(t * TAU * 1.2), bob: 4.5 * dips([0.3, 3.5], t),
        };
      },
    },
    // 伸懒腰：小拳头举到耳边（Q 版短手，user 2026-12-11：举过头顶的手太长），眯成一条缝打哈欠，伸一伸，眼角挤出一点泪 → 放下
    stretch: {
      dur: 4.6, poses: [],
      fn(t) {
        const up = win(0.5, 3.1, t, 0.3);
        return {
          aStretch_mid: on(t, [0.3, 3.3]), squash: pop([0.3, 3.3], t) - 0.045 * up - 0.02 * up * Math.sin((t - 0.5) * TAU * 0.8),
          eFlat: up > 0.5 ? 1 : 0, mO: up > 0.5 ? 1 : 0, tears: on(t, [3.0, 4.4]) * 0.8, headY: -0.15 * up, headZ: 2.5 * up * Math.sin(t * 1.9),
          bodyZ: 1.5 * up * Math.sin(t * 1.9 + 0.5), tail: up * 12 * Math.sin(t * 2.4), bob: 4.5 * dips([0.3, 3.4], t),
        };
      },
    },
    // 抱鲸鱼：抱着小鲸鱼蹭一蹭（脸红眯眼）→ 趴到大鲸鱼上眯一会儿 → 起来
    whale: {
      dur: 10.6,
      poses: [[4.0, 'whale1'], [8.9, 'rig']],
      fn(t) {
        const hug = win(0.35, 3.95, t, 0.4) + win(8.95, 10.05, t, 0.3), lie = win(4.05, 8.85, t, 0.4);
        return { aWhale: on(t, [0.3, 4.0], [8.9, 10.1]), squash: pop([0.3, 10.1], t) - 0.012 * lie * Math.sin(t * TAU / 3.2),
          eSmile: hug > 0.5 ? 1 : 0, blush: 0.8 * hug, mCat: hug > 0.5 ? 1 : 0,
          bob: 4.5 * dips([0.3, 8.9, 10.1], t) + 3 * dips([4.0], t), bodyZ: hug * 3.2 * Math.sin(t * TAU * 0.55), headZ: hug * 4 * Math.sin(t * TAU * 0.55 - 0.5), tail: hug * 11 * Math.sin(t * TAU * 0.55 + 1) };
      },
    },
    // 电脑 / 敲键盘：抱着合上的电脑（新手臂）→ 坐下打字（v05 坐姿画稿）→ 抱起来收好
    laptop: {
      dur: 12.4,
      poses: [[1.6, 'laptop1'], [2.5, 'laptop2'], [7.3, 'laptop3'], [9.85, 'laptop1'], [10.7, 'rig']],
      fn(t) { const v = M.CLIPS.laptop.fn(t); return Object.assign(v, { aLaptop: on(t, [0.25, 1.6], [10.7, 11.9]), squash: (v.squash || 0) + pop([0.25, 11.9], t) }); },
    },
    typing: {
      dur: 12.4,
      poses: [[1.6, 'typing1'], [2.5, 'typing2'], [3.2, 'typing3'], [9.2, 'typing2'], [9.85, 'typing1'], [10.7, 'rig']],
      fn(t) { const v = M.CLIPS.typing.fn(t); return Object.assign(v, { aLaptop: on(t, [0.25, 1.6], [10.7, 11.9]), squash: (v.squash || 0) + pop([0.25, 11.9], t) }); },
    },
    rest: M.CLIPS.rest,
    // 跳：蹲下 → 双手举起跳，眯眼大笑 → 落地回弹
    jump: {
      dur: 1.9, poses: [],
      fn(t) {
        const air = t > 0.5 && t < 1.12 ? Math.sin((t - 0.5) / 0.62 * Math.PI) : 0, up = on(t, [0.45, 1.25]);
        return { aCheer: up, eSmile: up, mGrin: up, jump: 70 * air, squash: track([[0, 0], [0.12, 0], [0.42, 0.05, 'io'], [0.52, -0.05, 'out'], [1.08, -0.02, 'io'], [1.16, 0.06, 'out'], [1.45, 0, 'io']], t), tail: 14 * air, earL: -10 * air, earR: 10 * air };
      },
    },
    // 点一下的回应：眯眼笑着轻跳
    happy: {
      dur: 1.7, poses: [],
      fn(t) {
        const hop = track([[0.12, 0], [0.3, 1, 'out'], [0.7, 0, 'in']], t) * (t > 0.12 ? 1 : 0), face = on(t, [0.1, 1.3]);
        return {
          jump: hop * 22, bob: track([[0, 0], [0.12, 5, 'io'], [0.3, 0, 'out'], [0.7, 0], [0.82, 3, 'out'], [1.2, 0, 'io']], t),
          squash: track([[0, 0], [0.12, 0.05, 'io'], [0.24, -0.035, 'out'], [0.68, -0.01], [0.82, 0.045, 'out'], [1.2, 0, 'io']], t),
          eSmile: face, mGrin: face, blush: 0.6 * face,
          headZ: track([[0, 0], [0.3, -4, 'out'], [0.8, 3, 'io'], [1.3, 0, 'io']], t), tail: 14 * Math.sin(t * TAU * 2.2) * (1 - sstep(1.0, 1.6, t)),
          earL: -12 * hop, earR: 12 * hop,
        };
      },
    },

    // ---- new (2026-12-11) -----------------------------------------------------------------------
    // 看盘：低头盯手机 → 跌了？冒汗皱眉 → 拉回来了！星星眼开心跳一下
    phone: {
      dur: 7.4, poses: [],
      fn(t) {
        const look = win(0.3, 6.9, t, 0.3), drop = win(2.3, 4.2, t, 0.25), up = win(4.5, 6.6, t, 0.2), hop = track([[4.55, 0], [4.75, 1, 'out'], [5.15, 0, 'in']], t) * (t > 4.55 ? 1 : 0);
        return {
          aPhone: on(t, [0.3, 6.9]), squash: pop([0.3, 6.9], t) + track([[4.45, 0], [4.55, 0.04, 'io'], [4.67, -0.03, 'out'], [5.1, 0], [5.22, 0.035, 'out'], [5.5, 0, 'io']], t),
          eyeY: 0.75 * look * (1 - up), eyeX: 0.08 * look, headY: 0.3 * look * (1 - up) - 0.1 * up,
          bWorried: drop > 0.5 ? 1 : 0, sweat: drop, mE: drop > 0.5 ? 1 : 0, star: up > 0.5 ? 1 : 0, mGrin: up > 0.5 ? 1 : 0,
          headZ: drop * 2 * Math.sin(t * TAU * 2.2) + up * 3, jump: hop * 18, tail: up * 12 * Math.sin(t * TAU * 1.6) - drop * 5, earL: -10 * hop, earR: 10 * hop,
          bob: 4.5 * dips([0.3, 6.9], t),
        };
      },
    },
    // 喝奶茶：两手捧杯，吸两口（嘴嘟起来，眯眼）→ 满足
    tea: {
      dur: 6.6, poses: [],
      fn(t) {
        const sip = win(1.0, 2.4, t, 0.15) + win(3.4, 4.8, t, 0.15), happy = win(4.9, 6.1, t, 0.2);
        return {
          aTea: on(t, [0.3, 6.2]), squash: pop([0.3, 6.2], t),
          mU: sip > 0.5 ? 1 : 0, eSmile: (sip + happy) > 0.5 ? 1 : 0, mCat: happy > 0.5 ? 1 : 0, blush: 0.5 * happy,
          headY: 0.08 * sip, headZ: happy * 3 * Math.sin(t * TAU * 0.9), tail: happy * 10 * Math.sin(t * TAU * 1.3) + sip * 4,
          bob: 4.5 * dips([0.3, 6.2], t) + sip * 0.8 * Math.sin(t * TAU * 2.5),
        };
      },
    },
    // 害羞：捧脸，脸红，眯眼扭来扭去
    shy: {
      dur: 4.6, poses: [],
      fn(t) {
        const s = win(0.3, 4.2, t, 0.3);
        return { aCheeks: on(t, [0.3, 4.2]), squash: pop([0.3, 4.2], t), eSmile: s > 0.5 ? 1 : 0, mCat: s > 0.5 ? 1 : 0, blush: s,
          bodyZ: s * 3.5 * Math.sin(t * TAU * 0.8), headZ: s * 5 * Math.sin(t * TAU * 0.8 - 0.6), tail: s * 12 * Math.sin(t * TAU * 1.6), bob: 4.5 * dips([0.3, 4.2], t) };
      },
    },
    // 比耶：歪头眨一只眼，露齿笑
    peace: {
      dur: 3.6, poses: [],
      fn(t) {
        const s = win(0.3, 3.2, t, 0.25), wink = win(0.8, 2.6, t, 0.12);
        return { aPeace: on(t, [0.3, 3.2]), squash: pop([0.3, 3.2], t), eyeR: 1 - wink, mGrin: s > 0.5 ? 1 : 0, headZ: 7 * s, headX: 0.1 * s, tail: s * 8 * Math.sin(t * TAU * 1.5), bob: 4.5 * dips([0.3, 3.2], t) };
      },
    },
    // 比心：双手举过头比一个大心，星星眼，轻轻一跳
    heart: {
      dur: 3.9, poses: [],
      fn(t) {
        const s = win(0.3, 3.5, t, 0.25), hop = track([[0.5, 0], [0.7, 1, 'out'], [1.1, 0, 'in']], t) * (t > 0.5 ? 1 : 0);
        return { aHeart: on(t, [0.3, 3.5]), squash: pop([0.3, 3.5], t), star: s > 0.5 ? 1 : 0, mGrin: s > 0.5 ? 1 : 0, blush: 0.5 * s, jump: 16 * hop,
          bodyZ: s * 2 * Math.sin(t * TAU * 0.7), headZ: s * 2.5 * Math.sin(t * TAU * 0.7), tail: s * 12 * Math.sin(t * TAU * 1.4), bob: 4.5 * dips([0.3, 3.5], t) };
      },
    },
    // 打哈欠：捂嘴打个大哈欠，眯成缝 → 眼角挂泪，困困的
    yawn: {
      dur: 4.4, poses: [],
      fn(t) {
        const y = win(0.4, 2.5, t, 0.3), after = win(2.5, 4.0, t, 0.3);
        return { aYawn: on(t, [0.3, 2.7]), squash: pop([0.3, 2.7], t) - 0.03 * y, eFlat: y > 0.5 ? 1 : 0, mO: y > 0.5 ? 1 : 0, tears: 0.9 * after,
          eyeMax: 1 - 0.45 * after, headY: -0.2 * y + 0.15 * after, headZ: 3 * y, tail: y * 6 * Math.sin(t * 2), bob: 4.5 * dips([0.3, 2.7], t) };
      },
    },
    // 吃饱了：摸摸肚子，眯眼满足
    pat: {
      dur: 4.6, poses: [],
      fn(t) {
        const s = win(0.3, 4.2, t, 0.3), rub = Math.sin(t * TAU * 1.1);
        return { aPat: on(t, [0.3, 4.2]), squash: pop([0.3, 4.2], t) + 0.006 * s * rub, eSmile: s > 0.5 ? 1 : 0, mCat: s > 0.5 ? 1 : 0, blush: 0.35 * s,
          bodyZ: s * 2 * rub, headZ: s * 2.5 * Math.sin(t * TAU * 0.55), tail: s * 9 * Math.sin(t * TAU * 0.9), bob: 4.5 * dips([0.3, 4.2], t) + s * 1.2 * rub };
      },
    },
    // 敬礼：一本正经（眉毛压低抿嘴）→ 绷不住笑了
    salute: {
      dur: 3.6, poses: [],
      fn(t) {
        const serious = win(0.3, 2.0, t, 0.15), grin = win(2.0, 3.2, t, 0.15);
        return { aSalute: on(t, [0.3, 3.2]), squash: pop([0.3, 3.2], t), bAngry: serious > 0.5 ? 1 : 0, mGrin: grin > 0.5 ? 1 : 0, eSmile: grin > 0.5 ? 1 : 0,
          headY: -0.08 * serious, headZ: 4 * grin * Math.sin(t * TAU * 1.2), tail: grin * 10 * Math.sin(t * TAU * 1.5), bob: 4.5 * dips([0.3, 3.2], t) };
      },
    },
    // 被戳太多次：晕乎乎 @@，哇地一声
    dizzy: {
      dur: 2.6, poses: [],
      fn(t) {
        const d = win(0.1, 2.3, t, 0.15);
        return { eDizzy: d > 0.5 ? 1 : 0, mWail: d > 0.5 ? 1 : 0, sweat: d, headZ: d * 7 * Math.sin(t * TAU * 1.4), bodyZ: d * 3 * Math.sin(t * TAU * 1.4 + 0.8), headX: d * 0.15 * Math.sin(t * TAU * 0.7),
          squash: d * 0.01 * Math.sin(t * TAU * 2.8), tail: d * 10 * Math.sin(t * TAU * 2) };
      },
    },
  };

  // heart (比心) is held out of the menu until a chest-level heart sheet replaces the over-head one (arms too long)
  // the website's action menu and the idle shuffle (names as shown to visitors)
  const ACTS = [['rice', '吃白米饭'], ['phone', '看盘'], ['tea', '喝奶茶'], ['laptop', '电脑开工'], ['typing', '敲键盘'], ['think', '思考'], ['wave', '挥手'],
    ['stretch', '伸懒腰'], ['yawn', '打哈欠'], ['whale', '抱鲸鱼'], ['shy', '害羞'], ['peace', '比耶'], ['pat', '吃饱了'], ['salute', '敬礼'], ['rest', '休息'], ['jump', '跳']];
  g.DeepSeekNB3Motions = { CLIPS, ACTS, idle: M.idle, walk: M.walk };
})(typeof window !== 'undefined' ? window : globalThis);
