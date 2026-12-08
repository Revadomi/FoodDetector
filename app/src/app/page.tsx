"use client";

import { useState, type FormEvent } from "react";
import type { PredictionResult } from "@/types/prediction";

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      setError("Choose a photo first.");
      return;
    }

    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("photo", file);
      const response = await fetch("/api/predict", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Prediction request failed.");
      }

      const prediction: PredictionResult = await response.json();
      setResult(prediction);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Something went wrong.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main>
      <h1>Food Detector</h1>
      <p>Upload a dish photo to identify it and estimate its calories.</p>
      <form onSubmit={handleSubmit}>
        <label htmlFor="photo">Dish photo</label>
        <input
          id="photo"
          type="file"
          accept="image/*"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
        <button type="submit" disabled={isLoading}>
          {isLoading ? "Analyzing..." : "Analyze photo"}
        </button>
      </form>

      {error && <p className="error" role="alert">{error}</p>}
      {result && (
        <section aria-live="polite">
          <h2>Result: {result.class}</h2>
          <p>Confidence: {(result.confidence * 100).toFixed(1)}%</p>
          <p>{result.kcalPer100g} kcal per 100 g</p>
          <p>Estimated portion: {result.portionGrams} g</p>
          <p>Estimated total: {result.totalKcal} kcal</p>
          <h3>Top predictions</h3>
          <ol>
            {result.top5.map((prediction) => (
              <li key={prediction.class}>
                {prediction.class}: {(prediction.confidence * 100).toFixed(1)}%
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}
