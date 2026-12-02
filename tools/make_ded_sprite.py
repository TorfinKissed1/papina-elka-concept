"""Собирает полосу кадров бегущего Деда Мороза для первого экрана index-ded.html.

На запрос tools/prompts/ded-run-sheet.txt шлюз отдаёт не лист кадров, а анимацию GIF из 6 кадров
(gen_image.py сохраняет её как data/gen/ded-run-sheet.png). Кадры кладутся в один ряд: страница листает
полосу шагами (css/hero-ded.css). Все кадры режутся по общей рамке, иначе персонаж дёргался бы.

Запуск из корня прототипа:
  python -X utf8 tools/gen_image.py ded-run-sheet --model gpt-image-2.6 --transparent --ref img/gen/santa-peek.webp
  python -X utf8 tools/make_ded_sprite.py
"""
import pathlib

from PIL import Image, ImageChops, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "gen" / "ded-run-sheet.png"
TARGET = ROOT / "img" / "gen" / "ded-run.webp"

PADDING = 4  # прозрачное поле вокруг кадра: при дробной ширине окна в него не заглядывает соседний кадр


def read_frames(path):
    with Image.open(path) as animation:
        count = getattr(animation, "n_frames", 1)
        if count < 2:
            raise SystemExit(f"{path.name}: ожидалась анимация из нескольких кадров, а пришла одна картинка")
        frames = []
        for index in range(count):
            animation.seek(index)
            frames.append(animation.convert("RGBA"))
        return frames


def soften_edge(frame):
    """У GIF точка либо видна, либо нет, край зубчатый. Край подтаивает внутрь: наружу нельзя, там нет цвета."""
    alpha = frame.getchannel("A")
    frame.putalpha(ImageChops.darker(alpha, alpha.filter(ImageFilter.GaussianBlur(0.9))))
    return frame


def main():
    frames = [soften_edge(frame) for frame in read_frames(SOURCE)]

    left, top, right, bottom = frames[0].getbbox()
    for frame in frames[1:]:
        box = frame.getbbox()
        left, top = min(left, box[0]), min(top, box[1])
        right, bottom = max(right, box[2]), max(bottom, box[3])
    width, height = right - left + 2 * PADDING, bottom - top + 2 * PADDING

    strip = Image.new("RGBA", (width * len(frames), height), (0, 0, 0, 0))
    for index, frame in enumerate(frames):
        strip.paste(frame.crop((left, top, right, bottom)), (index * width + PADDING, PADDING))

    temp = TARGET.with_suffix(".part")
    strip.save(temp, "WEBP", quality=88, method=6)
    temp.replace(TARGET)
    print(f"кадров {len(frames)}, кадр {width}x{height}, полоса {strip.width}x{strip.height}, "
          f"{TARGET.stat().st_size // 1024} КБ")


if __name__ == "__main__":
    main()
