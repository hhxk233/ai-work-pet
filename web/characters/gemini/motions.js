/* Gemini「猫娘」(NB3 build, 2026-12-14): action clips on arm layers with the live parted head, as on GPT's NB3 build.
 * Standing actions switch only an arm drawing (a<Name>, winner-take-all, hard cut riding on a small squash), so she
 * keeps blinking, looking around and making faces. Sitting and lying (watching the screen, the nap, pouncing on a star,
 * the cat stretch) are still the published whole drawings; idle and walk are the published ones (live tail, ear twitch).
 * The paw-licking clip of the published pet is gone (user 2026-12-09: "gemini的舔爪子有点怪怪的"); 猫猫拳 replaces it.
 * Her character: a curious, playful cat girl who loves stars, milk, taking notes and showing off.
 */
(function (g) {
  'use strict';
  const { track } = g.PetEngine;
  const TAU = Math.PI * 2;
  const { win, dips } = g.PetEngine.motion;
  const M = g.GeminiMotionsBase;
  const on = (t, ...w) => w.some(([a, b]) => t >= a && t < b) ? 1 : 0;
  const pop = (ts, t) => track([[0, 0]].concat(...ts.map(x => [[x - 0.001, 0], [x + 0.06, 0.03, 'out'], [x + 0.18, -0.012, 'io'], [x + 0.32, 0, 'io']])), t);
  const perk = (t, a, b) => win(a, b, t, 0.1);                    // ears up

  const CLIPS = {
    // 挥手：手举到脸旁左右摆，露齿笑，尾巴甩
    wave: {
      dur: 3.9, poses: [],
      fn(t) {
        const w = win(0.3, 3.45, t, 0.25), ph = Math.floor((t - 0.3) / 0.42) % 2;
        return {
          aWave_a: on(t, [0.3, 3.5]) * (ph ? 0 : 1), aWave_b: on(t, [0.3, 3.5]) * ph, squash: pop([0.3, 3.5], t),
          mGrin: w > 0.5 ? 1 : 0, eyeX: 0, eyeY: 0, headZ: w * 2.4 * Math.sin((t - 0.3) * TAU / 0.84), bodyZ: w * 1.0 * Math.sin((t - 0.3) * TAU / 0.84), headX: 0.05 * w,
          tail: 10 + w * 10 * Math.sin(t * TAU * 1.2), earL: w * 4 * Math.sin(t * TAU * 1.2), earR: -w * 4 * Math.sin(t * TAU * 1.2), bob: 4.5 * dips([0.3, 3.5], t),
        };
      },
    },
    // 喝牛奶：双手捧着杯子小口喝（眯眼）→ 嘴边一圈奶胡子似的满足 ω → 再一口
    milk: {
      dur: 8.0, poses: [],
      fn(t) {
        const sip = win(1.5, 3.1, t, 0.15) + win(4.6, 6.2, t, 0.15), hold = win(0.3, 7.45, t, 0.3), ah = win(3.15, 4.5, t, 0.2) + win(6.25, 7.4, t, 0.2);
        return {
          aMilk: on(t, [0.25, 7.5]), squash: pop([0.25, 7.5], t),
          eSmile: (sip + ah) > 0.5 ? 1 : 0, mU: sip > 0.5 ? 1 : 0, mCat: ah > 0.5 ? 1 : 0, blush: 0.35 * hold, headY: -0.08 * sip,
          bob: 4.5 * dips([0.25, 7.5], t) + 1.2 * dips([1.5, 3.1, 4.6, 6.2], t), headZ: hold * 1.0 * Math.sin(t * TAU * 0.35) - sip * 1.2, bodyZ: hold * 0.5 * Math.sin(t * TAU * 0.35 + 0.5),
          tail: 8 + ah * 14 * Math.sin(t * TAU * 1.4), earL: -3 * sip, earR: 3 * sip,
        };
      },
    },
    // 记笔记：拿着小本本写写写（低头，眼睛跟着笔）→ 写到得意的地方星星眼 → 接着写
    notes: {
      dur: 8.6, poses: [],
      fn(t) {
        const w = win(0.4, 8.1, t, 0.3), aha = win(4.0, 5.4, t, 0.2), burst = 0.5 + 0.5 * Math.sin(t * 2.3) > 0.3 ? 1 : 0.3;
        return {
          aNotes: on(t, [0.3, 8.2]), squash: pop([0.3, 8.2], t),
          eyeY: 0.7 * w * (1 - aha), eyeX: w * (1 - aha) * 0.25 * Math.sin(t * TAU * 0.9), headY: 0.22 * w * (1 - aha), star: aha > 0.5 ? 1 : 0, mGrin: aha > 0.5 ? 1 : 0, pout: 0.4 * w * (1 - aha),
          headZ: w * (1 - aha) * burst * 0.8 * Math.sin(t * TAU * 2.2) + aha * 3, bob: 4.5 * dips([0.3, 8.2], t) + w * (1 - aha) * burst * 0.4 * Math.sin(t * TAU * 4.4),
          tail: 6 + w * 5 * Math.sin(t * TAU * 0.6) + aha * 12, earL: -6 * perk(t, 4.0, 5.4), earR: 6 * perk(t, 4.0, 5.4),
        };
      },
    },
    // 想一想：手托下巴“唔…” → 想到了！星星眼，双手举起轻跳，耳朵竖起来
    think: {
      dur: 6.6, poses: [],
      fn(t) {
        const hold = win(0.35, 4.3, t, 0.4), idea = on(t, [4.4, 6.1]), hop = track([[4.55, 0], [4.75, 1, 'out'], [5.2, 0, 'in']], t) * (t > 4.55 ? 1 : 0);
        return {
          aThink: on(t, [0.3, 4.4]), aCheer: idea, squash: pop([0.3, 4.4, 6.1], t) + track([[4.4, 0], [4.52, 0.05, 'io'], [4.64, -0.035, 'out'], [5.15, -0.01], [5.3, 0.045, 'out'], [5.65, 0, 'io']], t),
          eyeMax: 1 - 0.35 * hold, eyeY: -0.7 * hold, eyeX: 0.45 * hold, bWorried: hold > 0.5 ? 1 : 0, pout: 0.5 * hold,
          star: idea, mGrin: idea, headZ: hold * (3 + 1.1 * Math.sin((t - 1.2) * TAU * 0.5)), headY: -0.1 * hold, bodyZ: -1.0 * hold,
          jump: hop * 22, tail: hold * 6 * Math.sin(t * TAU * 0.45) + idea * 22, earL: 4 * hold - 9 * hop, earR: -4 * hold + 9 * hop, bob: 4.5 * dips([0.3, 6.1], t),
        };
      },
    },
    screen: M.CLIPS.screen,
    nap: M.CLIPS.nap,
    // 扑星星：盯住、屁股扭扭、一扑！（原来的整张画）
    star: M.CLIPS.star,
    // 猫猫伸懒腰：趴下伸长前爪，再坐起来（原来的整张画）
    stretch: M.CLIPS.stretch,
    // 猫猫拳：两只小拳头像猫爪一样举到脸旁，“喵～”，歪头眨眼
    paws: {
      dur: 4.2, poses: [],
      fn(t) {
        const s = win(0.3, 3.8, t, 0.25), mew = win(0.6, 1.6, t, 0.15) + win(2.2, 3.2, t, 0.15), wink = win(2.3, 3.1, t, 0.1);
        return { aPaws: on(t, [0.3, 3.8]), squash: pop([0.3, 3.8], t) + 0.01 * mew * Math.sin(t * TAU * 3), mCat: s > 0.5 ? 1 : 0, eSmile: mew > 0.5 && wink < 0.5 ? 1 : 0, eyeR: 1 - wink,
          blush: 0.5 * s, headZ: s * 5 * Math.sin((t - 0.3) * TAU * 0.45), bodyZ: s * 1.6 * Math.sin((t - 0.3) * TAU * 0.45 + 0.4),
          tail: 12 + s * 12 * Math.sin(t * TAU * 1.5), earL: s * 5 * Math.sin(t * TAU * 1.5), earR: -s * 5 * Math.sin(t * TAU * 1.5), bob: 4.5 * dips([0.3, 3.8], t) };
      },
    },
    // 害羞：双手交握在身前，扭扭捏捏，耳朵压低，脸红
    shy: {
      dur: 4.8, poses: [],
      fn(t) {
        const s = win(0.3, 4.4, t, 0.3), peek = win(2.6, 3.6, t, 0.2);
        return { aShy: on(t, [0.3, 4.4]), squash: pop([0.3, 4.4], t), eyeX: -0.6 * s * (1 - peek) + 0.3 * peek, eyeY: 0.4 * s * (1 - peek), mCat: s > 0.5 ? 1 : 0, blush: s, bWorried: s > 0.5 ? 1 : 0,
          bodyZ: s * 2.6 * Math.sin(t * TAU * 0.8), headZ: s * 3.6 * Math.sin(t * TAU * 0.8 - 0.6) - 2 * s, headY: 0.1 * s,
          tail: s * 6 * Math.sin(t * TAU * 1.0), earL: 10 * s, earR: -10 * s, bob: 4.5 * dips([0.3, 4.4], t) };
      },
    },
    // 捧星星：双手捧着一颗小星星，看着它亮闪闪，星星眼
    twinkle: {
      dur: 4.6, poses: [],
      fn(t) {
        const s = win(0.3, 4.2, t, 0.3), hop = track([[2.2, 0], [2.4, 1, 'out'], [2.8, 0, 'in']], t) * (t > 2.2 ? 1 : 0);
        return { aStar: on(t, [0.3, 4.2]), squash: pop([0.3, 4.2], t), eyeY: 0.6 * s, headY: 0.12 * s, star: s > 0.5 ? 1 : 0, mGrin: s > 0.5 ? 1 : 0, blush: 0.5 * s, jump: 12 * hop,
          headZ: s * 2.4 * Math.sin(t * TAU * 0.6), tail: 10 + s * 10 * Math.sin(t * TAU * 1.2), earL: -6 * hop, earR: 6 * hop, bob: 4.5 * dips([0.3, 4.2], t) };
      },
    },
    // 跳：先蹲，再双手举起跳（眯眼大笑），尾巴竖起来
    jump: {
      dur: 1.9, poses: [],
      fn(t) {
        const air = t > 0.5 && t < 1.12 ? Math.sin((t - 0.5) / 0.62 * Math.PI) : 0, up = on(t, [0.45, 1.25]);
        return { aCheer: up, eSmile: up, mGrin: up, jump: 72 * air, squash: track([[0, 0], [0.12, 0], [0.42, 0.05, 'io'], [0.52, -0.05, 'out'], [1.08, -0.02, 'io'], [1.16, 0.06, 'out'], [1.45, 0, 'io']], t),
          tail: 24 * air, earL: -8 * air, earR: 8 * air };
      },
    },
    // 点一下的回应：眯眼笑着轻跳，尾巴卷起来
    happy: {
      dur: 1.8, poses: [],
      fn(t) {
        const v = M.CLIPS.happy.fn(t), face = on(t, [0.1, 1.3]);
        return Object.assign(v, { eyeMax: 1, mouth: 0, eSmile: face, mGrin: face, blush: 0.5 * face });
      },
    },
    // 看盘：低头盯手机 → 跌了？冒汗，耳朵耷拉 → 拉回来了！星星眼，耳朵竖起
    phone: {
      dur: 7.4, poses: [],
      fn(t) {
        const look = win(0.3, 6.9, t, 0.3), drop = win(2.3, 4.2, t, 0.25), up = win(4.5, 6.6, t, 0.2), hop = track([[4.55, 0], [4.75, 1, 'out'], [5.15, 0, 'in']], t) * (t > 4.55 ? 1 : 0);
        return {
          aPhone: on(t, [0.3, 6.9]), squash: pop([0.3, 6.9], t) + track([[4.45, 0], [4.55, 0.04, 'io'], [4.67, -0.03, 'out'], [5.1, 0], [5.22, 0.035, 'out'], [5.5, 0, 'io']], t),
          eyeY: 0.75 * look * (1 - up), eyeX: 0.08 * look, headY: 0.25 * look * (1 - up) - 0.1 * up,
          bWorried: drop > 0.5 ? 1 : 0, sweat: drop, mE: drop > 0.5 ? 1 : 0, star: up > 0.5 ? 1 : 0, mGrin: up > 0.5 ? 1 : 0,
          headZ: drop * 1.6 * Math.sin(t * TAU * 2.2) + up * 2.5, jump: hop * 16, tail: up * (16 + 10 * Math.sin(t * TAU * 1.6)) - drop * 6,
          earL: 12 * drop - 8 * hop, earR: -12 * drop + 8 * hop, bob: 4.5 * dips([0.3, 6.9], t),
        };
      },
    },
    // 捧脸：双手捧着脸蛋，眯眼开心地摇来摇去
    cheeks: {
      dur: 4.6, poses: [],
      fn(t) {
        const s = win(0.3, 4.2, t, 0.3);
        return { aCheeks: on(t, [0.3, 4.2]), squash: pop([0.3, 4.2], t), eSmile: s > 0.5 ? 1 : 0, mCat: s > 0.5 ? 1 : 0, blush: s,
          bodyZ: s * 2.6 * Math.sin(t * TAU * 0.8), headZ: s * 3.6 * Math.sin(t * TAU * 0.8 - 0.6), tail: 10 + s * 10 * Math.sin(t * TAU * 1.6), bob: 4.5 * dips([0.3, 4.2], t) };
      },
    },
    // 比耶：歪头眨一只眼，露齿笑
    peace: {
      dur: 3.6, poses: [],
      fn(t) {
        const s = win(0.3, 3.2, t, 0.25), wink = win(0.8, 2.6, t, 0.12);
        return { aPeace: on(t, [0.3, 3.2]), squash: pop([0.3, 3.2], t), eyeR: 1 - wink, mGrin: s > 0.5 ? 1 : 0, headZ: 4.5 * s, headX: 0.08 * s, tail: 10 + s * 8 * Math.sin(t * TAU * 1.5), bob: 4.5 * dips([0.3, 3.2], t) };
      },
    },
    // 比心：胸前比一个小心，星星眼，脸红
    heart: {
      dur: 3.9, poses: [],
      fn(t) {
        const s = win(0.3, 3.5, t, 0.25), hop = track([[0.5, 0], [0.7, 1, 'out'], [1.1, 0, 'in']], t) * (t > 0.5 ? 1 : 0);
        return { aHeart: on(t, [0.3, 3.5]), squash: pop([0.3, 3.5], t), star: s > 0.5 ? 1 : 0, mGrin: s > 0.5 ? 1 : 0, blush: 0.6 * s, jump: 12 * hop,
          bodyZ: s * 1.6 * Math.sin(t * TAU * 0.7), headZ: s * 2.2 * Math.sin(t * TAU * 0.7), tail: 12 + s * 10 * Math.sin(t * TAU * 1.4), earL: -6 * hop, earR: 6 * hop, bob: 4.5 * dips([0.3, 3.5], t) };
      },
    },
    // 打哈欠：捂嘴打个大哈欠 → 眼角挂泪，耳朵耷拉
    yawn: {
      dur: 4.6, poses: [],
      fn(t) {
        const y = win(0.4, 2.5, t, 0.3), after = win(2.5, 4.2, t, 0.3);
        return { aYawn: on(t, [0.3, 2.7]), squash: pop([0.3, 2.7], t) - 0.025 * y, eFlat: y > 0.5 ? 1 : 0, mO: y > 0.5 ? 1 : 0, tears: 0.9 * after,
          eyeMax: 1 - 0.5 * after, headY: -0.15 * y + 0.15 * after, headZ: 2.4 * y + 1.6 * after, tail: y * 6 * Math.sin(t * 2), earL: 8 * after, earR: -8 * after, bob: 4.5 * dips([0.3, 2.7], t) };
      },
    },
    // 吃饱了：摸摸肚子，眯眼满足
    pat: {
      dur: 4.6, poses: [],
      fn(t) {
        const s = win(0.3, 4.2, t, 0.3), rub = Math.sin(t * TAU * 1.1);
        return { aPat: on(t, [0.3, 4.2]), squash: pop([0.3, 4.2], t) + 0.006 * s * rub, eSmile: s > 0.5 ? 1 : 0, mCat: s > 0.5 ? 1 : 0, blush: 0.35 * s,
          bodyZ: s * 1.6 * rub, headZ: s * 2.0 * Math.sin(t * TAU * 0.55), tail: 6 + s * 8 * Math.sin(t * TAU * 0.9), bob: 4.5 * dips([0.3, 4.2], t) + s * 1.0 * rub };
      },
    },
    // 敬礼：一本正经（眉毛压低）→ 绷不住笑了
    salute: {
      dur: 3.6, poses: [],
      fn(t) {
        const serious = win(0.3, 2.0, t, 0.15), grin = win(2.0, 3.2, t, 0.15);
        return { aSalute: on(t, [0.3, 3.2]), squash: pop([0.3, 3.2], t), bAngry: serious > 0.5 ? 1 : 0, mGrin: grin > 0.5 ? 1 : 0, eSmile: grin > 0.5 ? 1 : 0,
          headY: -0.06 * serious, headZ: 3 * grin * Math.sin(t * TAU * 1.2), tail: 14 * serious + grin * 10 * Math.sin(t * TAU * 1.5), earL: -4 * serious, earR: 4 * serious, bob: 4.5 * dips([0.3, 3.2], t) };
      },
    },
    // 被戳太多次：晕乎乎 @@，哇地一声，耳朵乱抖
    dizzy: {
      dur: 2.6, poses: [],
      fn(t) {
        const d = win(0.1, 2.3, t, 0.15);
        return { eDizzy: d > 0.5 ? 1 : 0, mWail: d > 0.5 ? 1 : 0, sweat: d, headZ: d * 5 * Math.sin(t * TAU * 1.4), bodyZ: d * 2.4 * Math.sin(t * TAU * 1.4 + 0.8), headX: d * 0.12 * Math.sin(t * TAU * 0.7),
          squash: d * 0.01 * Math.sin(t * TAU * 2.8), tail: d * 10 * Math.sin(t * TAU * 2), earL: d * 8 * Math.sin(t * TAU * 2.6), earR: -d * 8 * Math.sin(t * TAU * 2.6 + 1) };
      },
    },
  };
  // the website's action menu and the idle shuffle (names as shown to visitors)
  const ACTS = [['milk', '喝牛奶'], ['notes', '记笔记'], ['phone', '看盘'], ['screen', '看屏幕'], ['think', '想一想'], ['wave', '挥手'], ['paws', '猫猫拳'], ['twinkle', '捧星星'],
    ['star', '扑星星'], ['stretch', '伸懒腰'], ['yawn', '打哈欠'], ['shy', '害羞'], ['cheeks', '捧脸'], ['peace', '比耶'], ['heart', '比心'], ['pat', '吃饱了'], ['salute', '敬礼'], ['nap', '晚安'], ['jump', '跳']];
  g.GeminiNB3Motions = { CLIPS, ACTS, idle: M.idle, walk: M.walk };
})(typeof window !== 'undefined' ? window : globalThis);
