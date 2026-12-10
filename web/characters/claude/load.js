/* Loads the Claude character: manifest -> rig -> PetEngine.Pet. Returns {pet, director}. */
(function (g) {
  g.loadClaude = async function (canvas, base) {
    base = base || 'characters/claude/';
    g.CLAUDE_TEX = await (await fetch(base + 'tex/manifest.json')).json();
    g.CLAUDE_POSES = await (await fetch(base + 'tex/poses/poses.json')).json();
    const rig = g.ClaudeRig.build();
    const pet = new g.PetEngine.Pet(canvas, rig); await pet.load(base + 'tex/');
    const M = g.ClaudeMotions;
    // short steps under a long dress: the boots only peek out below the hem
    return { pet, director: new g.PetEngine.Director({ clips: M.CLIPS, poses: g.CLAUDE_POSES, seed: 31, idle: M.idle, walk: M.walk, tune: { legLift: 14, legSwing: 5, walkSpeed: 92, stepRate: 1.45 } }) };
  };
})(window);
