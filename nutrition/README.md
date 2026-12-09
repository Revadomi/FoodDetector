# Харчові дані

Каталог містить зіставлення класів Food-101 із USDA FoodData Central, імпортери для Supabase та функції розрахунку калорій і порцій.

## Залежності

```sh
cd nutrition
python -m pip install -r requirements.txt
```

## Імпорт одного продукту

Задайте `FDC_API_KEY`, `SUPABASE_URL` і `SUPABASE_SERVICE_ROLE_KEY` у змінних середовища, потім із каталогу `nutrition/` виконайте:

```sh
python scripts/import_food.py --class-name pizza --query "pizza, cheese"
```

Скрипт бере перший результат пошуку USDA та робить upsert у `foods` за `class_name`. Він не завантажує `.env` самостійно: змінні мають бути передані процесу. Перед імпортом у робочу базу перевірте вибраний запис і значення нутрієнтів.

## Масовий імпорт

`scripts/import_foods.py` читає змінні з `nutrition/.env` або середовища процесу, бере USDA ID з `data/class_map.csv`, порції — з `data/portions.csv`, і імпортує рядки з `verified=yes`.

```sh
python scripts/import_foods.py --dry-run
python scripts/import_foods.py
```

`--dry-run` не записує в Supabase, але звертається до USDA та створює або перезаписує `data/foods_export.csv`. Звичайний запуск виконує upsert за `class_name`; для нього потрібен service-role ключ, який не можна додавати до вебзастосунку чи комітити.

## Тести

```sh
cd nutrition
pytest
```

Тести перевіряють формулу калорій, нульову й велику порцію, невідомий клас, а також наявність 101 класу та впорядкованих значень порцій.
