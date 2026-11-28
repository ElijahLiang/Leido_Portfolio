// The astronaut's rules: walking, jetting, landing, falling, and the flights it makes by itself.
// What is solid comes from the world's own sculpture (`world.solid`, see solid.mjs): whatever can be seen
// can be stood on and cannot be passed through — the ground, a roof, a treetop, a dragon's rib.
// It writes the astronaut's pose into `world.actor` for the scene to draw. No rendering or input
// lives here, so the rules can be run headless.
import { isles, terrain } from '../scenes/islands.mjs';

const WALK = 3.9; // units per second on the ground
const FLY = 9.5; // horizontal speed in the air
const GRAVITY = 10;
const THRUST = 22; // upward acceleration while the jet burns
const RISE = 6.2; // fastest climb
const FALL = 8.5; // fastest drop
const JUMP = 4.6; // upward speed leaving the ground
const BURN = 3.4; // seconds of jet in a full tank
const REFILL = 1.1; // tanks per second on the ground
const BODY = 0.2; // the astronaut's radius
const TALL = 0.95; // and its height
const STEP = 0.36; // the tallest thing walked up onto: a kerb, a plinth, a stair
const DROP = 0.5; // the deepest step down taken at a walk; past that is an edge, and edges are not walked off
const GRACE = 0.4; // a foot that comes in just under a ledge is helped up onto it
const PIECE = 0.06; // motion is taken in pieces no longer than this (half a cell of the solid grid), so nothing thin is stepped through
const SKY = 2.4; // this much open air above a spot makes it one a flight can come down on
const LOST = 26; // this far below the lowest island counts as fallen

const byId = Object.fromEntries(isles.map(isle => [isle.id, isle]));
const lowest = Math.min(...isles.map(isle => isle.at[1] - terrain.depth(isle)));
const turnToward = (from, to, amount) => {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + delta * Math.min(1, amount);
};
// a sideways move tried straight, then turned a little, then a lot, to either hand: how a body slides round what it meets
const TURNS = [0, 0.6, -0.6, 1.2, -1.2].map(a => [Math.cos(a), Math.sin(a)]);
// where to look for somewhere to stand near a point: the point itself, then rings going outward
const RINGS = [[0, 0]];
for (const d of [0.3, 0.6, 1, 1.5, 2.1, 2.8]) for (let k = 0; k < 8; k++) RINGS.push([Math.sin(k * Math.PI / 4 + d) * d, Math.cos(k * Math.PI / 4 + d) * d]);

