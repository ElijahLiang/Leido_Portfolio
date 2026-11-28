# Reads each piece's score and lists the places where two notes sounding together are a semitone
# (or a minor ninth) apart: the one interval that sours a quiet piece. Major sevenths and tritones
# are listed as well, for the ear to judge. Run: python3 scripts/music/check.py [piece]
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pieces import PIECES  # noqa: E402
from synth import Song  # noqa: E402

Song.silent = True

NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
name = lambda key: f'{NAMES[key % 12]}{key // 12 - 1}'

for piece in sys.argv[1:] or PIECES:
    song = PIECES[piece]()
    notes = [(beat, beat + beats, key, inst) for inst, part in song.score.items() if inst != 'drums' for beat, beats, key, _ in part]
    notes.sort()
    found = {'semitone': [], 'seventh': [], 'tritone': []}
    for i, (a0, a1, ka, ia) in enumerate(notes):
        for b0, b1, kb, ib in notes[i + 1:]:
            if b0 >= a1:
                break
            if min(a1, b1) - max(a0, b0) < 0.24:
                continue
            low, high = sorted([(ka, ia), (kb, ib)])
            gap = high[0] - low[0]
            kind = 'semitone' if gap % 12 == 1 else 'seventh' if gap % 12 == 11 else 'tritone' if gap % 12 == 6 else None
            if kind:
                bar = int(max(a0, b0) // song.meter) + 1
                found[kind].append((bar, round(max(a0, b0) % song.meter, 2), f'{name(low[0])}({low[1]})', f'{name(high[0])}({high[1]})'))
    print(f'{piece}: {len(notes)} notes; {len(found["semitone"])} semitone clashes, {len(found["seventh"])} major sevenths, {len(found["tritone"])} tritones')
    for kind in ('semitone', 'tritone'):
        for bar, beat, low, high in sorted(set(found[kind])):
            print(f'  {kind:8s} bar {bar:2d} beat {beat:4}: {low} under {high}')
