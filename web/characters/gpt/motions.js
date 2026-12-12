/* GPT「白龙娘」(NB3 build, 2026-12-12): action clips on arm layers with the live parted head, like 大肥鱼's NB3 build.
 * Standing actions switch only an arm drawing (a<Name>, winner-take-all, hard cut riding on a small squash), so she
 * keeps blinking, looking around and making faces. Sitting and lying (laptop, sleep, lying on the pillow) are still the
 * published whole drawings; idle and walk are the published ones (wings breathe and flutter, tail curl, ear flick).
 * Her character: a calm, gentle, slightly sleepy dragon who loves cookies and her little white dragon plush.
 */
(function (g) {
  'use strict';
  const { track, sstep } = g.PetEngine;
  const TAU = Math.PI * 2;
  const { win, dips } = g.PetEngine.motion;
  const M = g.GPTMotionsBase;
  const on = (t, ...w) => w.some(([a, b]) => t >= a && t < b) ? 1 : 0;
  const pop = (ts, t) => track([[0, 0]].concat(...ts.map(x => [[x - 0.001, 0], [x + 0.06, 0.03, 'out'], [x + 0.18, -0.012, 'io'], [x + 0.32, 0, 'io']])), t);
  const flap = (t, a, b, f = 3.2) => 14 * Math.max(0, Math.sin((t - a) * TAU * f)) * win(a, b, t, 0.1);

  const CLIPS = {
    // 吃小饼干：捧着看（星星眼）→ 送到嘴边咬一口 → 鼓腮嚼，眯眼 → 再一口 → 满足地摇尾巴
    cookie: {
      dur: 10.4, poses: [],
      fn(t) {
        const bite = on(t, [1.6, 2.35], [5.7, 6.45]), held = on(t, [0.25, 9.95]);
        const chew = win(2.45, 4.15, t) + win(6.55, 8.25, t), yum = win(4.3, 5.6, t, 0.3) + win(8.4, 9.85, t, 0.3), look = win(0.3, 1.55, t, 0.2);
        return {
          aCookie_hold: held * (1 - bite), aCookie_bite: bite, squash: pop([0.25, 1.6, 2.35, 5.7, 6.45, 9.95], t),
          star: look > 0.5 ? 1 : 0, eyeY: 0.5 * look, mouth: bite * 0.8, mChew: chew > 0.3 ? 1 : 0, eSmile: (chew + yum) > 0.3 ? 1 : 0, mCat: yum > 0.5 ? 1 : 0, blush: 0.5 * (chew + yum),
          bob: 4.5 * dips([0.25, 9.95], t) + chew * 0.8 * Math.sin(t * TAU * 3.1),
          headZ: chew * 1.2 * Math.sin(t * TAU * 1.55) + yum * 2.6 * Math.sin(t * TAU * 0.75) - bite * 1.5, headY: -0.12 * bite + 0.12 * look,
          bodyZ: yum * 1.3 * Math.sin(t * TAU * 0.75 + 0.5), tail: (chew + yum) * 5 * Math.sin(t * TAU * 0.8) + 2,
          wingL: 3 * yum, wingR: 3 * yum,
        };
      },
    },
    // 挥手：手举到脸旁左右摆，笑着打招呼，翅膀轻轻扑
    wave: {
      dur: 3.9, poses: [],
      fn(t) {
        const w = win(0.3, 3.45, t, 0.25), ph = Math.floor((t - 0.3) / 0.42) % 2;
        return {
          aWave_a: on(t, [0.3, 3.5]) * (ph ? 0 : 1), aWave_b: on(t, [0.3, 3.5]) * ph, squash: pop([0.3, 3.5], t),
          mGrin: w > 0.5 ? 1 : 0, eyeX: 0, eyeY: 0, headZ: w * 3 * Math.sin((t - 0.3) * TAU / 0.84), bodyZ: w * 1.2 * Math.sin((t - 0.3) * TAU / 0.84), headX: 0.06 * w,
          tail: w * 8 * Math.sin(t * TAU * 1.2), wingL: 4 * w, wingR: 4 * w, earL: w * 4 * Math.sin(t * TAU * 1.2), earR: -w * 4 * Math.sin(t * TAU * 1.2), bob: 4.5 * dips([0.3, 3.5], t),
        };
      },
    },
    // 吃醋：抱臂扭头“哼”（皱眉嘟嘴）→ 忍不住偷瞄回来 → 被发现了，脸红
    pout: {
      dur: 5.8, poses: [],
      fn(t) {
        const away = win(0.4, 3.0, t, 0.35), peek = win(3.1, 4.4, t, 0.3), caught = win(4.4, 5.3, t, 0.2);
        const huff = track([[0.75, 0], [0.9, 1, 'out'], [1.25, 0, 'io']], t) * (t > 0.75 && t < 1.25 ? 1 : 0);
        return {
          aPout: on(t, [0.3, 5.4]), squash: pop([0.3, 5.4], t) - 0.012 * huff,
          bAngry: away > 0.5 ? 1 : 0, pout: away, eFlat: away > 0.6 && t < 2.0 ? 1 : 0, eyeX: -0.8 * away + 0.9 * peek, eyeY: 0.1 * away,
          bWorried: caught > 0.5 ? 1 : 0, blush: caught + 0.4 * away, mE: caught > 0.5 ? 1 : 0, sweat: caught,
          headX: -0.3 * away - 0.05 * peek, headZ: -3.5 * away + 2 * peek, bodyZ: -1.2 * away, bob: 4.5 * dips([0.3, 5.4], t) - 2.5 * huff,
          tail: away * 12 * Math.sin(t * TAU * 1.6) + caught * 6 * Math.sin(t * TAU * 2.5),
        };
      },
    },
    // 马克杯：捧着暖手 → 吹一吹、喝一口（眯眼）→ 呼～满足
    mug: {
      dur: 7.5, poses: [],
      fn(t) {
        const sip = on(t, [1.5, 3.05], [4.4, 5.95]), hold = win(0.3, 6.95, t, 0.3), ah = win(3.1, 4.35, t, 0.2) + win(6.0, 6.95, t, 0.2);
        return {
          aMug_hold: on(t, [0.25, 7.0]) * (1 - sip), aMug_sip: sip, squash: pop([0.25, 1.5, 3.05, 4.4, 5.95, 7.0], t),
          eSmile: (sip + ah) > 0.5 ? 1 : 0, mU: sip > 0.5 ? 1 : 0, mCat: ah > 0.5 ? 1 : 0, blush: 0.4 * hold,
          bob: 4.5 * dips([0.25, 7.0], t), headZ: hold * 1.2 * Math.sin(t * TAU * 0.4) - sip * 1.5, headY: 0.05 * sip, bodyZ: hold * 0.6 * Math.sin(t * TAU * 0.4 + 0.5), tail: hold * 5 * Math.sin(t * TAU * 0.5),
        };
      },
    },
    // 思考：手指点下巴，眼睛往上看“唔…” → 想到了！星星眼，双手举起轻跳，翅膀一扑
    think: {
      dur: 6.6, poses: [],
      fn(t) {
        const hold = win(0.35, 4.3, t, 0.4), idea = on(t, [4.4, 6.1]), hop = track([[4.55, 0], [4.75, 1, 'out'], [5.2, 0, 'in']], t) * (t > 4.55 ? 1 : 0);
        return {
          aThink: on(t, [0.3, 4.4]), aCheer: idea, squash: pop([0.3, 4.4, 6.1], t) + track([[4.4, 0], [4.52, 0.05, 'io'], [4.64, -0.035, 'out'], [5.15, -0.01], [5.3, 0.045, 'out'], [5.65, 0, 'io']], t),
          eyeMax: 1 - 0.4 * hold, eyeY: -0.7 * hold, eyeX: 0.45 * hold, bWorried: hold > 0.5 ? 1 : 0, pout: 0.6 * hold,
          star: idea, mGrin: idea, headZ: hold * (5 + 1.3 * Math.sin((t - 1.2) * TAU * 0.5)), headY: -0.12 * hold, bodyZ: -1.4 * hold,
          jump: hop * 22, tail: hold * 5 * Math.sin(t * TAU * 0.45) + hop * 12, wingL: flap(t, 4.5, 5.4), wingR: flap(t, 4.5, 5.4), earL: -10 * hop, earR: 10 * hop,
          bob: 4.5 * dips([0.3, 6.1], t),
        };
      },
    },
    // 伸懒腰：小拳头举到耳边，翅膀张开，眯眼打哈欠 → 眼角一点泪，放下
    stretch: {
      dur: 4.6, poses: [],
      fn(t) {
        const up = win(0.5, 3.1, t, 0.3);
        return {
          aStretch_mid: on(t, [0.3, 3.3]), squash: pop([0.3, 3.3], t) - 0.04 * up - 0.018 * up * Math.sin((t - 0.5) * TAU * 0.8),
          eFlat: up > 0.5 ? 1 : 0, mO: up > 0.5 ? 1 : 0, tears: on(t, [3.0, 4.4]) * 0.8, headY: -0.15 * up, headZ: 2.2 * up * Math.sin(t * 1.9),
          bodyZ: 1.3 * up * Math.sin(t * 1.9 + 0.5), tail: up * 10 * Math.sin(t * 2.4), wingL: 12 * up, wingR: 12 * up, bob: 4.5 * dips([0.3, 3.4], t),
        };
      },
    },
    // 抱小白龙：抱着蹭一蹭（脸红眯眼）→ 趴在抱枕上歇一会儿 → 抱着站起来
    pillow: {
      dur: 10.4,
      poses: [[2.9, 'pillow1'], [8.5, 'rig']],
      fn(t) {
        const hug = win(0.4, 2.85, t, 0.3) + win(8.6, 9.85, t, 0.3), lie = win(3.0, 8.45, t, 0.4);
        return {
          aPlush: on(t, [0.3, 2.9], [8.5, 9.9]), squash: pop([0.3, 9.9], t) - 0.012 * lie * Math.sin(t * TAU / 3.4),
          eSmile: hug > 0.5 ? 1 : 0, mCat: hug > 0.5 ? 1 : 0, blush: 0.8 * hug,
          bob: 4.5 * dips([0.3, 9.9], t) + 3 * dips([2.9, 8.5], t), headZ: hug * 3.5 * Math.sin(t * TAU * 0.8), bodyZ: hug * 2 * Math.sin(t * TAU * 0.8 + 0.4),
          tail: hug * 8 * Math.sin(t * TAU * 1.1) + lie * 6 * Math.sin(t * TAU * 0.35), wingL: 4 * hug, wingR: 4 * hug,
        };
      },
    },
    laptop: M.CLIPS.laptop,
    sleep: M.CLIPS.sleep,
    // 跳：先蹲，再双手举起跳（翅膀张开，眯眼大笑），落地回弹
    jump: {
      dur: 1.9, poses: [],
      fn(t) {
        const air = t > 0.5 && t < 1.12 ? Math.sin((t - 0.5) / 0.62 * Math.PI) : 0, up = on(t, [0.45, 1.25]);
        return { aCheer: up, eSmile: up, mGrin: up, jump: 70 * air, squash: track([[0, 0], [0.12, 0], [0.42, 0.05, 'io'], [0.52, -0.05, 'out'], [1.08, -0.02, 'io'], [1.16, 0.06, 'out'], [1.45, 0, 'io']], t),
          tail: 12 * air, wingL: 18 * air, wingR: 18 * air, earL: -8 * air, earR: 8 * air };
      },
    },
    // 点一下的回应：眯眼笑着轻跳，翅膀扑两下
    happy: {
      dur: 1.7, poses: [],
      fn(t) {
        const v = M.CLIPS.happy.fn(t), face = on(t, [0.1, 1.3]);
        return Object.assign(v, { eyeMax: 1, mouth: 0, eSmile: face, mGrin: face, blush: 0.5 * face });
      },
    },

    // ---- new with NB3 (2026-12-12) -----------------------------------------------------------------------
    // 看盘：低头盯手机 → 跌了？冒汗皱眉 → 拉回来了！星星眼，翅膀扑扑
    phone: {
      dur: 7.4, poses: [],
      fn(t) {
        const look = win(0.3, 6.9, t, 0.3), drop = win(2.3, 4.2, t, 0.25), up = win(4.5, 6.6, t, 0.2), hop = track([[4.55, 0], [4.75, 1, 'out'], [5.15, 0, 'in']], t) * (t > 4.55 ? 1 : 0);
        return {
          aPhone: on(t, [0.3, 6.9]), squash: pop([0.3, 6.9], t) + track([[4.45, 0], [4.55, 0.04, 'io'], [4.67, -0.03, 'out'], [5.1, 0], [5.22, 0.035, 'out'], [5.5, 0, 'io']], t),
          eyeY: 0.75 * look * (1 - up), eyeX: 0.08 * look, headY: 0.3 * look * (1 - up) - 0.1 * up,
          bWorried: drop > 0.5 ? 1 : 0, sweat: drop, mE: drop > 0.5 ? 1 : 0, star: up > 0.5 ? 1 : 0, mGrin: up > 0.5 ? 1 : 0,
          headZ: drop * 2 * Math.sin(t * TAU * 2.2) + up * 3, jump: hop * 16, tail: up * 10 * Math.sin(t * TAU * 1.6) - drop * 4,
          wingL: flap(t, 4.5, 6.3) - 3 * drop, wingR: flap(t, 4.5, 6.3) - 3 * drop, earL: -6 * drop - 8 * hop, earR: 6 * drop + 8 * hop, bob: 4.5 * dips([0.3, 6.9], t),
        };
      },
    },
    // 害羞：捧脸，脸红，眯眼扭来扭去
    shy: {
      dur: 4.6, poses: [],
      fn(t) {
        const s = win(0.3, 4.2, t, 0.3);
        return { aCheeks: on(t, [0.3, 4.2]), squash: pop([0.3, 4.2], t), eSmile: s > 0.5 ? 1 : 0, mCat: s > 0.5 ? 1 : 0, blush: s,
          bodyZ: s * 3.2 * Math.sin(t * TAU * 0.8), headZ: s * 4.5 * Math.sin(t * TAU * 0.8 - 0.6), tail: s * 10 * Math.sin(t * TAU * 1.6), wingL: 3 * s, wingR: 3 * s, bob: 4.5 * dips([0.3, 4.2], t) };
      },
    },
    // 比耶：歪头眨一只眼，露齿笑
    peace: {
      dur: 3.6, poses: [],
      fn(t) {
        const s = win(0.3, 3.2, t, 0.25), wink = win(0.8, 2.6, t, 0.12);
        return { aPeace: on(t, [0.3, 3.2]), squash: pop([0.3, 3.2], t), eyeR: 1 - wink, mGrin: s > 0.5 ? 1 : 0, headZ: 6.5 * s, headX: 0.1 * s, tail: s * 8 * Math.sin(t * TAU * 1.5), wingL: 4 * s, wingR: 4 * s, bob: 4.5 * dips([0.3, 3.2], t) };
      },
    },
    // 比心：胸前比一个小心，星星眼，脸红
    heart: {
      dur: 3.9, poses: [],
      fn(t) {
        const s = win(0.3, 3.5, t, 0.25), hop = track([[0.5, 0], [0.7, 1, 'out'], [1.1, 0, 'in']], t) * (t > 0.5 ? 1 : 0);
        return { aHeart: on(t, [0.3, 3.5]), squash: pop([0.3, 3.5], t), star: s > 0.5 ? 1 : 0, mGrin: s > 0.5 ? 1 : 0, blush: 0.6 * s, jump: 12 * hop,
          bodyZ: s * 2 * Math.sin(t * TAU * 0.7), headZ: s * 2.5 * Math.sin(t * TAU * 0.7), tail: s * 10 * Math.sin(t * TAU * 1.4), wingL: flap(t, 0.5, 1.4), wingR: flap(t, 0.5, 1.4), bob: 4.5 * dips([0.3, 3.5], t) };
      },
    },
    // 打哈欠：捂嘴打个大哈欠 → 眼角挂泪，困困的（她本来就有点爱困）
    yawn: {
      dur: 4.6, poses: [],
      fn(t) {
        const y = win(0.4, 2.5, t, 0.3), after = win(2.5, 4.2, t, 0.3);
        return { aYawn: on(t, [0.3, 2.7]), squash: pop([0.3, 2.7], t) - 0.03 * y, eFlat: y > 0.5 ? 1 : 0, mO: y > 0.5 ? 1 : 0, tears: 0.9 * after,
          eyeMax: 1 - 0.5 * after, headY: -0.2 * y + 0.18 * after, headZ: 3 * y + 2 * after, tail: y * 5 * Math.sin(t * 2), wingL: 8 * y, wingR: 8 * y, bob: 4.5 * dips([0.3, 2.7], t) };
      },
    },
    // 吃饱了：摸摸肚子，眯眼满足
    pat: {
      dur: 4.6, poses: [],
      fn(t) {
        const s = win(0.3, 4.2, t, 0.3), rub = Math.sin(t * TAU * 1.1);
        return { aPat: on(t, [0.3, 4.2]), squash: pop([0.3, 4.2], t) + 0.006 * s * rub, eSmile: s > 0.5 ? 1 : 0, mCat: s > 0.5 ? 1 : 0, blush: 0.35 * s,
          bodyZ: s * 2 * rub, headZ: s * 2.5 * Math.sin(t * TAU * 0.55), tail: s * 8 * Math.sin(t * TAU * 0.9), bob: 4.5 * dips([0.3, 4.2], t) + s * 1.2 * rub };
      },
    },
    // 敬礼：一本正经（眉毛压低抿嘴）→ 绷不住笑了
    salute: {
      dur: 3.6, poses: [],
      fn(t) {
        const serious = win(0.3, 2.0, t, 0.15), grin = win(2.0, 3.2, t, 0.15);
        return { aSalute: on(t, [0.3, 3.2]), squash: pop([0.3, 3.2], t), bAngry: serious > 0.5 ? 1 : 0, mGrin: grin > 0.5 ? 1 : 0, eSmile: grin > 0.5 ? 1 : 0,
          headY: -0.08 * serious, headZ: 4 * grin * Math.sin(t * TAU * 1.2), tail: grin * 8 * Math.sin(t * TAU * 1.5), wingL: 6 * serious, wingR: 6 * serious, bob: 4.5 * dips([0.3, 3.2], t) };
      },
    },
    // 被戳太多次：晕乎乎 @@，哇地一声
    dizzy: {
      dur: 2.6, poses: [],
      fn(t) {
        const d = win(0.1, 2.3, t, 0.15);
        return { eDizzy: d > 0.5 ? 1 : 0, mWail: d > 0.5 ? 1 : 0, sweat: d, headZ: d * 7 * Math.sin(t * TAU * 1.4), bodyZ: d * 3 * Math.sin(t * TAU * 1.4 + 0.8), headX: d * 0.15 * Math.sin(t * TAU * 0.7),
          squash: d * 0.01 * Math.sin(t * TAU * 2.8), tail: d * 8 * Math.sin(t * TAU * 2), wingL: -4 * d, wingR: -4 * d };
      },
    },
  };
  // the website's action menu and the idle shuffle (names as shown to visitors)
  const ACTS = [['cookie', '吃小饼干'], ['mug', '喝一口'], ['phone', '看盘'], ['laptop', '笔记本'], ['think', '想一想'], ['wave', '挥手'], ['pout', '吃醋'],
    ['pillow', '白龙抱枕'], ['stretch', '伸懒腰'], ['yawn', '打哈欠'], ['shy', '害羞'], ['peace', '比耶'], ['heart', '比心'], ['pat', '吃饱了'], ['salute', '敬礼'], ['sleep', '晚安'], ['jump', '跳']];
  g.GPTNB3Motions = { CLIPS, ACTS, idle: M.idle, walk: M.walk };
})(typeof window !== 'undefined' ? window : globalThis);
