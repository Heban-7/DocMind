"""A quiet bed of slow chords under the voice, made here so there is no licence to think about.

    voice/.venv/Scripts/python.exe voice/music.py [seconds]
"""
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg
import numpy as np
import soundfile as sf

RATE = 48000
SECONDS = float(sys.argv[1]) if len(sys.argv) > 1 else 200
OUT = Path(__file__).resolve().parents[1] / "film" / "public" / "music.wav"
BAR = 7.5  # seconds a chord lasts
# D major, warm and open: Dmaj9, Bm11, Gmaj9, A6sus
CHORDS = [[38, 50, 57, 61, 64], [35, 47, 54, 57, 64], [43, 50, 54, 59, 66], [45, 52, 57, 59, 66]]
NOTES = [[74, 69, 78, 73], [71, 78, 74, 69], [74, 71, 78, 66], [76, 69, 71, 73]]

rng = np.random.default_rng(4)
n = int(SECONDS * RATE)
mix = np.zeros((n + RATE * 12, 2))
hz = lambda m: 440 * 2 ** ((m - 69) / 12)


def add(at: float, wave: np.ndarray, pan: float) -> None:
    i = int(at * RATE)
    j = min(len(mix), i + len(wave))
    mix[i:j, 0] += wave[: j - i] * np.cos(pan * np.pi / 2)
    mix[i:j, 1] += wave[: j - i] * np.sin(pan * np.pi / 2)


bars = int(SECONDS / BAR) + 1
for b in range(bars):
    chord = CHORDS[b % 4]
    t = np.arange(int((BAR + 4.5) * RATE)) / RATE
    swell = np.clip(t / 3.0, 0, 1) ** 1.5 * np.clip((BAR + 4.5 - t) / 4.5, 0, 1) ** 1.5
    for k, m in enumerate(chord):
        f = hz(m)
        for detune, pan in ((-0.0018, 0.25), (0.0018, 0.75)):
            phase = rng.random() * 6.28
            tone = np.sin(2 * np.pi * f * (1 + detune) * t + phase) + 0.18 * np.sin(4 * np.pi * f * (1 + detune) * t + phase)
            add(b * BAR, tone * swell * (0.055 if k else 0.08), pan)
    # a few soft bell-like notes, never on every beat
    for k, m in enumerate(NOTES[b % 4]):
        if (b * 4 + k) % 5 == 3:
            continue
        d = np.arange(int(4.5 * RATE)) / RATE
        f = hz(m)
        bell = (np.sin(2 * np.pi * f * d) + 0.25 * np.sin(2 * np.pi * 2 * f * d) * np.exp(-d * 3)) * np.exp(-d * 1.25) * np.clip(d / 0.02, 0, 1)
        add(b * BAR + k * BAR / 4, bell * 0.045, 0.3 + 0.4 * (k % 2))

mix = mix[:n]
raw = OUT.with_suffix(".raw.wav")
OUT.parent.mkdir(parents=True, exist_ok=True)
sf.write(raw, mix / np.abs(mix).max() * 0.5, RATE)
chain = "lowpass=f=3200,highpass=f=60,aecho=0.8:0.6:90|170|310:0.28|0.2|0.13,loudnorm=I=-37:TP=-9:LRA=6"
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error", "-i", str(raw), "-af", chain, "-ar", str(RATE), str(OUT)], check=True)
raw.unlink()
print(OUT, sf.info(str(OUT)).duration)
