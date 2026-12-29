# The DocMind demo video

A film of about three minutes, made from the running app. The words, the captions
and the timing all come from `script.json`; everything else follows from it.

| Folder | What it does |
| --- | --- |
| `capture/` | Drives the real app in Chrome and saves sharp stills with their times, the pointer's path and named moments |
| `voice/` | Speaks the script with a free model on this computer, checks every word by listening back, and times the captions |
| `film/` | Puts it together: camera, pointer, captions, the drawn scenes, the quiet music |
| `out/` | The finished video (not in git) |
| `private/` | The demo account's password (not in git) |

## Set it up once

```
npm install --prefix demo_video/film
uv venv demo_video/voice/.venv
uv pip install --python demo_video/voice/.venv qwen-tts faster-whisper soundfile imageio-ffmpeg
```

The voice needs an NVIDIA graphics card with about 6 GB; install PyTorch's CUDA
build there first. The voice model (Qwen3-TTS, Apache 2.0) downloads itself, 4.5 GB, and as much again for `match.py`.

## Make it again

With DocMind running (`uv run python run_dev.py`), from the DocMind folder:

```
uv run python demo_video/capture/prepare.py "<a report>.pdf"
node demo_video/capture/record.mjs upload ask fields pages
node demo_video/capture/render_page.mjs refinery 13
node demo_video/capture/render_page.mjs home 11
node demo_video/capture/render_page.mjs sky 16
demo_video/voice/.venv/Scripts/python.exe demo_video/voice/speak.py
demo_video/voice/.venv/Scripts/python.exe demo_video/voice/match.py
demo_video/voice/.venv/Scripts/python.exe demo_video/voice/music.py
node demo_video/film/render.mjs
node demo_video/film/render.mjs poster
```

## One steady voice

`speak.py` made the first version, and its tone changed from scene to scene.
`match.py` says everything in the voice of `voice/reference.wav`, the two scenes
that sounded best, and keeps the takes whose pitch, tone and pace are nearest to
it (`measure.py` prints those numbers). It takes the takes in `voice/out/parts`; add more
with `--first 7 --takes 2 --parts ask-2,results-0`. To steer the whole film to another sound,
replace `reference.wav` and the words in `reference.json`.

## Use another voice

Record or generate one file per scene, named after the scenes in `script.json`
(`hook.mp3`, `problem.mp3`, ... `close.mp3`), and put them in `voice/own/`. Then:

```
demo_video/voice/.venv/Scripts/python.exe demo_video/voice/speak.py --own
node demo_video/film/render.mjs
```

The pictures and captions move to fit the new voice by themselves.
`voice-prompt.md` has the text and the voice description to paste into a voice tool.

## What the video claims, and where it comes from

| Claim | Source |
| --- | --- |
| Profit before tax 26.7 billion birr, up 20.6% | Commercial Bank of Ethiopia, Annual Report 2023/24, pages 32 and 21 of the PDF |
| 1,942 branches, none mentioned in Kenya | Same report, page 4 |
| 22% to 86% of 142 questions, 25 reports, 24 of 25 | `evaluation/reports/v1-baseline.md`, `evaluation/reports/whole-app-check.md` |

The report is public and used as an example; the bank is not a client. The invoice
is made up. Waiting is shortened where the screen says "sped up".
