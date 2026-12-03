"""Встраивает пробежку Деда Мороза в первый экран главной (index.html).

В главную попадают три вещи: ссылки на css/hero-ded-b.css и js/hero-ded-b.js в <head>, спрайт куклы
img/ded-b/ded.svg (его делает tools/make_ded_b.py) и профиль гребня сугроба, снятый с img/gen/snow.webp,
по которому скрипт ведёт бег. Спрайт встроен, а не загружается: кукла готова вместе со страницей,
и страница работает, открытая с диска. Он лежит внутри первого экрана, то есть внутри <main>, поэтому
tools/build_pages.py не копирует его на остальные страницы; ссылки из <head> сборка страниц вырезает сама.

Запуск повторяемый: старый спрайт заменяется новым, ссылки не задваиваются. Запускать из корня прототипа
после правки спрайта, картинки сугроба или стилей и скрипта пробежки (тогда поднять VERSION):
python -X utf8 tools/build_ded_b.py
"""
import pathlib
import re

import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGE = ROOT / "index.html"
# Версия в ссылках на стили и скрипт пробежки: менять при каждой их правке, иначе браузер покажет старые.
VERSION = 11
CREST_POINTS = 96

HOME_CSS = '  <link rel="stylesheet" href="css/ny.css?v=14">\n'
HOME_SCRIPT = '  <script src="js/ny.js?v=14"></script>\n'
HERO_OPEN = "    <section class=\"hero\" data-hero>\n"
DED_LINKS = re.compile(r'  <(?:link rel="stylesheet" href="css|script src="js)/hero-ded-b\.(?:css|js)\?v=\d+">(?:</script>)?\n')
DED_SPRITE = re.compile(r'      <svg class="sprite"[^>]*data-ded-b-sprite.*?</svg>\n', re.S)


def replace_once(text, old, new):
    if text.count(old) != 1:
        raise SystemExit(f"в index.html ожидалось ровно одно место: {old.strip()}")
    return text.replace(old, new)


def snow_crest():
    """Гребень сугроба: в точках поперёк картинки доля её высоты, на которой начинается снег."""
    alpha = np.asarray(Image.open(ROOT / "img" / "gen" / "snow.webp").convert("RGBA"))[..., 3]
    height, width = alpha.shape
    first_snow = (alpha >= 128).argmax(axis=0)
    half = width // CREST_POINTS // 2
    centres = np.linspace(0, width - 1, CREST_POINTS).astype(int)
    return [first_snow[max(0, centre - half):centre + half + 1].mean() / height for centre in centres]


def main():
    page = PAGE.read_text(encoding="utf-8")
    sprite = (ROOT / "img" / "ded-b" / "ded.svg").read_text(encoding="utf-8")
    symbols = re.findall(r"<symbol .*?</symbol>", sprite, flags=re.S)
    if not symbols:
        raise SystemExit("в img/ded-b/ded.svg нет частей куклы: сначала tools/make_ded_b.py")

    page = DED_LINKS.sub("", page)
    page = DED_SPRITE.sub("", page)
    page = replace_once(page, HOME_CSS, f'{HOME_CSS}  <link rel="stylesheet" href="css/hero-ded-b.css?v={VERSION}">\n')
    page = replace_once(page, HOME_SCRIPT, f'{HOME_SCRIPT}  <script src="js/hero-ded-b.js?v={VERSION}"></script>\n')

    parts = "\n".join(f"        {symbol}" for symbol in symbols)
    crest = " ".join(f"{share:.3f}" for share in snow_crest())
    ded_sprite = ('      <svg class="sprite" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" data-ded-b-sprite '
                  f'data-crest="{crest}">\n{parts}\n      </svg>\n')
    page = replace_once(page, HERO_OPEN, HERO_OPEN + ded_sprite)

    PAGE.write_bytes(page.encode("utf-8"))
    print(f"index.html: пробежка встроена, частей куклы {len(symbols)}, страница {len(page.encode('utf-8')) // 1024} КБ")


if __name__ == "__main__":
    main()
