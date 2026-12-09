"""Ставить verified=yes у class_map.csv для всіх рядків із fdc_id.
Класи, які ще треба перевірити/замінити, вкажіть у --skip.

Запуск (з папки nutrition/):
    python scripts/mark_verified.py --skip beet_salad,bibimbap
"""
import argparse
import csv
from pathlib import Path

MAP_PATH = Path(__file__).resolve().parents[1] / "data" / "class_map.csv"

parser = argparse.ArgumentParser()
parser.add_argument("--skip", default="", help="класи через кому, які НЕ позначати")
args = parser.parse_args()
skip = {s.strip() for s in args.skip.split(",") if s.strip()}

with open(MAP_PATH, newline="", encoding="utf-8") as f:
    rows = list(csv.DictReader(f))
unknown = skip - {r["class_name"] for r in rows}
if unknown:
    raise SystemExit(f"Невідомі класи в --skip: {', '.join(sorted(unknown))}")

marked = 0
for r in rows:
    if r["fdc_id"].strip() and r["class_name"] not in skip:
        r["verified"] = "yes"
        marked += 1
    elif r["class_name"] in skip:
        r["verified"] = ""
with open(MAP_PATH, "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), lineterminator="\r\n")
    w.writeheader()
    w.writerows(rows)
print(f"Позначено verified=yes: {marked}; пропущено: {len(skip)}")
