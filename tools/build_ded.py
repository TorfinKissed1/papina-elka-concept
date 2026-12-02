"""Собирает index-ded.html: главная, на первом экране которой Дед Мороз пробегает с ёлкой.

Страница повторяет index.html, добавляются только бегун в первом экране и свои стили со скриптом.
Всё остальное берётся из index.html как есть, поэтому после правок главной сборку надо запустить заново.
Запуск из корня прототипа: python -X utf8 tools/build_ded.py
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent

# Скрипт стоит в <head> без defer: он прячет содержимое первого экрана до первой отрисовки.
HEAD = """  <link rel="stylesheet" href="css/hero-ded.css?v=2">
  <script src="js/hero-ded.js?v=2"></script>
"""

# Бегун и выглядывающий после пробега Дед Мороз лежат между ёлкой и сугробом: сугроб закрывает валенки
# бегуна и прячет второго, пока тот не поднимется. Размер кадра из tools/make_ded_sprite.py.
RUNNER = """      <div class="ded-run hero__runner" aria-hidden="true" data-ded-run>
        <img class="ded-run__frames" src="img/gen/ded-run.webp" alt="" width="2808" height="494" fetchpriority="high">
      </div>
      <img class="hero__peek" src="img/gen/santa-peek.webp" alt="" width="780" height="398" data-ded-peek>
"""

# Без закрывающей кавычки: ловит и ссылки на якоря главной (index.html#height).
HOME_LINK = 'href="index.html'

# место вставки: (что вставить, перед какой строкой index.html)
INSERTS = [
    (HEAD, "</head>"),
    (RUNNER, '      <img class="hero__snow"'),
]


def main():
    page = (ROOT / "index.html").read_text(encoding="utf-8")
    for block, anchor in INSERTS:
        if page.count(anchor) != 1:
            raise SystemExit(f"в index.html строка {anchor!r} встречается {page.count(anchor)} раз, нужна ровно одна")
        page = page.replace(anchor, block + anchor)
    # Ссылки на главную (логотипы, «Главная», калькулятор) ведут на этот же вариант: иначе нажатие на логотип
    # уводит на обычную главную, где пробега нет. С других страниц прототипа они по-прежнему ведут на index.html.
    if page.count(HOME_LINK) == 0:
        raise SystemExit(f"в index.html нет ссылок {HOME_LINK!r}")
    page = page.replace(HOME_LINK, 'href="index-ded.html')
    (ROOT / "index-ded.html").write_text(page, encoding="utf-8", newline="\n")
    print("index-ded.html собран")


if __name__ == "__main__":
    main()
