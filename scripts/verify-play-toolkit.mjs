// Proves a play toolkit drives the baked world exactly as the full bake toolkit does, in Node:
// revive each baked file, run 200 frames of the world's animation with the astronaut moving, poke it,
// and compare fingerprints of everything the world holds.  Exit 1 on any difference.
//   node scripts/verify-play-toolkit.mjs <play-toolkit.mjs> [repo dir]
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdtempSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const [playPath, repo = process.cwd()] = process.argv.slice(2)
const require = createRequire(join(repo, 'package.json'))
const fullPath = join(mkdtempSync(join(tmpdir(), 'ink-')), 'bake.mjs')
writeFileSync(fullPath, require('@shapeshift-labs/ink-studio').bundle({ profile: 'bake', format: 'module' }))
const islands = (await import(pathToFileURL(join(repo, 'src/ink/scenes/islands.mjs')))).default
const { unpack } = await import(pathToFileURL(join(repo, 'src/ink/world/pack.mjs')))

async function fingerprint(kit, quality) {
  const scene = islands(kit)
  const saved = new Uint8Array(readFileSync(join(repo, `public/world/islands-${quality}.bin`)))
  const world = scene.revive(await unpack(saved, kit.KIT, b => new Uint8Array(gunzipSync(b))))
  const stage = world.anim, h = createHash('sha256'), seen = new WeakSet()
  const feed = (v, path, depth) => {
    if (v == null || depth > 3) return
    if (ArrayBuffer.isView(v)) { h.update(path); h.update(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); return }
    if (typeof v !== 'object') { if (typeof v !== 'function') h.update(path + '=' + v); return }
    if (seen.has(v)) return
    seen.add(v)
    if (Array.isArray(v)) v.forEach((x, i) => feed(x, path + '[' + i + ']', depth + 1))
    else for (const k of Object.keys(v).sort()) if (k !== 'anim') feed(v[k], path + '.' + k, depth + 1)
  }
  let t = 0
  stage.update(0, 0)
  for (let i = 0; i < 200; i++) {
    t += 1 / 60
    world.actor.p[0] += 0.01; world.actor.face += 0.02; world.actor.thrust = (i % 50) / 50
    if (i === 100) { world.taken.add('star-0'); world.spook = 3.5 }
    stage.update(1 / 60, t)
    if (i % 20 === 0) { feed(world, 'w', 0); feed(stage.rows, 'rows', 0) }
  }
  const d = [0, -19.5, -30], l = Math.hypot(...d)
  h.update(JSON.stringify(stage.poke([0, 240, 30], d.map(x => x / l)) ?? null))
  return h.digest('hex').slice(0, 16)
}
const full = await import(pathToFileURL(fullPath)), play = await import(pathToFileURL(resolve(playPath)))
let ok = true
for (const quality of ['lite', 'full']) {
  const a = await fingerprint(full, quality), b = await fingerprint(play, quality)
  console.log(`${quality}: bake ${a}  play ${b}  ${a === b ? 'same' : 'DIFFERENT'}`)
  ok &&= a === b
}
for (const name of ['KIT', 'PixelLook']) if (!play[name]) { console.log('play toolkit lacks ' + name); ok = false }

// The renderer comes from ink-studio itself and reads toolkit members by name. The play toolkit was cut
// to what it reads for this world, so an ink-studio upgrade that makes it read something new, or that
// changes which members the cut leaves out, must stop the build until the cut is looked at again
// (re-record USED in play-toolkit.cjs, then delete scripts/play-toolkit-members.json to re-snapshot).
const webgl = join(dirname(require.resolve('@shapeshift-labs/ink-studio')), 'src', 'webgl')
const read = new Set()
for (const file of readdirSync(webgl).filter(file => file.endsWith('.mjs')))
  for (const m of readFileSync(join(webgl, file), 'utf8').matchAll(/\b(?:toolkit\??\.KIT|KIT|K)\??\.([A-Za-z_$][\w$]*)/g)) read.add(m[1])
const members = { read: [...read].sort(), absent: [...read].filter(name => name in full.KIT && !(name in play.KIT)).sort() }
const snapshot = join(repo, 'scripts', 'play-toolkit-members.json')
if (!existsSync(snapshot)) writeFileSync(snapshot, JSON.stringify(members, null, 1) + '\n')
const was = JSON.parse(readFileSync(snapshot, 'utf8'))
for (const key of ['read', 'absent']) {
  const added = members[key].filter(name => !was[key].includes(name)), gone = was[key].filter(name => !members[key].includes(name))
  if (added.length || gone.length) { console.log(`renderer's toolkit members (${key}) changed: +${added.join(',') || '-'} -${gone.join(',') || '-'}; review the play toolkit`); ok = false }
}
console.log(`renderer reads ${members.read.length} toolkit members; the play toolkit leaves out ${members.absent.length} of them on purpose`)
process.exit(ok ? 0 : 1)
