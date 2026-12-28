"""Speak script.json scene by scene, keep the cleanest take of each, and time every caption line.

    voice/.venv/Scripts/python.exe voice/speak.py [--takes 3] [--only ask,close] [--speaker Ryan]
    voice/.venv/Scripts/python.exe voice/speak.py --own        # time recordings you made: voice/own/<scene>.wav (or .mp3)

Writes voice/out/<scene>.wav and voice/out/timing.json, which the film reads.
"""
from __future__ import annotations

import argparse
import difflib
import json
import re
import subprocess
import time
from pathlib import Path

import imageio_ffmpeg
import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
OUT = HERE / "out"
SCRIPT = json.loads((HERE.parent / "script.json").read_text(encoding="utf8"))
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
RATE = 48000

NUMBERS = {
    "161": "a hundred and sixty one", "26.7": "twenty six point seven", "20.6%": "twenty point six percent", "2030": "twenty thirty",
    "22%": "twenty two percent", "86%": "eighty six percent", "142": "a hundred and forty two", "25": "twenty five", "24": "twenty four",
}


def words(text: str) -> list[str]:
    text = text.lower().replace("docmind", "doc mind").replace("doc-mind", "doc mind").replace("-", " ")
    for digits, spoken in NUMBERS.items():
        text = re.sub(rf"(?<![\d.]){re.escape(digits)}(?![\d])", spoken, text)
    return re.findall(r"[a-z0-9']+", text)


def spoken(scene: dict) -> str:
    return " ".join(line.get("say", line["text"]) for line in scene["lines"]).replace("DocMind", "Doc Mind")


def clean(src: Path, dst: Path, tempo: float = 1) -> None:
    """Trim the ends, even out the level, and keep a little air around the voice."""
    edge = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05"
    chain = f"{edge},areverse,{edge},areverse,highpass=f=70,atempo={tempo},acompressor=threshold=-20dB:ratio=2.2:attack=8:release=160,loudnorm=I=-16:TP=-1.5:LRA=7"
    subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-i", str(src), "-af", chain, "-ar", str(RATE), "-ac", "1", str(dst)], check=True)


