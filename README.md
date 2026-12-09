# Food-101 model

Owned by ML Engineer A. This folder contains training/evaluation code, exported ONNX models, and the output class labels.

- **Hugging Face:** https://huggingface.co/bohdanartym/food101-efficientnet
- **Training run (Weights & Biases):** https://forge.coreweave.com/wandb/bogdanartym-/food-detector/runs/qmvdqnhd

## Results

Evaluated once on the official Food-101 test split (25,250 images), using the checkpoint with the best validation accuracy.

| Metric | Value |
|---|---|
| Top-1 accuracy (test) | **84.82%** |
| Top-5 accuracy (test) | **96.20%** |
| Top-1 accuracy (validation) | 80.3% |
| ONNX file size | 16.5 MB |

The validation split is carved out of the official train split, which contains intentionally noisy labels, so validation accuracy is lower than test accuracy. The test split is clean.

The confusion matrix is in `confusion_matrix.png`, the raw numbers are in `metrics.json`. Loss/accuracy curves are in the W&B run linked above.

## Architecture

- Backbone: **EfficientNet-B0** from [timm](https://github.com/huggingface/pytorch-image-models) (`efficientnet_b0`), pretrained on ImageNet, ~5M parameters.
- Classifier head replaced with a 101-class linear layer.
- The exported ONNX graph includes a softmax, so the output is already a probability distribution.

## Dataset

[Food-101](https://data.vision.ee.ethz.ch/cvl/datasets_extra/food-101/) loaded through `torchvision.datasets.Food101`.

| Split | Images | Source |
|---|---|---|
| Train | 68,175 | 90% of the official train split (random, seed 42) |
| Validation | 7,575 | remaining 10% of the official train split |
| Test | 25,250 | official test split |

## Training

Script: `train_food101.py` (run in Google Colab, T4 GPU).

| Parameter | Value |
|---|---|
| Stage 1 (head only) | 3 epochs, only the classifier is trainable, AdamW, lr 1e-3 |
| Stage 2 (full fine-tune) | 12 epochs, all layers unfrozen, AdamW, lr 2e-4, cosine annealing |
| Weight decay | 1e-2 |
| Batch size | 64 |
| Loss | Cross-entropy with label smoothing 0.1 |
| Precision | Mixed precision (AMP) on GPU |
| Seed | 42 |
| Checkpoint selection | best validation accuracy |

Training augmentations: `RandomResizedCrop(224, scale=(0.6, 1.0))`, random horizontal flip, random rotation (±20°), color jitter (brightness 0.3, contrast 0.2).

## ONNX inference contract

- **File:** `food101.onnx` (opset 17). Input name `input`, output name `probs`. The batch dimension is dynamic.
- **Input:** one RGB image, preprocessed exactly as described below, `float32`, shape `[1, 3, 224, 224]` (NCHW).
- **Output:** probabilities for all 101 classes, shape `[1, 101]`, summing to 1, in the order listed in `labels.json`.
- The labels are the canonical Food-101 class names, in alphabetical order; keep the exported model output order synchronized with `labels.json`.

### Exact preprocessing

Apply these steps in this order. Skipping or changing any of them lowers accuracy.

1. Convert the image to RGB (drop any alpha channel).
2. Resize so the **shorter side is 256 px**, keeping the aspect ratio (bilinear interpolation). Do **not** stretch the image to a square.
3. **Center crop** to 224×224.
4. Scale pixel values from `[0, 255]` to `[0, 1]` (divide by 255).
5. Normalize each channel: `(value - mean) / std`
   - mean = `[0.485, 0.456, 0.406]`
   - std = `[0.229, 0.224, 0.225]`
6. Rearrange to channels-first (CHW) and add a batch dimension: `[1, 3, 224, 224]`.

PyTorch reference:

```python
from torchvision import transforms as T

preprocess = T.Compose([
    T.Resize(256),
    T.CenterCrop(224),
    T.ToTensor(),  # HWC uint8 -> CHW float in [0, 1]
    T.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])
```

### Python example (onnxruntime)

```python
import json
import numpy as np
import onnxruntime as ort
from PIL import Image

labels = json.load(open("labels.json"))
session = ort.InferenceSession("food101.onnx", providers=["CPUExecutionProvider"])

image = Image.open("photo.jpg").convert("RGB")
x = preprocess(image).unsqueeze(0).numpy()  # preprocess from the snippet above

probs = session.run(None, {"input": x})[0][0]
top5 = probs.argsort()[::-1][:5]
for i in top5:
    print(labels[i], float(probs[i]))
```

## ONNX verification

The exported model was compared with the PyTorch model on 10 random test images: top-1 predictions matched on 10/10, and the maximum absolute difference between probabilities was below `1e-6`.

## Files

| File | Description |
|---|---|
| `train_food101.py` | Training, evaluation, ONNX export and Hugging Face upload |
| `labels.json` | 101 class names, index = model output position |
| `food101.onnx` | Exported model (also on Hugging Face) |
| `metrics.json` | Test accuracy and top-5 accuracy |
| `confusion_matrix.png` | Test confusion matrix |
| `requirements.txt` | Training and export dependencies |

## Limitations

- Only the 101 Food-101 classes are recognized; any other dish will be mapped to the closest class.
- The dataset is dominated by Western and Asian dishes; Eastern European dishes are not covered.
- The model predicts a single class per image and does not estimate portion size or calories.