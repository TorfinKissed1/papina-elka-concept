"""Ноги куклы Деда Мороза: красные штаны и серый валенок из голенища, стопы и носка.

В рисунке ноги слиты в одну позу и не гнутся, поэтому нарисованы здесь. Начало координат каждой кости
в её верхнем суставе, кость смотрит вниз, носок вправо. Соседние кости перекрываются кругами вокруг сустава:
на сгибе нет щели. Объём валенку дают тень, свет и ворс (короткие штрихи войлока), на носке и подошве
налип снег, на голенище вышита снежинка.

Места суставов (KNEE, ANKLE, TOE) повторены в js/hero-ded-b.js.
"""
import math
import random

# Сустав следующей кости в координатах этой: колено на бедре, лодыжка на голени, сгиб носка на стопе.
KNEE = (0, 190)
ANKLE = (0, 180)
TOE = (96, 10)

# Ближняя нога светлее, дальняя темнее: так они не сливаются. Части дальней в спрайте с окончанием -far.
PALETTES = {
    "": {"trousers": "#a32011", "felt": "#c2b9ab", "shade": "#a1988a", "light": "#d9d2c6", "nap-dark": "#8f8779",
         "nap-light": "#ece7dd", "snow": "#fbf6ec", "stitch": "#f6f1e7"},
    "-far": {"trousers": "#8a1b0e", "felt": "#a9a092", "shade": "#8b8375", "light": "#bdb5a8", "nap-dark": "#797164",
             "nap-light": "#cfc8bc", "snow": "#e7e1d5", "stitch": "#dcd5c9"},
}

# Контуры костей и рамки, в которые они вписаны: x0, y0, x1, y1.
THIGH = ((-56, -56, 56, 246), "M-50,0a50,50 0 0 1 100,0v190a50,50 0 0 1-100,0z")
SHIN = ((-62, -2, 62, 234), "M-56,14Q0,3 56,14L48,180A48,48 0 0 1-48,180Z")
FOOT = ((-60, -54, 142, 58), "M-48,0a48,48 0 1 1 96,0a48,48 0 1 1-96,0zM-54,16C-54-10-38-31 0-31L96-28"
                             "a38,38 0 0 1 0,76L-22,48C-42,48-54,36-54,16Z")
TOE_TIP = ((-44, -50, 64, 56), "M0-38H16A40,38 0 0 1 16,38H0A38,38 0 0 1 0-38Z")

# Тень, свет и снег поверх войлока. Тени и свет не заходят на круг сустава: там кости перекрываются,
# и рисунок одной кости лёг бы поперёк другой.
SHIN_SHADE = "M56,14L50.5,120Q50,130 41,130Q32,130 32.3,120L37,22Q47,17 56,14Z"
SHIN_LIGHT = "M-49,44L-44,120Q-43.5,127-39,127Q-34.5,127-35,120L-39.5,44Q-44,39-49,44Z"
SHIN_RIM = "M-56,14Q0,3 56,14L55.2,32Q0,21-55.2,32Z"
SHIN_RIM_SHADE = "M-55.2,32Q0,21 55.2,32L55,38Q0,27-55,38Z"
SNOWFLAKE = "M-2,62V106M-21,73L17,95M-21,95L17,73M-9,66L-2,72L5,66M-9,102L-2,96L5,102"
FOOT_SHADE = "M-53,22C-50,37-40,48-22,48H96V34H-18C-32,34-44,30-53,22Z"
FOOT_LIGHT = "M12-24H90Q96-20 90-16H18Q8-19 12-24Z"
FOOT_SNOW = ("M-46,42q7-7 16-1q9-8 20,0q9-7 19,0q10-8 21,0q9-7 18,0q9-7 20,0q8-6 14-2l4,6q-6,6-16,6h-104"
             "c-8,0-11-4-12-9z")
TOE_SHADE = "M-32,20Q-20,38 0,38H16Q38,38 50,22Q36,28 16,28H-8Q-22,28-32,20Z"
TOE_SNOW_CAP = ("M-11-35C-4-45 12-45 24-43C42-39 54-25 57-7C52-2 47-4 45-9C41-2 34-4 32-11C27-4 20-7 18-14"
                "C11-9 4-13 4-20C-3-16-9-24-11-35Z")
TOE_SNOW_SOLE = "M-8,35q8-6 16,0q8-6 16-1q5-3 9-6c-2,8-9,13-17,13h-24z"


def nap(box, count, seed):
    """Ворс войлока: короткие штрихи вразнобой. Возвращает один путь на тёмные и один на светлые штрихи."""
    spots = random.Random(seed)
    x0, y0, x1, y1 = box
    strokes = {"nap-dark": [], "nap-light": []}
    for index in range(count):
        x, y = spots.uniform(x0, x1), spots.uniform(y0, y1)
        angle = spots.uniform(0, math.pi)
        length = spots.uniform(6, 11)
        tone = "nap-dark" if index % 2 else "nap-light"
        strokes[tone].append(f"M{x:.0f},{y:.0f}l{length * math.cos(angle):.0f},{length * math.sin(angle):.0f}")
    return {tone: "".join(lines) for tone, lines in strokes.items()}


def felt(name, outline, box, colours, layers, flecks, seed):
    """Войлочная кость: заливка, поверх неё в пределах контура тени, свет и ворс."""
    fibres = nap(box, flecks, seed)
    inside = "".join(f'<path fill="{colours[tone]}" d="{data}"/>' for tone, data in layers)
    inside += "".join(f'<path fill="none" stroke="{colours[tone]}" stroke-width="3" stroke-linecap="round" '
                      f'd="{data}"/>' for tone, data in fibres.items())
    return (f'<clipPath id="ded-b-clip-{name}"><path d="{outline}"/></clipPath>'
            f'<path fill="{colours["felt"]}" d="{outline}"/><g clip-path="url(#ded-b-clip-{name})">{inside}</g>')


def leg_symbols():
    """Части ног для спрайта: имя, рамка и содержимое символа."""
    symbols = []
    for side, colours in PALETTES.items():
        snow = colours["snow"]
        stitch = (f'<path fill="none" stroke="{colours["stitch"]}" stroke-width="5" stroke-linecap="round" '
                  f'stroke-linejoin="round" d="{SNOWFLAKE}"/>')
        symbols += [
            (f"thigh{side}", THIGH[0], f'<path fill="{colours["trousers"]}" d="{THIGH[1]}"/>'),
            (f"shin{side}", SHIN[0], felt(f"shin{side}", SHIN[1], SHIN[0], colours, [
                ("shade", SHIN_SHADE), ("light", SHIN_LIGHT), ("light", SHIN_RIM), ("shade", SHIN_RIM_SHADE),
            ], 26, 1) + stitch),
            (f"foot{side}", FOOT[0], felt(f"foot{side}", FOOT[1], FOOT[0], colours, [
                ("shade", FOOT_SHADE), ("light", FOOT_LIGHT),
            ], 22, 2) + f'<path fill="{snow}" d="{FOOT_SNOW}"/>'),
            (f"toe{side}", TOE_TIP[0], felt(f"toe{side}", TOE_TIP[1], TOE_TIP[0], colours, [
                ("shade", TOE_SHADE),
            ], 8, 3) + f'<path fill="{snow}" d="{TOE_SNOW_CAP}"/><path fill="{snow}" d="{TOE_SNOW_SOLE}"/>'),
        ]
    return symbols
