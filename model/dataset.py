import pandas as pd
import numpy as np

np.random.seed(42)
N = 4000  # more data → better generalisation

# ── Options ──────────────────────────────────────────────────────────────────
building_types = ["residential", "commercial", "industrial", "institutional"]
locations      = ["urban", "suburban", "rural"]
climate_zones  = ["hot_humid", "hot_dry", "temperate", "cold", "composite"]
soil_types     = ["clay", "sandy", "rocky", "loamy"]
struct_systems = ["frame", "load_bearing", "hybrid"]
seismic_zones  = ["zone_ii", "zone_iii", "zone_iv", "zone_v"]

# ── ALL CDISC + conventional materials with REAL differentiated properties ──
# Each material has: carbon_factor, cost_factor, speed_factor, sustainability_base
# These are grounded in the CDISC spec sheet data from main.py
MATERIAL_PROPS = {
    # ── CDISC Foundation ──────────────────────────────────────────────────────
    "pen_foundation": {
        "carbon_factor": 0.62,   # 30-40% less carbon vs conventional RCC
        "cost_factor":   1.05,   # slight premium
        "speed_factor":  3.5,    # 3-5x faster
        "sustain_base":  72.0,
        "component":     "foundation",
    },
    # ── CDISC Framing ─────────────────────────────────────────────────────────
    "lsg_frames": {
        "carbon_factor": 0.52,   # 40-60% less carbon
        "cost_factor":   1.10,
        "speed_factor":  2.5,
        "sustain_base":  76.0,
        "component":     "framing",
    },
    # ── CDISC Walls ───────────────────────────────────────────────────────────
    "pcb_walls": {
        "carbon_factor": 0.72,   # 25-35% less carbon
        "cost_factor":   1.00,
        "speed_factor":  5.0,    # 4-6x faster
        "sustain_base":  68.0,
        "component":     "walls",
    },
    "aac_blocks": {
        "carbon_factor": 0.55,   # 40-50% less carbon
        "cost_factor":   0.88,   # 10-20% cheaper
        "speed_factor":  2.0,
        "sustain_base":  74.0,
        "component":     "walls",
    },
    "fly_ash_bricks": {
        "carbon_factor": 0.55,   # 40-50% less carbon
        "cost_factor":   0.78,   # 20-25% cheaper
        "speed_factor":  1.0,
        "sustain_base":  69.0,
        "component":     "walls",
    },
    "cseb_blocks": {
        "carbon_factor": 0.20,   # 70-85% less carbon — made from local soil
        "cost_factor":   0.72,   # 15-40% cheaper
        "speed_factor":  1.0,
        "sustain_base":  65.0,   # lower base: moisture/seismic limitations
        "component":     "walls",
    },
    "hempcrete": {
        "carbon_factor": -0.10,  # carbon NEGATIVE — sequesters CO2
        "cost_factor":   1.05,
        "speed_factor":  1.0,
        "sustain_base":  82.0,   # highest sustainability
        "component":     "walls",
    },
    # ── CDISC Roofing ─────────────────────────────────────────────────────────
    "ferrocement": {
        "carbon_factor": 0.58,   # 30-50% less carbon
        "cost_factor":   0.62,   # 30-50% cheaper
        "speed_factor":  2.0,
        "sustain_base":  73.0,
        "component":     "roofing",
    },
    # ── Conventional Baselines ────────────────────────────────────────────────
    "conventional_rcc": {
        "carbon_factor": 1.00,
        "cost_factor":   1.00,
        "speed_factor":  1.0,
        "sustain_base":  38.0,
        "component":     "foundation",
    },
    "conventional_frame": {
        "carbon_factor": 1.00,
        "cost_factor":   1.00,
        "speed_factor":  1.0,
        "sustain_base":  35.0,
        "component":     "framing",
    },
    "conventional_roof": {
        "carbon_factor": 1.00,
        "cost_factor":   1.00,
        "speed_factor":  1.0,
        "sustain_base":  36.0,
        "component":     "roofing",
    },
    # ── Extended materials (shown in frontend HARDCODED_SCORES) ───────────────
    "rammed_earth_found": {
        "carbon_factor": 0.60,
        "cost_factor":   0.75,
        "speed_factor":  1.0,
        "sustain_base":  63.0,
        "component":     "foundation",
    },
    "stone_rubble_found": {
        "carbon_factor": 0.72,
        "cost_factor":   0.65,
        "speed_factor":  0.85,
        "sustain_base":  55.0,
        "component":     "foundation",
    },
    "bamboo_frame": {
        "carbon_factor": 0.28,
        "cost_factor":   0.60,
        "speed_factor":  1.4,
        "sustain_base":  77.0,
        "component":     "framing",
    },
    "timber_frame": {
        "carbon_factor": 0.38,
        "cost_factor":   0.80,
        "speed_factor":  1.3,
        "sustain_base":  71.0,
        "component":     "framing",
    },
    "stabilised_mud": {
        "carbon_factor": 0.45,
        "cost_factor":   0.45,
        "speed_factor":  0.90,
        "sustain_base":  58.0,
        "component":     "walls",
    },
    "conventional_brick": {
        "carbon_factor": 0.95,
        "cost_factor":   0.90,
        "speed_factor":  1.0,
        "sustain_base":  38.0,
        "component":     "walls",
    },
    "bamboo_roof": {
        "carbon_factor": 0.32,
        "cost_factor":   0.55,
        "speed_factor":  1.3,
        "sustain_base":  74.0,
        "component":     "roofing",
    },
    "clay_tiles": {
        "carbon_factor": 0.78,
        "cost_factor":   0.70,
        "speed_factor":  1.1,
        "sustain_base":  61.0,
        "component":     "roofing",
    },
}

