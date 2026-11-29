// Builds the "play" toolkit: the part of Ink Studio's `bake` bundle that the homepage needs to show a
// world that was baked at build time (unpack -> scene.revive -> stage.update -> createRenderer).
// Sculpting in the browser (scene.assemble) still needs the full `bake` bundle.
//
//   node scripts/play-toolkit.cjs <out.mjs> [--trim] [--list out.json]
//
// Without --trim: whole files only, chosen by a static dependency graph from the KIT members the page
//   reads at run time (recorded in a browser). 163 of 247 files. No source is altered.
// With --trim: also takes out 20 `KIT.x = X;` lines of kit/k0-math.js and 8 member assignments of
//   kit/kn-scene-optics.js, for renderer features the islands world never turns on (PBR, scene meshes,
//   colour clusters, sky/cloud/reflection systems, ...), and ignores kit/kpx-pixel.js's load-time
//   `const sculpt0 = K.sculpt` (only used when sculpting). 107 of 247 files.
// Both were checked pixel-for-pixel and shader-for-shader against the full bundle (see report).
// Needs @babel/parser and @babel/traverse (installed with @vitejs/plugin-react).
const fs = require('fs'), path = require('path');
const NM = process.env.NODE_MODULES || path.join(process.cwd(), 'node_modules');
const ink = require(path.join(NM, '@shapeshift-labs/ink-studio'));
const parser = require(path.join(NM, '@babel/parser')), traverse = require(path.join(NM, '@babel/traverse')).default;
const [out, ...flags] = process.argv.slice(2);
const TRIM = flags.includes('--trim');
const listOut = flags.includes('--list') ? flags[flags.indexOf('--list') + 1] : null;

// KIT members the page reads after the toolkit has loaded (islands.mjs, pack.mjs, the WebGL renderer),
// recorded with every KIT object wrapped in recording getters, normal view + star map, lite and full.
const USED = ['procedural', 'procedural.splatCodec', 'rig', 'M', 'stage', 'seed', 'procedural.sampleCoverage', 'procedural.contributionRules',
  'stableDetail', 'cutaway', 'artDirection', 'splatFootprints', 'artStability', 'environmentFrame', 'pbr', 'skyEnvironment', 'celestialTracks',
  'horizonBands', 'areaLights', 'lightCookies', 'material', 'surface', 'detailBudgets', 'passQuality', 'renderContract', 'splatRelighting',
  'shotLighting', 'surface.facingColors', 'procedural.splatOrder', 'afterimages', 'colorClusters', 'boundaryCels', 'viewPoses',
  'livePixelBoundaries', 'shotCorrections', 'jointPriority', 'reflection', 'pixel', 'pixel.gpu', 'sceneMeshes'];
// --trim: renderer probes that return nothing for this world, and the systems behind them
const K0_DROP = ['flowMap', 'pixelLighting', 'material', 'pbr', 'sceneMeshes', 'protectedLOD', 'artStability', 'detailBudgets', 'passQuality',
  'jointPriority', 'colorClusters', 'shotCorrections', 'boundaryCels', 'livePixelBoundaries', 'shadowArt', 'shotLighting', 'splatFrames',
  'splatRelighting', 'areaLights', 'lightCookies']; // renderContract stays: without it particle timing changes
const KN_KEEP = ['environmentFrame', 'artDirection', 'stableDetail'];
const KN_DROP = ['skyEnvironment', 'horizonBands', 'celestialTracks', 'clouds', 'reflection', 'ripple', 'optical', 'atmosphere'];
const CUT = TRIM ? new Set(['sculpt']) : new Set();
const roots = USED.filter(k => !TRIM || !(K0_DROP.includes(k.split('.')[0]) || KN_DROP.includes(k.split('.')[0])));

// the bake profile's files, as ink.bundle({ profile: 'bake' }) picks them
const indexSrc = fs.readFileSync(require.resolve(path.join(NM, '@shapeshift-labs/ink-studio')), 'utf8');
const bakeKit = new Set(eval(indexSrc.match(/const bakeKit = new Set\((\[[\s\S]*?\])\);/)[1]));
const ROOT = path.dirname(require.resolve(path.join(NM, '@shapeshift-labs/ink-studio')));
const KIT_DIR = path.join(ROOT, 'src', 'kit');
const list = ink.files().filter(f => !['story-document.js', 'story-analysis.js', 'story-inventory.js'].includes(path.basename(f)) &&
  (path.dirname(f) !== KIT_DIR || bakeKit.has(path.basename(f))));
