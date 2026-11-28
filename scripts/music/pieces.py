# The scores. Three pieces written for the island world, all in D major — the key the world's
# sound effects are tuned to (stars, arrivals and secrets ring notes of the D pentatonic scale), so
# whatever chimes in the game is in tune with whatever is playing. The one the world plays is the
# second, 回声八音盒 (echo-box); the other two were the alternatives it was chosen over, kept as scores.
#
# A piece is a function that fills in a Song and returns it with a `mix` recipe: how loud each stem
# is, what it is sent through, how much of it goes to the room.
from synth import Song, chorus, tremolo, lowpass, highpass, ping_pong, duck

# ---------------------------------------------------------------------------------------------
# 1. 星屿 (Star Isles): a lullaby in four. Electric piano and warm strings, a music box carrying the
#    tune, a clay whistle answering it in the middle. 76 beats a minute, 32 bars, about 1:41.
# ---------------------------------------------------------------------------------------------
ISLES_CHORDS = {
    #          bass   piano (low to high)            strings                    harp
    'Dmaj9': ('D2', ['F#3', 'A3', 'C#4', 'E4'], ['D3', 'A3', 'E4', 'F#4'], ['F#4', 'A4', 'E5', 'F#5', 'A5']),
    'Bm7':   ('B2', ['A3', 'B3', 'D4', 'F#4'], ['B2', 'F#3', 'D4', 'A4'], ['F#4', 'B4', 'D5', 'F#5', 'A5']),
    'Gmaj7': ('G2', ['F#3', 'A3', 'B3', 'D4'], ['G2', 'D3', 'B3', 'F#4'], ['B4', 'D5', 'F#5', 'A5', 'D5']),
    # the strings and the harp keep to A and E here, so the fourth in the piano can fall to the third under them
    'Asus':  ('A2', ['G3', 'A3', 'D4', 'E4'], ['A2', 'E3', 'A3', 'E4'], ['A4', 'E5', 'A5', 'E5', 'A4']),
    'D/F#':  ('F#2', ['A3', 'D4', 'E4', 'F#4'], ['D3', 'A3', 'D4', 'F#4'], ['A4', 'D5', 'E5', 'F#5', 'A5']),
    'Em9':   ('E2', ['G3', 'B3', 'D4', 'F#4'], ['E3', 'B3', 'D4', 'F#4'], ['E4', 'B4', 'D5', 'F#5', 'B5']),
    # under the whistle: the harp stays below it and leaves out the D its C sharp leans on
    'Bm7lo': ('B2', ['A3', 'B3', 'D4', 'F#4'], ['B2', 'F#3', 'D4', 'A4'], ['B3', 'F#4', 'B4', 'F#4', 'A4']),
    'D/A':   ('A2', ['F#3', 'A3', 'D4', 'E4'], ['A2', 'F#3', 'D4', 'F#4'], ['A4', 'D5', 'F#5', 'A5', 'D6']),
    'A6':    ('A2', ['A3', 'C#4', 'E4', 'F#4'], ['A2', 'E3', 'C#4', 'E4'], ['A4', 'C#5', 'E5', 'F#5', 'A5']),
    'G69':   ('G2', ['B3', 'D4', 'E4', 'A4'], ['G2', 'D3', 'B3', 'E4'], ['G4', 'A4', 'B4', 'D5', 'E5']),
    'Em7':   ('E2', ['G3', 'B3', 'D4', 'E4'], ['E3', 'B3', 'D4', 'G4'], ['E4', 'G4', 'B4', 'D5', 'E5']),
    'A7sus': ('A2', ['G3', 'B3', 'D4', 'E4'], ['A2', 'E3', 'G3', 'D4'], ['A4', 'B4', 'D5', 'E5', 'G5']),
}
ISLES_A = ['Dmaj9', 'Bm7', 'Gmaj7', 'Asus', 'D/F#', 'Gmaj7', 'Em9', 'Asus']
# with the tune on top the E minor chord is a plain seventh: the tune's G would grate against a ninth
ISLES_A_TUNE = ISLES_A[:6] + ['Em7', 'Asus']
ISLES_B = ['Bm7lo', 'Gmaj7', 'D/A', 'A6', 'Bm7lo', 'G69', 'Em7', 'A7sus']
# the tune, as (beat, pitch, beats) for each of eight bars: a question that climbs, an answer that comes home
ISLES_TUNE = [
    [(0, 'F#5', 1.5), (1.5, 'A5', 0.5), (2, 'B5', 1), (3, 'A5', 1)],
    [(0, 'F#5', 2), (2, 'D5', 1), (3, 'E5', 1)],
    [(0, 'F#5', 1.5), (1.5, 'E5', 0.5), (2, 'D5', 1), (3, 'B4', 1)],
    [(0, 'A4', 3)],
    [(0, 'F#5', 1.5), (1.5, 'A5', 0.5), (2, 'B5', 1), (3, 'D6', 1)],
    [(0, 'B5', 2), (2, 'A5', 1), (3, 'F#5', 1)],
    [(0, 'G5', 1.5), (1.5, 'F#5', 0.5), (2, 'E5', 1), (3, 'D5', 1)],
    [(0, 'E5', 4)],
]
# the last time round it reaches higher before settling, and leans on the leading note to come back to the top
ISLES_CLOSE = [
    [(0, 'F#5', 1.5), (1.5, 'A5', 0.5), (2, 'B5', 1), (3, 'D6', 1)],
    [(0, 'E6', 1.5), (1.5, 'D6', 0.5), (2, 'B5', 1), (3, 'A5', 1)],
    [(0, 'G5', 1.5), (1.5, 'F#5', 0.5), (2, 'E5', 2)],
    [(0, 'D5', 2), (2, 'C#5', 2)],
]
# the middle eight, for the whistle: lower, closer, in the relative minor
ISLES_MIDDLE = [
    [(0, 'D5', 1), (1, 'C#5', 1), (2, 'D5', 0.5), (2.5, 'F#5', 1.5)],
    [(0, 'E5', 1), (1, 'D5', 1), (2, 'B4', 2)],
    [(0, 'A4', 1), (1, 'D5', 1), (2, 'F#5', 1), (3, 'A5', 1)],
    [(0, 'E5', 3)],
    [(0, 'D5', 1), (1, 'C#5', 1), (2, 'D5', 0.5), (2.5, 'A5', 1.5)],
    [(0, 'B5', 1.5), (1.5, 'A5', 0.5), (2, 'F#5', 1), (3, 'D5', 1)],
    [(0, 'E5', 1), (1, 'G5', 1), (2, 'B5', 2)],
    [(0, 'A5', 3)],
]
# what the music box says while the whistle has the tune: small answers in the gaps
ISLES_ANSWERS = {18: [(3, 'B5', 1)], 20: [(1.5, 'A5', 0.5), (2, 'C#6', 0.5), (2.5, 'E6', 1.5)], 22: [(3.5, 'A5', 0.5)],
                 24: [(3, 'D5', 0.5), (3.5, 'E5', 0.5)]}
