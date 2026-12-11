/* Loads 大肥鱼 (DeepSeek, Nano Banana 3 build 2026-12-11): manifest -> rig -> PetEngine.Pet, face life, motions.
 * Returns {pet, director, face, acts}. Scripts: motions_base.js, motions.js, rig.js, face.js, load.js (see FILES). */
(function (g) {
  g.loadDeepSeek = async function (canvas, base) {
    base = base || 'characters/deepseek/';
    g.DEEPSEEK_NB3_TEX = await (await fetch(base + 'tex/manifest.json')).json();
    g.DEEPSEEK_POSES = await (await fetch(base + 'tex/poses/poses.json')).json();
    const rig = g.DeepSeekNB3Rig.build();
    const pet = new g.PetEngine.Pet(canvas, rig); await pet.load(base + 'tex/');
    const M = g.DeepSeekNB3Motions, face = g.DeepSeekFace(); let director = null;
    const idle = (o, c) => { M.idle(o, c); face.idle(o, c, !!(director && director.clip)); };
    director = new g.PetEngine.Director({ clips: M.CLIPS, poses: g.DEEPSEEK_POSES, seed: 11, idle, walk: M.walk });
    return { pet, director, face, acts: M.ACTS };
  };
  g.loadDeepSeek.FILES = ['motions_base.js', 'motions.js', 'rig.js', 'face.js', 'load.js'];
})(window);
