// The pad's motion, handed to the browser's compositor.
//
// On every frame of a turn, draw() (Home.jsx) writes a transform on each sheet in play and the sheet's
// --in/--out/--q on each of its pieces, which home.css turns into translate, rotate and opacity; it
// also moves the planet, its spin, the flags and the walker. Every one of those values depends on the
// scroll position alone, so they can be worked out once, as keyframes against the scroll position, and
// given to the browser as animations on a ScrollTimeline. The browser runs those on its compositor
// thread, in step with the scrolling: a swipe moves the pad with no work on the main thread, however
// busy it is.
//
// sheetState is a straight line between two stops, and so is progressAt, so a sheet needs keyframes
// only at the stops. The pieces' CSS is straight lines too, apart from two clamps (a third and half of
// the way across a gap), so six samples per gap, read from the real CSS, give the same motion exactly.
// The planet eases once, from the cover to No.01, and is sampled finely there.
//
// Each animation is ranged in px of scroll, from the first stop where its element changes to the last.
// The stops are 100svh apart and stay put when a phone's toolbar comes and goes, while the page's
// scroll range does not.
import { clamp, planetAt, sheetState, smooth, STOP_COUNT } from './engine.js';

// ScrollTimeline is in Chrome 115+ and Safari 26+. Elsewhere draw() keeps doing everything.
export const canBake = () => typeof window.ScrollTimeline === 'function' && typeof Element.prototype.animate === 'function';

const round = (value, places) => Math.round(value * 10 ** places) / 10 ** places;
const px = y => `${round(y, 2)}px`;
const SUB = 6; // samples per gap between two stops: the clamps fall on 1/3 and 1/2
const ROLL = 48; // samples of the planet's roll from the cover to No.01

// The scroll position at progress p (in stops), where tops are the stops' scroll positions.
export function yAt(p, tops) {
  const last = tops.length - 1;
  if (p <= 0) return tops[0];
  if (p >= last) return tops[last];
  const k = Math.floor(p);
  return tops[k] + (p - k) * (tops[k + 1] - tops[k]);
}

// One animation on the scroll timeline. `frames` are [scrollY, keyframe] pairs in order; two at the
// same scrollY make a jump. Before the first and after the last, the end keyframes hold.
function onScroll(el, frames, timeline) {
  const y0 = frames[0][0], y1 = frames[frames.length - 1][0];
  if (!(y1 > y0)) return null;
  const keyframes = frames.map(([y, keyframe]) => ({ ...keyframe, offset: clamp((y - y0) / (y1 - y0), 0, 1) }));
  // The range has to be given as strings: Chrome ignores CSS.px() here.
  const animation = el.animate(keyframes, { timeline, rangeStart: px(y0), rangeEnd: px(y1), fill: 'both', easing: 'linear' });
  // A browser that leaves the range out would spread the keyframes over the whole page. Where the
  // range reads back as anything but these px, give up (Home.jsx goes back to draw()); where it does
  // not read back at all, Home.jsx checks the motion against the scroll position on landing.
  const start = animation.rangeStart;
  if (start != null) {
    const value = typeof start === 'string' ? parseFloat(start) : start.offset?.value;
    const unit = typeof start === 'string' ? (start.trim().endsWith('px') ? 'px' : start) : start.offset?.unit;
    if (unit !== 'px' || !(Math.abs(value - round(y0, 2)) < .01)) {
      animation.cancel();
      throw new Error('this browser does not range scroll animations in px');
    }
  }
  animation.range = [y0, y1]; // for the check on landing
  return animation;
}

// Keyframes that are all the same make no animation.
const moves = frames => frames.some(([, keyframe]) => Object.keys(keyframe).some(key => keyframe[key] !== frames[0][1][key]));

// ---------- the sheets ----------

const sheetTransform = s => `translate(0, ${round(s.y, 3)}%) rotate(${round(s.rot, 3)}deg)`;

// A sheet changes from the stop before its first (where it jumps from parked below to lying under
// the top sheet) to the stop after its last (where, torn away, it jumps to parked above). Every stop
// in between is a corner of the line, so each gets a keyframe; a jump gets two.
export function sheetAnimation(el, poster, tops, timeline) {
  const last = tops.length - 1;
  const lo = Math.max(0, poster.start - 1), hi = Math.min(last, poster.start + poster.len);
  const frames = [];
  for (let k = lo; k <= hi; k++) {
    const before = sheetTransform(sheetState(k - 1e-9, poster.start, poster.len));
    const at = sheetTransform(sheetState(k, poster.start, poster.len));
    // The jump onto the first stop (parked below → lying under the top sheet) is made a pixel early:
    // resting on that stop must find the sheet lying ready, drawn, and the browser's progress there
    // can fall a hair either side of a jump placed on the stop itself. (Before a range the first
    // keyframe holds; it stands alone, two pixels early.) The page never scrolls above stop 0, so
    // nothing jumps there: No.01 lies under the cover from the start, its art showing through the name.
    if (before !== at && k > 0 && k === lo) frames.push([tops[k] - 2, { transform: before }], [tops[k] - 1, { transform: before }], [tops[k] - 1, { transform: at }]);
    else if (before !== at && k > 0) frames.push([tops[k], { transform: before }]);
    frames.push([tops[k], { transform: at }]);
  }
  return moves(frames) ? onScroll(el, frames, timeline) : null;
}