# and before the tune has begun: a few notes of it, as if remembered
ISLES_HINTS = {2: [(2, 'F#5', 2)], 4: [(1.5, 'E5', 0.5), (2, 'A5', 2)], 6: [(0, 'B5', 1.5), (1.5, 'A5', 2.5)], 8: [(2, 'E5', 2)]}
# the whistle's line under the last eight bars: long notes a third or a sixth beneath the tune
ISLES_UNDER = [[(0, 'A4', 4)], [(0, 'B4', 4)], [(0, 'B4', 4)], [(0, 'D5', 2), (2, 'C#5', 2)], [(0, 'D5', 4)], [(0, 'D5', 4)], [(0, 'B4', 4)], [(0, 'A4', 4)]]


def star_isles():
    s = Song('star-isles', '星屿 Star Isles', bpm=76, meter=4, bars=32, tail=7.0, seed=11)
    chords = ISLES_A + ISLES_A_TUNE + ISLES_B + ISLES_A_TUNE
    for i, name in enumerate(chords):
        bar = i + 1
        low, piano, strings, harp = ISLES_CHORDS[name]
        resolves = name == 'Asus'  # the fourth falls to the third halfway through the bar
        quiet = 0.85 if bar <= 4 else 1.0

        # strings: one long chord a bar, overlapping the next
        s.chord('pad', bar, 0, strings, 4, 0.5 if bar > 4 else 0.42)

        # piano: three ways of spreading the chord across the bar, taken in turn
        if resolves:
            s.chord('ep', bar, 0, piano, 2, 0.46 * quiet, roll=0.035, spread=0.3)
            s.chord('ep', bar, 2, ['A3', 'C#4', 'E4'], 2, 0.4 * quiet, roll=0.04, spread=0.3)
        else:
            way = i % 4
            if way in (0, 2):
                s.chord('ep', bar, 0, piano, 3.6, 0.5 * quiet, roll=0.035, spread=0.3)
                s.chord('ep', bar, 2.5, piano[2:], 1.4, 0.3 * quiet, spread=0.2)
            elif way == 1:
                s.chord('ep', bar, 0, [piano[0], piano[2]], 3.6, 0.48 * quiet, spread=0.25)
                s.chord('ep', bar, 1, [piano[1], piano[3]], 2.8, 0.38 * quiet, spread=0.25)
                s.note('ep', bar, 2.5, piano[2], 1.4, 0.3 * quiet)
                s.note('ep', bar, 3, piano[3], 1, 0.33 * quiet, pan=0.2)
            else:
                s.chord('ep', bar, 0, piano, 3.6, 0.48 * quiet, roll=0.04, spread=0.3)
                s.note('ep', bar, 1.5, piano[3], 1.4, 0.3 * quiet, pan=0.2)
                s.chord('ep', bar, 3, piano[1:3], 1, 0.3 * quiet, spread=0.2)

        # bass: enters after four bars; the root, and on every other bar a step toward the next one
        if bar > 4:
            s.note('bass', bar, 0, low, 2.8 if i % 2 else 3.6, 0.62)
            if i % 2:
                s.note('bass', bar, 3, 'A2' if low != 'A2' else 'E2', 0.9, 0.42)

        # harp: rocking eighths through the middle section and the last
        if bar > 16:
            last = bar > 30
            for step, k in enumerate([0, 1, 2, 3, 4, 3, 2, 1]):
                if last and step > 3:
                    break  # the hand lifts for the loop to breathe
                s.note('harp', bar, step * 0.5, harp[k], 0.5, (0.36 if step % 2 == 0 else 0.28) * (0.85 if bar > 24 else 1), pan=-0.35 + 0.12 * k)

    def tune(inst, first_bar, lines, vel, **more):
        for k, line in enumerate(lines):
            for beat, pitch, beats in line:
                s.note(inst, first_bar + k, beat, pitch, beats, vel * (1.08 if beat == 0 else 1.0), **more)

    for bar, line in ISLES_HINTS.items():
        tune('box', bar, [line], 0.4, pan=0.15)
    tune('box', 9, ISLES_TUNE, 0.62, pan=0.1)
    tune('ocarina', 17, ISLES_MIDDLE, 0.6, pan=-0.1)
    for bar, line in ISLES_ANSWERS.items():
        tune('box', bar, [line], 0.42, pan=0.3)
    tune('box', 25, ISLES_TUNE[:4] + ISLES_CLOSE, 0.64, pan=0.1)
    tune('ocarina', 25, ISLES_UNDER, 0.36, pan=-0.2)

    s.mix = {
        'pad':     dict(gain=0.26, send=0.55, fx=lambda x: chorus(lowpass(x, 4500), rate=0.23, mix=0.3)),
        'ep':      dict(gain=0.40, send=0.34, fx=lambda x: tremolo(chorus(lowpass(x, 7000), rate=0.6, mix=0.25), rate=4.1, depth=0.14)),
        'box':     dict(gain=0.44, send=0.50, fx=lambda x: ping_pong(lowpass(x, 11000), s.beat * 0.75, feedback=0.34, mix=0.22)),
        'ocarina': dict(gain=0.30, send=0.60, fx=lambda x: lowpass(x, 7000)),
        'harp':    dict(gain=0.80, send=0.45, fx=lambda x: lowpass(x, 9000)),
        'bass':    dict(gain=0.44, send=0.04, fx=lambda x: lowpass(x, 900)),
    }
    s.room = dict(length=3.4, bright=0.72)
    s.air = (3200, 4.0)
    s.target = -19.0
    return s