ALL_MATERIALS = list(MATERIAL_PROPS.keys())

# Location and climate adjustments
loc_cost_factor   = {"urban": 1.3, "suburban": 1.0, "rural": 0.8}
climate_energy    = {"hot_humid": 1.4, "hot_dry": 1.3, "temperate": 1.0, "cold": 1.5, "composite": 1.2}
soil_foundation   = {"clay": 1.3, "sandy": 1.1, "rocky": 0.9, "loamy": 1.0}

# Seismic penalty — affects sustainability score and cost
seismic_factor    = {"zone_ii": 1.0, "zone_iii": 1.05, "zone_iv": 1.12, "zone_v": 1.20}

# Material × seismic interaction — some materials perform better/worse in seismic zones
# CSEB loses points in high seismic; LSG gains points; hempcrete neutral
SEISMIC_SUSTAIN_DELTA = {
    "cseb_blocks":      {"zone_ii": 0, "zone_iii": -3, "zone_iv": -12, "zone_v": -20},
    "lsg_frames":       {"zone_ii": 0, "zone_iii":  2, "zone_iv":   5, "zone_v":   8},
    "pen_foundation":   {"zone_ii": 0, "zone_iii":  2, "zone_iv":   4, "zone_v":   6},
    "ferrocement":      {"zone_ii": 0, "zone_iii":  2, "zone_iv":   4, "zone_v":   6},
    "conventional_roof":{"zone_ii": 0, "zone_iii": -2, "zone_iv":  -5, "zone_v":  -9},
    "hempcrete":        {"zone_ii": 0, "zone_iii":  1, "zone_iv":   1, "zone_v":   1},
    "bamboo_frame":     {"zone_ii": 0, "zone_iii":  1, "zone_iv":   2, "zone_v":   3},
}

# Climate × material interaction
CLIMATE_SUSTAIN_DELTA = {
    "cseb_blocks":   {"hot_humid": -8, "hot_dry": 5, "temperate": 0, "cold": -5, "composite": 0},
    "hempcrete":     {"hot_humid":  2, "hot_dry": -3, "temperate": 4, "cold": 6, "composite": 3},
    "aac_blocks":    {"hot_humid":  3, "hot_dry":  3, "temperate": 2, "cold": 2, "composite": 2},
    "pcb_walls":     {"hot_humid":  2, "hot_dry":  3, "temperate": 1, "cold": 1, "composite": 1},
    "lsg_frames":    {"hot_humid": -2, "hot_dry":  0, "temperate": 1, "cold": 2, "composite": 1},
}

# Number of floors penalty — some materials not suited for tall buildings
FLOORS_SUSTAIN_DELTA = {
    "cseb_blocks":       lambda f: max(-15, -3 * max(0, f - 2)),
    "hempcrete":         lambda f: max(-10, -2 * max(0, f - 3)),
    "stabilised_mud":    lambda f: max(-12, -3 * max(0, f - 1)),
    "stone_rubble_found":lambda f: max(-10, -2 * max(0, f - 2)),
    "bamboo_frame":      lambda f: max(-8,  -1 * max(0, f - 5)),
    "conventional_roof": lambda f: max(-6,  -1 * max(0, f - 4)),
}


