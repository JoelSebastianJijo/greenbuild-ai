import pandas as pd
import numpy as np

np.random.seed(42)
N = 2000

# ── Options ──────────────────────────────────────────────────────────────────
building_types = ["residential", "commercial", "industrial", "institutional"]
materials      = ["concrete", "steel", "wood", "clt", "composite", "recycled_aggregate"]
locations      = ["urban", "suburban", "rural"]
climate_zones  = ["hot_humid", "hot_dry", "temperate", "cold", "composite"]
soil_types     = ["clay", "sandy", "rocky", "loamy"]
struct_systems = ["frame", "load_bearing", "hybrid"]

# ── Factors ──────────────────────────────────────────────────────────────────
mat_cost_factor    = {"concrete": 1.0,  "steel": 1.5,  "wood": 0.7,
                      "clt": 1.2,       "composite": 1.6, "recycled_aggregate": 0.85}

mat_carbon_factor  = {"concrete": 1.0,  "steel": 3.8,  "wood": 0.15,
                      "clt": 0.2,       "composite": 2.1, "recycled_aggregate": 0.6}

loc_cost_factor    = {"urban": 1.3,  "suburban": 1.0, "rural": 0.8}

climate_energy     = {"hot_humid": 1.4, "hot_dry": 1.3, "temperate": 1.0,
                      "cold": 1.5,      "composite": 1.2}

soil_foundation    = {"clay": 1.3, "sandy": 1.1, "rocky": 0.9, "loamy": 1.0}

def generate_dataset(n=N):
    area         = np.random.randint(500,    15000,  n)
    floors       = np.random.randint(1,      25,     n)
    age          = np.random.randint(0,      50,     n)
    workers      = np.random.randint(5,      300,    n)
    duration     = np.random.randint(30,     900,    n)
    budget       = np.random.randint(500000, 50000000, n)
    building_type= np.random.choice(building_types, n)
    material     = np.random.choice(materials,      n)
    location     = np.random.choice(locations,      n)
    climate_zone = np.random.choice(climate_zones,  n)
    soil_type    = np.random.choice(soil_types,     n)
    struct_sys   = np.random.choice(struct_systems, n)

    m_cost   = np.array([mat_cost_factor[m]   for m in material])
    m_carbon = np.array([mat_carbon_factor[m] for m in material])
    l_cost   = np.array([loc_cost_factor[l]   for l in location])
    c_energy = np.array([climate_energy[c]    for c in climate_zone])
    s_found  = np.array([soil_foundation[s]   for s in soil_type])

    # ── Cost prediction ───────────────────────────────────────────────────────
    cost = (
        area     * 150        * m_cost * l_cost * s_found
        + floors * 20000
        + workers* duration   * 60
        + age    * 8000
        + np.random.normal(0, 30000, n)
    )
    cost = np.clip(cost, 100000, None).astype(int)

    # ── Embodied carbon (kg CO2) ──────────────────────────────────────────────
    embodied_carbon = (
        area  * 350  * m_carbon
        + floors * 8000 * m_carbon
        + np.random.normal(0, 5000, n)
    )
    embodied_carbon = np.clip(embodied_carbon, 500, None).astype(int)

    # ── Operational energy (kWh/yr) ───────────────────────────────────────────
    operational_energy = (
        area * 80 * c_energy
        + floors * 2000
        + np.random.normal(0, 3000, n)
    )
    operational_energy = np.clip(operational_energy, 1000, None).astype(int)

    # ── Sustainability score (0-100) ──────────────────────────────────────────
    carbon_penalty  = (embodied_carbon / embodied_carbon.max()) * 60
    energy_penalty  = (operational_energy / operational_energy.max()) * 40
    material_bonus  = (1 - m_carbon / m_carbon.max()) * 20

    raw_score = 80 - carbon_penalty - energy_penalty + material_bonus + np.random.normal(0, 5, n)
    sustainability_score = np.clip(raw_score, 0, 100).round(1)

    # ── Construction speed (days per floor) ───────────────────────────────────
    speed = (
        duration / np.maximum(floors, 1)
        + s_found * 5
        + np.random.normal(0, 2, n)
    ).round(1)

    df = pd.DataFrame({
        "area":               area,
        "floors":             floors,
        "age":                age,
        "workers":            workers,
        "duration":           duration,
        "budget":             budget,
        "building_type":      building_type,
        "material":           material,
        "location":           location,
        "climate_zone":       climate_zone,
        "soil_type":          soil_type,
        "structural_system":  struct_sys,
        "cost":               cost,
        "embodied_carbon":    embodied_carbon,
        "operational_energy": operational_energy,
        "sustainability_score": sustainability_score,
        "construction_speed": speed,
    })
    return df

if __name__ == "__main__":
    df = generate_dataset()
    df.to_csv("dataset.csv", index=False)
    print(f"Dataset saved — {len(df)} rows, {len(df.columns)} columns")
    print(df.head())
    print("\nKey stats:")
    print(df[["cost","embodied_carbon","sustainability_score"]].describe())