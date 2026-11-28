// What stands on each island. Every function receives the island's tool kit `T` from islands.mjs:
// positions are [x, height above the top, z] from the middle of the island's top, in world units.
// Whatever is sculpted here is solid for the astronaut too — it can be landed on and cannot be
// walked or flown through — because the controller reads the finished art (src/ink/world/solid.mjs).
// Only the loose dabs added with `T.after`, `T.fireflies`, `T.fall`, `T.rise`, `T.falls` and
// `T.marker` are not. The props (lectern, cabinet, notice board) are listed in islands.mjs.

const TAU = Math.PI * 2;

// a closed book lying flat: covers, a spine along -x, pages showing on the other three sides
function book(T, x, y, z, hx, hy, hz, cover) {
  T.box([x, y + 0.04, z], [hx, 0.04, hz], cover);
  T.box([x + 0.04, y + hy, z], [hx - 0.05, hy - 0.07, hz - 0.05], T.mats.page);
  T.box([x, y + 2 * hy - 0.04, z], [hx, 0.04, hz], cover);
  T.box([x - hx + 0.04, y + hy, z], [0.04, hy, hz], cover);
}

// points along a half circle standing in the plane through `a` and `b`, for arches and ribs
const arch = (a, b, rise, n = 9) => Array.from({ length: n }, (_, i) => {
  const u = i / (n - 1);
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + rise * Math.sin(Math.PI * u), a[2] + (b[2] - a[2]) * u];
});