def generate_dataset(n=N):
    area         = np.random.randint(200,   20000, n)
    floors       = np.random.randint(1,     20,    n)
    age          = np.random.randint(0,     50,    n)
    workers      = np.random.randint(5,     300,   n)
    duration     = np.random.randint(30,    900,   n)
    budget       = np.random.randint(500000,50000000, n)
    building_type= np.random.choice(building_types, n)
    material     = np.random.choice(ALL_MATERIALS,  n)
    location     = np.random.choice(locations,      n)
    climate_zone = np.random.choice(climate_zones,  n)
    soil_type    = np.random.choice(soil_types,     n)
    struct_sys   = np.random.choice(struct_systems, n)
    seismic_zone = np.random.choice(seismic_zones,  n)

    m_carbon = np.array([MATERIAL_PROPS[m]["carbon_factor"] for m in material])
    m_cost   = np.array([MATERIAL_PROPS[m]["cost_factor"]   for m in material])
    m_speed  = np.array([MATERIAL_PROPS[m]["speed_factor"]  for m in material])
    m_base   = np.array([MATERIAL_PROPS[m]["sustain_base"]  for m in material])

    l_cost   = np.array([loc_cost_factor[l]  for l in location])
    c_energy = np.array([climate_energy[c]   for c in climate_zone])
    s_found  = np.array([soil_foundation[s]  for s in soil_type])
    sz_fac   = np.array([seismic_factor[z]   for z in seismic_zone])

    # ── Cost ─────────────────────────────────────────────────────────────────
    cost = (
        area     * 150         * m_cost * l_cost * s_found
        + floors * 20000       * sz_fac
        + workers* duration    * 60
        + age    * 8000
        + np.random.normal(0, 40000, n)
    )
    cost = np.clip(cost, 100000, None).astype(int)

    # ── Embodied carbon ───────────────────────────────────────────────────────
    embodied_carbon = (
        area  * 350 * np.maximum(m_carbon, 0.01)
        + floors * 8000 * np.maximum(m_carbon, 0.01)
        + np.random.normal(0, 5000, n)
    )
    embodied_carbon = np.clip(embodied_carbon, 100, None).astype(int)

    # ── Operational energy ────────────────────────────────────────────────────
    operational_energy = (
        area * 80 * c_energy
        + floors * 2000
        + np.random.normal(0, 3000, n)
    )
    operational_energy = np.clip(operational_energy, 1000, None).astype(int)

    # ── Construction speed (days/floor) ──────────────────────────────────────
    speed = (
        (duration / np.maximum(floors, 1)) / np.maximum(m_speed, 0.5)
        + s_found * 3
        + np.random.normal(0, 1.5, n)
    ).clip(1).round(1)

    # ── Sustainability score (0-100) ──────────────────────────────────────────
    # Base score from material
    raw_score = m_base.copy().astype(float)

    # Apply seismic × material interaction
    for mat_key, zone_deltas in SEISMIC_SUSTAIN_DELTA.items():
        mask = np.array([m == mat_key for m in material])
        if mask.any():
            deltas = np.array([zone_deltas.get(z, 0) for z in seismic_zone])
            raw_score[mask] += deltas[mask]

    # Apply climate × material interaction
    for mat_key, clim_deltas in CLIMATE_SUSTAIN_DELTA.items():
        mask = np.array([m == mat_key for m in material])
        if mask.any():
            deltas = np.array([clim_deltas.get(c, 0) for c in climate_zone])
            raw_score[mask] += deltas[mask]

    # Apply floors penalty
    for mat_key, floor_fn in FLOORS_SUSTAIN_DELTA.items():
        mask = np.array([m == mat_key for m in material])
        if mask.any():
            deltas = np.array([floor_fn(f) for f in floors])
            raw_score[mask] += deltas[mask]

    # Small noise so the model learns the pattern, not just memorises
    raw_score += np.random.normal(0, 2.5, n)
    sustainability_score = np.clip(raw_score, 0, 100).round(1)

    df = pd.DataFrame({
        "area":               area,
        "floors":             floors,
        "age":                age,
        "workers":            workers,
        "duration":           duration,
        "budget":             budget,
        "building_type":      building_type,
        "material":           material,          # NOW the actual CDISC material key
        "location":           location,
        "climate_zone":       climate_zone,
        "soil_type":          soil_type,
        "structural_system":  struct_sys,
        "seismic_zone":       seismic_zone,      # NEW feature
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
    print("\nMaterial distribution:")
    print(df["material"].value_counts())
    print("\nMean sustainability score by material:")
    print(df.groupby("material")["sustainability_score"].mean().sort_values(ascending=False).round(1))
    print("\nKey stats:")
    print(df[["cost","embodied_carbon","sustainability_score"]].describe())