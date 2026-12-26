/* Claude「花花娘」— what only this character does. Idle, walking and clip playback are engine/director.js.
 * Actions are timelines of drawn poses (tex/poses/); the click reaction needs no extra drawing. */
(function (g) {
  'use strict';
  const { track, sstep } = g.PetEngine;
  const TAU = Math.PI * 2;
  const { win, dips } = g.PetEngine.motion;

  const CLIPS = {
    // 挥手：举起手 → 左右摆几下 → 放下
    wave: {
      dur: 3.9, soft: true,
      poses: [[0.25, 'wave0'], [0.8, 'wave1'], [1.25, 'wave0'], [1.7, 'wave1'], [2.15, 'wave0'], [2.6, 'wave1'], [3.05, 'wave0'], [3.5, 'rig']],
      fn(t) {
        const on = win(0.3, 3.45, t, 0.25), sw = Math.sin((t - 0.35) * TAU / 0.9);
        return { bob: 4.5 * dips([0.25, 3.5], t) - 1.5 * on * Math.abs(sw), headZ: on * 1.8 * sw, bodyZ: on * 1.2 * sw };
      },
    },
    // 喝茶：端着茶托 → 抿一口 → 端着 → 再抿一口 → 收起
    tea: {
      dur: 8.4, soft: true,
      poses: [[0.25, 'tea0'], [1.7, 'tea1'], [3.5, 'tea0'], [5.0, 'tea1'], [6.8, 'tea0'], [7.9, 'rig']],
      fn(t) {
        const sip = win(1.7, 3.45, t, 0.25) + win(5.0, 6.75, t, 0.25), hold = win(0.3, 7.85, t, 0.3);
        return { bob: 4.5 * dips([0.25, 7.9], t) + 1.6 * dips([1.7, 3.5, 5.0, 6.8], t), headZ: hold * 0.9 * Math.sin(t * TAU * 0.35) - sip * 1.2, bodyZ: hold * 0.5 * Math.sin(t * TAU * 0.35 + 0.5) };
      },
    },
    // 看书：捧着书读 → 翻一页 → 接着读 → 再翻一页 → 读完合上抱在怀里 → 收起
    book: {
      dur: 12.4, soft: true,
      poses: [[0.25, 'book2'], [3.3, 'book1'], [4.3, 'book2'], [7.2, 'book1'], [8.2, 'book2'], [10.0, 'book3'], [11.9, 'rig']],
      fn(t) {
        const read = win(0.4, 3.25, t, 0.3) + win(4.4, 7.15, t, 0.3) + win(8.3, 9.95, t, 0.3), turn = win(3.3, 4.3, t, 0.15) + win(7.2, 8.2, t, 0.15), hug = win(10.1, 11.85, t, 0.3);
        return { bob: 4.5 * dips([0.25, 11.9], t) + 1.6 * dips([3.3, 4.3, 7.2, 8.2, 10.0], t), headZ: read * 1.1 * Math.sin(t * TAU * 0.3) + turn * 1.2 + hug * 1.6 * Math.sin(t * TAU * 0.7), bodyZ: read * 0.6 * Math.sin(t * TAU * 0.3 + 0.6) + hug * 1.1 * Math.sin(t * TAU * 0.7 + 0.4) };
      },
    },
    // 看着看着睡着了：坐着打瞌睡 → 趴在书上睡 → 醒来坐起 → 收起
    sleep: {
      dur: 11.6,
      poses: [[0.3, 'sleep0'], [3.9, 'sleep1'], [9.7, 'sleep0'], [11.1, 'rig']],
      fn(t) {
        const doze = win(0.4, 3.85, t, 0.4) + win(9.8, 11.05, t, 0.3), lie = win(4.0, 9.65, t, 0.4);
        const nod = Math.pow(0.5 - 0.5 * Math.cos(t * TAU / 1.7), 3);                      // slow droop, quick recovery
        return { bob: 4.5 * dips([0.3, 11.1], t) + 3 * dips([3.9, 9.7], t) + doze * 2.5 * nod, headZ: doze * 2.4 * nod, squash: -0.012 * lie * Math.sin(t * TAU / 3.6) + 0.006 * doze * nod };
      },
    },
    // 思考：托着下巴“唔…” → 竖起手指“想到了！”轻跳一下 → 收起
    think: {
      dur: 6.3,
      poses: [[0.3, 'think0'], [3.6, 'think1'], [5.7, 'rig']],
      fn(t) {
        const hold = win(0.4, 3.55, t, 0.4), hop = track([[3.65, 0], [3.83, 1, 'out'], [4.2, 0, 'in']], t) * (t > 3.65 ? 1 : 0);
        return { bob: 4.5 * dips([0.3, 5.7], t), jump: 12 * hop, squash: track([[3.5, 0], [3.64, 0.035, 'io'], [3.76, -0.03, 'out'], [4.18, -0.01], [4.3, 0.035, 'out'], [4.7, 0, 'io']], t),
          headZ: hold * (1.6 + 1.0 * Math.sin(t * TAU * 0.45)), bodyZ: hold * 0.6 * Math.sin(t * TAU * 0.45 + 0.5) };
      },
    },
    // 伸懒腰：握拳举到头两边、闭眼打哈欠 → 手放下来，还有点困 → 收回
    // (The first pick drew the arms straight up and far too long; the user found it odd. This sheet keeps the fists
    // beside the head, and the body is stretched only a little.)
    stretch: {
      dur: 4.9,
      poses: [[0.3, 'stretch0'], [3.0, 'stretch1'], [4.4, 'rig']],
      fn(t) {
        const up = win(0.35, 2.95, t, 0.5);
        return { bob: 4.5 * dips([0.3, 3.0, 4.4], t) - 2.0 * up, squash: -0.014 * up - 0.004 * up * Math.sin(t * TAU * 1.3), headZ: 1.2 * up * Math.sin(t * 1.9), bodyZ: 0.8 * up * Math.sin(t * 1.9 + 0.5) };
      },
    },
    // 赢了偷偷得意：叉腰仰头 → 捂嘴偷笑 → 再叉腰 → 收起
    smug: {
      dur: 6.4,
      poses: [[0.3, 'smug0'], [2.4, 'smug1'], [4.6, 'smug0'], [5.9, 'rig']],
      fn(t) {
        const proud = win(0.4, 2.35, t, 0.3) + win(4.7, 5.85, t, 0.3), giggle = win(2.5, 4.55, t, 0.25);
        return { bob: 4.5 * dips([0.3, 5.9], t) + 2 * dips([2.4, 4.6], t) + giggle * 1.6 * Math.abs(Math.sin(t * TAU * 2.2)), squash: -0.012 * proud,
          headZ: proud * 1.2 * Math.sin(t * TAU * 0.5) + giggle * 1.0 * Math.sin(t * TAU * 2.2), bodyZ: proud * 0.9 * Math.sin(t * TAU * 0.5 + 0.4) };
      },
    },
    // 修不完：垂着手叹气，花都耷拉了 → 擦擦额头 → 又垂下 → 收起
    sigh: {
      dur: 7.0,
      poses: [[0.3, 'sigh0'], [2.9, 'sigh1'], [4.9, 'sigh0'], [6.5, 'rig']],
      fn(t) {
        const down = win(0.4, 6.45, t, 0.4), out = track([[1.2, 0], [1.9, 1, 'io'], [2.7, 0, 'io']], t) * (t > 1.2 && t < 2.7 ? 1 : 0) + track([[5.0, 0], [5.6, 1, 'io'], [6.3, 0, 'io']], t) * (t > 5.0 && t < 6.3 ? 1 : 0);
        return { bob: 4.5 * dips([0.3, 6.5], t) + 2 * dips([2.9, 4.9], t) + 3.5 * out, squash: 0.012 * down + 0.012 * out, headZ: down * 0.8 * Math.sin(t * TAU * 0.25), bodyZ: 0 };
      },
    },
    // 修小机器：跪坐着拧螺丝 → 凑近眯眼往里看 → 接着拧 → 收起
    fix: {
      dur: 10.4,
      poses: [[0.3, 'fix0'], [3.4, 'fix1'], [5.6, 'fix0'], [8.2, 'fix1'], [9.9, 'rig']],
      fn(t) {
        const turn = win(0.5, 3.35, t, 0.3) + win(5.7, 8.15, t, 0.3), peer = win(3.5, 5.55, t, 0.3) + win(8.3, 9.85, t, 0.3);
        const burst = 0.5 + 0.5 * Math.sin(t * 2.1) > 0.3 ? 1 : 0.3;                       // turns the wrench in bursts
        return { bob: 4.5 * dips([0.3, 9.9], t) + 2.2 * dips([3.4, 5.6, 8.2], t) + turn * burst * 0.5 * Math.sin(t * TAU * 3.0), headZ: turn * 0.9 * Math.sin(t * 1.3) + peer * 1.2 * Math.sin(t * TAU * 0.5), bodyZ: 0 };
      },
    },
    // 笔记本：抱着合上的电脑 → 坐下放在地上 → 打开 → 打字 → 托腮想一想 → 接着打 → 合上抱起 → 收起
    // (The half-open frame laptop_o1 is cut but not played: in both redraws the hand on the lid has a long bare wrist
    // and the user read it as a stretched hand. The lid goes from closed to open on one cut.)
    laptop: {
      dur: 14.6,
      poses: [[0.25, 'laptop0'], [1.6, 'laptop_o0'], [2.6, 'laptop1'], [3.3, 'laptop2'], [7.0, 'laptop3'], [9.2, 'laptop2'],
        [11.4, 'laptop1'], [12.0, 'laptop_o0'], [12.95, 'laptop0'], [14.1, 'rig']],
      fn(t) {
        const type = win(3.4, 6.9, t, 0.3) + win(9.3, 11.3, t, 0.3), think = win(7.1, 9.1, t, 0.3);
        const burst = 0.5 + 0.5 * Math.sin(t * 1.7) > 0.25 ? 1 : 0.35;                     // types in bursts, pauses to read
        return { bob: 5 * dips([0.25, 1.6, 12.95, 14.1], t) + 2.5 * dips([2.6, 3.3, 7.0, 9.2, 11.4, 12.0], t) + type * burst * 0.35 * Math.sin(t * TAU * 6.5),
          headZ: type * (0.9 * Math.sin(t * 0.9) + burst * 0.2 * Math.sin(t * TAU * 3.25)) + think * (1.4 + 0.9 * Math.sin(t * TAU * 0.6)), bodyZ: 0 };
      },
    },
    // 抱小鲸鱼：举着看 → 抱住蹭一蹭 → 再举起来看 → 收起
    whale: {
      dur: 7.6,
      poses: [[0.3, 'whale1'], [1.8, 'whale0'], [5.6, 'whale1'], [7.1, 'rig']],
      fn(t) {
        const hug = win(1.9, 5.55, t, 0.3), show = win(0.4, 1.75, t, 0.25) + win(5.7, 7.05, t, 0.25);
        return { bob: 4.5 * dips([0.3, 7.1], t) + 2.5 * dips([1.8, 5.6], t) - show * 1.2 * Math.abs(Math.sin(t * TAU * 1.1)), headZ: hug * 1.8 * Math.sin(t * TAU * 0.8), bodyZ: hug * 1.4 * Math.sin(t * TAU * 0.8 + 0.4) };
      },
    },
    // 跳：先蹲，再跳起来，落地回弹
    jump: {
      dur: 1.9, cut: true,
      poses: [[0.12, 'jump0'], [0.5, 'jump1'], [1.12, 'jump0'], [1.42, 'rig']],
      fn(t) {
        const air = t > 0.5 && t < 1.12 ? Math.sin((t - 0.5) / 0.62 * Math.PI) : 0;
        return { jump: 64 * air, squash: track([[0, 0], [0.12, 0], [0.42, 0.05, 'io'], [0.52, -0.05, 'out'], [1.08, -0.02, 'io'], [1.16, 0.06, 'out'], [1.45, 0, 'io']], t) };
      },
    },
    // 点一下的回应：眯眼笑着轻轻一跳，头上的花跟着抖两下
    happy: {
      dur: 1.7, poses: [],
      fn(t) {
        const hop = track([[0.12, 0], [0.3, 1, 'out'], [0.7, 0, 'in']], t) * (t > 0.12 ? 1 : 0);
        const shake = Math.sin((t - 0.7) * TAU * 3.4) * sstep(0.68, 0.8, t) * (1 - sstep(1.0, 1.5, t));   // the flower rings on after she lands
        return {
          jump: hop * 18, bob: track([[0, 0], [0.12, 5, 'io'], [0.3, 0, 'out'], [0.7, 0], [0.82, 3, 'out'], [1.2, 0, 'io']], t),
          squash: track([[0, 0], [0.12, 0.045, 'io'], [0.24, -0.03, 'out'], [0.68, -0.01], [0.82, 0.04, 'out'], [1.2, 0, 'io']], t),
          mouth: track([[0, 0], [0.1, 1, 'out'], [1.25, 1], [1.6, 0, 'io']], t), eyeMax: track([[0, 1], [0.1, 0, 'in'], [1.2, 0], [1.38, 1, 'out']], t),
          headZ: track([[0, 0], [0.3, -4, 'out'], [0.8, 3, 'io'], [1.3, 0, 'io']], t),
          flower: -5 * hop + 6 * shake,
        };
      },
    },
  };

  // Idle: long hair in a light breeze; the flower rides the breath and now and then gives a small perk, as if she
  // had just thought of something.
  function idle(o, c) {
    const t = c.t, r = c.r, st = c.state;
    o.wind *= 0.3;                                                         // long heavy hair: a breeze, not a gust
    o.headZ *= 0.6;                                                        // the user found the head too tilted: sway less
    let f = 0.8 * (o.breath - 0.5);
    const pk = st.perk || (st.perk = { t: -1, next: 4.5 });
    if (pk.t < 0 && t > pk.next) pk.t = 0;
    if (pk.t >= 0) { pk.t += c.dt; f += 4 * track([[0, 0], [0.12, -1, 'out'], [0.26, 0.5, 'io'], [0.4, -0.3, 'io'], [0.7, 0, 'io']], pk.t); if (pk.t > 0.7) { pk.t = -1; pk.next = t + 6 + r() * 8; } }
    o.flower = f;
  }
  // Walking: the flower nods with each step.
  function walk(c) { return { flower: 1.5 - 3 * Math.abs(c.s), headZ: -1.4 * Math.sin(c.ph - 0.9) + c.dir * 0.8 }; }   // smaller head roll than the shared walk
  g.ClaudeMotionsBase = { CLIPS, idle, walk };
})(typeof window !== 'undefined' ? window : globalThis);
