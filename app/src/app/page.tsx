"use client";

import {
  useState,
  useEffect,
  useRef,
  type FormEvent,
} from "react";

import {
  recognizeFood,
  type RecognitionResult,
} from "@/lib/inference";

import {
  getFoodNutrition,
  type FoodNutrition,
} from "@/lib/foods";

import PortionSelector from "@/components/PortionSelector";

const MAX_FILE_SIZE = 4 * 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export default function Home() {
  const [file, setFile] = useState<File | null>(null);

  const [result, setResult] =
    useState<RecognitionResult | null>(null);

  const [nutrition, setNutrition] =
    useState<FoodNutrition | null>(null);

  const [nutritionError, setNutritionError] =
    useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [isValidating, setIsValidating] = useState(false);

  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isCameraLoading, setIsCameraLoading] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraRequestRef = useRef(0);

  const isBusy = isLoading || isCameraLoading || isValidating;

  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  useEffect(() => {
    return () => {
      cameraRequestRef.current += 1;

      streamRef.current?.getTracks().forEach((track) => {
        track.stop();
      });
    };
  }, []);

  useEffect(() => {
    if (isCameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [isCameraOpen]);

  function clearResults() {
    setResult(null);
    setNutrition(null);
    setNutritionError(null);
  }

  async function handleFileChange(selectedFile: File | null) {
    if (!selectedFile) return;

    setError(null);

    if (!ALLOWED_TYPES.includes(selectedFile.type)) {
      setError(
        "Invalid file type. Please choose a JPG, PNG or WEBP image."
      );
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError("File is too large. Maximum image size is 4 MB.");
      return;
    }

    if (selectedFile.size === 0) {
      setError("The selected file is empty.");
      return;
    }

    setIsValidating(true);

    const imageUrl = URL.createObjectURL(selectedFile);

    try {
      const image = new Image();
      image.src = imageUrl;

      await image.decode();

      setFile(selectedFile);
      setPreview(imageUrl);
      clearResults();
    } catch {
      URL.revokeObjectURL(imageUrl);
      setError("The image is damaged or cannot be opened.");
    } finally {
      setIsValidating(false);
    }
  }

  function removePhoto() {
    setFile(null);
    setPreview(null);
    setError(null);
    clearResults();

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function openCamera() {
    if (isBusy || isCameraOpen) return;

    setError(null);
    setIsCameraLoading(true);
    setIsCameraReady(false);

    const requestId = ++cameraRequestRef.current;

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          "Camera access requires HTTPS or localhost."
        );
      }

      const isMobile =
        /Android|iPhone|iPad|iPod|Mobile/i.test(
          navigator.userAgent
        ) ||
        (
          navigator.platform === "MacIntel" &&
          navigator.maxTouchPoints > 1
        );

      const stream =
        await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: {
              ideal: isMobile ? "environment" : "user",
            },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

      if (requestId !== cameraRequestRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      setIsCameraOpen(true);
    } catch (cameraError) {
      if (requestId !== cameraRequestRef.current) return;

      if (
        cameraError instanceof DOMException &&
        cameraError.name === "NotAllowedError"
      ) {
        setError(
          "Camera access was denied. Please allow camera access in your browser."
        );
      } else if (
        cameraError instanceof DOMException &&
        cameraError.name === "NotFoundError"
      ) {
        setError("No camera was found on this device.");
      } else if (
        cameraError instanceof DOMException &&
        cameraError.name === "NotReadableError"
      ) {
        setError(
          "The camera is unavailable or is being used by another application."
        );
      } else {
        setError(
          cameraError instanceof Error
            ? cameraError.message
            : "Unable to open the camera."
        );
      }
    } finally {
      if (requestId === cameraRequestRef.current) {
        setIsCameraLoading(false);
      }
    }
  }

  function closeCamera() {
    cameraRequestRef.current += 1;

    streamRef.current?.getTracks().forEach((track) => {
      track.stop();
    });

    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setIsCameraOpen(false);
    setIsCameraLoading(false);
    setIsCameraReady(false);
  }

  function capturePhoto() {
    const video = videoRef.current;

    if (!video || !video.videoWidth || !video.videoHeight) {
      setError("The camera is not ready yet.");
      return;
    }

    const canvas = document.createElement("canvas");

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");

    if (!context) {
      setError("Unable to capture the photo.");
      return;
    }

    context.drawImage(
      video,
      0,
      0,
      canvas.width,
      canvas.height
    );

    const requestId = cameraRequestRef.current;

    canvas.toBlob(
      (blob) => {
        if (requestId !== cameraRequestRef.current) return;

        if (!blob) {
          setError("Unable to save the captured photo.");
          return;
        }

        const capturedFile = new File(
          [blob],
          `food-${Date.now()}.jpg`,
          { type: "image/jpeg" }
        );

        closeCamera();
        void handleFileChange(capturedFile);
      },
      "image/jpeg",
      0.9
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isCameraOpen || isBusy) return;

    if (!file) {
      setError("Choose a photo first.");
      return;
    }

    if (!navigator.onLine) {
      setError(
        "No internet connection. Please reconnect and try again."
      );
      return;
    }

    setIsLoading(true);
    setError(null);
    clearResults();

    try {
      const prediction = await recognizeFood(file);

      setResult(prediction);

      try {
        const foodNutrition = await getFoodNutrition(
          prediction.class
        );

        setNutrition(foodNutrition);
      } catch (databaseError) {
        console.error(
          "Nutrition lookup error:",
          databaseError
        );

        if (!navigator.onLine) {
          setNutritionError(
            "Internet connection lost. Nutritional information could not be loaded."
          );
        } else if (
          !process.env.NEXT_PUBLIC_SUPABASE_URL ||
          !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
        ) {
          setNutritionError(
            "The nutrition database is not configured yet."
          );
        } else {
          setNutritionError(
            databaseError instanceof Error
              ? databaseError.message
              : "Unable to load nutritional information."
          );
        }
      }
    } catch (recognitionError) {
      console.error(
        "Food recognition error:",
        recognitionError
      );

      if (!navigator.onLine) {
        setError(
          "Internet connection lost. Please reconnect and try again."
        );
      } else if (recognitionError instanceof TypeError) {
        setError(
          "Unable to load the required resources. Please try again."
        );
      } else {
        setError(
          recognitionError instanceof Error
            ? recognitionError.message
            : "Unable to recognize the food. Please try again."
        );
      }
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

          <span className="header-label">
            Food scanner
          </span>
        </div>
      </header>

      <main className="container">
        <section className="hero">
          <span className="eyebrow">
            AI-POWERED NUTRITION
          </span>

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
              {isCameraOpen ? (
                <div className="camera-container">
                  <div className="camera-preview">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      onCanPlay={() => setIsCameraReady(true)}
                    />

                    <span className="camera-live">
                      ● LIVE
                    </span>
                  </div>

                  <div className="upload-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={closeCamera}
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      className="analyze-button"
                      onClick={capturePhoto}
                      disabled={!isCameraReady}
                    >
                      Capture photo
                    </button>
                  </div>
                </div>
              ) : preview ? (
                <div className="photo-container">
                  <div className="photo-preview">
                    <img
                      src={preview}
                      alt="Selected food photo"
                    />
                  </div>

                  <div className="photo-details">
                    <span className="photo-name">
                      {file?.name}
                    </span>

                    <button
                      type="button"
                      className="remove-button"
                      onClick={removePhoto}
                      disabled={isBusy}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="upload-area"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isBusy}
                >
                  <span className="upload-icon">↑</span>

                  <strong>Choose a food photo</strong>

                  <span>Click to browse your files</span>

                  <small>JPG, PNG, WEBP · Max 4 MB</small>
                </button>
              )}

              <input
                ref={fileInputRef}
                className="file-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-label="Choose a food photo"
                tabIndex={-1}
                disabled={isBusy || isCameraOpen}
                onChange={(event) => {
                  void handleFileChange(
                    event.target.files?.[0] ?? null
                  );

                  event.target.value = "";
                }}
              />

              {!isCameraOpen && (
                <div className="upload-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isBusy}
                  >
                    Choose file
                  </button>

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={openCamera}
                    disabled={isBusy}
                  >
                    {isCameraLoading
                      ? "Opening camera..."
                      : "Take photo"}
                  </button>
                </div>
              )}

              {isCameraLoading && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeCamera}
                >
                  Cancel camera request
                </button>
              )}

              <button
                className="analyze-button"
                type="submit"
                disabled={isBusy || !file || isCameraOpen}
              >
                {isLoading ? (
                  <>
                    <span className="button-spinner" />
                    Analyzing...
                  </>
                ) : isValidating ? (
                  "Checking image..."
                ) : (
                  "Analyze food"
                )}
              </button>
            </form>

            {error && (
              <div className="error" role="alert">
                <span className="error-icon">!</span>

                <div className="error-content">
                  <strong>Something went wrong</strong>
                  <p>{error}</p>
                </div>

                <button
                  type="button"
                  className="error-close"
                  aria-label="Dismiss error"
                  onClick={() => setError(null)}
                >
                  ×
                </button>
              </div>
            )}

            <p className="upload-hint">
              For best results, use a clear photo with
              good lighting.
            </p>
          </section>

          <section
            className="card results-card"
            aria-live="polite"
            aria-busy={isLoading}
          >
            <h2>Analysis results</h2>

            <p className="subtitle">
              Discover what&apos;s in your meal.
            </p>

            {isLoading ? (
              <div className="empty-state loading-state">
                <div className="loading-spinner" />

                <h3>
                  {result
                    ? "Loading nutritional information..."
                    : "Analyzing your meal..."}
                </h3>

                <p>
                  {result
                    ? "Retrieving food data from the nutrition database."
                    : "Identifying your food using the AI model."}
                </p>
              </div>
            ) : !result ? (
              <div className="empty-state">
                <span className="empty-icon">◎</span>

                <h3>No results yet</h3>

                <p>
                  Upload and analyze a food photo to see
                  the recognition results here.
                </p>
              </div>
            ) : (
              <div className="result-content">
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
                    <strong>
                      {nutrition
                        ? Math.round(nutrition.kcal_per_100g)
                        : "\u2014"}
                    </strong>

                    <span>kcal / 100 g</span>
                  </div>
                </div>

                {nutrition ? (
                  <>
                    <p className="subtitle">
                      Nutrition reference: {nutrition.display_name}
                    </p>

                    <p className="subtitle">
                      Portion sizes are estimates. Enter the actual
                      weight for a more accurate calculation.
                    </p>

                    <PortionSelector
                      key={result.class}
                      smallPortionGrams={nutrition.portion_small_g}
                      mediumPortionGrams={nutrition.portion_medium_g}
                      largePortionGrams={nutrition.portion_large_g}
                      kcalPer100g={nutrition.kcal_per_100g}
                      proteinPer100g={nutrition.protein_g}
                      fatPer100g={nutrition.fat_g}
                      carbsPer100g={nutrition.carbs_g}
                    />
                  </>
                ) : (
                  <div className="error" role="alert">
                    <span className="error-icon">!</span>

                    <div className="error-content">
                      <strong>
                        Nutritional information unavailable
                      </strong>

                      <p>
                        {nutritionError ??
                          "Unable to load nutritional information."}
                      </p>
                    </div>
                  </div>
                )}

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