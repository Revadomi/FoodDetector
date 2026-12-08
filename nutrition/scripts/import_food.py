import argparse
import os

import requests
from supabase import create_client

FDC_SEARCH_URL = "https://api.nal.usda.gov/fdc/v1/foods/search"
NUTRIENT_NUMBERS = {
    "kcal_per_100g": "208",
    "protein_g": "203",
    "fat_g": "204",
    "carbs_g": "205",
}


def required_env(name: str) -> str:
    value = os.getenv(name)
    if not value:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value


def nutrient_value(nutrients: list[dict], nutrient_number: str) -> float:
    for nutrient in nutrients:
        if str(nutrient.get("nutrientNumber")) == nutrient_number:
            return float(nutrient["value"])
    raise ValueError(f"USDA result is missing nutrient {nutrient_number}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Import one USDA food into Supabase.")
    parser.add_argument("--class-name", required=True, help="Food-101 class name, e.g. pizza")
    parser.add_argument("--query", required=True, help="USDA FoodData Central search query")
    args = parser.parse_args()

    response = requests.get(
        FDC_SEARCH_URL,
        params={"api_key": required_env("FDC_API_KEY"), "query": args.query, "pageSize": 1},
        timeout=30,
    )
    response.raise_for_status()
    matches = response.json().get("foods", [])
    if not matches:
        raise ValueError(f"No USDA foods found for query: {args.query}")

    food = matches[0]
    nutrients = food.get("foodNutrients", [])
    row = {
        "class_name": args.class_name,
        "display_name": food["description"],
        **{
            column: nutrient_value(nutrients, number)
            for column, number in NUTRIENT_NUMBERS.items()
        },
    }

    supabase = create_client(
        required_env("SUPABASE_URL"),
        required_env("SUPABASE_SERVICE_ROLE_KEY"),
    )
    supabase.table("foods").upsert(row, on_conflict="class_name").execute()
    print(f"Upserted {args.class_name} from USDA food {food['fdcId']}.")


if __name__ == "__main__":
    main()
