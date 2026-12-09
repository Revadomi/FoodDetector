"""Локальний тест food101.onnx на власних фото.

Використання (з папки model/):
    python test_onnx.py photo1.jpg photo2.jpg ...
"""
import json
import sys

import numpy as np
import onnxruntime as ort
from PIL import Image

MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)


def preprocess(path: str) -> np.ndarray:
    with Image.open(path) as source:
        rgba = source.convert("RGBA")
        background = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
        img = Image.alpha_composite(background, rgba).convert("RGB")
    # коротка сторона = 256, пропорції збережені
    w, h = img.size
    if w <= h:
        resized_size = (256, int(256 * h / w))
    else:
        resized_size = (int(256 * w / h), 256)
    img = img.resize(resized_size, Image.BILINEAR)
    # center crop 224x224
    w, h = img.size
    left = round((w - 224) / 2)
    top = round((h - 224) / 2)
    img = img.crop((left, top, left + 224, top + 224))
    # /255, нормалізація, HWC -> CHW, batch
    x = np.asarray(img, dtype=np.float32) / 255.0
    x = (x - MEAN) / STD
    return x.transpose(2, 0, 1)[None].astype(np.float32)


labels = json.load(open("labels.json", encoding="utf-8"))
session = ort.InferenceSession("food101.onnx", providers=["CPUExecutionProvider"])

for path in sys.argv[1:]:
    probs = session.run(None, {"input": preprocess(path)})[0][0]
    top5 = probs.argsort()[::-1][:5]
    print(f"\n{path}")
    for i in top5:
        print(f"  {labels[i]:<25} {probs[i] * 100:5.1f}%")