"""Выравнивает фото в галерее дерева: наряженные стоят там же и того же размера, что голое.

Шлюз при наряжании чуть сдвигает и масштабирует дерево, и при листании фото оно дёргается. Скрипт
находит дерево на светлом фоне (всё, что заметно темнее фона), берёт рамку голого дерева <slug>-1 за
образец и переносит дерево из <slug>-2 и <slug>-3 в ту же рамку: тот же низ, та же середина, та же ширина.
По высоте не подгоняет: звезда на макушке делает наряженное дерево выше, и его бы ужало.
Пустые края заливаются цветом фона. Берёт исходники из data/gen/, пишет в img/gen/: запуск повторяемый.
Запуск из корня прототипа: python -X utf8 tools/align_gallery.py [slug ...]
"""
import pathlib
import sys

import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
GEN = ROOT / "img" / "gen"
RAW = ROOT / "data" / "gen"
SLUGS = ["nordmann", "nordmann-pot", "fraser", "blue-spruce", "russian-spruce", "pine"]
# Насколько пиксель темнее фона, чтобы считаться деревом; мягкая тень под подставкой светлее порога.
DARKER = 60


def background(image):
    """Цвет фона: медиана верхних углов, где дерева нет."""
    pixels = np.asarray(image, dtype=np.int16)
    corners = np.concatenate([pixels[:40, :40].reshape(-1, 3), pixels[:40, -40:].reshape(-1, 3)])
    return np.median(corners, axis=0)


def tree_box(image):
    pixels = np.asarray(image, dtype=np.int16)
    distance = np.abs(pixels - background(image)).sum(axis=2)
    mask = distance > DARKER
    rows = np.where(mask.any(axis=1))[0]
    cols = np.where(mask.any(axis=0))[0]
    return cols[0], rows[0], cols[-1] + 1, rows[-1] + 1


def align(slug):
    plain = Image.open(GEN / f"g-{slug}-1.webp").convert("RGB")
    left, top, right, bottom = tree_box(plain)
    target_width = right - left
    target_centre = (left + right) / 2
    for number in (2, 3):
        path = GEN / f"g-{slug}-{number}.webp"
        image = Image.open(RAW / f"g-{slug}-{number}.png").convert("RGB")
        image.thumbnail(plain.size)
        l, t, r, b = tree_box(image)
        scale = target_width / (r - l)
        resized = image.resize((round(image.width * scale), round(image.height * scale)), Image.LANCZOS)
        # Сдвиг так, чтобы низ и середина дерева встали туда же, где у голого.
        dx = round(target_centre - (l + r) / 2 * scale)
        dy = round(bottom - b * scale)
        canvas = Image.new("RGB", plain.size, tuple(int(v) for v in background(image)))
        canvas.paste(resized, (dx, dy))
        canvas.save(path, "WEBP", quality=84)
        print(f"g-{slug}-{number}: масштаб {scale:.3f}, сдвиг {dx}, {dy}")


def main():
    for slug in sys.argv[1:] or SLUGS:
        align(slug)


if __name__ == "__main__":
    main()
