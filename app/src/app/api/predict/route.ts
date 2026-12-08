import type { PredictionResult } from "@/types/prediction";

export async function POST(): Promise<Response> {
  const result: PredictionResult = {
    class: "pizza",
    confidence: 0.94,
    top5: [
      { class: "pizza", confidence: 0.94 },
      { class: "lasagna", confidence: 0.025 },
      { class: "focaccia", confidence: 0.015 },
      { class: "bruschetta", confidence: 0.012 },
      { class: "garlic_bread", confidence: 0.008 },
    ],
    kcalPer100g: 266,
    portionGrams: 150,
    totalKcal: 399,
  };

  return Response.json(result);
}
