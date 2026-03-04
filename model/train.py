import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import joblib
from dataset import generate_dataset
from sklearn.ensemble           import RandomForestRegressor
from sklearn.model_selection    import train_test_split
from sklearn.preprocessing      import OneHotEncoder
from sklearn.compose            import ColumnTransformer
from sklearn.pipeline           import Pipeline
from sklearn.metrics            import mean_squared_error, r2_score
from sklearn.multioutput        import MultiOutputRegressor

# ── 1. Data ───────────────────────────────────────────────────────────────────
df = generate_dataset()

features = ["area", "floors", "age", "workers", "duration", "budget",
            "building_type", "material", "location", "climate_zone",
            "soil_type", "structural_system"]

targets  = ["cost", "embodied_carbon", "operational_energy",
            "sustainability_score", "construction_speed"]

X = df[features]
y = df[targets]

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)

# ── 2. Preprocessing ──────────────────────────────────────────────────────────
cat_cols = ["building_type", "material", "location", "climate_zone",
            "soil_type", "structural_system"]
num_cols = ["area", "floors", "age", "workers", "duration", "budget"]

preprocessor = ColumnTransformer([
    ("ohe", OneHotEncoder(handle_unknown="ignore"), cat_cols),
], remainder="passthrough")

# ── 3. Model ──────────────────────────────────────────────────────────────────
base_model = RandomForestRegressor(
    n_estimators=150,
    max_depth=14,
    random_state=42,
    n_jobs=-1
)

model = Pipeline([
    ("prep", preprocessor),
    ("rf",   MultiOutputRegressor(base_model)),
])

# ── 4. Train ──────────────────────────────────────────────────────────────────
print("Training model...")
model.fit(X_train, y_train)

# ── 5. Evaluate ───────────────────────────────────────────────────────────────
y_pred = model.predict(X_test)
print("\n── Evaluation ──────────────────────────────")
for i, target in enumerate(targets):
    rmse = np.sqrt(mean_squared_error(y_test.iloc[:, i], y_pred[:, i]))
    r2   = r2_score(y_test.iloc[:, i], y_pred[:, i])
    print(f"  {target:<25} RMSE: {rmse:>12,.1f}   R²: {r2:.4f}")

# ── 6. Plot ───────────────────────────────────────────────────────────────────
fig, axes = plt.subplots(1, len(targets), figsize=(20, 4))
fig.suptitle("GreenBuild AI — Model Evaluation", fontsize=13, fontweight="bold")

for i, (target, ax) in enumerate(zip(targets, axes)):
    ax.scatter(y_test.iloc[:, i], y_pred[:, i], alpha=0.3, s=10, color="#10b981")
    lims = [min(y_test.iloc[:, i].min(), y_pred[:, i].min()),
            max(y_test.iloc[:, i].max(), y_pred[:, i].max())]
    ax.plot(lims, lims, "r--", linewidth=1.2)
    r2 = r2_score(y_test.iloc[:, i], y_pred[:, i])
    ax.set_title(f"{target}\nR²={r2:.3f}", fontsize=9)
    ax.set_xlabel("Actual", fontsize=8)
    ax.set_ylabel("Predicted", fontsize=8)

plt.tight_layout()
plt.savefig("model_evaluation.png", dpi=150)
plt.show()
print("\nPlot saved → model_evaluation.png")

# ── 7. Save ───────────────────────────────────────────────────────────────────
joblib.dump(model, "model.pkl")
joblib.dump(targets, "targets.pkl")
print("Model saved → model.pkl")
print("Targets saved → targets.pkl")