# ---------------------------------------------------------------------------------------------
# 2. 回声八音盒 (The Echo Box): a waltz for the old music box on the island of 记忆的回声. The comb
#    carries the tune over a harp's oom-pah-pah; strings underneath; a whistle joins the last time
#    round. 100 beats a minute in three, 48 bars, about 1:26.
# ---------------------------------------------------------------------------------------------
WALTZ_CHORDS = {
    #        low    the two notes on beats 2 and 3      strings
    'D':    ('D3', ['F#4', 'A4'], ['D3', 'A3', 'F#4']),
    'D/F#': ('F#3', ['A3', 'D4'], ['F#3', 'A3', 'D4']),
    'D/A':  ('A2', ['D4', 'F#4'], ['A2', 'F#3', 'D4']),
    'Bm':   ('B2', ['D4', 'F#4'], ['B2', 'F#3', 'D4']),
    'G':    ('G2', ['B3', 'D4'], ['G2', 'D3', 'B3']),
    'A':    ('A2', ['C#4', 'E4'], ['A2', 'E3', 'C#4']),
    'A7':   ('A2', ['E4', 'G4'], ['A2', 'G3', 'C#4']),
    'Em':   ('E3', ['G3', 'B3'], ['E3', 'B3', 'G4']),
    'F#m':  ('F#2', ['A3', 'C#4'], ['F#3', 'C#4', 'A4']),
}
WALTZ_ONE = ['D', 'D', 'Bm', 'Bm', 'G', 'G', 'A', 'A7', 'D', 'D/F#', 'G', 'Em', 'D/A', 'A7', 'D', 'D']
WALTZ_TWO = ['Bm', 'F#m', 'G', 'D', 'Em', 'Bm', 'Em', 'A7', 'Bm', 'F#m', 'G', 'D/F#', 'Em', 'A7', 'D', 'D']
WALTZ_TUNE_ONE = [
    [(0, 'F#5', 2), (2, 'A5', 1)], [(0, 'D6', 3)], [(0, 'B5', 2), (2, 'D6', 1)], [(0, 'F#5', 3)],
    [(0, 'G5', 2), (2, 'B5', 1)], [(0, 'D6', 2), (2, 'B5', 1)], [(0, 'A5', 3)], [(0, 'E5', 1), (1, 'A5', 1), (2, 'C#6', 1)],
    [(0, 'D6', 2), (2, 'A5', 1)], [(0, 'F#5', 2), (2, 'A5', 1)], [(0, 'B5', 2), (2, 'G5', 1)], [(0, 'E5', 2), (2, 'G5', 1)],
    [(0, 'F#5', 2), (2, 'D5', 1)], [(0, 'E5', 2), (2, 'C#5', 1)], [(0, 'D5', 3)], [],
]
WALTZ_TUNE_TWO = [
    [(0, 'F#5', 1), (1, 'B5', 1), (2, 'D6', 1)], [(0, 'C#6', 2), (2, 'A5', 1)], [(0, 'B5', 1), (1, 'D6', 1), (2, 'B5', 1)], [(0, 'A5', 3)],
    [(0, 'G5', 1), (1, 'B5', 1), (2, 'E6', 1)], [(0, 'D6', 2), (2, 'B5', 1)], [(0, 'G5', 2), (2, 'E5', 1)], [(0, 'A5', 2), (2, 'G5', 1)],
    [(0, 'F#5', 1), (1, 'B5', 1), (2, 'D6', 1)], [(0, 'C#6', 2), (2, 'E6', 1)], [(0, 'D6', 2), (2, 'B5', 1)], [(0, 'A5', 2), (2, 'F#5', 1)],
    [(0, 'G5', 1), (1, 'F#5', 1), (2, 'E5', 1)], [(0, 'C#5', 1), (1, 'E5', 1), (2, 'G5', 1)], [(0, 'F#5', 3)], [(1, 'A4', 1), (2, 'D5', 1)],
]
# the whistle under the last sixteen: one long note a bar, a third or a sixth below
WALTZ_UNDER = ['A4', 'B4', 'D5', 'D5', 'B4', 'B4', 'C#5', 'C#5', 'A4', 'A4', 'G4', 'B4', 'A4', 'G4', 'F#4', 'F#4']


