# The instruments, effects and mixing desk the world's music is made with. Everything is computed:
# no samples, no plug-ins. `pieces.py` holds the scores, `render.py` turns a score into a sound file.
#
# A Song is a grid of bars and beats. `song.note(instrument, bar, beat, pitch, beats, velocity)` does
# two things at once: it renders the note onto that instrument's stem, and it writes it into the
# score that `song.midi()` saves, so the same piece can be opened in Logic Pro and re-voiced there.
import struct
import numpy as np
from scipy import signal

SR = 44100
TAU = 2 * np.pi
STEP = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def nn(name):
    """'F#5' -> 78 (middle C is C4 = 60)."""
    if not isinstance(name, str):
        return int(name)
    pitch, i = STEP[name[0]], 1
    while name[i] in '#b':
        pitch += 1 if name[i] == '#' else -1
        i += 1
    return pitch + 12 * (int(name[i:]) + 1)


def hz(note):
    return 440.0 * 2 ** ((nn(note) - 69) / 12)


def seconds(n):
    return np.arange(n) / SR


def fade(n, attack=0.0, release=0.0, hold=None):
    """An envelope n samples long: a raised-cosine rise, flat, and a raised-cosine fall that starts
    at `hold` seconds (or ends with the buffer)."""
    env = np.ones(n)
    a = min(n, int(attack * SR))
    if a > 1:
        env[:a] = 0.5 - 0.5 * np.cos(np.pi * np.arange(a) / a)
    r = int(release * SR)
    if r > 1:
        start = n - r if hold is None else int(hold * SR)
        start = max(0, min(n, start))
        m = min(r, n - start)
        env[start:start + m] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(m) / r)
        env[start + m:] = 0
    return env


# ------------------------------------------------------------------ instruments
# Each returns one note as a mono array at full level for velocity 1 (peaks near 1).

def electric_piano(freq, dur, vel, rng):
    """A tine piano in the manner of a Rhodes, by frequency modulation: a round body whose
    brightness dies away faster than its level, and a short glassy tick where the hammer lands.
    Played harder it barks a little; played softly it is nearly a sine."""
    n = int((dur + 1.0) * SR)
    t = seconds(n)
    ring = float(np.clip(2.8 * (220 / freq) ** 0.4, 0.9, 4.5))
    level = np.exp(-t / ring) * fade(n, 0.004, 0.32, hold=dur)
    out = np.zeros(n)
    for cents, gain in ((-2.5, 0.5), (2.5, 0.5)):  # two tines a hair apart: slow movement, no beating
        f = freq * 2 ** (cents / 1200)
        phase = TAU * f * t
        bite = (0.3 + 1.8 * vel ** 1.6) * np.exp(-t / (ring * 0.4)) + 0.38
        body = np.sin(phase + bite * np.sin(phase))
        ratio = 14 if freq * 14 < 15000 else 7
        tick = np.sin(phase + (0.5 + 0.9 * vel) * np.exp(-t / 0.09) * np.sin(ratio * phase)) * np.exp(-t / 0.6)
        out += gain * (0.8 * body + 0.3 * tick)
    return out * level * (0.35 + 0.65 * vel)


_TABLES = {}


def _table(freq, rolloff):
    """One cycle of a soft, string-like wave for a pad voice: every harmonic, each quieter than
    the last, fading out above `rolloff` Hz."""
    key = (round(freq, 1), rolloff)
    if key not in _TABLES:
        rng = np.random.default_rng(int(freq * 10))
        phase = np.arange(2048) / 2048
        wave = np.zeros(2048)
        for h in range(1, max(2, min(48, int(7000 / freq))) + 1):
            wave += np.sin(TAU * (h * phase + rng.random())) / h * np.exp(-h * freq / rolloff)
        _TABLES[key] = wave / np.max(np.abs(wave))
    return _TABLES[key]


