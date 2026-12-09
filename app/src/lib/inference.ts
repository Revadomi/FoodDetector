import { loadModel } from "./onnx";
import { preprocessImage } from "./preprocessing";

const LABELS_PATH = "/models/labels.json";
const CLASS_COUNT = 101;

export interface FoodPrediction {
  class: string;
  confidence: number;
}

export interface RecognitionResult {
  class: string;
  confidence: number;
  top5: FoodPrediction[];
}

let labelsPromise: Promise<string[]> | null = null;

function loadLabels(): Promise<string[]> {
  if (!labelsPromise) {
    labelsPromise = (async () => {
      const response = await fetch(LABELS_PATH);

      if (!response.ok) {
        throw new Error("Unable to load food labels.");
      }

      const labels: unknown = await response.json();

      if (
        !Array.isArray(labels) ||
        labels.length !== CLASS_COUNT ||
        !labels.every(
          (label) => typeof label === "string"
        )
      ) {
        throw new Error("Invalid food labels.");
      }

      return labels as string[];
    })().catch((error) => {
      labelsPromise = null;
      throw error;
    });
  }

  return labelsPromise;
}

export async function recognizeFood(
  file: File
): Promise<RecognitionResult> {
  const [session, labels] = await Promise.all([
    loadModel(),
    loadLabels(),
  ]);

  const inputTensor = await preprocessImage(file);

  try {
    const outputs = await session.run({
      input: inputTensor,
    });

    try {
      const output = outputs["probs"];

      if (
        !output ||
        output.type !== "float32" ||
        output.dims.length !== 2 ||
        output.dims[0] !== 1 ||
        output.dims[1] !== CLASS_COUNT
      ) {
        throw new Error("Invalid model output.");
      }

      const probabilities = Array.from(
        output.data as Float32Array
      );

      if (
        probabilities.length !== labels.length ||
        probabilities.some(
          (value) =>
            !Number.isFinite(value) ||
            value < 0 ||
            value > 1
        )
      ) {
        throw new Error("Invalid model probabilities.");
      }

      const predictions: FoodPrediction[] =
        probabilities.map((confidence, index) => ({
          class: labels[index],
          confidence,
        }));

      predictions.sort(
        (a, b) => b.confidence - a.confidence
      );

      const top5 = predictions.slice(0, 5);

      return {
        class: top5[0].class,
        confidence: top5[0].confidence,
        top5,
      };
    } finally {
      Object.values(outputs).forEach((tensor) =>
        tensor.dispose()
      );
    }
  } finally {
    inputTensor.dispose();
  }
}