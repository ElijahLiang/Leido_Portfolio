// The site's little synth: paper sounds (a sheet torn off the pad, pages riffling, pop-up pieces
// standing up) and a music box, all generated on the spot, so there are no audio files to load.
// Signal path: every voice → master (volume and mute) → a soft clipper → speakers. The lyre's samples
// and the mini-game loops join at master too (audioOut), so the mute button covers everything.

let context, master, white, pink, crackle, out;
let muted = false;
let reported = 'locked';                 // what audio-state listeners were last told: 'locked' or 'running'
let told = null;                         // what sound-state watchers were last told
const listeners = new Set();             // onAudioState
const watchers = new Set();              // onSoundState
const waiting = [];                      // sounds asked for while the context was still waking up
const voices = [];                       // sounds still ringing, as their end times (context time)
const lastStart = new Map();             // sound name → performance.now() when it last started
const motifLast = new Map();             // stop id → performance.now() when its motif last began
let landing = null;                      // the last landing (its flicks and motif) while part of it is still to come
let tileRun = null;                      // the last sheet's title tiles while some are still to land
let lastRiffle = { at: -Infinity, dir: 0 }; // the last riffle that was heard, and which way the pad went
let base = 0, end = 0, notes = null;     // when the sound being built begins, when it ends, its notes
let building = null;                     // the probe entry of the sound being built (tests only)

const LEVEL = .32;                       // the overall volume, as before
const HEADROOM = 4;                      // the clipper rounds off peaks smoothly up to 4x full scale
const WAIT_MS = 300;                     // a sound may wait this long for the context to wake up, then it is dropped
const MAX_VOICES = 6;                    // paper sounds beyond this many at once are dropped
const MOTIF_REST_MS = 6000;              // a poster's motif does not come back within this
const SAME_WAY_MS = 450;                 // a riffle the same way as the last one, sooner than this, is not heard
const PRESSES = ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'keydown', 'click'];
const STIRS = ['wheel', 'scroll'];       // with the presses: signs that the page may be moving
const SWIPE_PX = 10;                     // a finger that moved further than this was scrolling, not tapping

// The shortest time between two starts of the same sound, in ms. Anything else: 25 ms.
const GAP = {
  tear: 140, fall: 140, slide: 200, riffle: 250, arrive: 250,
  tab: 45, select: 35, flip: 70, strips: 250, open: 150, close: 150, tiles: 250, fold: 120,
  windup: 250, soundOn: 300, copy: 300, stamp: 1500, rocket: 900,
};
// Sounds the visitor asked for with a press, and the mini-games' own: never dropped for being one too many.
const FREE = new Set(['select', 'flip', 'open', 'close', 'fold', 'windup', 'soundOn', 'copy', 'stamp',
  'bonk', 'fireShort', 'fireLong', 'tick', 'count', 'hit', 'perfect', 'win', 'fail']);
// A new turn of the pad silences what is left of the last landing.
const TURNS = new Set(['tear', 'fall', 'slide', 'riffle', 'rocket']);

const Ctor = () => (typeof window === 'undefined' ? undefined : window.AudioContext || window.webkitAudioContext);
const hidden = () => typeof document !== 'undefined' && document.hidden;
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const own = (table, key) => typeof key === 'string' && Object.prototype.hasOwnProperty.call(table, key);
// M switches sound on and off on the homepage and on /games (the page's own key handler calls
// toggleSound), so the press that wakes sound up must not be M itself.
const muteKey = event => (event.key === 'm' || event.key === 'M') && !event.ctrlKey && !event.metaKey && !event.altKey;

// ---------- the context ----------

// Makes or wakes sound; call it from a press. Whatever is not made yet is made now, all at once,
// because the caller wants a sound in this same press.
export function unlockAudio() {
  if (!makeContext()) return;
  while (makeNoise());
  if (context.state !== 'running') wake();
  // Listeners hear about it once this event is over, never in the middle of it.
  setTimeout(changed, 0);
}

// The context and its way to the speakers, made once. False where there is none: no Web Audio, no
// press yet, or the browser said no.
function makeContext() {
  if (context) return true;
  const Context = Ctor();
  if (!Context) return false;
  // Before the visitor's first real press a browser would refuse to start, and say so in the console.
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return false;
  try { context = new Context(); } catch { return false; }
  // A safety net, not a sound: everything up to -6 dBFS passes untouched and louder peaks are
  // rounded off smoothly. It has no memory, so it adds no delay and needs no time to settle.
  const scale = context.createGain();
  scale.gain.value = 1 / HEADROOM;
  const clipper = context.createWaveShaper();
  clipper.curve = softClip();
  clipper.oversample = 'none';
  scale.connect(clipper).connect(context.destination);
  master = context.createGain();
  master.gain.value = muted ? 0 : LEVEL;
  master.connect(scale);
  out = master;
  context.onstatechange = changed;
  // Fall silent with the tab, and pick up again on return.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { wake(); return; }
    try { context.suspend()?.catch?.(() => {}); } catch { /* already stopped */ }
  });
  return true;
}

// The three noises every paper sound is cut from, in the order they are made. Each one holds the page
// up for a moment (in Chrome on a laptop 2 to 10 ms, the crackle the longest; four times that on a
// slow phone), so the quiet wake below makes them one task at a time. Sound counts as started only
// once all three are there: until then play() drops what it is asked for, as 'locked'.
const NOISES = [
  () => { white = loopable(fillWhite); },
  () => { pink = loopable(fillPink); },
  () => { crackle = loopable(fillCrackle, .087); },
];
let noisesMade = 0;
const ready = () => noisesMade === NOISES.length;

