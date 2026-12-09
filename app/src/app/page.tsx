
"use client";

import {
  useState,
  useEffect,
  useRef,
  type FormEvent,
} from "react";

import type { PredictionResult } from "@/types/prediction";

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isCameraLoading, setIsCameraLoading] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraRequestRef = useRef(0);

  // Release the preview URL when the photo changes
  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  // Stop the camera when leaving the page
  useEffect(() => {
    return () => {
      cameraRequestRef.current += 1;
      streamRef.current?.getTracks().forEach((track) => {
        track.stop();
      });
    };
  }, []);

  // Connect the camera stream to the video element
  useEffect(() => {
    if (isCameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [isCameraOpen]);

  // Select or replace a photo
  function handleFileChange(selectedFile: File | null) {
    if (!selectedFile) return;

    setFile(selectedFile);
    setPreview(URL.createObjectURL(selectedFile));
    setResult(null);
    setError(null);
  }

  // Remove the selected photo
  function removePhoto() {
    setFile(null);
    setPreview(null);
    setResult(null);
    setError(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  // Open the device camera
  async function openCamera() {
    if (isCameraLoading || isCameraOpen) return;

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

  // Close the camera and release its resources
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

  // Capture a photo from the video stream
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

        handleFileChange(capturedFile);
        closeCamera();
      },
      "image/jpeg",
      0.9
    );
  }

  // Send the photo to the prediction API
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isCameraOpen || isCameraLoading || isLoading) return;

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

      const prediction: PredictionResult =
        await response.json();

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
                    {/* eslint-disable-next-line @next/next/no-img-element */}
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
                      disabled={isLoading || isCameraLoading}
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
                  disabled={isLoading || isCameraLoading}
                >
                  <span className="upload-icon">↑</span>
                  <strong>Choose a food photo</strong>
                  <span>Click to browse your files</span>
                  <small>JPG, PNG, WEBP</small>
                </button>
              )}

              <input
                ref={fileInputRef}
                className="file-input"
                type="file"
                accept="image/*"
                aria-label="Choose a food photo"
                tabIndex={-1}
                disabled={
                  isLoading ||
                  isCameraOpen ||
                  isCameraLoading
                }
                onChange={(event) => {
                  handleFileChange(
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
                    disabled={isLoading || isCameraLoading}
                  >
                    Choose file
                  </button>

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={openCamera}
                    disabled={isLoading || isCameraLoading}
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
                disabled={
                  isLoading ||
                  !file ||
                  isCameraOpen ||
                  isCameraLoading
                }
              >
                {isLoading
                  ? "Analyzing..."
                  : "Analyze food"}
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

          <section
            className="card results-card"
            aria-live="polite"
          >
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