def pad(freq, dur, vel, rng, rolloff=2600.0):
    """A warm sustained voice: five slightly detuned strings spread across the stereo field,
    swelling in over a second and a half and taking as long again to leave. Returns stereo."""
    n = int((dur + 3.2) * SR)
    t = seconds(n)
    table = _table(freq, rolloff)
    out = np.zeros((n, 2))
    for cents, pan in ((-9, -0.8), (-4, 0.45), (0, 0.0), (5, -0.4), (9, 0.8)):
        f = freq * 2 ** (cents / 1200)
        # each string drifts in level on its own slow clock, so the chord breathes
        drift = 1 + 0.22 * np.sin(TAU * (rng.uniform(0.07, 0.19) * t + rng.random()))
        index = ((rng.random() + f * t) % 1.0) * 2048
        low = index.astype(np.int64)
        voice = (table[low] * (1 - (index - low)) + table[(low + 1) % 2048] * (index - low)) * drift
        angle = (pan + 1) * np.pi / 4
        out[:, 0] += voice * np.cos(angle)
        out[:, 1] += voice * np.sin(angle)
    return out * (fade(n, 1.6, 3.0, hold=dur) * 0.3 * vel)[:, None]


def music_box(freq, dur, vel, rng, ring=1.0, partials=((1, 1.0, 1.0), (2.0, 0.4, 0.7), (3.0, 0.2, 0.5), (5.42, 0.22, 0.2), (8.9, 0.1, 0.1))):
    """A steel comb tooth: a clear fundamental that rings on, a few overtones (the upper ones out
    of tune, as on the real thing) that are gone in a blink. It rings regardless of how long the
    key is 'held' — a comb has no dampers."""
    span = float(np.clip(1.25 * ring * (880 / freq) ** 0.55, 0.3, 2.6))
    n = int(min(5.0, span * 5 + 0.2) * SR)
    t = seconds(n)
    f = freq * 2 ** (rng.normal(0, 2.0) / 1200)
    out = np.zeros(n)
    for ratio, gain, life in partials:
        if ratio * f > 15000:
            continue
        colour = gain if ratio == 1 else gain * (0.35 + 0.9 * vel)
        out += colour * np.sin(TAU * ratio * f * t + rng.random() * 0.4) * np.exp(-t / (span * life))
    # the pin letting go of the tooth: a tick of bright noise, over before it can be heard as noise
    out[:int(0.012 * SR)] += rng.standard_normal(int(0.012 * SR)) * np.exp(-seconds(int(0.012 * SR)) / 0.003) * 0.12 * vel
    return out * fade(n, 0.0015, 0.2) * (0.3 + 0.7 * vel) * 0.8


_PLUCKS = {}


def pluck(freq, dur, vel, rng, ring=3.0, soft=0.4):
    """A plucked string (harp, nylon guitar) by Karplus-Strong: a burst of noise goes round a delay
    line as long as one period of the note, losing a little treble on every lap. An allpass in the
    loop tunes it between whole samples, so high notes are not flat or sharp."""
    key = (round(freq, 2), ring, soft)
    if key not in _PLUCKS:
        local = np.random.default_rng(int(freq * 100))
        period = SR / freq
        whole = int(np.floor(period - 0.5 - 0.1))
        part = period - 0.5 - whole
        c = (1 - part) / (1 + part)
        lap = 10 ** (-3 / (ring * (220 / freq) ** 0.3 * freq))
        a = np.zeros(whole + 3)
        a[0], a[1] = 1, c
        a[whole:whole + 3] -= lap * np.array([0.5 * c, 0.5 * (1 + c), 0.5])
        n = int(4.0 * SR)
        burst = np.zeros(n)
        grain = local.standard_normal(whole + 1)
        # a soft fingertip: the burst loses its edge before it ever reaches the string
        grain = signal.lfilter([1 - soft], [1, -soft], grain)
        grain = signal.lfilter([1 - soft], [1, -soft], grain[::-1])[::-1]
        burst[:whole + 1] = grain - grain.mean()
        string = signal.lfilter([1, c], a, burst)
        _PLUCKS[key] = string / np.max(np.abs(string))
    string = _PLUCKS[key]
    n = min(len(string), int((dur + 2.2) * SR))
    return string[:n] * fade(n, 0.001, 1.2) * (0.3 + 0.7 * vel)