// Makes the next noise that is still missing. False when there is none left, or no context yet.
function makeNoise() {
  if (!context || ready()) return false;
  NOISES[noisesMade]();
  noisesMade++;
  return true;
}

// The clipper's curve, over HEADROOM times full scale: the identity up to 0.5 (-6 dBFS), then a knee
// that meets it smoothly and never quite reaches full scale.
function softClip() {
  const n = 4097, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = HEADROOM * (2 * i / (n - 1) - 1), a = Math.abs(x);
    curve[i] = a <= .5 ? x : Math.sign(x) * (.5 + .5 * Math.tanh((a - .5) / .5));
  }
  return curve;
}

function wake() {
  if (!context || hidden()) return;
  try { context.resume()?.then?.(changed, () => {}); } catch { /* not allowed yet */ }
}

function changed() {
  if (!context || hidden()) return;
  const next = context.state === 'running' && ready() ? 'running' : 'locked';
  if (next === 'running' && waiting.length) flush();
  if (next === reported) return;
  reported = next;
  for (const listener of [...listeners]) {
    try { listener(next); } catch { /* a listener's trouble is its own */ }
  }
  tell();
}

// 'unsupported' (no Web Audio), 'locked' (needs a press first) or 'running'.
export function audioState() {
  return Ctor() ? reported : 'unsupported';
}

