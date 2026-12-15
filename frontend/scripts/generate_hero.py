#!/usr/bin/env python3
"""Generates public/images/hero.jpg: champagne-gold archways on warm charcoal.

If scripts/hero_sources/hero-woman.png and hero-handbag.png exist they are placed in arch-shaped gold frames on the right;
otherwise a gold sphere on a plinth is drawn instead. Replace those two files with larger photos for a crisper hero.

Run from the frontend folder:  python3 scripts/generate_hero.py
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 2000, 1000
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'images', 'hero.jpg')
rng = np.random.default_rng(7)

yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
# warm charcoal base with a soft glow behind the arch (right side)
cx, cy = W * 0.70, H * 0.46
d = np.sqrt(((xx - cx) / (W * 0.55)) ** 2 + ((yy - cy) / (H * 0.75)) ** 2)
glow = np.clip(1 - d, 0, 1) ** 1.8
base = np.zeros((H, W, 3), np.float32)
base[:] = np.array([20, 16, 12], np.float32)
base += glow[..., None] * np.array([120, 84, 38], np.float32)
vert = (yy / H)[..., None]
base *= (1.05 - 0.35 * vert)                      # darker towards the floor
img = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))

def gold_stroke(draw_fn, width, blur, color, alpha):
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(layer), width, color + (alpha,))
    if blur: layer = layer.filter(ImageFilter.GaussianBlur(blur))
    return layer

def arch(box, r):
    x0, y0, x1, y1 = box
    def f(dr, w, col):
        dr.arc((x0, y0, x1, y0 + 2 * r), 180, 360, fill=col, width=w)
        dr.line((x0, y0 + r, x0, y1), fill=col, width=w)
        dr.line((x1, y0 + r, x1, y1), fill=col, width=w)
    return f

img = img.convert('RGBA')
ax = int(W * 0.70)
for i, (half, wd, a) in enumerate([(300, 7, 255), (362, 4, 170), (428, 3, 110), (500, 2, 70)]):
    box = (ax - half, int(H * 0.10) - i * 14, ax + half, int(H * 0.92))
    fn = arch(box, half)
    img = Image.alpha_composite(img, gold_stroke(fn, wd + 16, 22, (226, 178, 88), int(a * 0.35)))   # glow
    img = Image.alpha_composite(img, gold_stroke(fn, wd, 0, (240, 205, 130), a))                    # crisp line

SRC = os.path.join(ROOT, 'scripts', 'hero_sources')
WOMAN, BAG = os.path.join(SRC, 'hero-woman.png'), os.path.join(SRC, 'hero-handbag.png')


def arch_mask(w, h, supersample=4):
    """Rectangle with a fully rounded (semicircular) top, anti-aliased."""
    big = Image.new('L', (w * supersample, h * supersample), 0)
    d = ImageDraw.Draw(big)
    r = w * supersample // 2
    d.ellipse((0, 0, w * supersample - 1, 2 * r), fill=255)
    d.rectangle((0, r, w * supersample - 1, h * supersample - 1), fill=255)
    return big.resize((w, h), Image.LANCZOS)


def framed_photo(base, path, box, focus=(0.5, 0.5), border=7):
    """Cover-crop the photo into box=(x, y, w, h), enhance it and paste it inside a gold arch frame."""
    x, y, w, h = box
    ph = Image.open(path).convert('RGB')
    pw, phh = ph.size
    scale = max(w / pw, h / phh)
    ph = ph.resize((max(w, round(pw * scale)), max(h, round(phh * scale))), Image.LANCZOS)
    left = int((ph.width - w) * focus[0]); top = int((ph.height - h) * focus[1])
    ph = ph.crop((left, top, left + w, top + h)).filter(ImageFilter.UnsharpMask(radius=1.4, percent=90, threshold=2))
    # warm, slightly lifted grade so both photos sit in the same palette
    arr = np.asarray(ph).astype(np.float32)
    arr = arr * np.array([1.04, 1.0, 0.94], np.float32) + 6
    ph = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    outer = arch_mask(w + 2 * border, h + 2 * border)
    inner = arch_mask(w, h)
    layer = Image.new('RGBA', base.size, (0, 0, 0, 0))
    # soft drop shadow
    sh = Image.new('RGBA', base.size, (0, 0, 0, 0))
    sh.paste((0, 0, 0, 150), (x - border + 10, y - border + 22), outer)
    base = Image.alpha_composite(base, sh.filter(ImageFilter.GaussianBlur(22)))
    gold = Image.new('RGBA', outer.size, (232, 190, 104, 255))
    layer.paste(gold, (x - border, y - border), outer)
    layer.paste(ph.convert('RGBA'), (x, y), inner)
    return Image.alpha_composite(base, layer)


if os.path.exists(WOMAN) and os.path.exists(BAG):
    img = framed_photo(img, BAG, (ax - 330, int(H * 0.40), 470, 340), focus=(0.5, 0.5))          # handbag on marble, lower left of the arch
    img = framed_photo(img, WOMAN, (ax + 120, int(H * 0.12), 290, 410), focus=(0.38, 0.5))        # portrait, upper right
else:
    # plinth + a gold sphere as the "product"
    dr = ImageDraw.Draw(img)
    px0, px1, py0 = ax - 250, ax + 250, int(H * 0.74)
    plinth = Image.new('RGBA', (W, H), (0, 0, 0, 0)); pd = ImageDraw.Draw(plinth)
    pd.rectangle((px0, py0, px1, H), fill=(232, 220, 200, 255))
    pd.rectangle((px0, py0, px1, py0 + 14), fill=(250, 244, 232, 255))
    img = Image.alpha_composite(img, plinth)
    sph = np.zeros((300, 300, 4), np.float32)
    sy, sx = np.mgrid[0:300, 0:300].astype(np.float32)
    r = np.sqrt((sx - 150) ** 2 + (sy - 150) ** 2)
    mask = (r < 140).astype(np.float32)
    light = np.clip(1 - np.sqrt((sx - 105) ** 2 + (sy - 100) ** 2) / 210, 0, 1) ** 1.3
    for c, (lo, hi) in enumerate([(120, 255), (78, 214), (24, 140)]):
        sph[..., c] = lo + (hi - lo) * light
    sph[..., 3] = mask * 255
    sphere = Image.fromarray(sph.astype(np.uint8), 'RGBA')
    shadow = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(shadow).ellipse((ax - 150, py0 - 22, ax + 150, py0 + 20), fill=(0, 0, 0, 120))
    img = Image.alpha_composite(img, shadow.filter(ImageFilter.GaussianBlur(14)))
    img.alpha_composite(sphere, (ax - 150, py0 - 290))


# bokeh lights, vignette and film grain
bk = Image.new('RGBA', (W, H), (0, 0, 0, 0)); bd = ImageDraw.Draw(bk)
for _ in range(34):
    x, y = int(rng.uniform(W * 0.35, W)), int(rng.uniform(0, H * 0.7)); rad = int(rng.uniform(10, 46))
    bd.ellipse((x - rad, y - rad, x + rad, y + rad), fill=(244, 206, 130, int(rng.uniform(14, 46))))
img = Image.alpha_composite(img, bk.filter(ImageFilter.GaussianBlur(3)))
arr = np.asarray(img.convert('RGB')).astype(np.float32)
vig = 1 - 0.55 * np.clip(np.sqrt(((xx - W / 2) / (W * 0.72)) ** 2 + ((yy - H / 2) / (H * 0.8)) ** 2) - 0.35, 0, 1)
arr *= vig[..., None]
arr += rng.normal(0, 3.2, arr.shape)
Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).save(OUT, quality=84, optimize=True, progressive=True)
print('wrote', OUT, os.path.getsize(OUT) // 1024, 'KB')