const read = f => fs.readFileSync(f, 'utf8').replace(/\nif \(typeof module[^\n]*\n?$/, '\n');
const check = ink.bundle({ profile: 'bake', format: 'module' });
if (check !== list.map(read).join('\n') + '\nexport { ' + ink.EXPORTS + ' };\n') throw Error('ink-studio bake profile changed: regenerate');

function patches(rel, src) {
  if (!TRIM) return src;
  const remove = [];
  if (rel === 'kit/k0-math.js') for (const m of src.matchAll(/^KIT\.(\w+) = (\w+);$/gm)) if (K0_DROP.includes(m[1])) remove.push(m[0]);
  if (rel === 'kit/kn-scene-optics.js') {
    const body = src.slice(src.indexOf('{') + 1, src.lastIndexOf('})(KIT)'));
    for (const m of body.matchAll(/^  K\.(\w+) = [\s\S]*?;\n(?=  K\.|$)/gm)) if (KN_DROP.includes(m[1])) remove.push(m[0].replace(/\n$/, ''));
    if (remove.length !== KN_DROP.length) throw Error('kn-scene-optics.js changed: regenerate');
  }
  if (rel === 'kit/k0-math.js' && remove.length !== K0_DROP.length) throw Error('k0-math.js changed: regenerate');
  for (const line of remove) src = src.replace(line + '\n', '');
  return src;
}

// ---- the static graph: top-level names each file declares/uses, KIT members (two levels) it writes/reads
function chain(node) {
  const out = [];
  for (;;) {
    if (node.type === 'ParenthesizedExpression') { node = node.expression; continue; }
    if (node.type === 'AssignmentExpression') { node = node.left; continue; }
    if (node.type !== 'MemberExpression' && node.type !== 'OptionalMemberExpression') break;
    out.unshift(node.computed ? (node.property.type === 'StringLiteral' ? node.property.value : '*') : node.property.name);
    node = node.object;
  }
  return node.type === 'Identifier' ? [node.name, ...out] : null;
}
function patternPath(pattern, name, at) {
  for (const pr of pattern.properties) {
    if (pr.type !== 'ObjectProperty') continue;
    const key = pr.computed ? '*' : (pr.key.name ?? pr.key.value);
    let v = pr.value; if (v.type === 'AssignmentPattern') v = v.left;
    if (v.type === 'Identifier' && v.name === name) return at.concat(key);
    if (v.type === 'ObjectPattern') { const r = patternPath(v, name, at.concat(key)); if (r) return r; }
  }
  return null;
}
function kitPathOf(scope, name, depth = 0) { // what KIT path an identifier stands for (K param, KIT, or an alias of a K chain)
  if (depth > 8) return null;
  if (name === 'KIT' && !scope.hasBinding('KIT', true)) return [];
  const b = scope.getBinding(name);
  if (!b) return null;
  if (b.kind === 'param') return name === 'K' ? [] : null;
  const p = b.path;
  if (!p.isVariableDeclarator() || !p.node.init) return null;
  let init = p.node.init;
  while (init.type === 'LogicalExpression' || init.type === 'ParenthesizedExpression') init = init.type === 'LogicalExpression' ? init.left : init.expression;
  const c = chain(init);
  if (!c || c.includes('*')) return null;
  const base = kitPathOf(p.scope, c[0], depth + 1);
  if (!base) return null;
  const at = base.concat(c.slice(1));
  if (p.node.id.type === 'Identifier') return at;
  if (p.node.id.type === 'ObjectPattern') return patternPath(p.node.id, name, at);
  return null;
}
const info = list.map(file => {
  const rel = path.relative(path.join(ROOT, 'src'), file).replace(/\\/g, '/');
  const src = patches(rel, read(file));
  const ast = parser.parse(src, { sourceType: 'script', errorRecovery: true });
  const decls = new Set(), refs = new Set(), writes = new Set(), reads = new Set();
  traverse(ast, {
    Program(p) { for (const name of Object.keys(p.scope.bindings)) decls.add(name); },
    ReferencedIdentifier(p) { if (!p.scope.hasBinding(p.node.name, true)) refs.add(p.node.name); },
    VariableDeclarator(p) {
      if (p.node.id.type !== 'ObjectPattern' || !p.node.init) return;
      let init = p.node.init; while (init.type === 'LogicalExpression') init = init.left;
      const c0 = chain(init); if (!c0) return;
      const base = kitPathOf(p.scope, c0[0]); if (!base) return;
      const walk = (pattern, at) => {
        for (const pr of pattern.properties) {
          if (pr.type !== 'ObjectProperty') { reads.add(at.slice(0, 2).join('.')); continue; }
          const key = pr.computed ? '*' : (pr.key.name ?? pr.key.value);
          let v = pr.value; if (v.type === 'AssignmentPattern') v = v.left;
          if (v.type === 'ObjectPattern') walk(v, at.concat(key)); else reads.add(at.concat(key).slice(0, 2).join('.'));
        }
      };
      walk(p.node.id, base.concat(c0.slice(1)));
    },
    'MemberExpression|OptionalMemberExpression'(p) {
      if (p.parentPath.isMemberExpression({ object: p.node }) || p.parentPath.isOptionalMemberExpression({ object: p.node })) return;
      const c0 = chain(p.node); if (!c0) return;
      const base = kitPathOf(p.scope, c0[0]); if (!base) return;
      const c = [...base, ...c0.slice(1)], key = c.slice(0, 2).join('.');
      const parent = p.parentPath;
      if (parent.isAssignmentExpression() && parent.node.left === p.node) writes.add(key);
      else {
        reads.add(key);
        if (parent.isCallExpression() && parent.node.arguments[0] === p.node && chain(parent.node.callee)?.join('.') === 'Object.assign') {
          writes.add(key);
          for (const a of parent.node.arguments.slice(1)) if (a.type === 'ObjectExpression') for (const pr of a.properties) if (pr.key) writes.add([c[0], pr.key.name ?? pr.key.value].join('.'));
        }
      }
    }
  });
  return { rel, src, decls, refs, writes, reads };
});
const declBy = new Map(); for (const f of info) for (const d of f.decls) declBy.set(d, f);
const writers = new Map(); for (const f of info) for (const w of f.writes) { if (!writers.has(w)) writers.set(w, new Set()); writers.get(w).add(f); }
function keyDeps(k, wide) {
  const out = new Set(writers.get(k) || []), parts = k.split('.');
  if (parts.length > 1) for (const f of writers.get(parts[0]) || []) out.add(f);
  if ((parts.length === 1 && wide) || parts[1] === '*') for (const [w, fs] of writers) if (w.startsWith(parts[0] + '.')) for (const f of fs) out.add(f);
  return out;
}
const need = new Set(), queue = [];
const add = f => { if (!need.has(f)) { need.add(f); queue.push(f); } };
for (const k of roots) for (const f of keyDeps(k, false)) add(f);
for (const n of ['KIT', 'PixelLook']) add(declBy.get(n));
while (queue.length) {
  const f = queue.shift();
  for (const r of f.refs) if (declBy.has(r)) add(declBy.get(r));
  for (const k of f.reads) if (!CUT.has(k.split('.')[0])) for (const g of keyDeps(k, true)) add(g);
}
const files = info.filter(f => need.has(f));
const declared = new Set(files.flatMap(f => [...f.decls]));
const exported = ink.EXPORTS.split(',').map(s => s.trim()).filter(n => declared.has(n));
fs.writeFileSync(out, files.map(f => f.src).join('\n') + '\nexport { ' + exported.join(', ') + ' };\n');
if (listOut) fs.writeFileSync(listOut, JSON.stringify(files.map(f => f.rel), null, 1));
console.log(`${TRIM ? 'trimmed' : 'whole-file'} play toolkit: ${files.length}/${info.length} files, ${(fs.statSync(out).size / 1024).toFixed(0)} KB source -> ${out}`);