def hear(ear, wav: Path) -> list[tuple[str, float, float]]:
    from scipy.signal import resample_poly

    sound = resample_poly(sf.read(wav, dtype="float32")[0], 1, RATE // 16000).astype("float32")
    segments, _ = ear.transcribe(sound, language="en", word_timestamps=True, beam_size=5, initial_prompt="DocMind demo. Doc Mind.")
    heard = []
    for s in segments:
        for w in s.words:
            parts = words(w.word)
            step = (w.end - w.start) / max(1, len(parts))
            heard += [(p, w.start + i * step, w.start + (i + 1) * step) for i, p in enumerate(parts)]
    return heard


FIGURES = {("26", "7"): "twenty six point seven", ("20", "6"): "twenty point six percent", ("22",): "twenty two percent", ("86",): "eighty six percent"}


def join_figures(heard):
    done, i = [], 0
    while i < len(heard):
        for digits, spoken in FIGURES.items():
            n = len(digits)
            if tuple(h[0] for h in heard[i : i + n]) == digits:
                start, end = heard[i][1], heard[i + n - 1][2]
                parts = spoken.split()
                step = (end - start) / len(parts)
                done += [(p, start + k * step, start + (k + 1) * step) for k, p in enumerate(parts)]
                i += n
                break
        else:
            done.append(heard[i])
            i += 1
    return done


def time_lines(scene: dict, heard, seconds: float):
    """Start and end of each caption line, from the words that match the script."""
    # the listener writes figures as digits, split at the point: join them again before comparing
    heard = join_figures(heard)
    want, owner = [], []
    for i, line in enumerate(scene["lines"]):
        for w in words(line.get("say", line["text"])):
            want.append(w)
            owner.append(i)
    got = [h[0] for h in heard]
    match = difflib.SequenceMatcher(a=want, b=got, autojunk=False)
    at: dict[int, tuple[float, float]] = {}
    for a, b, n in match.get_matching_blocks():
        for k in range(n):
            at[a + k] = heard[b + k][1:]
    lines = []
    for i, line in enumerate(scene["lines"]):
        mine = [at[k] for k in range(len(want)) if owner[k] == i and k in at]
        lines.append({"text": line["text"], "start": mine[0][0] if mine else None, "end": mine[-1][1] if mine else None})
    missed = [f"{want[a1:a2]}->{got[b1:b2]}" for tag, a1, a2, b1, b2 in match.get_opcodes() if tag != "equal"]
    return lines, round(match.ratio(), 4), missed


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--takes", type=int, default=3)
    ap.add_argument("--first", type=int, default=0, help="number of the first take, to add takes to earlier ones")
    ap.add_argument("--only", default="")
    ap.add_argument("--speaker", default=SCRIPT["voice"]["speaker"])
    ap.add_argument("--own", action="store_true")
    ap.add_argument("--out", default=str(OUT))
    args = ap.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    only = set(filter(None, args.only.split(",")))
    scenes = [s for s in SCRIPT["scenes"] if not only or s["id"] in only]

    takes: dict[str, list[Path]] = {}
    if args.own:
        for s in scenes:
            found = [p for ext in ("wav", "mp3", "m4a") for p in (HERE / "own").glob(f"{s['id']}.{ext}")]
            if not found:
                raise SystemExit(f"voice/own/ has no recording for the scene '{s['id']}'")
            takes[s["id"]] = found[:1]
    elif args.takes == 0:  # only choose again among the takes already spoken
        for s in scenes:
            takes[s["id"]] = sorted(out.glob(f"{s['id']}-*.raw.wav"))
    else:
        import torch
        from qwen_tts import Qwen3TTSModel

        model = Qwen3TTSModel.from_pretrained(SCRIPT["voice"]["model"], device_map="cuda:0", dtype=torch.bfloat16, attn_implementation="sdpa")
        # all scenes at once: the graphics card is mostly idle with one voice at a time
        for n in range(args.first, args.first + args.takes):
            torch.manual_seed(1000 * n + 7)
            count = len(scenes)
            began = time.time()
            wavs, rate = model.generate_custom_voice(
                text=[spoken(s) for s in scenes], language=["English"] * count, speaker=[args.speaker] * count, instruct=[SCRIPT["voice"]["style"]] * count
            )
            for s, wav in zip(scenes, wavs):
                sf.write(out / f"{s['id']}-{n}.raw.wav", np.asarray(wav), rate)
            print(f"take {n}: {sum(len(w) for w in wavs) / rate:.0f}s of voice in {time.time() - began:.0f}s", flush=True)
        del model
        torch.cuda.empty_cache()
        for s in scenes:  # earlier takes stay in the running
            takes[s["id"]] = sorted(out.glob(f"{s['id']}-*.raw.wav"))

    from faster_whisper import WhisperModel

    ear = WhisperModel("small.en", device="cpu", compute_type="int8")
    book = out / "timing.json"
    timing = json.loads(book.read_text(encoding="utf8")) if book.exists() else {}
    for s in scenes:
        best = None
        for raw in takes[s["id"]]:
            wav = out / f"{raw.name.split('.')[0]}.clean.wav"
            clean(raw, wav, s.get("tempo", 1))
            seconds = sf.info(str(wav)).duration
            lines, score, missed = time_lines(s, hear(ear, wav), seconds)
            pace = len(words(spoken(s))) / seconds * 60
            holes = sum(line["start"] is None for line in lines)
            print(f"{s['id']:8} {raw.name:20} {seconds:5.1f}s {pace:4.0f} wpm match {score} {missed}", flush=True)
            # the words must be right; between equal takes, the one nearest a calm 155 words a minute
            rank = (holes, round(1 - score, 2), abs(pace - 155))
            if best is None or rank < best[0]:
                best = (rank, wav, seconds, lines, score)
        _, wav, seconds, lines, score = best
        final = out / f"{s['id']}.wav"
        final.write_bytes(wav.read_bytes())
        timing[s["id"]] = {"seconds": round(seconds, 3), "match": score, "lines": lines, "take": wav.name}
        book.write_text(json.dumps(timing, indent=1), encoding="utf8")
    print("total voice", round(sum(t["seconds"] for t in timing.values()), 1), "s")


if __name__ == "__main__":
    main()
