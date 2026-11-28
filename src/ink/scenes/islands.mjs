// The homepage world: floating islands in open space, one per project plus a home island. Each
// island is a small scene to walk around in; on it stand the props that hold the project's content
// — a design write-up (`doc`) and a demo (`demo`). An astronaut (the `avatar` rig part) travels
// between them, and the space around them keeps a few secrets: a dragon's bones, an alien on a
// rock, a saucer, drifting jellyfish and meteors.
//
// This file lays the world out and makes what moves. What stands on each island is in
// island-art.mjs. Where the astronaut is comes from `world.actor`, which the page's player
// controller (src/ink/world/player.mjs) writes every frame; rendered from the CLI it simply stands
// at the spawn point. Uses only what the `bake` build profile ships.
import { dress } from './island-art.mjs';
import { fieldOf, sampleSolid } from '../world/solid.mjs';

// The renderer treats anything below y = -30 as put away and does not draw it, so the whole world
// (stars included) is lifted well clear of that.
const LIFT = 220;
const TOP = 0.25; // the walkable surface sits this far above an island's `at`
// a scripted flight between islands rises by lift + bow x its length at the middle
const FLIGHT = { lift: 1.6, bow: 0.12 };

// Everything that can be stood on. `r` is the radius; `spawn` is where the astronaut lands by
// default; `props` are the things to find, each { kind: 'doc' | 'demo' | 'about', at: [x, z] }.
// All relative to the centre. What can be stood on and what is in the way is not listed here: it
// is read off the sculpture as it is made (`solid` in `assemble`, and src/ink/world/solid.mjs).
// An islet with `parent` belongs to that island's scene (same project, no entry of its own in the
// island list). One with `secret` is an easter egg: { egg, kicker, title, line }.
const ECHO = [17, 3, -13];
export const isles = [
  { id: 'home', title: 'Leido', at: [0, 0, 0], r: 5.2, spawn: [1.3, 2.4],
    props: [{ kind: 'about', at: [-0.9, 1.9] }] },
  { id: 'sky-studio', title: '记忆的回声', at: ECHO, r: 5.6, spawn: [-0.4, 3.6],
    props: [{ kind: 'demo', at: [-2.9, 1.6] }] },
  { id: 'echo-tower', parent: 'sky-studio', at: [ECHO[0] + 6.1, ECHO[1] + 2.7, ECHO[2] - 4.4], r: 2.9, spawn: [-0.9, 1.5],
    props: [{ kind: 'doc', at: [0.9, 1.2] }] },
  { id: 'echo-grove', parent: 'sky-studio', at: [ECHO[0] - 6.9, ECHO[1] - 2.4, ECHO[2] + 2.9], r: 2.6, spawn: [0.6, 1.2],
    props: [] },
  { id: 'echo-drop', parent: 'sky-studio', at: [ECHO[0] + 4.9, ECHO[1] - 3.6, ECHO[2] + 5.6], r: 1.9, spawn: [0, 0.6],
    props: [] },
  { id: 'lost-light', title: '丢失的光明', at: [23, -2, 7], r: 5.6, spawn: [0.2, 3.7],
    props: [{ kind: 'doc', at: [-2.4, 2.3] }, { kind: 'demo', at: [2.5, 2.2] }] },
  { id: 'tide-echo', title: '上岸', at: [7, -3.5, 21], r: 6, spawn: [-0.4, 4.3],
    props: [{ kind: 'doc', at: [0.1, -1.3] }, { kind: 'demo', at: [-2.5, 3.5] }] },
  { id: 'rhythm', title: '智械驯服专家', at: [-15, -1.5, 17], r: 5.4, spawn: [0, 3.7],
    props: [{ kind: 'doc', at: [-2.7, 1.7] }, { kind: 'demo', at: [2.7, 1.7] }] },
  { id: 'research', title: 'AI 叙事玩法研究', at: [-23, 2, -2], r: 5.4, spawn: [0.9, 3.7],
    props: [{ kind: 'doc', at: [0.9, 1.4] }, { kind: 'demo', at: [-2.2, 2.7] }] },
  { id: 'museum', title: '鸿山博物馆 · 虚拟讲解员', at: [-7, 4.5, -20], r: 5.8, spawn: [0, 4],
    props: [{ kind: 'doc', at: [-2.7, 2.3] }, { kind: 'demo', at: [2.7, 2.3] }] },
  { id: 'dragon', at: [-33, -5, 14], r: 5.4, spawn: [0, 3.4], props: [],
    secret: { egg: 'dragon', kicker: '彩蛋', title: '龙骨屿', line: '它睡了很久很久，眼睛却还亮着' } },
  { id: 'alien', at: [35, 5, -4], r: 1.9, spawn: [0.2, 0.7], props: [],
    secret: { egg: 'alien', kicker: '彩蛋', title: '钓星星的外星人', line: '嘘 —— 它也在收集星星' } }
].map(isle => ({ ...isle, at: [isle.at[0], isle.at[1] + LIFT, isle.at[2]] }));

// the islands a visitor is told about: one per project, plus home
export const majors = isles.filter(isle => !isle.parent && !isle.secret);
// which island's scene a piece of ground belongs to
export const groupOf = isle => isle.parent ?? isle.id;

// the middle of the island group, for an overview camera
export const centre = [0, LIFT + 0.5, 0];

