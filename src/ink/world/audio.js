// The world's sound. The effects are synthesised with the Web Audio API; the music is a recording
// (composed and rendered by scripts/music) that loops.
//
// Everything runs through one master gain, so muting is one switch. Three kinds of sound hang off it:
//   - one-shots, a note or a burst of noise for something that just happened;
//   - the jet and the air of flight (jet.js), always running and only changing level. These and the
//     one-shots share a compressor, so nothing clips when they pile up;
//   - the music, which goes round the compressor: an effect should not make the music duck.
// A browser will not let a page make sound until the visitor has touched it, so nothing exists until
// `unlock()` is called from a click, a tap or a key press.
import { createJet } from './jet.js'
import { at } from '../../base.js'

const MUTED = 'ink-muted'

// D major pentatonic, climbing: one rung for each star collected. The music is in D major too, so
// whatever chimes is in tune with whatever is playing.
const LADDER = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99, 880, 987.77, 1174.66, 1318.51, 1479.98, 1760, 1975.53]
// The music: 回声八音盒 (The Echo Box), a waltz for a music box, 48 bars of three at 100 beats a
// minute. The file is the loop and then its tail (the last notes and the room ringing out); `loop` is
// how many seconds in the next pass has to begin, on top of that tail, for the join to be seamless.
// It is an MP3 because every browser can decode one (AAC is missing from some, VS Code's own among them).
const MUSIC = { file: at('/audio/echo-box.mp3'), loop: 48 * 3 * 60 / 100, level: 0.7 }

