/* Loads GPT「白龙娘」(Nano Banana 3 build 2026-12-12): manifest -> rig -> PetEngine.Pet, face life, motions.
 * Returns {pet, director, face, acts}. Scripts: motions_base.js, motions.js, rig.js, face.js, load.js (see FILES). */
(function (g) {
  g.loadGPT = async function (canvas, base) {
    base = base || 'characters/gpt/';
    g.GPT_NB3_TEX = await (await fetch(base + 'tex/manifest.json')).json();
    g.GPT_NB3_POSES = await (await fetch(base + 'tex/poses/poses.json')).json();
    const rig = g.GPTNB3Rig.build();
    const pet = new g.PetEngine.Pet(canvas, rig); await pet.load(base + 'tex/');
    const M = g.GPTNB3Motions, face = g.NB3Face(); let director = null;
    const idle = (o, c) => { M.idle(o, c); face.idle(o, c, !!(director && director.clip)); };
    director = new g.PetEngine.Director({ clips: M.CLIPS, poses: g.GPT_NB3_POSES, seed: 23, idle, walk: M.walk, tune: { legLift: 16, legSwing: 5, walkSpeed: 96, stepRate: 1.45 } });
    return { pet, director, face, acts: M.ACTS };
  };
  g.loadGPT.FILES = ['motions_base.js', 'motions.js', 'rig.js', 'face.js', 'load.js'];
})(window);
