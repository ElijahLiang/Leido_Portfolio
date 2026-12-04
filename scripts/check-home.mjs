// Unit checks for the homepage's pure modules: deep links, sheet states, cover geometry, torn edges
// and the wheel stepper. Run with `npm run check`.
import assert from 'node:assert/strict';

// package.json has no "type": "module", so Node spots the ES syntax in src/home/*.js and warns that
// it is guessing. That one warning is noise here; every other warning still prints.
process.removeAllListeners('warning');
process.on('warning', warning => { if (warning.code !== 'MODULE_TYPELESS_PACKAGE_JSON') console.warn(warning); });
const { NUMBER_STOP, STOP_IDS, resolveHash } = await import('../src/home/route.js');
const engine = await import('../src/home/engine.js');
const { EDGES, STOP_COUNT, coverMetrics, dialGeometry, dialZone, edgePolygon, panelRect, planetAt, sheetState, wheelStepper } = engine;

let passed = 0;
const check = (name, fn) => {
  try { fn(); passed++; } catch (error) { console.error(`✗ ${name}\n  ${error.message.split('\n').join('\n  ')}`); process.exitCode = 1; }
};
const near = (actual, expected, tolerance, label) => assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual.toFixed(2)} is not within ±${tolerance} of ${expected}`);

// ---------- route.js ----------

check('stops', () => {
  assert.equal(STOP_IDS.length, 11);
  assert.equal(STOP_COUNT, 11);
  assert.deepEqual(Object.values(NUMBER_STOP), [1, 3, 4, 5, 6, 7, 8]);
});

check('hash aliases', () => {
  const expected = {
    cover: 0, home: 0, top: 0, works: 1, 'music-elf': 1, lyre: 2, 'music-elf-lyre': 2, 'sky-studio': 3, 'lost-light': 4,
    'tide-echo': 5, rhythm: 6, 'rhythm-game-demo': 6, research: 7, 'ai-agent-game': 7, museum: 8, 'virtual-human': 8,
    'embodied-intelligence': 8, about: 9, contact: 10,
  };
  for (const [alias, stop] of Object.entries(expected)) {
    assert.deepEqual(resolveHash(`#${alias}`), { stop }, `#${alias}`);
    assert.deepEqual(resolveHash(alias), { stop }, `${alias} without #`);
  }
  for (const [index, id] of STOP_IDS.entries()) assert.deepEqual(resolveHash(`#${id}`), { stop: index }, `stop id #${id}`);
  assert.deepEqual(resolveHash('#Contact'), { stop: 10 }, 'case-insensitive');
  assert.deepEqual(resolveHash('#ABOUT'), { stop: 9 }, 'case-insensitive');
});

check('hash open and play', () => {
  for (const [number, stop] of Object.entries(NUMBER_STOP)) {
    assert.deepEqual(resolveHash(`#open-${number}`), { stop, open: number }, `#open-${number}`);
    const play = resolveHash(`#play-${number}`);
    if (number <= '05') assert.deepEqual(play, { stop, open: number, play: true }, `#play-${number}`);
    else assert.equal(play, null, `#play-${number} has no mini-game`);
  }
  assert.deepEqual(resolveHash('#open-03'), { stop: 4, open: '03' });
  assert.deepEqual(resolveHash('#play-02'), { stop: 3, open: '02', play: true });
  assert.deepEqual(resolveHash('#OPEN-07'), { stop: 8, open: '07' });
});

check('hash: unknown and empty', () => {
  for (const hash of ['', '#', undefined, null, '#nope', '#open-08', '#open-1', '#play-00', '#open-', '#constructor', '#toString', '#__proto__', '#works/extra', '#games'])
    assert.equal(resolveHash(hash), null, `${JSON.stringify(hash)} should be ignored`);
});

// ---------- sheetState ----------

