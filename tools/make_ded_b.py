"""Режет ключевую позу Деда Мороза на части куклы и собирает из них SVG-спрайт для первого экрана.

Исходник data/gen/ded-b-ref-run.png (запрос в tools/prompts/ded-b-ref-run.txt, образцом шёл логотип)
нарисован плоскими цветами, поэтому часть вырезается так: многоугольник задаёт место, список цветов задаёт,
какие точки внутри него часть забирает. Места, закрытые другими частями (плечо под рукой, ёлка за головой),
дорисовываются заливкой. Контуры строит vtracer (pip install vtracer). Ноги нарисованы здесь же: в исходнике
они слиты в одну позу и не гнутся.

Многоугольники подобраны под этот самый исходник. Новая генерация по тому же запросу даст другой рисунок,
и их придётся подбирать заново, поэтому исходник надо беречь: в git папка data/ не идёт.

Запуск из корня прототипа: python -X utf8 tools/make_ded_b.py, после него tools/build_ded_b.py.
Результат: img/ded-b/ded.svg, по одному <symbol> на часть. viewBox символа это рамка части в координатах
исходника: по ней js/hero-ded-b.js ставит часть на место.
"""
import pathlib
import re

import numpy as np
import vtracer
from PIL import Image, ImageDraw, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "gen" / "ded-b-ref-run.png"
TARGET = ROOT / "img" / "ded-b" / "ded.svg"

# Цвета исходника: по ближайшему из них точка относится к части рисунка.
SOURCE_COLOURS = {
    "red": (213, 33, 23),
    "dark-red": (184, 19, 13),
    "maroon": (122, 24, 20),
    "tongue": (195, 57, 53),
    "white": (251, 244, 234),
    "grey": (235, 226, 214),
    "skin": (252, 191, 147),
    "pink": (252, 157, 136),
    "ink": (14, 18, 3),
    "green": (23, 74, 37),
    "brown": (69, 33, 10),
    "leg": (9, 37, 18),
    "tan": (210, 122, 91),
}
NAMES = list(SOURCE_COLOURS)

# Цвета спрайта: красный как у Деда Мороза в логотипе, ёлка светлее стены первого экрана.
OUTPUT_COLOURS = {
    "red": "#c22a18",
    "dark-red": "#a32011",
    "maroon": "#6f1712",
    "tongue": "#c9463c",
    "white": "#fbf6ec",
    "grey": "#e6ddcf",
    "skin": "#f8be9f",
    "pink": "#f39c8a",
    "ink": "#16241c",
    "green": "#2f7d46",
    "brown": "#4a2a14",
}
SNOW = "#fbf6ec"
# Верхняя сторона лежащей ёлки: всё выше её оси, без ствола.
SNOW_SIDE = [(30, 10), (1005, 10), (1005, 330), (520, 262), (40, 190)]

# Рамки частей в координатах исходника: x0, y0, x1, y1.
BOXES = {
    "tree": (40, 20, 1300, 520),
    "lining": (420, 650, 670, 840),
    "coat": (410, 330, 1240, 900),
    "beard": (780, 290, 1120, 525),
    "head": (780, 45, 1120, 365),
    "pompom": (715, 160, 825, 270),
    "arm": (615, 355, 865, 640),
}

# Плечо: круг во всю толщину рукава у плеча. Он есть и на руке, и на шубе, рука вращается вокруг его центра
# (тот же сустав arm в js/hero-ded-b.js).
SHOULDER = (800, 405)
SHOULDER_RADIUS = 62
POMPOM = [(716, 165), (816, 165), (816, 268), (716, 268)]
# Слева колпак взят с запасом до помпона: иначе его край остаётся ничьим, и под качнувшимся помпоном дырка.
HAT = [(778, 205), (778, 150), (840, 100), (905, 56), (965, 50), (1035, 78), (1080, 128), (1096, 176), (1000, 216),
       (880, 216), (830, 206)]
FACE = [(838, 196), (1092, 196), (1098, 270), (1086, 345), (840, 345)]
CHEEKS = [(880, 240), (1085, 240), (1085, 300), (880, 300)]
EYES = [(925, 218), (1060, 218), (1060, 258), (925, 258)]
MOUTH = [(955, 290), (1035, 290), (1035, 345), (955, 345)]
# Низ бороды идёт по серой тени под ней: тень остаётся на шубе.
BEARD = [(817, 150), (817, 262), (786, 290), (786, 340), (852, 352), (872, 440), (900, 468), (925, 490), (952, 503),
         (982, 506), (1005, 497), (1025, 484), (1045, 472), (1070, 452), (1092, 424), (1106, 400), (1114, 330),
         (1114, 180), (1090, 120), (1000, 90), (900, 100), (830, 150)]