export function createPlayer(world, startId = 'home') {
  const actor = world.actor;
  const solid = world.solid;
  const top = id => world.land[id].top;
  const state = {
    on: null, // the island stood on (whatever on it is underfoot), or null in the air
    last: startId, // the last island stood on: where a fall leads back to
    y: 0, // the height of the floor underfoot
    shown: 0, // the height the astronaut is drawn at, easing toward it: a kerb is a step and not a jump
    v: [0, 0, 0],
    fuel: 1,
    burning: false,
    flight: null, // a flight being made by itself
    goal: null, // a point [x, z] being walked to
    stride: 0,
    squash: { x: 1, v: 0 }
  };

  // is there room for the body with its feet at this height?
  const free = (x, y, z) => solid.fits(x, y, y + TALL, z, BODY);
  // somewhere to put the feet: a floor under the body, the middle of the body over it, room to stand
  const stands = (x, y, z) => y > -Infinity && solid.floor(x, z, y, 0.3, 0.07) > -Infinity && free(x, y, z);

  // Which island's scene a place belongs to: the one whose top it is over, or failing that the nearest.
  function isleAt(x, y, z) {
    let best = startId, least = Infinity;
    for (const isle of isles) {
      const out = Math.max(0, Math.hypot(x - isle.at[0], z - isle.at[2]) - isle.r), height = y - top(isle.id);
      const far = out * 3 + (height >= -0.6 ? height : 2 - height * 3);
      if (far < least) { least = far; best = isle.id; }
    }
    return best;
  }

  // Somewhere to stand at or near a point: on whatever is at that height first (a roof that was
  // pointed at), otherwise on whatever is below. `sky` asks for that much open air overhead.
  function findSpot(x, z, y, sky = 0) {
    for (const depth of [0.8, 16])
      for (const [dx, dz] of RINGS) {
        if (depth < 1 && Math.hypot(dx, dz) > 0.7) break;
        const px = x + dx, pz = z + dz, h = solid.floor(px, pz, y + 0.45, depth, BODY);
        if (stands(px, h, pz) && (!sky || solid.fits(px, h + TALL, h + TALL + sky, pz, BODY))) return [px, h, pz];
      }
    return null;
  }

  function land(events) {
    // come down with only the edge of a boot on something: shuffle in until the body is over it
    const [x, y, z] = actor.p;
    if (solid.floor(x, z, y, 0.3, 0.07) === -Infinity) {
      const firm = RINGS.slice(1, 9).map(([dx, dz]) => [x + dx * 0.6, solid.floor(x + dx * 0.6, z + dz * 0.6, y + STEP, STEP + 0.2, BODY), z + dz * 0.6]).find(p => stands(...p));
      if (firm) actor.p = firm;
    }
    state.on = state.last = isleAt(actor.p[0], actor.p[1], actor.p[2]);
    state.y = state.shown = actor.p[1];
    state.v = [0, 0, 0];
    state.flight = null;
    state.burning = false;
    state.squash.v = -5.5;
    world.dip?.(state.on);
    events?.push({ type: 'land', id: state.on });
  }

  function place(id) {
    const isle = byId[id], x = isle.at[0] + isle.spawn[0], z = isle.at[2] + isle.spawn[1];
    actor.p = findSpot(x, z, top(id)) ?? [x, top(id), z];
    actor.face = Math.atan2(isle.spawn[0], isle.spawn[1]); // back to the landmark, facing out
    actor.lean = 0;
    state.fuel = 1;
    state.goal = null;
    land();
  }

  // A flight made by itself to a point on an island: `rel` is [x, z] from its centre (its landing
  // spot if left out) and `height` how high up the point is (a roof that was tapped; the island's
  // top if left out). On the same level of the same island it is a walk instead.
  function flyTo(id, rel, height) {
    const isle = byId[id];
    if (!isle) return;
    const x = isle.at[0] + (rel ? rel[0] : isle.spawn[0]), z = isle.at[2] + (rel ? rel[1] : isle.spawn[1]), y = height ?? top(id);
    const want = findSpot(x, z, y) ?? [x, top(id), z];
    if (state.on && !state.flight && Math.abs(want[1] - state.y) < 0.12 && isleAt(...want) === state.on) {
      state.goal = [want[0], want[2]];
      return;
    }
    // come down where there is open sky, and walk the rest if that is not quite where was meant
    const down = findSpot(x, z, y, SKY) ?? want;
    const rest = Math.hypot(down[0] - want[0], down[2] - want[2]) > 0.15 && Math.abs(down[1] - want[1]) < 0.12 ? [want[0], want[2]] : null;
    launch({ lands: true, end: down, then: rest }, terrain.flight.lift, terrain.flight.bow);
  }

  // a flight through a point in the air (a star, a jellyfish), then on to the island last stood on
  function flyThrough(point) {
    launch({ lands: false, next: state.last, end: [...point] }, 0.3, 0.04);
  }

  // a point on a flight's path: an eased line from start to end, lifted by `arc` and bowed sideways by `bow` at the middle
  function along(flight, u) {
    const e = u * u * (3 - 2 * u), s = Math.sin(Math.PI * u), { from, end } = flight;
    const dx = end[0] - from[0], dz = end[2] - from[2], flat = Math.hypot(dx, dz) || 1;
    return [from[0] + dx * e + (dz / flat) * flight.bow * s, from[1] + (end[1] - from[1]) * e + flight.arc * s, from[2] + dz * e - (dx / flat) * flight.bow * s];
  }
  // how much of a path runs through something solid (in pieces), and how long the path is
  function survey(flight) {
    let blocked = 0, length = 0, before = flight.from;
    for (let i = 1, n = Math.max(8, Math.ceil(flight.span / 0.09)); i <= n; i++) {
      const p = along(flight, i / n);
      length += Math.hypot(p[0] - before[0], p[1] - before[1], p[2] - before[2]);
      if (i < n && !free(p[0], p[1], p[2])) blocked++;
      before = p;
    }
    return { blocked, length };
  }
  // Sets off, by the lowest and straightest path that passes through nothing: over what is in the
  // way if a higher arc clears it, round it if not.
  function launch(flight, lift, sag) {
    const from = [...actor.p], end = flight.end, span = Math.hypot(end[0] - from[0], end[1] - from[1], end[2] - from[2]);
    let best;
    search: for (const side of [0, 0.22, -0.22, 0.5, -0.5])
      for (const high of [1, 1.8, 3, 4.6, 6.5]) {
        const path = { ...flight, from, span, arc: (lift + span * sag) * high, bow: side * span };
        const { blocked, length } = survey(path);
        if (!best || blocked < best.blocked) best = { ...path, blocked, length };
        if (!blocked) break search;
      }
    state.flight = { ...best, t: 0, time: Math.max(0.7, Math.min(4.2, best.length / 9.5)) };
    state.on = null;
    state.goal = null;
    state.squash.v = 4;
  }

  // One piece of a walk: to (x, z) if there is floor there within a step up or down, room to stand, and it is not an edge.
  function walkTo(x, z) {
    const h = solid.floor(x, z, state.y + STEP, STEP + DROP, BODY);
    if (!stands(x, h, z)) return false;
    actor.p[0] = x;
    actor.p[2] = z;
    state.y = h;
    return true;
  }

  // If the body is somehow inside something (a bad start, a world that changed under it), lift it out.
  function rescue() {
    const [x, y, z] = actor.p;
    for (let up = 0.05; up < 6; up += 0.05)
      if (free(x, y + up, z)) { actor.p[1] = state.y = state.shown = y + up; return; }
    place(state.last);
  }

  function step(dt, input) {
    const events = [];
    const steer = Math.hypot(input.x, input.z);
    const manual = steer > 0.05 || input.jet;
    let dir = steer > 1 ? [input.x / steer, input.z / steer] : [input.x, input.z];

    if (state.flight && manual) {
      // taking the controls mid-flight: carry on from here under power
      state.flight = null;
      state.v[1] = Math.max(state.v[1], 0);
    }
    if (!state.flight && !free(actor.p[0], state.on ? state.y : actor.p[1], actor.p[2])) rescue();

    if (state.flight) {
      const flight = state.flight;
      flight.t += dt;
      const u = Math.min(1, flight.t / flight.time), next = along(flight, u);
      if (dt > 0) state.v = next.map((value, i) => (value - actor.p[i]) / dt);
      actor.p = next;
      const ahead = along(flight, Math.min(1, u + 0.05));
      if (Math.hypot(ahead[0] - next[0], ahead[2] - next[2]) > 0.02) actor.face = turnToward(actor.face, Math.atan2(ahead[0] - next[0], ahead[2] - next[2]), dt * 9);
      actor.lean = 0.45 * Math.sin(Math.PI * u);
      state.burning = !flight.lands || u < 0.82;
      if (u >= 1) {
        if (flight.lands) {
          actor.p = [...flight.end];
          land(events);
          state.goal = flight.then;
        } else flyTo(flight.next);
      }
    } else if (state.on) {
      if (manual) state.goal = null;
      else if (state.goal) {
        const dx = state.goal[0] - actor.p[0], dz = state.goal[1] - actor.p[2], d = Math.hypot(dx, dz);
        if (d < 0.08) state.goal = null;
        else dir = [dx / d * Math.min(1, d * 3), dz / d * Math.min(1, d * 3)];
      }
      const pace = Math.hypot(dir[0], dir[1]), want = WALK * dt * pace;
      let moved = 0;
      if (want > 0) {
        const pieces = Math.ceil(want / PIECE), length = want / pieces;
        for (let i = 0; i < pieces; i++) {
          const fx = dir[0] / pace * length, fz = dir[1] / pace * length;
          // straight on if it can; otherwise sliding along whatever is in the way
          const went = TURNS.find(([cos, sin]) => walkTo(actor.p[0] + (fx * cos - fz * sin) * cos, actor.p[2] + (fx * sin + fz * cos) * cos));
          if (!went) break;
          moved += length * went[0];
        }
      }
      // walking into something that will not give way: stop trying
      if (state.goal && moved < want * 0.2) state.goal = null;
      if (pace > 0.05) {
        actor.face = turnToward(actor.face, Math.atan2(dir[0], dir[1]), dt * 12);
        state.stride += dt * 11 * pace;
      } else state.stride = 0;
      actor.lean = 0;
      state.shown = state.y + (state.shown - state.y) * Math.exp(-dt * 22);
      actor.p[1] = state.shown + 0.07 * Math.abs(Math.sin(state.stride));
      state.fuel = Math.min(1, state.fuel + dt * REFILL);
      state.burning = false;
      if (input.jet && state.fuel > 0.12) {
        state.on = null;
        actor.p[1] = state.y;
        state.v = [dir[0] * WALK, JUMP, dir[1] * WALK];
        state.squash.v = 5;
        events.push({ type: 'takeoff' });
      } else if (solid.floor(actor.p[0], actor.p[2], state.y, 0.2, BODY) === -Infinity) {
        // nothing underfoot any more
        state.on = null;
        actor.p[1] = state.y;
      }
    } else {
      state.burning = input.jet && state.fuel > 0;
      if (state.burning) state.fuel = Math.max(0, state.fuel - dt / BURN);
      else state.fuel = Math.min(1, state.fuel + dt * 0.12);
      state.v[1] = Math.max(-FALL, Math.min(RISE, state.v[1] + ((state.burning ? THRUST : 0) - GRAVITY) * dt));
      const grip = 1 - Math.exp(-dt * 5);
      state.v[0] += (dir[0] * FLY - state.v[0]) * grip;
      state.v[2] += (dir[1] * FLY - state.v[2]) * grip;

      let [x, y, z] = actor.p, landed = false;
      const pieces = Math.max(1, Math.ceil(Math.hypot(...state.v) * dt / PIECE)), h = dt / pieces;
      for (let i = 0; i < pieces && !landed; i++) {
        const fx = state.v[0] * h, fz = state.v[2] * h;
        if (fx || fz) {
          if (free(x + fx, y, z + fz)) { x += fx; z += fz; }
          else {
            // coming in just under a ledge while not climbing: step up onto it
            const ledge = state.v[1] <= 0.5 ? solid.floor(x + fx, z + fz, y + GRACE, GRACE, BODY) : -Infinity;
            if (ledge > y && stands(x + fx, ledge, z + fz)) { x += fx; z += fz; y = ledge; landed = true; break; }
            // otherwise slide round it, or stop against it
            const way = TURNS.slice(1).find(([cos, sin]) => free(x + (fx * cos - fz * sin) * cos, y, z + (fx * sin + fz * cos) * cos));
            if (way) { x += (fx * way[0] - fz * way[1]) * way[0]; z += (fx * way[1] + fz * way[0]) * way[0]; }
            else state.v[0] = state.v[2] = 0;
          }
        }
        const fy = state.v[1] * h;
        if (fy > 0) {
          if (free(x, y + fy, z)) y += fy;
          else state.v[1] = 0; // a ceiling
        } else if (fy < 0) {
          // coming down onto whatever is there
          const floor = solid.floor(x, z, y, -fy, BODY);
          if (floor > -Infinity) { y = floor; landed = true; }
          else y += fy;
        }
      }
      actor.p = [x, y, z];
      if (landed) land(events);
      else {
        const speed = Math.hypot(state.v[0], state.v[2]);
        if (speed > 0.4) actor.face = turnToward(actor.face, Math.atan2(state.v[0], state.v[2]), dt * 8);
        actor.lean += (Math.min(0.42, speed * 0.07) - actor.lean) * Math.min(1, dt * 8);
        if (y < lowest - LOST) {
          place(state.last);
          events.push({ type: 'respawn', id: state.last });
        }
      }
    }

    // squash and stretch settles on a spring
    const squash = state.squash;
    for (let left = dt; left > 0; left -= 0.008) {
      const h = Math.min(0.008, left);
      squash.v += (260 * (1 - squash.x) - 2 * 0.38 * Math.sqrt(260) * squash.v) * h;
      squash.x += squash.v * h;
    }
    actor.squash = Math.max(0.6, Math.min(1.4, squash.x));
    actor.thrust += ((state.burning ? 1 : 0) - actor.thrust) * Math.min(1, dt * 14);
    return events;
  }

  place(startId);
  return { state, step, flyTo, flyThrough, place };
}
