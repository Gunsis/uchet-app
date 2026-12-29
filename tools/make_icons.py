"""Генерация иконок приложения «Учёт» (Pillow).

Спокойная плоская иконка в духе iOS: синий фон, белые столбики, без градиентов.
Запуск:  python tools/make_icons.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "icons"
OUT.mkdir(exist_ok=True)

N = 1024
IOS_BLUE = (0, 122, 255, 255)


def bars_layer(scale: float = 1.0) -> Image.Image:
    """Три белых скруглённых столбика."""
    layer = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    bars = [
        (205, 540, 130, 240),
        (410, 410, 130, 370),
        (615, 280, 130, 500),
    ]
    for x, y, w, h in bars:
        d.rounded_rectangle((x, y, x + w - 1, y + h - 1), radius=62, fill=(255, 255, 255, 255))
    if scale != 1.0:
        nw = int(N * scale)
        resized = layer.resize((nw, nw), Image.LANCZOS)
        layer = Image.new("RGBA", (N, N), (0, 0, 0, 0))
        layer.alpha_composite(resized, ((N - nw) // 2, (N - nw) // 2))
    return layer


def rounded_mask(radius: int) -> Image.Image:
    mask = Image.new("L", (N, N), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, N - 1, N - 1), radius=radius, fill=255)
    return mask


def compose(rounded: bool, content_scale: float) -> Image.Image:
    img = Image.new("RGBA", (N, N), IOS_BLUE)
    img = Image.alpha_composite(img, bars_layer(content_scale))
    if rounded:
        alpha = rounded_mask(232)
        r, g, b, a = img.split()
        a = Image.composite(a, Image.new("L", (N, N), 0), alpha)
        img = Image.merge("RGBA", (r, g, b, a))
    return img


def save(img: Image.Image, name: str, size: int) -> None:
    img.resize((size, size), Image.LANCZOS).save(OUT / name, "PNG", optimize=True)


def main() -> None:
    rounded = compose(rounded=True, content_scale=1.0)
    maskable = compose(rounded=False, content_scale=0.76)
    apple = compose(rounded=False, content_scale=1.0)

    save(rounded, "icon-192.png", 192)
    save(rounded, "icon-512.png", 512)
    save(maskable, "maskable-512.png", 512)
    save(maskable, "maskable-192.png", 192)
    save(apple, "apple-touch-icon.png", 180)
    print("icons written to", OUT)


if __name__ == "__main__":
    main()
