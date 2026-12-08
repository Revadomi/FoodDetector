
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
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Something went wrong."
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <>
      <header className="header">
        <div className="header-content">
          <div className="logo">
            <span className="logo-icon">✦</span>
            FoodDetector
          </div>
          <span className="header-label">Food scanner</span>
        </div>
      </header>

      <main className="container">
        <section className="hero">
          <span className="eyebrow">AI-POWERED NUTRITION</span>
          <h1>Know what&apos;s on your plate.</h1>
          <p>
            Upload a photo and discover the nutritional
            value of your meal with AI.
          </p>
        </section>

        <div className="dashboard">
          <section className="card upload-card">
            <h2>Upload your meal</h2>
            <p className="subtitle">
              Choose a photo of your meal to get started.
            </p>

            <form onSubmit={handleSubmit}>
              <label className="upload-area" htmlFor="photo">
                <span className="upload-icon">↑</span>
                <strong>
                  {file ? file.name : "Choose a food photo"}
                </strong>
                <span>Click to browse your files</span>
                <small>JPG, PNG, WEBP</small>
              </label>

              <input
                id="photo"
                className="file-input"
                type="file"
                accept="image/*"
                disabled={isLoading}
                onChange={(event) => {
                  setFile(event.target.files?.[0] ?? null);
                  setResult(null);
                  setError(null);
                }}
              />

              <button
                className="analyze-button"
                type="submit"
                disabled={isLoading || !file}
              >
                {isLoading ? "Analyzing..." : "Analyze food"}
              </button>
            </form>

            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}

            <p className="upload-hint">
              For best results, use a clear photo with
              good lighting.
            </p>
          </section>

          <section className="card results-card" aria-live="polite">
            <h2>Analysis results</h2>
            <p className="subtitle">
              Discover what&apos;s in your meal.
            </p>

            {!result ? (
              <div className="empty-state">
                <span className="empty-icon">◎</span>
                <h3>
                  {isLoading
                    ? "Analyzing your meal..."
                    : "No results yet"}
                </h3>
                <p>
                  {isLoading
                    ? "Please wait a moment."
                    : "Upload and analyze a food photo to see its nutritional information here."}
                </p>
              </div>
            ) : (
              <div className="result-content">
                <span className="demo-label">
                  Demo result
                </span>

                <div className="food-heading">
                  <div>
                    <h3 className="food-name">
                      {result.class.replace(/_/g, " ")}
                    </h3>
                    <span className="confidence">
                      {(result.confidence * 100).toFixed(1)}%
                      confidence
                    </span>
                  </div>

                  <div className="calorie-small">
                    <strong>{result.kcalPer100g}</strong>
                    <span>kcal / 100 g</span>
                  </div>
                </div>

                <div className="portion-info">
                  <span>Estimated portion</span>
                  <strong>{result.portionGrams} g</strong>
                </div>

                <div className="calorie-total">
                  <span>Total calories</span>
                  <div>
                    <strong>{result.totalKcal}</strong>
                    <span> kcal</span>
                  </div>
                </div>

                <div className="predictions">
                  <h3>Top 5 predictions</h3>

                  {result.top5.map((prediction) => (
                    <div
                      className="prediction"
                      key={prediction.class}
                    >
                      <div className="prediction-label">
                        <span>
                          {prediction.class.replace(/_/g, " ")}
                        </span>
                        <span>
                          {(prediction.confidence * 100).toFixed(1)}%
                        </span>
                      </div>

                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{
                            width: `${prediction.confidence * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </main>

      <footer className="footer">
        FoodDetector · AI-powered nutrition analysis
      </footer>
    </>
  );
}