def bass(freq, dur, vel, rng):
    """A soft round bass: mostly fundamental, with enough second and third harmonic that it is
    still there on a laptop's speakers."""
    n = int((dur + 0.35) * SR)
    t = seconds(n)
    phase = TAU * freq * t
    tone = np.sin(phase) + 0.42 * np.sin(2 * phase) * np.exp(-t / 0.9) + 0.16 * np.sin(3 * phase) * np.exp(-t / 0.5)
    level = (0.72 + 0.28 * np.exp(-t / 0.35)) * fade(n, 0.014, 0.3, hold=dur)
    return tone * level * vel * 0.6


def ocarina(freq, dur, vel, rng):
    """A clay whistle: almost a pure tone, a breath of air round it, and a slow vibrato that only
    arrives once the note has settled."""
    n = int((dur + 0.35) * SR)
    t = seconds(n)
    settle = np.clip((t - 0.28) / 0.5, 0, 1)
    wobble = 1 + 0.0045 * settle * np.sin(TAU * 5.1 * t + rng.random())
    scoop = 1 - 0.012 * np.exp(-t / 0.035)  # the note is blown up into from just beneath
    phase = TAU * np.cumsum(freq * wobble * scoop) / SR
    tone = np.sin(phase) + 0.2 * np.sin(2 * phase) + 0.07 * np.sin(3 * phase) + 0.02 * np.sin(4 * phase)
    sos = signal.butter(2, [min(freq * 1.5, 6000), min(freq * 5, 9000)], 'bandpass', fs=SR, output='sos')
    air = signal.sosfilt(sos, rng.standard_normal(n)) * 0.09
    swell = 0.82 + 0.18 * np.clip(t / max(dur, 0.2), 0, 1) ** 0.5
    return (tone + air) * fade(n, 0.07, 0.3, hold=dur) * swell * vel * 0.8


def kick(freq, dur, vel, rng):
    """A soft, dull kick: a sine that drops an octave and a half in a twentieth of a second."""
    n = int(0.42 * SR)
    t = seconds(n)
    pitch = 46 + 85 * np.exp(-t / 0.028)
    tone = np.sin(TAU * np.cumsum(pitch) / SR)
    return tone * np.exp(-t / 0.13) * fade(n, 0.002, 0.08) * vel


def rim(freq, dur, vel, rng):
    """Something between a brushed snare and a rim click: a short breath of noise on a woody knock."""
    n = int(0.28 * SR)
    t = seconds(n)
    sos = signal.butter(2, [900, 4200], 'bandpass', fs=SR, output='sos')
    air = signal.sosfilt(sos, rng.standard_normal(n)) * np.exp(-t / 0.055)
    knock = np.sin(TAU * 205 * t) * np.exp(-t / 0.03) + 0.5 * np.sin(TAU * 330 * t) * np.exp(-t / 0.02)
    return (0.9 * air + 0.55 * knock) * fade(n, 0.001, 0.05) * vel


def hat(freq, dur, vel, rng):
    """A closed hat kept dark and short, more shaker than cymbal."""
    n = int(0.09 * SR)
    t = seconds(n)
    sos = signal.butter(2, [5200, 9500], 'bandpass', fs=SR, output='sos')
    return signal.sosfilt(sos, rng.standard_normal(n)) * np.exp(-t / 0.022) * fade(n, 0.001, 0.02) * vel