// Stars to collect. One hangs on the route from home to each island — where a scripted flight
// passes, so tapping an island picks it up on the way — one high above each island, and three
// that take a detour. Each is { id, at }.
export const pickups = (() => {
  const [home, ...rest] = majors;
  const mid = (a, b, lift) => [(a.at[0] + b.at[0]) / 2, Math.max(a.at[1], b.at[1]) + lift, (a.at[2] + b.at[2]) / 2];
  // the top of a scripted flight between two islands' landing spots, at chest height
  const stand = isle => [isle.at[0] + isle.spawn[0], isle.at[1] + TOP, isle.at[2] + isle.spawn[1]];
  const route = (a, b) => {
    const p = stand(a), q = stand(b), span = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + FLIGHT.lift + span * FLIGHT.bow + 0.45, (p[2] + q[2]) / 2];
  };
  return [
    ...rest.map(isle => route(home, isle)),
    ...rest.map(isle => [isle.at[0] + isle.spawn[0], isle.at[1] + 6.5, isle.at[2] + isle.spawn[1] - 1.5]),
    mid(rest[0], rest[1], 4), mid(rest[3], rest[4], 4), [home.at[0], home.at[1] + 9, home.at[2]]
  ].map((at, index) => ({ id: `star-${index}`, at }));
})();

// Things adrift in the space between the islands. The scene moves them and writes where each is
// into `world.adrift` every frame, for the page to notice the astronaut brushing past.
const JELLIES = [[11, 6.5, -5], [-11, 5.5, 7], [28, 5, 1], [-26, 1, 22]]
  .map(([x, y, z]) => [x, y + LIFT, z]);
const ROCKS = 3;
const COMETS = 2;
const BARS = 7; // the beat bars on the rhythm island

// Everything that moves is made at rest in a row high above the islands and carried into place by
// the rig. Where each rests is fixed here, so a world brought back from a saved copy agrees with
// the one that was built.
const REST = [0, LIFT + 70, 0]; // the astronaut
const NOZZLE = [0, 0.3, -0.27]; // its jet, from its feet
const STAR = i => [REST[0] + 3 + i * 1.5, REST[1] + 4, REST[2]];
const SLOT = Object.fromEntries([...JELLIES.map((_, i) => `jelly-${i}`), 'ufo', ...Array.from({ length: ROCKS }, (_, i) => `rock-${i}`), ...Array.from({ length: COMETS }, (_, i) => `comet-${i}`)]
  .map((name, k) => [name, [REST[0] + 6 + (k % 12) * 5, REST[1] + 12 + Math.floor(k / 12) * 6, REST[2]]]));
const barAt = i => { const at = isles.find(isle => isle.id === 'rhythm').at; return [at[0] - 1.2 + i * 0.4, at[1] + TOP + 0.3, at[2] - 0.75]; };
// the paths shooting stars take, far out and high: [start, direction, seconds between, phase]
const unit = v => { const length = Math.hypot(...v) || 1; return v.map(n => n / length); };
const TRAILS = [
  [[-150, LIFT + 95, -120], unit([0.86, -0.22, 0.45]), 11, 0],
  [[130, LIFT + 120, -140], unit([-0.72, -0.3, 0.62]), 17, 6]
];

// The shape every island is sculpted from, for whoever needs it without the art.
export const terrain = {
  top: TOP,
  flight: FLIGHT,
  // how far below its top an island's rock reaches
  depth: isle => isle.r * 1.1
};

// 0 space · 1-5 rock · 6-10 grass · 11-15 warm · 16-17 glow · 18-22 water · 23-27 sand · 28-32 violet
// 33-36 pink · 37-40 wood · 41-45 pale stone · 46-47 neon.  The renderer resolves at most 48 swatches.
const PALETTE = [
  0x070914, 0x1e1a2e, 0x322a45, 0x4a3d5e, 0x6b5a7a, 0x9484a0, 0x1e3d33, 0x2f6040, 0x4f8f4a, 0x8cc35a, 0xc9e37a,
  0x4a1f2a, 0x8c2f36, 0xc9523a, 0xee8a4a, 0xf8c06a, 0xffe08a, 0xfff6d6, 0x143a52, 0x1f5f7a, 0x3a94a6, 0x7fd0cc,
  0xd6f5e6, 0x5c4a3a, 0x8f7350, 0xc2a26a, 0xe6cf94, 0xf7ecc4, 0x221f4a, 0x3b3780, 0x6460c0, 0x9a98ec, 0xd0cffa,
  0x9c3a6a, 0xe2588f, 0xf59ab4, 0xfdd3dc, 0x2e1f1c, 0x55362a, 0x85573a, 0xb98552, 0x4e5566, 0x7d8796, 0xb0b8bf,
  0xdde2de, 0xffffff, 0x2ee6d6, 0xa8fff2
];

