import pandas as pd
import numpy as np
import joblib
from dataset import generate_dataset
from sklearn.ensemble        import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.preprocessing   import OneHotEncoder
from sklearn.compose         import ColumnTransformer
from sklearn.pipeline        import Pipeline
from sklearn.metrics         import mean_squared_error, r2_score
from sklearn.multioutput     import MultiOutputRegressor

# ── 1. Data ───────────────────────────────────────────────────────────────────
print("Generating dataset...")
df = generate_dataset()
print(f"Dataset: {len(df)} rows")
print("\nMean sustainability score by material:")
print(df.groupby("material")["sustainability_score"].mean().sort_values(ascending=False).round(1))

features = [
    "area", "floors", "age", "workers", "duration", "budget",
    "building_type", "material",        # material is now the CDISC key directly
    "location", "climate_zone",
    "soil_type", "structural_system",
    "seismic_zone",                     # NEW — was missing before
]

targets = [
    "cost", "embodied_carbon", "operational_energy",
    "sustainability_score", "construction_speed",
]

X = df[features]
y = df[targets]

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

# ── 2. Preprocessing ──────────────────────────────────────────────────────────
cat_cols = [
    "building_type", "material", "location",
    "climate_zone", "soil_type", "structural_system", "seismic_zone",
]
num_cols = ["area", "floors", "age", "workers", "duration", "budget"]

preprocessor = ColumnTransformer([
    ("ohe", OneHotEncoder(handle_unknown="ignore", sparse_output=False), cat_cols),
], remainder="passthrough")

# ── 3. Model ──────────────────────────────────────────────────────────────────
base_model = RandomForestRegressor(
    n_estimators=200,
    max_depth=16,
    min_samples_leaf=3,
    random_state=42,
    n_jobs=-1,
)

model = Pipeline([
    ("prep", preprocessor),
    ("rf",   MultiOutputRegressor(base_model)),
])

# ── 4. Train ──────────────────────────────────────────────────────────────────
print("\nTraining model...")
model.fit(X_train, y_train)

# ── 5. Evaluate ───────────────────────────────────────────────────────────────
y_pred = model.predict(X_test)
print("\n── Evaluation ──────────────────────────────")
for i, target in enumerate(targets):
    rmse = np.sqrt(mean_squared_error(y_test.iloc[:, i], y_pred[:, i]))
    r2   = r2_score(y_test.iloc[:, i], y_pred[:, i])
    print(f"  {target:<25} RMSE: {rmse:>12,.1f}   R²: {r2:.4f}")

# ── 6. Sanity check — verify differentiation ─────────────────────────────────
print("\n── Per-material sustainability score check (1000m², 3 floors, urban, hot_humid, clay, frame, zone_iii) ──")
import os, sys
sys.path.insert(0, os.path.dirname(__file__))

test_base = {
    "area": 1000, "floors": 3, "age": 0, "workers": 50,
    "duration": 365, "budget": 10000000,
    "building_type": "residential", "location": "urban",
    "climate_zone": "hot_humid", "soil_type": "clay",
    "structural_system": "frame", "seismic_zone": "zone_iii",
}

materials_to_check = [
    "pen_foundation", "conventional_rcc",
    "lsg_frames", "conventional_frame",
    "hempcrete", "cseb_blocks", "aac_blocks", "fly_ash_bricks", "pcb_walls", "conventional_brick",
    "ferrocement", "conventional_roof",
]

rows = []
for mat in materials_to_check:
    row = {**test_base, "material": mat}
    pred = model.predict(pd.DataFrame([row]))[0]
    score = pred[3]  # sustainability_score index
    carbon = pred[1]
    rows.append((mat, round(score, 1), round(carbon)))

rows.sort(key=lambda x: x[1], reverse=True)
print(f"{'Material':<25} {'Score':>8} {'Carbon kg':>12}")
print("-" * 50)
for mat, score, carbon in rows:
    print(f"{mat:<25} {score:>8.1f} {carbon:>12,}")

# ── 7. Save ───────────────────────────────────────────────────────────────────
os.makedirs("../model", exist_ok=True)
joblib.dump(model,   "../model/model.pkl")
joblib.dump(targets, "../model/targets.pkl")
print("\nModel saved → ../model/model.pkl")
print("Targets saved → ../model/targets.pkl")
print("\nDone.")