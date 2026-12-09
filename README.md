# FoodDetector

FoodDetector recognizes one of the 101 Food-101 dish classes from a photo and estimates calories and macronutrients for a selected portion. Recognition runs in the browser; nutrition values are read from Supabase and sourced from USDA FoodData Central.

## How it works

1. The user uploads a JPG, PNG, or WEBP photo, or captures one with the camera.
2. The app preprocesses the image and runs the ONNX model in the browser with `onnxruntime-web`.
3. The highest-scoring Food-101 class is used to look up kcal and macros in Supabase `foods`.
4. The user selects a stored small/medium/large portion or enters custom grams. Calories and macros are recalculated from the per-100-g values.

The model classifies only the 101 Food-101 categories; it does not detect unknown dishes or estimate portion weight from pixels. Nutrition and portion values are reference estimates, not a medical or measurement device.

## Architecture

- **Web app:** Next.js and TypeScript in [`app/`](./app/). Inference and image preprocessing run client-side.
- **Model:** PyTorch/timm EfficientNet-B0 exported to ONNX; labels and model assets are served from `app/public/models/`. See [`model/README.md`](./model/README.md).
- **Nutrition:** USDA FoodData Central mapping, import scripts, and calorie calculations in [`nutrition/`](./nutrition/).
- **Database:** Supabase Postgres schema and RLS policies in [`supabase/migrations/`](./supabase/migrations/).
- **Project report:** Nutrition methodology and comparison work in [`docs/`](./docs/).

## Run locally

### Web app

Use a Node.js version supported by Next.js 15. Create `app/.env.local` with only the public client settings:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

Apply the SQL migrations in `supabase/migrations/` to your Supabase project and populate its `foods` table before expecting nutrition results. Do not put a service-role key in the Next.js app environment.

```sh
cd app
npm ci
npm run dev
```

Open the local URL printed by Next.js. The app can recognize photos in the browser, but nutrition lookup requires a configured, populated Supabase project.

### Nutrition tests and import

```sh
cd nutrition
python -m pip install -r requirements.txt
pytest
```

The bulk USDA importer loads `FDC_API_KEY`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` from `nutrition/.env` (or the process environment). The single-food importer reads them from the process environment. Review class mappings and USDA results before importing production data. The bulk import script supports `--dry-run`; it does not write to Supabase, but it does create/update `nutrition/data/foods_export.csv`.

### App checks

```sh
cd app
npm run lint
npm run build
```

## Model snapshot

The current committed metrics report **84.82% test top-1 accuracy** and **96.20% top-5 accuracy**. Top-1 is below the project's 85% target. The test split is the official Food-101 test set. See [`model/metrics.json`](./model/metrics.json) and [`model/confusion_matrix.png`](./model/confusion_matrix.png) for the recorded results.

## Deployment

The repository does not record a live deployment URL. Add the verified Vercel URL here after deployment.

## Repository map

```text
app/          Next.js web app and browser ONNX assets
model/        Training, evaluation, ONNX export, labels, and metrics
nutrition/    USDA mapping/import tools, portions, and calorie tests
supabase/     Database migrations and row-level security policies
docs/         Nutrition methodology and comparison report
```
