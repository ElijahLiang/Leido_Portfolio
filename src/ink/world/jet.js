// The sound of flying: the jet pack while it burns, and the air going by.
//
// It is held for seconds at a time, over and over, so it has to be smooth: no hiss, no buzz, no
// flutter, nothing that starts or stops with an edge. The jet is a soft rush of air kept below the
// range where noise turns to hiss, a faint shine far above it, and inside it an open fifth (D and A,
// the key of the music and the chimes) so quiet it is felt more than heard, rising a little as it
// burns. Every change of level or colour is eased.

// Pink noise: equal energy in every octave, which is how wind and breath sound (white noise has
// far too much treble: it hisses). Two different channels, so it is wide; and the end of the loop is
// folded over its beginning, so the loop has no seam to tick at.
function pinkNoise(ctx, seconds = 6) {
  const n = Math.floor(ctx.sampleRate * seconds), blend = Math.floor(ctx.sampleRate * 0.4)
  const buffer = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let side = 0; side < 2; side++) {
    const raw = new Float32Array(n + blend), data = buffer.getChannelData(side)
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, loudest = 0
    for (let i = 0; i < raw.length; i++) {
      // Paul Kellet's filter: white noise through a bank of one-pole lowpasses
      const white = Math.random() * 2 - 1
      b0 = 0.99886 * b0 + white * 0.0555179
      b1 = 0.99332 * b1 + white * 0.0750759
      b2 = 0.969 * b2 + white * 0.153852
      b3 = 0.8665 * b3 + white * 0.3104856
      b4 = 0.55 * b4 + white * 0.5329522
      b5 = -0.7616 * b5 - white * 0.016898
      raw[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362
      b6 = white * 0.115926
    }
    for (let i = 0; i < n; i++) {
      const turn = i < blend ? (i / blend) * Math.PI / 2 : Math.PI / 2
      data[i] = raw[i] * Math.sin(turn) + (i < blend ? raw[n + i] * Math.cos(turn) : 0)
      loudest = Math.max(loudest, Math.abs(data[i]))
    }
    for (let i = 0; i < n; i++) data[i] /= loudest
  }
  return buffer
}

export function createJet(ctx, out) {
  const gain = (value = 0) => { const node = ctx.createGain(); node.gain.value = value; return node }
  const filter = (type, frequency, q = 0.7) => {
    const node = ctx.createBiquadFilter()
    node.type = type
    node.frequency.value = frequency
    node.Q.value = q
    return node
  }
  const noise = ctx.createBufferSource()
  noise.buffer = pinkNoise(ctx)
  noise.loop = true
  noise.start()
  // each move toward `value` takes its time, and longer going down than coming up: a jet that cuts
  // out dead is the opposite of smooth
  const ease = (param, value, seconds) => param.setTargetAtTime(value, ctx.currentTime, seconds)
  const RISE = 0.13, FALL = 0.34
  let burning = 0

  // the air going by: low and soft, there only while moving through the air
  const windBand = filter('bandpass', 380, 0.5), windLevel = gain()
  noise.connect(filter('highpass', 140)).connect(windBand).connect(filter('lowpass', 1800)).connect(windLevel).connect(out)

  // the jet: the rush, the shine, the fifth
  const band = filter('bandpass', 700, 0.55), top = filter('lowpass', 2400), air = gain()
  const shineBand = filter('bandpass', 5200, 1.1), shine = gain()
  const toneTop = filter('lowpass', 1000), tone = gain()
  noise.connect(filter('highpass', 180)).connect(band).connect(top).connect(air).connect(out)
  noise.connect(shineBand).connect(shine).connect(out)
  const voices = [[146.83, 1], [220, 0.55], [293.66, 0.3]].map(([frequency, share]) => {
    const voice = ctx.createOscillator(), part = gain(share)
    voice.frequency.value = frequency
    voice.connect(part).connect(toneTop)
    voice.start()
    return [voice, frequency]
  })
  toneTop.connect(tone).connect(out)

  return {
    // how hard the jet burns (0..1) and how fast the astronaut is moving through the air (units a second)
    follow(thrust, speed) {
      const seconds = thrust >= burning ? RISE : FALL
      burning = thrust
      ease(air.gain, 0.36 * thrust, seconds)
      ease(band.frequency, 700 + 800 * thrust, seconds * 1.4)
      ease(top.frequency, 2400 + 2200 * thrust, seconds * 1.4)
      ease(shine.gain, 0.03 * thrust * thrust, seconds)
      ease(tone.gain, 0.03 * thrust, seconds)
      for (const [voice, frequency] of voices) ease(voice.frequency, frequency * (1 + 0.05 * thrust), 0.3)
      ease(windLevel.gain, Math.min(0.2, speed * 0.018), 0.3)
      ease(windBand.frequency, 350 + speed * 45, 0.3)
    }
  }
}
