// Proves the astronaut's rules against the real world, without a browser.
//
//   node scripts/test-player.mjs            the full world, the phone's lighter one, and the baked file read back
//   node scripts/test-player.mjs full       just one of: full, lite, baked
//
// It builds the islands the way the bake does, works out what is solid (src/ink/world/solid.mjs) and
// then plays: thousands of random flights, a rain of drops onto every island, long random walks,
// every flight the page can ask for. After every step it checks what must always be true — the
// body is never inside anything, feet on the ground are on the ground — and exits non-zero if not.
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { gunzipSync } from 'node:zlib'
import islands, { isles, pickups } from '../src/ink/scenes/islands.mjs'
import { unpack } from '../src/ink/world/pack.mjs'
import { createPlayer } from '../src/ink/world/player.mjs'

const require = createRequire(import.meta.url)
const kit = require('@shapeshift-labs/ink-studio').load()
const scene = islands(kit)
const BODY = 0.2, TALL = 0.95

// a small repeatable random number generator, so a failure can be run again
function rng(seed) {
  let a = seed >>> 0
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

async function worldOf(kind) {
  if (kind === 'baked') {
    const file = new URL('../public/world/islands-full.bin', import.meta.url)
    if (!existsSync(file)) return null
    return scene.revive(await unpack(new Uint8Array(readFileSync(file)), kit.KIT, gunzipSync))
  }
  return scene.build(scene.seed, { coarse: kind === 'lite' ? 1.3 : 1, solid: true })
}

async function run(kind) {
  const world = await worldOf(kind)
  if (!world) { console.log(`${kind}: no baked file (run npm run bake); skipped`); return 0 }
  const player = createPlayer(world, 'home'), { state } = player, solid = world.solid, actor = world.actor
  const failures = []
  const fail = (what, detail) => { if (failures.length < 40) failures.push(`${what}: ${detail}`); else if (failures.length === 40) failures.push('…') }
  const at = () => `[${actor.p.map(v => v.toFixed(2)).join(', ')}] on ${state.on}`
  const top = id => world.land[id].top
  const idle = { x: 0, z: 0, jet: false }

  // what must hold after every step
  function sane(where) {
    if (!actor.p.every(Number.isFinite) || !state.v.every(Number.isFinite)) { fail(where, `not a number ${at()}`); return false }
    if (state.flight) return true
    const y = state.on ? state.y : actor.p[1]
    if (!solid.fits(actor.p[0], y, y + TALL, actor.p[2], BODY)) { fail(where, `inside something ${at()}`); return false }
    if (state.on && solid.floor(actor.p[0], actor.p[2], state.y, 0.25, BODY) === -Infinity) { fail(where, `standing on nothing ${at()}`); return false }
    return true
  }

  // ---- the solid itself, against things known about the art
  const local = (id, dx, h, dz) => { const isle = isles.find(candidate => candidate.id === id); return [isle.at[0] + dx, top(id) + h, isle.at[2] + dz] }
  const open = p => solid.fits(p[0], p[1], p[1] + 0.3, p[2], 0.1)
  const known = [
    ['air above home', local('home', 1.3, 3, 2.4), true], ['inside home rock', local('home', 0, -1, 0), false],
    ['inside the landing pod', local('home', 2.3, 0.9, -1.9), false], ['under the home tree', local('home', -1.5, 0.4, -1.0), true],
    ['through the arch', local('sky-studio', 2.2, 0.6, -1.9), true], ['inside the arch leg', local('sky-studio', 1.3, 0.6, -1.9), false],
    ['inside the tower', local('echo-tower', 0.3, 1.5, -1.0), false], ['inside the museum hall', local('museum', 0, 1.2, -3.0), false],
    ['inside the smithy', local('lost-light', 3.1, 0.7, -2.2), false], ['under the stilt hut', local('tide-echo', -3.6, 0.5, 0.9), true],
    ['inside the lighthouse', local('tide-echo', -2.7, 1.5, -2.5), false], ['inside the speaker stack', local('rhythm', 2.9, 1.2, -1.9), false]
  ]
  for (const [name, p, wanted] of known) if (open(p) !== wanted) fail('solid', `${name} should be ${wanted ? 'open' : 'solid'}`)
  for (const isle of isles) if (open([isle.at[0], top(isle.id) - 1, isle.at[2]])) fail('solid', `the rock under ${isle.id} is hollow`)

  // ---- standing: at every island's landing spot the feet are on the visible ground
  let worstStand = 0
  for (const isle of isles) {
    player.place(isle.id)
    player.step(1 / 60, idle)
    const off = state.y - top(isle.id)
    worstStand = Math.max(worstStand, Math.abs(off))
    if (state.on !== isle.id) fail('stand', `placed on ${isle.id} but on ${state.on}`)
    if (Math.abs(off) > 0.04) fail('stand', `${isle.id}: feet ${off.toFixed(3)} from the top`)
    sane(`stand ${isle.id}`)
  }

  // ---- drops: let go above a grid of points over every island; whatever is first below is landed on
  let drops = 0, raised = 0, worstDrop = 0
  for (const isle of isles) {
    for (let dx = -isle.r - 0.5; dx <= isle.r + 0.5; dx += 0.45) for (let dz = -isle.r - 0.5; dz <= isle.r + 0.5; dz += 0.45) {
      const x = isle.at[0] + dx + 0.013, z = isle.at[2] + dz + 0.007, from = top(isle.id) + 8.2
      if (!solid.fits(x, from, from + TALL, z, BODY)) continue
      const below = solid.floor(x, z, from, 30, BODY)
      actor.p = [x, from, z]; state.on = null; state.flight = null; state.goal = null; state.v = [0, 0, 0]; state.fuel = 1
      let steps = 0
      while (!state.on && actor.p[1] > from - 31 && steps++ < 900) { player.step(1 / 60, idle); if (!sane(`drop over ${isle.id}`)) break }
      drops++
      if (below === -Infinity) { if (state.on && actor.p[1] > from - 30) fail('drop', `landed where nothing was below ${at()}`); continue }
      if (!state.on) { fail('drop', `fell past a floor at ${below.toFixed(2)} over ${isle.id} [${x.toFixed(2)}, ${z.toFixed(2)}]`); continue }
      // (with only the edge of a boot on it, it shuffles in to stand properly, and that may be a little higher or lower)
      const square = solid.floor(x, z, below, 0.3, 0.07) > -Infinity
      if (square) worstDrop = Math.max(worstDrop, Math.abs(state.y - below))
      if (Math.abs(state.y - below) > (square ? 0.03 : 0.45)) fail('drop', `landed at ${state.y.toFixed(3)}, the floor was ${below.toFixed(3)} ${at()}`)
      if (state.y > top(isle.id) + 0.5) raised++
      // and from wherever that was, it can leave again
      // (straight up, or failing that — under an eave, say — by heading off in some direction)
      const before = [...actor.p], gone = () => Math.hypot(actor.p[0] - before[0], actor.p[1] - before[1], actor.p[2] - before[2]) > 0.3
      for (let i = 0; i < 70 && !gone(); i++) player.step(1 / 60, { x: 0, z: 0, jet: true })
      for (let k = 0; k < 8 && !gone(); k++) for (let i = 0; i < 60 && !gone(); i++) player.step(1 / 60, { x: Math.sin(k * Math.PI / 4), z: Math.cos(k * Math.PI / 4), jet: i > 20 })
      if (!gone()) fail('stuck', `cannot get away from ${before.map(v => v.toFixed(2))} over ${isle.id}`)
    }
  }

  // ---- flights: steering at one random spot after another on and around an island (so the trees,
  // walls and roofs are flown into, over and under, not just the empty sky), with bursts of jet, at
  // every frame length the page can produce
  const random = rng(20261129)
  let steps = 0, landings = 0, bumps = 0, slowest = 0
  for (const isle of isles) for (let run = 0; run < 24; run++) {
    player.place(isle.id)
    const dt = [1 / 60, 1 / 60, 1 / 30, 0.05, 1 / 144, 1 / 60][run % 6]
    let aim = [isle.at[0], isle.at[2]], jet = false, push = 1
    const trail = []
    for (let i = 0, n = Math.round(30 / dt); i < n; i++) {
      if (i % Math.max(1, Math.round((0.2 + random() * 1.1) / dt)) === 0) {
        const a = random() * Math.PI * 2, d = Math.sqrt(random()) * (isle.r + 1.5)
        aim = [isle.at[0] + Math.sin(a) * d, isle.at[2] + Math.cos(a) * d]
        jet = random() < 0.55
        push = random() < 0.12 ? 0 : 1
      }
      const dx = aim[0] - actor.p[0], dz = aim[1] - actor.p[2], far = Math.hypot(dx, dz) || 1
      const before = [...actor.p], speed = Math.hypot(state.v[0], state.v[2])
      const t0 = performance.now()
      const told = { x: dx / far * push, z: dz / far * push, jet }
      trail.push(`${at()} y ${state.y.toFixed(3)} v [${state.v.map(v => v.toFixed(2))}] told [${told.x.toFixed(2)}, ${told.z.toFixed(2)}${jet ? ', jet' : ''}]`)
      if (trail.length > 6) trail.shift()
      const events = player.step(dt, told)
      slowest = Math.max(slowest, performance.now() - t0)
      steps++
      if (events.some(event => event.type === 'land')) landings++
      if (!state.on && speed > 3 && Math.hypot(state.v[0], state.v[2]) === 0) bumps++
      if (!sane(`flight round ${isle.id} (run ${run}, dt ${dt.toFixed(4)})`)) { if (process.argv.includes('--trail')) console.log(trail.join('\n') + `\n-> ${at()} y ${state.y.toFixed(3)}`); break }
      // and nothing is thrown about: a step never carries the body further than its speed could
      const went = Math.hypot(actor.p[0] - before[0], actor.p[1] - before[1], actor.p[2] - before[2])
      if (went > 13 * dt + 0.75 && !events.some(event => event.type === 'respawn')) { fail('flight', `jumped ${went.toFixed(2)} in one step round ${isle.id} ${at()}`); break }
    }
  }

  // ---- walks: a long wander on every island never leaves the ground and never climbs a wall
  for (const isle of isles) {
    player.place(isle.id)
    let input = idle
    for (let i = 0; i < 60 * 40; i++) {
      if (i % 25 === 0) { const a = random() * Math.PI * 2; input = { x: Math.sin(a), z: Math.cos(a), jet: false } }
      const before = state.y
      player.step(1 / 60, input)
      if (!sane(`walk on ${isle.id}`)) break
      if (!state.on) { fail('walk', `walked off ${isle.id} ${at()}`); break }
      if (state.y - before > 0.36 + 0.13) { fail('walk', `climbed ${(state.y - before).toFixed(2)} in one step ${at()}`); break }
    }
  }

  // ---- the flights the page asks for: every island from every other, every prop, every star
  let flights = 0, through = 0, longest = 0
  const fly = (label, wanted) => {
    let t = 0
    const path = state.flight
    if (path?.blocked) { through++; if (process.argv.includes('--paths')) console.log(`    through something: ${label} (${path.blocked} pieces)`) }
    while ((state.flight || state.goal || !state.on) && t < 14) { player.step(1 / 60, idle); t += 1 / 60; if (!sane(label)) return }
    flights++
    longest = Math.max(longest, t)
    if (state.flight || !state.on) { fail('flight', `${label} never arrived ${at()}`); return }
    if (wanted && Math.hypot(actor.p[0] - wanted[0], actor.p[2] - wanted[1]) > wanted[2]) fail('flight', `${label} ended ${Math.hypot(actor.p[0] - wanted[0], actor.p[2] - wanted[1]).toFixed(2)} from where it was going ${at()}`)
  }
  for (const from of isles) for (const to of isles) {
    if (from === to) continue
    player.place(from.id)
    player.flyTo(to.id)
    fly(`${from.id} -> ${to.id}`, [to.at[0] + to.spawn[0], to.at[2] + to.spawn[1], 0.8])
    if (state.on !== to.id) fail('flight', `${from.id} -> ${to.id} came down on ${state.on}`)
  }
  // a star hangs at the top of the flight from home to each island, to be picked up on the way
  const routes = isles.filter(isle => !isle.parent && !isle.secret).slice(1)
  routes.forEach((to, k) => {
    player.place('home')
    player.flyTo(to.id)
    let nearest = Infinity
    for (let t = 0; state.flight && t < 8; t += 1 / 60) { player.step(1 / 60, idle); nearest = Math.min(nearest, Math.hypot(actor.p[0] - pickups[k].at[0], actor.p[1] + 0.45 - pickups[k].at[1], actor.p[2] - pickups[k].at[2])) }
    if (nearest > 0.85) fail('flight', `home -> ${to.id} passes ${nearest.toFixed(2)} from the star on its way`)
  })
  for (const isle of isles) for (const prop of isle.props) {
    player.place(isle.id === 'home' ? 'museum' : 'home')
    player.flyTo(isle.id, [prop.at[0], prop.at[1] + 1.05])
    fly(`to the ${prop.kind} on ${isle.id}`, [isle.at[0] + prop.at[0], isle.at[2] + prop.at[1], 1.35])
  }
  for (const star of pickups) {
    player.place('home')
    player.flyThrough(star.at)
    let nearest = Infinity
    const watch = () => { nearest = Math.min(nearest, Math.hypot(actor.p[0] - star.at[0], actor.p[1] + 0.45 - star.at[1], actor.p[2] - star.at[2])) }
    for (let t = 0; (state.flight || !state.on) && t < 16; t += 1 / 60) { player.step(1 / 60, idle); watch() }
    flights++
    if (nearest > 0.85) fail('flight', `${star.id} was missed by ${nearest.toFixed(2)}`)
    if (state.on !== 'home') fail('flight', `after ${star.id} came down on ${state.on}`)
  }

  console.log(`${kind}: ${world.count.toLocaleString()} splats; what is solid: ${(solid.bytes / 1048576).toFixed(1)} MB in ${solid.grids.length} grids`)
  console.log(`  standing: worst ${worstStand.toFixed(3)} from the top · drops: ${drops} (${raised} onto roofs, trees and the like), worst ${worstDrop.toFixed(3)} from the floor`)
  console.log(`  flying: ${steps.toLocaleString()} steps, ${landings} landings, ${bumps} dead stops against things, slowest step ${slowest.toFixed(2)} ms · flights: ${flights}, longest ${longest.toFixed(1)} s, ${through} with no clear path`)
  console.log(failures.length ? `  FAILED (${failures.length})\n    ${failures.join('\n    ')}` : '  all held')
  return failures.length
}

const kinds = process.argv.slice(2).filter(arg => !arg.startsWith('--'))
let failed = 0
for (const kind of kinds.length ? kinds : ['full', 'lite', 'baked']) failed += await run(kind)
process.exitCode = failed ? 1 : 0