export const dress = {
  // home: a meadow camp — the landing pod, a tent, a fire, the old tree
  home(T) {
    const { mats } = T;
    T.land(mats.turf, mats.grass, { loose: 4 });
    T.tree(-2.3, -1.7, 3.6, mats.leaf, 3);
    // the landing pod
    T.lathe([2.3, 0.35, -1.9], 1.25, t => 0.8 * (0.72 + 0.28 * Math.sin(Math.PI * (0.15 + 0.75 * t))), mats.pale);
    T.lathe([2.3, 1.6, -1.9], 0.6, [0.62, 0.05], mats.roof);
    T.ball([2.3, 1.0, -1.13], [0.25, 0.25, 0.07], mats.cyan, { res: 0.05 });
    for (let i = 0; i < 3; i++) T.lathe([2.3 + Math.cos(i * 2.094 + 0.5) * 0.72, 0, -1.9 + Math.sin(i * 2.094 + 0.5) * 0.72], 0.5, [0.09, 0.05], mats.iron, { res: 0.06 });
    // the campfire
    for (let i = 0; i < 7; i++) T.ball([0.5 + Math.cos(i * 0.9) * 0.44, 0.06, -0.3 + Math.sin(i * 0.9) * 0.44], [0.13, 0.1, 0.13], { r: [2, 3, 4] }, { res: 0.06 });
    T.box([0.5, 0.1, -0.3], [0.3, 0.05, 0.06], mats.wood, { res: 0.05 });
    T.box([0.5, 0.14, -0.3], [0.06, 0.05, 0.3], mats.wood, { res: 0.05 });
    T.lathe([0.5, 0.15, -0.3], 0.55, [0.2, 0.02], mats.coal, { res: 0.05 });
    T.ball([0.5, 0.27, -0.3], 0.13, mats.glow, { res: 0.05 });
    T.rise(0.5, -0.3, 0.55, 45, [14, 16, 13]);
    // a tent, a log to sit on, supplies
    T.lathe([-3.6, 0, 0.2], 1.35, [0.95, 0.04], mats.warm, { res: 0.09 });
    T.box([-3.6, 0.36, 0.98], [0.2, 0.36, 0.03], { r: [11, 11, 12] }, { res: 0.06 });
    T.tube([[-0.5, 0.16, -1.5], [0.7, 0.16, -1.75]], 0.16, 0.15, mats.wood);
    T.crate(1.7, 0.5);
    T.barrel(2.25, 0.25);
    T.crate(1.2, 0.9, 0.2);
    // a telescope on a tripod, pointed at the sky
    for (let i = 0; i < 3; i++) T.tube([[-2.2 + Math.cos(i * 2.094) * 0.3, 0, 3.6 + Math.sin(i * 2.094) * 0.3], [-2.2, 0.85, 3.6]], 0.03, 0.03, mats.iron, { res: 0.05 });
    T.tube([[-2.45, 0.75, 3.75], [-1.75, 1.25, 3.3]], 0.09, 0.07, mats.metal, { res: 0.05 });
    T.fence([[3.9, -1.6], [4.5, -0.6], [4.6, 0.6], [4.2, 1.7]]);
    // a flag, rocks, bushes, a lamp by the notice board
    T.lathe([3.7, 0, 2.6], 2.3, 0.04, mats.iron, { res: 0.06 });
    T.box([4.05, 1.95, 2.6], [0.34, 0.22, 0.02], mats.warm, { res: 0.05 });
    T.rock(-3.9, 2.2, [0.6, 0.5, 0.5], mats.grass, 4);
    T.rock(-0.6, -3.9, [0.5, 0.36, 0.42], mats.grass, 9);
    T.bush(-4.2, -1.6, 0.6, mats.leaf, 2);
    T.bush(1.2, -4.2, 0.5, mats.leaf, 5);
    T.pine(-0.9, -4.0, 2.4, 4);
    T.lamp(-2.1, 2.5, 1.4);
    T.fireflies(45);
  },

  // 记忆的回声: a cluster of islands out of a grandmother's dream — ember grass, cloud trees, an
  // arch and steps climbing to a ruined tower, water falling from island to island, the old music box
  'sky-studio'(T) {
    const { mats, S, B, P } = T;
    T.land(mats.ember, { r: [12, 13, 14, 14] }, { hang: 8, drop: 8, loose: 9 });
    // the great cloud tree at the back, and a smaller one
    T.cloudTree(-2.6, -2.2, 5.2, [0.6, 0.15], 2);
    T.cloudTree(3.6, 1.7, 3.0, [-0.4, 0.5], 6);
    // the arch: two legs and a round head, the way through to the steps
    T.tube([[1.3, 0, -1.9], ...arch([1.3, 1.5, -1.9], [3.1, 1.5, -1.9], 0.95, 9), [3.1, 0, -1.9]], 0.3, 0.3, mats.stone, { res: 0.1 });
    // the steps, climbing from behind the arch to the tower islet
    const tower = T.sub('echo-tower'), rise = tower.isle.at[1] - T.isle.at[1];
    const from = [2.6, -3.0], to = [tower.isle.at[0] - T.isle.at[0] - 2.3, tower.isle.at[2] - T.isle.at[2] + 1.2];
    for (let i = 0; i < 8; i++) {
      const u = (i + 0.5) / 8;
      T.box([from[0] + (to[0] - from[0]) * u, rise * u - 0.05, from[1] + (to[1] - from[1]) * u], [0.5, 0.12, 0.34], mats.step, { res: 0.09 });
    }
    // the old music box: a chest, a brass drum of pins, a crank, and the notes it lets go
    T.box([-0.6, 0.3, 0.2], [0.62, 0.3, 0.44], mats.boards);
    T.box([-0.6, 0.66, 0.2], [0.68, 0.06, 0.5], mats.wood, { res: 0.07 });
    T.tube([[-1.0, 0.92, 0.2], [-0.2, 0.92, 0.2]], 0.19, 0.19, { r: [24, 25, 15, 16] }, { res: 0.055 });
    for (const sx of [-1, 1]) T.box([-0.6 + sx * 0.46, 0.9, 0.2], [0.04, 0.22, 0.2], mats.iron, { res: 0.05 });
    T.tube([[0.08, 0.92, 0.2], [0.3, 0.92, 0.2], [0.3, 1.12, 0.32]], 0.03, 0.03, mats.iron, { res: 0.045 });
    T.ball([0.3, 1.16, 0.34], 0.06, mats.glow, { res: 0.04 });
    T.rise(-0.6, 0.2, 1.1, 34, [16, 17, 35, 21], 0.5);
    // lantern posts, stones, a path
    T.lamp(1.0, 2.9, 1.5);
    T.lamp(-4.2, 0.4, 1.3);
    for (const [dx, dz] of [[-0.3, 2.7], [0.2, 1.9], [0.9, 1.0], [1.6, 0.1], [2.1, -0.9]]) T.lathe([dx, 0, dz], 0.05, 0.3, mats.stone, { res: 0.09 });
    T.rock(4.3, -0.4, [0.5, 0.42, 0.44], null, 3);
    T.rock(-1.6, 3.9, [0.36, 0.28, 0.32], null, 7);
    T.bush(0.6, -3.9, 0.55, mats.blossom, 4);
    T.falls(2.25, 0.09);
    T.falls(3.75, 0.06, 9);

    // the tower islet: what is left of a watchtower, and the birds that live in it
    tower.land(mats.ember, { r: [12, 13, 14, 14] }, { hang: 5, drop: 8, loose: 4 });
    tower.lathe([0.3, 0, -1.0], 3.2, [0.85, 0.7], mats.stone);
    tower.lathe([0.3, 3.2, -1.0], 0.9, t => (t < 0.5 ? 0.78 : 0.78 * (1 - (t - 0.5) * 1.3)), mats.stone);
    tower.box([0.3, 3.5, -0.55], [0.22, 0.5, 0.3], mats.stone, { res: 0.09 });
    tower.lathe([-1.0, 0, -1.6], 1.5, [0.42, 0.34], mats.stone, { res: 0.1 });
    tower.box([0.3, 0.55, -0.27], [0.24, 0.5, 0.03], { r: [1, 1, 2] }, { res: 0.07 });
    tower.box([0.3, 2.1, -0.3], [0.1, 0.2, 0.03], mats.glow, { res: 0.05 });
    tower.rock(1.8, -0.6, [0.36, 0.3, 0.32], null, 5);
    tower.lamp(-1.6, 0.8, 1.2);
    tower.falls(-0.35, 0.07, 12);
    tower.after(({ at }) => {
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7, d = 1.1 + 0.5 * (i % 3), h = 4.4 + 0.5 * (i % 4), ph = B.R() * TAU;
        for (const [ox, s] of [[0, 0.06], [-0.1, 0.045], [0.1, 0.045]])
          B.iso(...at(0.3 + Math.cos(a) * d + ox, h + Math.abs(ox) * 0.6, -1.0 + Math.sin(a) * d), s, P[2], 2, { k: 6, nd: true, ph, sp: 1.6, rg: 0.35 });
      }
    });
    tower.fireflies(14, [16, 17, 35], 2.2);

    // the grove islet: one tree, one lantern
    const grove = T.sub('echo-grove');
    grove.land(mats.ember, { r: [12, 13, 14, 14] }, { hang: 4, drop: 8, loose: 3 });
    grove.cloudTree(-0.7, -0.6, 3.6, [0.5, 0.3], 9);
    grove.lamp(1.3, -0.4, 1.2);
    grove.rock(-1.5, 0.9, [0.3, 0.26, 0.28], null, 2);
    grove.falls(1.9, 0.08, 7);
    grove.fireflies(12, [16, 17, 35], 2);

    // the last little islet: grass and stones, a place to catch your breath
    const drop = T.sub('echo-drop');
    drop.land(mats.ember, { r: [12, 13, 14, 14] }, { hang: 3, drop: 8, loose: 2 });
    drop.rock(-0.6, -0.5, [0.4, 0.34, 0.36], null, 11);
    drop.bush(0.7, -0.7, 0.4, mats.blossom, 8);

    // paper lanterns drifting over it all
    T.after(({ at }) => {
      for (const [dx, h, dz] of [[1.2, 3.2, 1.6], [-3.4, 3.8, 2.4], [4.4, 4.6, 0.4], [0.2, 6.2, -3.6], [-5.2, 2.8, -1.6], [2.6, 5.4, 3.6], [-7.4, 1.4, 4.2], [7.6, 6.2, -2.4]]) {
        const ph = B.R() * TAU;
        B.iso(...at(dx, h, dz), 0.15, P[16], 2, { k: 6, em: true, nd: true, ph, sp: 0.7, rg: 0.3 });
        B.iso(...at(dx, h + 0.2, dz), 0.06, P[13], 2, { k: 6, nd: true, ph, sp: 0.7, rg: 0.3 });
      }
    });
    T.fireflies(40, [16, 17, 35]);
    void S;
  },

  // 丢失的光明: a flagstone square at dusk, the fire altar, the smithy, a stone gate
  'lost-light'(T) {
    const { mats } = T;
    T.land(mats.paving, null, { loose: 4 });
    T.box([0, 0.2, -1.7], [1.2, 0.2, 1.0], mats.ochre);
    T.box([0, 0.55, -1.7], [0.8, 0.15, 0.65], mats.ochre);
    T.lathe([0, 0.7, -1.7], 0.35, [0.25, 0.5], mats.iron, { res: 0.06 });
    T.lathe([0, 1.0, -1.7], 0.85, [0.36, 0.03], mats.coal, { res: 0.055 });
    T.ball([0, 1.17, -1.7], 0.22, mats.glow, { res: 0.055 });
    T.rise(0, -1.7, 1.35, 70, [14, 16, 13], 0.3);
    for (const dx of [-3.5, -2.1]) T.box([dx, 1.0, 0.3], [0.3, 1.0, 0.34], mats.stone);
    T.box([-2.8, 2.2, 0.3], [1.15, 0.2, 0.38], mats.stone);
    // the smithy, with its awning and anvil
    T.box([3.1, 0.8, -2.2], [1.1, 0.8, 0.95], mats.ochre);
    T.box([3.1, 1.68, -2.2], [1.3, 0.08, 1.15], mats.boards);
    T.box([3.1, 0.5, -1.23], [0.26, 0.5, 0.03], mats.boards, { res: 0.06 });
    T.box([1.75, 0.2, -1.0], [0.22, 0.2, 0.14], mats.iron, { res: 0.06 });
    T.barrel(1.75, -2.5);
    T.box([3.1, 1.4, -0.7], [1.0, 0.03, 0.5], mats.warm, { res: 0.08 });
    for (const sx of [-1, 1]) T.lathe([3.1 + sx * 0.92, 0, -0.25], 1.4, 0.04, mats.wood, { res: 0.06 });
    // the well
    T.lathe([4.2, 0, 0.4], 0.5, [0.5, 0.46], mats.stone, { res: 0.09 });
    T.lathe([4.2, 0.42, 0.4], 0.06, 0.36, mats.teal, { res: 0.07 });
    for (const sx of [-1, 1]) T.lathe([4.2 + sx * 0.42, 0.5, 0.4], 0.9, 0.04, mats.wood, { res: 0.06 });
    T.box([4.2, 1.42, 0.4], [0.55, 0.04, 0.22], mats.boards, { res: 0.07 });
    // jars along the terrace wall, a low wall of the old stones
    T.box([-0.2, 0.35, -3.9], [2.2, 0.35, 0.28], mats.ochre);
    for (const dx of [-1.6, -0.9, 0.9]) T.lathe([dx, 0.7, -3.9], 0.42, t => 0.1 + 0.11 * Math.sin(Math.PI * t), mats.flame, { res: 0.055 });
    T.tree(-3.3, -2.7, 2.9, mats.gold, 4);
    T.fall(-3.3, -2.7, 2.7, 1.2, 30, [25, 15, 16]);
    T.lamp(-1.3, 0.9, 1.3);
    T.lamp(1.5, 0.6, 1.3);
    T.lamp(-4.3, 2.0, 1.3);
    T.rock(4.2, 2.6, [0.5, 0.4, 0.45], null, 5);
    T.crate(-4.2, -0.9);
    T.fireflies(25, [16, 14]);
  },

  // 上岸: sand, a lagoon, the lighthouse, a stilt hut and a pier
  'tide-echo'(T) {
    const { mats } = T;
    T.land(mats.sand, { r: [24, 25, 26, 27] }, { loose: 4 });
    T.lathe([2.3, 0.01, 1.7], 0.05, 2.1, mats.water, { res: 0.1 });
    T.lathe([-2.7, 0, -2.5], 3.4, [0.8, 0.52], mats.marble);
    T.lathe([-2.7, 1.3, -2.5], 0.6, [0.72, 0.66], mats.warm);
    T.lathe([-2.7, 3.4, -2.5], 0.12, 0.75, mats.iron, { res: 0.07 });
    T.lathe([-2.7, 3.52, -2.5], 0.55, 0.4, mats.glow, { res: 0.06 });
    T.lathe([-2.7, 4.07, -2.5], 0.6, [0.6, 0.04], mats.roof, { res: 0.07 });
    // the stilt hut
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) T.lathe([-3.6 + sx * 0.62, 0, 0.9 + sz * 0.55], 1.05, 0.06, mats.wood, { res: 0.06 });
    T.box([-3.6, 1.08, 0.9], [0.85, 0.06, 0.75], mats.boards);
    T.box([-3.6, 1.62, 0.9], [0.7, 0.5, 0.6], mats.deck);
    T.lathe([-3.6, 2.12, 0.9], 0.8, [1.25, 0.06], mats.thatch);
    // the pier, out over the lagoon, and a skiff tied to it
    T.box([1.0, 0.16, 3.0], [1.5, 0.05, 0.32], mats.boards);
    for (const dx of [-0.3, 1.0, 2.3]) for (const dz of [2.72, 3.28]) T.lathe([dx, 0, dz], 0.34, 0.05, mats.wood, { res: 0.06 });
    T.ball([2.9, 0.08, 1.9], [0.62, 0.16, 0.28], mats.wood, { res: 0.07 });
    T.lathe([2.9, 0.1, 1.9], 0.95, 0.025, mats.iron, { res: 0.05 });
    T.box([3.12, 0.72, 1.9], [0.2, 0.26, 0.015], mats.page, { res: 0.05 });
    T.ball([1.2, 0.1, 0.6], 0.12, mats.warm, { res: 0.05 });
    // a boat hauled out and turned over
    T.ball([3.3, 0.1, -2.6], [0.78, 0.36, 0.36], mats.wood);
    T.box([3.3, 0.44, -2.6], [0.72, 0.03, 0.03], mats.iron, { res: 0.05 });
    // palms: a trunk that leans, a crown of fronds
    for (const [dx, dz, lx, seed] of [[1.4, -3.9, 0.5, 7], [-0.9, -4.3, -0.4, 3], [4.6, -0.4, 0.3, 5]]) {
      T.tube([[dx, 0, dz], [dx + lx * 0.4, 1.1, dz], [dx + lx, 2.3, dz + 0.1]], 0.11, 0.07, mats.wood, { res: 0.07 });
      T.S.canopy({ at: T.at(dx + lx, 2.45, dz + 0.1), size: [0.95, 0.32, 0.9], lobes: 6, mat: mats.leaf, seed, res: 0.13 });
    }
    T.crate(-1.2, 2.2);
    T.barrel(-1.75, 2.0);
    T.rock(4.5, 3.1, [0.42, 0.3, 0.36], null, 3);
    T.rock(-0.9, 1.2, [0.34, 0.24, 0.3], null, 8);
    T.rock(0.5, -0.2, [0.26, 0.2, 0.24], null, 12);
    T.falls(0.66, 0.12);
    T.fireflies(20, [22, 17]);
  },

  // 智械驯服专家: a plated stage, a machine, speaker stacks, a beat in neon
  rhythm(T) {
    const { mats } = T;
    T.land(mats.plate, null, { loose: 4 });
    T.box([0, 0.15, -2.0], [2.0, 0.15, 1.1], mats.iron, { rd: 0.03 });
    // the machine
    for (const sx of [-1, 1]) {
      T.box([sx * 0.28, 0.55, -2.3], [0.17, 0.25, 0.2], mats.iron);
      T.box([sx * 0.82, 1.35, -2.3], [0.14, 0.5, 0.16], mats.metal, { rd: 0.05 });
      T.ball([sx * 0.17, 2.36, -1.93], 0.085, mats.magenta, { res: 0.04 });
    }
    T.box([0, 1.35, -2.3], [0.6, 0.6, 0.42], mats.metal, { rd: 0.08 });
    T.ball([0, 1.4, -1.87], [0.2, 0.2, 0.05], mats.cyan, { res: 0.045 });
    T.box([0, 2.3, -2.3], [0.42, 0.34, 0.36], mats.metal, { rd: 0.08 });
    T.lathe([0, 2.64, -2.3], 0.4, 0.03, mats.iron, { res: 0.05 });
    T.ball([0, 3.1, -2.3], 0.08, mats.cyan, { res: 0.04 });
    // speaker stacks
    for (const sx of [-1, 1]) {
      T.box([sx * 2.9, 1.2, -1.9], [0.5, 1.2, 0.45], mats.iron, { rd: 0.04 });
      T.ball([sx * 2.9, 1.75, -1.44], [0.3, 0.3, 0.06], mats.violet, { res: 0.06 });
      T.ball([sx * 2.9, 0.8, -1.44], [0.36, 0.36, 0.06], mats.violet, { res: 0.06 });
      T.box([sx * 2.9, 2.45, -1.9], [0.5, 0.04, 0.45], sx > 0 ? mats.magenta : mats.cyan, { res: 0.06 });
    }
    // a neon arch over the stage, cables, floor monitors
    T.tube(arch([-2.2, 0.3, -3.2], [2.2, 0.3, -3.2], 3.3, 13), 0.06, 0.06, mats.magenta, { res: 0.05 });
    T.tube(arch([-1.8, 0.3, -3.2], [1.8, 0.3, -3.2], 2.8, 13), 0.045, 0.045, mats.cyan, { res: 0.05 });
    T.tube([[-2.9, 0.05, -1.3], [-3.6, 0.05, 0.2], [-2.9, 0.05, 1.2], [-3.5, 0.05, 2.3]], 0.035, 0.035, { r: [1, 2] }, { res: 0.05 });
    T.tube([[2.9, 0.05, -1.3], [3.8, 0.05, -0.2], [3.3, 0.05, 0.9]], 0.035, 0.035, { r: [1, 2] }, { res: 0.05 });
    for (const sx of [-1, 1]) T.box([sx * 1.5, 0.16, 0.2], [0.34, 0.16, 0.24], mats.iron, { rd: 0.04, res: 0.07 });
    // the plinth the beat bars stand on (the bars themselves are rig parts, see islands.mjs)
    T.box([0, 0.15, -0.75], [1.55, 0.15, 0.2], mats.iron);
    T.box([0, 0.02, 1.0], [2.6, 0.02, 0.05], mats.cyan, { res: 0.06 });
    T.box([0, 0.02, 2.9], [1.8, 0.02, 0.05], mats.magenta, { res: 0.06 });
    T.crate(-4.0, -0.4);
    T.crate(4.1, 0.5, 0.22);
    T.rise(0, -2.0, 2.7, 50, [46, 47, 34], 1.6);
    T.fireflies(20, [46, 34, 47]);
  },

  // AI 叙事玩法研究: a study on a lawn — a stack of great books, a desk, a shelf, four specimens
  research(T) {
    const { mats } = T;
    T.land(mats.turf, mats.grass, { loose: 4 });
    book(T, -0.4, 0, -1.9, 1.45, 0.26, 1.05, mats.violet);
    book(T, -0.25, 0.52, -1.95, 1.25, 0.22, 0.92, mats.warm);
    book(T, -0.5, 0.96, -1.85, 1.05, 0.2, 0.8, mats.teal);
    for (const dx of [-0.95, -0.05]) T.box([dx, 1.4, -1.85], [0.45, 0.04, 0.6], mats.page, { res: 0.06 });
    T.lathe([0.3, 1.44, -1.6], 0.7, [0.02, 0.05], mats.pale, { res: 0.05 });
    // the desk
    T.box([3, 0.7, -0.7], [0.75, 0.05, 0.5], mats.boards);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) T.lathe([3 + sx * 0.65, 0, -0.7 + sz * 0.4], 0.66, 0.05, mats.wood, { res: 0.06 });
    T.lathe([3.4, 0.75, -0.9], 0.4, 0.03, mats.iron, { res: 0.05 });
    T.ball([3.4, 1.22, -0.9], 0.13, mats.glow, { res: 0.05 });
    T.box([2.8, 0.77, -0.6], [0.25, 0.015, 0.18], mats.page, { res: 0.05 });
    T.lathe([3.0, 0, 0.25], 0.4, 0.2, mats.wood, { res: 0.07 });
    // the shelf, its spines toward the middle of the island
    T.box([-3.7, 1.0, 0.2], [0.3, 1.0, 0.9], mats.boards);
    const spines = [mats.violet, mats.warm, mats.teal, mats.pale, mats.grass];
    for (let row = 0; row < 3; row++) for (let k = 0; k < 5; k++) T.box([-3.37, 0.38 + row * 0.62, -0.5 + k * 0.35], [0.05, 0.2, 0.13], spines[(k + row) % 5], { res: 0.055 });
    // a globe, a board of notes, books left in the grass
    T.lathe([-2.4, 0, -3.6], 0.6, [0.2, 0.06], mats.wood, { res: 0.06 });
    T.ball([-2.4, 0.95, -3.6], 0.38, mats.teal, { res: 0.06 });
    T.lathe([-2.4, 0.93, -3.6], 0.04, 0.42, mats.iron, { res: 0.05 });
    for (const sx of [-1, 1]) T.lathe([1.2 + sx * 0.6, 0, -3.7], 1.5, 0.045, mats.wood, { res: 0.06 });
    T.box([1.2, 1.05, -3.7], [0.7, 0.42, 0.04], { r: [6, 6, 7] }, { res: 0.07 });
    T.box([1.2, 1.12, -3.65], [0.4, 0.02, 0.01], mats.page, { res: 0.045 });
    T.box([0.95, 0.92, -3.65], [0.2, 0.02, 0.01], mats.page, { res: 0.045 });
    book(T, -1.9, 0, 1.2, 0.36, 0.07, 0.26, mats.warm);
    book(T, 1.9, 0, 3.4, 0.3, 0.06, 0.22, mats.teal);
    T.tree(3, -3, 3.3, mats.gold, 6);
    T.fall(3, -3, 3.1, 1.5, 50, [25, 15, 16]);
    T.bush(-4.2, -1.8, 0.55, mats.leaf, 3);
    // four case studies, four specimens on plinths
    [[2.4, 2.9, mats.glow], [3.3, 2.2, mats.cyan], [3.9, 1.3, mats.magenta], [4.3, 0.3, mats.coal]].forEach(([dx, dz, gem]) => {
      T.lathe([dx, 0, dz], 0.5, [0.2, 0.16], mats.stone, { res: 0.07 });
      T.ball([dx, 0.7, dz], 0.13, gem, { res: 0.045 });
    });
    T.lamp(-0.9, 3.9, 1.3);
    T.fireflies(35);
  },

  // 鸿山博物馆: a colonnade on a lawn, two exhibits, a fountain, and the guide waiting outside
  museum(T) {
    const { mats, S } = T;
    T.land(mats.turf, mats.grass, { loose: 4 });
    T.box([0, 0.15, -2.5], [3.0, 0.15, 1.5], mats.marble);
    T.box([0, 0.38, -2.6], [2.7, 0.09, 1.3], mats.marble);
    T.box([0, 1.45, -3.0], [2.3, 1.0, 0.75], mats.marble);
    for (let i = 0; i < 6; i++) T.lathe([-2.25 + i * 0.9, 0.47, -1.65], 1.9, [0.15, 0.13], mats.pale, { res: 0.07 });
    T.box([0, 2.5, -2.5], [2.75, 0.14, 1.35], mats.marble);
    T.lathe([0, 2.64, -2.5], 0.75, [2.3, 0.1], mats.slate);
    T.box([0, 0.08, -0.85], [1.3, 0.08, 0.3], mats.marble);
    T.box([0, 1.1, -2.23], [0.4, 0.62, 0.03], mats.glow, { res: 0.06 });
    // the exhibits: a bronze vessel and a jade disc
    for (const sx of [-1, 1]) T.lathe([sx * 3.6, 0, -0.2], 0.7, 0.28, mats.marble, { res: 0.07 });
    T.lathe([-3.6, 0.7, -0.2], 0.42, t => 0.11 + 0.11 * Math.sin(Math.PI * t), { r: [24, 25, 15] }, { res: 0.045 });
    T.ball([3.6, 0.95, -0.2], [0.2, 0.2, 0.05], mats.teal, { res: 0.045 });
    // the fountain in the forecourt
    T.lathe([0, 0, 1.9], 0.3, [0.72, 0.66], mats.marble, { res: 0.09 });
    T.lathe([0, 0.24, 1.9], 0.05, 0.58, mats.water, { res: 0.08 });
    T.lathe([0, 0.25, 1.9], 0.55, [0.12, 0.07], mats.pale, { res: 0.06 });
    T.ball([0, 0.9, 1.9], 0.11, mats.cyan, { res: 0.04 });
    T.rise(0, 1.9, 0.95, 16, [21, 22, 47], 0.12);
    // banners, hedges, a bench
    for (const sx of [-1, 1]) {
      T.lathe([sx * 4.3, 0, 1.5], 2.5, 0.04, mats.iron, { res: 0.06 });
      T.box([sx * 4.3, 1.8, 1.72], [0.02, 0.6, 0.2], mats.warm, { res: 0.05 });
      T.bush(sx * 2.3, 0.4, 0.5, mats.leaf, 3 + sx);
    }
    T.box([-2.0, 0.3, 3.6], [0.6, 0.04, 0.2], mats.boards, { res: 0.07 });
    for (const sx of [-1, 1]) T.box([-2.0 + sx * 0.5, 0.14, 3.6], [0.05, 0.14, 0.18], mats.stone, { res: 0.07 });
    // the guide
    S.fig(...T.at(1.7, 0, 0.5), 1.25, mats.teal, { head: mats.pale, face: 0.5 });
    T.ball([2.2, 1.35, 0.75], 0.09, mats.cyan, { res: 0.04 });
    T.pine(-4.3, -2.7, 3.0, 2);
    T.pine(4.3, -2.5, 2.6, 3);
    T.fireflies(30);
  },

  // 龙骨屿: the bones of a dragon, asleep over a dark pool. Its eye is still lit.
  dragon(T) {
    const { mats, B, P } = T;
    T.land(mats.cobble, null, { hang: 6, loose: 6 });
    // the pool it lies over
    T.lathe([0, 0.01, 0.6], 0.05, 2.0, mats.water, { res: 0.1 });
    // spikes of bone round the rim
    for (let i = 0; i < 11; i++) {
      const a = i * (TAU / 11) + 0.3, d = 4.4, h = 1.0 + 0.5 * (i % 3);
      T.tube([[Math.cos(a) * d, 0, Math.sin(a) * d], [Math.cos(a) * (d + 0.25), h * 0.6, Math.sin(a) * (d + 0.25)], [Math.cos(a) * (d - 0.1), h, Math.sin(a) * (d - 0.1)]], 0.2, 0.03, mats.bone, { res: 0.08 });
    }
    // the spine: up from the tail behind, over the pool, to the neck
    const spine = [[-3.6, 0.2, -2.6], [-2.6, 1.6, -3.0], [-1.0, 2.9, -2.6], [0.4, 3.5, -1.6], [1.2, 3.9, -0.3], [1.5, 4.1, 0.9]];
    T.tube(spine, 0.2, 0.26, mats.bone, { res: 0.08 });
    spine.slice(1).forEach(([x, y, z], i) => {
      T.ball([x, y + 0.05, z], 0.3, mats.bone, { res: 0.08 });
      T.tube([[x, y + 0.2, z], [x - 0.15, y + 0.95 - i * 0.08, z - 0.3]], 0.09, 0.02, mats.bone, { res: 0.06 });
    });
    // the ribs, arching down on both sides to the ground
    [[-2.2, 2.0, -2.9, 2.6], [-1.2, 2.8, -2.6, 3.1], [-0.1, 3.3, -1.9, 3.4], [0.8, 3.7, -0.9, 3.3]].forEach(([x, y, z, reach]) => {
      for (const side of [-1, 1]) {
        // each rib leaves the spine sideways and curls down and in
        const out = [side * 0.55, 0, side * -0.25 + 0.45], len = Math.hypot(out[0], out[2]);
        const dx = out[0] / len, dz = out[2] / len;
        T.tube([[x, y, z], [x + dx * reach * 0.75, y - 0.1, z + dz * reach * 0.75], [x + dx * reach, y * 0.5, z + dz * reach], [x + dx * reach * 0.8, 0, z + dz * reach * 0.8]], 0.13, 0.05, mats.bone, { res: 0.07 });
      }
    });
    // the tail, tapering away
    T.tube([[-3.6, 0.2, -2.6], [-4.4, 0.25, -1.4], [-4.5, 0.5, 0.1], [-4.0, 0.9, 1.2]], 0.2, 0.03, mats.bone, { res: 0.07 });
    // the skull, hung out over the front of the island, jaws open
    const head = [2.2, 3.5, 2.5];
    T.tube([[1.5, 4.1, 0.9], [1.9, 3.9, 1.7], head], 0.26, 0.3, mats.bone, { res: 0.08 });
    T.ball([head[0], head[1] + 0.1, head[2] + 0.2], [0.62, 0.52, 0.7], mats.bone, { res: 0.07 });
    T.tube([[head[0], head[1] + 0.05, head[2] + 0.5], [head[0] + 0.25, head[1] - 0.35, head[2] + 1.9]], 0.46, 0.2, mats.bone, { res: 0.07 });
    T.tube([[head[0] - 0.05, head[1] - 0.55, head[2] + 0.2], [head[0] + 0.3, head[1] - 1.25, head[2] + 1.6]], 0.26, 0.12, mats.bone, { res: 0.07 });
    for (let k = 0; k < 6; k++) {
      const u = 0.25 + k * 0.13;
      for (const side of [-1, 1]) {
        T.tube([[head[0] + 0.25 * u + side * 0.24, head[1] - 0.2 - 0.3 * u, head[2] + 0.5 + 1.4 * u], [head[0] + 0.25 * u + side * 0.22, head[1] - 0.52 - 0.3 * u, head[2] + 0.55 + 1.4 * u]], 0.05, 0.012, mats.pale, { res: 0.045 });
        if (k < 5) T.tube([[head[0] + 0.3 * u + side * 0.16, head[1] - 0.6 - 0.62 * u, head[2] + 0.4 + 1.3 * u], [head[0] + 0.3 * u + side * 0.16, head[1] - 0.36 - 0.62 * u, head[2] + 0.45 + 1.3 * u]], 0.04, 0.012, mats.pale, { res: 0.045 });
      }
    }
    for (const side of [-1, 1]) {
      // horns sweeping back, a brow spike, an eye socket with the light still in it
      T.tube([[head[0] + side * 0.35, head[1] + 0.45, head[2]], [head[0] + side * 0.75, head[1] + 1.2, head[2] - 0.9], [head[0] + side * 0.55, head[1] + 1.9, head[2] - 1.9]], 0.16, 0.02, mats.bone, { res: 0.06 });
      T.tube([[head[0] + side * 0.5, head[1] + 0.2, head[2] - 0.1], [head[0] + side * 1.2, head[1] + 0.45, head[2] - 0.9]], 0.1, 0.02, mats.bone, { res: 0.055 });
      T.ball([head[0] + side * 0.42, head[1] + 0.22, head[2] + 0.62], [0.16, 0.17, 0.16], { r: [0, 1, 1] }, { res: 0.05 });
      T.ball([head[0] + side * 0.47, head[1] + 0.22, head[2] + 0.68], 0.085, mats.coal, { res: 0.035 });
    }
    // an arm reaching down to the ground, three claws
    for (const side of [-1, 1]) {
      const hand = [side * 2.7, 0.15, 1.3];
      T.tube([[0.9, 3.6, -0.6], [side * 2.3, 2.6, 0.2], hand], 0.15, 0.1, mats.bone, { res: 0.07 });
      for (let k = -1; k <= 1; k++) T.tube([hand, [hand[0] + side * 0.25 + k * 0.28, 0.06, hand[2] + 0.75]], 0.07, 0.015, mats.pale, { res: 0.05 });
    }
    // candles someone left, and the cold lights that gather here
    for (const [dx, dz] of [[3.4, 2.6], [-3.2, 2.4], [-0.6, 3.9]]) {
      T.lathe([dx, 0, dz], 0.34, 0.07, mats.page, { res: 0.05 });
      T.ball([dx, 0.42, dz], 0.07, mats.glow, { res: 0.035 });
    }
    T.rise(0, 0.6, 0.3, 40, [21, 22, 47, 45], 1.6);
    T.fireflies(45, [22, 21, 45, 47]);
    T.after(({ at }) => {
      for (let i = 0; i < 26; i++) B.iso(...at(B.rr(-2, 2.6), B.rr(4.6, 6.4), B.rr(-2.6, 3)), 0.035, P[B.pick([45, 22, 44])], 2, { k: 15, nd: true, ph: B.R(), sp: B.rr(0.25, 0.5), rg: 4.5, ex: 0.3 });
    });
  },

  // a rock adrift, and the alien who sits on it fishing for stars
  alien(T) {
    const { mats, B, P } = T;
    T.land(mats.cobble, null, { hang: 3, loose: 3 });
    // the alien: a round body, a big head, two dark eyes, feelers
    T.ball([-0.5, 0.28, -0.4], [0.24, 0.28, 0.22], { r: [6, 7, 8, 9] }, { res: 0.045 });
    T.ball([-0.5, 0.72, -0.38], [0.3, 0.27, 0.27], { r: [7, 8, 9, 10] }, { res: 0.045 });
    for (const side of [-1, 1]) {
      T.ball([-0.5 + side * 0.12, 0.74, -0.14], [0.07, 0.1, 0.04], { r: [0, 1] }, { res: 0.035 });
      T.tube([[-0.5 + side * 0.12, 0.95, -0.4], [-0.5 + side * 0.24, 1.2, -0.4]], 0.02, 0.015, { r: [7, 8, 9] }, { res: 0.035 });
      T.ball([-0.5 + side * 0.24, 1.24, -0.4], 0.05, mats.glow, { res: 0.035 });
    }
    // its rod, out over the edge, and the star on the end of the line
    T.tube([[-0.3, 0.4, -0.3], [0.5, 1.2, 0.5], [1.5, 1.6, 1.4]], 0.025, 0.012, mats.wood, { res: 0.04 });
    T.after(({ at }) => {
      for (let k = 0; k < 9; k++) B.iso(...at(1.5, 1.55 - k * 0.2, 1.4), 0.014, P[44], 2, { nd: true });
      B.iso(...at(1.5, -0.35, 1.4), 0.1, P[16], 2, { k: 6, em: true, nd: true, ph: 0, sp: 1.8, rg: 0.12 });
    });
    // a little flag and a bucket of stars already caught
    T.lathe([0.9, 0, -0.7], 0.9, 0.025, mats.iron, { res: 0.045 });
    T.box([1.08, 0.78, -0.7], [0.18, 0.11, 0.015], { r: [7, 8, 9] }, { res: 0.04 });
    T.lathe([0.2, 0, -1.0], 0.26, [0.13, 0.17], mats.metal, { res: 0.05 });
    T.ball([0.2, 0.3, -1.0], 0.1, mats.glow, { res: 0.04 });
    T.fireflies(8, [16, 17, 9], 1.4);
  }
};
