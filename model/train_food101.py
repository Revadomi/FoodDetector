# Food-101 fine-tuning (timm + PyTorch) -> ONNX -> Hugging Face
# Запускати в Google Colab / Kaggle (GPU) по клітинках (# %%).
# Покладіть результат у /model репозиторію (гілка feature/model-*, потім PR).

# %% 0. Встановлення
# !pip install -q timm onnx onnxruntime onnxscript wandb huggingface_hub scikit-learn matplotlib seaborn

# %% 1. Конфіг
import json, random, numpy as np, torch, torch.nn as nn, timm, wandb
from torch.utils.data import DataLoader, random_split, Dataset
from torchvision import datasets, transforms as T

MODEL_NAME = "efficientnet_b0"   # ~5M параметрів -> ONNX ~16-20 МБ. Для вищої точності: efficientnet_b2
IMG_SIZE = 224
BATCH = 64
EPOCHS_HEAD = 3                  # тільки останній шар
EPOCHS_FULL = 12                 # розморожена вся мережа
LR_HEAD, LR_FULL = 1e-3, 2e-4
SEED = 42
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"

random.seed(SEED); np.random.seed(SEED); torch.manual_seed(SEED)

# %% 2. Препроцесинг (беремо mean/std з конфігу моделі timm - їх же писати в README)
tmp = timm.create_model(MODEL_NAME, pretrained=True, num_classes=101)
cfg = timm.data.resolve_data_config({}, model=tmp)
MEAN, STD = cfg["mean"], cfg["std"]
print("mean/std:", MEAN, STD)

train_tf = T.Compose([
    T.RandomResizedCrop(IMG_SIZE, scale=(0.6, 1.0)),   # випадкове кадрування
    T.RandomHorizontalFlip(),                          # дзеркало
    T.RandomRotation(20),                              # поворот
    T.ColorJitter(brightness=0.3, contrast=0.2),       # яскравість
    T.ToTensor(), T.Normalize(MEAN, STD),
])
eval_tf = T.Compose([
    T.Resize(256), T.CenterCrop(IMG_SIZE),
    T.ToTensor(), T.Normalize(MEAN, STD),
])

# %% 3. Датасет: офіційний train (75750) -> train/val 90/10; офіційний test (25250)
class Sub(Dataset):
    def __init__(self, subset, tf): self.s, self.tf = subset, tf
    def __len__(self): return len(self.s)
    def __getitem__(self, i):
        img, y = self.s[i]
        return self.tf(img), y

full_train = datasets.Food101("data", split="train", download=True)   # PIL без transform
test_raw = datasets.Food101("data", split="test", download=True)
classes = full_train.classes
assert len(classes) == 101

n_val = int(0.1 * len(full_train))
g = torch.Generator().manual_seed(SEED)
tr_sub, val_sub = random_split(full_train, [len(full_train) - n_val, n_val], generator=g)

train_ds, val_ds, test_ds = Sub(tr_sub, train_tf), Sub(val_sub, eval_tf), Sub(test_raw, eval_tf)
kw = dict(batch_size=BATCH, num_workers=2, pin_memory=True)
train_dl = DataLoader(train_ds, shuffle=True, **kw)
val_dl = DataLoader(val_ds, **kw)
test_dl = DataLoader(test_ds, **kw)

# %% 4. Модель + W&B
wandb.login()
wandb.init(project="food-detector", config=dict(
    model=MODEL_NAME, epochs_head=EPOCHS_HEAD, epochs_full=EPOCHS_FULL,
    lr_head=LR_HEAD, lr_full=LR_FULL, batch=BATCH, mean=MEAN, std=STD))

model = timm.create_model(MODEL_NAME, pretrained=True, num_classes=101).to(DEVICE)
crit = nn.CrossEntropyLoss(label_smoothing=0.1)
scaler = torch.cuda.amp.GradScaler(enabled=DEVICE == "cuda")

def run_epoch(dl, opt=None):
    train = opt is not None
    model.train(train)
    loss_sum = c1 = c5 = n = 0
    with torch.set_grad_enabled(train):
        for x, y in dl:
            x, y = x.to(DEVICE), y.to(DEVICE)
            with torch.autocast(DEVICE, enabled=DEVICE == "cuda"):
                out = model(x); loss = crit(out, y)
            if train:
                opt.zero_grad(set_to_none=True)
                scaler.scale(loss).backward(); scaler.step(opt); scaler.update()
            top5 = out.topk(5, 1).indices
            c1 += (top5[:, 0] == y).sum().item()
            c5 += (top5 == y[:, None]).any(1).sum().item()
            loss_sum += loss.item() * len(y); n += len(y)
    return loss_sum / n, c1 / n, c5 / n

