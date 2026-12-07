// The homepage: a pad of full-bleed cut-paper posters, one work per screen. The page scroll only
// drives the sheets, which are fixed to the screen: each scroll, swipe or key tears the top sheet
// off upwards and uncovers the next one, already lying underneath. Eleven snap stops sit in an
// invisible track (No.01 owns two: its poster and its lyre). The pure maths lives in engine.js.
import { memo, startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { at } from '../base.js';
import SoundButton, { flipSound } from '../components/SoundButton';
import { ArtDefs, Astronaut } from '../game/Art';
import StageCard from '../game/StageCard';
import { play, setMuted, unlockAudio, wakeOnPress } from '../game/sfx';
import { markCleared, numberOfGame, readProgress } from '../progress.js';
import { posters, stops, STOP_COUNT, THEME, themeOf, works } from '../works.js';
import Contents from './Contents';
import Cover from './Cover';
import { clamp, coverMetrics, dialGeometry, easeInOutCubic, edgePolygon, JUMP_MS, panelRect, planetAt, progressAt, sheetState, stopAt, TURN_MS, wheelStepper } from './engine.js';
import { canBake, flick, pieceAnimations, planetAnimations, sheetAnimation } from './bake.js';
import { ClipDefs, PaperPlanet } from './paper';
import { POSTERS } from './posters';
import { resolveHash } from './route.js';
import '../game/ink.css';
import './home.css';

const SESSION = 'leido-home-session';
const FONT = '400 100px "Instrument Serif"';
const DIGIT_STOP = [1, 3, 4, 5, 6, 7, 8]; // keys 1-7 → No.01-07
const SWIPE = .18; // a drag this long (of the screen's height) turns the page, however slow

function readSession() {
  try {
    const stop = JSON.parse(sessionStorage.getItem(SESSION))?.stop;
    return Number.isInteger(stop) && stop >= 0 && stop < STOP_COUNT ? { stop } : null;
  } catch { return null; }
}
function saveSession(stop) {
  try { sessionStorage.setItem(SESSION, JSON.stringify({ stop })); } catch { /* fine without it */ }
}
const workOf = number => works.find(work => work.number === number);
const viewport = () => ({ W: window.innerWidth, H: window.innerHeight });
const round = (value, places) => Math.round(value * 10 ** places) / 10 ** places;
// How many stops a poster is from the current stop (0 while it is the current poster).
const distance = (k, poster) => (k < poster.start ? poster.start - k : Math.max(0, k - (poster.start + poster.len - 1)));
// Sheets more than two posters from the top of the pad are parked far off the screen (CSS), where
// content-visibility skips drawing them and their fonts. Nearer ones wait just off the edge, drawn
// and ready to be uncovered or to slide back. On the first render only the pair on screen is drawn;
// a sheet that has come near is drawn just after the pad lands (REST_MS), never in a turn.
const SHOWN = ['in', 'on', 'out'];
const farFrom = (states, reach = 2) => {
  const top = Math.max(0, states.findIndex(s => s.state !== 'gone'));
  return states.map((s, i) => !SHOWN.includes(s.state) && Math.abs(i - top) > reach);
};
const REST_MS = 250; // after the landing frame, while the new poster's pieces settle
const QUIET_MS = 1000; // still this long after a landing, the pad is being read: time for slow work
// The pieces that read a sheet's --in/--out/--q (home.css, and the lyre's in minigames.css). Each
// write restyles the piece and everything inside it, so the shade is a leaf of its own.
const MOVERS = '.pz-dim, .ly, .lift, .cv-kicker, .elf-b-head, .elf-moves li, .pl, .pl-controls, .pl-lyre';

// The drawings that never change with the stop are drawn once.
const Defs = memo(function Defs() { return <><ArtDefs /><ClipDefs /></>; });
const Walker = memo(Astronaut);
// One flag per stop around the planet; the current one is honey.
const Flags = memo(function Flags({ current }) {
  return <svg className="ps-flags" viewBox="-1000 -1000 2000 2000" overflow="visible">
    {stops.map(entry => <g key={entry.id} transform={`rotate(${entry.index * 360 / STOP_COUNT + 8})`} className={entry.index === current ? 'on' : undefined}>
      <path d="M0 -990V-1210" stroke="#3d2f2b" strokeWidth="22" strokeLinecap="round" />
      <path d="M0 -1210L120 -1170L0 -1130Z" fill={THEME[entry.poster.id].bg} stroke="#3d2f2b" strokeWidth="18" strokeLinejoin="round" />
    </g>)}
  </svg>;
});

export default function Home() {
  const rootRef = useRef(null);
  const [current, setCurrent] = useState(0);
  const [view, setView] = useState(viewport);
  const [safe, setSafe] = useState(0);
  const [fontsReady, setFontsReady] = useState(() => document.fonts?.check?.(FONT, 'Leido') ?? false);
  const [nameEm, setNameEm] = useState(0); // the measured width of "Leido", in em
  const [markShown, setMarkShown] = useState(false);
  const [contents, setContents] = useState(false);
  const [sheet, setSheet] = useState(null);
  // The stored mute reaches sfx.js before the first render, so the sound button never shows the wrong state.
  const [progress, setProgress] = useState(() => {
    const saved = readProgress();
    setMuted(saved.muted);
    return saved;
  });
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const [toast, setToast] = useState(null);
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const engine = useRef(null);
  const loaded = useRef(new Set());
  const currentRef = useRef(current);
  currentRef.current = current;
  // Where this visit starts: the hash if it asks for something, else this tab's last stop, else the cover.
  const initial = useRef(null);
  if (!initial.current) {
    const hash = resolveHash(window.location.hash);
    initial.current = { ...(hash ?? readSession() ?? { stop: 0 }), fromHash: Boolean(hash) };
  }
  // The stop the pad last came to rest on, or the far end of a jump: the pictures load around it,
  // so a turn never pays for fetching and decoding the ones it is not showing.
  const [rest, setRest] = useState(initial.current.stop);
  // The sheets' first state comes with the first render, so nothing far away is drawn before the
  // engine takes over (it writes these attributes from then on; React never changes them again).
  const firstState = useRef(null);
  if (!firstState.current) {
    const states = posters.map(poster => sheetState(initial.current.stop, poster.start, poster.len));
    const far = farFrom(states, 0);
    firstState.current = states.map((s, i) => ({ state: s.state, far: far[i] || undefined, transform: `translate(0, ${round(s.y, 3)}%) rotate(${round(s.rot, 3)}deg)` }));
  }

  // ---------- geometry: the cut-out name, the key-art panel behind it, the dial ----------
  const metrics = useMemo(() => {
    const { F } = coverMetrics(view.W, view.H);
    const m = coverMetrics(view.W, view.H, nameEm ? nameEm * F : undefined);
    return { ...m, panel: panelRect(view.W, view.H, m), dial: dialGeometry(view.W, view.H, safe) };
  }, [view, nameEm, safe]);
  const geo = useRef(metrics);
  geo.current = metrics;

  const overlay = Boolean(sheet || contents);
  const overlayRef = useRef(overlay);
  overlayRef.current = overlay;
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;

  // The cover's big line shrinks when the window is short, so it never runs into the name or the tabs.
  const bigLine = useMemo(() => {
    const { W, H, name, base, r, tabs, phone } = metrics;
    if (!phone) {
      const sub = clamp(.0142 * W, 17, 21) * 1.7 * 2 + 14;
      const room = H - tabs.height - 28 - sub - (name.bottom + 24);
      return clamp(Math.min(.064 * W, .1 * H, room / 1.05), 40, 112);
    }
    const tabsTop = H - 12 - safe - tabs.height;
    const sayTop = base + r + 16 + 19.2 + 24;
    const room = tabsTop - 12 - sayTop - 61.2 - (H >= 700 ? 66 : 0);
    return clamp(Math.min(.15 * W, .095 * H, room / 1.05), 30, 200);
  }, [metrics, safe]);

  const style = useMemo(() => {
    const { name, panel, base, r, F, tabs } = metrics;
    const px = value => `${round(value, 2)}px`;
    return {
      '--name-l': px(name.left), '--name-t': px(name.top), '--name-r': px(name.right), '--name-b': px(name.bottom),
      '--panel-l': px(panel.left), '--panel-t': px(panel.top), '--panel-r': px(panel.right), '--panel-b': px(panel.bottom),
      '--base': px(base), '--cut-r': px(r), '--F': px(F),
      '--tabs-h': px(tabs.height), '--tab-row': px(tabs.rowH), '--tab-gap': px(tabs.gap), '--tab-cols': tabs.cols,
      '--cv-big': px(bigLine),
    };
  }, [metrics, bigLine]);

  // ---------- small actions, stable for the memoised posters ----------
  const go = useCallback((k, options) => engine.current?.go(k, options), []);
  const open = useCallback((project, playing = false) => {
    unlockAudio();
    play('open');
    setContents(false);
    setSheet({ project, playing });
  }, []);
  // A mini-game won (on the poster's lyre or in a work's sheet). The first time the lyre is solved,
  // the rosette gets its stamp when No.01's poster next comes to rest: once, never on a later visit.
  const stampDue = useRef(false);
  const clearGame = useCallback(number => {
    if (number === '01' && !progressRef.current.cleared.includes('01')) stampDue.current = true;
    setProgress(markCleared(number));
  }, []);
  const winLyre = useCallback(() => clearGame('01'), [clearGame]);
  const toastTimer = useRef(0);
  const say = useCallback(text => {
    clearTimeout(toastTimer.current);
    setToast(text);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }, []);
  const copy = useCallback(async (text, label) => {
    try { await navigator.clipboard.writeText(text); say(`已复制${label}`); play('copy'); } catch { say(`${label}：${text}`); }
  }, [say]);
  const launch = useCallback(() => {
    const root = rootRef.current;
    play('rocket');
    root.dataset.launch = '';
    setTimeout(() => { delete root.dataset.launch; go(0, { jump: true }); }, reducedRef.current ? 0 : 650);
  }, [go]);
  // The cover's tabs tick for a mouse that is moving, or for keyboard focus. When the pad slides a
  // tab under a mouse at rest (the rocket coming back to the cover), Chrome still fires pointerenter
  // with no move: quiet. A mouse that goes from rest straight onto a tab gets its tick from the next move.
  const lastMove = useRef(-Infinity), hoverAt = useRef(-Infinity);
  useEffect(() => {
    const moved = event => {
      if (event.pointerType !== 'mouse') return;
      const now = performance.now();
      lastMove.current = now;
      if (now - hoverAt.current < 50) { hoverAt.current = -Infinity; play('tab'); }
    };
    window.addEventListener('pointermove', moved, { capture: true, passive: true });
    return () => window.removeEventListener('pointermove', moved, true);
  }, []);
  const hint = useCallback(via => {
    const now = performance.now();
    if (via === 'focus' || now - lastMove.current < 120) play('tab');
    else hoverAt.current = now;
  }, []);
  // M: the toast says what happened, because the bar may be hidden behind a sheet.
  const soundKey = useCallback(() => {
    const muted = flipSound();
    if (muted !== null) say(muted ? '声音关了' : '声音开了');
  }, [say]);
  const openContents = useCallback(() => { unlockAudio(); play('strips', posters.length); setContents(true); }, []);
  const closeContents = useCallback(() => { play('close'); setContents(false); }, []);
  const closeSheet = useCallback(() => setSheet(null), []); // the sheet plays its own close

  // ---------- the document: snapping, sound, reduced motion ----------
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.classList.add('ps-doc');
    return () => html.classList.remove('ps-doc', 'ps-tweening', 'ps-locked');
  }, []);

  useEffect(() => {
    // Sound wakes on the visitor's first real press (a click, a tap that did not scroll, a key), as
    // browsers require. Making the audio context can hold the page up for a moment (Chrome asks its
    // audio service for the speakers first), so that first making waits until the pad has stood
    // still (whenStill), never in a turn. The buttons that make a sound straight away (sheets,
    // contents, the sound button and M, the lyre) wake it themselves.
    const stopWaking = wakeOnPress({ later: run => (engine.current ? engine.current.whenStill(run) : run()) });
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduced(motion.matches);
    motion.addEventListener('change', change);
    return () => {
      stopWaking();
      motion.removeEventListener('change', change);
    };
  }, []);

  // The serif has to be in before the name can be cut out of the cover.
  useEffect(() => {
    let alive = true;
    const check = () => { if (alive && document.fonts?.check(FONT, 'Leido')) setFontsReady(true); };
    document.fonts?.load(FONT, 'Leido').then(check, () => {});
    const late = setTimeout(check, 1500);
    document.fonts?.addEventListener?.('loadingdone', check);
    return () => { alive = false; clearTimeout(late); document.fonts?.removeEventListener?.('loadingdone', check); };
  }, []);
  // Measure the real word once it is drawn; the planet sits right after its last letter.
  useLayoutEffect(() => {
    if (!fontsReady) return;
    const text = rootRef.current.querySelector('.cv-nm');
    const length = text?.getComputedTextLength?.();
    if (length > 0) {
      const em = length / metrics.F;
      if (Math.abs(em - nameEm) > .0005) setNameEm(em);
    }
  }, [fontsReady, metrics.F, nameEm]);

  // ---------- the pad engine ----------
  useLayoutEffect(() => {
    const root = rootRef.current;
    const html = document.documentElement;
    const markers = [...root.querySelectorAll('.ps-stop')];
    const sheets = [...root.querySelectorAll('.ps-sheet')];
    const planet = root.querySelector('.ps-planet');
    const spin = root.querySelector('.ps-planet-spin');
    const flags = root.querySelector('.ps-flags');
    const walker = root.querySelector('.ps-walker');
    const probe = root.querySelector('.ps-safe');
    const stage = root.querySelector('.ps-stage');
    const cache = sheets.map(el => ({ far: el.dataset.far !== undefined }));
    const movers = sheets.map(el => [...el.querySelectorAll(MOVERS)]);
    const stepper = wheelStepper();
    const fine = window.matchMedia('(pointer: fine)');
    let tops = [], frame = 0, lastY = window.scrollY, rest = 0, still = 0, tween = 0, aim = null, jumping = false;
    let lastWidth = -1, mark = null, settle = false, seen = -1, planetBox = 0;
    let voiced = false;      // the running turn has made its sound (go() makes it at the start)
    let arrivedAt = -1;      // the stop whose landing was last heard
    let settled = false;     // the first landing of a visit (load, restored session, deep link) is silent
    let lastTurn = -Infinity;
    let liftsFor = '', lifts = []; // each sheet's shown pop-up pieces (their --li), per screen size
    const written = [];
    let drawnAt = 0; // the progress last drawn: reading scrollY again would force a fresh layout
    let wantFar = [], unpark = 0, touchFrom = null;
    // Work that may hold up a frame (making the sound) waits until the pad has stood still for
    // QUIET_MS, so a run of turns is never held up by it. Each landing starts the wait again.
    let held = null, quiet = 0;
    const waitQuiet = () => {
      clearTimeout(quiet);
      if (held) quiet = setTimeout(() => {
        if (tween || touchFrom || still) return; // moving again: the next landing tries again
        const fn = held;
        held = null;
        fn();
      }, QUIET_MS);
    };
    const whenStill = fn => { held = fn; waitQuiet(); };
    const park = (i, far) => {
      cache[i].far = far;
      if (far) sheets[i].dataset.far = '';
      else delete sheets[i].dataset.far;
    };

    // Where the page is scrolled to, kept from the scroll events and from our own scrolls. Reading
    // window.scrollY after a style write would force a fresh layout in the middle of a frame.
    let scrollPos = window.scrollY;
    const scrollToY = top => { scrollPos = top; window.scrollTo({ top, behavior: 'instant' }); };
    const p = () => progressAt(scrollPos, tops);
    const here = () => stopAt(p());

    const measure = () => {
      tops = markers.map(marker => marker.offsetTop);
      const W = window.innerWidth;
      if (W !== lastWidth) {
        lastWidth = W;
        // Each sheet's torn bottom edge, cut to the screen's width.
        posters.forEach((poster, i) => sheets[i].style.setProperty('--edge', edgePolygon(poster.id, i + 3, W)));
      }
    };

    // One sound per turn, at its start. `pos` is where the pad is (it may be between stops); `seconds`
    // is when the turn ends, so a falling sheet lands on time.
    const turnSound = (pos, to, seconds) => {
      const from = stopAt(pos);
      if (from === to) return;
      const n = Math.abs(to - from), way = Math.sign(to - from);
      if (n >= 2) play('riffle', n, Math.max(.3, seconds), way);
      else if (stops[from].poster === stops[to].poster) play('slide', way); // No.01's poster and its lyre
      else if (way > 0) play('tear');
      else play('fall', seconds);
    };
    // The --li slots of the pieces that show at this screen size: phones hide some of them.
    const liftSlots = i => {
      const size = `${window.innerWidth}x${window.innerHeight}`;
      if (liftsFor !== size) { liftsFor = size; lifts = []; }
      return lifts[i] ??= [...sheets[i].querySelectorAll('.lift')]
        .filter(el => el.getClientRects().length)
        .map(el => Number(el.style.getPropertyValue('--li')) || 0);
    };

    // ---------- the motion, handed to the compositor (bake.js) ----------
    // Once baked, the sheets, the planet and (a sheet at a time) the pieces move with the scrolling by
    // themselves, and draw() only keeps the sheets' states. `?nobake` in the address keeps it all in
    // draw(), to compare.
    const bakeAllowed = canBake() && !/[?&]nobake\b/.test(location.search);
    let baked = null, bakeTimer = 0, bakeOff = false, verified = false;
    const unbake = () => {
      clearTimeout(bakeTimer);
      bakeTimer = 0;
      if (!baked) return;
      baked.all.forEach(animation => animation.cancel());
      baked = null;
      delete root.dataset.baked;
      // draw() writes everything again from the next frame.
      sheets.forEach((el, i) => { delete el.dataset.baked; const c = cache[i]; c.y = c.rot = c.in = c.out = c.q = undefined; });
      written.length = 0;
    };
    // A browser that took the animations but not their px ranges would move everything to the wrong
    // place. Once the pad rests inside a range, compare that animation with the scroll position, and
    // hand everything back to draw() if they disagree.
    const verify = () => {
      if (!baked || verified) return;
      const y = window.scrollY;
      const animation = baked.all.find(a => a.range[0] < y - 1 && y + 1 < a.range[1]);
      const progress = animation?.effect.getComputedTiming().progress;
      if (progress == null) return; // not running yet, or nothing to compare here: next landing
      if (Math.abs(progress - (y - animation.range[0]) / (animation.range[1] - animation.range[0])) > .05) {
        bakeOff = true;
        unbake();
        draw();
      } else verified = true;
    };
    // The pieces, a sheet at a time and the nearest first, only while the pad stands still: reading
    // their CSS takes a few ms a sheet, and a turn never waits for it.
    const bakePieces = () => {
      bakeTimer = 0;
      if (!baked) return;
      if (tween || touchFrom || still) { bakeTimer = setTimeout(bakePieces, 250); return; }
      const k = here();
      const next = posters.map((poster, i) => [distance(k, poster), i]).filter(([, i]) => !baked.pieces[i]).sort((a, b) => a[0] - b[0])[0];
      if (!next) return;
      const i = next[1];
      try {
        baked.all.push(...pieceAnimations(movers[i], posters[i], tops, baked.timeline));
      } catch {
        bakeOff = true;
        unbake();
        draw();
        return;
      }
      baked.pieces[i] = true;
      sheets[i].dataset.baked = ''; // its pieces' flick now comes from flick()
      bakeTimer = setTimeout(bakePieces, 30);
    };
    const bake = () => {
      unbake();
      verified = false;
      if (!bakeAllowed || bakeOff || reducedRef.current || tops.length < 2) return;
      baked = { timeline: new ScrollTimeline({ source: document.scrollingElement, axis: 'block' }), all: [], pieces: posters.map(() => false) };
      try {
        posters.forEach((poster, i) => {
          const animation = sheetAnimation(sheets[i], poster, tops, baked.timeline);
          if (animation) baked.all.push(animation);
        });
        baked.all.push(...planetAnimations({ planet, spin, flags, walker }, tops, geo.current, baked.timeline));
      } catch {
        bakeOff = true;
        unbake();
        return;
      }
      root.dataset.baked = '';
      requestAnimationFrame(() => requestAnimationFrame(verify));
      bakeTimer = setTimeout(bakePieces, 120);
    };

    const draw = () => {
      frame = 0;
      const at = p();
      drawnAt = at;
      const states = posters.map(poster => sheetState(at, poster.start, poster.len));
      wantFar = farFrom(states);
      posters.forEach((poster, i) => {
        const el = sheets[i], c = cache[i], s = states[i];
        if (c.state !== s.state) {
          c.state = s.state;
          el.dataset.state = s.state;
          if (c.landed) { c.landed = false; delete el.dataset.landed; }
        }
        // A sheet coming into view is drawn at once; one merely coming near waits for the pad to
        // rest (land), so the frames of a turn never pay for it.
        if (c.far !== wantFar[i] && (wantFar[i] || SHOWN.includes(s.state))) park(i, wantFar[i]);
        // Baked, the sheet and then its pieces move by themselves.
        const y = round(s.y, 3), rot = round(s.rot, 3);
        if (!baked && (c.y !== y || c.rot !== rot)) { c.y = y; c.rot = rot; el.style.transform = `translate(0, ${y}%) rotate(${rot}deg)`; }
        if (!baked?.pieces[i]) for (const [name, value] of [['in', s.in], ['out', s.out], ['q', s.q]]) {
          const v = round(value, 4);
          if (c[name] !== v) { c[name] = v; for (const piece of movers[i]) piece.style.setProperty(`--${name}`, v); }
        }
      });

      // The planet rolls off the end of the name into the corner, where it becomes the page dial.
      const g = geo.current;
      const pl = planetAt(at, g, g.dial);
      if (planetBox !== pl.box) { planetBox = pl.box; planet.style.width = planet.style.height = `${pl.box}px`; }
      // Written only when they change: each write restyles the element.
      const moves = [
        [planet, 'transform', `translate(${round(pl.cx - pl.box / 2, 1)}px, ${round(pl.cy - pl.box / 2, 1)}px) scale(${round(pl.scale, 4)})`],
        [spin, 'transform', `rotate(${round(pl.spin, 2)}deg)`],
        // The flags come out as the planet reaches the corner. Their opacity is written straight on
        // them: a custom property on the planet would restyle all of its 99 elements every frame.
        [flags, 'opacity', round(clamp((pl.t - .75) * 4, 0, 1), 3)],
        [walker, 'transform', `translate(${round(pl.cx - 48, 1)}px, ${round(pl.cy - pl.d / 2 - 108 + 7 * pl.walker, 1)}px) scale(${round(pl.walker, 3)})`],
        // Only the museum poster's tag around the walker reads this, and it is never up while the
        // walker shrinks into the corner, so it is written on arrival, not on every frame of the way
        // (each write restyles the whole walker).
        [walker, '--walk', pl.t < 1 ? 1 : round(pl.walker, 3)],
      ];
      moves.forEach(([el, name, value], i) => {
        if (baked && name !== '--walk') return; // baked: they move by themselves
        if (written[i] === value) return;
        written[i] = value;
        el.style.setProperty(name, value);
      });

      // In the middle of a turn React hears about the stop and the mark without holding up a frame
      // (a transition yields); otherwise at once.
      const tell = update => (tween ? startTransition(update) : update());
      const show = at >= .9;
      if (show !== mark) { mark = show; tell(() => setMarkShown(show)); }

      const now = stopAt(at);
      if (now !== seen) {
        const was = seen;
        seen = now;
        arrivedAt = -1;
        tell(() => setCurrent(now));
        // A finger moving the pad: the sound comes as the sheet passes halfway.
        if (was >= 0 && !tween && !voiced && performance.now() - lastTurn >= 150) {
          lastTurn = performance.now();
          turnSound(was, now, .24);
        }
      }
    };
    const redraw = () => { if (!frame) frame = requestAnimationFrame(draw); };

    // A sheet that has come to rest stands its pieces up, each with a soft flick, and plays its poster's tune.
    const land = () => {
      let fresh = -1;
      sheets.forEach((el, i) => {
        const c = cache[i];
        if (c.state === 'on' && !c.landed) {
          c.landed = true;
          el.dataset.landed = '';
          fresh = i;
          if (baked?.pieces[i]) flick(el);
        }
      });
      const k = stopAt(drawnAt);
      // A finger that drags a little and lets the sheet snap back has not arrived anywhere new.
      if (fresh >= 0) {
        if (settled && k !== arrivedAt) play('arrive', stops[k].id, liftSlots(fresh));
        arrivedAt = k;
      }
      if (settled && k === 1 && stampDue.current) { stampDue.current = false; play('stamp'); }
      settled = true;
      voiced = false;
      verify();
      // The sheets that have come near are drawn just after the landing, unless the pad is moving again.
      clearTimeout(unpark);
      unpark = setTimeout(() => {
        unpark = 0;
        if (tween || touchFrom) return; // the next landing tries again
        cache.forEach((c, j) => { if (c.far && !wantFar[j]) park(j, false); });
        // Asking for the pictures is never urgent: as a transition it yields to the next key or touch.
        startTransition(() => setRest(stopAt(drawnAt)));
      }, REST_MS);
      waitQuiet();
      // Focus left on a poster that has gone by moves to the one on screen (to the lyre on its stop),
      // so Enter and Tab carry on from here, not from a hidden button.
      const focused = document.activeElement;
      if (focused && stage.contains(focused) && Number(focused.closest('[data-stop]')?.dataset.stop) !== k) {
        stage.querySelector(`[data-stop="${k}"]`)?.focus({ preventScroll: true });
      }
    };

    // ---------- turning pages ----------
    const stopTween = () => {
      if (tween) cancelAnimationFrame(tween);
      tween = 0;
      aim = null;
      jumping = false;
      html.classList.remove('ps-tweening');
    };
    const finishTurn = () => {
      const direction = stepper.flush(performance.now());
      if (direction) go(here() + direction);
    };
    const go = (k, { jump = false } = {}) => {
      const to = clamp(Math.round(k), 0, STOP_COUNT - 1);
      const top = tops[to] ?? markers[to].offsetTop;
      const from = scrollPos = window.scrollY;
      const pos = p(); // where the pad is now, maybe between stops (not `at`: that is the base-path import)
      stopTween();
      if (Math.abs(from - top) < 1) { land(); finishTurn(); return; }
      // A jump asks for the pictures at its far end straight away; a one-page turn finds them loaded.
      if (Math.abs(to - p()) >= 1.5) startTransition(() => setRest(to));
      if (reducedRef.current) {
        turnSound(pos, to, .05); // no motion: a fall lands at once, a riffle takes .3 s
        voiced = true;
        scrollToY(top);
        draw();
        land();
        finishTurn();
        return;
      }
      // Two or more stops at once (tabs, contents, digits, Home/End) riffle; one stop is a single tear.
      const n = Math.round(Math.abs(to - p()));
      const duration = n >= 2 ? JUMP_MS : TURN_MS;
      aim = to;
      jumping = n >= 2 || (jump && n > 1);
      turnSound(pos, to, duration / 1000);
      voiced = true;
      html.classList.add('ps-tweening');
      const start = performance.now();
      const step = time => {
        const t = clamp((time - start) / duration, 0, 1);
        scrollToY(from + (top - from) * easeInOutCubic(t));
        if (t < 1) { tween = requestAnimationFrame(step); return; }
        stopTween();
        draw();
        land();
        finishTurn();
      };
      tween = requestAnimationFrame(step);
    };
    // After a resize: the stops have moved, so stay on the same one and redraw.
    const relayout = () => {
      const k = aim ?? here();
      stopTween();
      measure();
      bake(); // the keyframes move with the stops and the screen
      const top = tops[k];
      scrollPos = window.scrollY;
      if (Math.abs(scrollPos - top) > 1) scrollToY(top);
      draw();
    };
    engine.current = { go, redraw, relayout, here, aim: () => aim, whenStill, rebake: () => { bake(); draw(); } };

    // ---------- input ----------
    const onScroll = () => {
      const y = scrollPos = window.scrollY;
      if (Math.abs(y - lastY) > .5) {
        // Written only when they change: a swipe sends dozens of scroll events, and each write restyles the walker.
        const facing = y > lastY ? '1' : '-1';
        if (walker.dataset.pose !== 'walk') walker.dataset.pose = 'walk';
        if (walker.dataset.facing !== facing) walker.dataset.facing = facing;
        clearTimeout(rest);
        rest = setTimeout(() => { walker.dataset.pose = 'idle'; }, 160);
      }
      lastY = y;
      clearTimeout(still);
      still = setTimeout(() => { still = 0; if (!tween) land(); }, 120);
      redraw();
    };

    // A touch or a press takes the page back from a running turn. A mouse cannot drag the page,
    // so after its click the pad settles on the nearest stop (unless the click started a turn).
    const takeOver = event => {
      if (!tween || event.target.closest?.('[aria-modal="true"]')) return;
      stopTween();
      voiced = false;
      stepper.reset();
      settle = event.pointerType === 'mouse';
    };
    const release = () => {
      if (!settle) return;
      settle = false;
      setTimeout(() => {
        if (tween || overlayRef.current) return;
        const at = p();
        if (Math.abs(at - Math.round(at)) > .002) go(Math.round(at));
      }, 0);
    };

    // A swipe turns one page. A flick already carries the page on to the next stop, but a long,
    // slow drag that ends short of halfway would snap back: finish that turn here instead.
    const touchStart = event => {
      touchFrom = event.touches.length === 1 && !overlayRef.current ? { y: window.scrollY, k: here() } : null;
    };
    const touchEnd = event => {
      const from = touchFrom;
      touchFrom = null;
      if (!from || event.touches.length || overlayRef.current || tween) return;
      const moved = window.scrollY - from.y, direction = Math.sign(moved);
      if (Math.abs(moved) < SWIPE * window.innerHeight || Math.round(p()) !== from.k) return;
      const was = window.scrollY;
      // Two frames on, the page is either still going (a flick, left to the browser) or heading back.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (touchFrom || tween || overlayRef.current || (window.scrollY - was) * direction > .5) return;
        go(from.k + direction);
      }));
    };
    const touchCancel = () => { touchFrom = null; };

    // One page per wheel gesture on mice and trackpads; touch scrolls natively and snaps.
    const onWheel = event => {
      if (event.ctrlKey || overlayRef.current || event.target.closest?.('.sheet, .ps-contents')) return;
      event.preventDefault();
      const dy = event.deltaY * (event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? window.innerHeight : 1);
      // When the event happened, not when it is handled: a busy frame makes wheel events queue up and
      // arrive together, and their arrival times would read as one gesture.
      const direction = stepper.push(dy, event.timeStamp);
      if (direction) go((aim ?? here()) + direction);
    };
    let wheelOn = false;
    const wheelMode = () => {
      if (fine.matches && !wheelOn) { window.addEventListener('wheel', onWheel, { passive: false }); wheelOn = true; }
      if (!fine.matches && wheelOn) { window.removeEventListener('wheel', onWheel); wheelOn = false; }
    };

    const onResize = () => setView(previous => {
      const next = viewport();
      return next.W === previous.W && next.H === previous.H ? previous : next;
    });

    // Session: the stop is kept per tab, so a reload or a trip to a project page comes back here.
    const keep = () => saveSession(here());

    // A hash asks for a stop (and maybe a work's sheet); it is cleared once used. One that asks for
    // nothing is cleared too, so it does not stay in the address bar.
    const clearHash = () => history.replaceState(null, '', location.pathname + location.search);
    const follow = (target, instant) => {
      if (!target) { if (location.hash) clearHash(); return; }
      if (instant) {
        scrollToY(tops[target.stop]);
        draw();
        land();
      } else go(target.stop, { jump: true });
      clearHash();
      if (target.open) {
        const work = workOf(target.open);
        if (work) open(work.project, Boolean(target.play));
      }
    };
    const onHash = () => follow(resolveHash(location.hash), false);

    // ---------- mount ----------
    history.scrollRestoration = 'manual';
    measure();
    const start = initial.current;
    if (start.fromHash && !start.used) { start.used = true; follow(start, true); }
    else if (!start.fromHash && location.hash) clearHash();
    else {
      scrollToY(tops[start.stop] ?? 0);
      draw();
      land();
    }
    bake();
    probe && setSafe(probe.offsetHeight);
    wheelMode();

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('touchstart', takeOver, { passive: true, capture: true });
    window.addEventListener('touchstart', touchStart, { passive: true, capture: true });
    window.addEventListener('touchend', touchEnd, { passive: true, capture: true });
    window.addEventListener('touchcancel', touchCancel, { passive: true, capture: true });
    window.addEventListener('pointerdown', takeOver, { capture: true });
    window.addEventListener('pointerup', release, { capture: true });
    window.addEventListener('pagehide', keep);
    window.addEventListener('hashchange', onHash);
    fine.addEventListener('change', wheelMode);
    return () => {
      stopTween();
      unbake();
      cancelAnimationFrame(frame);
      clearTimeout(unpark);
      clearTimeout(quiet);
      clearTimeout(rest);
      clearTimeout(still);
      if (wheelOn) window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('touchstart', takeOver, true);
      window.removeEventListener('touchstart', touchStart, true);
      window.removeEventListener('touchend', touchEnd, true);
      window.removeEventListener('touchcancel', touchCancel, true);
      window.removeEventListener('pointerdown', takeOver, true);
      window.removeEventListener('pointerup', release, true);
      window.removeEventListener('pagehide', keep);
      window.removeEventListener('hashchange', onHash);
      fine.removeEventListener('change', wheelMode);
      engine.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // A new window size moves the stops: re-measure, stay on the same stop, redraw.
  const firstLayout = useRef(true);
  useLayoutEffect(() => {
    if (firstLayout.current) { firstLayout.current = false; return; }
    const probe = rootRef.current.querySelector('.ps-safe');
    if (probe && probe.offsetHeight !== safe) setSafe(probe.offsetHeight);
    engine.current?.relayout();
  }, [metrics]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reduced motion keeps the pad in draw() (which jumps instead of tweening); without it, it bakes again.
  const firstReduced = useRef(true);
  useEffect(() => {
    if (firstReduced.current) { firstReduced.current = false; return; }
    engine.current?.rebake();
  }, [reduced]);

  // ---------- keys ----------
  useEffect(() => {
    const keydown = event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      if (target.closest?.('input, textarea, select, [contenteditable="true"], video, iframe')) return;
      if (event.key === 'm' || event.key === 'M') { if (!event.repeat) soundKey(); return; }
      if (overlayRef.current) return;
      const onControl = Boolean(target.closest?.('button, a, [role="button"]'));
      // A turn in flight is re-aimed from where it is heading.
      const from = engine.current?.aim() ?? engine.current?.here() ?? currentRef.current;
      let to = null, jump = false;
      const digit = /^(Digit|Numpad)([1-7])$/.exec(event.code)?.[2];
      if (digit) {
        if (event.repeat || currentRef.current === 2) return; // on the lyre's stop the digits are its strings
        to = DIGIT_STOP[digit - 1];
        jump = true;
      } else if (['ArrowDown', 'PageDown', 'ArrowRight'].includes(event.key) || (event.key === ' ' && !event.shiftKey && !onControl)) to = from + 1;
      else if (['ArrowUp', 'PageUp', 'ArrowLeft'].includes(event.key) || (event.key === ' ' && event.shiftKey && !onControl)) to = from - 1;
      else if (event.key === 'Home' || event.key === 'End') { to = event.key === 'Home' ? 0 : STOP_COUNT - 1; jump = true; }
      else if (event.key === 'Enter' && !onControl) {
        // Enter on the page itself opens the work on screen; on the cover it turns to No.01.
        const poster = stops[currentRef.current].poster;
        event.preventDefault();
        if (poster.project) open(poster.project);
        else if (currentRef.current === 0) go(1);
        return;
      }
      if (to === null) return;
      event.preventDefault();
      if (event.repeat && engine.current?.aim() != null) return; // a held key: one page per turn
      go(to, { jump });
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [go, open, soundKey]);

  // Tabbing into a poster that is not on screen turns the pad to it.
  useEffect(() => {
    const root = rootRef.current;
    const focusin = event => {
      if (!event.target.matches?.(':focus-visible')) return;
      const holder = event.target.closest?.('[data-stop]');
      if (!holder || holder === event.target) return;
      const k = Number(holder.dataset.stop);
      if (k !== (engine.current?.aim() ?? engine.current?.here())) go(k);
    };
    root.addEventListener('focusin', focusin);
    return () => root.removeEventListener('focusin', focusin);
  }, [go]);

  // While the contents or a work's sheet is open, the pad behind stays put.
  useEffect(() => {
    if (!overlay) return;
    const html = document.documentElement;
    html.classList.add('ps-locked');
    return () => html.classList.remove('ps-locked');
  }, [overlay]);

  // Each stop change: say where we are, tint the browser to the poster's paper, keep the session.
  const here = stops[current];
  useEffect(() => {
    const bg = THEME[here.poster.id].bg;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
    document.documentElement.style.background = bg;
    saveSession(current);
  }, [current]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { document.documentElement.style.background = ''; clearTimeout(toastTimer.current); }, []);

  // The mark leaves the bar on the cover; it never keeps focus while it is hidden.
  const markRef = useRef(null);
  useLayoutEffect(() => {
    if (!markShown && document.activeElement === markRef.current) markRef.current.blur();
  }, [markShown]);

  // Pictures load once their poster has been within two stops of a rest; the lyre listens only
  // on its stop.
  for (const poster of posters) if (distance(rest, poster) <= 2) loaded.current.add(poster.id);
  const sheetTheme = sheet && themeOf(sheet.project.number);

  return <div className="ps" ref={rootRef} style={style} data-current={current} data-poster={here.poster.id} data-reduced={reduced ? '' : undefined}>
    <Defs />
    <a className="skip-link" href={at('/games')}>跳过海报，直接看作品列表</a>

    <header className="ps-bar" inert={overlay || undefined}>
      <button type="button" ref={markRef} className="ps-mark" onClick={() => go(0, { jump: true })} aria-label="回到封面" data-show={markShown || undefined} tabIndex={markShown ? undefined : -1} aria-hidden={markShown ? undefined : 'true'}>Leido<em>.</em></button>
      <div className="ps-bar-right">
        <SoundButton className="ps-pill ps-icon ps-sound" tag />
        <button type="button" className="ps-pill ps-pill-ink" onClick={openContents}>目录</button>
        <a className="ps-pill" href={at('/games')}>作品列表 ↗</a>
      </div>
    </header>

    <div className="ps-stage" inert={overlay || undefined}>
      {posters.map((poster, i) => {
        const Poster = POSTERS[poster.id];
        const theme = THEME[poster.id];
        const gap = distance(rest, poster);
        return <section
          key={poster.id}
          className={`ps-sheet ps-sheet-${poster.id}`}
          data-stop={poster.start}
          data-state={firstState.current[i].state}
          data-far={firstState.current[i].far}
          tabIndex={-1}
          style={{ zIndex: posters.length - i, transform: firstState.current[i].transform, '--bg': theme.bg, '--fg': theme.fg, '--hi': theme.hi, '--shade': theme.shade }}
          aria-label={poster.number ? `No.${poster.number} ${poster.label}` : poster.label}
        >
          <div className="pz-shadow" aria-hidden="true" />
          {Poster
            ? <Poster
              poster={poster}
              near={gap <= 1}
              load={loaded.current.has(poster.id)}
              lyreActive={current === 2 && poster.id === 'music-elf'}
              cleared={poster.number === '01' && progress.cleared.includes('01')}
              onOpen={open}
              go={go}
              onWin={winLyre}
              onCopy={copy}
              onLaunch={launch}
            />
            : <Cover metrics={metrics} fontsReady={fontsReady} go={go} onHint={hint} />}
          <div className="pz-dim" aria-hidden="true" />
        </section>;
      })}
    </div>

    {/* The little planet: the full stop of "Leido." on the cover, then the page dial. */}
    <div className="ps-planet" aria-hidden="true">
      <div className="ps-planet-spin">
        <PaperPlanet />
        <Flags current={current} />
      </div>
    </div>
    <div className="ps-walker player" data-pose="idle" data-facing="1" data-seen={here.poster.id === 'museum' || undefined} aria-hidden="true"><Walker /></div>

    <button type="button" className="ps-dial" onClick={openContents} tabIndex={-1} inert={overlay || current === 0 || undefined} aria-label={`目录。现在是：${here.label}`} />

    <p className="sr-only" aria-live="polite">{`现在是：${here.label}`}</p>

    <div className="ps-track" aria-hidden="true">{stops.map(entry => <div key={entry.id} className="ps-stop" />)}</div>
    <span className="ps-safe" aria-hidden="true" />

    {contents && <Contents current={current} onClose={closeContents} onGo={k => { setContents(false); if (k === currentRef.current) play('close'); requestAnimationFrame(() => go(k, { jump: true })); }} />}
    {sheet && <StageCard
      project={sheet.project}
      theme={sheetTheme}
      startPlaying={sheet.playing}
      cleared={progress.cleared.includes(sheet.project.number)}
      onWin={kind => clearGame(numberOfGame[kind])}
      onClose={closeSheet}
    />}
    {toast && <p className="ps-toast" role="status">{toast}</p>}
  </div>;
}

