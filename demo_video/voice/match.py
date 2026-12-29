"""Speak the script in one steady voice: the one in reference.wav.

    voice/.venv/Scripts/python.exe voice/match.py [--takes 4] [--first 0] [--only hook,ask]     speak, then choose
    voice/.venv/Scripts/python.exe voice/match.py --takes 0                                      only choose again

The model hears reference.wav (two scenes whose sound was chosen by ear) and says everything
else in that voice, a few sentences at a time, so that it cannot drift inside a long scene.
Of several takes, the one is kept whose words are right and whose pitch, tone and pace are
nearest the reference. The scenes named under "keep" in reference.json stay as they were.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
import soundfile as sf

from measure import measure
from speak import FFMPEG, OUT, RATE, SCRIPT, clean, hear, join_figures, spoken, time_lines, words

HERE = Path(__file__).resolve().parent
PARTS = HERE / "out" / "parts"
REF = json.loads((HERE / "reference.json").read_text(encoding="utf8"))
BATCH = 7
GAP = 0.42  # seconds between two groups of sentences in a scene


def syllables(text: str) -> int:
    """About how many, counted by runs of vowels; near enough to compare the pace of two sentences."""
    total = 0
    for w in words(text):
        runs = len(re.findall(r"[aeiouy]+", w))
        silent = w.endswith("e") and not w.endswith(("le", "ee")) and runs > 1
        total += max(1, runs - silent)
    return total


def groups(scene: dict) -> list[dict]:
    """The scene in runs of whole sentences, each about as long as a breath or two."""
    runs, now = [], []
    for line in scene["lines"]:
        now.append(line)
        count = sum(len(words(x.get("say", x["text"]))) for x in now)
        if line["text"].rstrip()[-1] in ".?!" and count >= 14:
            runs.append(now)
            now = []
    if now:
        short = sum(len(words(x.get("say", x["text"]))) for x in now) < 12
        if short and runs:
            runs[-1] = runs[-1] + now
        else:
            runs.append(now)
    return [{"id": f"{scene['id']}-{i}", "lines": lines} for i, lines in enumerate(runs)]


def speak(parts: list[dict], first: int, takes: int) -> None:
    import torch
    from qwen_tts import Qwen3TTSModel

    model = Qwen3TTSModel.from_pretrained(REF["model"], device_map="cuda:0", dtype=torch.bfloat16, attn_implementation="sdpa")
    sound, rate = sf.read(HERE / "reference.wav", dtype="float32")
    prompt = model.create_voice_clone_prompt(ref_audio=(sound, rate), ref_text=REF["text"])
    aim = torch.nn.functional.normalize(prompt[0].ref_spk_embedding.float().flatten(), dim=0)
    for n in range(first, first + takes):
        torch.manual_seed(500 + 77 * n)
        began = time.time()
        spoke = 0.0
        # parts of like length together, a few at a time: more do not fit on an 8 GB card
        order = sorted(parts, key=lambda p: len(spoken(p)))
        for at in range(0, len(order), BATCH):
            some = order[at : at + BATCH]
            wavs, rate = model.generate_voice_clone(
                text=[spoken(p) for p in some], language=["English"] * len(some), voice_clone_prompt=prompt * len(some), max_new_tokens=300, temperature=0.8, top_p=0.95
            )
            for p, wav in zip(some, wavs):
                sf.write(PARTS / f"{p['id']}.{n}.wav", np.asarray(wav, dtype="float32"), rate)
                spoke += len(wav) / rate
            torch.cuda.empty_cache()
        print(f"take {n}: {spoke:.0f}s of voice in {time.time() - began:.0f}s", flush=True)
    # how much each take sounds like the same person, by the model's own ear
    for path in PARTS.glob("*.wav"):
        note = path.with_suffix(".json")
        if not note.exists():
            wav, rate = sf.read(path, dtype="float32")
            mine = model.create_voice_clone_prompt(ref_audio=(wav, rate), x_vector_only_mode=True)[0].ref_spk_embedding
            note.write_text(json.dumps({"like": float(torch.nn.functional.normalize(mine.float().flatten(), dim=0) @ aim)}))


def fast_cores() -> None:
    """Windows keeps a program without a window on its slow cores, which makes the voice three times slower."""
    if sys.platform != "win32":
        return
    import ctypes
    from ctypes import wintypes

    k = ctypes.WinDLL("kernel32", use_last_error=True)
    k.GetCurrentProcess.restype = wintypes.HANDLE
    k.SetPriorityClass.argtypes = [wintypes.HANDLE, wintypes.DWORD]
    k.SetPriorityClass(k.GetCurrentProcess(), 0x80)


def listener():
    # the listener finds the graphics card's libraries inside PyTorch
    import torch

    lib = Path(torch.__file__).parent / "lib"
    os.environ["PATH"] = f"{lib}{os.pathsep}{os.environ['PATH']}"
    if sys.platform == "win32":
        os.add_dll_directory(str(lib))
    from faster_whisper import WhisperModel

    try:
        ear = WhisperModel("small.en", device="cuda", compute_type="int8_float16")
        list(ear.transcribe(np.zeros(16000, dtype="float32"))[0])
        return ear
    except Exception as e:  # noqa: BLE001 (any failure: the processor can do it too, slower)
        print("listening on the processor:", e)
        return WhisperModel("small.en", device="cpu", compute_type="int8")


def trimmed(path: Path) -> np.ndarray:
    """The voice without the silence around it, at the level every part gets."""
    x, rate = sf.read(path, dtype="float32")
    step = rate // 100
    level = np.sqrt(np.convolve(x**2, np.ones(step) / step, mode="same"))
    loud = np.flatnonzero(level > 0.02 * level.max())
    x = x[max(0, loud[0] - rate // 25) : loud[-1] + rate // 8]
    active = level[level > 0.15 * level.max()]
    x = x * (0.085 / np.sqrt(np.mean(active**2)))
    fade = rate // 100
    x[:fade] *= np.linspace(0, 1, fade)
    x[-fade:] *= np.linspace(1, 0, fade)
    return x


def talking(x: np.ndarray, rate: int = 24000) -> float:
    """Seconds of speech, leaving out the pauses."""
    step = rate // 100
    level = np.sqrt(np.add.reduceat(x**2, np.arange(0, len(x), step)) / step)
    return float((level > 0.06 * level.max()).sum() * 0.01)


def air(path: Path) -> float:
    """How much of the sound is above 3.5 kHz, in dB: the crispness of the voice."""
    x, rate = sf.read(path)
    power = np.abs(np.fft.rfft(x)) ** 2
    hz = np.fft.rfftfreq(len(x), 1 / rate)
    return float(10 * np.log10(power[(hz >= 3500) & (hz < 12000)].sum() / power[(hz > 80) & (hz < 12000)].sum()))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--takes", type=int, default=4)
    ap.add_argument("--first", type=int, default=0)
    ap.add_argument("--only", default="", help="scenes, such as hook,ask")
    ap.add_argument("--parts", default="", help="parts to speak again, such as results-2,close-1")
    args = ap.parse_args()
    PARTS.mkdir(parents=True, exist_ok=True)
    fast_cores()
    only = set(filter(None, args.only.split(",")))
    scenes = [s for s in SCRIPT["scenes"] if s["id"] not in REF["keep"] and (not only or s["id"] in only)]
    parts = [g for s in scenes for g in groups(s)]
    again = set(filter(None, args.parts.split(",")))
    if args.takes:
        speak([p for p in parts if not again or p["id"] in again], args.first, args.takes)

    ear = listener()
    aim = measure(str(HERE / "reference.wav"))
    aim_pace = syllables(REF["text"]) / talking(trimmed(HERE / "reference.wav"))
    print("reference", {k: round(v, 1) for k, v in aim.items()}, "syllables a second", round(aim_pace, 2))
    book = OUT / "timing.json"
    timing = json.loads(book.read_text(encoding="utf8"))
    for s in scenes:
        chosen = []
        for g in groups(s):
            best = None
            for wav in sorted(PARTS.glob(f"{g['id']}.*.wav")):
                x = trimmed(wav)
                tidy = wav.with_suffix(".tidy")
                sf.write(tidy, np.interp(np.arange(0, len(x), 0.5), np.arange(len(x)), x), RATE, format="WAV")
                heard = hear(ear, tidy)
                lines, score, missed = time_lines(g, heard, len(x) / 24000)
                m = measure(str(wav))
                pace = syllables(spoken(g)) / talking(x)
                like = json.loads(wav.with_suffix(".json").read_text())["like"]
                # a word like "birr" may be written another way; more than one difference is a wrong take
                wrong = sum(len(o.split("->")[0].split(",")) for o in missed if "birr" not in o)
                off = (
                    abs(12 * np.log2(m["pitch"] / aim["pitch"])) / 1.2
                    + abs(np.log2(m["bright"] / aim["bright"])) * 4
                    + abs(m["swing"] - aim["swing"]) / 5
                    + abs(np.log2(pace / aim_pace)) * 5
                    + (1 - like) * 12
                )
                print(f"  {wav.name:18} {len(x)/24000:4.1f}s {pace:4.2f} syl/s pitch {m['pitch']:4.0f} swing {m['swing']:4.1f} bright {m['bright']:5.0f} like {like:.3f} off {off:4.2f} {missed or ''}", flush=True)
                if best is None or (wrong, off) < best[0]:
                    best = ((wrong, off), wav, x, pace)
            # a copied voice may hurry a little: bring each part to the pace of the reference
            tempo = float(np.clip(aim_pace / best[3], 0.92, 1.04))
            # a part that sits more than a semitone and a half away is moved a little, never far enough to sound treated
            away = 12 * np.log2(aim["pitch"] / measure(str(best[1]))["pitch"])
            nudge = f",rubberband=pitch={2 ** (float(np.clip(away * 0.6, -1, 1)) / 12):.4f}:formant=preserved:pitchq=quality" if abs(away) > 1.5 else ""
            slowed = best[1].with_suffix(".paced")
            sf.write(slowed.with_suffix(".in"), best[2], 24000, format="WAV")
            subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-i", str(slowed.with_suffix(".in")), "-af", f"atempo={tempo:.3f}{nudge}", "-f", "wav", str(slowed)], check=True)
            chosen.append((*best[:2], sf.read(slowed, dtype="float32")[0]))
            print(f"{g['id']}: {best[1].name}  wrong {best[0][0]}  off {best[0][1]:.2f}  tempo {tempo:.2f} {nudge}", flush=True)
        gap = np.zeros(int(GAP * 24000), dtype="float32")
        joined = np.concatenate([y for i, c in enumerate(chosen) for y in ((gap, c[2]) if i else (c[2],))])
        raw = OUT / f"{s['id']}.joined.wav"
        sf.write(raw, joined, 24000)
        # copying a voice dulls it slightly: give back the crispness of the reference
        lift = float(np.clip(0.75 * (air(HERE / "reference.wav") - air(raw)), 0, 4.5))
        crisp = OUT / f"{s['id']}.crisp.wav"
        subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-i", str(raw), "-af", f"treble=g={lift:.2f}:f=4000", str(crisp)], check=True)
        final = OUT / f"{s['id']}.wav"
        clean(crisp, final)
        lines, score, missed = time_lines(s, hear(ear, final), 0)
        seconds = sf.info(str(final)).duration
        timing[s["id"]] = {"seconds": round(seconds, 3), "match": score, "lines": lines, "take": "+".join(c[1].name for c in chosen)}
        book.write_text(json.dumps(timing, indent=1), encoding="utf8")
        print(f"== {s['id']} {seconds:.1f}s lift {lift:.1f} dB match {score} {missed}", flush=True)
    print("total voice", round(sum(t["seconds"] for t in timing.values()), 1), "s")


if __name__ == "__main__":
    main()
