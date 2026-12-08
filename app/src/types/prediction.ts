export type PredictionResult = {
  class: string;
  confidence: number;
  top5: { class: string; confidence: number }[];
  kcalPer100g: number;
  portionGrams: number;
  totalKcal: number;
};
