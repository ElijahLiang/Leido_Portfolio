// What is solid in the world, read off the sculpture itself.
//
// The astronaut's rules need to know where it can stand and what it would bump into, and the only
// honest answer is the art: if you can see it, you can land on it, and you cannot fly through it.
// While an island is being sculpted the sculptor knows, for any point, how far it is from the
// nearest surface and on which side (a "distance field": negative inside). That is asked here, once,
// before the island is baked into splats and the knowledge is gone, and kept as a grid of small cells:
//   - a cell is solid if its middle is inside something, or so close to a surface that something
//     thinner than a cell (a lamp post, a fence rail) passes through it;
//   - the topmost cell of everything keeps the exact height its surface reaches, so feet rest on the
//     ground itself and not on the top of whichever cell the ground happens to cross.
// There is one grid for each island, reaching a little past its edge, far enough below for the rock
// that hangs under it and far enough above for its tallest tree. Where two reach the same place
// (an islet over its island) a point is solid if either says so.
//
// Asking takes a couple of seconds for the whole world, so it is done with the rest of the bake
// (scripts/bake-world.mjs) and the grids travel in the baked file; `fieldOf` makes a working field
// from them. Nothing here draws or knows about the page; it runs in Node for the tests.
export const CELL = 0.125
const FLOOR = 2, FULL = 255 // a cell's byte: 0 is open, FLOOR..254 is how far up the cell the surface reaches, FULL is all of it
const STEPS = FULL - 1 - FLOOR
const THIN = 0.06 // a surface this close to a cell's middle makes the cell solid: nothing thin slips between the middles
const BLOCK = 4 // cells are asked about in blocks of this many a side; most blocks are all air or all rock, and one question settles them

// how far a grid reaches past its island: sideways, above the top, and below it
const SIDE = 1, ABOVE = 7, BELOW = r => r * 1.6 + 1.4

// The grids for some islands, filled in from `distance(x, y, z)`: how far a point is from the nearest
// surface of their scene, negative inside. `tops` gives each island's walkable height.
export function sampleSolid(isles, tops, distance, cell = CELL) {
  const whole = n => Math.ceil(n / cell / BLOCK) * BLOCK, half = cell / 2, big = cell * BLOCK
  // nothing within this distance of a block's middle means nothing in the block
  const reach = big * Math.sqrt(3) / 2 + 0.02
  return isles.map(isle => {
    const x0 = isle.at[0] - isle.r - SIDE, z0 = isle.at[2] - isle.r - SIDE, y0 = tops[isle.id] - BELOW(isle.r)
    const nx = whole((isle.r + SIDE) * 2), nz = nx, ny = whole(BELOW(isle.r) + ABOVE), cells = new Uint8Array(nx * ny * nz)
    for (let bj = 0; bj < ny; bj += BLOCK) for (let bk = 0; bk < nz; bk += BLOCK) for (let bi = 0; bi < nx; bi += BLOCK) {
      const d = distance(x0 + bi * cell + big / 2, y0 + bj * cell + big / 2, z0 + bk * cell + big / 2)
      if (d > reach + THIN) continue
      for (let j = bj; j < bj + BLOCK; j++) for (let k = bk; k < bk + BLOCK; k++) for (let i = bi; i < bi + BLOCK; i++)
        if (d < -reach || distance(x0 + i * cell + half, y0 + j * cell + half, z0 + k * cell + half) < THIN) cells[(j * nz + k) * nx + i] = FULL
    }
    // the top of everything, exactly: under each open cell that has a solid one beneath it, find
    // where up the column the surface really is
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      const x = x0 + i * cell + half, z = z0 + k * cell + half
      for (let j = ny - 2; j >= 0; j--) {
        if (cells[(j * nz + k) * nx + i] !== FULL || cells[((j + 1) * nz + k) * nx + i]) continue
        // it lies between the bottom of this cell and the middle of the one above: step down from
        // there to the first point that is inside, then close in on the crossing
        const low = y0 + j * cell, high = low + cell * 1.5, pace = cell * 1.5 / 8
        let out = high, inside = NaN
        for (let y = high - pace; y >= low - 1e-9; y -= pace) {
          if (distance(x, y, z) < 0) { inside = y; break }
          out = y
        }
        if (Number.isNaN(inside)) continue // something thin beside the column, not under it: the cell stays whole
        for (let n = 0; n < 8; n++) {
          const middle = (inside + out) / 2
          if (distance(x, middle, z) < 0) inside = middle
          else out = middle
        }
        const surface = (inside + out) / 2
        if (surface > low + cell) cells[((j + 1) * nz + k) * nx + i] = FLOOR + Math.round((surface - low - cell) / cell * STEPS)
        else cells[(j * nz + k) * nx + i] = FLOOR + Math.round((surface - low) / cell * STEPS)
      }
    }
    return { id: isle.id, x0, y0, z0, nx, ny, nz, cells }
  })
}