// Called with the new state whenever it changes; returns a function that stops the calls.
export function onAudioState(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

// What a sound button shows: 'none' (no Web Audio), 'off' (muted), 'on' (sound runs) or 'locked'
// (not muted, but sound has not started yet: the browser needs a press first, or it is still being made).
export function soundState() {
  if (!Ctor()) return 'none';
  if (muted) return 'off';
  return reported === 'running' ? 'on' : 'locked';
}

// Called with the new sound state whenever it changes; returns a function that stops the calls.
export function onSoundState(callback) {
  watchers.add(callback);
  return () => watchers.delete(callback);
}

function tell() {
  const state = soundState();
  if (state === told) return;
  told = state;
  for (const watcher of [...watchers]) {
    try { watcher(state); } catch { /* a watcher's trouble is its own */ }
  }
}

// The sound button and the M key: from 'locked' or 'off' sound comes on and the music box answers;
// from 'on' it goes off, silently. Call it from the press itself. Returns the new muted flag, for the
// caller to keep (progress.js), or null when there is no Web Audio.
export function toggleSound() {
  const state = soundState();
  if (state === 'none') return null;
  const off = state === 'on';
  setMuted(off);
  if (!off) { unlockAudio(); play('soundOn'); }
  return off;
}

// Wakes sound on the visitor's first real press anywhere on the page, as browsers require: a mouse
// button going down, a finger lifting after a tap, a key, a click. A finger that scrolled or swiped
// does not count, nor does the wheel. Left alone: a press on a sound button (anything inside
// [data-sound]) and the M key, which switch sound themselves and must still see it locked when their
// click or key arrives; and Escape, which a browser does not count. The listeners stay while sound
// is locked, so a press that does not count leaves them in place, and they come back if the browser
// suspends sound later. While muted they start nothing. Returns a function that removes them.
// Making sound holds the page up for a moment (measured in Chrome on a laptop: about 13 ms for the
// context, as the browser asks its audio service for the speakers, and 2 to 10 ms for each noise;
// four times that on a slow phone). Pass `later` to put that first making off until the page is
// calm: it is called from a task of its own, just after the press has been handled, with a function
// to run when the page is still (the homepage passes its pad's whenStill, so a press that turns the
// page makes sound after the landing). Then the context and each noise are made in tasks of their
// own, so a key pressed meanwhile waits for one of them at most, and anything that may move the page
// in between (a press, the wheel, a scroll, input still waiting to be handled) sends the rest back to
// `later`. Waking a context that exists already is cheap and happens in the press itself.
export function wakeOnPress({ later } = {}) {
  if (!Ctor()) return () => {};
  let on = false, touch = null, timer = 0, stirred = false;
  const stir = () => { stirred = true; };
  const build = () => {
    clearTimeout(timer);
    if (stirred || navigator.scheduling?.isInputPending?.()) { later(resume); return; }
    if (!context) { if (muted || !makeContext()) return; }
    else makeNoise();
    if (ready()) unlockAudio(); // all there: it starts, and everyone is told
    else timer = setTimeout(build);
  };
  // `later` calls this once the page is calm: what stirred it before no longer counts.
  const resume = () => { stirred = false; build(); };
  const wake = event => {
    stirred = true;
    const type = event.type;
    if (type === 'touchstart') {
      const finger = event.touches.length === 1 ? event.touches[0] : null;
      touch = finger && { x: finger.clientX, y: finger.clientY };
      return;
    }
    if (type === 'touchend') {
      const from = touch, finger = event.changedTouches[0];
      touch = null;
      if (!from || !finger || Math.abs(finger.clientX - from.x) > SWIPE_PX || Math.abs(finger.clientY - from.y) > SWIPE_PX) return;
    }
    if (type === 'pointerdown' && event.pointerType !== 'mouse') return; // a finger counts when it lifts
    if (type === 'keydown' && (event.key === 'Escape' || muteKey(event))) return;
    const target = event.target;
    if (typeof Element !== 'undefined' && target instanceof Element && target.closest('[data-sound]')) return;
    if (muted) return;
    if (ready() || typeof later !== 'function') { unlockAudio(); return; }
    clearTimeout(timer);
    timer = setTimeout(() => { if (!ready()) later(resume); });
  };
  const set = want => {
    if (want === on) return;
    on = want;
    for (const type of PRESSES) {
      if (on) window.addEventListener(type, wake, { capture: true, passive: true });
      else window.removeEventListener(type, wake, true);
    }
    for (const type of STIRS) {
      if (on) window.addEventListener(type, stir, { capture: true, passive: true });
      else window.removeEventListener(type, stir, true);
    }
  };
  const follow = () => set(reported !== 'running');
  follow();
  listeners.add(follow);
  return () => { listeners.delete(follow); set(false); clearTimeout(timer); };
}

// The lyre's samples and the mini-game loops share this context and master volume.
export const audioOut = () => context && { context, master };

export function setMuted(value) {
  muted = Boolean(value);
  if (muted) for (const job of waiting.splice(0)) note(job.entry, false, 'muted');
  tell();
  if (!master) return;
  const gain = master.gain, t = context.currentTime;
  gain.cancelScheduledValues(t);
  gain.setValueAtTime(gain.value, t);
  // Off: a quick fade (anything still ringing must not click). On: up within 8 ms, so the chime
  // that answers the press is heard from its first tick.
  if (muted) gain.setTargetAtTime(0, t, .02);
  else gain.linearRampToValueAtTime(LEVEL, t + .008);
}

// ---------- playing ----------

export function play(name, ...args) {
  const entry = probe(name, args);
  if (!own(SOUNDS, name)) return note(entry, false, 'unknown');
  if (!Ctor()) return note(entry, false, 'unsupported');
  if (!context || !ready()) return note(entry, false, 'locked');
  if (muted) return note(entry, false, 'muted');
  if (hidden()) return note(entry, false, 'hidden');
  if (context.state === 'running') return start(name, args, entry);
  if (context.state === 'closed') return note(entry, false, 'closed');
  // Still waking up (resume() takes a moment): play it as soon as the context runs, if that is soon.
  note(entry, false, 'waiting');
  waiting.push({ name, args, entry, asked: performance.now() });
  wake();
  setTimeout(expire, WAIT_MS + 20);
}

function flush() {
  const now = performance.now();
  for (const job of waiting.splice(0)) {
    if (muted) note(job.entry, false, 'muted');
    else if (now - job.asked > WAIT_MS) note(job.entry, false, 'timeout');
    else {
      start(job.name, job.args, job.entry);
      if (job.entry?.played) job.entry.waited = Math.round(now - job.asked);
    }
  }
}

function expire() {
  const now = performance.now();
  for (let i = waiting.length - 1; i >= 0; i--) {
    if (now - waiting[i].asked <= WAIT_MS) continue;
    note(waiting[i].entry, false, 'timeout');
    waiting.splice(i, 1);
  }
}

function start(name, args, entry) {
  // The pad is moving on: what is left of the last landing stays silent. A sheet closing: its title
  // tiles that have not landed yet stay silent. Both even if this sound itself is skipped below.
  if (TURNS.has(name)) hushLanding();
  if (name === 'close') hushTiles();
  const now = performance.now();
  if (now - (lastStart.get(name) ?? -Infinity) < (GAP[name] ?? 25)) return note(entry, false, 'throttled');
  // A turn re-aimed further the same way (keys pressed while the pad is still moving): the riffle
  // already under way carries it, so riffles never pile up.
  const way = name === 'riffle' ? Math.sign(+args[2] || 0) : 0;
  if (way && way === lastRiffle.dir && now - lastRiffle.at < SAME_WAY_MS) return note(entry, false, 'moving');
  const t = context.currentTime;
  for (let i = voices.length - 1; i >= 0; i--) if (voices[i] <= t) voices.splice(i, 1);
  if (!FREE.has(name) && voices.length >= MAX_VOICES) return note(entry, false, 'voices');
  // A little ahead of now: the audio thread may already be one block past currentTime, and an
  // envelope that starts in the past jumps straight to its peak, which clicks.
  base = t + Math.min(.03, Math.max(.01, context.baseLatency || 0));
  end = base;
  notes = [];
  building = entry;
  let made;
  try { made = SOUNDS[name](...args); } catch { made = false; }
  const heard = notes;
  notes = null;
  building = null;
  out = master;
  if (made === false) return note(entry, false, 'nothing');
  lastStart.set(name, now);
  if (name === 'riffle') lastRiffle = { at: now, dir: way };
  voices.push(end);
  note(entry, true);
  if (entry && heard.length) entry.notes = heard;
}

// Tests can see every request: set window.__sfxProbe = [] and each play() adds
// { name, args, t, played, reason?, hushed? } to it. Nothing is written anywhere else.
function probe(name, args) {
  const list = typeof window !== 'undefined' ? window.__sfxProbe : undefined;
  if (!Array.isArray(list)) return null;
  const entry = { name, args: args.map(arg => (Array.isArray(arg) ? [...arg] : arg)), t: performance.now(), played: false };
  list.push(entry);
  return entry;
}

function note(entry, played, reason) {
  if (!entry) return;
  entry.played = played;
  if (reason) entry.reason = reason;
  else delete entry.reason;
}

// ---------- groups that a later event can silence ----------

// Voices built after this go to a group of their own, which can be faded out before they are heard.
function group() {
  const bus = context.createGain();
  bus.connect(master);
  out = bus;
  return bus;
}

function fade(bus) {
  const t = context.currentTime;
  bus.gain.setValueAtTime(1, t);
  bus.gain.linearRampToValueAtTime(0, t + .015);
}

// A turn that starts before the landing's motif has begun (or before its last flick, when there is
// no motif) silences the rest. A motif already ringing is left to ring out.
function hushLanding() {
  const last = landing;
  landing = null;
  if (!last || context.currentTime >= last.until - .005) return;
  fade(last.bus);
  if (last.entry) last.entry.hushed = true;
  if (!last.motif) return;
  const { entry, id, previous } = last.motif;
  note(entry, false, 'cancelled');
  if (previous === undefined) motifLast.delete(id);
  else motifLast.set(id, previous);
}

function hushTiles() {
  const last = tileRun;
  tileRun = null;
  if (!last || context.currentTime >= last.until - .005) return;
  fade(last.bus);
  if (last.entry) last.entry.hushed = true;
}

// ---------- raw material ----------

// 1.5 s of noise to cut sounds from, its ends blended so it loops without a seam. White and pink are
// scaled to their peak. Crackle (`level` given) has its rarest, loudest cracks rounded off and is
// scaled by its RMS, so every visit's crackle is equally loud and no single crack stands out.
function loopable(fill, level) {
  const rate = context.sampleRate, size = Math.round(rate * 1.5), blend = Math.round(rate * .05);
  const raw = new Float32Array(size + blend);
  fill(raw, rate);
  const buffer = context.createBuffer(1, size, rate), data = buffer.getChannelData(0);
  for (let i = 0; i < size; i++) data[i] = raw[i];
  for (let i = 0; i < blend; i++) data[i] = raw[i] * Math.sqrt(i / blend) + raw[size + i] * Math.sqrt(1 - i / blend);
  let sum = 0;
  for (let i = 0; i < size; i++) sum += data[i];
  const mean = sum / size;
  for (let i = 0; i < size; i++) data[i] -= mean;
  if (level) {
    // The knee: the size of the crack that 99.9 % of samples stay under, read off a histogram (a
    // sort of the whole buffer held the page up for over 10 ms).
    let top = 0;
    for (let i = 0; i < size; i++) top = Math.max(top, Math.abs(data[i]));
    const BINS = 2048, bins = new Uint32Array(BINS), step = (top || 1) / BINS;
    for (let i = 0; i < size; i++) bins[Math.min(BINS - 1, Math.floor(Math.abs(data[i]) / step))]++;
    let below = 0, bin = 0;
    const rank = Math.floor(size * .999);
    while (bin < BINS - 1 && below + bins[bin] <= rank) below += bins[bin++];
    const knee = (bin + (rank - below + .5) / (bins[bin] || 1)) * step || 1;
    let energy = 0;
    for (let i = 0; i < size; i++) { data[i] = knee * Math.tanh(data[i] / knee); energy += data[i] * data[i]; }
    const gain = level / (Math.sqrt(energy / size) || 1);
    for (let i = 0; i < size; i++) data[i] *= gain;
    return buffer;
  }
  let peak = 0;
  for (let i = 0; i < size; i++) peak = Math.max(peak, Math.abs(data[i]));
  for (let i = 0; i < size; i++) data[i] /= peak || 1;
  return buffer;
}

function fillWhite(data) {
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}

// Softer, darker noise for air: paper moving rather than paper breaking.
function fillPink(data) {
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < data.length; i++) {
    const w = Math.random() * 2 - 1;
    b0 = .99765 * b0 + w * .099046;
    b1 = .963 * b1 + w * .2965164;
    b2 = .57 * b2 + w * 1.0526913;
    data[i] = b0 + b1 + b2 + w * .1848;
  }
}

