"""Собирает index-ded-b.html: главную с пробежкой Деда Мороза на первом экране.

Страница это index.html с тремя отличиями: подключены css/hero-ded-b.css и js/hero-ded-b.js, в разметку
встроен спрайт куклы img/ded-b/ded.svg (его делает tools/make_ded_b.py), ссылки «на главную» ведут на сам
вариант. Спрайт встроен, а не загружается: кукла готова вместе со страницей, и страница работает,
открытая с диска. Вместе со спрайтом в страницу пишется профиль гребня сугроба, снятый с img/gen/snow.webp:
по нему скрипт ведёт бег.

Запуск из корня прототипа после правки index.html, спрайта или картинки сугроба:
python -X utf8 tools/build_ded_b.py
"""
import pathlib
import re

import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGE = "index-ded-b.html"
# Версия в ссылках на стили и скрипт варианта: менять при каждой их правке, иначе браузер покажет старые.
VERSION = 6
CREST_POINTS = 96

HOME_CSS = '  <link rel="stylesheet" href="css/ny.css?v=7">\n'
HOME_SCRIPT = '  <script src="js/ny.js?v=7"></script>\n'
HOME_TAB = '<a class="tabbar__item" href="index.html" data-tab="home">'
SPRITE_END = "  </svg>\n\n  <header"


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
    page = (ROOT / "index.html").read_text(encoding="utf-8")
    sprite = (ROOT / "img" / "ded-b" / "ded.svg").read_text(encoding="utf-8")
    symbols = re.findall(r"<symbol .*?</symbol>", sprite, flags=re.S)
    if not symbols:
        raise SystemExit("в img/ded-b/ded.svg нет частей куклы: сначала tools/make_ded_b.py")

    page = replace_once(page, HOME_CSS, f'{HOME_CSS}  <link rel="stylesheet" href="css/hero-ded-b.css?v={VERSION}">\n')
    page = replace_once(page, HOME_SCRIPT, f'{HOME_SCRIPT}  <script src="js/hero-ded-b.js?v={VERSION}"></script>\n')
    # Вкладка «Главная» отмечается скриптом только на index.html, здесь она отмечена сразу.
    page = replace_once(page, HOME_TAB, '<a class="tabbar__item tabbar__item--active" href="index.html" '
                                        'data-tab="home" aria-current="page">')
    page = page.replace('href="index.html', f'href="{PAGE}')

    parts = "\n".join(f"    {symbol}" for symbol in symbols)
    crest = " ".join(f"{share:.3f}" for share in snow_crest())
    ded_sprite = ('  <svg class="sprite" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" data-ded-b-sprite '
                  f'data-crest="{crest}">\n{parts}\n  </svg>\n')
    page = replace_once(page, SPRITE_END, f"  </svg>\n{ded_sprite}\n  <header")

    (ROOT / PAGE).write_text(page, encoding="utf-8", newline="\n")
    print(f"{PAGE} собран: частей куклы {len(symbols)}, {len(page.encode('utf-8')) // 1024} КБ")


if __name__ == "__main__":
    main()