def echo_box():
    s = Song('echo-box', '回声八音盒 The Echo Box', bpm=100, meter=3, bars=48, tail=7.0, seed=23)
    chords = WALTZ_ONE + WALTZ_TWO + WALTZ_ONE
    for i, name in enumerate(chords):
        bar, part = i + 1, i // 16
        low, pair, strings = WALTZ_CHORDS[name]
        # strings come in after eight bars and stay
        if bar > 8:
            s.chord('pad', bar, 0, strings, 3, 0.46)
        if part == 1:
            # the middle: the harp runs in eighths instead, up through the chord and back
            run = [low, strings[1], pair[0], pair[1], pair[0], strings[1]]
            for step, pitch in enumerate(run):
                s.note('harp', bar, step * 0.5, pitch, 0.5, 0.46 if step == 0 else 0.3, pan=-0.3 + 0.1 * step)
        else:
            s.note('harp', bar, 0, low, 1.6, 0.52, pan=-0.2)
            s.chord('harp', bar, 1, pair, 0.9, 0.3, spread=0.15)
            s.chord('harp', bar, 2, pair, 0.9, 0.27, spread=0.15)
        if bar > 8:
            s.note('bass', bar, 0, low[:-1] + '2', 2.6, 0.5)

    def tune(inst, first_bar, lines, vel, octave=0, **more):
        for k, line in enumerate(lines):
            for beat, pitch, beats in line:
                s.note(inst, first_bar + k, beat, pitch if not octave else pitch[:-1] + str(int(pitch[-1]) + octave), beats, vel * (1.1 if beat == 0 else 1.0), **more)

    tune('box', 1, WALTZ_TUNE_ONE, 0.62, pan=0.08)
    tune('box', 17, WALTZ_TUNE_TWO, 0.58, pan=0.08)
    tune('box', 33, WALTZ_TUNE_ONE, 0.64, pan=0.08)
    # the last time, a second comb an octave up shadows the tune very quietly, and the whistle sings under it
    tune('box', 33, WALTZ_TUNE_ONE, 0.2, octave=1, pan=0.4, late=0.012)
    for k, pitch in enumerate(WALTZ_UNDER[:15]):
        s.note('ocarina', 33 + k, 0, pitch, 3, 0.36, pan=-0.2)

    s.mix = {
        'pad':     dict(gain=0.34, send=0.55, fx=lambda x: chorus(lowpass(x, 4200), rate=0.21, mix=0.3)),
        'box':     dict(gain=0.36, send=0.50, fx=lambda x: ping_pong(lowpass(x, 11000), s.beat * 1.5, feedback=0.3, mix=0.16)),
        'ocarina': dict(gain=0.28, send=0.60, fx=lambda x: lowpass(x, 7000)),
        'harp':    dict(gain=1.00, send=0.40, fx=lambda x: lowpass(x, 8000)),
        'bass':    dict(gain=0.60, send=0.04, fx=lambda x: lowpass(x, 800)),
    }
    s.room = dict(length=3.0, bright=0.7)
    s.air = (3500, 1.5)
    s.target = -19.0
    return s


