/* The page behind stage.html (kept out of the HTML because browser extensions forbid inline scripts). */
(() => {
  const NB3 = ['motions_base.js', 'motions.js', 'rig.js', 'face.js', 'load.js'];
  const PETS = {                       // keep in step with widget.js
    deepseek: { ext: 'DEEPSEEK_EXT', loader: 'loadDeepSeek', files: NB3 }, gpt: { ext: 'GPT_EXT', loader: 'loadGPT', files: NB3 },
    claude: { ext: 'CLAUDE_EXT', loader: 'loadClaude', files: NB3 }, gemini: { ext: 'GEMINI_EXT', loader: 'loadGemini', files: NB3 } };
  const q = new URLSearchParams(location.search), here = location.href;
  let auto = q.get('auto') !== '0', follow = q.get('follow') !== '0', app = null, cur = null, idle = 0, next = 8, look = null, lookT = 0, held = null, talk = 0, talkT = 0, last = 0, turn = 0;
  const tell = (type, more) => { const m = Object.assign({ aiPet: type, pet: cur }, more); if (parent !== window) parent.postMessage(m, '*'); dispatchEvent(new CustomEvent('aipet', { detail: m })); };
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL(src, here); s.onload = ok; s.onerror = () => no(new Error('cannot load ' + src)); document.head.append(s); });
  const apps = {};
  const boot = async key => { const P = PETS[key], dir = 'characters/' + key + '/'; window[P.ext] = '.webp'; for (const f of P.files) await script(dir + f);
    const c = document.createElement('canvas'); c.width = 900; c.height = 990; c.hidden = true; document.body.append(c);
    // the graphics driver restarted or the computer woke up: build her again on a new canvas
    c.addEventListener('webglcontextlost', () => { delete apps[key]; c.remove(); if (app && app.c === c) app = null; if (cur === key || !cur) setTimeout(() => { if (!app) api.switchTo(key).catch(e => console.error(e)); }, 500); }, { once: true });
    return Object.assign({ c }, await window[P.loader](c, new URL(dir, here).href)); };
  const api = window.aiPet = {
    get pet() { return cur; }, get pets() { return Object.keys(PETS); },
    get acts() { return app ? Object.keys(app.director.clips) : []; }, get busy() { return !!(app && app.director.busy); },
    async switchTo(key) { if (!PETS[key]) throw new Error('unknown pet ' + key + '; use one of ' + Object.keys(PETS)); const n = ++turn, a = await (apps[key] = apps[key] || boot(key)); if (n !== turn) return;
      if (app) { app.c.hidden = true; app.director.stop(); } app = a; cur = key; a.c.hidden = false; held = null; tell('ready', { acts: api.acts }); },
    play(name) { if (!app) return false; if (!app.director.clips[name]) { tell('error', { message: 'unknown act ' + name, acts: api.acts }); return false; } held = null; idle = 0; app.director.play(name); tell('act', { act: name }); return true; },
    hold(name) { if (api.play(name)) held = name; },        // repeat until play(), hold() or rest(): "she keeps typing while the job runs"
    rest() { held = null; if (app) app.director.stop(); },
    look(x, y) { look = x == null ? null : [x, y]; lookT = x == null ? 0 : 1e9; },   // -1..1 from her face; look(null) = back to the pointer
    say(ms) { talkT = (ms || 1500) / 1000; },               // moves her mouth for that long (she has no voice of her own)
    mouth(v) { talk = Math.max(0, Math.min(1, +v || 0)); }, // or drive the mouth yourself, 0..1, e.g. from audio volume
    setAuto(v) { auto = !!v; }, setFollow(v) { follow = !!v; } };
  addEventListener('message', e => { const m = e.data; if (!m || typeof m !== 'object' || !['switchTo', 'play', 'hold', 'rest', 'look', 'say', 'mouth', 'setAuto', 'setFollow'].includes(m.aiPet)) return;
    Promise.resolve().then(() => api[m.aiPet](...(m.args || []))).catch(err => tell('error', { message: String(err.message || err) })); });
  addEventListener('pointermove', e => { if (!follow || !app || lookT > 1e6) return; const r = app.c.getBoundingClientRect(); look = [(e.clientX - r.left - r.width * .48) / (r.width * .55), (e.clientY - r.top - r.height * .49) / (r.height * .45)]; lookT = 3; }, { passive: true });
  addEventListener('click', () => { if (!app) return; tell('tap'); if (!app.director.busy) app.director.play('jump'); });
  const frame = now => { const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    if (app) { const { pet, director, face } = app;
      if (!director.busy) { if (held) director.play(held); else if (auto && (idle += dt) > next) { idle = 0; next = 8 + Math.random() * 10; const A = api.acts; director.play(A[Math.floor(Math.random() * A.length)]); } }
      if (face) { lookT -= dt; if (look && lookT > 0) face.look(look[0], look[1]); else face.look(null); }
      director.update(pet, dt); talkT -= dt; const m = talkT > 0 ? .35 + .35 * Math.sin(now / 55) * Math.sin(now / 130) : talk; if (m > 0) pet.P.mouth = Math.max(pet.P.mouth, m);
      pet.update(dt); pet.draw(); }
    requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
  const first = PETS[q.get('pet')] ? q.get('pet') : 'deepseek';
  api.switchTo(first).then(() => { if (q.get('act')) api.play(q.get('act')); }).catch(e => { cur = first; tell('error', { message: String(e.message || e) }); console.error(e); });
})();
