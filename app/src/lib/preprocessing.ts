import * as ort from "onnxruntime-web";

const RESIZE_SIZE = 256;
const IMAGE_SIZE = 224;

const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

export async function preprocessImage(
  file: File
): Promise<ort.Tensor> {
  const imageUrl = URL.createObjectURL(file);

  try {
    const image = new Image();
    image.src = imageUrl;
    await image.decode();

    const resizedWidth =
      image.width <= image.height
        ? RESIZE_SIZE
        : Math.floor((RESIZE_SIZE * image.width) / image.height);
    const resizedHeight =
      image.height <= image.width
        ? RESIZE_SIZE
        : Math.floor((RESIZE_SIZE * image.height) / image.width);

    const resizeCanvas = document.createElement("canvas");
    resizeCanvas.width = resizedWidth;
    resizeCanvas.height = resizedHeight;

    const resizeContext = resizeCanvas.getContext("2d");

    if (!resizeContext) {
      throw new Error("Unable to resize the image.");
    }

    resizeContext.fillStyle = "#FFFFFF";
    resizeContext.fillRect(0, 0, resizedWidth, resizedHeight);

    resizeContext.drawImage(
      image,
      0,
      0,
      resizedWidth,
      resizedHeight
    );

    const cropX = centerCropOffset(resizedWidth);
    const cropY = centerCropOffset(resizedHeight);

    const canvas = document.createElement("canvas");
    canvas.width = IMAGE_SIZE;
    canvas.height = IMAGE_SIZE;

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Unable to crop the image.");
    }

    context.drawImage(
      resizeCanvas,
      cropX,
      cropY,
      IMAGE_SIZE,
      IMAGE_SIZE,
      0,
      0,
      IMAGE_SIZE,
      IMAGE_SIZE
    );

    const imageData = context.getImageData(
      0,
      0,
      IMAGE_SIZE,
      IMAGE_SIZE
    );

    const pixels = imageData.data;
    const pixelCount = IMAGE_SIZE * IMAGE_SIZE;

    const tensorData = new Float32Array(
      3 * pixelCount
    );

    for (let i = 0; i < pixelCount; i++) {
      const r = pixels[i * 4] / 255;
      const g = pixels[i * 4 + 1] / 255;
      const b = pixels[i * 4 + 2] / 255;

      tensorData[i] =
        (r - MEAN[0]) / STD[0];

      tensorData[pixelCount + i] =
        (g - MEAN[1]) / STD[1];

      tensorData[2 * pixelCount + i] =
        (b - MEAN[2]) / STD[2];
    }

    return new ort.Tensor(
      "float32",
      tensorData,
      [1, 3, IMAGE_SIZE, IMAGE_SIZE]
    );
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

function centerCropOffset(size: number): number {
  const offset = (size - IMAGE_SIZE) / 2;
  const lower = Math.floor(offset);
  const fraction = offset - lower;

  if (fraction === 0.5) {
    return lower % 2 === 0 ? lower : lower + 1;
  }

  return Math.round(offset);
}