# General MIDI programs, so the saved score opens in Logic with sensible sounds
PROGRAM = {'ep': 4, 'pad': 89, 'box': 10, 'harp': 46, 'bass': 33, 'ocarina': 79, 'kalimba': 108}
DRUM_KEYS = {'kick': 36, 'rim': 37, 'hat': 42}
VOICES = {'ep': electric_piano, 'pad': pad, 'box': music_box, 'harp': pluck, 'bass': bass, 'ocarina': ocarina,
          'kalimba': lambda f, d, v, r: music_box(f, d, v, r, ring=0.55, partials=((1, 1.0, 1.0), (2.0, 0.36, 0.55), (3.0, 0.16, 0.35), (5.8, 0.2, 0.09), (11.6, 0.07, 0.04))),
          'kick': kick, 'rim': rim, 'hat': hat}


# ------------------------------------------------------------------ effects

def lowpass(x, cutoff, order=2):
    return signal.sosfilt(signal.butter(order, cutoff, 'lowpass', fs=SR, output='sos'), x, axis=0)


def highpass(x, cutoff, order=2):
    return signal.sosfilt(signal.butter(order, cutoff, 'highpass', fs=SR, output='sos'), x, axis=0)


def high_shelf(x, freq, gain_db):
    """Lifts (or lowers) everything above `freq` by `gain_db`, with a gentle slope."""
    amp = 10 ** (gain_db / 40)
    w = TAU * freq / SR
    alpha = np.sin(w) / 2 * np.sqrt(2)
    cos = np.cos(w)
    root = 2 * np.sqrt(amp) * alpha
    b = amp * np.array([(amp + 1) + (amp - 1) * cos + root, -2 * ((amp - 1) + (amp + 1) * cos), (amp + 1) + (amp - 1) * cos - root])
    a = np.array([(amp + 1) - (amp - 1) * cos + root, 2 * ((amp - 1) - (amp + 1) * cos), (amp + 1) - (amp - 1) * cos - root])
    return signal.lfilter(b / a[0], a / a[0], x, axis=0)


def chorus(x, rate=0.5, depth=0.0028, base=0.014, mix=0.4):
    """Each side is mixed with a copy of itself read from a delay that slowly breathes in and out,
    the two sides a quarter turn apart: one player becomes a small section."""
    n = len(x)
    at = np.arange(n, dtype=np.float64)
    out = np.empty_like(x)
    for side in range(2):
        delay = (base + depth * np.sin(TAU * rate * at / SR + side * np.pi / 2)) * SR
        out[:, side] = x[:, side] * (1 - mix * 0.4) + np.interp(at - delay, at, x[:, side], left=0) * mix
    return out


def tremolo(x, rate=4.2, depth=0.18):
    """The level leans gently from one speaker to the other and back, as a suitcase piano's does."""
    lean = depth * np.sin(TAU * rate * seconds(len(x)))
    return np.stack([x[:, 0] * (1 - lean), x[:, 1] * (1 + lean)], axis=1)


def ping_pong(x, beat_seconds, feedback=0.36, mix=0.3, repeats=7, dark=3200):
    """Echoes that cross from side to side, each one quieter and duller than the last."""
    gap = int(beat_seconds * SR)
    mono = x.mean(axis=1)
    out = x.copy()
    echo = mono
    for k in range(1, repeats + 1):
        echo = lowpass(echo, dark, 1) * feedback
        if k * gap >= len(x):
            break
        side = k % 2
        out[k * gap:, side] += echo[:len(x) - k * gap] * mix / feedback
    return out


_ROOMS = {}


