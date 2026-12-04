// The homepage pad as pure maths: no DOM and no import.meta, so scripts/check-home.mjs can test it
// in Node. Home.jsx measures the screen and the scroll position and feeds the numbers in.
import { STOP_IDS } from './route.js';

export const STOP_COUNT = STOP_IDS.length;
export const TURN_MS = 560; // one page
export const JUMP_MS = 700; // two or more pages at once

export const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => t * t * (3 - 2 * t);
export const easeInOutCubic = t => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// Phones, and tablets held upright, get the stacked phone layout.
export const isPhone = (w, h) => w <= 760 || w / h <= 3 / 4;

// How far down the pad the page is, in stops: 2.5 is halfway from stop 2 to stop 3.
// `tops` are the stop markers' offsetTops.
export function progressAt(y, tops) {
  if (!tops.length || y <= tops[0]) return 0;
  for (let k = 0; k < tops.length - 1; k++) if (y < tops[k + 1]) return k + (y - tops[k]) / Math.max(1, tops[k + 1] - tops[k]);
  return tops.length - 1;
}
export const stopAt = p => clamp(Math.round(p), 0, STOP_COUNT - 1);

// What one sheet of the pad is doing at progress p. A poster covers the stops start … start + len - 1.
//   below: parked off-screen under the pad    in: next, under the sheet being torn off
//   on: the top sheet                         out: being torn off upwards
//   gone: parked above the screen
// `y` is the sheet's offset in % of its own height and `rot` its tilt in degrees while it tears.
// `in` and `out` run 0 → 1 as the sheet is uncovered and torn away; `q` runs 0 → 1 across a long poster.
export function sheetState(p, start, len = 1) {
  const end = start + len - 1;
  if (p < start - 1) return { state: 'below', y: 100, in: 0, out: 0, q: 0, rot: 0 };
  if (p < start) return { state: 'in', y: 0, in: p - start + 1, out: 0, q: 0, rot: 0 };
  if (p <= end) return { state: 'on', y: 0, in: 1, out: 0, q: len > 1 ? (p - start) / (len - 1) : 0, rot: 0 };
  if (p < end + 1) {
    const out = p - end;
    return { state: 'out', y: -100 * out, in: 1, out, q: 1, rot: -2.5 * out };
  }
  return { state: 'gone', y: -100, in: 1, out: 1, q: 1, rot: 0 };
}

// ---------- the stencil cover ----------

// "Leido" in Instrument Serif is 1.856 em wide: the guess used until the real width is measured.
export const NAME_EM = 1.856;

// "Leido" cut out of the cover at font size F, with the little planet as its full stop.
// `len` is the measured width of the word (SVG getComputedTextLength); without it, NAME_EM is used.
export function coverMetrics(W, H, len) {
  const phone = isPhone(W, H);
  const F = phone ? Math.min(.37 * W, (W - 32) / 2.3) : Math.min(.40 * W, .62 * H);
  const x = phone ? 16 : .032 * W;
  const base = (phone ? 92 : 56) + .8 * F; // the text baseline
  const r = .022 * F; // the cut is the glyph grown by r
  const ring = 3.5; // the ink ring round each hole
  const width = len > 0 ? len : NAME_EM * F;
  const name = { left: x - r - ring, top: base - .77 * F - r - ring, right: x + width + r + ring, bottom: base + .02 * F + r + ring };
  const d = .30 * F;
  return {
    phone, W, H, F, x, base, r, ring, len: width,
    shadow: { dx: Math.max(3, .018 * F), dy: Math.max(3.5, .022 * F) },
    name: { ...name, width: name.right - name.left, height: name.bottom - name.top },
    dot: { cx: x + width + r + .6 * d, cy: base - d / 2, d },
    tabs: coverTabs(W, H),
  };
}

// The index tabs along the cover's bottom edge. `height` is what --tabs-h holds; on phones the tabs
// stand `bottom` px (plus the safe area) above the screen's foot.
export function coverTabs(W, H) {
  if (!isPhone(W, H)) {
    const height = clamp(.086 * H, 64, 80);
    return { phone: false, cols: 9, rows: 1, rowH: height, gap: 8, bottom: 0, height };
  }
  const cols = W >= 600 ? 3 : 2, rows = Math.ceil(9 / cols);
  const rowH = H >= 740 ? 48 : 44, gap = H < 700 ? 6 : 8;
  return { phone: true, cols, rows, rowH, gap, bottom: 12, height: rows * rowH + (rows - 1) * gap };
}

// The No.01 key-art panel that shows through the cut letters: it always holds the name box with room
// to spare (12px or more, after the panel's own hand-cut insets).
export function panelRect(W, H, metrics) {
  const { name } = metrics;
  const rect = metrics.phone
    ? { left: -8, top: 64, right: W + 8, bottom: 64 + .5625 * W }
    : { left: -20, top: name.top - 40, right: name.right + 48, bottom: name.bottom + 32 };
  return { ...rect, width: rect.right - rect.left, height: rect.bottom - rect.top };
}

