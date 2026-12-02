"""Пишет запросы к генерации для фото товаров: у всех одна сцена, меняется только предмет.

Так фото в каталоге выходят однотипными: один фон, один свет, один ракурс.
Запуск из корня прототипа: python -X utf8 tools/make_product_prompts.py
"""
import pathlib

PROMPTS = pathlib.Path(__file__).resolve().parent / "prompts"

SCENE = """Studio product photograph, portrait frame 2:3.

{subject}

The subject stands centered, fully visible with a margin above and below, on a seamless matte background of warm snow-white paper (#ebe7dd) that fills the whole frame, floor and wall without a visible horizon. Soft daylight from the upper left, a soft natural contact shadow under the base. Shot straight on at mid height, same distance for every product.

Realistic, natural colours, fine film grain, matte. No text, no logo, no brand names, no watermark, no decorations, no people, no snow."""

SUBJECTS = {
    "p-nordmann": "A freshly cut Nordmann fir Christmas tree about 1.8 m tall, dense symmetrical conical crown, soft glossy dark-green needles with silvery undersides, mounted in a simple dark green metal tree stand. No ornaments.",
    "p-nordmann-pot": "A living Nordmann fir about 1.5 m tall growing in a plain black plastic nursery pot filled with soil, dense symmetrical conical crown, soft glossy dark-green needles with silvery undersides. No ornaments.",
    "p-fraser": "A freshly cut Fraser fir Christmas tree about 1.8 m tall, a slightly narrower conical crown than a Nordmann, short dark blue-green needles with silver undersides, dense branches, mounted in a simple dark green metal tree stand. No ornaments.",
    "p-blue-spruce": "A living Colorado blue spruce about 1.5 m tall growing in a plain black plastic nursery pot filled with soil, stiff silvery-blue needles, compact conical crown. No ornaments.",
    "p-russian-spruce": "A freshly cut Russian forest spruce (Picea abies) about 1.8 m tall, natural slightly irregular wild crown, short bright green needles, airy gaps between branch tiers, mounted in a simple dark green metal tree stand. No ornaments.",
    "p-pine": "A freshly cut Scots pine Christmas tree about 1.8 m tall, long soft grey-green needles in bunches, airy rounded crown, reddish-brown bark on the trunk, mounted in a simple dark green metal tree stand. No ornaments.",
    "p-stand": "A sturdy Christmas tree stand made of dark green painted steel with a round water bowl and three screws with wooden handles, shown alone and slightly from above so the bowl is visible.",
    "p-liquid": "A plain white plastic bottle of Christmas tree care liquid, 500 ml, with a blank pale green label without any letters, standing next to a small cut fir branch.",
    "p-bag": "A large white plastic Christmas tree disposal bag, neatly folded and tied with a twine, a small cut fir branch lying next to it.",
    "p-garland": "A neat coil of a Christmas garland of small warm-white lights on a dark green wire, lights switched on as tiny warm points with no bloom and no glow, lying on the paper surface.",
    "p-wreath": "A round Christmas wreath of fresh fir branches about 40 cm, decorated with natural pine cones, dried orange slices and a few red berries, leaning upright against the background.",
}


def main():
    PROMPTS.mkdir(exist_ok=True)
    for name, subject in SUBJECTS.items():
        (PROMPTS / f"{name}.txt").write_text(SCENE.format(subject=subject), encoding="utf-8", newline="\n")
    print(f"запросов: {len(SUBJECTS)}")


if __name__ == "__main__":
    main()
