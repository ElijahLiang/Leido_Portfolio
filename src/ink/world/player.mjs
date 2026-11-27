// The astronaut's rules: walking on an island, jetting between islands, landing, falling.
// It reads where the islands are from the scene's `terrain` and `world.land`, and writes the
// astronaut's pose into `world.actor` for the scene to draw. No rendering or input lives here,
// so the rules can be run headless.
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
const LOST = 26; // this far below the lowest island counts as fallen

const byId = Object.fromEntries(isles.map(isle => [isle.id, isle]));
const lowest = Math.min(...isles.map(isle => isle.at[1] - terrain.depth(isle)));
const turnToward = (from, to, amount) => {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + delta * Math.min(1, amount);
};

export function createPlayer(world, startId = 'home') {
  const actor = world.actor;
  const top = id => world.land[id].top;
  const state = {
    on: null, // the island stood on, or null in the air
    last: startId, // the last island stood on: where a fall leads back to
    rel: [0, 0], // position on that island, relative to its centre
    v: [0, 0, 0],
    fuel: 1,
    burning: false,
    flight: null, // an automatic flight to another island
    goal: null, // a point on this island being walked to
    stride: 0,
    squash: { x: 1, v: 0 }
  };

  // keep a point on an island's top clear of its edge and its landmarks
  function settle(isle, rel) {
    for (const [bx, bz, br] of isle.blocks) {
      const dx = rel[0] - bx, dz = rel[1] - bz, d = Math.hypot(dx, dz), keep = br + BODY;
      if (d < keep) {
        const k = d > 1e-4 ? keep / d : 0;
        rel[0] = d > 1e-4 ? bx + dx * k : bx + keep;
        rel[1] = d > 1e-4 ? bz + dz * k : bz;
      }
    }
    const d = Math.hypot(rel[0], rel[1]), limit = terrain.walkRadius(isle);
    if (d > limit) {
      rel[0] *= limit / d;
      rel[1] *= limit / d;
    }
    return rel;
  }

  function land(id, events) {
    const isle = byId[id];
    state.on = state.last = id;
    state.rel = settle(isle, [actor.p[0] - isle.at[0], actor.p[2] - isle.at[2]]);
    state.v = [0, 0, 0];
    state.flight = null;
    state.burning = false;
    state.squash.v = -5.5;
    world.dip?.(id);
    events?.push({ type: 'land', id });
  }

  function place(id) {
    const isle = byId[id];
    actor.p = [isle.at[0] + isle.spawn[0], top(id), isle.at[2] + isle.spawn[1]];
    actor.face = Math.atan2(isle.spawn[0], isle.spawn[1]); // back to the landmark, facing out
    actor.lean = 0;
    state.fuel = 1;
    state.goal = null;
    land(id);
  }

  // a scripted flight to a point on another island (or a walk, if it is this one)
  function flyTo(id, rel) {
    const isle = byId[id];
    if (!isle) return;
    const to = settle(isle, rel ? [...rel] : [...isle.spawn]);
    if (state.on === id) {
      state.goal = to;
      return;
    }
    launch({ id, end: () => [isle.at[0] + to[0], top(id), isle.at[2] + to[1]] }, terrain.flight.lift, terrain.flight.bow);
  }

  // a scripted flight through a point in the air (a star), then on to the island last stood on
  function flyThrough(point) {
    launch({ id: null, next: state.last, end: () => point }, 0.3, 0.04);
  }

  function launch(flight, lift, bow) {
    const end = flight.end(), span = Math.hypot(end[0] - actor.p[0], end[1] - actor.p[1], end[2] - actor.p[2]);
    state.flight = { ...flight, from: [...actor.p], t: 0, time: Math.max(0.7, Math.min(3.4, span / 9.5)), arc: lift + span * bow };
    state.on = null;
    state.goal = null;
    state.squash.v = 4;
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

    if (state.flight) {
      const flight = state.flight;
      flight.t += dt;
      const u = Math.min(1, flight.t / flight.time), e = u * u * (3 - 2 * u);
      const end = flight.end();
      const next = [
        flight.from[0] + (end[0] - flight.from[0]) * e,
        flight.from[1] + (end[1] - flight.from[1]) * e + flight.arc * Math.sin(Math.PI * u),
        flight.from[2] + (end[2] - flight.from[2]) * e
      ];
      if (dt > 0) state.v = next.map((value, i) => (value - actor.p[i]) / dt);
      actor.p = next;
      actor.face = turnToward(actor.face, Math.atan2(end[0] - flight.from[0], end[2] - flight.from[2]), dt * 9);
      actor.lean = 0.45 * Math.sin(Math.PI * u);
      state.burning = !flight.id || u < 0.82;
      if (u >= 1) {
        if (flight.id) land(flight.id, events);
        else flyTo(flight.next);
      }
    } else if (state.on) {
      const isle = byId[state.on];
      if (manual) state.goal = null;
      else if (state.goal) {
        const dx = state.goal[0] - state.rel[0], dz = state.goal[1] - state.rel[1], d = Math.hypot(dx, dz);
        if (d < 0.08) state.goal = null;
        else dir = [dx / d * Math.min(1, d * 3), dz / d * Math.min(1, d * 3)];
      }
      const before = [...state.rel];
      state.rel[0] += dir[0] * WALK * dt;
      state.rel[1] += dir[1] * WALK * dt;
      settle(isle, state.rel);
      const moved = Math.hypot(state.rel[0] - before[0], state.rel[1] - before[1]);
      // walking into something that will not give way: stop trying
      if (state.goal && moved < WALK * dt * 0.2) state.goal = null;
      const pace = Math.hypot(dir[0], dir[1]);
      if (pace > 0.05) {
        actor.face = turnToward(actor.face, Math.atan2(dir[0], dir[1]), dt * 12);
        state.stride += dt * 11 * pace;
      } else state.stride = 0;
      actor.lean = 0;
      actor.p = [isle.at[0] + state.rel[0], top(state.on) + 0.07 * Math.abs(Math.sin(state.stride)), isle.at[2] + state.rel[1]];
      state.fuel = Math.min(1, state.fuel + dt * REFILL);
      state.burning = false;
      if (input.jet && state.fuel > 0.12) {
        state.on = null;
        state.v = [dir[0] * WALK, JUMP, dir[1] * WALK];
        state.squash.v = 5;
        events.push({ type: 'takeoff' });
      }
    } else {
      state.burning = input.jet && state.fuel > 0;
      if (state.burning) state.fuel = Math.max(0, state.fuel - dt / BURN);
      else state.fuel = Math.min(1, state.fuel + dt * 0.12);
      state.v[1] = Math.max(-FALL, Math.min(RISE, state.v[1] + ((state.burning ? THRUST : 0) - GRAVITY) * dt));
      const grip = 1 - Math.exp(-dt * 5);
      state.v[0] += (dir[0] * FLY - state.v[0]) * grip;
      state.v[2] += (dir[1] * FLY - state.v[2]) * grip;
      const was = actor.p[1];
      const p = actor.p.map((value, i) => value + state.v[i] * dt);
      for (const isle of isles) {
        const dx = p[0] - isle.at[0], dz = p[2] - isle.at[2], d = Math.hypot(dx, dz), y = top(isle.id);
        // coming down onto the top — with a little grace for a foot that just misses the rim
        if (state.v[1] <= 0 && d < terrain.walkRadius(isle) + 0.4 && was >= y - 0.45 && p[1] <= y) {
          actor.p = [p[0], y, p[2]];
          land(isle.id, events);
          break;
        }
        // the rock underneath is solid: slide round it
        if (p[1] < y - 0.05) {
          const keep = terrain.bodyRadius(isle, p[1]) + BODY;
          if (keep > BODY && d < keep) {
            const k = d > 1e-4 ? keep / d : 0;
            p[0] = d > 1e-4 ? isle.at[0] + dx * k : isle.at[0] + keep;
            p[2] = d > 1e-4 ? isle.at[2] + dz * k : isle.at[2];
          }
        }
      }
      if (!state.on) {
        actor.p = p;
        const speed = Math.hypot(state.v[0], state.v[2]);
        if (speed > 0.4) actor.face = turnToward(actor.face, Math.atan2(state.v[0], state.v[2]), dt * 8);
        actor.lean += (Math.min(0.42, speed * 0.07) - actor.lean) * Math.min(1, dt * 8);
        if (p[1] < lowest - LOST) {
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