def room(length=3.2, bright=0.55, seed=7):
    """The sound of a large soft room, made rather than recorded: noise that dies away, the treble
    much faster than the bass, a different noise for each ear."""
    key = (length, bright, seed)
    if key not in _ROOMS:
        rng = np.random.default_rng(seed)
        n = int(length * 1.25 * SR)
        t = seconds(n)
        bands = [(None, 250, 1.05), (250, 1100, 1.0), (1100, 4200, 0.3 + 0.7 * bright), (4200, None, 0.08 + 0.42 * bright)]
        ir = np.zeros((n, 2))
        for side in range(2):
            noise = rng.standard_normal(n)
            for low, high, life in bands:
                if low is None:
                    band = signal.sosfilt(signal.butter(2, high, 'lowpass', fs=SR, output='sos'), noise)
                elif high is None:
                    band = signal.sosfilt(signal.butter(2, low, 'highpass', fs=SR, output='sos'), noise)
                else:
                    band = signal.sosfilt(signal.butter(2, [low, high], 'bandpass', fs=SR, output='sos'), noise)
                ir[:, side] += band * np.exp(-6.91 * t / (length * life))
        ir *= fade(n, 0.045, 0.3)[:, None]  # the room takes a moment to speak
        ir /= np.sqrt((ir ** 2).sum(axis=0)).mean()
        _ROOMS[key] = ir
    return _ROOMS[key]


def reverb(x, length=3.2, bright=0.55, predelay=0.025):
    ir = room(length, bright)
    wet = np.stack([signal.fftconvolve(x[:, side], ir[:, side])[:len(x)] for side in range(2)], axis=1)
    shift = int(predelay * SR)
    wet = np.concatenate([np.zeros((shift, 2)), wet[:len(x) - shift]])
    return highpass(wet, 180)


def wow(x, depth_cents=5.0, rate=0.37, flutter_cents=1.2, flutter_rate=5.3):
    """Tape that does not run quite true: the pitch of the whole mix drifts a few cents, slowly."""
    n = len(x)
    at = np.arange(n, dtype=np.float64)
    drift = depth_cents * np.sin(TAU * rate * at / SR) + flutter_cents * np.sin(TAU * flutter_rate * at / SR)
    speed = 2 ** (drift / 1200)
    read = np.cumsum(speed)
    read *= (n - 1) / read[-1]
    return np.stack([np.interp(read, at, x[:, side]) for side in range(2)], axis=1)


def soft_limit(x, knee=0.62, ceiling=0.94):
    """Leaves everything below the knee alone and bends what is above it over toward the ceiling."""
    size = np.abs(x)
    over = size > knee
    out = x.copy()
    out[over] = np.sign(x[over]) * (knee + (ceiling - knee) * np.tanh((size[over] - knee) / (ceiling - knee)))
    return out


def duck(x, hits, amount=0.3, recover=0.22):
    """Dips the level at each of `hits` (seconds) and lets it come back: room made for the kick."""
    gain = np.ones(len(x))
    span = int(recover * 3 * SR)
    shape = 1 - amount * np.exp(-seconds(span) / recover) * fade(span, 0.006, 0)
    for at in hits:
        i = int(at * SR)
        if i < len(x):
            m = min(span, len(x) - i)
            gain[i:i + m] = np.minimum(gain[i:i + m], shape[:m])
    return x * gain[:, None]


# ------------------------------------------------------------------ the song