# ---------------------------------------------------------------------------------------------
# 3. 小岛漫步 (Island Stroll): the one with a beat. A slow head-nod of soft drums, a suitcase piano on
#    jazz chords, a thumb piano picking out the tune, the tape running a little unsteady. 80 beats a
#    minute with a swing, 32 bars, 1:36.
# ---------------------------------------------------------------------------------------------
STROLL_CHORDS = {
    'Gmaj9': ('G2', ['F#3', 'A3', 'B3', 'D4']),
    'F#m7':  ('F#2', ['E3', 'A3', 'C#4', 'E4']),
    'Em9':   ('E2', ['G3', 'B3', 'D4', 'F#4']),
    'Em7':   ('E2', ['G3', 'B3', 'D4', 'E4']),
    'A7sus': ('A2', ['G3', 'B3', 'D4', 'E4']),
    'Bm7':   ('B2', ['A3', 'D4', 'F#4']),
    # home, with the sixth and ninth instead of the seventh: the tune lands on D, and a C sharp under it would sour it
    'D69':   ('D2', ['F#3', 'A3', 'B3', 'E4']),
}
# each bar is one chord, or two that share it
STROLL_BARS = [['Gmaj9'], ['F#m7'], ['Em9'], ['A7sus'], ['Gmaj9'], ['F#m7', 'Bm7'], ['Em7', 'A7sus'], ['D69']]
STROLL_TUNE = [
    [(0.5, 'B4', 0.5), (1, 'D5', 0.5), (1.5, 'E5', 1), (2.5, 'F#5', 1.5)],
    [(0, 'E5', 1.5), (2, 'C#5', 0.5), (2.5, 'A4', 1.5)],
    [(0.5, 'B4', 0.5), (1, 'D5', 0.5), (1.5, 'F#5', 1), (2.5, 'E5', 1.5)],
    [(0, 'D5', 2), (3, 'B4', 0.5), (3.5, 'A4', 0.5)],
    [(0, 'B4', 1), (1.5, 'D5', 0.5), (2, 'F#5', 0.5), (2.5, 'A5', 1.5)],
    [(0, 'E5', 1), (1, 'C#5', 1), (2, 'D5', 1), (3, 'F#5', 1)],
    [(0, 'G5', 1.5), (1.5, 'F#5', 0.5), (2, 'E5', 1), (3, 'B4', 1)],
    [(0, 'D5', 3)],
]
# the second time the tune is thinned out and answered an octave up
STROLL_ECHO = [
    [(2.5, 'F#6', 1.5)], [(2.5, 'A5', 1.5)], [(2.5, 'E6', 1.5)], [(0, 'D6', 2)],
    [(2.5, 'A5', 1.5)], [(3, 'F#5', 1)], [(0, 'G5', 1.5), (2, 'E5', 1)], [(0, 'D5', 3)],
]


