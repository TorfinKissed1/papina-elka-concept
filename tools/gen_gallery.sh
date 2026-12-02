#!/usr/bin/env bash
# Генерирует галереи деревьев: сначала голое дерево по образцу из data/refs/, затем два наряда из него.
# Запуск из корня прототипа: bash tools/gen_gallery.sh nordmann fraser ...  (без аргументов все шесть)
# Готовые картинки пропускаются, поэтому прерванный запуск можно повторить.
set -u
cd "$(dirname "$0")/.."
slugs=("$@")
[ ${#slugs[@]} -eq 0 ] && slugs=(nordmann nordmann-pot fraser blue-spruce russian-spruce pine)

for slug in "${slugs[@]}"; do
  ref=$(ls data/refs/"$slug".* 2>/dev/null | head -1)
  if [ -z "$ref" ]; then echo "$slug: нет образца в data/refs/"; continue; fi
  python -X utf8 tools/gen_image.py "g-$slug-1" --size 1024x1536 --width 1024 --ref "$ref" || { echo "$slug-1: сбой"; continue; }
  for n in 2 3; do
    python -X utf8 tools/gen_image.py "g-$slug-$n" --size 1024x1536 --width 1024 --ref "data/gen/g-$slug-1.png" || echo "$slug-$n: сбой"
  done
done
