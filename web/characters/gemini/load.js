/* Loads the Gemini character: manifest -> rig -> PetEngine.Pet. Returns {pet, director}. */
(function (g) {
  g.loadGemini = async function (canvas, base) {
    base = base || 'characters/gemini/';
    g.GEMINI_TEX = await (await fetch(base + 'tex/manifest.json')).json();
    g.GEMINI_POSES = await (await fetch(base + 'tex/poses/poses.json')).json();
    const rig = g.GeminiRig.build();
    const pet = new g.PetEngine.Pet(canvas, rig); await pet.load(base + 'tex/');
    const M = g.GeminiMotions;
    // light quick steps: short skirt, legs in view
    return { pet, director: new g.PetEngine.Director({ clips: M.CLIPS, poses: g.GEMINI_POSES, seed: 47, idle: M.idle, walk: M.walk, tune: { legLift: 20, legSwing: 7, walkSpeed: 110, stepRate: 1.6 } }) };
  };
})(window);