// ---------- the planet dial ----------

// The page dial in the bottom-right corner. `safeBottom` is env(safe-area-inset-bottom) in px.
export function dialGeometry(W, H, safeBottom = 0) {
  const phone = isPhone(W, H);
  const d = phone ? 56 : 92, margin = phone ? 12 : 26;
  return { phone, d, cx: W - margin - d / 2, cy: H - margin - d / 2 - (phone ? safeBottom : 0) };
}

// The corner round the dial that no poster text or control may touch.
export function dialZone(W, H, safeBottom = 0) {
  return isPhone(W, H)
    ? { left: W - 84, top: H - 128 - safeBottom, right: W, bottom: H }
    : { left: W - 150, top: H - 210, right: W, bottom: H };
}

// The little planet at progress p: the cover's full stop at p = 0, rolled into the dial by p = 1,
// turning once over the whole pad. The planet box is drawn at `box` px and only ever scaled down.
export function planetAt(p, metrics, dial) {
  const t = smooth(clamp(p, 0, 1));
  const from = metrics.dot;
  const d = lerp(from.d, dial.d, t);
  const box = Math.max(from.d, dial.d);
  return {
    t,
    cx: lerp(from.cx, dial.cx, t),
    cy: lerp(from.cy, dial.cy, t),
    d,
    box,
    scale: d / box,
    spin: -p * 360 / STOP_COUNT - 8, // degrees
    walker: lerp(clamp(from.d / 150, .45, 1.2), metrics.phone ? .42 : .6, t),
  };
}

// ---------- the torn bottom edges ----------

// Each sheet's bottom edge has its own cut. Depths are how far the cut bites up from the bottom, in px.
const KINDS = {
  deckle: { min: 4, max: 18, points: 41 }, // hand-torn: random depths
  meander: { depth: 18, period: 48 }, // square teeth, half up and half down
  scallop: { radius: 28 }, // a row of round bumps
  wave: { amp: 10, period: 90, step: 9 }, // a sine
  zigzag: { depth: 16, period: 28 },
  steps: { depths: [0, 8, 16], period: 60 }, // a staircase
  stamp: { radius: 9, period: 26 }, // a postage stamp's perforation
};

// Each poster's edge, by poster id.
export const EDGES = {
  cover: { kind: 'deckle' },
  'music-elf': { kind: 'meander' },
  'sky-studio': { kind: 'scallop' },
  'lost-light': { kind: 'deckle', min: 6, max: 22 },
  'tide-echo': { kind: 'wave' },
  rhythm: { kind: 'zigzag' },
  research: { kind: 'deckle', min: 2, max: 7, step: 10 }, // fine, like a notebook page
  museum: { kind: 'steps' },
  about: { kind: 'scallop', radius: 14 },
  contact: { kind: 'stamp' },
};

// A seeded random source, so each sheet keeps its own cut on every resize.
function random(seed) {
  let s = Math.abs(Math.floor(seed * 7919)) % 233280;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

// A semicircle as 7 points from left to right; `sign` 1 bites up into the paper, -1 bulges down.
const half = (cx, radius, sign) => Array.from({ length: 7 }, (_, j) => {
  const a = Math.PI * j / 6;
  return [cx - radius * Math.cos(a), sign > 0 ? radius * Math.sin(a) : radius - radius * Math.sin(a)];
});

// Square or sloped repeats: `level(k)` is the depth of the k-th segment of width `w`.
function squares(W, w, phase, level, sloped) {
  const points = [];
  for (let k = Math.floor(phase / w) - 1, x = k * w - phase; x <= W + w; k++, x += w) {
    if (sloped) points.push([x, level(k)]);
    else points.push([x, level(k - 1)], [x, level(k)]);
  }
  return points;
}

const SHAPES = {
  deckle(W, o, rand) {
    const n = o.step ? Math.max(20, Math.ceil(W / o.step)) : o.points - 1;
    return Array.from({ length: n + 1 }, (_, i) => [i * W / n, o.min + rand() * (o.max - o.min)]);
  },
  meander: (W, o, rand) => squares(W, o.period / 2, rand() * o.period, k => (((k % 2) + 2) % 2 ? o.depth : 0)),
  steps: (W, o, rand) => squares(W, o.period / o.depths.length, rand() * o.period, k => o.depths[((k % o.depths.length) + o.depths.length) % o.depths.length]),
  zigzag: (W, o, rand) => squares(W, o.period / 2, rand() * o.period, k => (((k % 2) + 2) % 2 ? o.depth : 0), true),
  wave(W, o, rand) {
    const phase = rand() * o.period, points = [];
    for (let x = 0; x < W + o.step; x += o.step) points.push([x, o.amp * (1 + Math.sin(2 * Math.PI * (x + phase) / o.period))]);
    return points;
  },
  scallop(W, o, rand) {
    const w = 2 * o.radius, phase = rand() * w, points = [];
    for (let cx = -phase - o.radius; cx - o.radius <= W; cx += w) points.push(...half(cx, o.radius, -1));
    return points;
  },
  stamp(W, o, rand) {
    const phase = rand() * o.period, points = [];
    for (let cx = -phase - o.period; cx - o.radius <= W + o.period; cx += o.period) points.push(...half(cx, o.radius, 1));
    return points;
  },
};

// Keep a left-to-right outline inside 0 … W, cutting its first and last segments at the edges.
function clipToWidth(points, W) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const [x, d] = points[i], prev = points[i - 1];
    const at = edge => [edge, prev[1] + (d - prev[1]) * (edge - prev[0]) / (x - prev[0])];
    if (prev && prev[0] < 0 && x > 0) out.push(at(0));
    if (x >= 0 && x <= W) out.push([x, d]);
    if (prev && prev[0] < W && x > W) { out.push(at(W)); break; }
  }
  return out;
}