class Song:
    silent = False  # set to write the score without rendering any sound (for check.py)

    def __init__(self, name, title, bpm, meter, bars, tail=7.0, swing=0.5, seed=1):
        self.name, self.title, self.bpm, self.meter, self.bars, self.swing = name, title, bpm, meter, bars, swing
        self.beat = 60.0 / bpm
        self.loop = bars * meter * self.beat  # seconds before it comes round again
        self.tail = tail  # the last notes and the room ring on this long past the loop point
        self.n = int(round((self.loop + tail) * SR))
        self.stems = {}
        self.score = {}  # instrument -> [(beat, beats, midi note, velocity 1..127)]
        self.rng = np.random.default_rng(seed)

    def at(self, bar, beat=0.0):
        """Seconds from the start for a place in the score (bars and beats both count from 1 and 0:
        bar 1, beat 0 is the first downbeat). Off-beat eighths arrive late by the swing."""
        whole = np.floor(beat * 2) / 2
        if self.swing != 0.5 and abs(whole % 1 - 0.5) < 1e-9:
            beat = beat + (self.swing - 0.5)
        return ((bar - 1) * self.meter + beat) * self.beat

    def note(self, inst, bar, beat, pitch, beats=1.0, vel=0.6, pan=0.0, late=0.0, loose=0.006, stem=None):
        """One note. `late` delays it by that many seconds (for rolled chords); `loose` is how far a
        human hand strays from the grid."""
        rng = self.rng
        start = max(0.0, self.at(bar, beat) + late + rng.normal(0, loose))
        v = float(np.clip(vel * (1 + rng.normal(0, 0.05)), 0.05, 1.0))
        drum = inst in DRUM_KEYS
        sound = np.zeros(0) if self.silent else VOICES[inst](0 if drum else hz(pitch), beats * self.beat, v, rng)
        buf = self.stems.setdefault(stem or inst, np.zeros((1 if self.silent else self.n, 2)))
        i = int(round(start * SR))
        if i < self.n and not self.silent:
            m = min(len(sound), self.n - i)
            if sound.ndim == 1:
                angle = (pan + 1) * np.pi / 4
                buf[i:i + m, 0] += sound[:m] * np.cos(angle) * 1.414
                buf[i:i + m, 1] += sound[:m] * np.sin(angle) * 1.414
            else:
                buf[i:i + m] += sound[:m]
        self.score.setdefault('drums' if drum else inst, []).append(
            ((bar - 1) * self.meter + beat, beats, DRUM_KEYS[inst] if drum else nn(pitch), int(np.clip(round(v * 110 + 10), 1, 127))))

    def chord(self, inst, bar, beat, pitches, beats=1.0, vel=0.5, roll=0.0, spread=0.0, late=0.0, **more):
        """Several notes together; `roll` seconds between each, lowest first, like a harpist's hand."""
        for k, pitch in enumerate(pitches):
            pan = 0.0 if len(pitches) == 1 else spread * (2 * k / (len(pitches) - 1) - 1)
            self.note(inst, bar, beat, pitch, beats, vel * (1 + 0.04 * k), pan=pan, late=late + k * roll, **more)

    def midi(self, path):
        """Saves the score as a standard MIDI file: one track per instrument, tempo and meter set."""
        ticks = 480

        def number(value):  # MIDI's variable-length numbers
            out = [value & 0x7F]
            while value > 0x7F:
                value >>= 7
                out.insert(0, (value & 0x7F) | 0x80)
            return bytes(out)

        def track(events):
            body, now = b'', 0
            for tick, data in sorted(events, key=lambda event: (event[0], event[1][0] & 0xF0 == 0x90)):
                body += number(tick - now) + data
                now = tick
            body += b'\x00\xff\x2f\x00'
            return b'MTrk' + struct.pack('>I', len(body)) + body

        def text(kind, words):
            raw = words.encode('utf-8')
            return bytes([0xFF, kind]) + number(len(raw)) + raw

        tempo = int(round(60_000_000 / self.bpm))
        tracks = [track([(0, text(3, self.title)), (0, b'\xff\x51\x03' + struct.pack('>I', tempo)[1:]),
                         (0, bytes([0xFF, 0x58, 4, self.meter, 2, 24, 8]))])]
        channel = 0
        for inst, notes in self.score.items():
            ch = 9 if inst == 'drums' else channel
            if inst != 'drums':
                channel += 1 if channel != 8 else 2  # channel 10 is kept for drums
            events = [(0, text(3, inst))]
            if inst != 'drums':
                events.append((0, bytes([0xC0 | ch, PROGRAM.get(inst, 0)])))
            for beat, beats, key, vel in notes:
                on = int(round(beat * ticks))
                events.append((on, bytes([0x90 | ch, key, vel])))
                events.append((max(on + 1, int(round((beat + beats) * ticks)) - 1), bytes([0x80 | ch, key, 0])))
            tracks.append(track(events))
        with open(path, 'wb') as file:
            file.write(b'MThd' + struct.pack('>IHHH', 6, 1, len(tracks), ticks) + b''.join(tracks))