# Рукав взят с запасом вверх и влево (там только хвоя и пустота): узкий многоугольник оставлял кромку
# рукава в шубе, и она торчала за спиной, когда рука уходила вперёд.
SLEEVE = [(630, 335), (800, 335), (800, 470), (785, 463), (752, 469), (760, 500), (630, 500)]
CUFF = [(630, 465), (762, 465), (762, 560), (620, 560), (620, 488)]
MITTEN = [(636, 515), (760, 515), (760, 600), (745, 626), (700, 634), (660, 622), (636, 592)]
# Борода отдельной частью лежит под головой и качается сама. Голова кончается на CHIN, борода начинается
# выше, на BEARD_TOP: белое на белом, шва не видно, а при качании между ними не открывается щель.
CHIN = 350
BEARD_TOP = 300
LINING = [(425, 655), (560, 655), (560, 750), (425, 750)]
# Тени у бороды и дальняя рукавица остаются как нарисованы; в остальной шубе мягкие тени исходника
# дали бы рваную границу, поэтому она красится ровно: изнанка между оторочками тёмная, остальное красное.
SHADED = [(850, 335), (1240, 335), (1240, 520), (850, 520)]
INSIDE = [(925, 650), (905, 670), (850, 720), (790, 755), (730, 770), (670, 765), (610, 740), (560, 700), (560, 790),
          (640, 830), (760, 850), (820, 860), (900, 855), (955, 815), (945, 740)]
# Отдельные цвета для трассировки: похожие оттенки исходника vtracer иначе склеивает в одну область.
TRACE_COLOURS = [(255, 0, 0), (0, 255, 0), (0, 0, 255), (255, 255, 0), (255, 0, 255), (0, 255, 255), (128, 0, 0),
                 (0, 128, 0), (0, 0, 128), (128, 128, 0), (128, 0, 128), (0, 128, 128), (255, 128, 0)]


class Sheet:
    """Исходник, разложенный по цветам: у каждой непрозрачной точки ближайший цвет из SOURCE_COLOURS."""

    def __init__(self, path):
        image = Image.open(path).convert("RGBA")
        self.size = image.size
        pixels = np.asarray(image).astype(np.int32)
        self.rgb = pixels[..., :3]
        self.opaque = pixels[..., 3] > 128
        palette = np.array(list(SOURCE_COLOURS.values()), dtype=np.int32)
        distance = ((self.rgb[:, :, None, :] - palette[None, None, :, :]) ** 2).sum(axis=3)
        self.nearest = distance.argmin(axis=2)

    def of(self, names):
        return self.opaque & np.isin(self.nearest, [NAMES.index(name) for name in names])

    def polygon(self, points):
        canvas = Image.new("L", self.size, 0)
        ImageDraw.Draw(canvas).polygon(points, fill=255)
        return np.asarray(canvas) > 0

    def circle(self, centre, radius):
        canvas = Image.new("L", self.size, 0)
        x, y = centre
        ImageDraw.Draw(canvas).ellipse((x - radius, y - radius, x + radius, y + radius), fill=255)
        return np.asarray(canvas) > 0


class Part:
    """Слой одной части: номер цвета в каждой точке, ноль значит пусто."""

    def __init__(self, sheet):
        self.sheet = sheet
        self.labels = np.zeros(sheet.size[::-1], dtype=np.uint8)

    def fill(self, colour, mask):
        self.labels[mask] = NAMES.index(colour) + 1

    def take(self, mask, colours, paint=None):
        """Забирает точки названных цветов. С paint красит их все одним цветом (складка рукава в цвет рукава)."""
        chosen = mask & self.sheet.of(colours)
        own = self.sheet.nearest + 1
        self.labels[chosen] = NAMES.index(paint) + 1 if paint else own[chosen]

    def grow(self, mask, foreign, steps=4):
        """Сглаженные точки на стыке двух цветов получают цвет соседа: иначе между цветами остаются щели."""
        free = mask & self.sheet.opaque & ~self.sheet.of(foreign)
        for _ in range(steps):
            for shift, axis in ((1, 0), (-1, 0), (1, 1), (-1, 1)):
                neighbour = np.roll(self.labels, shift, axis=axis)
                adopt = free & (self.labels == 0) & (neighbour > 0)
                self.labels[adopt] = neighbour[adopt]


