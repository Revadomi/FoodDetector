# Food Detector

A university team project that recognizes a dish from a photo and estimates its calories. The browser runs the exported Food-101 model with ONNX Runtime Web; the app uses Supabase for authentication, data, and photo storage.

## Architecture

```mermaid
flowchart LR
  User --> App["Next.js (browser + API)"]
  App --> Model["Food-101 ONNX model"]
  App --> Supabase["Supabase Auth / Postgres / Storage"]
  App --> Nutrition["Nutrition lookup and portion logic"]
  USDA["USDA FoodData Central"] --> Importer["Nutrition importer"]
  Importer --> Supabase
  Vercel["Vercel hosting"] --> App
```

## Run locally

1. Create a Supabase project and configure the variables in `.env.example`.
2. Apply the SQL migration in `supabase/migrations` to your Supabase project.
3. From `app/`, install dependencies and start Next.js:

   ```sh
   npm install
   cp ../.env.example .env.local
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000). The prediction endpoint currently returns a fixed example response.

The nutrition importer requires a USDA FoodData Central API key and a Supabase service-role key. Run it from `nutrition/` after configuring its environment variables; never expose the service-role key to the browser.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for team workflow.
