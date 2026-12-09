# Food-101 model

The model is an EfficientNet-B0 from `timm`, initialized with ImageNet weights and fine-tuned for the 101 Food-101 categories. Training, evaluation, ONNX export, and the PyTorch/ONNX comparison are implemented in [`train_food101.py`](./train_food101.py).

## Dataset and training

`torchvision.datasets.Food101` supplies the official train and test splits. The official training split is divided randomly with seed 42 into 68,175 training images and 7,575 validation images; the official 25,250-image test split is held out.

Training uses random resized crops to 224×224 (scale 0.6–1.0), horizontal flips, rotations up to 20°, and brightness/contrast jitter. The classifier head is trained for 3 epochs with AdamW at `1e-3`; then all layers are fine-tuned for 12 epochs with AdamW at `2e-4` and cosine annealing. Batch size is 64, weight decay is `1e-2`, and cross-entropy uses label smoothing 0.1. The best validation-accuracy checkpoint is evaluated.

## Recorded metrics

| Metric | Recorded value |
|---|---:|
| Test top-1 accuracy | 84.82% |
| Test top-5 accuracy | 96.20% |
| Validation top-1 accuracy | 80.3% |

The test top-1 result is below the project target of 85%. See [`metrics.json`](./metrics.json) and [`confusion_matrix.png`](./confusion_matrix.png).

## ONNX contract

- Model: `food101.onnx`, opset 17; input `input`, output `probs`.
- Input: `float32`, shape `[1, 3, 224, 224]`, RGB channels in NCHW order.
- Output: 101 probabilities in the exact order in [`labels.json`](./labels.json); softmax is part of the ONNX graph.

## Inference preprocessing

Apply these steps in order:

1. Decode as RGBA and composite transparent pixels over **white**, then convert to RGB. Food-101 training/evaluation images are RGB.
2. Resize the shorter side to 256 px, preserve aspect ratio, and use bilinear interpolation. For the longer side, use the integer-truncated scaled size.
3. Center-crop to 224×224.
4. Convert pixel values from `[0, 255]` to `[0, 1]`.
5. Normalize channels with mean `[0.485, 0.456, 0.406]` and standard deviation `[0.229, 0.224, 0.225]`.
6. Convert HWC to CHW and add the batch dimension.

The browser preprocessing uses a white canvas before drawing the image, so transparent PNGs follow the same white-background policy. The Python photo-test helper uses the same policy.

## ONNX verification and hosted weights

The training script compares PyTorch and ONNX predictions on 10 test images. The recorded run reported matching top-1 predictions on all 10 and maximum absolute probability difference below `1e-6`.

- Hugging Face: https://huggingface.co/bohdanartym/food101-efficientnet
- Training run: https://forge.coreweave.com/wandb/bogdanartym-/food-detector/runs/qmvdqnhd

## Limitations

The classifier always selects among the 101 Food-101 classes and does not estimate portion weight. The reported accuracy is below the 85% project target.