def trace(part, box):
    """Контуры части внутри рамки. Мода убирает кайму в одну-две точки на стыках цветов."""
    x0, y0, x1, y1 = box
    labels = np.asarray(Image.fromarray(part.labels[y0:y1, x0:x1]).filter(ImageFilter.ModeFilter(5)))
    flat = np.zeros((*labels.shape, 4), dtype=np.uint8)
    for index, colour in enumerate(TRACE_COLOURS):
        flat[labels == index + 1] = (*colour, 255)
    config = vtracer.Config(clustering="color-cluster", hierarchical="stacked", mode="spline", filter_speckle=8,
                            color_precision=8, layer_difference=4, path_precision=1, simplify=True)
    svg = config.convert_pixels(flat.tobytes(), labels.shape[1], labels.shape[0])
    paths = []
    for data, fill in re.findall(r'<path d="([^"]+)" fill="(#[0-9A-Fa-f]{6})"', svg):
        rgb = tuple(int(fill[offset:offset + 2], 16) for offset in (1, 3, 5))
        index = min(range(len(NAMES)), key=lambda item: sum((a - b) ** 2 for a, b in zip(TRACE_COLOURS[item], rgb)))
        paths.append((data, NAMES[index]))
    return paths


def painted(paths):
    """Контуры лежат стопкой: нижний это весь силуэт части, остальные цвета поверх него. Верхним дана обводка
    своего цвета: без неё нижний цвет просвечивает по общему краю тонкой каймой."""
    shapes = []
    for index, (data, name) in enumerate(paths):
        colour = OUTPUT_COLOURS[name]
        cover = f' stroke="{colour}" stroke-width="2"' if index else ""
        shapes.append(f'<path fill="{colour}"{cover} d="{data}"/>')
    return "".join(shapes)


def cut_tree(sheet):
    part = Part(sheet)
    # За головой, рукой и помпоном ёлка продолжается: когда они сдвигаются, там не должно быть дыр.
    # Заливка заходит на видимую хвою с запасом, под рукой кончается ещё одной лапой.
    part.fill("green", sheet.polygon([(806, 172), (830, 140), (900, 150), (990, 240), (1005, 350), (960, 400),
                                      (860, 440), (826, 452), (800, 452), (770, 454), (740, 461), (700, 466),
                                      (665, 462), (640, 450), (625, 440), (625, 380), (700, 355), (788, 345),
                                      (778, 290), (815, 262), (818, 205)]))
    part.fill("green", sheet.circle((768, 216), 47))
    # Тени в глубине веток по цвету ближе к валенкам, чем к хвое: в рамке ёлки это тоже хвоя.
    part.take(sheet.polygon([(40, 20), (900, 20), (900, 530), (40, 530)]), ["green", "leg"], paint="green")
    # Ствол проходит под рукавицей и уходит за бороду.
    part.fill("brown", sheet.polygon([(960, 302), (1100, 345), (1275, 399), (1283, 425), (1270, 452), (1100, 399),
                                      (960, 356)]))
    part.take(sheet.polygon([(1085, 330), (1300, 330), (1300, 470), (1085, 470)]), ["brown"])
    return part


def cut_lining(sheet):
    part = Part(sheet)
    # Изнанка полы шубы под ногой и под белой оторочкой: видна, когда нога уходит вперёд.
    # Правый конец уходит под шубу, нижний край сходится с её краем: без этого на стыке оставался просвет.
    part.fill("grey", sheet.polygon([(445, 662), (480, 655), (545, 700), (610, 765), (680, 790), (680, 815),
                                     (645, 812), (590, 797), (540, 772), (475, 724), (470, 700)]))
    part.take(sheet.polygon(LINING), ["grey"])
    return part


def below(sheet, y):
    rows = np.arange(sheet.size[1])[:, None] >= y
    return np.broadcast_to(rows, sheet.size[::-1])


