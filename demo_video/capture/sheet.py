"""Put stills side by side to look at them:  sheet.py out.jpg columns width a.jpg b.jpg ..."""
import sys
from PIL import Image, ImageDraw
out, cols, w, files = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
h = w * 9 // 16
s = Image.new("RGB", (cols * w, -(-len(files) // cols) * h))
for k, f in enumerate(files):
    im = Image.open(f).convert("RGB").resize((w, h))
    ImageDraw.Draw(im).text((6, 4), f.replace("\\", "/").split("/")[-1], fill="red")
    s.paste(im, (k % cols * w, k // cols * h))
s.save(out, quality=82)