// ---------- the pieces ----------

const PROPS = ['translate', 'rotate', 'opacity'];

// What home.css makes of each piece at the given --in/--out/--q, read off a childless copy of it that
// stands right beside it (the same rules match) with its own animations off (the CSS settle holds
// `rotate` on a landed sheet, and the real piece may already be baked).
function sample(piece, points) {
  const probe = piece.cloneNode(false);
  probe.removeAttribute('id');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.setProperty('animation', 'none', 'important');
  probe.style.setProperty('transition', 'none', 'important');
  probe.style.setProperty('visibility', 'hidden', 'important');
  piece.after(probe);
  try {
    const style = getComputedStyle(probe);
    return points.map(s => {
      probe.style.setProperty('--in', s.in);
      probe.style.setProperty('--out', s.out);
      probe.style.setProperty('--q', s.q);
      return Object.fromEntries(PROPS.map(name => [name, style.getPropertyValue(name)]));
    });
  } finally { probe.remove(); }
}

// The pieces of one sheet change over the same stops as the sheet itself.
export function pieceAnimations(pieces, poster, tops, timeline) {
  const last = tops.length - 1;
  const lo = Math.max(0, poster.start - 1), hi = Math.min(last, poster.start + poster.len);
  if (hi <= lo) return [];
  const ps = [];
  for (let j = 0; j <= (hi - lo) * SUB; j++) ps.push(lo + j / SUB);
  const states = ps.map(p => sheetState(p, poster.start, poster.len));
  const out = [];
  for (const piece of pieces) {
    const values = sample(piece, states);
    const changing = PROPS.filter(name => values.some(v => v[name] !== values[0][name]));
    if (!changing.length) continue;
    const frames = values.map((v, j) => [yAt(ps[j], tops), Object.fromEntries(changing.map(name => [name, v[name]]))]);
    const animation = onScroll(piece, frames, timeline);
    if (animation) out.push(animation);
  }
  return out;
}

// The flick a sheet's lifted pieces give as it comes to rest (home.css's ps-lift-settle). On a baked
// sheet the pieces' `rotate` comes from their scroll animation, which a CSS animation cannot override,
// so the flick is played as an animation of its own, made after (and so on top of) that one.
const SETTLE = [{ rotate: 'x -14deg' }, { rotate: 'x 5deg', offset: .55 }, { rotate: 'x 0deg' }];
export function flick(sheet) {
  for (const lift of sheet.querySelectorAll('.lift')) {
    const li = parseFloat(getComputedStyle(lift).getPropertyValue('--li')) || 0;
    lift.animate(SETTLE, { duration: 420, delay: li * 60, easing: 'cubic-bezier(.34, 1.56, .64, 1)', fill: 'backwards' });
  }
}

// ---------- the planet, its spin, the flags and the walker ----------

// The flags come out once smooth(p) passes .75: that p, so the sampling has a keyframe on the corner.
const FLAGS_FROM = (() => { let a = 0, b = 1; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (smooth(m) < .75) a = m; else b = m; } return (a + b) / 2; })();

export function planetAnimations({ planet, spin, flags, walker }, tops, metrics, timeline) {
  const out = [];
  const add = animation => animation && out.push(animation);
  if (tops.length < 2) return out;
  // The roll from the cover to No.01 (p 0 → 1), after which the planet sits in the dial.
  const ps = Array.from({ length: ROLL + 1 }, (_, j) => j / ROLL).concat(FLAGS_FROM).sort((a, b) => a - b);
  const rolls = ps.map(p => [yAt(p, tops), planetAt(p, metrics, metrics.dial)]);
  add(onScroll(planet, rolls.map(([y, pl]) => [y, { transform: `translate(${round(pl.cx - pl.box / 2, 2)}px, ${round(pl.cy - pl.box / 2, 2)}px) scale(${round(pl.scale, 5)})` }]), timeline));
  add(onScroll(flags, rolls.map(([y, pl]) => [y, { opacity: round(clamp((pl.t - .75) * 4, 0, 1), 4) }]), timeline));
  add(onScroll(walker, rolls.map(([y, pl]) => [y, { transform: `translate(${round(pl.cx - 48, 2)}px, ${round(pl.cy - pl.d / 2 - 108 + 7 * pl.walker, 2)}px) scale(${round(pl.walker, 4)})` }]), timeline));
  // One turn over the whole pad, evenly: a keyframe on every stop.
  add(onScroll(spin, tops.map((y, k) => [y, { transform: `rotate(${round(-k * 360 / STOP_COUNT - 8, 3)}deg)` }]), timeline));
  return out;
}
