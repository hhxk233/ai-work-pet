/* Loads Gemini「猫娘」(Nano Banana 3 build 2026-12-14): manifest -> rig -> PetEngine.Pet, face life, motions.
 * Returns {pet, director, face, acts}. Scripts: motions_base.js, motions.js, rig.js, face.js, load.js (see FILES). */
(function (g) {
  g.loadGemini = async function (canvas, base) {
    base = base || 'characters/gemini/';
    g.GEMINI_NB3_TEX = await (await fetch(base + 'tex/manifest.json')).json();
    g.GEMINI_NB3_POSES = await (await fetch(base + 'tex/poses/poses.json')).json();
    const rig = g.GeminiNB3Rig.build();
    const pet = new g.PetEngine.Pet(canvas, rig); await pet.load(base + 'tex/');
    const M = g.GeminiNB3Motions, face = g.NB3Face({ headFollow: 0.25 }); let director = null;
    const idle = (o, c) => { M.idle(o, c); face.idle(o, c, !!(director && director.clip)); };
    // light quick steps: short skirt, legs in view
    director = new g.PetEngine.Director({ clips: M.CLIPS, poses: g.GEMINI_NB3_POSES, seed: 47, idle, walk: M.walk, tune: { legLift: 20, legSwing: 7, walkSpeed: 110, stepRate: 1.6 } });
    return { pet, director, face, acts: M.ACTS };
  };
  g.loadGemini.FILES = ['motions_base.js', 'motions.js', 'rig.js', 'face.js', 'load.js'];
})(window);
