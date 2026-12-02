"""Вырезает облака, снятые на чёрном фоне: чёрное становится прозрачным, края остаются мягкими.

Шлюз отдаёт картинки 4k только без прозрачности, поэтому прозрачность считается по яркости:
чем темнее точка, тем она прозрачнее. Внутри облаков теней темнее порога нет.

Запуск из корня проекта: python -X utf8 tools/matte_clouds.py
"""
import pathlib

from PIL import Image, ImageChops, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "gen" / "snow4k.png"
TARGET = ROOT / "img" / "gen" / "snow.webp"

DARK = 28      # яркость, ниже которой точка считается фоном
SOLID = 150    # яркость, выше которой точка считается плотным облаком
CLEAN = 215    # яркость, выше которой цвет точки не тронут чёрным фоном
WIDTH = 2880
PAPER = (244, 241, 234)


def main():
    image = Image.open(SOURCE).convert("RGB")
    red, green, blue = image.split()
    brightest = ImageChops.lighter(ImageChops.lighter(red, green), blue)
    alpha = brightest.point(lambda value: max(0, min(255, round((value - DARK) * 255 / (SOLID - DARK)))))

    # Край сужается на пару точек и размывается: без этого вокруг облаков остаётся жёсткий контур вырезки.
    alpha = alpha.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(2))

    # У края облако смешано с чёрным фоном и потому темнее. Такие точки подтягиваются к цвету бумаги,
    # иначе по контуру идёт грязная кайма.
    paper = Image.new("RGB", image.size, PAPER)
    toward_paper = brightest.point(lambda value: max(0, min(255, round((CLEAN - value) * 255 / (CLEAN - SOLID)))))
    colour = Image.composite(paper, image, toward_paper)

    result = Image.merge("RGBA", (*colour.split(), alpha))
    top = alpha.point(lambda value: 255 if value > 60 else 0).getbbox()[1]
    result = result.crop((0, top, result.width, result.height))
    result.thumbnail((WIDTH, WIDTH))
    temp = TARGET.with_suffix(".part")
    result.save(temp, "WEBP", quality=88)
    temp.replace(TARGET)
    print(f"исходник {image.size}, итог {result.size}, {TARGET.stat().st_size // 1024} КБ")


if __name__ == "__main__":
    main()
