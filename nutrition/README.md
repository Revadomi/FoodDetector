# Nutrition

Owned by ML Engineer B. This folder contains USDA FoodData Central importers, nutrition data mapping, and calorie/portion logic.

## Import a food

Set `FDC_API_KEY`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` in the environment. From this folder, install dependencies and run:

```sh
pip install -r requirements.txt
python scripts/import_food.py --class-name pizza --query "pizza, cheese"
```

The script imports the top USDA FoodData Central search match and upserts it using the Food-101 class name. Review the match and nutrient values before importing production data.
