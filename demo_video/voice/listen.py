"""Print what a listener model hears in voice files, with the pitch and pauses:  listen.py a.wav b.wav"""
import sys
import numpy as np, soundfile as sf
from faster_whisper import WhisperModel
from scipy.signal import resample_poly
ear = WhisperModel("small.en", device="cpu", compute_type="int8")
for f in sys.argv[1:]:
    x, r = sf.read(f, dtype="float32")
    y = resample_poly(x, 16000, r).astype("float32")
    seg, _ = ear.transcribe(y, language="en", word_timestamps=True)
    ws = [w for s in seg for w in s.words]
    gaps = [(round(b.start - a.end, 2), a.word.strip()) for a, b in zip(ws, ws[1:]) if b.start - a.end > 0.7]
    rms = 20 * np.log10(np.sqrt(np.mean(x**2)) + 1e-9)
    low = [(w.word.strip(), round(w.probability, 2)) for w in ws if w.probability < 0.5]
    print(f"{f}: {len(x)/r:.1f}s rms {rms:.0f}dB peak {np.abs(x).max():.2f}\n  {''.join(w.word for w in ws)}\n  long pauses {gaps} unsure {low}")
