"""Запускает генерацию всех картинок прототипа по четыре разом.

Уже готовые gen_image.py пропускает сам, поэтому повторный запуск доделывает только недостающее.
Запуск из корня прототипа: python -X utf8 tools/gen_all.py
"""
import pathlib
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

GEN_IMAGE = pathlib.Path(__file__).resolve().parent / "gen_image.py"

PRODUCTS = ["p-nordmann", "p-nordmann-pot", "p-fraser", "p-blue-spruce", "p-russian-spruce", "p-pine",
            "p-stand", "p-liquid", "p-bag", "p-garland", "p-wreath"]

JOBS = [
    ["logo-wide", "--size", "1536x1024", "--model", "gpt-image-2.6", "--transparent", "--width", "1200"],
    ["logo-square", "--size", "1024x1024", "--model", "gpt-image-2.6", "--transparent", "--width", "1024"],
    ["mark", "--size", "1024x1024", "--width", "512"],
    ["hero-tree", "--size", "1024x1536", "--model", "gpt-image-2.6", "--transparent", "--width", "1536"],
    ["hero-wall", "--size", "1536x1024", "--model", "gpt-image-2.6-flare-4k", "--width", "2560"],
    ["snow4k", "--size", "3840x2160", "--model", "gpt-image-2.6-flare-4k", "--width", "3840"],
    ["santa-peek", "--size", "1536x1024", "--model", "gpt-image-2.6", "--transparent", "--width", "800"],
    ["snow-cap", "--size", "1536x1024", "--model", "gpt-image-2.6", "--transparent", "--width", "1536"],
    ["garland", "--size", "1536x1024", "--model", "gpt-image-2.6", "--transparent", "--width", "1536"],
    ["deco-tree", "--size", "1024x1024", "--model", "gpt-image-2.6", "--transparent", "--width", "600"],
    ["mood-delivery", "--size", "1536x1024", "--width", "1600"],
    ["mood-install", "--size", "1536x1024", "--width", "1600"],
    ["mood-gift", "--size", "1536x1024", "--width", "1600"],
] + [[name, "--size", "1024x1536", "--width", "1024"] for name in PRODUCTS]


def run(job):
    result = subprocess.run([sys.executable, "-X", "utf8", str(GEN_IMAGE), *job], capture_output=True, text=True,
                            encoding="utf-8")
    tail = (result.stdout + result.stderr).strip().splitlines()
    return f"{job[0]}: {tail[-1] if tail else 'без вывода'}"


def main():
    with ThreadPoolExecutor(max_workers=4) as pool:
        for line in pool.map(run, JOBS):
            print(line, flush=True)


if __name__ == "__main__":
    main()
