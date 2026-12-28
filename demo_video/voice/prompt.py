"""Write voice-prompt.md: the script as text to paste into another voice tool, one part per scene."""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
s = json.loads((HERE.parent / "script.json").read_text(encoding="utf8"))
parts = [
    "# The voice-over, for another voice tool",
    "",
    "Paste the voice description into the tool's voice or style box, then make one audio file per part and name it as shown.",
    "Put the files in `voice/own/` and the film can be made again with that voice (see README.md).",
    "",
    "## Voice description",
    "",
    "> " + s["voice"]["style"],
    "",
    "Numbers are written as words so that every tool reads them the same way.",
    "",
    "## Text",
]
for sc in s["scenes"]:
    text = " ".join(line.get("say", line["text"]) for line in sc["lines"])
    parts += ["", f"**{sc['id']}.mp3**", "", text]
(HERE.parent / "voice-prompt.md").write_text("\n".join(parts) + "\n", encoding="utf8")