def cut_beard(sheet):
    part = Part(sheet)
    beard = sheet.polygon(BEARD) & below(sheet, BEARD_TOP)
    part.take(beard, ["white", "grey", "skin", "pink", "maroon", "tongue", "tan"], paint="white")
    part.grow(beard, ["green", "brown", "red", "dark-red"])
    return part


def cut_head(sheet):
    part = Part(sheet)
    hat, face = sheet.polygon(HAT), sheet.polygon(FACE)
    beard = sheet.polygon(BEARD) & ~below(sheet, CHIN)
    # Кончик колпака продолжается под помпон.
    part.fill("red", sheet.circle((800, 190), 20))
    part.take(hat, ["red", "dark-red"])
    part.take(beard, ["white", "grey"], paint="white")
    part.take(face, ["skin", "white", "grey"])
    part.take(sheet.polygon(CHEEKS), ["pink"])
    part.take(sheet.polygon(EYES), ["ink", "leg"], paint="ink")
    part.take(sheet.polygon(MOUTH), ["maroon", "tongue"])
    part.grow(hat | beard | face, ["green", "brown", "red", "dark-red"])
    return part


def cut_pompom(sheet):
    part = Part(sheet)
    part.take(sheet.polygon(POMPOM), ["white", "grey"], paint="white")
    return part


def cut_arm(sheet):
    part = Part(sheet)
    sleeve, cuff, mitten = sheet.polygon(SLEEVE), sheet.polygon(CUFF), sheet.polygon(MITTEN)
    # Плечо круглое: при вращении руки срез рукава не выглядывает.
    part.fill("red", sheet.circle(SHOULDER, SHOULDER_RADIUS))
    # Под краями манжеты рукав и рукавица заходят друг на друга: на стыке цветов не остаётся волосяной щели.
    part.fill("red", sheet.polygon([(655, 468), (748, 468), (748, 500), (655, 500)]))
    part.fill("dark-red", sheet.polygon([(660, 518), (748, 518), (748, 550), (660, 550)]))
    part.take(sleeve, ["red", "dark-red"], paint="red")
    part.take(cuff, ["white", "grey"], paint="white")
    part.take(mitten, ["dark-red"])
    part.grow(sleeve | cuff, ["green", "brown", "leg"])
    part.grow(mitten, ["green", "brown", "leg", "red"])
    return part


def cut_coat(sheet, head, arm):
    """head и arm здесь маски точек, которые уже забрали голова с бородой и рука."""
    part = Part(sheet)
    # Шуба под бородой, головой и рукой: спина идёт от шеи к подмышке и дальше к поле.
    part.fill("red", sheet.polygon([(835, 362), (1000, 372), (1092, 420), (1100, 440), (1030, 490), (1000, 505),
                                    (930, 500), (900, 470), (880, 440), (870, 400), (860, 350)]))
    part.fill("red", sheet.polygon([(860, 372), (835, 362), (800, 420), (785, 462), (748, 520), (715, 565),
                                    (690, 585), (655, 592), (640, 598), (600, 608), (570, 616), (570, 640),
                                    (900, 640), (900, 372)]))
    # Плечо остаётся на шубе, когда рука уходит вперёд: тот же круг, что на руке.
    part.fill("red", sheet.circle(SHOULDER, SHOULDER_RADIUS))
    # Линия плеча от круга до шеи и просвет под мышкой: без руки они читались как зубец и дырка в шубе.
    part.fill("red", sheet.polygon([(790, 343), (850, 343), (870, 348), (870, 380), (790, 380)]))
    part.fill("red", sheet.polygon([(748, 522), (750, 462), (792, 456), (792, 522)]))
    # Дальний рукав доходит до ствола: в рисунке между бородой, стволом и манжетой остался клочок фона,
    # при качании бороды он мигал бы дыркой.
    part.fill("red", sheet.polygon([(1080, 392), (1112, 392), (1112, 450), (1080, 450)]))
    part.fill("white", sheet.polygon([(925, 520), (1000, 520), (1010, 440), (990, 380), (930, 380), (915, 440)]))
    taken = (head | arm | sheet.polygon(SLEEVE) | sheet.polygon(CUFF)
             | sheet.polygon(MITTEN) | (sheet.polygon(LINING) & sheet.of(["grey"])))
    own = sheet.polygon([(400, 330), (1320, 330), (1320, 900), (400, 900)]) & ~taken
    shaded, inside = sheet.polygon(SHADED), sheet.polygon(INSIDE)
    # Серая тень есть только под бородой; серые точки у подола это кайма, они белые, как оторочка.
    part.take(own & shaded, ["white", "grey"])
    part.take(own & ~shaded, ["white", "grey"], paint="white")
    part.take(own & shaded, ["red", "dark-red"])
    part.take(own & inside, ["red", "dark-red"], paint="dark-red")
    part.take(own & ~shaded & ~inside, ["red", "dark-red"], paint="red")
    part.grow(own, ["green", "brown", "leg", "ink", "tan"])
    return part