check('sheetState, one-screen poster', () => {
  const s = 3, len = 1, e = 3;
  assert.deepEqual(sheetState(s - 1.5, s, len), { state: 'below', y: 100, in: 0, out: 0, q: 0, rot: 0 });
  assert.deepEqual(sheetState(s - 1, s, len), { state: 'in', y: 0, in: 0, out: 0, q: 0, rot: 0 });
  assert.deepEqual(sheetState(s - .5, s, len), { state: 'in', y: 0, in: .5, out: 0, q: 0, rot: 0 });
  assert.deepEqual(sheetState(s, s, len), { state: 'on', y: 0, in: 1, out: 0, q: 0, rot: 0 });
  assert.deepEqual(sheetState(e + .5, s, len), { state: 'out', y: -50, in: 1, out: .5, q: 1, rot: -1.25 });
  assert.deepEqual(sheetState(e + 1, s, len), { state: 'gone', y: -100, in: 1, out: 1, q: 1, rot: 0 });
  assert.equal(sheetState(9, s, len).state, 'gone');
});

check('sheetState, two-screen poster', () => {
  const s = 1, len = 2, e = 2;
  assert.deepEqual(sheetState(s - 1, s, len), { state: 'in', y: 0, in: 0, out: 0, q: 0, rot: 0 });
  assert.deepEqual(sheetState(s - .5, s, len), { state: 'in', y: 0, in: .5, out: 0, q: 0, rot: 0 });
  assert.deepEqual(sheetState(s, s, len), { state: 'on', y: 0, in: 1, out: 0, q: 0, rot: 0 });
  assert.deepEqual(sheetState(1.5, s, len), { state: 'on', y: 0, in: 1, out: 0, q: .5, rot: 0 });
  assert.deepEqual(sheetState(e, s, len), { state: 'on', y: 0, in: 1, out: 0, q: 1, rot: 0 });
  assert.deepEqual(sheetState(e + .5, s, len), { state: 'out', y: -50, in: 1, out: .5, q: 1, rot: -1.25 });
  assert.deepEqual(sheetState(e + 1, s, len), { state: 'gone', y: -100, in: 1, out: 1, q: 1, rot: 0 });
});

check('sheetState: the cover is never below, and y, in, out and q run without jumps', () => {
  for (let p = 0; p <= 10; p += .25) assert.notEqual(sheetState(p, 0, 1).state, 'below');
  const eps = 1e-6;
  for (const [s, len] of [[0, 1], [1, 2], [3, 1], [10, 1]]) {
    const e = s + len - 1;
    // Every boundary except s - 1, where a parked sheet drops in behind a sheet that covers the screen.
    for (const p of [s, e, e + 1]) {
      const a = sheetState(p - eps, s, len), b = sheetState(p + eps, s, len);
      // q only means something on a poster longer than one screen (No.01's poster and lyre).
      for (const key of len > 1 ? ['y', 'in', 'out', 'q'] : ['y', 'in', 'out']) assert.ok(Math.abs(a[key] - b[key]) < 1e-3, `poster at ${s}+${len}: ${key} jumps at p = ${p} (${a[key]} → ${b[key]})`);
    }
    // At s - 1 the sheet above is on and fills the screen, so the jump is hidden.
    if (s > 0) {
      const above = sheetState(s - 1, s - 1, 1);
      assert.equal(above.state, 'on');
      assert.equal(sheetState(s - 1, s, len).y, 0);
    }
  }
});

// ---------- cover geometry ----------

// Measured with Instrument Serif (len = 1.856 F): F, base, name box (l, t, r, b) and the dot's right edge.
const COVER = {
  '1440x900': { F: 558, base: 502, name: [30, 57, 1098, 529], dotRight: 1278 },
  '1280x720': { F: 446, base: 413, name: [27, 56, 883, 435], dotRight: 1027 },
  '390x844': { F: 144, base: 207, name: [9, 90, 291, 217], dotRight: 335 },
  '360x640': { F: 133, base: 199, name: [10, 90, 270, 208], dotRight: 310 },
  '768x1024': { F: 284, base: 319, name: [6, 91, 553, 335], dotRight: 643 },
};