// Paper fibres snapping: about 1400 tiny cracks a second, from faint to now and then a loud one.
function fillCrackle(data, rate) {
  for (let t = 0; t < data.length;) {
    t += 1 + Math.round(-Math.log(1 - Math.random()) * rate / 1400);
    const size = (.3 + .7 * Math.random() ** 3) * (Math.random() < .5 ? 1 : -1);
    const span = 8 + Math.round(Math.random() * rate * .0012);
    for (let i = 0; i < span && t + i < data.length; i++) data[t + i] += size * (Math.random() * 2 - 1) * (1 - i / span) ** 2;
  }
}

// ---------- building blocks ----------

// Up in `attack`, held, then down 60 dB over `decay` and on to silence: no clicks at either end.
function envelope(param, begin, peak, attack, hold, decay) {
  const top = begin + Math.max(attack, .0005), fall = top + Math.max(hold, 0);
  param.setValueAtTime(0, begin);
  param.linearRampToValueAtTime(peak, top);
  if (hold > 0) param.setValueAtTime(peak, fall);
  param.exponentialRampToValueAtTime(peak / 1000, fall + Math.max(decay, .002));
  param.linearRampToValueAtTime(0, fall + Math.max(decay, .002) + .006);
  return fall + Math.max(decay, .002) + .012;
}

function biquad(type, frequency, q, begin) {
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(frequency, begin);
  filter.Q.value = q;
  return filter;
}

