"""Розрахунок калорій порції: totalKcal = kcalPer100g * portionGrams / 100."""
import csv
import math
from pathlib import Path
from typing import Mapping


class UnknownClassError(KeyError):
    """Клас страви відсутній у таблиці калорій."""


def total_kcal(kcal_per_100g: float, portion_grams: float) -> float:
    """Калорії порції. 0 г -> 0 ккал. Від'ємні/нечислові значення -> ValueError."""
    for name, value in (("kcal_per_100g", kcal_per_100g), ("portion_grams", portion_grams)):
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            raise ValueError(f"{name} має бути числом, отримано {value!r}")
        if not math.isfinite(value) or value < 0:
            raise ValueError(f"{name} має бути скінченним і >= 0, отримано {value!r}")
    return kcal_per_100g * portion_grams / 100


def total_kcal_for_class(class_name: str, portion_grams: float, kcal_table: Mapping[str, float]) -> float:
    """Те саме, але за назвою класу Food-101. Невідомий клас -> UnknownClassError."""
    if class_name not in kcal_table:
        raise UnknownClassError(class_name)
    return total_kcal(kcal_table[class_name], portion_grams)


def load_kcal_table(path: Path) -> dict[str, float]:
    """Читає data/foods_export.csv (його створює import_foods.py)."""
    with open(path, newline="", encoding="utf-8") as f:
        return {r["class_name"]: float(r["kcal_per_100g"]) for r in csv.DictReader(f)}