check('coverMetrics at the five sizes', () => {
  for (const [size, want] of Object.entries(COVER)) {
    const [W, H] = size.split('x').map(Number);
    const m = coverMetrics(W, H, undefined);
    near(m.len, 1.856 * m.F, 1e-9, `${size} len falls back to 1.856 F`);
    assert.deepEqual(coverMetrics(W, H, 1.856 * m.F), m, `${size}: measured len = 1.856 F gives the same metrics`);
    near(m.F, want.F, 2, `${size} F`);
    near(m.base, want.base, 2, `${size} base`);
    ['left', 'top', 'right', 'bottom'].forEach((side, i) => near(m.name[side], want.name[i], 2, `${size} name.${side}`));
    near(m.dot.cx + m.dot.d / 2, want.dotRight, 2, `${size} dot right`);
    assert.ok(m.name.left >= 0 && m.name.top >= 0 && m.name.right <= W && m.name.bottom <= H, `${size}: the name box is inside the viewport`);
    assert.ok(m.dot.cx + m.dot.d / 2 <= W - 24, `${size}: the full stop keeps 24px from the right edge`);
    assert.equal(m.phone, W <= 760 || W / H <= 3 / 4, `${size}: phone layout`);
  }
});

check('panelRect holds the name box ± 12 at the five sizes', () => {
  for (const size of Object.keys(COVER)) {
    const [W, H] = size.split('x').map(Number);
    const m = coverMetrics(W, H), panel = panelRect(W, H, m);
    assert.ok(panel.left <= m.name.left - 12 && panel.top <= m.name.top - 12 && panel.right >= m.name.right + 12 && panel.bottom >= m.name.bottom + 12,
      `${size}: panel ${JSON.stringify(panel)} does not hold the name box ${JSON.stringify(m.name)} ± 12`);
  }
  const desktop = panelRect(1440, 900, coverMetrics(1440, 900));
  near(desktop.left, -20, .5, '1440 panel left'); near(desktop.top, 17, 1, '1440 panel top');
  near(desktop.right, 1146, 1, '1440 panel right'); near(desktop.bottom, 561, 1, '1440 panel bottom');
  const laptop = panelRect(1280, 720, coverMetrics(1280, 720));
  near(laptop.top, 16, 1, '1280 panel top'); near(laptop.right, 931, 1, '1280 panel right'); near(laptop.bottom, 467, 1, '1280 panel bottom');
  const phone = panelRect(390, 844, coverMetrics(390, 844));
  near(phone.top, 64, .5, '390 panel top'); near(phone.bottom, 283, 1, '390 panel bottom');
});

check('cover tabs', () => {
  near(coverMetrics(1440, 900).tabs.height, 77.4, .1, '1440 tabs');
  near(coverMetrics(1280, 720).tabs.height, 64, .1, '1280 tabs');
  const phone = coverMetrics(390, 844).tabs;
  assert.deepEqual([phone.cols, phone.rows, phone.rowH, phone.gap, phone.height], [2, 5, 48, 8, 272]);
  near(844 - phone.bottom - phone.height, 560, 1, '390 tabs top');
  assert.equal(coverMetrics(768, 1024).tabs.cols, 3);
});

check('dial and planet', () => {
  assert.deepEqual(dialGeometry(1440, 900), { phone: false, d: 92, cx: 1368, cy: 828 });
  assert.deepEqual(dialGeometry(390, 844, 20), { phone: true, d: 56, cx: 350, cy: 784 });
  assert.deepEqual(dialZone(1440, 900), { left: 1290, top: 690, right: 1440, bottom: 900 });
  assert.deepEqual(dialZone(390, 844, 20), { left: 306, top: 696, right: 390, bottom: 844 });
  for (const [W, H] of [[1440, 900], [390, 844]]) {
    const m = coverMetrics(W, H), dial = dialGeometry(W, H);
    const start = planetAt(0, m, dial), end = planetAt(1, m, dial), later = planetAt(5, m, dial);
    for (const key of ['cx', 'cy', 'd']) {
      near(start[key], key === 'd' ? m.dot.d : m.dot[key], 1e-9, `${W}: the planet starts as the full stop (${key})`);
      near(end[key], dial[key], 1e-9, `${W}: the planet ends in the dial (${key})`);
      near(later[key], dial[key], 1e-9, `${W}: the planet stays in the dial (${key})`);
    }
    assert.ok(start.scale <= 1 && end.scale <= 1, `${W}: the planet box is never scaled up`);
    near(start.walker, Math.min(1.2, Math.max(.45, m.dot.d / 150)), 1e-9, `${W}: walker on the cover`);
    near(end.walker, m.phone ? .42 : .6, 1e-9, `${W}: walker on the dial`);
    near(planetAt(10, m, dial).spin, -10 * 360 / 11 - 8, 1e-9, `${W}: spin`);
  }
});

