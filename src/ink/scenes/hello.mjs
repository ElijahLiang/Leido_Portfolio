// Pipeline smoke-test scene: a plinth on a small island with a floating, tappable cube.
// One source for both renderers — the CLI (CPU) loads it through ink-studio.config.js,
// the browser (WebGL 2) imports it directly. Uses only what the `bake` build profile ships.
export default ({ makeBuilder, makeSculpt, KIT: K }) => ({
  id: 'hello',
  name: 'Hello plinth',
  seed: 11,
  build(seed) {
    const M = K.M;
    // 0 is the backdrop; 1-5 stone, 6-9 moss, 10-14 the cube, 15 its glow
    const palette = [
      0x10131c, 0x1f2430, 0x363d4c, 0x586273, 0x8d99a6, 0xcfd6d2, 0x1f3a2c, 0x2f5c3c, 0x58904a, 0x9cc866, 0x4a1f3a,
      0x8a2f52, 0xd4495c, 0xf58a5c, 0xffd27a, 0xfff4cf
    ];
    const B = makeBuilder(seed, palette);
    const S = K.sculpt(makeSculpt(B));
    const rig = K.rig(B, S);
    S.sun = B.norm([-0.45, 0.8, 0.4]);
    S.res = 0.1;

    const stone = { r: [1, 2, 3, 4, 5], mod: (x, y, z) => 0.25 * (B.n3(x * 0.9, y * 0.9, z * 0.9) - 0.5) };
    const moss = { r: [6, 7, 8, 9] };
    const held = { hold: true };

    // scenery first, so the cube leaves no hole or baked shadow where it starts
    S.ground(moss, { rad: 5.2, res: 0.14 });
    S.join('stairs', S.box([0, 0.5, 0], [1.3, 0.5, 1.3], stone, held), S.box([0, -0.4, 0], [3, 0.4, 3], stone, held), {
      r: 0.7,
      n: 3,
      res: 0.085
    });
    for (const [x, z, r] of [[-3.1, 1.4, 0.55], [2.9, 2.2, 0.4], [3.3, -1.6, 0.7], [-2.4, -2.8, 0.45]])
      S.rock([x, r * 0.5, z], r, stone, { res: 0.09 });
    S.lathe([-3.4, 0, -0.9], 2.6, [0.34, 0.26], stone, { res: 0.08 });
    S.ball([-3.4, 2.85, -0.9], 0.3, { r: [13, 14, 15], em: true }, { res: 0.07 });
    S.bake();

    const HOME = [0, 2.5, 0];
    S.box(HOME, [0.72, 0.72, 0.72], { r: [10, 11, 12, 13, 14] }, { rd: 0.14, res: 0.065, tag: 'cube', whole: true });
    S.bake();

    const world = B.finish({
      cam: { target: [0, 1.7, 0], dist: 15, pitch: 0.3, yaw: 0.55 },
      detail: 13,
      dither: 0.25,
      radius: 7,
      palName: 'Hello'
    });
    const stage = K.stage(world);
    rig.bind(stage);

    const squash = K.spring(1, 320, 0.3);
    let spin = 0;
    let boost = 0;
    stage.add({
      update(dt, t) {
        boost = Math.max(0, boost - dt * 1.6);
        spin += dt * (0.7 + 5 * boost);
        const s = Math.min(1.5, Math.max(0.6, squash.step(1, dt)));
        const turn = M.mul(M.rot([0, 1, 0], spin), M.rot([1, 0, 0], 0.35 * Math.sin(t * 0.9)));
        rig.set('cube', M.mul(M.stretch([0, 1, 0], s, true), turn), HOME, [0, HOME[1] + 0.28 * Math.sin(t * 1.7), 0]);
        rig.apply();
      },
      poke(hit) {
        if (!hit || stage.rig.names[hit.part] !== 'cube') return;
        squash.kick(-6);
        boost = 1;
      }
    });
    return world;
  }
});
