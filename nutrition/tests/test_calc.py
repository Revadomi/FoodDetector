import csv
import json
import math
from pathlib import Path

import pytest

from calc import UnknownClassError, load_kcal_table, total_kcal, total_kcal_for_class

NUTRITION = Path(__file__).resolve().parents[1]
LABELS = NUTRITION.parent / "model" / "labels.json"
EXPORT = NUTRITION / "data" / "foods_export.csv"
PORTIONS = NUTRITION / "data" / "portions.csv"

# Невелика фіксована таблиця: тести розрахунку не залежать від бази чи інтернету.
TABLE = {"pizza": 266.0, "ice_cream": 207.0, "french_fries": 312.0, "sashimi": 127.0}


@pytest.mark.parametrize(
    "cls, grams, expected",
    [("pizza", 150, 399.0), ("ice_cream", 100, 207.0), ("french_fries", 200, 624.0), ("sashimi", 50, 63.5)],
)
def test_known_classes(cls, grams, expected):
    assert total_kcal_for_class(cls, grams, TABLE) == pytest.approx(expected)


def test_zero_grams_is_zero_kcal():
    assert total_kcal(266, 0) == 0
    assert total_kcal_for_class("pizza", 0, TABLE) == 0


def test_very_large_portion():
    assert total_kcal(266, 1_000_000) == pytest.approx(2_660_000)
    assert math.isfinite(total_kcal_for_class("pizza", 10**9, TABLE))


def test_unknown_class():
    with pytest.raises(UnknownClassError):
        total_kcal_for_class("borscht", 200, TABLE)


@pytest.mark.parametrize("bad", [-1, -0.001, float("nan"), float("inf"), "100", None, True])
def test_invalid_grams(bad):
    with pytest.raises(ValueError):
        total_kcal(266, bad)


def test_invalid_kcal():
    with pytest.raises(ValueError):
        total_kcal(-5, 100)


# ---- Перевірка готових даних (критерій готовності) ----

def test_portions_cover_all_101_classes():
    labels = json.loads(LABELS.read_text(encoding="utf-8"))
    with open(PORTIONS, newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    assert [r["class_name"] for r in rows] == labels
    assert len(labels) == 101
    for r in rows:
        s, m, l = (float(r[k]) for k in ("portion_small_g", "portion_medium_g", "portion_large_g"))
        assert 0 < s < m < l, r["class_name"]


@pytest.mark.skipif(not EXPORT.exists(), reason="foods_export.csv ще не створено (запустіть import_foods.py)")
def test_foods_export_complete_and_plausible():
    labels = json.loads(LABELS.read_text(encoding="utf-8"))
    table = load_kcal_table(EXPORT)
    assert sorted(table) == sorted(labels), "у foods_export.csv мають бути всі 101 клас"
    for cls, kcal in table.items():
        assert 20 <= kcal <= 900, f"{cls}: {kcal} ккал/100 г виглядає неправдоподібно"