// Filtered noise. `to` is a frequency to sweep to by the end, or a list of [frequency, seconds].
function noise({ buffer = white, at = 0, volume = .2, attack = .004, hold = 0, decay = .1,
  type = 'bandpass', freq = 1500, to, q = .9, hp, lp, rate = 1 } = {}) {
  if (!(volume > 0)) return;
  const begin = base + at;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  if (rate !== 1) source.playbackRate.value = rate;
  let node = source;
  if (hp) node = node.connect(biquad('highpass', hp, -3, begin));
  const main = biquad(type, freq, q, begin);
  if (Array.isArray(to)) for (const [f, t] of to) main.frequency.exponentialRampToValueAtTime(f, begin + t);
  else if (to) main.frequency.exponentialRampToValueAtTime(to, begin + attack + hold + decay);
  node = node.connect(main);
  if (lp) node = node.connect(biquad('lowpass', lp, -3, begin));
  const gain = context.createGain();
  gain.gain.value = 0; // silent until the envelope starts (a gain starts at 1, and a source can begin a frame early)
  const stop = envelope(gain.gain, begin, volume, attack, hold, decay);
  node.connect(gain).connect(out);
  source.start(begin, Math.random() * buffer.duration);
  source.stop(stop);
  if (stop > end) end = stop;
  return source;
}

function tone(freq, { type = 'sine', at = 0, attack = .003, hold = 0, decay = .1, volume = .1, to, glide } = {}) {
  if (!(volume > 0)) return;
  const begin = base + at;
  const osc = context.createOscillator(), gain = context.createGain();
  gain.gain.value = 0;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, begin);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, begin + (glide ?? attack + hold + decay));
  const stop = envelope(gain.gain, begin, volume, attack, hold, decay);
  osc.connect(gain).connect(out);
  osc.start(begin);
  osc.stop(stop);
  if (stop > end) end = stop;
  return osc;
}

// The old tone(): a note that starts at `volume` and dies away over `duration`.
function beep(freq, { type = 'triangle', at = 0, duration = .1, volume = .2, to } = {}) {
  notes?.push([+at.toFixed(3), freq]);
  tone(freq, { type, at, attack: .003, decay: Math.max(.01, duration - .003), volume, to, glide: duration });
}

// A low note with its first overtones. A phone's small speaker cannot play the note itself, but it
// plays the overtones, and the ear still hears the note.
function body(freq, { at = 0, duration = .14, volume = .2, to, partials = [1, .8, .45, .22] } = {}) {
  notes?.push([+at.toFixed(3), freq]);
  partials.forEach((level, k) => tone(freq * (k + 1), {
    at, attack: .004, decay: Math.max(.03, duration * (1 - .2 * k)), volume: volume * level,
    to: to && to * (k + 1), glide: duration,
  }));
}

// One tooth of a music-box comb: a clear note with a slow shimmer, a faint octave, and a bright
// metal ping that dies at once. High teeth ring shorter.
function chime(freq, { at = 0, volume = .1, decay, ping = 1 } = {}) {
  notes?.push([+at.toFixed(3), freq]);
  const ring = decay ?? Math.min(1.3, .85 * Math.sqrt(1000 / freq));
  tone(freq, { at, attack: .002, decay: ring, volume });
  tone(freq * 1.0016, { at, attack: .002, decay: ring * .8, volume: volume * .3 });
  tone(freq * 2, { at, attack: .002, decay: ring * .35, volume: volume * .1 });
  if (ping > 0 && freq * 6.27 < 9000) tone(freq * 6.27, { at, attack: .0008, decay: .045, volume: volume * .25 * ping });
  if (ping > 0) noise({ at, freq: 3400, q: 1.2, lp: 6000, attack: .0005, decay: .006, volume: volume * .5 * ping });
}

// A pop-up piece snapping upright: a dry flap of card and the faint tup of its crease.
function flick(at, i = 0) {
  noise({ at, freq: 2000 + 300 * (i % 3) + Math.random() * 200, q: 1.6, lp: 7000, attack: .0015, decay: .032, volume: 3.9 });
  noise({ buffer: crackle, at, freq: 3200, q: 1.2, lp: 6000, attack: .0006, decay: .007, volume: 1.8 });
  tone(420 - i * 15, { at, to: 300 - i * 10, attack: .002, decay: .035, volume: .07 });
}

// A sheet settling flat on the pad: the air it pushes out from under it, and a soft slap.
function pat(at, size = 1) {
  noise({ buffer: pink, at: Math.max(0, at - .012), type: 'lowpass', freq: 1400, to: [[500, .08]], q: 0, hp: 180, attack: .012, decay: .07, volume: 1.6 * size });
  noise({ at, freq: 720, q: 1.4, attack: .0015, decay: .035, volume: 1.6 * size });
  noise({ at: at + .002, freq: 1600, q: 1.3, lp: 6000, attack: .0012, decay: .02, volume: .9 * size });
  tone(210, { at, to: 140, glide: .06, attack: .002, decay: .06, volume: .07 * size });
}

// A rubber stamp coming down on paper.
function thunk(at, size = 1) {
  tone(150, { at, to: 90, glide: .1, attack: .002, decay: .1, volume: .1 * size });
  noise({ buffer: pink, at, type: 'lowpass', freq: 1100, to: [[300, .05]], q: 0, hp: 150, attack: .001, decay: .05, volume: .9 * size });
  noise({ at, freq: 1300, q: 1.1, lp: 6000, attack: .001, decay: .025, volume: .75 * size });
}

