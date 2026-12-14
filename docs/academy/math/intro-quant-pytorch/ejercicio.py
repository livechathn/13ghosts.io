# %% datos
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import torch
from torch import nn

DATA = Path(__file__).resolve().parent if "__file__" in globals() else Path.cwd()
prices = pd.read_csv(DATA / "btc-usdt-diario.csv", parse_dates=["date"])
prices = prices.sort_values("date").set_index("date")
print(prices.head())

# %% retornos
returns = np.log(prices["close"]).diff().dropna().rename("return")
ax = returns.plot(title="BTC/USDT · log-retornos diarios", figsize=(10, 3))
ax.set_ylabel("Log-retorno")
ax.figure.tight_layout()
ax.figure.savefig(DATA / "retornos.png", dpi=150)
plt.close(ax.figure)

# %% tensores
signal = torch.from_numpy(returns.to_numpy(dtype=np.float32))
print(signal.shape, signal.dtype, signal.device)

# %% ventanas
windows = signal.unfold(0, 6, 1)
X, y = windows[:, :5], windows[:, 5:]
target_dates = returns.index[5:]
train = target_dates < "2024-08-01"
test = ~train

mean = X[train].mean()
scale = X[train].std().clamp_min(1e-8)
features = (X - mean) / scale
X_train, y_train = features[train], y[train]
X_test, y_test = features[test], y[test]

# %% modelo
torch.manual_seed(13)
model = nn.Linear(5, 1)
loss_fn = nn.MSELoss()
optimizer = torch.optim.SGD(model.parameters(), lr=0.05)

# %% entrenamiento
history = []
for epoch in range(200):
    optimizer.zero_grad()
    prediction = model(X_train)
    loss = loss_fn(prediction, y_train)
    loss.backward()
    optimizer.step()
    history.append(loss.item())

fig, ax = plt.subplots(figsize=(10, 3))
ax.semilogy(range(1, len(history) + 1), history)
ax.set(xlabel="Época", ylabel="MSE de entrenamiento", title="Curva de pérdida")
fig.tight_layout()
fig.savefig(DATA / "perdida.png", dpi=150)
plt.close(fig)

# %% evaluacion
model.eval()
with torch.inference_mode():
    predicted = model(X_test)
    # Si el precio de mañana es igual al de hoy, el log-retorno es cero.
    baseline = torch.zeros_like(y_test)
    def rmse(guess):
        return loss_fn(guess, y_test).sqrt().item()

    print(f"Prueba: {len(y_test)} fechas desde {target_dates[test][0].date()}")
    print(f"RMSE modelo: {rmse(predicted):.6f}")
    print(f"RMSE base:   {rmse(baseline):.6f}")