// ---------- torn edges ----------

const pointsOf = polygon => polygon.slice('polygon('.length, -1).split(', ');

check('edgePolygon: every kind and every poster', () => {
  const kinds = ['deckle', 'meander', 'scallop', 'wave', 'zigzag', 'steps', 'stamp'];
  const posterIds = ['cover', 'music-elf', 'sky-studio', 'lost-light', 'tide-echo', 'rhythm', 'research', 'museum', 'about', 'contact'];
  assert.deepEqual(Object.keys(EDGES), posterIds);
  for (const kind of [...kinds, ...posterIds]) {
    for (const width of [360, 390, 1280, 1440]) {
      const polygon = edgePolygon(kind, 7, width);
      assert.ok(polygon.startsWith('polygon(') && polygon.endsWith(')'), `${kind} @${width}: ${polygon.slice(0, 40)}`);
      const points = pointsOf(polygon);
      assert.ok(points.length >= 20, `${kind} @${width}: only ${points.length} points`);
      assert.deepEqual(points.slice(0, 2), ['0px 0px', `${width}px 0px`], `${kind} @${width}: starts at the top corners`);
      const bottom = points.slice(2).map(point => /^(-?[\d.]+)px calc\(100% - (-?[\d.]+)px\)$/.exec(point));
      assert.ok(bottom.every(Boolean), `${kind} @${width}: a point is not "Xpx calc(100% - Ypx)"`);
      const xs = bottom.map(match => +match[1]), ds = bottom.map(match => +match[2]);
      assert.equal(xs[0], width, `${kind} @${width}: the cut starts at the right edge`);
      assert.equal(xs[xs.length - 1], 0, `${kind} @${width}: the cut ends at the left edge`);
      assert.ok(xs.every((x, i) => x >= 0 && x <= width && (i === 0 || x <= xs[i - 1] + 1e-9)), `${kind} @${width}: points run right to left inside the sheet`);
      assert.ok(ds.every(d => d >= 0 && d <= 30), `${kind} @${width}: a depth is outside 0 … 30px`);
      assert.ok(Math.max(...ds) > 0, `${kind} @${width}: the edge is not cut at all`);
      assert.equal(edgePolygon(kind, 7, width), polygon, `${kind} @${width}: the same seed gives the same cut`);
    }
  }
  assert.notEqual(edgePolygon('deckle', 1, 1440), edgePolygon('deckle', 2, 1440), 'different seeds give different cuts');
  const depthRange = (kind, width = 1440) => { const ds = pointsOf(edgePolygon(kind, 3, width)).slice(2).map(point => +/- ([\d.]+)px\)$/.exec(point)[1]); return [Math.min(...ds), Math.max(...ds)]; };
  const [coverMin, coverMax] = depthRange('cover');
  assert.ok(coverMin >= 4 && coverMax <= 18, 'cover deckle is 4-18px deep');
  assert.equal(pointsOf(edgePolygon('cover', 3, 1440)).length, 2 + 41, 'cover deckle has 41 points');
  const [lightMin, lightMax] = depthRange('lost-light');
  assert.ok(lightMin >= 6 && lightMax <= 22, '03 deckle is 6-22px deep');
  const [notesMin, notesMax] = depthRange('research');
  assert.ok(notesMin >= 2 && notesMax <= 7, '06 deckle is 2-7px deep');
  assert.deepEqual(depthRange('music-elf'), [0, 18], '01 meander');
  assert.deepEqual(depthRange('sky-studio'), [0, 28], '02 scallop');
  assert.deepEqual(depthRange('rhythm'), [0, 16], '05 zigzag');
  assert.deepEqual(depthRange('museum'), [0, 16], '07 steps');
  assert.deepEqual(depthRange('about'), [0, 14], 'about scallop');
  assert.deepEqual(depthRange('contact'), [0, 9], 'contact stamp');
  const [waveMin, waveMax] = depthRange('tide-echo');
  assert.ok(waveMin >= 0 && waveMax <= 20 && waveMax - waveMin > 15, '04 wave swings 10px either way');
  assert.deepEqual(edgePolygon({ kind: 'scallop', radius: 14 }, 5, 800), edgePolygon('about', 5, 800), 'an options object works like a poster id');
  assert.throws(() => edgePolygon('lace', 1, 800), /unknown edge kind/);
});

