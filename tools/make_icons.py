"""Генерация иконок приложения «Учёт» (Pillow + numpy).

Запуск:  python tools/make_icons.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "icons"
OUT.mkdir(exist_ok=True)

N = 1024
C1 = np.array([91, 91, 214], dtype=np.float64)    # #5b5bd6
C2 = np.array([124, 92, 255], dtype=np.float64)   # #7c5cff
C3 = np.array([168, 85, 247], dtype=np.float64)   # #a855f7


def gradient_base() -> Image.Image:
    """Диагональный градиент с мягкими бликами."""
    ys, xs = np.mgrid[0:N, 0:N].astype(np.float64)
    t = (xs + ys) / (2 * (N - 1))
    out = np.zeros((N, N, 3), dtype=np.float64)
    m1 = t < 0.5
    a = np.clip(t / 0.5, 0, 1)[..., None]
    b = np.clip((t - 0.5) / 0.5, 0, 1)[..., None]
    out = np.where(m1[..., None], C1 * (1 - a) + C2 * a, C2 * (1 - b) + C3 * b)
    bg = Image.fromarray(out.astype(np.uint8), "RGB").convert("RGBA")

    # мягкие декоративные круги
    deco = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(deco)
    d.ellipse((640, -260, 1320, 420), fill=(255, 255, 255, 26))
    d.ellipse((-300, 640, 300, 1240), fill=(255, 255, 255, 20))
    d.ellipse((720, 760, 1080, 1120), fill=(255, 255, 255, 14))
    deco = deco.filter(ImageFilter.GaussianBlur(2))
    return Image.alpha_composite(bg, deco)


def bars_layer(scale: float = 1.0) -> Image.Image:
    """Три растущих столбика (белые с лёгким оттенком)."""
    layer = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    bars = [
        (205, 540, 130, 240, (199, 210, 254, 255)),   # #c7d2fe
        (410, 410, 130, 370, (224, 231, 255, 255)),   # #e0e7ff
        (615, 280, 130, 500, (255, 255, 255, 255)),   # white
    ]
    if scale != 1.0:
        # масштабируем слой вокруг центра
        tmp = Image.new("RGBA", (N, N), (0, 0, 0, 0))
        tmp.paste(layer, (0, 0))

    for x, y, w, h, color in bars:
        base_y = 780
        bar = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        bd = ImageDraw.Draw(bar)
        bd.rounded_rectangle((0, 0, w - 1, h - 1), radius=62, fill=color)
        # лёгкая тень под столбиком
        shadow = Image.new("RGBA", (N, N), (0, 0, 0, 0))
        sd = ImageDraw.Draw(shadow)
        sd.rounded_rectangle((x + 6, y + 14, x + w + 6, base_y + 14), radius=62, fill=(30, 20, 90, 60))
        layer = Image.alpha_composite(layer, shadow.filter(ImageFilter.GaussianBlur(14)))
        layer.alpha_composite(bar, (x, y))
    if scale != 1.0:
        content = layer
        nw = int(N * scale)
        resized = content.resize((nw, nw), Image.LANCZOS)
        layer = Image.new("RGBA", (N, N), (0, 0, 0, 0))
        layer.alpha_composite(resized, ((N - nw) // 2, (N - nw) // 2))
    return layer


def rounded_mask(radius: int) -> Image.Image:
    mask = Image.new("L", (N, N), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, N - 1, N - 1), radius=radius, fill=255)
    return mask


def compose(rounded: bool, content_scale: float) -> Image.Image:
    bg = gradient_base()
    img = Image.alpha_composite(bg, bars_layer(content_scale))
    if rounded:
        alpha = rounded_mask(232)
        # применяем маску к альфа-каналу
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