export function createAudio() {
  let ctx, master, fx, music, space, meter, noiseBuffer, softBuffer, jet
  let muted = false
  try { muted = localStorage.getItem(MUTED) === '1' } catch { /* private mode: start with sound on */ }
  let ducked = false, song

  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    master = ctx.createGain()
    master.gain.value = muted ? 0 : 1
    master.connect(ctx.destination)
    // for tests and tuning: how loud the mix is right now
    meter = ctx.createAnalyser()
    meter.fftSize = 512
    master.connect(meter)
    const squash = ctx.createDynamicsCompressor()
    squash.threshold.value = -14
    squash.ratio.value = 6
    squash.connect(master)
    fx = ctx.createGain()
    fx.gain.value = 0.9
    fx.connect(squash)
    music = ctx.createGain()
    music.gain.value = MUSIC.level
    music.connect(master)

    // "space": an echo that feeds itself, darker each time round. Bells and chimes are sent here.
    space = ctx.createGain()
    const delay = ctx.createDelay(1), feedback = ctx.createGain(), dark = ctx.createBiquadFilter(), wet = ctx.createGain()
    delay.delayTime.value = 0.36
    feedback.gain.value = 0.42
    dark.type = 'lowpass'
    dark.frequency.value = 2200
    wet.gain.value = 0.5
    space.connect(delay).connect(dark).connect(feedback).connect(delay)
    dark.connect(wet).connect(master)

    // two seconds of white noise, shared by everything that hisses
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    // and four of soft noise: each sample leans on the last, so the hiss is gone and what is left
    // is breath and rumble: the puff of leaving the ground
    softBuffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
    const soft = softBuffer.getChannelData(0)
    let held = 0, loudest = 0
    for (let i = 0; i < soft.length; i++) {
      held = (held + 0.02 * (Math.random() * 2 - 1)) / 1.02
      soft[i] = held
      loudest = Math.max(loudest, Math.abs(held))
    }
    for (let i = 0; i < soft.length; i++) soft[i] /= loudest

    jet = createJet(ctx, fx)
    startMusic()
  }

  // ---- one-shots
  // a note: `to` glides the pitch there, `at` delays it, `echo` sends some of it out into space
  function tone(freq, type, duration, gain, { to, at = 0, lpf = 4000, attack = 0.005, echo = 0, dest = fx } = {}) {
    if (!ctx) return
    const start = ctx.currentTime + at
    const osc = ctx.createOscillator(), filter = ctx.createBiquadFilter(), level = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, start)
    if (to) osc.frequency.exponentialRampToValueAtTime(to, start + duration)
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(lpf, start)
    level.gain.setValueAtTime(0.0001, start)
    level.gain.exponentialRampToValueAtTime(gain, start + attack)
    level.gain.exponentialRampToValueAtTime(0.0008, start + duration)
    osc.connect(filter).connect(level).connect(dest)
    if (echo) {
      const send = ctx.createGain()
      send.gain.value = echo
      level.connect(send).connect(space)
    }
    osc.start(start)
    osc.stop(start + duration + 0.02)
  }
  // a burst of noise through a band that can sweep from one frequency to another
  function noise(duration, gain, { from = 1200, to, q = 0.8, type = 'bandpass', at = 0, soft = false } = {}) {
    if (!ctx) return
    const start = ctx.currentTime + at
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), level = ctx.createGain()
    source.buffer = soft ? softBuffer : noiseBuffer
    filter.type = type
    filter.Q.value = q
    filter.frequency.setValueAtTime(from, start)
    if (to) filter.frequency.exponentialRampToValueAtTime(to, start + duration)
    level.gain.setValueAtTime(gain, start)
    level.gain.exponentialRampToValueAtTime(0.0008, start + duration)
    source.connect(filter).connect(level).connect(fx)
    source.start(start, Math.random())
    source.stop(start + duration + 0.02)
  }

  let foot = 0
  const sfx = {
    // walking: a soft tick, left foot and right a little apart in pitch
    step() {
      foot ^= 1
      noise(0.06, 0.09, { from: foot ? 620 : 520, q: 1.2 })
      tone(foot ? 190 : 165, 'sine', 0.06, 0.07)
    },
    // leaving the ground: a small soft puff and a rounded note going up
    takeoff() {
      tone(262, 'sine', 0.2, 0.1, { to: 440 })
      noise(0.25, 0.3, { from: 1200, to: 400, type: 'lowpass', q: 0.4, soft: true })
    },
    land() {
      tone(150, 'sine', 0.2, 0.24, { to: 58 })
      noise(0.1, 0.09, { from: 420, q: 0.6, type: 'lowpass' })
    },
    // the nth star rings the nth rung of the ladder, so collecting them climbs
    star(n) {
      const pitch = LADDER[Math.max(0, Math.min(LADDER.length - 1, n - 1))]
      tone(pitch, 'triangle', 0.6, 0.2, { echo: 0.5 })
      tone(pitch * 2, 'sine', 0.4, 0.08, { at: 0.07, echo: 0.4 })
    },
    allStars() {
      LADDER.filter((_, i) => i % 2 === 0).forEach((pitch, i) => tone(pitch, 'triangle', 0.7, 0.15, { at: 0.5 + i * 0.09, echo: 0.6 }))
      tone(LADDER[14], 'sine', 1.6, 0.1, { at: 1.3, echo: 0.7 })
    },
    // a secret: three rising notes over a low one, left ringing. `after` holds it back, so it can follow another sound
    egg(after = 0) {
      tone(146.83, 'sine', 1.2, 0.14, { at: after, attack: 0.05 });
      [LADDER[4], LADDER[7], LADDER[9]].forEach((pitch, i) => tone(pitch, 'triangle', 0.9, 0.14, { at: after + 0.08 + i * 0.13, echo: 0.7 }))
    },
    // a jellyfish tops the tank up: four small round drops climbing the scale, each with a little lift
    // at its start the way a drop of water has. In tune with everything else, and quiet.
    jelly() {
      [LADDER[5], LADDER[7], LADDER[8], LADDER[10]].forEach((pitch, i) =>
        tone(pitch * 0.94, 'sine', 0.22, 0.085, { to: pitch, at: i * 0.075, attack: 0.012, echo: 0.35 }))
    },
    // the saucer, startled: a warble that runs away upward
    ufo() {
      if (!ctx) return
      const start = ctx.currentTime, osc = ctx.createOscillator(), wobble = ctx.createOscillator(), depth = ctx.createGain(), level = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(620, start)
      osc.frequency.exponentialRampToValueAtTime(1500, start + 0.8)
      wobble.frequency.value = 15
      depth.gain.value = 130
      wobble.connect(depth).connect(osc.frequency)
      level.gain.setValueAtTime(0.13, start)
      level.gain.exponentialRampToValueAtTime(0.0008, start + 0.85)
      osc.connect(level).connect(fx)
      level.connect(space)
      osc.start(start); wobble.start(start)
      osc.stop(start + 0.9); wobble.stop(start + 0.9)
    },
    meteor() {
      tone(96, 'sine', 0.4, 0.26, { to: 44 })
      noise(0.3, 0.12, { from: 300, q: 0.5, type: 'lowpass' })
    },
    // falling into space, and being set down again
    respawn() {
      [587.33, 440, 329.63, 220].forEach((pitch, i) => tone(pitch, 'triangle', 0.2, 0.13, { at: i * 0.09 }))
      tone(880, 'sine', 0.5, 0.1, { at: 0.5, echo: 0.6 })
    },
    // arriving somewhere new: two notes of the ladder, different for each island
    arrive(index) {
      tone(LADDER[index % 8], 'triangle', 1.1, 0.1, { attack: 0.03, echo: 0.6 })
      tone(LADDER[(index % 8) + 2], 'triangle', 1.3, 0.09, { at: 0.16, attack: 0.03, echo: 0.6 })
    },
    // a scripted flight setting off
    fly() {
      noise(0.4, 0.08, { from: 400, to: 2400 })
      tone(330, 'triangle', 0.3, 0.09, { to: 560 })
    },
    // something within reach
    hint() { tone(987.77, 'sine', 0.08, 0.07) },
    select() {
      tone(659.25, 'triangle', 0.09, 0.12)
      tone(987.77, 'triangle', 0.12, 0.1, { at: 0.05 })
    },
    tick() { tone(523.25, 'sine', 0.05, 0.09) },
    // a book opening: the page, then a soft note
    book() {
      noise(0.2, 0.12, { from: 2600, to: 700, q: 0.6 })
      tone(392, 'triangle', 0.35, 0.09, { at: 0.06, echo: 0.3 })
    },
    // a screen coming on
    screen() {
      tone(110, 'square', 0.14, 0.07, { to: 440, lpf: 1400 })
      noise(0.06, 0.06, { from: 3000, at: 0.1 })
      tone(880, 'sine', 0.2, 0.07, { at: 0.13, echo: 0.3 })
    },
    close() { tone(440, 'triangle', 0.12, 0.09, { to: 262 }) },
    mapOpen() {
      noise(0.45, 0.09, { from: 300, to: 2600 })
      tone(587.33, 'sine', 0.8, 0.07, { at: 0.1, attack: 0.05, echo: 0.6 })
    },
    mapClose() { noise(0.3, 0.08, { from: 2400, to: 320 }) }
  }

  // ---- the music: a recording, begun again at its loop point while the pass before is still ringing
  function startMusic() {
    const mine = song = { level: ctx.createGain(), playing: new Set(), timer: 0 }
    mine.level.gain.value = 0
    mine.level.connect(music)
    fetch(MUSIC.file).then(response => {
      if (!response.ok) throw new Error(`${response.status} for ${MUSIC.file}`)
      return response.arrayBuffer()
    }).then(file => ctx.decodeAudioData(file)).then(recording => {
      if (song !== mine) return // stopped while it was on its way
      let next = ctx.currentTime + 0.2
      mine.level.gain.setValueAtTime(0, next)
      mine.level.gain.linearRampToValueAtTime(1, next + 2.5)
      const pass = () => {
        // each pass is placed on the audio clock a few seconds ahead, so the join never depends on this timer
        while (next < ctx.currentTime + 4) {
          const source = ctx.createBufferSource()
          source.buffer = recording
          source.connect(mine.level)
          source.start(next)
          mine.playing.add(source)
          source.onended = () => mine.playing.delete(source)
          next += MUSIC.loop
        }
        mine.timer = setTimeout(pass, 1000)
      }
      pass()
    }).catch(error => console.warn('The music could not be played; the world goes on without it.', error))
  }
  function stopMusic() {
    if (!song) return
    const old = song
    song = undefined
    clearTimeout(old.timer)
    for (const source of old.playing) source.stop()
    old.level.disconnect()
  }

  const ease = (param, value, seconds = 0.08) => param.setTargetAtTime(value, ctx.currentTime, seconds)
  return {
    sfx,
    get ready() { return !!ctx && ctx.state === 'running' },
    get muted() { return muted },
    // call from a click, a tap or a key press: the first makes the sound engine, later ones wake it
    unlock() {
      if (!ctx) init()
      if (ctx.state === 'suspended') ctx.resume()
    },
    setMuted(on) {
      muted = on
      try { localStorage.setItem(MUTED, on ? '1' : '0') } catch { /* not remembered, then */ }
      if (ctx) ease(master.gain, on ? 0 : 1, 0.03)
    },
    // the flight sound follows the world: how hard the jet burns (0..1) and how fast the astronaut
    // is moving through the air (units a second)
    follow({ thrust, air }) {
      if (ctx) jet.follow(thrust, air)
    },
    // the music steps back while a sheet is open: a demo may have a soundtrack of its own
    duck(on) {
      if (!ctx || on === ducked) return
      ducked = on
      ease(music.gain, on ? MUSIC.level * 0.3 : MUSIC.level, 0.4)
    },
    // a hidden tab makes no sound
    sleep(on) {
      if (!ctx) return
      if (on) ctx.suspend()
      else ctx.resume()
    },
    // how loud the mix is at this instant (root mean square, 0..1)
    level() {
      if (!ctx) return 0
      const samples = new Float32Array(meter.fftSize)
      meter.getFloatTimeDomainData(samples)
      return Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length)
    },
    // where the mix's energy sits right now: its centre of mass in Hz, and the share of it above 2 kHz
    // (the harsh end). For tuning sounds nobody at the keyboard can hear.
    colour() {
      if (!ctx) return { centre: 0, harsh: 0 }
      const bins = new Float32Array(meter.frequencyBinCount), width = ctx.sampleRate / meter.fftSize
      meter.getFloatFrequencyData(bins)
      let total = 0, weighted = 0, high = 0
      bins.forEach((db, i) => { const power = 10 ** (db / 10); total += power; weighted += power * i * width; if (i * width > 2000) high += power })
      return { centre: Math.round(weighted / total), harsh: +(high / total).toFixed(3) }
    },
    stop() { stopMusic() }
  }
}