// ---------- wheelStepper ----------

// Feeds [time, deltaY] events to a fresh stepper; returns the turns as [time, direction].
const run = events => {
  const stepper = wheelStepper();
  const steps = [];
  for (const [t, dy] of events) {
    const step = stepper.push(dy, t);
    if (step) steps.push([t, step]);
  }
  return { stepper, steps };
};

check('wheel: one notch turns one page', () => {
  const { stepper, steps } = run([[1000, 120]]);
  assert.deepEqual(steps, [[1000, 1]]);
  assert.equal(stepper.flush(1560), 0);
  assert.deepEqual(run([[1000, -120]]).steps, [[1000, -1]]);
});

check('wheel: an inertia burst (75 events, 16ms apart, 60 → 1) turns one page', () => {
  const burst = Array.from({ length: 75 }, (_, i) => [1000 + i * 16, 60 - 59 * i / 74]);
  const { stepper, steps } = run(burst);
  assert.equal(steps.length, 1);
  assert.equal(stepper.flush(2300), 0);
});

check('wheel: two notches 700ms apart turn two pages', () => {
  assert.deepEqual(run([[1000, 100], [1700, 100]]).steps, [[1000, 1], [1700, 1]]);
});

check('wheel: two notches 300ms apart turn one page now and one from flush()', () => {
  const { stepper, steps } = run([[1000, 100], [1300, 100]]);
  assert.deepEqual(steps, [[1000, 1]]);
  assert.equal(stepper.flush(1560), 1);
  assert.equal(stepper.flush(1700), 0, 'the queued turn is handed out once');
});

// Beyond the four cases above: the details that keep real trackpads and wheels to one page per gesture.
check('wheel: small deltas add up; a pause resets them', () => {
  assert.deepEqual(run([[0, 20], [16, 20], [32, 20]]).steps, [[32, 1]]);
  assert.deepEqual(run([[0, 30], [300, 30]]).steps, []);
  assert.deepEqual(run([[0, 30], [16, -30], [32, -30]]).steps, [[32, -1]], 'a change of direction starts again');
  assert.deepEqual(run([[0, 0], [16, 0]]).steps, [], 'sideways scrolls (deltaY 0) are ignored');
});

check('wheel: a long trackpad glide (2s, decaying) turns one page', () => {
  const glide = Array.from({ length: 125 }, (_, i) => [i * 16, 80 * .967 ** i]);
  assert.equal(run(glide).steps.length, 1);
});

check('wheel: a wheel spun without a pause turns a page every 1400ms at most', () => {
  const spin = Array.from({ length: 60 }, (_, i) => [i * 50, 100]);
  assert.deepEqual(run(spin).steps.map(([t]) => t), [0, 1400, 2800]);
});

check('wheel: a new gesture after the turn has finished turns the page at once', () => {
  const stepper = wheelStepper();
  assert.equal(stepper.push(100, 0), 1);
  assert.equal(stepper.flush(560), 0);
  assert.equal(stepper.push(100, 600), 1);
});

check('wheel: only one turn waits in the queue; reset() clears it', () => {
  const stepper = wheelStepper();
  assert.equal(stepper.push(100, 0), 1);
  assert.equal(stepper.push(-100, 200), 0);
  assert.equal(stepper.push(100, 400), 0);
  assert.equal(stepper.flush(560), -1);
  assert.equal(stepper.push(60, 800), 0, 'the queued turn locks the wheel again');
  stepper.reset();
  assert.equal(stepper.flush(900), 0);
  assert.equal(stepper.push(60, 1000), 1);
});

if (process.exitCode) console.error(`\ncheck-home: ${passed} passed, some failed`);
else console.log(`check-home: all ${passed} checks passed`);
