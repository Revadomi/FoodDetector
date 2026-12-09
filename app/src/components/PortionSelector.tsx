
"use client";

import { useState } from "react";
import styles from "./PortionSelector.module.css";

type PortionType = "small" | "medium" | "large" | "custom";

type PortionSelectorProps = {
  defaultGrams: number;
  kcalPer100g: number;
};

export default function PortionSelector({
  defaultGrams,
  kcalPer100g,
}: PortionSelectorProps) {
  const [selectedPortion, setSelectedPortion] =
    useState<PortionType>("medium");

  const [grams, setGrams] = useState(
    String(defaultGrams)
  );

  const portions = [
    {
      id: "small" as const,
      label: "Small",
      grams: Math.max(1, Math.round(defaultGrams * 2 / 3)),
    },
    {
      id: "medium" as const,
      label: "Medium",
      grams: defaultGrams,
    },
    {
      id: "large" as const,
      label: "Large",
      grams: Math.round(defaultGrams * 1.5),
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
          <strong>{totalKcal ?? "—"}</strong>
          <span> kcal</span>
        </div>
      </div>
    </div>
  );
}
