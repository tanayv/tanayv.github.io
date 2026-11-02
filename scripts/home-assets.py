"""Bakes the homepage card art: soft-focus crops of 35mm frames, and the
screens that sit on them. Grain is laid over in CSS, so these stay small.

    python3 -I scripts/home-assets.py
"""
import shutil
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "public"
OUT = PUB / "home"
OUT.mkdir(exist_ok=True)

W, H = 960, 1200  # 4:5, 2x the largest card


def card_bg(src, name, box, blur, sat=0.85, bright=1.0, contrast=0.9):
    im = Image.open(PUB / src).convert("RGB")
    w, h = im.size
    l, t, r, b = box
    im = im.crop((int(l * w), int(t * h), int(r * w), int(b * h)))
    scale = max(W / im.width, H / im.height)
    im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    x, y = (im.width - W) // 2, (im.height - H) // 2
    im = im.crop((x, y, x + W, y + H)).filter(ImageFilter.GaussianBlur(blur))
    im = ImageEnhance.Color(im).enhance(sat)
    im = ImageEnhance.Brightness(im).enhance(bright)
    im = ImageEnhance.Contrast(im).enhance(contrast)
    im.save(OUT / f"{name}.webp", quality=80, method=6)


def rounded(src, name, box, radius):
    im = Image.open(src).convert("RGB").crop(box)
    mask = Image.new("L", (im.width * 4, im.height * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, mask.width - 1, mask.height - 1), radius * 4, fill=255)
    im.putalpha(mask.resize(im.size, Image.LANCZOS))
    im.save(OUT / f"{name}.webp", quality=88, method=6)


# soft enough to sit behind a screen, sharp enough to still read as a photo
card_bg("35mm/newfoundland/000165660016-1600.webp", "bg-darkroom", (0.0, 0.14, 0.62, 1.0), 5, sat=0.9, bright=0.95, contrast=0.92)
card_bg("35mm/newfoundland/000042050008-1600.webp", "bg-paypal", (0.15, 0.0, 0.85, 1.0), 5, sat=0.8, bright=1.02, contrast=0.9)
card_bg("35mm/corbett/37320016-1600.webp", "bg-turkbox", (0.2, 0.22, 0.85, 1.0), 5, sat=0.85, bright=1.0, contrast=0.92)

# the reader-facing widget, lifted off its old flat-green cover
rounded(ROOT / "_legacy_gatsby/static/turkbox-3fdb9e943ffd6668e65e40138e3dfbf4.png", "turkbox-widget", (305, 76, 891, 523), 13)
