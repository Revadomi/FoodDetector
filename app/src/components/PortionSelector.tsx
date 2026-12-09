"use client";

import { useState } from "react";
import styles from "./PortionSelector.module.css";

type PortionType = "small" | "medium" | "large" | "custom";

type PortionSelectorProps = {
  smallPortionGrams: number;
  mediumPortionGrams: number;
  largePortionGrams: number;
  kcalPer100g: number;
  proteinPer100g: number;
  fatPer100g: number;
  carbsPer100g: number;
};

export default function PortionSelector({
  smallPortionGrams,
  mediumPortionGrams,
  largePortionGrams,
  kcalPer100g,
  proteinPer100g,
  fatPer100g,
  carbsPer100g,
}: PortionSelectorProps) {
  const [selectedPortion, setSelectedPortion] =
    useState<PortionType>("medium");

  const [grams, setGrams] = useState(
    String(mediumPortionGrams)
  );

  const portions = [
    {
      id: "small" as const,
      label: "Small",
      grams: smallPortionGrams,
    },
    {
      id: "medium" as const,
      label: "Medium",
      grams: mediumPortionGrams,
    },
    {
      id: "large" as const,
      label: "Large",
      grams: largePortionGrams,
    },
  ];

  const weight = Number(grams);

  const isValid =
    grams.trim() !== "" &&
    Number.isFinite(weight) &&
    Number.isInteger(weight) &&
    weight >= 1 &&
    weight <= 5000;

  const totalKcal = isValid
    ? Math.round((kcalPer100g * weight) / 100)
    : null;

  const totalProtein = isValid
    ? ((proteinPer100g * weight) / 100).toFixed(1)
    : null;

  const totalFat = isValid
    ? ((fatPer100g * weight) / 100).toFixed(1)
    : null;

  const totalCarbs = isValid
    ? ((carbsPer100g * weight) / 100).toFixed(1)
    : null;

  function selectPortion(
    portion: PortionType,
    portionGrams?: number
  ) {
    setSelectedPortion(portion);

    if (portionGrams !== undefined) {
      setGrams(String(portionGrams));
    }
  }

  return (
    <div className={styles.container}>
      <h3 className={styles.title}>Portion size</h3>

      <div className={styles.options}>
        {portions.map((portion) => (
          <button
            key={portion.id}
            type="button"
            aria-pressed={selectedPortion === portion.id}
            className={`${styles.option} ${
              selectedPortion === portion.id
                ? styles.active
                : ""
            }`}
            onClick={() =>
              selectPortion(portion.id, portion.grams)
            }
          >
            <strong>{portion.label}</strong>
            <span>{portion.grams} g</span>
          </button>
        ))}

        <button
          type="button"
          aria-pressed={selectedPortion === "custom"}
          className={`${styles.option} ${
            selectedPortion === "custom"
              ? styles.active
              : ""
          }`}
          onClick={() => selectPortion("custom")}
        >
          <strong>Custom</strong>
          <span>Enter weight</span>
        </button>
      </div>

      <div className={styles.weightField}>
        <label htmlFor="portion-weight">
          Portion weight
        </label>

        <div className={styles.inputWrapper}>
          <input
            id="portion-weight"
            type="number"
            min="1"
            max="5000"
            step="1"
            value={grams}
            aria-invalid={!isValid}
            onChange={(event) => {
              setSelectedPortion("custom");
              setGrams(event.target.value);
            }}
          />

          <span>g</span>
        </div>

        {!isValid && (
          <p className={styles.error} role="alert">
            Please enter a whole number between
            1 and 5000 g.
          </p>
        )}
      </div>

      <div className={styles.total} aria-live="polite">
        <span>Total calories</span>

        <div>
          <strong>{totalKcal ?? "\u2014"}</strong>
          <span> kcal</span>
        </div>
      </div>

      <div className={styles.nutrition}>
        <h3 className={styles.title}>
          Macronutrients per portion
        </h3>

        <div className={styles.macros} aria-live="polite">
          <div className={styles.macroCard}>
            <span>Protein</span>
            <strong>
              {totalProtein ?? "\u2014"}
              <small> g</small>
            </strong>
            <span>
              {proteinPer100g.toFixed(1)} g / 100 g
            </span>
          </div>

          <div className={styles.macroCard}>
            <span>Fat</span>
            <strong>
              {totalFat ?? "\u2014"}
              <small> g</small>
            </strong>
            <span>
              {fatPer100g.toFixed(1)} g / 100 g
            </span>
          </div>

          <div className={styles.macroCard}>
            <span>Carbs</span>
            <strong>
              {totalCarbs ?? "\u2014"}
              <small> g</small>
            </strong>
            <span>
              {carbsPer100g.toFixed(1)} g / 100 g
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}