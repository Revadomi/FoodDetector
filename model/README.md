# Food-101 model

Owned by ML Engineer A. This folder contains training/evaluation code, exported ONNX models, and the output class labels.

## ONNX inference contract

- Input: one RGB image resized to `224x224`, converted to `float32`, normalized with ImageNet mean `[0.485, 0.456, 0.406]` and standard deviation `[0.229, 0.224, 0.225]`, then arranged as `[1, 3, 224, 224]` (NCHW).
- Output: probabilities for all 101 classes in the order listed in `labels.json` (expected shape `[1, 101]`).
- The labels are the canonical Food-101 class names, in alphabetical order; keep the exported model output order synchronized with this file.

`requirements.txt` lists the minimal training and ONNX export dependencies. Model files and training scripts will be added by the model owner.
