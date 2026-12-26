/* Claude「花花娘」(NB3 build, 2026-12-14): action clips on arm layers with the live parted head, as on GPT's NB3 build.
 * Standing actions switch only an arm drawing (a<Name>, winner-take-all, hard cut riding on a small squash), so she
 * keeps blinking, looking around and making faces. Sitting, kneeling and lying (laptop, fixing, falling asleep over a
 * book) are still the published whole drawings; idle and walk are the published ones (the flower rides the breath and
 * perks now and then, nods with each step).
 * Her character: a gentle, thoughtful bookworm who loves tea, quietly fixes things, and is a little smug when she wins.
 */
(function (g) {
  'use strict';
  const { track } = g.PetEngine;
  const TAU = Math.PI * 2;
  const { win, dips } = g.PetEngine.motion;
  const M = g.ClaudeMotionsBase;
  const on = (t, ...w) => w.some(([a, b]) => t >= a && t < b) ? 1 : 0;
  const pop = (ts, t) => track([[0, 0]].concat(...ts.map(x => [[x - 0.001, 0], [x + 0.06, 0.03, 'out'], [x + 0.18, -0.012, 'io'], [x + 0.32, 0, 'io']])), t);
  const ring = (t, a) => Math.sin((t - a) * TAU * 3.4) * Math.max(0, 1 - (t - a) / 0.6) * (t > a ? 1 : 0);   // the flower rings on after a little hop

  const CLIPS = {
    // 挥手：手举到脸旁左右摆，笑着打招呼，花跟着点头
    wave: {
      dur: 3.9, poses: [],
      fn(t) {
        const w = win(0.3, 3.45, t, 0.25), ph = Math.floor((t - 0.3) / 0.42) % 2;
        return {
          aWave_a: on(t, [0.3, 3.5]) * (ph ? 0 : 1), aWave_b: on(t, [0.3, 3.5]) * ph, squash: pop([0.3, 3.5], t),
          mGrin: w > 0.5 ? 1 : 0, eyeX: 0, eyeY: 0, headZ: w * 2.4 * Math.sin((t - 0.3) * TAU / 0.84), bodyZ: w * 1.0 * Math.sin((t - 0.3) * TAU / 0.84), headX: 0.05 * w,
          flower: w * 3 * Math.sin((t - 0.3) * TAU / 0.84), bob: 4.5 * dips([0.3, 3.5], t),
        };
      },
    },
    // 喝茶：端着茶托暖手 → 小口抿一口（眯眼）→ 呼～满足 → 再一口
    tea: {
      dur: 8.0, poses: [],
      fn(t) {
        const sip = on(t, [1.6, 3.1], [4.6, 6.1]), hold = win(0.3, 7.45, t, 0.3), ah = win(3.15, 4.5, t, 0.2) + win(6.15, 7.4, t, 0.2);
        return {
          aTea_hold: on(t, [0.25, 7.5]) * (1 - sip), aTea_sip: sip, squash: pop([0.25, 1.6, 3.1, 4.6, 6.1, 7.5], t),
          eSmile: (sip + ah) > 0.5 ? 1 : 0, mCat: ah > 0.5 ? 1 : 0, blush: 0.35 * hold,
          bob: 4.5 * dips([0.25, 7.5], t), headZ: hold * 1.0 * Math.sin(t * TAU * 0.35) - sip * 1.4, headY: 0.05 * sip, bodyZ: hold * 0.5 * Math.sin(t * TAU * 0.35 + 0.5), flower: ah * -2,
        };
      },
    },
    // 看书：捧着书一行一行读（眼睛从左往右扫）→ 读到好玩的地方偷笑 → 接着读 → 星星眼“原来如此！”
    book: {
      dur: 10.4, poses: [],
      fn(t) {
        const read = win(0.4, 9.9, t, 0.3), line = ((t - 0.4) % 1.6) / 1.6, sweep = line < 0.85 ? -0.55 + 1.1 * line / 0.85 : 0.55 - 1.1 * (line - 0.85) / 0.15;
        const fun = win(3.6, 5.0, t, 0.2), aha = win(8.3, 9.8, t, 0.2), page = track([[6.2, 0], [6.35, 1, 'out'], [6.7, 0, 'io']], t) * (t > 6.2 && t < 6.7 ? 1 : 0);
        return {
          aBook: on(t, [0.3, 9.95]), squash: pop([0.3, 9.95], t) + 0.02 * page,
          eyeY: 0.6 * read * (1 - aha), eyeX: read * (1 - fun - aha) * sweep, headY: 0.18 * read * (1 - aha),
          eSmile: fun > 0.5 ? 1 : 0, mCat: fun > 0.5 ? 1 : 0, blush: 0.4 * fun, star: aha > 0.5 ? 1 : 0, mO: aha > 0.5 ? 1 : 0, brow: 0.6 * aha,
          headZ: read * 0.9 * Math.sin(t * TAU * 0.3) + fun * 2.2 * Math.sin(t * TAU * 2.2), bodyZ: read * 0.5 * Math.sin(t * TAU * 0.3 + 0.6), flower: -4 * aha + 2 * page,
          bob: 4.5 * dips([0.3, 9.95], t) + 1.4 * dips([6.2], t),
        };
      },
    },
    // 思考：手托下巴，眼睛往上看“唔…” → 想到了！星星眼，双手举起轻跳，花一抖
    think: {
      dur: 6.6, poses: [],
      fn(t) {
        const hold = win(0.35, 4.3, t, 0.4), idea = on(t, [4.4, 6.1]), hop = track([[4.55, 0], [4.75, 1, 'out'], [5.2, 0, 'in']], t) * (t > 4.55 ? 1 : 0);
        return {
          aThink: on(t, [0.3, 4.4]), aCheer: idea, squash: pop([0.3, 4.4, 6.1], t) + track([[4.4, 0], [4.52, 0.05, 'io'], [4.64, -0.035, 'out'], [5.15, -0.01], [5.3, 0.045, 'out'], [5.65, 0, 'io']], t),
          eyeMax: 1 - 0.35 * hold, eyeY: -0.7 * hold, eyeX: 0.45 * hold, bWorried: hold > 0.5 ? 1 : 0, pout: 0.5 * hold,
          star: idea, mGrin: idea, headZ: hold * (3 + 1.1 * Math.sin((t - 1.2) * TAU * 0.5)), headY: -0.1 * hold, bodyZ: -1.0 * hold,
          jump: hop * 18, flower: 2 * hold - 5 * hop + 5 * ring(t, 5.2), bob: 4.5 * dips([0.3, 6.1], t),
        };
      },
    },
    // 伸懒腰：小拳头举到头两边，闭眼张嘴打哈欠 → 眼角一点泪，放下
    stretch: {
      dur: 4.6, poses: [],
      fn(t) {
        const up = win(0.5, 3.1, t, 0.3);
        return {
          aStretch_mid: on(t, [0.3, 3.3]), squash: pop([0.3, 3.3], t) - 0.03 * up - 0.012 * up * Math.sin((t - 0.5) * TAU * 0.8),
          eFlat: up > 0.5 ? 1 : 0, mO: up > 0.5 ? 1 : 0, tears: on(t, [3.0, 4.4]) * 0.8, headY: -0.12 * up, headZ: 1.6 * up * Math.sin(t * 1.9),
          bodyZ: 1.0 * up * Math.sin(t * 1.9 + 0.5), flower: -3 * up, bob: 4.5 * dips([0.3, 3.4], t),
        };
      },
    },
    // 赢了偷偷得意：捂嘴偷笑（眯眼、得意的眉）→ 憋不住咯咯笑，脸红
    smug: {
      dur: 5.6, poses: [],
      fn(t) {
        const s = win(0.3, 5.2, t, 0.25), giggle = win(2.4, 4.4, t, 0.2);
        return {
          aSmug: on(t, [0.3, 5.2]), squash: pop([0.3, 5.2], t), eyeL: 1 - 0.45 * s * (1 - giggle), eyeR: 1 - 0.45 * s * (1 - giggle), eSmile: giggle > 0.5 ? 1 : 0,
          mCat: s > 0.5 ? 1 : 0, blush: 0.3 * s + 0.4 * giggle, brow: -0.3 * s, headY: -0.1 * s,
          headZ: -2.5 * s + giggle * 1.8 * Math.sin(t * TAU * 2.4), bodyZ: giggle * 1.0 * Math.sin(t * TAU * 2.4 + 0.4), flower: -3 * s + 2 * giggle * Math.sin(t * TAU * 2.4),
          bob: 4.5 * dips([0.3, 5.2], t) + giggle * 1.4 * Math.abs(Math.sin(t * TAU * 2.4)),
        };
      },
    },
    // 修不完：抬手擦额头的汗，叹一口气，花都耷拉了
    sigh: {
      dur: 5.4, poses: [],
      fn(t) {
        const s = win(0.3, 5.0, t, 0.3), out = track([[1.4, 0], [2.1, 1, 'io'], [3.1, 0, 'io']], t) * (t > 1.4 && t < 3.1 ? 1 : 0);
        return {
          aSigh: on(t, [0.3, 5.0]), squash: pop([0.3, 5.0], t) + 0.012 * s + 0.012 * out,
          bWorried: s > 0.5 ? 1 : 0, eFlat: out > 0.4 ? 1 : 0, mO: out > 0.4 ? 1 : 0, eyeMax: 1 - 0.3 * s,
          headY: 0.1 * s, headZ: s * 1.0 * Math.sin(t * TAU * 0.25), flower: 7 * s, bob: 4.5 * dips([0.3, 5.0], t) + 3.5 * out,
        };
      },
    },
    // 抱小鲸鱼：抱住蹭一蹭（脸红眯眼）
    whale: {
      dur: 5.6, poses: [],
      fn(t) {
        const hug = win(0.4, 5.2, t, 0.3);
        return {
          aWhale: on(t, [0.3, 5.2]), squash: pop([0.3, 5.2], t), eSmile: hug > 0.5 ? 1 : 0, mCat: hug > 0.5 ? 1 : 0, blush: 0.8 * hug,
          bob: 4.5 * dips([0.3, 5.2], t), headZ: hug * 3.2 * Math.sin(t * TAU * 0.8), bodyZ: hug * 1.8 * Math.sin(t * TAU * 0.8 + 0.4), flower: hug * 2 * Math.sin(t * TAU * 0.8),
        };
      },
    },
    laptop: M.CLIPS.laptop,
    fix: M.CLIPS.fix,
    sleep: M.CLIPS.sleep,
    // 跳：先蹲，再双手举起跳（眯眼大笑），落地回弹，花抖两下
    jump: {
      dur: 1.9, poses: [],
      fn(t) {
        const air = t > 0.5 && t < 1.12 ? Math.sin((t - 0.5) / 0.62 * Math.PI) : 0, up = on(t, [0.45, 1.25]);
        return { aCheer: up, eSmile: up, mGrin: up, jump: 64 * air, squash: track([[0, 0], [0.12, 0], [0.42, 0.05, 'io'], [0.52, -0.05, 'out'], [1.08, -0.02, 'io'], [1.16, 0.06, 'out'], [1.45, 0, 'io']], t),
          flower: -6 * air + 6 * ring(t, 1.12) };
      },
    },
    // 点一下的回应：眯眼笑着轻跳，花跟着抖两下
    happy: {
      dur: 1.7, poses: [],
      fn(t) {
        const v = M.CLIPS.happy.fn(t), face = on(t, [0.1, 1.3]);
        return Object.assign(v, { eyeMax: 1, mouth: 0, eSmile: face, mGrin: face, blush: 0.5 * face });
      },
    },

    // ---- new with NB3 (2026-12-14) -----------------------------------------------------------------------
    // 看盘：低头盯手机 → 跌了？冒汗皱眉 → 拉回来了！星星眼，轻跳
    phone: {
      dur: 7.4, poses: [],
      fn(t) {
        const look = win(0.3, 6.9, t, 0.3), drop = win(2.3, 4.2, t, 0.25), up = win(4.5, 6.6, t, 0.2), hop = track([[4.55, 0], [4.75, 1, 'out'], [5.15, 0, 'in']], t) * (t > 4.55 ? 1 : 0);
        return {
          aPhone: on(t, [0.3, 6.9]), squash: pop([0.3, 6.9], t) + track([[4.45, 0], [4.55, 0.04, 'io'], [4.67, -0.03, 'out'], [5.1, 0], [5.22, 0.035, 'out'], [5.5, 0, 'io']], t),
          eyeY: 0.75 * look * (1 - up), eyeX: 0.08 * look, headY: 0.25 * look * (1 - up) - 0.1 * up,
          bWorried: drop > 0.5 ? 1 : 0, sweat: drop, mE: drop > 0.5 ? 1 : 0, star: up > 0.5 ? 1 : 0, mGrin: up > 0.5 ? 1 : 0,
          headZ: drop * 1.6 * Math.sin(t * TAU * 2.2) + up * 2.5, jump: hop * 14, flower: 6 * drop - 5 * hop + 5 * ring(t, 5.15), bob: 4.5 * dips([0.3, 6.9], t),
        };
      },
    },
    // 害羞：捧脸，脸红，眯眼扭来扭去
    shy: {
      dur: 4.6, poses: [],
      fn(t) {
        const s = win(0.3, 4.2, t, 0.3);
        return { aCheeks: on(t, [0.3, 4.2]), squash: pop([0.3, 4.2], t), eSmile: s > 0.5 ? 1 : 0, mCat: s > 0.5 ? 1 : 0, blush: s,
          bodyZ: s * 2.6 * Math.sin(t * TAU * 0.8), headZ: s * 3.6 * Math.sin(t * TAU * 0.8 - 0.6), flower: s * 2.5 * Math.sin(t * TAU * 0.8 - 1.0), bob: 4.5 * dips([0.3, 4.2], t) };
      },
    },
    // 比耶：歪头眨一只眼，露齿笑
    peace: {
      dur: 3.6, poses: [],
      fn(t) {
        const s = win(0.3, 3.2, t, 0.25), wink = win(0.8, 2.6, t, 0.12);
        return { aPeace: on(t, [0.3, 3.2]), squash: pop([0.3, 3.2], t), eyeR: 1 - wink, mGrin: s > 0.5 ? 1 : 0, headZ: 4.5 * s, headX: 0.08 * s, flower: -3 * s, bob: 4.5 * dips([0.3, 3.2], t) };
      },
    },
    // 比心：胸前比一个小心，星星眼，脸红
    heart: {
      dur: 3.9, poses: [],
      fn(t) {
        const s = win(0.3, 3.5, t, 0.25), hop = track([[0.5, 0], [0.7, 1, 'out'], [1.1, 0, 'in']], t) * (t > 0.5 ? 1 : 0);
        return { aHeart: on(t, [0.3, 3.5]), squash: pop([0.3, 3.5], t), star: s > 0.5 ? 1 : 0, mGrin: s > 0.5 ? 1 : 0, blush: 0.6 * s, jump: 10 * hop,
          bodyZ: s * 1.6 * Math.sin(t * TAU * 0.7), headZ: s * 2.2 * Math.sin(t * TAU * 0.7), flower: -4 * hop + 4 * ring(t, 1.1), bob: 4.5 * dips([0.3, 3.5], t) };
      },
    },
    // 打哈欠：捂嘴打个大哈欠 → 眼角挂泪，困困的（熬夜看书了）
    yawn: {
      dur: 4.6, poses: [],
      fn(t) {
        const y = win(0.4, 2.5, t, 0.3), after = win(2.5, 4.2, t, 0.3);
        return { aYawn: on(t, [0.3, 2.7]), squash: pop([0.3, 2.7], t) - 0.025 * y, eFlat: y > 0.5 ? 1 : 0, mO: y > 0.5 ? 1 : 0, tears: 0.9 * after,
          eyeMax: 1 - 0.5 * after, headY: -0.15 * y + 0.15 * after, headZ: 2.4 * y + 1.6 * after, flower: 5 * after, bob: 4.5 * dips([0.3, 2.7], t) };
      },
    },
    // 吃饱了：摸摸肚子，眯眼满足
    pat: {
      dur: 4.6, poses: [],
      fn(t) {
        const s = win(0.3, 4.2, t, 0.3), rub = Math.sin(t * TAU * 1.1);
        return { aPat: on(t, [0.3, 4.2]), squash: pop([0.3, 4.2], t) + 0.006 * s * rub, eSmile: s > 0.5 ? 1 : 0, mCat: s > 0.5 ? 1 : 0, blush: 0.35 * s,
          bodyZ: s * 1.6 * rub, headZ: s * 2.0 * Math.sin(t * TAU * 0.55), flower: s * 1.5 * rub, bob: 4.5 * dips([0.3, 4.2], t) + s * 1.0 * rub };
      },
    },
    // 敬礼：一本正经（眉毛压低）→ 绷不住笑了
    salute: {
      dur: 3.6, poses: [],
      fn(t) {
        const serious = win(0.3, 2.0, t, 0.15), grin = win(2.0, 3.2, t, 0.15);
        return { aSalute: on(t, [0.3, 3.2]), squash: pop([0.3, 3.2], t), bAngry: serious > 0.5 ? 1 : 0, mGrin: grin > 0.5 ? 1 : 0, eSmile: grin > 0.5 ? 1 : 0,
          headY: -0.06 * serious, headZ: 3 * grin * Math.sin(t * TAU * 1.2), flower: -3 * serious, bob: 4.5 * dips([0.3, 3.2], t) };
      },
    },
    // 被戳太多次：晕乎乎 @@，哇地一声，花转来转去
    dizzy: {
      dur: 2.6, poses: [],
      fn(t) {
        const d = win(0.1, 2.3, t, 0.15);
        return { eDizzy: d > 0.5 ? 1 : 0, mWail: d > 0.5 ? 1 : 0, sweat: d, headZ: d * 5 * Math.sin(t * TAU * 1.4), bodyZ: d * 2.4 * Math.sin(t * TAU * 1.4 + 0.8), headX: d * 0.12 * Math.sin(t * TAU * 0.7),
          squash: d * 0.01 * Math.sin(t * TAU * 2.8), flower: d * 8 * Math.sin(t * TAU * 1.4 + 1.2) };
      },
    },
  };
  // the website's action menu and the idle shuffle (names as shown to visitors)
  const ACTS = [['tea', '喝茶'], ['book', '看书'], ['phone', '看盘'], ['laptop', '笔记本'], ['fix', '修小机器'], ['think', '想一想'], ['wave', '挥手'], ['smug', '偷偷得意'],
    ['sigh', '修不完'], ['whale', '小鲸鱼'], ['stretch', '伸懒腰'], ['yawn', '打哈欠'], ['shy', '害羞'], ['peace', '比耶'], ['heart', '比心'], ['pat', '吃饱了'], ['salute', '敬礼'], ['sleep', '晚安'], ['jump', '跳']];
  g.ClaudeNB3Motions = { CLIPS, ACTS, idle: M.idle, walk: M.walk };
})(typeof window !== 'undefined' ? window : globalThis);