// The clip-path for a sheet `width` px wide whose bottom edge is cut in `kind`: a kind name
// ('deckle', 'scallop' …), a poster id ('lost-light' …) or an object { kind, ...sizes }.
// x is in px; y counts up from the bottom, so the same polygon fits a box of any height.
export function edgePolygon(kind, seed = 1, width = 1440) {
  const given = typeof kind === 'string' ? (EDGES[kind] ?? { kind }) : kind;
  const options = { ...KINDS[given.kind], ...given };
  const shape = SHAPES[options.kind];
  if (!shape) throw new Error(`edgePolygon: unknown edge kind ${options.kind}`);
  const W = Math.max(1, width);
  const px = n => `${+n.toFixed(1)}px`;
  const bottom = [];
  for (const [x, d] of clipToWidth(shape(W, options, random(seed)), W).reverse()) {
    const point = `${px(x)} calc(100% - ${px(Math.max(0, d))})`;
    if (point !== bottom[bottom.length - 1]) bottom.push(point);
  }
  return `polygon(0px 0px, ${px(W)} 0px, ${bottom.join(', ')})`;
}

// ---------- the wheel ----------

// Mouse wheels and trackpads turn one page per gesture. push(dy, now) takes each wheel event's
// deltaY in px and its time in ms, and returns +1 or -1 when the page should turn, else 0.
// After a turn the wheel is locked while the rest of the gesture (and a trackpad's glide) arrives.
// A separate gesture during the lock is kept for one turn, handed out by flush(now), which
// Home.jsx calls whenever a turn has finished (also after an instant one).
export function wheelStepper({ threshold = 50, idle = 200, lock = 650, gap = 120, cap = 1400, queueMin = 25 } = {}) {
  let acc, last, stepAt, until, queued, fresh, pending, peak, stepped, settled;
  const reset = () => {
    acc = 0; last = -Infinity; stepAt = -Infinity; until = -Infinity;
    queued = 0; fresh = false; pending = 0; peak = 0; stepped = false; settled = true;
  };
  const step = (direction, now) => {
    acc = 0; queued = 0; fresh = false; pending = 0;
    stepAt = now; until = now + lock; stepped = true; settled = false;
    return direction;
  };
  reset();
  return {
    push(dy, now) {
      if (!dy) return 0;
      const pause = now - last, size = Math.abs(dy);
      last = now;
      // A pause of `gap` or more starts a new gesture.
      if (pause >= gap) { peak = 0; stepped = false; }
      peak = Math.max(peak, size);
      if (now < until) {
        // Locked. A steady stream keeps the lock on, up to `cap` after the turn.
        if (pause < gap) until = Math.min(Math.max(until, now + gap), stepAt + cap);
        else { fresh = true; pending = 0; }
        if (!fresh) return 0;
        pending += dy;
        if (Math.abs(pending) < queueMin) return 0;
        // Once the last turn has finished, a new gesture turns the page at once; before that it waits.
        if (settled) return step(Math.sign(pending), now);
        if (!queued) queued = Math.sign(pending);
        return 0;
      }
      // The fading glide of a gesture that already turned a page never turns another.
      if (stepped && size < peak * .5) return 0;
      if (pause > idle || Math.sign(dy) !== Math.sign(acc)) acc = 0;
      acc += dy;
      return Math.abs(acc) >= threshold ? step(Math.sign(acc), now) : 0;
    },
    flush(now = last) {
      settled = true;
      const direction = queued;
      queued = 0;
      return direction ? step(direction, now) : 0;
    },
    reset,
  };
}
