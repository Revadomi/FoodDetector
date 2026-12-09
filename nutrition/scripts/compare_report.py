"""Крок 6: порівняння калорій зовнішнього API (Passio / LogMeal) з нашими значеннями.

Вхід:  docs/calorie_comparison.csv   (photo,class_name,api_name,api_portion_g,api_kcal)
Вихід: docs/calorie_comparison_result.csv + підсумок на екрані.
Запуск (з папки nutrition/):  python scripts/compare_report.py
"""
import csv
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from calc import load_kcal_table, total_kcal  # noqa: E402

SRC = ROOT.parent / "docs" / "calorie_comparison.csv"
DST = ROOT.parent / "docs" / "calorie_comparison_result.csv"


def main() -> None:
    table = load_kcal_table(ROOT / "data" / "foods_export.csv")
    out = []
    with open(SRC, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if not r["photo"].strip() or r["photo"].startswith("EXAMPLE"):
                continue
            ours100 = table[r["class_name"]]
            grams, api_kcal = float(r["api_portion_g"]), float(r["api_kcal"])
            api100 = api_kcal / grams * 100
            ours = total_kcal(ours100, grams)
            out.append({
                **r,
                "api_kcal_per_100g": round(api100, 1),
                "our_kcal_per_100g": round(ours100, 1),
                "error_per_100g_pct": round((ours100 - api100) / api100 * 100, 1),
                "our_kcal_for_api_portion": round(ours, 1),
                "abs_error_kcal": round(abs(ours - api_kcal), 1),
                "error_pct": round((ours - api_kcal) / api_kcal * 100, 1),
            })
    if not out:
        sys.exit("У calorie_comparison.csv немає реальних рядків (рядки EXAMPLE пропускаються).")
    with open(DST, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0].keys()))
        w.writeheader()
        w.writerows(out)
    mape = sum(abs(r["error_pct"]) for r in out) / len(out)
    mape100 = sum(abs(r["error_per_100g_pct"]) for r in out) / len(out)
    print(f"Фото: {len(out)}. Середня абсолютна похибка: {mape:.1f}% (на порцію), {mape100:.1f}% (на 100 г)")
    print(f"Записано -> {DST}")


if __name__ == "__main__":
    main()