def tree_body(paths, box):
    """Снег на ветках: под кроной лежит её же белый контур, сдвинутый вверх. Виден только над верхними ветками."""
    x0, y0 = box[:2]
    crown = "".join(f'<path d="{data}"/>' for data, name in paths if name == "green")
    upper = " ".join(f"{x - x0},{y - y0}" for x, y in SNOW_SIDE)
    return (f'<clipPath id="ded-b-tree-top"><polygon points="{upper}"/></clipPath>'
            f'<g clip-path="url(#ded-b-tree-top)"><g fill="{SNOW}" transform="translate(-5 -14)">{crown}</g></g>'
            f'{painted(paths)}')


# Ноги: бедро, голень и валенок. Начало координат кости в её верхнем суставе, кость смотрит вниз, носок вправо.
# Длины бедра и голени (расстояния между суставами) повторены в GAIT в js/hero-ded-b.js.
LEGS = {
    "thigh": ((-55, -55, 55, 245), "M-48,0a48,48 0 0 1 96,0v190a48,48 0 0 1-96,0z"),
    "shin": ((-55, -55, 55, 235), "M-48,0a48,48 0 0 1 96,0v180a48,48 0 0 1-96,0z"),
    "foot": ((-55, -55, 175, 60), "M-48,0v8c0,24 16,42 40,42h124c26,0 46-18 46-42c0-24-20-44-46-44"
                                  "c-26,0-52-4-70-12a48,48 0 0 0-94,48z"),
}
# Ноги светлые, как валенки: тёмные (как в рисунке) терялись на зелёной стене первого экрана, и шага не было
# видно. Нога одного цвета целиком: суставы перекрываются кругами, и на сгибе нет шва. Дальняя нога темнее
# ближней, чтобы они не сливались; её части в спрайте с окончанием -far.
LEG_COLOURS = {"": "#ddd5c8", "-far": "#c5bcae"}


def symbol(name, box, body):
    x0, y0, x1, y1 = box
    return f'<symbol id="ded-b-{name}" viewBox="{x0} {y0} {x1 - x0} {y1 - y0}">{body}</symbol>'


def main():
    sheet = Sheet(SOURCE)
    head = cut_head(sheet)
    arm = cut_arm(sheet)
    beard = cut_beard(sheet)
    head_and_beard = (head.labels > 0) | (beard.labels > 0)
    parts = {
        "tree": cut_tree(sheet),
        "lining": cut_lining(sheet),
        "coat": cut_coat(sheet, head_and_beard, arm.labels > 0),
        "beard": beard,
        "head": head,
        "pompom": cut_pompom(sheet),
        "arm": arm,
    }
    symbols = []
    for name, part in parts.items():
        box = BOXES[name]
        paths = trace(part, box)
        body = tree_body(paths, box) if name == "tree" else painted(paths)
        # vtracer считает координаты от угла рамки, символ живёт в координатах исходника.
        symbols.append(symbol(name, box, f'<g transform="translate({box[0]} {box[1]})">{body}</g>'))
        print(f"{name}: контуров {len(paths)}, {len(body)} байт")
    for side, colour in LEG_COLOURS.items():
        for name, (box, data) in LEGS.items():
            symbols.append(symbol(f"{name}{side}", box, f'<path fill="{colour}" d="{data}"/>'))

    TARGET.parent.mkdir(parents=True, exist_ok=True)
    temp = TARGET.with_suffix(".part")
    temp.write_text('<svg xmlns="http://www.w3.org/2000/svg">\n' + "\n".join(symbols) + "\n</svg>\n",
                    encoding="utf-8", newline="\n")
    temp.replace(TARGET)
    print(f"готово: {TARGET.relative_to(ROOT)}, {TARGET.stat().st_size} байт")


if __name__ == "__main__":
    main()