// A dry knock of wood: a metronome, a pencil, a ratchet.
function knock(at, { freq = 2600, pitch = 1250, size = 1 } = {}) {
  noise({ at, freq, q: 3, lp: 6500, attack: .0005, decay: .009, volume: .35 * size });
  tone(pitch, { at, attack: .0005, decay: .02, volume: .1 * size });
}

// n sheets flick past in `seconds`, timed to the page's own easing: sparse, quick, sparse.
function riffleSound(n, seconds) {
  const count = Math.max(1, Math.min(12, Math.round(n) || 1));
  const span = Math.max(.15, Math.min(2, +seconds || .7));
  for (let k = 1; k <= count; k++) {
    const y = (k - .5) / count;
    const x = y < .5 ? Math.cbrt(y / 4) : 1 - Math.cbrt(2 * (1 - y)) / 2;
    const speed = x < .5 ? 4 * x * x : 4 * (1 - x) ** 2;
    const v = .55 + .45 * speed;
    noise({ at: x * span, freq: 1300 + Math.random() * 900, q: 1.1, lp: 7000, attack: .004, decay: .05 + .04 * (1 - speed), volume: 3.3 * v });
    noise({ buffer: pink, at: x * span, freq: 900, q: 1, hp: 300, attack: .008, decay: .06, volume: 1.6 * v });
    noise({ buffer: crackle, at: x * span + .002, freq: 2600 + Math.random() * 600, q: 1.4, lp: 6000, attack: .0008, decay: .01, volume: 2 * v });
  }
  noise({ buffer: pink, freq: 800, to: [[1500, span * .5], [900, span]], q: .8, hp: 300, attack: span * .45, decay: span * .55, volume: .9 });
}

// Which pop-up pieces stand up, by their stagger slot (the CSS --li): a list such as [0, 2], or the
// old count n (slots 0 to n-1). At most four; none with reduced motion, where the pieces do not move.
function liftSlots(lifts) {
  if (still()) return [];
  const list = Array.isArray(lifts) ? lifts : Array.from({ length: Math.max(0, Math.min(4, Math.round(+lifts) || 0)) }, (_, i) => i);
  const slots = list.map(Number).filter(Number.isFinite).map(li => Math.max(0, Math.min(5, Math.round(li))));
  return [...new Set(slots)].sort((a, b) => a - b).slice(0, 4);
}

// ---------- the posters' motifs ----------
// One music box for the whole pad, tuned to C major pentatonic (C D E G A). It has no F and no B,
// so the lyre's tune (re fa la sol) cannot turn up in any motif, and no motif climbs a minor then a
// major third the way that tune begins. render.mjs checks both.
const C5 = 523.25, E5 = 659.26, G5 = 783.99, A4 = 440;
const C6 = 1046.5, D6 = 1174.66, E6 = 1318.51, G6 = 1567.98, A6 = 1760, C7 = 2093, E7 = 2637.02;
const V = .14; // a motif's loudest note

const MOTIFS = {
  // The box opens: an open fifth.
  cover: at => { chime(C6, { at, volume: V * 1.08 }); chime(G6, { at: at + .12, volume: V * .92 }); },
  // A lyre strum: four strings brushed at once (four notes together are loud, so each is soft).
  'music-elf': at => [C5, E5, G5, C6].forEach((f, i) => chime(f, { at: at + i * .018, volume: V * (.45 + i * .05) })),
  // Wind chimes over the islands, on a breath of wind.
  'sky-studio': at => {
    noise({ buffer: pink, at, freq: 900, to: 2000, q: .7, hp: 300, attack: .14, decay: .3, volume: .25 });
    chime(G6, { at: at + .04, volume: V * 1.1 });
    chime(E6, { at: at + .2, volume: V * 1.05 });
  },
  // The true fire's beat from the game: short, short, long.
  'lost-light': at => {
    chime(E5, { at, volume: V * .8, decay: .22, ping: .5 });
    chime(E5, { at: at + .1, volume: V * .7, decay: .22, ping: .5 });
    chime(A4, { at: at + .2, volume: V, decay: 1.1, ping: .5 });
  },
  // A postmark, then a buoy bell rocking twice.
  'tide-echo': at => { thunk(at, .6); chime(G5, { at: at + .08, volume: V }); chime(G5, { at: at + .38, volume: V * .6 }); },
  // Two beats of the game's metronome, then the robot is back in tune.
  rhythm: at => { knock(at); knock(at + .125); chime(C6, { at: at + .25, volume: V * .9 }); chime(G6, { at: at + .25, volume: V * .5 }); },
  // A pencil tap, and a question.
  research: at => { knock(at, { freq: 3600, pitch: 2400, size: .8 }); chime(D6, { at: at + .07, volume: V * 1.05 }); chime(E6, { at: at + .2, volume: V * 1.05 }); },
  // The museum's door chime, ringing on in a big hall.
  museum: at => [E6, C6].forEach((f, i) => {
    chime(f, { at: at + i * .22, volume: V * .9, decay: 1.4 });
    chime(f, { at: at + i * .22 + .11, volume: V * .18, decay: 1.2, ping: 0 });
  }),
  // A star, touched.
  about: at => { chime(C7, { at, volume: V * .85, decay: .5 }); chime(E7, { at: at + .05, volume: V * .8, decay: .6 }); },
  // Mi, re, do: the last page.
  contact: at => [E6, D6, C6].forEach((f, i) => chime(f, { at: at + i * .12, volume: V * (1.08 - i * .08) })),
};