def fit(epochs, opt, sched=None, tag=""):
    best = 0
    for ep in range(epochs):
        tl, ta, _ = run_epoch(train_dl, opt)
        vl, va, v5 = run_epoch(val_dl)
        if sched: sched.step()
        wandb.log({f"{tag}/train_loss": tl, f"{tag}/train_acc": ta,
                   f"{tag}/val_loss": vl, f"{tag}/val_acc": va, f"{tag}/val_top5": v5})
        print(f"[{tag}] ep{ep+1} train {tl:.3f}/{ta:.3f}  val {vl:.3f}/{va:.3f}  top5 {v5:.3f}")
        if va > best:
            best = va; torch.save(model.state_dict(), "best.pt")

# %% 5. Етап 1: тільки останній шар (classifier)
for p in model.parameters(): p.requires_grad = False
for p in model.get_classifier().parameters(): p.requires_grad = True
opt = torch.optim.AdamW(model.get_classifier().parameters(), lr=LR_HEAD, weight_decay=1e-2)
fit(EPOCHS_HEAD, opt, tag="head")

# %% 6. Етап 2: розморожуємо все
for p in model.parameters(): p.requires_grad = True
opt = torch.optim.AdamW(model.parameters(), lr=LR_FULL, weight_decay=1e-2)
sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=EPOCHS_FULL)
fit(EPOCHS_FULL, opt, sched, tag="full")

# %% 7. Метрики на тесті: accuracy, top-5, confusion matrix
import matplotlib.pyplot as plt, seaborn as sns
from sklearn.metrics import confusion_matrix

model.load_state_dict(torch.load("best.pt")); model.eval()
preds, labels, top5_hits = [], [], 0
with torch.no_grad():
    for x, y in test_dl:
        out = model(x.to(DEVICE)).cpu()
        t5 = out.topk(5, 1).indices
        top5_hits += (t5 == y[:, None]).any(1).sum().item()
        preds += t5[:, 0].tolist(); labels += y.tolist()
acc = float(np.mean(np.array(preds) == np.array(labels)))
top5 = top5_hits / len(labels)
print(f"TEST accuracy={acc:.4f}  top5={top5:.4f}")

cm = confusion_matrix(labels, preds)
plt.figure(figsize=(18, 16)); sns.heatmap(cm, cmap="Blues", cbar=False)
plt.xlabel("pred"); plt.ylabel("true"); plt.title("Food-101 confusion matrix")
plt.savefig("confusion_matrix.png", dpi=150, bbox_inches="tight")
np.save("confusion_matrix.npy", cm)
json.dump({"test_accuracy": acc, "test_top5_accuracy": top5, "model": MODEL_NAME},
          open("metrics.json", "w"), indent=2)
wandb.log({"test/accuracy": acc, "test/top5": top5,
           "confusion_matrix": wandb.Image("confusion_matrix.png")})

# %% 8. Експорт в ONNX: вхід [1,3,224,224], вихід - 101 ймовірність (softmax всередині)
class WithSoftmax(nn.Module):
    def __init__(self, m): super().__init__(); self.m = m
    def forward(self, x): return torch.softmax(self.m(x), dim=1)

export_model = WithSoftmax(model.cpu().eval()).eval()
dummy = torch.randn(1, 3, IMG_SIZE, IMG_SIZE)
torch.onnx.export(export_model, dummy, "food101.onnx", opset_version=17,
                  input_names=["input"], output_names=["probs"],
                  dynamic_axes={"input": {0: "batch"}, "probs": {0: "batch"}},
                  dynamo=False)
json.dump(classes, open("labels.json", "w"), ensure_ascii=False, indent=2)

import os
print(f"ONNX size: {os.path.getsize('food101.onnx')/1e6:.1f} MB")
# Якщо > 30 МБ: повідомити тімліда й full-stack (MobileNet / серверний запуск),
# або спробувати fp16/int8 квантизацію.

# %% 9. Перевірка ONNX vs PyTorch на 10 тестових фото
import onnxruntime as ort
sess = ort.InferenceSession("food101.onnx", providers=["CPUExecutionProvider"])
idxs = random.sample(range(len(test_raw)), 10)
ok = 0
for i in idxs:
    img, y = test_raw[i]
    x = eval_tf(img).unsqueeze(0)
    with torch.no_grad(): p_torch = export_model(x).numpy()[0]
    p_onnx = sess.run(None, {"input": x.numpy()})[0][0]
    same = p_torch.argmax() == p_onnx.argmax()
    ok += same
    print(f"{classes[y]:<22} torch={classes[p_torch.argmax()]:<22} onnx={classes[p_onnx.argmax()]:<22} "
          f"maxdiff={np.abs(p_torch-p_onnx).max():.2e} sum={p_onnx.sum():.3f}")
print(f"Збіг top-1: {ok}/10")

# %% 10. Hugging Face Hub
from huggingface_hub import HfApi, login
login()  # токен з write-доступом
REPO = "YOUR_HF_USERNAME/food101-efficientnet"   # <-- змініть
api = HfApi(); api.create_repo(REPO, exist_ok=True)
for f in ["food101.onnx", "labels.json", "metrics.json", "confusion_matrix.png", "best.pt"]:
    api.upload_file(path_or_fileobj=f, path_in_repo=f, repo_id=REPO)
print("https://huggingface.co/" + REPO)
