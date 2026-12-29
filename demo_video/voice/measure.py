"""How a recording sounds, in numbers, so that scenes can be compared:  measure.py a.wav b.wav ...

pitch    the middle of the speaking pitch in Hz, and how far it swings (in semitones)
rate     syllable-like beats a second while speaking
bright   where the middle of the sound's energy sits, in Hz: a duller or sharper tone moves it
"""
import sys

import librosa
import numpy as np
import soundfile as sf


def measure(path: str) -> dict:
    x, rate = sf.read(path, dtype="float32")
    if x.ndim > 1:
        x = x.mean(axis=1)
    x = librosa.resample(x, orig_sr=rate, target_sr=16000)
    f0 = librosa.yin(x, fmin=60, fmax=350, sr=16000, frame_length=1024, hop_length=256)
    rms = librosa.feature.rms(y=x, frame_length=1024, hop_length=256)[0]
    n = min(len(f0), len(rms))
    f0, rms = f0[:n], rms[:n]
    flat = librosa.feature.spectral_flatness(y=x, n_fft=1024, hop_length=256)[0][:n]
    voiced = (rms > np.percentile(rms, 45)) & (flat < 0.05) & (f0 > 65) & (f0 < 330)
    pitch = f0[voiced]
    mid = float(np.median(pitch))
    semis = 12 * np.log2(pitch / mid)
    loud = rms > 0.12 * rms.max()
    beats = librosa.onset.onset_detect(y=x, sr=16000, hop_length=256, units="time")
    centre = librosa.feature.spectral_centroid(y=x, sr=16000, n_fft=1024, hop_length=256)[0][:n]
    return {
        "seconds": len(x) / 16000,
        "pitch": mid,
        "swing": float(np.percentile(semis, 85) - np.percentile(semis, 15)),
        "rate": len(beats) / (loud.sum() * 256 / 16000),
        "bright": float(np.median(centre[voiced])),
    }


if __name__ == "__main__":
    for p in sys.argv[1:]:
        m = measure(p)
        print(f"{p.replace(chr(92), '/').split('/')[-1]:24} {m['seconds']:5.1f}s pitch {m['pitch']:5.0f} Hz  swing {m['swing']:4.1f}  rate {m['rate']:4.1f}  bright {m['bright']:5.0f}")
