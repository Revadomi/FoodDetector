"""Крок 2: показує кандидатів з USDA FoodData Central для кожного класу Food-101.

Нічого нікуди не записує в базу. Ви дивитесь результат, вибираєте найкращий fdcId
і вручну вписуєте його в data/class_map.csv (колонка fdc_id), а в verified пишете yes.

Запуск (з папки nutrition/):
    python scripts/search_candidates.py --class-name pizza
    python scripts/search_candidates.py --out data/candidates.txt     # усі 101 класи у файл
"""
import argparse
import csv
import os
import sys
import time
from pathlib import Path

import requests
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]  # папка nutrition/
load_dotenv(ROOT / ".env")

FDC_SEARCH_URL = "https://api.nal.usda.gov/fdc/v1/foods/search"
# Survey (FNDDS) і SR Legacy містять готові страви; Branded (магазинні бренди) не потрібні.
DATA_TYPES = "Survey (FNDDS),SR Legacy"
MAP_PATH = ROOT / "data" / "class_map.csv"
ATTEMPTS = 3


def kcal_of(food: dict):
    """Калорії на 100 г із відповіді пошуку (нутрієнт №208 / id 1008)."""
    for nutrient in food.get("foodNutrients", []):
        if str(nutrient.get("nutrientNumber")) == "208" or nutrient.get("nutrientId") == 1008:
            return nutrient.get("value")
    return None


def search(query: str, api_key: str, limit: int):
    """Повертає (foods, помилка). Ключ НІКОЛИ не потрапляє в текст помилки."""
    error = ""
    for attempt in range(1, ATTEMPTS + 1):
        try:
            response = requests.get(
                FDC_SEARCH_URL,
                params={
                    "api_key": api_key,
                    "query": query,
                    "dataType": DATA_TYPES,
                    "pageSize": limit,
                },
                timeout=30,
            )
        except requests.RequestException as exc:
            error = f"мережева помилка: {type(exc).__name__}"
        else:
            if response.ok:
                return response.json().get("foods", []), ""
            body = response.text.strip().replace(api_key, "***")[:300]
            error = f"HTTP {response.status_code}: {body}"
        if attempt < ATTEMPTS:
            time.sleep(2 * attempt)
    return None, error


def main() -> None:
    parser = argparse.ArgumentParser(description="Пошук кандидатів USDA для класів Food-101.")
    parser.add_argument("--class-name", help="лише один клас, напр. pizza")
    parser.add_argument("--limit", type=int, default=8, help="скільки кандидатів показувати")
    parser.add_argument("--out", help="записати результат у файл (UTF-8) замість екрана")
    args = parser.parse_args()

    api_key = os.getenv("FDC_API_KEY", "").strip()
    if not api_key:
        sys.exit("Немає FDC_API_KEY. Додайте його в nutrition/.env")

    with open(MAP_PATH, newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    if args.class_name:
        rows = [r for r in rows if r["class_name"] == args.class_name]
        if not rows:
            sys.exit(f"Класу {args.class_name!r} немає в {MAP_PATH.name}")

    lines: list[str] = []
    failed: list[str] = []
    for row in rows:
        print("Шукаю:", row["class_name"], flush=True)
        foods, error = search(row["usda_query"], api_key, args.limit)

        note = f"  [{row['notes']}]" if row["notes"] else ""
        lines.append(f"\n=== {row['class_name']}  (запит: {row['usda_query']}){note}")
        if foods is None:
            lines.append(f"  ПОМИЛКА ЗАПИТУ - {error}")
            failed.append(row["class_name"])
            continue
        if not foods:
            lines.append("  нічого не знайдено - змініть usda_query у class_map.csv")
        for food in foods:
            kcal = kcal_of(food)
            kcal_text = "?" if kcal is None else f"{kcal:g}"
            lines.append(
                f"  fdcId={food['fdcId']:<8} {food.get('dataType', '?'):<16} "
                f"{kcal_text:>6} kcal/100g  {food['description']}"
            )
        time.sleep(0.3)  # не перевищувати ліміт запитів

    text = "\n".join(lines) + "\n"
    if args.out:
        Path(args.out).write_text(text, encoding="utf-8")
        print(f"Готово: {len(rows)} класів -> {args.out}")
    else:
        print(text)
    if failed:
        print(f"УВАГА: {len(failed)} класів з помилкою: {', '.join(failed)}")


if __name__ == "__main__":
    main()