# Renders the pieces in pieces.py to sound files.
#
#   python3 scripts/music/render.py                 the piece the world plays (echo-box)
#   python3 scripts/music/render.py star-isles      another one, by name
#   python3 scripts/music/render.py all             every piece in pieces.py
#
# For each piece it writes
#   public/audio/<name>.mp3      what the page plays: the loop and then its tail, the last notes and
#                                the room ringing out. The page starts the next pass at the loop point
#                                while this one's tail is still sounding, so the join is never heard.
#                                MP3 because everything decodes it; AAC is missing from browsers built
#                                without licensed codecs (VS Code's built-in browser is one).
#   scripts/music/midi/<name>.mid the score, to open in Logic Pro (or anything else) and re-voice
#   <masters>/<name>.wav         the uncompressed master (pass --masters DIR; default is a temp folder)
# and prints what it measured: how loud each instrument sits, where the mix's energy is, the peak.
# Needs numpy, scipy and ffmpeg.
import os
import re
import subprocess
import sys
import tempfile
import time
import numpy as np
from scipy.io import wavfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from synth import SR, reverb, wow, lowpass, highpass, high_shelf, soft_limit  # noqa: E402
from pieces import PIECES  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))


def db(value):
    return 20 * np.log10(max(value, 1e-9))


def loudness(path):
    """Integrated loudness (LUFS) and true peak (dBTP) as ffmpeg's EBU R128 meter hears the file."""
    log = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    summary = log[log.rindex('Summary:'):]
    return float(re.search(r'I:\s+(-?[\d.]+) LUFS', summary).group(1)), float(re.search(r'Peak:\s+(-?[\d.]+) dBFS', summary).group(1))


def render(name, masters):
    began = time.time()
    song = PIECES[name]()
    dry = np.zeros((song.n, 2))
    send = np.zeros((song.n, 2))
    levels = {}
    for stem, strip in song.mix.items():
        if stem not in song.stems:
            continue
        sound = strip['fx'](song.stems[stem]) * strip['gain']
        dry += sound
        send += sound * strip['send']
        # how loud it is while it is playing (its silences left out)
        power = (sound ** 2).mean(axis=1)
        levels[stem] = db(np.sqrt(power[power > 1e-7].mean()))
    unused = set(song.stems) - set(song.mix)
    if unused:
        raise SystemExit(f'{name}: stems with no place on the desk: {sorted(unused)}')
    wet = reverb(send, **song.room)
    mix = highpass(dry + 0.85 * wet, 30)
    if getattr(song, 'tape', None):
        mix = wow(mix, **song.tape)
    if getattr(song, 'air', None):
        mix = high_shelf(mix, *song.air)
    if getattr(song, 'master_lowpass', None):
        mix = lowpass(mix, song.master_lowpass)
    # the very end fades to nothing, so a pass that is not followed by another stops cleanly
    edge = int(0.5 * SR)
    mix[-edge:] *= np.linspace(1, 0, edge)[:, None]

    # bring it to its target loudness, then round off any peak that pokes out
    wav = os.path.join(masters, f'{name}.wav')
    wavfile.write(wav, SR, mix.astype(np.float32))
    heard, _ = loudness(wav)
    mix = soft_limit(mix * 10 ** ((song.target - heard) / 20))
    wavfile.write(wav, SR, mix.astype(np.float32))
    heard, peak = loudness(wav)

    os.makedirs(os.path.join(ROOT, 'public', 'audio'), exist_ok=True)
    os.makedirs(os.path.join(HERE, 'midi'), exist_ok=True)
    out = os.path.join(ROOT, 'public', 'audio', f'{name}.mp3')
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '128k', out], check=True)
    song.midi(os.path.join(HERE, 'midi', f'{name}.mid'))

    # where the energy is: the share of the whole in each band
    spectrum = np.abs(np.fft.rfft(mix.mean(axis=1))) ** 2
    freqs = np.fft.rfftfreq(len(mix), 1 / SR)
    edges = [0, 60, 250, 1000, 4000, 10000, SR / 2]
    share = [spectrum[(freqs >= a) & (freqs < b)].sum() / spectrum.sum() for a, b in zip(edges, edges[1:])]
    left, right = mix[:, 0], mix[:, 1]
    print(f'{song.title}  [{name}]')
    print(f'  loop {song.loop:.4f} s ({song.bars} bars of {song.meter} at {song.bpm}), file {len(mix) / SR:.2f} s, {os.path.getsize(out) / 1024:.0f} KB, rendered in {time.time() - began:.1f} s')
    print(f'  loudness {heard:.1f} LUFS, true peak {peak:.1f} dBFS, left/right agreement {np.corrcoef(left, right)[0, 1]:.2f}')
    print('  stems while playing (dB RMS): ' + ', '.join(f'{stem} {level:.1f}' for stem, level in levels.items()))
    print('  energy: ' + ', '.join(f'{label} {100 * part:.1f}%' for label, part in zip(['<60', '60-250', '250-1k', '1k-4k', '4k-10k', '>10k'], share)))
    return out


if __name__ == '__main__':
    args = sys.argv[1:]
    masters = tempfile.mkdtemp(prefix='ink-music-')
    if '--masters' in args:
        masters = args.pop(args.index('--masters') + 1)
        args.remove('--masters')
        os.makedirs(masters, exist_ok=True)
    for piece in (PIECES if args == ['all'] else args or ['echo-box']):
        render(piece, masters)
    print(f'masters in {masters}')
