import * as ort from "onnxruntime-web";

const MODEL_PATH = "/models/food101.onnx";

let sessionPromise: Promise<ort.InferenceSession> | null = null;

// Load the ONNX model only once
export function loadModel(): Promise<ort.InferenceSession> {
  if (!sessionPromise) {
    sessionPromise = ort.InferenceSession.create(MODEL_PATH, {
      executionProviders: ["wasm"],
    }).catch((error) => {
      sessionPromise = null;

      console.error("ONNX model loading error:", error);

      throw new Error(
        "Unable to load the food recognition model. Please try again."
      );
    });
  }

  return sessionPromise;
}