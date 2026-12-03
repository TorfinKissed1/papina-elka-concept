"""Собирает страницы концепта: шапка и подвал берутся из index.html, середина из tools/pages/.

index.html это образец: всё до <main> и после </main> переносится в остальные страницы.
Запуск из корня проекта: python -X utf8 tools/build_pages.py
"""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
PARTS = ROOT / "tools" / "pages"
HERO_RUN_LINKS = re.compile(r'  <(?:link rel="stylesheet" href="css|script src="js)/hero-ded-b\.(?:css|js)\?v=\d+">(?:</script>)?\n')

# имя страницы: (заголовок, свои стили и скрипт вместо home.css и home.js)
PAGES = {
    "catalog": ("Каталог ёлок, пихт и сосен: Папина ёлка", "catalog"),
    "favorites": ("Избранное: Папина ёлка", "favorites"),
    "product": ("Ёлка с доставкой: Папина ёлка", "product"),
    "checkout": ("Оформление заказа: Папина ёлка", "checkout"),
    "delivery": ("Доставка и оплата: Папина ёлка", "info"),
    "contacts": ("О нас и контакты: Папина ёлка", "info"),
    "offer": ("Публичная оферта: Папина ёлка", "info"),
    "privacy": ("Политика конфиденциальности: Папина ёлка", "info"),
}


def main():
    source = (ROOT / "index.html").read_text(encoding="utf-8")
    head, rest = source.split("<main>", 1)
    tail = rest.split("</main>", 1)[1]
    for name, (title, assets) in PAGES.items():
        page_head = re.sub(r"<title>.*?</title>", f"<title>{title}</title>", head)
        page_head = page_head.replace("css/home.css", f"css/{assets}.css").replace("js/home.js", f"js/{assets}.js")
        if page_head == head:
            raise SystemExit("в index.html не нашлись ссылки на home.css и home.js")
        # Пробежка Деда Мороза есть только на первом экране главной: на остальных страницах её файлы не нужны.
        page_head = HERO_RUN_LINKS.sub("", page_head)
        part = PARTS / f"{name}.html"
        if not part.exists():
            print(f"{name}.html пропущена: нет tools/pages/{part.name}")
            continue
        body = part.read_text(encoding="utf-8").strip("\n")
        (ROOT / f"{name}.html").write_text(f"{page_head}<main>\n{body}\n  </main>{tail}", encoding="utf-8", newline="\n")
        print(f"{name}.html собран")


if __name__ == "__main__":
    main()
