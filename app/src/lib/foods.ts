import { createSupabaseClient } from "./supabase";

export interface FoodNutrition {
  class_name: string;
  display_name: string;
  kcal_per_100g: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
}

export async function getFoodNutrition(
  className: string
): Promise<FoodNutrition> {
  const supabase = createSupabaseClient();

  const { data, error } = await supabase
    .from("foods")
    .select(
      "class_name, display_name, kcal_per_100g, protein_g, fat_g, carbs_g"
    )
    .eq("class_name", className)
    .maybeSingle();

  if (error) {
    console.error("Supabase error:", error);

    throw new Error(
      "Unable to load nutritional information. Please try again."
    );
  }

  if (!data) {
    throw new Error(
      "Nutritional information for this food was not found."
    );
  }

  const nutrition: FoodNutrition = {
    class_name: data.class_name,
    display_name: data.display_name,
    kcal_per_100g: Number(data.kcal_per_100g),
    protein_g: Number(data.protein_g),
    fat_g: Number(data.fat_g),
    carbs_g: Number(data.carbs_g),
  };

  const values = [
    nutrition.kcal_per_100g,
    nutrition.protein_g,
    nutrition.fat_g,
    nutrition.carbs_g,
  ];

  if (
    values.some(
      (value) => !Number.isFinite(value) || value < 0
    )
  ) {
    throw new Error("Invalid nutritional information.");
  }

  return nutrition;
}