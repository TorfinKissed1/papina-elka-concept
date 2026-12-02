"""Пишет запросы для галерей деревьев: у каждого три фото в одном каталожном стиле.

<slug>-1: голое дерево в подставке; образец формы кроны это снимок заказчицы (или прежняя картинка).
<slug>-2 и <slug>-3: то же дерево с этой же картинки, наряженное двумя разными способами.
Запуск из корня прототипа: python -X utf8 tools/make_gallery_prompts.py, генерация: tools/gen_gallery.sh
"""
import pathlib

PROMPTS = pathlib.Path(__file__).resolve().parent / "prompts"

STUDIO = (
    "Studio product photograph, portrait frame 2:3. The subject stands centered, fully visible with a margin above "
    "and below, on a seamless matte background of warm snow-white paper (#ebe7dd) that fills the whole frame, floor "
    "and wall without a visible horizon. Soft daylight from the upper left, a soft natural contact shadow under the "
    "base. Shot straight on at mid height, same distance for every product. Realistic, natural colours, fine film "
    "grain, matte. No text, no logo, no brand names, no watermark, no people, no snow, no gifts, no furniture."
)

TREES = {
    "nordmann": "a freshly cut Nordmann fir about 1.8 m tall, dense symmetrical conical crown, soft glossy dark-green "
                "needles with silvery undersides, mounted in a simple dark green metal tree stand",
    "nordmann-pot": "a live Nordmann fir about 1.3 m tall growing in a plain black plastic nursery pot, dense compact "
                    "crown, glossy dark-green needles",
    "fraser": "a freshly cut Fraser fir about 1.8 m tall, narrower slim cone with compact upturned branches, dark "
              "blue-green needles with silvery undersides, mounted in a simple dark green metal tree stand",
    "blue-spruce": "a live blue spruce about 1.2 m tall growing in a plain black plastic nursery pot, silvery "
                   "blue-grey stiff needles, regular tiers",
    "russian-spruce": "a freshly cut Russian Norway spruce about 1.8 m tall, natural slightly uneven crown with open "
                      "tiers and gaps, short mid-green needles, mounted in a simple dark green metal tree stand",
    "pine": "a freshly cut young Scots pine about 1.6 m tall, airy irregular crown, long soft yellow-green needles in "
            "tufts at branch ends, mounted in a simple dark green metal tree stand",
}

DECOR = {
    2: "decorated in a classic warm style: red and gold glass baubles of two sizes, a few small wooden toys, warm "
       "white fairy lights glowing softly between the branches, a small gold star on top",
    3: "decorated in a calm Scandinavian style: white, silver and natural wood ornaments, straw stars, small pine "
       "cones, thin warm white fairy lights, no star on top",
}


def main():
    for slug, tree in TREES.items():
        plain = (f"Use the reference photo only for the shape, density and character of the tree crown; recreate it "
                 f"as a clean catalogue shot. {STUDIO}\n\nThe subject: {tree}. No ornaments, no lights.")
        (PROMPTS / f"g-{slug}-1.txt").write_text(plain + "\n", encoding="utf-8", newline="\n")
        for number, decor in DECOR.items():
            text = (f"Keep this exact tree from the reference image: the same crown shape, branches, stand or pot, "
                    f"framing, background and light. Only add Christmas decorations: the tree is {decor}. "
                    f"Decorations sit naturally on the branches, realistic scale, not overloaded, the tree stays "
                    f"clearly visible. {STUDIO}")
            (PROMPTS / f"g-{slug}-{number}.txt").write_text(text + "\n", encoding="utf-8", newline="\n")
    print(f"запросы для {len(TREES)} деревьев готовы")


if __name__ == "__main__":
    main()
