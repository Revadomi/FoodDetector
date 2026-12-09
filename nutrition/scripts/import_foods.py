"""Імпорт усіх перевірених класів з USDA у таблицю foods (Supabase). Повторюваний: upsert по class_name.

Справжній імпорт бере з data/class_map.csv лише рядки з fdc_id і verified=yes.
--dry-run показує всі рядки з fdc_id (також ще не verified), щоб їх можна було переглянути.
Порції беруться з data/portions.csv.

Запуск (з папки nutrition/):
    python scripts/import_foods.py --dry-run      # нічого не пише в базу, лише показує таблицю і створює data/foods_export.csv
    python scripts/import_foods.py                # справжній імпорт (потрібні SUPABASE_URL і SUPABASE_SERVICE_ROLE_KEY у .env)
"""
import argparse
import csv
import os
import sys
import time
from pathlib import Path

import requests
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")

FDC_FOOD_URL = "https://api.nal.usda.gov/fdc/v1/food/{fdc_id}"
MAP_PATH = ROOT / "data" / "class_map.csv"
PORTIONS_PATH = ROOT / "data" / "portions.csv"
EXPORT_PATH = ROOT / "data" / "foods_export.csv"
NUTRIENTS = {"kcal_per_100g": "208", "protein_g": "203", "fat_g": "204", "carbs_g": "205"}
KCAL_MIN, KCAL_MAX = 20, 900  # правдоподібний діапазон ккал/100 г
ATTEMPTS = 3


def fetch_food(fdc_id: str, api_key: str) -> dict:
    error = ""
    for attempt in range(1, ATTEMPTS + 1):
        try:
            r = requests.get(FDC_FOOD_URL.format(fdc_id=fdc_id), params={"api_key": api_key}, timeout=30)
        except requests.RequestException as exc:
            error = f"мережева помилка: {type(exc).__name__}"
        else:
            if r.ok:
                return r.json()
            error = f"HTTP {r.status_code}: {r.text.strip().replace(api_key, '***')[:200]}"
        if attempt < ATTEMPTS:
            time.sleep(2 * attempt)
    raise RuntimeError(f"fdcId {fdc_id}: {error}")


def nutrient_value(food: dict, number: str) -> float:
    for item in food.get("foodNutrients", []):
        nut = item.get("nutrient") or {}
        if str(nut.get("number", item.get("nutrientNumber"))) == number:
            value = item.get("amount", item.get("value"))
            if value is not None:
                return float(value)
    raise ValueError(f"у записі USDA немає нутрієнта №{number}")


def load_portions() -> dict[str, tuple[float, float, float]]:
    with open(PORTIONS_PATH, newline="", encoding="utf-8") as f:
        result = {}
        for r in csv.DictReader(f):
            s, m, l = (float(r[k]) for k in ("portion_small_g", "portion_medium_g", "portion_large_g"))
            if not 0 < s < m < l:
                sys.exit(f"portions.csv: для {r['class_name']} має бути 0 < мала < середня < велика")
            result[r["class_name"]] = (s, m, l)
        return result


def main() -> None:
    parser = argparse.ArgumentParser(description="Імпорт перевірених класів USDA у Supabase.")
    parser.add_argument("--dry-run", action="store_true", help="не писати в Supabase")
    args = parser.parse_args()

    api_key = os.getenv("FDC_API_KEY", "").strip()
    if not api_key:
        sys.exit("Немає FDC_API_KEY у nutrition/.env")

    with open(MAP_PATH, newline="", encoding="utf-8") as f:
        mapping = list(csv.DictReader(f))
    portions = load_portions()

    rows, export, problems, skipped = [], [], [], []
    for m in mapping:
        cls = m["class_name"]
        verified = m["verified"].strip().lower() == "yes"
        if not m["fdc_id"].strip() or (not verified and not args.dry_run):
            skipped.append(cls)
            continue
        if cls not in portions:
            problems.append(f"{cls}: немає порцій у portions.csv")
            continue
        try:
            food = fetch_food(m["fdc_id"].strip(), api_key)
            values = {col: nutrient_value(food, num) for col, num in NUTRIENTS.items()}
        except (RuntimeError, ValueError) as exc:
            problems.append(f"{cls}: {exc}")
            continue
        kcal = values["kcal_per_100g"]
        flag = "" if KCAL_MIN <= kcal <= KCAL_MAX else "  <-- ПІДОЗРІЛО, перевірте"
        if not verified:
            flag += "  [ще не verified]"
        small, medium, large = portions[cls]
        rows.append({
            "class_name": cls, "display_name": m["display_name"], **values,
            "portion_small_g": small, "portion_medium_g": medium, "portion_large_g": large,
        })
        export.append({**rows[-1], "fdc_id": m["fdc_id"], "usda_description": food.get("description", "")})
        print(f"{cls:<26} {kcal:>6g} kcal  P{values['protein_g']:>5g} F{values['fat_g']:>5g} "
              f"C{values['carbs_g']:>5g}  {food.get('description', '')[:55]}{flag}")
        time.sleep(0.3)

    if export:
        with open(EXPORT_PATH, "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(export[0].keys()))
            w.writeheader()
            w.writerows(export)
        print(f"\nЗбережено {len(export)} рядків -> {EXPORT_PATH.relative_to(ROOT)}")

    if skipped:
        print(f"Пропущено (немає fdc_id або verified!=yes): {len(skipped)}: {', '.join(skipped[:10])}"
              f"{' ...' if len(skipped) > 10 else ''}")
    if problems:
        print("\nПОМИЛКИ:\n  " + "\n  ".join(problems))
        sys.exit(1)

    if args.dry_run:
        print("\n--dry-run: у Supabase нічого не записано.")
        return
    if not rows:
        sys.exit("Нічого імпортувати.")

    from supabase import create_client
    url, key = os.getenv("SUPABASE_URL", "").strip(), os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not url or not key:
        sys.exit("Заповніть SUPABASE_URL і SUPABASE_SERVICE_ROLE_KEY у nutrition/.env")
    create_client(url, key).table("foods").upsert(rows, on_conflict="class_name").execute()
    print(f"Upsert виконано: {len(rows)} класів із {len(mapping)}.")


if __name__ == "__main__":
    main()