export default ({ makeBuilder, makeSculpt, KIT: K }) => {
  // Builds the world a piece at a time, yielding the name of what comes next, so a page can show
  // progress between pieces. The finished world is the generator's return value.
  // `coarse` above 1 spaces the dabs that much further apart on every surface: 1.3 builds the same
  // world from about six tenths of the splats, for phones. The patterns are drawn per pixel, so
  // at a phone's picture size the difference does not show.
  // `solid` also works out what in the world is solid, for the astronaut's rules (`world.solid`):
  // only whoever is going to walk about in it needs that, and it takes a second or two.
  function* assemble(seed, { coarse = 1, solid = false } = {}) {
    const M = K.M;
    const B = makeBuilder(seed, PALETTE);
    const S = K.sculpt(makeSculpt(B));
    if (coarse !== 1)
      for (const shape of ['box', 'ball', 'lathe', 'tube', 'facet', 'canopy', 'pine', 'lip']) {
        const make = S[shape];
        S[shape] = (...args) => {
          const o = args[args.length - 1];
          if (o && typeof o === 'object' && !Array.isArray(o) && o.res) args[args.length - 1] = { ...o, res: o.res * coarse };
          return make(...args);
        };
      }
    const rig = K.rig(B, S);
    const P = B.P;
    const TAU = Math.PI * 2;
    const SUN = B.norm([-0.55, 0.8, 0.35]);
    S.pixel = true;
    S.pixelSize(14);
    S.sun = SUN;
    S.amb = 0.3;
    S.sky = 0.22;
    S.sunK = 0.8;
    S.aoK = 0.3;

    yield '星空';
    // ---- the sky: stars on a far shell, a band of them thick as a river, one small ringed planet
    const star = (d, radius, size, color) => B.iso(d[0] * radius, LIFT + d[1] * radius, d[2] * radius, size, P[color], 2, { em: true, nd: true });
    for (let i = 0; i < 620; i++) star(B.randDir(), B.rr(175, 205), B.rr(0.35, 0.8), B.pick([45, 45, 44, 44, 22, 32, 16]));
    {
      // the river runs round a great circle tipped off the horizon
      const tip = M.mul(M.rot([1, 0, 0], 0.55), M.rot([0, 0, 1], 0.35));
      for (let i = 0; i < 1800 / coarse; i++) {
        const a = B.R() * TAU, spread = B.gauss() * 0.085;
        star(B.norm(M.app(tip, [Math.cos(a), spread, Math.sin(a)])), B.rr(180, 200), B.rr(0.22, 0.5) * (1.3 - Math.min(1, Math.abs(spread) * 8)),
          B.pick([31, 31, 30, 30, 29, 32, 22, 35, 20]));
      }
      // the planet, low on one side, with its ring
      const at = [-118, LIFT - 50, -108], R = 8;
      for (let i = 0; i < 520; i++) {
        const d = B.fib(i, 520), band = Math.floor((d[1] * 0.5 + 0.5) * 7 + 0.6 * Math.sin(d[0] * 5));
        B.iso(at[0] + d[0] * R, at[1] + d[1] * R, at[2] + d[2] * R, 1.05, P[[29, 30, 34, 31, 30, 35, 31, 29][Math.max(0, Math.min(7, band))]], 2, { em: true, nd: true });
      }
      const lean = M.mul(M.rot([1, 0, 0], 0.42), M.rot([0, 0, 1], -0.3));
      for (let i = 0; i < 420; i++) {
        const a = B.R() * TAU, d = B.rr(11.5, 16.5), p = M.app(lean, [Math.cos(a) * d, 0, Math.sin(a) * d]);
        B.iso(at[0] + p[0], at[1] + p[1], at[2] + p[2], B.rr(0.35, 0.6), P[B.pick([32, 32, 36, 45, 31])], 2, { em: true, nd: true });
      }
    }

    // ---- materials
    const mats = {
      rock: K.pixel.rock({ r: [1, 2, 3, 4, 5], seed: 3 }),
      turf: K.pixel.turf({ r: [6, 7, 8, 8, 9], tufts: 0.65, patch: 2.2, flowers: [[35, 0.03], [17, 0.025]], seed: 9 }),
      ember: K.pixel.turf({ r: [11, 12, 13, 13, 14], tufts: 0.85, patch: 2.6, flowers: [[36, 0.03], [17, 0.02]], seed: 12 }),
      sand: { r: [24, 25, 26, 26, 27], mod: (x, y, z) => 0.3 * (B.n3(x * 0.9, y, z * 0.9) - 0.5) },
      paving: K.pixel.masonry({ r: [24, 25, 26], stone: [10, 7], joint: 1, vary: 0.4, seed: 6 }),
      plate: K.pixel.masonry({ r: [28, 29, 30], stone: [11, 11], joint: 1, vary: 0.15, seed: 8 }),
      cobble: K.pixel.masonry({ r: [1, 2, 3, 4], stone: [9, 7], joint: 1, vary: 0.45, seed: 14 }),
      stone: K.pixel.masonry({ r: [2, 3, 4, 5], stone: [8, 5], joint: 1, seed: 4 }),
      ochre: K.pixel.masonry({ r: [23, 24, 25, 26], stone: [8, 5], joint: 1, seed: 5 }),
      marble: K.pixel.masonry({ r: [42, 43, 44, 45], stone: [10, 6], joint: 1, vary: 0.15, seed: 7 }),
      roof: K.pixel.tiles({ r: [11, 12, 13, 14], tile: [5, 4] }),
      slate: K.pixel.tiles({ r: [28, 29, 30, 31], tile: [5, 4] }),
      thatch: K.pixel.thatch({ r: [23, 24, 25, 26] }),
      boards: K.pixel.planks({ r: [37, 38, 39, 40], width: 4, along: 'x' }),
      deck: K.pixel.planks({ r: [37, 38, 39, 40], width: 4, along: 'z' }),
      water: K.pixel.water({ r: [18, 19, 20, 21], yaw: 0.5, glint: 0.07 }),
      leaf: K.pixel.leaves({ r: [6, 7, 8, 9, 10] }),
      blossom: K.pixel.leaves({ r: [33, 34, 35, 36] }),
      gold: K.pixel.leaves({ r: [24, 25, 15, 16] }),
      wood: { r: [37, 38, 39, 40] },
      bark: { r: [1, 2, 3, 28] },
      pale: { r: [42, 43, 44, 45] },
      bone: { r: [41, 42, 43, 44, 45], mod: (x, y, z) => 0.2 * (B.n3(x * 2, y * 2, z * 2) - 0.5) },
      iron: { r: [1, 2, 41, 42] },
      metal: { r: [41, 42, 43, 44] },
      violet: { r: [28, 29, 30, 31, 32] },
      warm: { r: [11, 12, 13, 14, 15] },
      teal: { r: [18, 19, 20, 21] },
      grass: { r: [6, 7, 8, 9] },
      flame: { r: [12, 13, 14, 15] },
      step: { r: [25, 26, 27, 17] },
      page: { r: [26, 27, 27, 45] },
      glow: { r: [15, 16, 17], em: true },
      coal: { r: [13, 14, 16], em: true },
      cyan: { r: [20, 46, 47], em: true },
      magenta: { r: [33, 34, 35], em: true }
    };
    const later = [];
    const grids = []; // what is solid, island by island
    const tops = Object.fromEntries(isles.map(isle => [isle.id, isle.at[1] + TOP]));
    const byId = Object.fromEntries(isles.map(isle => [isle.id, isle]));

    // sculpting in an island's own space: the origin is the middle of its top
    const on = isle => {
      const [x, y, z] = isle.at, top = y + TOP;
      const at = (dx, h, dz) => [x + dx, top + h, z + dz];
      const T = {
        isle, S, B, K, P, M, mats, at,
        // the tool kit of an islet that belongs to this island's scene
        sub: id => on(byId[id]),
        // the island itself: ragged rock under a cap, a lip of growth round the rim, rocks hanging beneath.
        // `o.hang` is how many rocks hang, `o.drop` how far the lip falls (px), `o.loose` how many float free below.
        land(cap, lip, o = {}) {
          const r = isle.r, hang = o.hang ?? 5;
          S.lathe([x, y - r * 1.1, z], r * 1.1, t => r * (0.1 + 0.88 * Math.pow(t, 0.5)), mats.rock, { res: 0.36, bump: [r * 0.1, 1.4 / r] });
          S.lathe([x, y - 0.1, z], 0.35, [r, r * 0.97], cap, { res: 0.23 });
          if (lip) S.lip(Array.from({ length: 49 }, (_, i) => [x + Math.cos(i / 48 * TAU) * r * 0.985, top, z + Math.sin(i / 48 * TAU) * r * 0.985]),
            { mat: lip, drop: o.drop ?? 5, tuft: 4, depth: 2, res: 0.1 });
          for (let i = 0; i < hang; i++) {
            const a = i * (TAU / hang) + r, d = r * (0.28 + 0.14 * (i % 3)), size = 0.5 + 0.12 * r * (0.6 + 0.4 * ((i * 7) % 3));
            S.facet({ at: [x + Math.cos(a) * d, y - r * (0.7 + 0.12 * (i % 2)), z + Math.sin(a) * d], size: [size * 0.6, size * 1.25, size * 0.6], faces: 8, mat: { r: [1, 2, 3, 4] }, seed: i + 2, res: 0.28 });
          }
          for (let i = 0; i < (o.loose ?? 0); i++) {
            const a = i * 2.3 + r, d = r * (0.25 + 0.5 * ((i * 5) % 4) / 4), size = 0.22 + 0.18 * ((i * 3) % 4) / 3;
            S.facet({ at: [x + Math.cos(a) * d, y - r * (1.15 + 0.14 * (i % 4)), z + Math.sin(a) * d], size: [size, size * 1.35, size], faces: 7, mat: { r: [1, 2, 3, 4] }, seed: i + 20, res: 0.2 });
          }
        },
        box: (c, half, mat, o) => S.box(at(...c), half, mat, { res: 0.14, ...o }),
        ball: (c, r, mat, o) => S.ball(at(...c), r, mat, { res: 0.14, ...o }),
        lathe: (c, h, r, mat, o) => S.lathe(at(...c), h, r, mat, { res: 0.14, ...o }),
        // a pipe through points given in the island's space
        tube: (pts, r0, r1, mat, o) => S.tube(pts.map(p => at(...p)), r0, r1, mat, { res: 0.1, ...o }),
        rock: (dx, dz, size, top, seed) => S.facet({ at: at(dx, size[1] * 0.5, dz), size, mat: { r: [2, 3, 4, 5] }, ...(top && { top }), seed, res: 0.13 }),
        tree(dx, dz, h, leaves, seed = 1) {
          T.lathe([dx, 0, dz], h * 0.55, [h * 0.075, h * 0.05], mats.wood, { res: 0.08 });
          S.canopy({ at: at(dx, h * 0.78, dz), size: [h * 0.5, h * 0.38, h * 0.48], lobes: 6, mat: leaves, seed, res: 0.16 });
        },
        // a tree out of a dream: a dark trunk that bends as it climbs, under clouds of blossom
        cloudTree(dx, dz, h, lean = [0.5, 0.2], seed = 1) {
          const tip = [dx + lean[0] * h * 0.3, h * 0.62, dz + lean[1] * h * 0.3];
          T.tube([[dx, 0, dz], [dx - lean[0] * h * 0.1, h * 0.25, dz - lean[1] * h * 0.1], [dx + lean[0] * h * 0.08, h * 0.45, dz + lean[1] * h * 0.05], tip], h * 0.085, h * 0.045, mats.bark, { res: 0.08 });
          T.tube([[dx + lean[0] * h * 0.02, h * 0.38, dz], [dx - lean[0] * h * 0.3, h * 0.6, dz - lean[1] * h * 0.25]], h * 0.045, h * 0.03, mats.bark, { res: 0.08 });
          S.canopy({ at: at(tip[0], h * 0.86, tip[2]), size: [h * 0.5, h * 0.36, h * 0.46], lobes: 7, mat: mats.blossom, seed, res: 0.16 });
          S.canopy({ at: at(dx - lean[0] * h * 0.38, h * 0.74, dz - lean[1] * h * 0.3), size: [h * 0.32, h * 0.25, h * 0.3], lobes: 5, mat: mats.blossom, seed: seed + 3, res: 0.16 });
          T.fall(tip[0], tip[2], h * 0.8, h * 0.45, Math.round(18 * h), [34, 35, 36]);
        },
        pine: (dx, dz, h, seed = 1) => S.pine({ at: at(dx, 0, dz), h, mat: mats.grass, trunk: mats.wood, seed, res: 0.16 }),
        bush: (dx, dz, size, leaves = mats.leaf, seed = 1) => S.canopy({ at: at(dx, size * 0.45, dz), size: [size, size * 0.6, size * 0.9], lobes: 4, mat: leaves, seed, res: 0.16 }),
        lamp(dx, dz, h = 1.5) {
          T.lathe([dx, 0, dz], h, 0.05, mats.iron, { res: 0.06 });
          T.ball([dx, h + 0.12, dz], 0.17, mats.glow, { res: 0.055 });
        },
        crate: (dx, dz, half = 0.26) => S.crate({ at: at(dx, 0, dz), size: [half, half, half], mat: mats.boards, edge: mats.wood }),
        barrel: (dx, dz) => S.barrel({ at: at(dx, 0, dz), h: 0.5, r: 0.22, mat: mats.boards, hoop: mats.iron }),
        // a run of fence through points [x, z]
        fence(points) {
          points.forEach(([dx, dz], i) => {
            T.lathe([dx, 0, dz], 0.55, 0.045, mats.wood, { res: 0.06 });
            const next = points[i + 1];
            if (next) for (const h of [0.2, 0.42]) T.tube([[dx, h, dz], [next[0], h, next[1]]], 0.028, 0.028, mats.wood, { res: 0.06 });
          });
        },
        // ---- the props that hold a project's content
        // a design write-up: an open book on a lectern
        doc(dx, dz) {
          T.lathe([dx, 0, dz], 0.75, [0.16, 0.09], mats.wood, { res: 0.06 });
          T.box([dx, 0.82, dz], [0.42, 0.05, 0.3], mats.wood, { res: 0.055 });
          for (const side of [-1, 1]) T.box([dx + side * 0.2, 0.92, dz], [0.19, 0.045, 0.26], mats.page, { res: 0.05 });
          T.box([dx, 0.93, dz], [0.02, 0.06, 0.27], mats.warm, { res: 0.05 });
        },
        // a demo: an arcade cabinet with a lit screen
        demo(dx, dz) {
          T.box([dx, 0.55, dz], [0.4, 0.55, 0.34], mats.violet, { res: 0.06, rd: 0.04 });
          T.box([dx, 1.3, dz - 0.08], [0.4, 0.36, 0.26], mats.violet, { res: 0.06, rd: 0.04 });
          T.box([dx, 1.3, dz + 0.19], [0.29, 0.24, 0.02], mats.cyan, { res: 0.045 });
          T.box([dx, 0.98, dz + 0.3], [0.36, 0.04, 0.12], mats.iron, { res: 0.05 });
          T.ball([dx - 0.14, 1.06, dz + 0.3], 0.05, mats.coal, { res: 0.04 });
          T.box([dx, 1.7, dz + 0.05], [0.4, 0.07, 0.22], mats.magenta, { res: 0.05 });
        },
        // a notice board, on the home island
        about(dx, dz) {
          for (const side of [-1, 1]) T.lathe([dx + side * 0.42, 0, dz], 1.25, 0.05, mats.wood, { res: 0.06 });
          T.box([dx, 0.95, dz], [0.5, 0.3, 0.04], mats.boards, { res: 0.05 });
          T.box([dx, 0.98, dz + 0.045], [0.34, 0.18, 0.01], mats.page, { res: 0.045 });
        },
        // ---- loose dabs, added once everything solid has been baked
        after: fn => later.push(() => fn(T)),
        fireflies: (n, colors = [16, 17, 10], spread = isle.r * 0.85) => later.push(() => {
          for (let i = 0; i < n; i++) {
            const a = B.R() * TAU, d = Math.sqrt(B.R()) * spread;
            B.iso(x + Math.cos(a) * d, top + B.rr(0.3, 2.8), z + Math.sin(a) * d, 0.04, P[B.pick(colors)], 2,
              { k: 6, em: true, nd: true, ph: B.R() * TAU, sp: B.rr(0.6, 1.6), rg: B.rr(0.1, 0.4) });
          }
        }),
        // leaves or petals fluttering down from a height
        fall: (dx, dz, h, spread, n, colors) => later.push(() => {
          for (let i = 0; i < n; i++)
            B.iso(x + dx + B.rr(-spread, spread), top + h, z + dz + B.rr(-spread, spread), 0.045, P[B.pick(colors)], 2,
              { k: 15, nd: true, ph: B.R(), sp: B.rr(0.45, 0.85), rg: h, ex: 0.35 });
        }),
        // sparks or notes drifting up
        rise: (dx, dz, h, n, colors, spread = 0.2) => later.push(() => {
          for (let i = 0; i < n; i++)
            B.iso(x + dx + B.rr(-spread, spread), top + h, z + dz + B.rr(-spread, spread), 0.04, P[B.pick(colors)], 2,
              { k: 3, em: true, nd: true, ph: B.R(), sp: B.rr(0.5, 1.1), rg: B.rr(1.2, 2.6) });
        }),
        // a waterfall off the rim at angle a round the island: a sheet of falling drops and the spray under it
        falls: (a, width = 0.1, drop = isle.r * 1.3) => later.push(() => {
          for (let i = 0; i < 420; i++) {
            const b = a + B.rr(-width, width), d = isle.r * B.rr(0.99, 1.02);
            B.iso(x + Math.cos(b) * d, top - 0.05, z + Math.sin(b) * d, B.rr(0.035, 0.065), P[B.pick([20, 21, 21, 22, 22])], 2,
              { k: 2, nd: true, ph: B.R(), sp: B.rr(4, 6.5), rg: drop, ex: 0.25 });
          }
          for (let i = 0; i < 30; i++) {
            const b = a + B.rr(-width, width) * 2.2;
            B.iso(x + Math.cos(b) * isle.r * B.rr(0.96, 1.08), top - drop + B.rr(0, 0.8), z + Math.sin(b) * isle.r * B.rr(0.96, 1.08), 0.05, P[B.pick([22, 21, 47])], 2,
              { k: 6, em: true, nd: true, ph: B.R() * TAU, sp: B.rr(1.5, 3), rg: 0.3 });
          }
        }),
        // the bobbing marker over a prop
        marker: (dx, dz, h, colors) => later.push(() => {
          const ph = B.R() * TAU;
          for (const [ox, oy, s] of [[0, 0, 0.07], [0, 0.11, 0.045], [0, -0.11, 0.045], [0.09, 0, 0.04], [-0.09, 0, 0.04]])
            B.iso(x + dx + ox, top + h + oy, z + dz, s, P[colors[oy === 0 && ox === 0 ? 1 : 0]], 2, { k: 6, em: true, nd: true, ph, sp: 2.2, rg: 0.1 });
        })
      };
      return T;
    };
    const props = T => {
      for (const prop of T.isle.props) {
        T[prop.kind](prop.at[0], prop.at[1]);
        T.marker(prop.at[0], prop.at[1], prop.kind === 'demo' ? 2.25 : 1.55, prop.kind === 'demo' ? [46, 47] : [15, 17]);
      }
    };
    // each island with the islets of its scene, then the secrets
    for (const isle of isles.filter(candidate => !candidate.parent)) {
      yield isle.title ?? isle.secret.title;
      const T = on(isle);
      dress[isle.id](T);
      props(T);
      for (const islet of isles.filter(candidate => candidate.parent === isle.id)) props(on(islet));
      if (solid) {
        // the sculptor can say how far any point is from this scene's surfaces — until the bake, which forgets
        S.ready();
        grids.push(...sampleSolid(isles.filter(candidate => groupOf(candidate) === isle.id), tops, (px, py, pz) => S.sdf(px, py, pz)));
      }
      S.bake();
    }
    for (const add of later) add();

    yield '宇航员和漂流物';
    // ---- what moves. Each is made by itself well away from the islands, so nothing shades it, lit
    // from overhead so it can turn without its shading turning with it, and carried into place by the rig.
    // everything baked inside `make` becomes the rig part `name`; `make` gets a point to build round
    const mover = (name, make) => rig.own(name, () => {
      const o = SLOT[name];
      make((dx, dy, dz) => [o[0] + dx, o[1] + dy, o[2] + dz], o);
      S.bake();
    });
    S.sun = B.norm([-0.18, 1, 0.22]);
    {
      const suit = { r: [43, 44, 27, 45] }, pack = { r: [41, 42, 43, 44] };
      const p = { tag: 'avatar', res: 0.04, whole: true };
      const at = (x, y, z) => [REST[0] + x, REST[1] + y, REST[2] + z];
      for (const side of [-1, 1]) {
        S.lathe(at(side * 0.1, 0, 0), 0.24, [0.085, 0.075], suit, p);
        S.ball(at(side * 0.1, 0.05, 0.03), [0.09, 0.055, 0.12], mats.wood, p);
        S.ball(at(side * 0.25, 0.42, 0.02), [0.07, 0.13, 0.07], suit, p);
      }
      S.ball(at(0, 0.42, 0), [0.21, 0.23, 0.17], suit, p);
      S.box(at(0, 0.44, -0.2), [0.15, 0.17, 0.08], pack, { ...p, rd: 0.04 });
      S.ball(at(0, 0.6, 0.02), [0.19, 0.06, 0.16], mats.warm, p);
      S.ball(at(0, 0.82, 0), 0.22, suit, p);
      S.ball(at(0, 0.82, 0.1), [0.15, 0.13, 0.13], mats.teal, p);
      S.lathe(at(NOZZLE[0], NOZZLE[1] - 0.42, NOZZLE[2]), 0.42, [0.02, 0.1], mats.glow, { tag: 'flame', res: 0.04, whole: true });
      S.lathe(at(0, -0.6, 0), 0.03, 0.34, { r: [1, 1] }, { tag: 'shadow', res: 0.05, whole: true });
      // the stars to collect are made here too, in a row
      pickups.forEach(({ id }, i) => S.box(STAR(i), [0.19, 0.19, 0.19], mats.glow, { tag: id, res: 0.055, whole: true }));
    }
    // the machine's beat: bars on the rhythm island that the rig stretches in time
    for (let i = 0; i < BARS; i++) S.box([barAt(i)[0], barAt(i)[1] + 0.35, barAt(i)[2]], [0.13, 0.35, 0.1], i % 2 ? mats.magenta : mats.cyan, { tag: `bar-${i}`, res: 0.05, whole: true });
    S.bake();

    // jellyfish: a glowing bell, a frill, trailing arms
    const jellyLooks = [[33, 34, 35, 36], [19, 20, 21, 22], [29, 30, 31, 32]];
    JELLIES.forEach((_, i) => mover(`jelly-${i}`, at => {
      const ramp = jellyLooks[i % 3], size = 0.75 + 0.3 * ((i * 7) % 4) / 3, body = { r: ramp, em: true }, lace = { r: ramp.slice(2), em: true };
      S.ball(at(0, 0.12 * size, 0), [0.56 * size, 0.42 * size, 0.56 * size], body, { res: 0.085 });
      S.lathe(at(0, -0.12 * size, 0), 0.1 * size, [0.5 * size, 0.6 * size], lace, { res: 0.07 });
      S.ball(at(0, 0.18 * size, 0), 0.2 * size, mats.glow, { res: 0.05 });
      for (let k = 0; k < 7; k++) {
        const a = k * (TAU / 7) + i, reach = (k % 3 ? 0.42 : 0.16) * size, length = (k % 3 ? 1.5 : 1.0) * size, sway = 0.12 * size;
        S.tube([0, 1, 2, 3].map(j => at(Math.cos(a) * reach + Math.sin(j * 1.9 + k) * sway * j / 3, -0.12 * size - length * j / 3, Math.sin(a) * reach + Math.cos(j * 1.7 + k) * sway * j / 3)),
          (k % 3 ? 0.035 : 0.06) * size, 0.012 * size, lace, { res: 0.065 });
      }
    }));
    // the saucer, and who is flying it
    mover('ufo', at => {
      S.lathe(at(0, -0.16, 0), 0.16, [0.5, 1.0], mats.metal, { res: 0.06 });
      S.lathe(at(0, 0, 0), 0.14, [1.0, 0.52], mats.metal, { res: 0.06 });
      S.lathe(at(0, -0.26, 0), 0.1, [0.3, 0.5], mats.cyan, { res: 0.05 });
      for (let k = 0; k < 8; k++) S.ball(at(Math.cos(k * TAU / 8) * 0.9, 0, Math.sin(k * TAU / 8) * 0.9), 0.07, k % 2 ? mats.magenta : mats.glow, { res: 0.04 });
      S.ball(at(0, 0.34, 0), [0.26, 0.24, 0.24], { r: [7, 8, 9, 10] }, { res: 0.045 });
      for (const side of [-1, 1]) {
        S.ball(at(side * 0.1, 0.38, 0.2), [0.06, 0.08, 0.04], { r: [0, 1] }, { res: 0.035 });
        S.tube([at(side * 0.12, 0.52, 0), at(side * 0.22, 0.74, 0)], 0.02, 0.015, { r: [7, 8, 9] }, { res: 0.035 });
        S.ball(at(side * 0.22, 0.78, 0), 0.05, mats.glow, { res: 0.035 });
      }
    });
    // meteors: lumps of rock with a glowing seam
    for (let i = 0; i < ROCKS; i++) mover(`rock-${i}`, at => {
      const size = 0.7 + 0.25 * (i % 3);
      S.facet({ at: at(0, 0, 0), size: [size, size * 0.75, size * 0.85], faces: 10, mat: { r: [1, 2, 3, 4] }, seed: 30 + i, sink: 0, res: 0.12 });
      S.ball(at(size * 0.35, size * 0.2, size * 0.3), size * 0.14, mats.coal, { res: 0.05 });
    });
    // shooting stars: a head and a tail of loose dabs, lying along +x
    for (let i = 0; i < COMETS; i++) rig.own(`comet-${i}`, () => {
      const o = SLOT[`comet-${i}`];
      B.iso(o[0], o[1], o[2], 0.5, P[45], 2, { em: true, nd: true });
      for (let k = 1; k < 16; k++) B.iso(o[0] - k * 0.75, o[1], o[2], 0.42 * (1 - k / 17), P[[45, 22, 22, 21, 32, 31, 31, 30][Math.min(7, k >> 1)]], 2, { em: true, nd: true });
    });

    const world = B.finish({
      cam: { target: centre, dist: 82, pitch: 0.42, yaw: 0.5 },
      detail: 14,
      dither: 0.1,
      radius: 240,
      palName: 'Islands',
      look: { pixel: true }
    });
    enliven(world, rig);
    if (solid) world.solid = fieldOf(grids);
    return world;
  }

  // Gives a finished world its life: the clock, the rig, and the one system that moves everything.
  // `rig` has been told which splats belong to which part (by the bake, or from a saved copy) and is
  // bound to the world here.
  function enliven(world, rig) {
    const M = K.M;
    world.isles = isles;
    world.taken = new Set(); // the stars collected so far; the page fills this in
    world.shower = false; // meteors come thick and fast once this is set
    world.spook = 0; // seconds the saucer keeps fleeing
    world.adrift = { jelly: JELLIES.map(p => [...p]), ufo: [0, 0, 0], rock: Array.from({ length: ROCKS }, () => [0, 0, 0]) };
    const spawn = isles[0];
    const actor = (world.actor = {
      p: [spawn.at[0] + spawn.spawn[0], spawn.at[1] + TOP, spawn.at[2] + spawn.spawn[1]], // feet
      face: 0, // radians about Y; 0 looks along +Z
      lean: 0, // forward tilt in flight
      squash: 1, // 1 at rest; below 1 on landing, above 1 stretching into a jump
      thrust: 0 // 0..1, how hard the jet is burning
    });
    // the height of each island's top, for the controller
    world.land = Object.fromEntries(isles.map(isle => [isle.id, { top: isle.at[1] + TOP }]));

    const stage = K.stage(world);
    rig.bind(stage);
    // what a saved copy needs besides the splats themselves: the part each one belongs to
    world.parts = { names: rig.names.slice(), of: rig.bid };
    const scale = s => [s, 0, 0, 0, s, 0, 0, 0, s];
    const HIDDEN = scale(1e-4);
    const TILT = M.mul(M.rot([1, 0, 0], 0.62), M.rot([0, 0, 1], Math.PI / 4)); // a cube stood on its corner
    let lap = 0;

    stage.add({
      update(dt, t) {
        pickups.forEach(({ id, at }, i) => {
          if (world.taken.has(id)) rig.set(id, HIDDEN, STAR(i), at);
          else rig.set(id, M.mul(M.rot([0, 1, 0], t * 1.8 + i), TILT), STAR(i), [at[0], at[1] + 0.14 * Math.sin(t * 2.2 + i * 1.3), at[2]]);
        });
        for (let i = 0; i < BARS; i++) {
          const level = 0.35 + 0.65 * Math.abs(Math.sin(t * (3.1 + i * 0.37) + i * 1.7)) * (0.6 + 0.4 * Math.sin(t * 1.3 + i));
          rig.set(`bar-${i}`, [1, 0, 0, 0, Math.max(0.2, level), 0, 0, 0, 1], barAt(i), barAt(i));
        }

        // jellyfish drift on slow loops, pulsing
        JELLIES.forEach((home, i) => {
          const p = [home[0] + 1.4 * Math.sin(t * 0.21 + i * 2), home[1] + 0.7 * Math.sin(t * 0.5 + i * 1.3), home[2] + 1.4 * Math.cos(t * 0.17 + i)];
          const beat = Math.sin(t * 2.1 + i * 1.7);
          rig.set(`jelly-${i}`, M.mul(M.rot([0, 1, 0], t * 0.2 + i), M.stretch([0, 1, 0], 1 + 0.16 * beat, true)), SLOT[`jelly-${i}`], p);
          world.adrift.jelly[i] = p;
        });
        // the saucer circles the islands, and bolts when it has been seen
        world.spook = Math.max(0, world.spook - dt);
        lap += dt * (world.spook > 0 ? 0.9 : 0.085);
        const ufo = [Math.cos(lap) * 36, LIFT + 11 + 2.5 * Math.sin(lap * 2.3) + (world.spook > 0 ? 6 * Math.sin(world.spook * 1.05) : 0), Math.sin(lap) * 30];
        rig.set('ufo', M.mul(M.rot([0, 1, 0], t * 1.4), M.rot([1, 0, 0], 0.16 * Math.sin(t * 1.1))), SLOT.ufo, ufo);
        world.adrift.ufo = ufo;
        // meteors tumble round on wide, slow orbits
        for (let i = 0; i < ROCKS; i++) {
          const a = t * (0.035 + 0.008 * i) + i * 1.3, d = 27 + 5 * (i % 3);
          const p = [Math.cos(a) * d, LIFT + 2 + 5 * Math.sin(a * 1.7 + i) + (i % 2 ? 6 : -3), Math.sin(a) * d * 1.1];
          rig.set(`rock-${i}`, M.mul(M.rot(unit([1, 0.3 * i, 0.5]), t * (0.3 + 0.1 * i)), M.rot([0, 1, 0], t * 0.2)), SLOT[`rock-${i}`], p);
          world.adrift.rock[i] = p;
        }
        // shooting stars cross the sky and are gone
        TRAILS.forEach(([from, d, every, phase], i) => {
          const period = world.shower ? every / 5 : every, u = ((t + phase) % period) / 3.2;
          if (u > 1) { rig.set(`comet-${i}`, HIDDEN, SLOT[`comet-${i}`], from); return; }
          // turn the tail, built along -x, to trail behind the direction of travel
          const w = unit([-d[2], 0, d[0]]), v = [w[1] * d[2] - w[2] * d[1], w[2] * d[0] - w[0] * d[2], w[0] * d[1] - w[1] * d[0]];
          rig.set(`comet-${i}`, [d[0], v[0], w[0], d[1], v[1], w[1], d[2], v[2], w[2]], SLOT[`comet-${i}`], from.map((value, k) => value + d[k] * u * 190));
        });

        const { p, face, lean, squash, thrust } = actor;
        const turn = M.mul(M.rot([0, 1, 0], face), M.rot([1, 0, 0], lean));
        rig.set('avatar', M.mul(turn, M.stretch([0, 1, 0], squash, true)), REST, p);
        const nozzle = M.app(turn, NOZZLE);
        const burn = thrust * (0.8 + 0.25 * Math.sin(t * 43) + 0.12 * Math.sin(t * 71));
        rig.set('flame', thrust > 0.02 ? M.mul(turn, scale(burn)) : HIDDEN, [REST[0] + NOZZLE[0], REST[1] + NOZZLE[1], REST[2] + NOZZLE[2]],
          [p[0] + nozzle[0], p[1] + nozzle[1] * squash, p[2] + nozzle[2]]);

        // a blob of shadow on whatever is underneath (a roof, a treetop, the ground), smaller the
        // higher the astronaut is. Without the controller's solid field (a render from the CLI) the
        // islands' flat tops stand in for it.
        let ground = world.solid ? world.solid.floor(p[0], p[2], p[1] + 0.12, 14, 0.1) : -Infinity;
        if (!world.solid)
          for (const isle of isles)
            if (Math.hypot(p[0] - isle.at[0], p[2] - isle.at[2]) < isle.r * 0.97 && isle.at[1] + TOP <= p[1] + 0.2)
              ground = Math.max(ground, isle.at[1] + TOP);
        const height = p[1] - ground;
        rig.set('shadow', height < 12 ? scale(Math.max(0.35, 1 - height * 0.07)) : HIDDEN, [REST[0], REST[1] - 0.585, REST[2]],
          [p[0], ground + 0.03, p[2]]);
        rig.apply();
      },
      poke() {}
    });
    return world;
  }

  // A world brought back from a saved copy (see src/ink/world/pack.mjs) instead of being built: the
  // splats arrive already baked, so all that is left is to tell the rig its parts and start the clock.
  function revive({ world, parts, solid }) {
    const rig = K.rig({ count: () => world.count }, {});
    const members = parts.names.map(() => []);
    for (let i = 0; i < world.count; i++) if (parts.of[i]) members[parts.of[i]].push(i);
    parts.names.forEach((name, part) => { if (part) rig.assign(name, members[part]); });
    enliven(world, rig);
    // what is solid was worked out at the bake too
    if (solid) world.solid = fieldOf(solid.grids, solid.cell);
    return world;
  }

  return {
    id: 'islands',
    name: 'Floating islands',
    seed: 23,
    assemble,
    revive,
    build(seed, options) {
      const steps = assemble(seed, options);
      for (;;) {
        const step = steps.next();
        if (step.done) return step.value;
      }
    }
  };
};