// The questions the controller asks, answered from a set of grids: each { id, x0, y0, z0, nx, ny, nz, cells }.
export function fieldOf(grids, cell = CELL) {
  for (const g of grids) Object.assign(g, { x1: g.x0 + g.nx * cell, y1: g.y0 + g.ny * cell, z1: g.z0 + g.nz * cell })

  // how high the solid reaches inside the cell holding a point, or -Infinity where there is none
  function topAt(x, y, z) {
    let top = -Infinity
    for (const g of grids) {
      if (x < g.x0 || x >= g.x1 || y < g.y0 || y >= g.y1 || z < g.z0 || z >= g.z1) continue
      const j = Math.floor((y - g.y0) / cell), value = g.cells[(j * g.nz + Math.floor((z - g.z0) / cell)) * g.nx + Math.floor((x - g.x0) / cell)]
      if (value) top = Math.max(top, g.y0 + j * cell + (value === FULL ? cell : (value - FLOOR) / STEPS * cell))
    }
    return top
  }

  // Calls `visit(g, i, k)` for each column of each grid that a circle touches; stops early if it returns true.
  function columns(x, z, radius, visit) {
    for (const g of grids) {
      if (x + radius < g.x0 || x - radius >= g.x1 || z + radius < g.z0 || z - radius >= g.z1) continue
      const i0 = Math.max(0, Math.floor((x - radius - g.x0) / cell)), i1 = Math.min(g.nx - 1, Math.floor((x + radius - g.x0) / cell))
      const k0 = Math.max(0, Math.floor((z - radius - g.z0) / cell)), k1 = Math.min(g.nz - 1, Math.floor((z + radius - g.z0) / cell))
      for (let k = k0; k <= k1; k++) {
        const near = Math.max(g.z0 + k * cell, Math.min(z, g.z0 + (k + 1) * cell)) - z
        for (let i = i0; i <= i1; i++) {
          const across = Math.max(g.x0 + i * cell, Math.min(x, g.x0 + (i + 1) * cell)) - x
          if (across * across + near * near <= radius * radius && visit(g, i, k)) return true
        }
      }
    }
    return false
  }

  // Is an upright cylinder (centre line through x, z; from y0 up to y1) clear of everything solid?
  // Resting exactly on a surface is clear of it: `floor` and this agree to the last bit on where a
  // surface is, so a body put down on a floor fits there.
  function fits(x, y0, y1, z, radius) {
    return !columns(x, z, radius, (g, i, k) => {
      if (y1 <= g.y0 || y0 >= g.y1) return false
      const j0 = Math.max(0, Math.floor((y0 - g.y0) / cell)), j1 = Math.min(g.ny - 1, Math.floor((y1 - g.y0) / cell))
      for (let j = j1; j >= j0; j--) {
        const value = g.cells[(j * g.nz + k) * g.nx + i]
        if (value && g.y0 + j * cell + (value === FULL ? cell : (value - FLOOR) / STEPS * cell) > y0) return true
      }
      return false
    })
  }

  // The highest surface under a circle that is at or below `y` and no more than `depth` beneath it:
  // what feet coming down from y would meet first. -Infinity if there is nothing there. A column in
  // which something rises above y is not floor (it is in the way, which is `fits`' business).
  function floor(x, z, y, depth, radius) {
    let best = -Infinity
    columns(x, z, radius, (g, i, k) => {
      if (y < g.y0 || y - depth >= g.y1) return false
      const j1 = Math.min(g.ny - 1, Math.floor((y - g.y0) / cell)), j0 = Math.max(0, Math.floor((y - depth - g.y0) / cell))
      for (let j = j1; j >= j0; j--) {
        const value = g.cells[(j * g.nz + k) * g.nx + i]
        if (!value) continue
        const top = g.y0 + j * cell + (value === FULL ? cell : (value - FLOOR) / STEPS * cell)
        if (top <= y && top >= y - depth && top > best) best = top
        break
      }
      return false
    })
    return best
  }

  return {
    cell, grids, topAt, fits, floor,
    bytes: grids.reduce((sum, g) => sum + g.cells.length, 0)
  }
}
