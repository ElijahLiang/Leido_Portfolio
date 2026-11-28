// Bakes the homepage world ahead of time, so the page downloads it instead of sculpting it.
// Writes public/world/islands-<quality>.bin for each quality the page asks for (see pack.mjs).
// Runs before `vite` and `vite build`; pass --check to also prove each file reads back to a world
// that renders the same.
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { gunzipSync, gzipSync } from 'node:zlib'
import islands from '../src/ink/scenes/islands.mjs'
import { pack, unpack } from '../src/ink/world/pack.mjs'

const require = createRequire(import.meta.url)
const studio = require('@shapeshift-labs/ink-studio')
const kit = studio.load()
const scene = islands(kit)
const out = new URL('../public/world/', import.meta.url)
mkdirSync(out, { recursive: true })

// `coarse` spaces the splats further apart: the phone's world is the same scene from fewer of them
export const QUALITIES = { lite: 1.3, full: 1 }
for (const [quality, coarse] of Object.entries(QUALITIES)) {
  const began = Date.now()
  // with what is solid in it, for the astronaut's rules: worked out here so the page need not
  const world = scene.build(scene.seed, { coarse, solid: true })
  const file = pack(world, kit.KIT, bytes => gzipSync(bytes, { level: 9 }))
  writeFileSync(new URL(`islands-${quality}.bin`, out), file)
  console.log(`world ${quality}: ${world.count.toLocaleString()} splats baked in ${((Date.now() - began) / 1000).toFixed(1)} s -> ${(file.length / 1048576).toFixed(2)} MB`)

  if (process.argv.includes('--check')) {
    // read it back the way the page does, and render both from two sides
    const back = scene.revive(await unpack(file, kit.KIT, gunzipSync))
    back.anim.update(0, 0)
    world.anim.update(0, 0)
    let differing = 0, total = 0
    for (const camera of [{}, { yaw: 2.6, pitch: 0.7, dist: 60 }]) {
      const a = studio.render(world, { w: 240, h: 150, t: 0, px: 1, ...camera }), b = studio.render(back, { w: 240, h: 150, t: 0, px: 1, ...camera })
      for (let i = 0; i < a.rgb.length; i += 3) { total++; if (a.rgb[i] !== b.rgb[i] || a.rgb[i + 1] !== b.rgb[i + 1] || a.rgb[i + 2] !== b.rgb[i + 2]) differing++ }
    }
    const solidSame = back.solid.grids.length === world.solid.grids.length && back.solid.grids.every((grid, i) => Buffer.compare(grid.cells, world.solid.grids[i].cells) === 0)
    console.log(`  read back: ${back.count === world.count ? 'same splat count' : 'COUNT DIFFERS'}, ${back.parts.names.length} rig parts, ${differing} of ${total} pixels differ (${(100 * differing / total).toFixed(2)}%), solid grids ${solidSame ? 'the same' : 'DIFFER'}`)
    if (back.count !== world.count || differing / total > 0.01 || !solidSame) process.exitCode = 1
  }
}