// A landing books its poster's motif a moment later (on the landing's own group, so a visitor who
// keeps turning does not hear it). Returns what is needed to take the booking back, or null.
function bookMotif(id, at) {
  if (!own(MOTIFS, id)) return null;
  const entry = probe('motif', [id]);
  if (entry) entry.via = 'arrive';
  const now = performance.now(), previous = motifLast.get(id);
  if (now - (previous ?? -Infinity) < MOTIF_REST_MS) { note(entry, false, 'resting'); return null; }
  const outer = notes;
  notes = [];
  MOTIFS[id](at);
  if (entry) entry.notes = notes;
  notes = outer;
  motifLast.set(id, now + at * 1000);
  note(entry, true);
  return { entry, id, previous };
}

// ---------- the sounds ----------

const SOUNDS = {
  // --- the pad ---
  // Turning forward: the top sheet strains at the glue, rips off along its top edge and flies away.
  tear: () => {
    for (let i = 0; i < 3; i++) noise({ buffer: crackle, at: .004 + i * (.008 + Math.random() * .01), freq: 2600 + Math.random() * 1400, q: 1.4, lp: 7000, attack: .0008, decay: .01, volume: .6 });
    noise({ buffer: crackle, at: .012, freq: 1700, to: [[3000, .1], [2000, .25]], q: .75, hp: 800, lp: 7000, attack: .025, hold: .09, decay: .15, volume: 3.2 });
    noise({ at: .015, freq: 1400, to: [[2500, .09], [1700, .23]], q: 1.1, lp: 7000, attack: .03, hold: .07, decay: .14, volume: .55 });
    noise({ buffer: pink, at: .16, freq: 700, to: 1600, q: .9, hp: 280, attack: .08, decay: .2, volume: .8 });
  },
  // Turning back: the sheet above comes down through the air, the air under it rising as it nears
  // the pad, and settles flat `landIn` seconds from now.
  fall: (landIn = .24) => {
    const land = Math.max(.05, Math.min(1.2, +landIn || .24));
    noise({ buffer: pink, freq: 2000, to: [[600, land + .02]], q: 1.8, hp: 320, lp: 4500, attack: land * .75, hold: Math.max(0, land * .25 - .01), decay: .08, volume: 1.9 });
    pat(land);
  },
  // No.01's two screens slide past each other on the same sheet: no tearing, just paper on paper.
  slide: (dir = 1) => {
    const [from, to] = dir < 0 ? [900, 560] : [560, 900];
    noise({ buffer: pink, freq: from, to, q: .8, hp: 260, attack: .07, hold: .06, decay: .2, volume: 1.7 });
    noise({ buffer: crackle, freq: 1500, q: .9, rate: .55, lp: 5000, attack: .05, hold: .08, decay: .15, volume: 1.3 });
  },
  // A jump of n stops: one riffle, a flick for every sheet that goes by. `dir` (1 forward, -1 back,
  // optional) lets a re-aimed jump the same way stay quiet while the last riffle is still going.
  riffle: (n = 3, seconds = .7) => riffleSound(n, seconds),
  // A sheet comes to rest: its pop-up pieces stand up, then its motif (`id` is the stop's id).
  // `lifts` lists the --li slots of the pieces shown at this size (or, as before, how many there are).
  arrive: (id, lifts = 0) => {
    // The lyre's own stop stays quiet: the visitor is about to play its strings.
    if (id === 'music-elf-lyre') return false;
    hushLanding();
    const slots = liftSlots(lifts);
    const bus = group();
    slots.forEach((li, i) => flick(.045 + li * .06, i));
    const last = slots.length ? .045 + slots[slots.length - 1] * .06 : null;
    const motifAt = last === null ? .12 : last + .1;
    const motif = bookMotif(id, motifAt);
    if (!slots.length && !motif) { bus.disconnect(); return false; }
    landing = { bus, motif, until: base + (motif ? motifAt : last + .04), entry: building };
  },

  // --- the bar, the cover, the contents ---
  // A cover tab lifting under the mouse: barely there.
  tab: () => {
    noise({ buffer: crackle, freq: 2400, q: 1.2, lp: 6000, attack: .0008, decay: .012, volume: 2 });
    noise({ freq: 1800, q: 2, lp: 6000, attack: .002, decay: .02, volume: 1.3 });
  },
  // The contents: strips of paper dealt in from the side, one after another.
  strips: (n = 10) => {
    const count = Math.max(1, Math.min(12, Math.round(n) || 10));
    for (let i = 0; i < count; i++) {
      noise({ buffer: pink, at: .02 + i * .03, freq: 1300 + 50 * i, q: 1.3, hp: 400, lp: 6000, attack: .006, decay: .045, volume: 3.6 * (1 - i * .04) });
      noise({ buffer: crackle, at: .045 + i * .03, freq: 2600, q: 1.4, lp: 6000, attack: .0008, decay: .008, volume: 1.3 * (1 - i * .04) });
    }
    noise({ buffer: pink, freq: 900, to: 1400, q: .8, hp: 300, attack: .08, decay: .25, volume: 1 });
  },
  // A small dry tick: moving through a list, picking a card.
  select: () => {
    tone(1320, { attack: .001, decay: .03, volume: .45 });
    noise({ freq: 2400, q: 2, lp: 6000, attack: .0006, decay: .015, volume: 2.2 });
    noise({ buffer: crackle, freq: 2600, q: 1.4, lp: 6000, attack: .0005, decay: .006, volume: 1.5 });
  },
  // Sound turned on: the music box's key clicks twice and it sings.
  soundOn: () => {
    knock(.012, { freq: 3000, pitch: 1900, size: .5 });
    knock(.072, { freq: 3200, pitch: 2000, size: .5 });
    chime(C6, { at: .14, volume: .2 });
    chime(E6, { at: .14, volume: .15 });
  },
  // Copying an address: a slip torn off a flyer's fringe, and a small ding.
  copy: () => {
    noise({ buffer: crackle, freq: 2800, to: 3400, q: .9, lp: 6500, attack: .004, hold: .015, decay: .035, volume: 1.1 });
    chime(A6, { at: .07, volume: .22, decay: .5 });
  },
  // The lyre has been played right: a rubber stamp on the rosette, and a glint.
  stamp: () => { thunk(0, 2.3); chime(E7, { at: .14, volume: .22, decay: .45 }); },
  // A paper rocket: a puff at launch, a fizz and a whistle climbing away.
  rocket: () => {
    tone(150, { to: 95, glide: .1, attack: .003, decay: .1, volume: .14 });
    noise({ buffer: pink, type: 'lowpass', freq: 900, q: 0, hp: 150, attack: .003, decay: .06, volume: 1.2 });
    noise({ freq: 900, to: 3200, q: 1, lp: 7000, attack: .12, hold: .25, decay: .3, volume: .9 });
    tone(520, { to: 1560, glide: .55, attack: .06, hold: .3, decay: .25, volume: .12 });
  },

  // --- the opened work ---
  // The sheet slides up over the page.
  open: () => {
    noise({ buffer: pink, freq: 500, to: 1400, q: .8, hp: 250, attack: .03, hold: .05, decay: .32, volume: 1.85 });
    noise({ freq: 1500, q: 1.2, lp: 6000, attack: .002, decay: .03, volume: .5 });
  },
  // The sheet slides back down, quicker and quicker, and is gone.
  close: () => noise({ buffer: pink, freq: 1400, to: 520, q: .8, hp: 250, attack: .26, decay: .12, volume: 1.85 }),
  // The title tiles drop onto the sheet one by one (a close before they land silences the rest).
  tiles: (n = 4) => {
    if (still()) return false;
    const count = Math.max(1, Math.min(8, Math.round(n) || 4));
    const bus = group();
    for (let i = 0; i < count; i++) {
      tone(560 - 20 * i, { at: .285 + .06 * i, to: 420 - 15 * i, attack: .002, decay: .045, volume: .4 });
      noise({ at: .285 + .06 * i, freq: 1400, q: 1.2, lp: 6000, attack: .001, decay: .02, volume: 1.8 });
    }
    tileRun = { bus, until: base + .285 + .06 * (count - 1), entry: building };
  },
  // The next picture: a photo card flipped over.
  flip: (dir = 1) => {
    noise({ buffer: pink, freq: 1500, to: dir < 0 ? 1100 : 2300, q: 1.3, hp: 450, lp: 6000, attack: .005, decay: .07, volume: 4 });
    noise({ buffer: crackle, at: .04, freq: 3000, q: 1.2, lp: 6000, attack: .0006, decay: .008, volume: 2 });
  },
  // Into the mini-game: a strip pulled loose, and a ting.
  windup: () => {
    noise({ freq: 1500, to: 3000, q: 1, lp: 6000, attack: .01, decay: .07, volume: .5 });
    chime(G6, { at: .08, volume: .2, decay: .6 });
  },
  // Out of the mini-game: paper folded flat.
  fold: () => {
    noise({ buffer: pink, freq: 1300, to: 650, q: .9, hp: 300, attack: .04, decay: .16, volume: 2.9 });
    noise({ at: .1, freq: 2000, q: 1.5, lp: 6000, attack: .001, decay: .015, volume: 1.4 });
  },

  // --- the mini-games' own ---
  // The same notes as before, at the level of the paper around them; the low ones carry overtones so
  // a phone still plays them. tick is the metronome of the No.05 game: the knock of its poster motif.
  bonk: () => {
    body(277, { to: 185, duration: .11, volume: .32, partials: [.6, .8, .5, .3] });
    noise({ freq: 1100, q: 1.5, lp: 6000, attack: .001, decay: .02, volume: .8 });
  },
  fireShort: () => {
    body(262, { duration: .14, volume: .32, partials: [.7, .8, .5, .3] });
    noise({ buffer: pink, freq: 800, q: .8, hp: 300, attack: .005, decay: .07, volume: .6 });
  },
  fireLong: () => {
    body(196, { duration: .5, volume: .19, partials: [.6, .8, .6, .35] });
    noise({ buffer: pink, freq: 700, q: .8, hp: 300, attack: .008, decay: .12, volume: .5 });
  },
  tick: () => knock(0, { size: 4.4 }),
  count: () => beep(660, { type: 'sine', duration: .07, volume: .44 }),
  hit: () => beep(880, { duration: .08, volume: .6 }),
  perfect: () => { beep(1175, { duration: .06, volume: .54 }); beep(1568, { at: .05, duration: .1, volume: .43 }); },
  // Sol, do, mi, sol: a rising major arpeggio (it used to rise mi, sol, si, mi, a minor third then a
  // major third, the way the lyre's tune begins).
  win: () => [784, 1047, 1319, 1568].forEach((f, i) => beep(f, { at: i * .07, duration: .16, volume: .5 })),
  fail: () => body(330, { to: 165, duration: .32, volume: .3, partials: [1, .7, .35] }),
};
