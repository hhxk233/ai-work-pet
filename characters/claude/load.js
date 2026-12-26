/* Loads Claude「花花娘」(Nano Banana 3 build 2026-12-22): manifest -> rig -> PetEngine.Pet, face life, motions.
 * Returns {pet, director, face, acts}. Scripts: motions_base.js, motions.js, rig.js, face.js, load.js (see FILES). */
(function (g) {
  g.loadClaude = async function (canvas, base) {
    base = base || 'characters/claude/';
    g.CLAUDE_NB3_TEX = await (await fetch(base + 'tex/manifest.json')).json();
    g.CLAUDE_NB3_POSES = await (await fetch(base + 'tex/poses/poses.json')).json();
    const rig = g.ClaudeNB3Rig.build();
    const pet = new g.PetEngine.Pet(canvas, rig); await pet.load(base + 'tex/');
    const M = g.ClaudeNB3Motions, face = g.NB3Face({ headFollow: 0.25 }); let director = null;
    const idle = (o, c) => { M.idle(o, c); face.idle(o, c, !!(director && director.clip)); };
    // short steps under a long dress: the boots only peek out below the hem
    director = new g.PetEngine.Director({ clips: M.CLIPS, poses: g.CLAUDE_NB3_POSES, seed: 31, idle, walk: M.walk, tune: { legLift: 14, legSwing: 5, walkSpeed: 92, stepRate: 1.45 } });
    return { pet, director, face, acts: M.ACTS };
  };
  g.loadClaude.FILES = ['motions_base.js', 'motions.js', 'rig.js', 'face.js', 'load.js'];
})(window);