def island_stroll():
    s = Song('island-stroll', '小岛漫步 Island Stroll', bpm=80, meter=4, bars=32, tail=6.0, swing=0.58, seed=37)
    kicks = []
    for i in range(32):
        bar, turn = i + 1, i // 8
        halves = STROLL_BARS[i % 8]
        drums = 8 < bar <= 24 or bar > 28
        for h, name in enumerate(halves):
            low, piano = STROLL_CHORDS[name]
            start, length = (0, 4) if len(halves) == 1 else (h * 2, 2)
            s.chord('pad', bar, start, piano[-3:], length, 0.42)
            # piano: the chord laid down a touch behind the beat, and pushed again before the next
            s.chord('ep', bar, start, piano, length * 0.8, 0.5, roll=0.022, spread=0.3, late=0.012)
            if len(halves) == 1:
                s.chord('ep', bar, 2.5, piano[1:], 1.2, 0.34, spread=0.25, late=0.01)
                if i % 2:
                    s.note('ep', bar, 3.5, piano[-1], 0.5, 0.3, pan=0.25)
            if bar > 4:
                s.note('bass', bar, start, low, 1.4, 0.62)
                if len(halves) == 1:
                    s.note('bass', bar, 2.5, low, 1.0, 0.48)
                    if i % 4 == 3:
                        s.note('bass', bar, 3.5, 'A2', 0.5, 0.4)
        if bar > 4:
            for step in range(8):
                if bar <= 8 and step % 2 == 0 and step != 0:
                    continue
                s.note('hat', bar, step * 0.5, None, 0.2, (0.5 if step % 2 == 0 else 0.3) * (0.8 if not drums else 1), pan=0.25, loose=0.004, stem='hats')
        if drums:
            for beat, vel in ((0, 0.8), (2.5, 0.62)) + (((3.75, 0.4),) if i % 4 == 3 else ()):
                s.note('kick', bar, beat, None, 0.3, vel, loose=0.002, stem='drums')
                kicks.append(s.at(bar, beat))
            for beat in (1, 3):
                s.note('rim', bar, beat, None, 0.2, 0.55, pan=-0.1, loose=0.004, late=0.008, stem='drums')

    def tune(first_bar, lines, vel, **more):
        for k, line in enumerate(lines):
            for beat, pitch, beats in line:
                s.note('kalimba', first_bar + k, beat, pitch, beats, vel, **more)

    tune(9, STROLL_TUNE, 0.62, pan=0.1)
    tune(17, STROLL_TUNE, 0.6, pan=0.1)
    tune(17, STROLL_ECHO, 0.3, pan=0.45)
    tune(25, STROLL_ECHO, 0.5, pan=0.1)

    s.mix = {
        'pad':     dict(gain=0.22, send=0.45, fx=lambda x: duck(chorus(lowpass(x, 3600), rate=0.25, mix=0.3), kicks, 0.22)),
        'ep':      dict(gain=0.42, send=0.26, fx=lambda x: duck(tremolo(chorus(lowpass(x, 6000), rate=0.7, mix=0.25), rate=4.4, depth=0.2), kicks, 0.2)),
        'kalimba': dict(gain=0.52, send=0.42, fx=lambda x: ping_pong(lowpass(x, 9000), s.beat * 0.75, feedback=0.3, mix=0.2)),
        'bass':    dict(gain=0.40, send=0.02, fx=lambda x: duck(lowpass(x, 700), kicks, 0.3)),
        'drums':   dict(gain=0.50, send=0.10, fx=lambda x: lowpass(x, 6500)),
        'hats':    dict(gain=0.36, send=0.12, fx=lambda x: highpass(lowpass(x, 9500), 3500)),
    }
    s.room = dict(length=2.2, bright=0.6)
    s.tape = dict(depth_cents=4.0, rate=0.31, flutter_cents=0.8)
    s.air = (2200, 5.0)
    s.master_lowpass = 12000
    s.target = -18.0
    return s


PIECES = {'star-isles': star_isles, 'echo-box': echo_box, 'island-stroll': island_stroll}
