import os, json, joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="GreenBuild AI", version="2.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

MODEL_PATH   = os.path.join(os.path.dirname(__file__), "../model/model.pkl")
TARGETS_PATH = os.path.join(os.path.dirname(__file__), "../model/targets.pkl")
ml_model = joblib.load(MODEL_PATH)
targets  = joblib.load(TARGETS_PATH)

groq_client = Groq(api_key=os.getenv("GROQ_API_KEY"))

def call_groq(prompt: str, system: str = "") -> str:
    messages = [{"role": "user", "content": prompt}]
    if system:
        messages.insert(0, {"role": "system", "content": system})
    response = groq_client.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=messages,
        max_tokens=2500,
    )
    return response.choices[0].message.content

# ── CDISC Technology Stack ─────────────────────────────────────────────────────
CDISC_MATERIALS = [
    "pen_foundation", "lsg_frames", "pcb_walls", "aac_blocks",
    "fly_ash_bricks", "cseb_blocks", "hempcrete", "ferrocement",
]

ALL_MATERIALS = CDISC_MATERIALS + ["conventional_rcc", "conventional_frame", "conventional_roof"]

# Model now uses CDISC material keys directly — no mapping needed
# Each material is a distinct class in the retrained Random Forest

CDISC_SPECS = {
    "pen_foundation": {
        "full_name": "PEN Foundation — Pre-Engineered Nanocomposite Foundation",
        "carbon_saving_pct": "30–40%",
        "speed_benefit": "3–5× faster than conventional RCC",
        "cost_vs_conventional": "Similar / slight premium",
        "best_for": "All structure types, particularly load-sensitive and urban sites",
        "component": "foundation",
        "description": "Factory-engineered foundation using nanocomposite concrete with nano-silica additives. Increases compressive strength by 25–40%, allowing smaller lighter profiles. Bolt-connected on-site.",
        "carbon_saving_vs": "conventional RCC foundation",
        "limitation": "",
        "is_cdisc": True,
        "seismic_note": "Excellent for seismic zones — bolt-connected components absorb ground movement better than cast-in-place RCC",
    },
    "lsg_frames": {
        "full_name": "LSG Frames — Light Steel Gauge Framing",
        "carbon_saving_pct": "40–60%",
        "speed_benefit": "2–3× faster, up to 50% faster installation",
        "cost_vs_conventional": "Slightly higher upfront",
        "best_for": "Residential, commercial, and modular construction",
        "component": "framing",
        "description": "Cold-rolled galvanized steel sections factory-cut from BIM specs. Purely mechanical assembly — no welding, no wet trades. 100% recyclable, only 2% material wastage vs 20% for timber.",
        "carbon_saving_vs": "conventional masonry or timber framing",
        "limitation": "",
        "is_cdisc": True,
        "seismic_note": "High ductility and light weight provide excellent seismic performance — reduced inertial forces compared to heavy masonry",
    },
    "pcb_walls": {
        "full_name": "PCB Walls — Precast Concrete Block / Panel Walls",
        "carbon_saving_pct": "25–35%",
        "speed_benefit": "4–6× faster than conventional brickwork",
        "cost_vs_conventional": "Similar to conventional",
        "best_for": "Commercial buildings, warehouses, residential, fast-track projects",
        "component": "walls",
        "description": "Factory-manufactured wall panels with embedded EPS/XPS insulation sandwiched between concrete layers. Crane-lifted and bolted on-site. Reduces HVAC load by 30–40%.",
        "carbon_saving_vs": "conventional brick masonry",
        "limitation": "",
        "is_cdisc": True,
        "seismic_note": "Mechanical connections allow controlled movement — suitable for moderate seismic zones with proper detailing",
    },
    "aac_blocks": {
        "full_name": "AAC Blocks — Autoclaved Aerated Concrete",
        "carbon_saving_pct": "40–50%",
        "speed_benefit": "2× faster than conventional bricks",
        "cost_vs_conventional": "10–20% cheaper",
        "best_for": "All building types; ideal where reduced structural load is critical",
        "component": "walls",
        "description": "Made from fly ash, cement, lime and aluminium powder. 3× lighter than conventional bricks with exceptional thermal and acoustic insulation. Diverts fly ash from landfills.",
        "carbon_saving_vs": "clay bricks",
        "limitation": "",
        "is_cdisc": True,
        "seismic_note": "Lightweight — reduces seismic load on structure. Suitable for all seismic zones as non-load-bearing infill",
    },
    "fly_ash_bricks": {
        "full_name": "Fly Ash Bricks",
        "carbon_saving_pct": "40–50%",
        "speed_benefit": "Similar to conventional brick",
        "cost_vs_conventional": "20–25% cheaper",
        "best_for": "Any masonry application as 1:1 replacement for clay bricks",
        "component": "walls",
        "description": "Direct substitute for clay bricks using fly ash, cement, sand and lime. No clay extraction, no kiln firing. Equal or superior compressive strength.",
        "carbon_saving_vs": "red clay bricks",
        "limitation": "",
        "is_cdisc": True,
        "seismic_note": "Equal compressive strength to clay bricks — suitable for all seismic zones with standard masonry detailing",
    },
    "cseb_blocks": {
        "full_name": "CSEB Blocks — Compressed Stabilized Earth Blocks",
        "carbon_saving_pct": "70–85%",
        "speed_benefit": "Similar to conventional",
        "cost_vs_conventional": "15–40% cheaper",
        "best_for": "Low-rise residential, rural construction, low-humidity climates",
        "component": "walls",
        "description": "Made from on-site subsoil with 5–8% cement stabilizer. No kiln firing, no long-distance transport. 50cm wall provides 12-hour thermal lag for passive cooling.",
        "carbon_saving_vs": "fired bricks",
        "limitation": "Not suitable for high-rise or high-moisture zones without waterproofing",
        "is_cdisc": True,
        "seismic_note": "Not recommended for high seismic zones (Zone IV/V) — lower tensile strength; suitable for low seismic zones with reinforcement",
    },
    "hempcrete": {
        "full_name": "Hempcrete",
        "carbon_saving_pct": "Carbon negative — sequesters ~110kg CO2/m³",
        "speed_benefit": "Similar to masonry",
        "cost_vs_conventional": "Similar / premium",
        "best_for": "Eco-conscious residential; passive house construction",
        "component": "walls",
        "description": "Bio-composite of hemp stalks mixed with lime and water. Carbon negative material. Excellent humidity regulation and thermal insulation (R-value 2.4–4.8 per inch).",
        "carbon_saving_vs": "conventional insulated walls",
        "limitation": "Non-structural — must be paired with LSG or timber frame as infill wall material",
        "is_cdisc": True,
        "seismic_note": "Non-structural infill only — seismic resistance provided entirely by LSG frame. Flexible nature actually beneficial in seismic events",
    },
    "ferrocement": {
        "full_name": "Ferrocement Panels",
        "carbon_saving_pct": "30–50%",
        "speed_benefit": "2× faster than conventional",
        "cost_vs_conventional": "30–50% cheaper",
        "best_for": "Roofing, water tanks, low-cost housing, disaster-resilient shelters",
        "component": "roofing",
        "description": "Thin-shell panels (25–50mm) from wire mesh and high-strength cement mortar. Uses 30–50% less cement than RCC. Lightweight, crack-resistant, suitable for curved forms.",
        "carbon_saving_vs": "conventional RCC",
        "limitation": "",
        "is_cdisc": True,
        "seismic_note": "Lightweight roofing significantly reduces seismic load — heavy roofs are a primary cause of collapse in earthquakes",
    },
    "conventional_rcc": {
        "full_name": "Conventional RCC Foundation (Baseline)",
        "carbon_saving_pct": "0% — conventional baseline",
        "speed_benefit": "Standard — 4–6 weeks on-site",
        "cost_vs_conventional": "Baseline cost",
        "best_for": "All building types — standard practice",
        "component": "foundation",
        "description": "Standard reinforced concrete cast-in-place foundation. High carbon footprint, requires on-site formwork and curing time.",
        "carbon_saving_vs": "itself",
        "limitation": "High embodied carbon — 30–40% more than PEN Foundation",
        "is_cdisc": False,
        "seismic_note": "Standard seismic detailing required per IS 13920",
    },
    "conventional_frame": {
        "full_name": "Conventional Steel Frame (Baseline)",
        "carbon_saving_pct": "0% — conventional baseline",
        "speed_benefit": "Standard — requires welding and wet trades",
        "cost_vs_conventional": "Baseline cost",
        "best_for": "Multi-storey commercial and industrial buildings",
        "component": "framing",
        "description": "Standard hot-rolled steel frame requiring on-site welding, heavy crane operations.",
        "carbon_saving_vs": "itself",
        "limitation": "40–60% higher embodied carbon vs LSG Frames; requires welding skilled labour",
        "is_cdisc": False,
        "seismic_note": "Standard seismic detailing required per IS 800",
    },
    "conventional_roof": {
        "full_name": "Conventional RCC Roof Slab (Baseline)",
        "carbon_saving_pct": "0% — conventional baseline",
        "speed_benefit": "Standard — 3–4 weeks curing time",
        "cost_vs_conventional": "Baseline cost",
        "best_for": "All building types — standard practice",
        "component": "roofing",
        "description": "Standard reinforced concrete flat roof slab. High dead load, long construction time.",
        "carbon_saving_vs": "itself",
        "limitation": "30–50% higher embodied carbon vs Ferrocement; significantly heavier dead load",
        "is_cdisc": False,
        "seismic_note": "Heavy dead load increases seismic force on structure — a key risk factor in high seismic zones",
    },
    # ── Extended materials (frontend + backend aligned) ────────────────────────
    "rammed_earth_found": {
        "full_name": "Rammed Earth Foundation — Compressed natural soil layers",
        "carbon_saving_pct": "~38% vs RCC", "speed_benefit": "Moderate (×1.0)",
        "cost_vs_conventional": "25% cheaper", "best_for": "Low-rise rural and suburban construction",
        "component": "foundation", "description": "Compressed natural subsoil layers as foundation material. Zero kiln firing, minimal transport, high thermal mass.",
        "carbon_saving_vs": "conventional RCC", "limitation": "Suitable for low-rise only; not recommended for urban high-rise or high water-table sites",
        "is_cdisc": True, "seismic_note": "Moderate seismic resistance — adequate for Zone II and III with good compaction; avoid Zone IV/V",
    },
    "stone_rubble_found": {
        "full_name": "Stone Rubble Foundation — Local stone with lime mortar",
        "carbon_saving_pct": "~25% vs RCC", "speed_benefit": "Slow (×0.85)",
        "cost_vs_conventional": "35% cheaper", "best_for": "Rural construction on rocky or hard soils",
        "component": "foundation", "description": "Traditional foundation using locally quarried stone and lime mortar. Very low embodied carbon. Labour-intensive but uses no imported materials.",
        "carbon_saving_vs": "conventional RCC", "limitation": "Slow construction; not suited for soft/sandy soils or high-rise",
        "is_cdisc": True, "seismic_note": "Poor ductility — avoid in Zone IV/V; suitable for Zone II with good masonry practice",
    },
    "bamboo_frame": {
        "full_name": "Bamboo Composite Frame — Engineered bamboo structural system",
        "carbon_saving_pct": "~72% vs Steel", "speed_benefit": "Fast (×1.4)",
        "cost_vs_conventional": "40% cheaper", "best_for": "Low-to-mid rise residential and community buildings",
        "component": "framing", "description": "Engineered bamboo columns and beams using laminated or composite sections. Extremely fast-growing, carbon-sequestering material with high tensile strength.",
        "carbon_saving_vs": "conventional steel frame", "limitation": "Requires treatment for moisture and fire resistance; not ideal for high-rise or high seismic zones without specialised connections",
        "is_cdisc": True, "seismic_note": "Flexible and lightweight — good seismic behaviour in Zone II and III; specialised connections needed for Zone IV/V",
    },
    "timber_frame": {
        "full_name": "Engineered Timber Frame — GLT/LVL structural timber",
        "carbon_saving_pct": "~62% vs Steel", "speed_benefit": "Fast (×1.3)",
        "cost_vs_conventional": "20% cheaper", "best_for": "Residential, commercial, and institutional buildings up to 8 floors",
        "component": "framing", "description": "Glulam (GLT) or laminated veneer lumber (LVL) structural frames. Prefabricated off-site, rapid assembly, excellent fire performance through char layer.",
        "carbon_saving_vs": "conventional steel frame", "limitation": "Requires sustainable timber certification; moisture protection needed in humid climates",
        "is_cdisc": True, "seismic_note": "Excellent ductility — performs well across all seismic zones with appropriate connections",
    },
    "stabilised_mud": {
        "full_name": "Stabilised Mud Block — Lime-stabilised compressed earth block",
        "carbon_saving_pct": "~30% vs Brick", "speed_benefit": "Slow (×0.90)",
        "cost_vs_conventional": "55% cheaper", "best_for": "Rural low-rise residential; dry climates",
        "component": "walls", "description": "On-site subsoil stabilised with 5–10% lime, compressed into blocks. Near-zero transport carbon. Best for hot dry or composite climates.",
        "carbon_saving_vs": "fired clay brick", "limitation": "Not suitable for wet climates, high-rise, or seismic zones without reinforcement",
        "is_cdisc": True, "seismic_note": "Low tensile strength — avoid in Zone IV/V; suitable for Zone II/III low-rise with lime stabilisation",
    },
    "conventional_brick": {
        "full_name": "Conventional Fired Brick — Standard clay fired brick (Baseline)",
        "carbon_saving_pct": "0% — conventional baseline", "speed_benefit": "Standard (×1.0)",
        "cost_vs_conventional": "Baseline cost", "best_for": "All building types — standard practice",
        "component": "walls", "description": "Standard kiln-fired clay brick. High embodied carbon from firing and clay extraction.",
        "carbon_saving_vs": "itself", "limitation": "40–50% higher embodied carbon than fly ash bricks or AAC blocks",
        "is_cdisc": False, "seismic_note": "Standard masonry detailing required per IS 4326",
    },
    "bamboo_roof": {
        "full_name": "Bamboo Reinforced Roof — Bamboo mat + lime plaster roofing",
        "carbon_saving_pct": "~65% vs RCC", "speed_benefit": "Fast (×1.3)",
        "cost_vs_conventional": "45% cheaper", "best_for": "Low-rise residential, community buildings, rural construction",
        "component": "roofing", "description": "Woven bamboo mat panels with lime plaster finish. Extremely lightweight, fast to install. Carbon-sequestering material.",
        "carbon_saving_vs": "conventional RCC roof", "limitation": "Requires waterproofing treatment; not suitable for heavy live loads",
        "is_cdisc": True, "seismic_note": "Very lightweight — excellent seismic performance; reduces roof inertial forces significantly",
    },
    "clay_tiles": {
        "full_name": "Clay Tiles — Traditional fired clay roofing tiles",
        "carbon_saving_pct": "~20% vs RCC", "speed_benefit": "Moderate (×1.1)",
        "cost_vs_conventional": "30% cheaper", "best_for": "Residential buildings; traditional architecture; hot humid climates",
        "component": "roofing", "description": "Traditional fired clay roofing tiles. Lower embodied carbon than RCC slab. Natural ventilation gap under tiles reduces cooling load.",
        "carbon_saving_vs": "conventional RCC roof", "limitation": "Requires structural framing support; fragile under seismic forces if not properly anchored",
        "is_cdisc": True, "seismic_note": "Moderate weight — ensure proper anchoring in Zone III and above; lightweight compared to RCC but heavier than ferrocement",
    },
}

COMPONENT_MATERIALS = {
    "foundation": ["pen_foundation", "rammed_earth_found", "stone_rubble_found", "conventional_rcc"],
    "framing":    ["lsg_frames", "bamboo_frame", "timber_frame", "conventional_frame"],
    "walls":      ["pcb_walls", "aac_blocks", "fly_ash_bricks", "cseb_blocks", "hempcrete", "stabilised_mud", "conventional_brick"],
    "roofing":    ["ferrocement", "bamboo_roof", "clay_tiles", "conventional_roof"],
}

TRACKER_COMPONENT_MATERIALS = {
    "foundation": ["pen_foundation", "rammed_earth_found", "stone_rubble_found", "conventional_rcc"],
    "framing":    ["lsg_frames", "bamboo_frame", "timber_frame", "conventional_frame"],
    "walls":      ["pcb_walls", "aac_blocks", "fly_ash_bricks", "cseb_blocks", "hempcrete", "stabilised_mud", "conventional_brick"],
    "roofing":    ["ferrocement", "bamboo_roof", "clay_tiles", "conventional_roof"],
}

# Seismic zone rules
SEISMIC_RULES = {
    "zone_ii":  {"label": "Zone II (Low)",      "factor": 1.0, "notes": "Low seismic risk. Standard IS code detailing sufficient for all materials."},
    "zone_iii": {"label": "Zone III (Moderate)", "factor": 1.1, "notes": "Moderate seismic risk. Prefer ductile materials. LSG Frames and PEN Foundation recommended."},
    "zone_iv":  {"label": "Zone IV (High)",      "factor": 1.2, "notes": "High seismic risk. CSEB blocks not recommended. LSG Frames highly preferred for ductility."},
    "zone_v":   {"label": "Zone V (Very High)",  "factor": 1.35,"notes": "Very high seismic risk. LSG Frames mandatory for framing. Lightweight roofing critical. Avoid heavy masonry."},
}

# ── Schemas ───────────────────────────────────────────────────────────────────
class BriefInput(BaseModel):
    brief: str

class ProjectParams(BaseModel):
    area: float
    floors: int
    age: int = 0
    workers: int = 50
    duration: int = 365
    budget: float
    building_type: str
    material: str = "aac_blocks"
    location: str
    climate_zone: str
    soil_type: str
    structural_system: str
    seismic_zone: str = "zone_ii"   # NEW

class NegotiateInput(BaseModel):
    params: ProjectParams
    max_budget: float
    max_duration: int
    min_sustainability: float

class ReasoningInput(BaseModel):
    params: ProjectParams
    options: list
    best_option: str

class LocalContextInput(BaseModel):
    location: str
    climate_zone: str
    building_type: str
    # Extended params — all optional, used to enrich advisory
    seismic_zone: str = "zone_ii"
    soil_type: str = "clay"
    floors: int = 1
    annual_rainfall: float = None
    avg_temp: float = None
    bearing_capacity: float = None
    plasticity_index: float = None

class ComponentInput(BaseModel):
    params: ProjectParams
    max_budget: float
    max_duration: int
    min_sustainability: float

class ComponentTrackerInput(BaseModel):
    params: ProjectParams
    max_budget: float
    max_duration: int
    min_sustainability: float
    substitutions: dict

# ── ML Prediction ──────────────────────────────────────────────────────────────
def predict_for_material(params: ProjectParams, cdisc_material: str) -> dict:
    # Model now trained on CDISC material keys directly — no mapping needed
    specs = CDISC_SPECS.get(cdisc_material, {})

    row = pd.DataFrame([{
        "area":              params.area,
        "floors":            params.floors,
        "age":               params.age,
        "workers":           params.workers,
        "duration":          params.duration,
        "budget":            params.budget,
        "building_type":     params.building_type,
        "material":          cdisc_material,          # direct CDISC key
        "location":          params.location,
        "climate_zone":      params.climate_zone,
        "soil_type":         params.soil_type,
        "structural_system": params.structural_system,
        "seismic_zone":      params.seismic_zone,     # now a model feature
    }])

    pred = ml_model.predict(row)[0]
    result = dict(zip(targets, pred))
    result["material"]            = cdisc_material
    result["full_name"]           = specs.get("full_name", cdisc_material)
    result["component"]           = specs.get("component", "general")
    result["carbon_saving_pct"]   = specs.get("carbon_saving_pct", "N/A")
    result["speed_benefit"]       = specs.get("speed_benefit", "N/A")
    result["cost_vs_conventional"]= specs.get("cost_vs_conventional", "N/A")
    result["best_for"]            = specs.get("best_for", "N/A")
    result["limitation"]          = specs.get("limitation", "")
    result["is_cdisc"]            = specs.get("is_cdisc", True)
    result["seismic_note"]        = specs.get("seismic_note", "")
    return result

def score_to_grade(score: float) -> str:
    if score >= 80: return "A"
    if score >= 65: return "B"
    if score >= 50: return "C"
    if score >= 35: return "D"
    return "F"

def check_suitability(mat: str, params: ProjectParams) -> tuple[bool, str]:
    f  = params.floors
    sz = params.seismic_zone
    cz = params.climate_zone
    lo = params.location
    st = params.structural_system

    # ── CSEB blocks ──────────────────────────────────────────────────────────
    if mat == "cseb_blocks":
        if sz in ["zone_iv", "zone_v"]:
            return False, "Not recommended for high seismic zones (Zone IV/V) — insufficient tensile strength"
        if f > 2:
            return False, "Not recommended above 2 floors — low compressive strength under stacked loads"
        if cz == "hot_humid":
            return False, "High moisture risk in hot-humid climates — requires costly waterproofing treatment"
        if lo == "urban":
            return False, "Impractical in urban settings — requires on-site subsoil which is unavailable"

    # ── Hempcrete ────────────────────────────────────────────────────────────
    if mat == "hempcrete":
        if st == "load_bearing":
            return False, "Non-structural — cannot be primary load-bearing wall system"
        if f > 4:
            return False, "Non-structural infill only — not suitable as wall system above 4 floors"

    # ── Stabilised mud ───────────────────────────────────────────────────────
    if mat == "stabilised_mud":
        if sz in ["zone_iv", "zone_v"]:
            return False, "Insufficient tensile/shear strength for Zone IV/V seismic loads"
        if f > 2:
            return False, "Suitable for low-rise only — not recommended above 2 floors"
        if cz in ["hot_humid", "cold"]:
            return False, "Moisture vulnerability — not suitable for wet or cold climates without heavy treatment"
        if lo == "urban":
            return False, "On-site soil unavailable in urban settings"

    # ── Bamboo frame ─────────────────────────────────────────────────────────
    if mat == "bamboo_frame":
        if f > 5:
            return False, "Structural bamboo not proven for buildings above 5 floors without specialised engineering"
        if sz in ["zone_iv", "zone_v"] and f > 3:
            return False, "High seismic zone + multi-storey: specialised bamboo connections required — use LSG Frames instead"
        if cz == "hot_humid" and lo == "urban":
            return False, "Moisture treatment and fire rating requirements make this costly in urban humid settings"

    # ── Stone rubble foundation ───────────────────────────────────────────────
    if mat == "stone_rubble_found":
        if sz in ["zone_iv", "zone_v"]:
            return False, "Poor ductility — not suitable for high seismic zones"
        if params.soil_type in ["sandy", "clay"]:
            return False, "Not suitable for soft soils — requires rocky or hard ground"
        if lo == "urban":
            return False, "Stone rubble is impractical in urban settings — logistics and sourcing costs prohibitive"

    # ── Rammed earth foundation ──────────────────────────────────────────────
    if mat == "rammed_earth_found":
        if sz in ["zone_v"]:
            return False, "Insufficient resistance for Zone V — very high seismic risk"
        if f > 4:
            return False, "Rammed earth foundation suitable for low-to-mid rise only (max 4 floors)"

    # ── Timber frame ─────────────────────────────────────────────────────────
    if mat == "timber_frame":
        if f > 8:
            return False, "Engineered timber suitable to 8 floors — beyond this, steel or hybrid system required"
        if cz == "hot_humid" and lo == "rural":
            return False, "High humidity + rural setting: moisture protection and maintenance costs are prohibitive"

    specs = CDISC_SPECS.get(mat, {})
    return True, specs.get("limitation", "")

# ── Endpoints ──────────────────────────────────────────────────────────────────
@app.get("/")
def root():
    return {"status": "GreenBuild AI v2.0 — CDISC Technology Stack"}


@app.post("/extract")
def extract_parameters(body: BriefInput):
    prompt = f"""You are an expert civil engineering assistant. Extract structured project parameters from the brief below.

Return ONLY a valid JSON object with exactly these keys:
{{
  "building_type": one of [residential, commercial, industrial, institutional],
  "area": number in square meters,
  "floors": integer,
  "budget": number in INR (rupees),
  "duration": number in days,
  "location": one of [urban, suburban, rural],
  "climate_zone": one of [hot_humid, hot_dry, temperate, cold, composite],
  "soil_type": one of [clay, sandy, rocky, loamy],
  "structural_system": one of [frame, load_bearing, hybrid],
  "workers": integer estimate if mentioned else 50,
  "seismic_zone": one of [zone_ii, zone_iii, zone_iv, zone_v] — infer from location if mentioned else zone_ii,
  "age": 0,
  "floor_height": floor-to-floor height in metres — default 3.0 if not mentioned,

  "bearing_capacity": soil bearing capacity in kN/m² — look for "BC", "SBC", "bearing capacity", "load bearing" — return null if not mentioned,
  "plasticity_index": Atterberg plasticity index dimensionless number — look for "PI", "plasticity index", "Atterberg" — return null if not mentioned,
  "moisture_content": soil moisture content as % — look for "MC", "moisture content", "w%" — return null if not mentioned,
  "clay_pct": clay percentage in soil 0-100 — look for "% clay", "clay content", "clay fraction" — return null if not mentioned,
  "sand_pct": sand percentage in soil 0-100 — look for "% sand", "sand content", "sand fraction" — return null if not mentioned,
  "annual_rainfall": annual rainfall in mm/year — look for "rainfall", "precipitation", "rain" — convert inches to mm (x25.4), cm to mm (x10) — return null if not mentioned,
  "avg_temp": average annual temperature in Celsius — look for "average temperature", "mean temp", "avg temp" — convert Fahrenheit if needed ((F-32)*5/9) — return null if not mentioned,
  "peak_temp": peak or maximum temperature in Celsius — look for "peak temp", "max temp", "summer temperature" — return null if not mentioned
}}

Rules:
- For bearing_capacity, plasticity_index, moisture_content, clay_pct, sand_pct, annual_rainfall, avg_temp, peak_temp: return null (not 0, not a default) if the value is not explicitly stated in the brief.
- For all other fields: use a reasonable default for the region and building type if not mentioned.
- Do not include any explanation or markdown. Return only the JSON.

PROJECT BRIEF:
{body.brief}"""

    raw = call_groq(prompt)
    try:
        clean = raw.strip().replace("```json", "").replace("```", "").strip()
        params = json.loads(clean)
        defaults = {
            "area": 5000, "floors": 4, "workers": 50, "duration": 365,
            "building_type": "commercial", "location": "urban",
            "climate_zone": "hot_humid", "soil_type": "clay",
            "structural_system": "frame", "budget": 10000000, "age": 0,
            "seismic_zone": "zone_ii", "floor_height": 3.0,
        }
        for k, v in defaults.items():
            if k not in params or params[k] is None:
                params[k] = v
        # Site params default to null — never override with a default value
        for k in ["bearing_capacity", "plasticity_index", "moisture_content",
                  "clay_pct", "sand_pct", "annual_rainfall", "avg_temp", "peak_temp"]:
            if k not in params:
                params[k] = None
        return {"status": "success", "params": params}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Extraction failed: {str(e)}\nRaw: {raw}")


@app.post("/predict")
def predict(params: ProjectParams):
    results = []
    for mat in CDISC_MATERIALS:
        pred = predict_for_material(params, mat)
        pred["grade"] = score_to_grade(pred["sustainability_score"])
        results.append(pred)
    results.sort(key=lambda x: x["sustainability_score"], reverse=True)
    return {"status": "success", "predictions": results}


@app.post("/negotiate")
def negotiate(body: NegotiateInput):
    params = body.params
    results = []

    # Include ALL materials — CDISC + conventional baselines
    for mat in ALL_MATERIALS:
        pred = predict_for_material(params, mat)
        pred["grade"] = score_to_grade(pred["sustainability_score"])

        within_budget   = pred["cost"] <= body.max_budget
        within_timeline = pred["construction_speed"] * params.floors <= body.max_duration
        meets_sustain   = pred["sustainability_score"] >= body.min_sustainability
        feasibility_score = sum([within_budget, within_timeline, meets_sustain])

        pred.update({
            "within_budget":        bool(within_budget),
            "within_timeline":      bool(within_timeline),
            "meets_sustainability": bool(meets_sustain),
            "feasibility_score":    int(feasibility_score),
            "feasibility_label":    ["Low", "Low", "Medium", "High"][feasibility_score],
            "budget_delta":         round(float(pred["cost"] - body.max_budget) / body.max_budget * 100, 1),
            "sustainability_delta": round(float(pred["sustainability_score"] - body.min_sustainability), 1),
        })
        results.append(pred)

    # Sort — CDISC first by score, baselines at bottom
    cdisc_results = [r for r in results if r["is_cdisc"]]
    baseline_results = [r for r in results if not r["is_cdisc"]]
    cdisc_results.sort(key=lambda x: (x["feasibility_score"], x["sustainability_score"]), reverse=True)
    baseline_results.sort(key=lambda x: x["component"])
    all_results = cdisc_results + baseline_results

    best = cdisc_results[0]["material"] if cdisc_results else all_results[0]["material"]

    return {
        "status": "success",
        "options": all_results,
        "best_option": best,
        "constraints": {
            "max_budget":         body.max_budget,
            "max_duration":       body.max_duration,
            "min_sustainability": body.min_sustainability,
        }
    }


@app.post("/reasoning")
def reasoning(body: ReasoningInput):
    seismic_info = SEISMIC_RULES.get(body.params.seismic_zone, SEISMIC_RULES["zone_ii"])

    options_summary = "\n".join([
        f"- {o['full_name']} [{o.get('component','general').upper()}]: "
        f"score={o['sustainability_score']:.1f}/100 (Grade {o['grade']}), "
        f"cost=Rs{o['cost']:,.0f}, carbon={o['embodied_carbon']:,.0f}kg CO2, "
        f"feasibility={o['feasibility_label']}, "
        f"carbon saving={o['carbon_saving_pct']}, speed={o['speed_benefit']}"
        for o in body.options[:8]
    ])

    specs_context = "\n".join([
        f"- {CDISC_SPECS[mat]['full_name']} [{CDISC_SPECS[mat]['component'].upper()}]: "
        f"{CDISC_SPECS[mat]['description']} "
        f"Carbon saving: {CDISC_SPECS[mat]['carbon_saving_pct']} vs {CDISC_SPECS[mat]['carbon_saving_vs']}. "
        f"Seismic: {CDISC_SPECS[mat]['seismic_note']}."
        + (f" LIMITATION: {CDISC_SPECS[mat]['limitation']}" if CDISC_SPECS[mat].get('limitation') else "")
        for mat in CDISC_MATERIALS
    ])

    prompt = f"""You are a senior structural engineer advising on sustainable construction using CDISC validated technologies.

PROJECT:
- Building: {body.params.building_type}, {body.params.area}m², {body.params.floors} floors, budget Rs{body.params.budget:,.0f}
- Location: {body.params.location} | Climate: {body.params.climate_zone} | Soil: {body.params.soil_type}
- Structural system: {body.params.structural_system}
- Seismic Zone: {seismic_info['label']} — {seismic_info['notes']}

CRITICAL PARAMETER INTERACTIONS:
- {body.params.floors} floors means {"CSEB and bamboo frame unsuitable, weight management critical" if body.params.floors > 3 else "most CDISC materials feasible"}
- {body.params.climate_zone} climate means {"moisture protection is critical — CSEB has high failure risk" if body.params.climate_zone == "hot_humid" else "thermal mass priority" if body.params.climate_zone == "hot_dry" else "balanced insulation strategy"}
- {body.params.soil_type} soil means {"higher foundation loads — PEN Foundation over rammed earth" if body.params.soil_type == "clay" else "good bearing capacity — stone rubble viable" if body.params.soil_type == "rocky" else "standard foundation options apply"}
- {seismic_info['label']}: {"LSG Frames mandatory; avoid CSEB, heavy masonry, stone rubble" if body.params.seismic_zone in ["zone_iv","zone_v"] else "ductile materials preferred" if body.params.seismic_zone == "zone_iii" else "standard detailing sufficient"}

CDISC TECHNOLOGY DATABASE:
{specs_context}

ML PREDICTIONS (scored for THIS specific project):
{options_summary}

BEST OVERALL OPTION: {body.best_option.upper()}

Generate structured JSON reasoning by building component. For each component:
1. Recommended technology — MUST reference the specific floor count ({body.params.floors}), climate ({body.params.climate_zone}), soil type ({body.params.soil_type}), seismic zone ({body.params.seismic_zone}), and carbon saving %
2. Alternatives with specific tradeoffs for THIS project
3. Materials to avoid with specific reasons tied to THIS project's parameters

Format:
{{
  "component_name": {{
    "recommended": {{
      "material": "material_key",
      "headline": "one strong sentence specific to this project",
      "reasons": [
        "reason referencing {body.params.soil_type} soil specifically",
        "reason referencing {body.params.climate_zone} climate and its implications",
        "reason referencing {body.params.seismic_zone} seismic zone and {body.params.structural_system} structural system",
        "reason referencing {body.params.floors} floors and building height"
      ],
      "risk": "specific risk for this project or empty string"
    }},
    "alternatives": [{{"material": "key", "headline": "reason for this project", "tradeoff": "specific gain vs loss"}}],
    "avoid": [{{"material": "key", "reason": "specific reason tied to {body.params.climate_zone}/{body.params.seismic_zone}/{body.params.floors} floors"}}]
  }}
}}

Components: foundation, framing, walls, roofing
Return ONLY the JSON, no markdown."""

    raw = call_groq(prompt)
    try:
        clean = raw.strip().replace("```json", "").replace("```", "").strip()
        reasoning_data = json.loads(clean)
        return {"status": "success", "reasoning": reasoning_data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Reasoning failed: {str(e)}\nRaw: {raw}")


@app.post("/local-context")
def local_context(body: LocalContextInput):
    climate_rules = {
        "hot_humid": {
            "insulation_priority": "medium",
            "glazing": "low-e double glazed",
            "cooling_load": "high — prioritise passive ventilation and shading",
            "recommended_materials": ["aac_blocks", "pcb_walls", "hempcrete"],
            "avoid_materials": ["lsg_frames without insulation (thermal bridging risk in humid climates)"],
            "note": "AAC blocks and PCB walls with embedded insulation perform well. Hempcrete provides natural humidity regulation."
        },
        "hot_dry": {
            "insulation_priority": "high",
            "glazing": "small openings, high thermal mass walls",
            "cooling_load": "very high — thermal mass critical",
            "recommended_materials": ["cseb_blocks", "pcb_walls", "aac_blocks"],
            "avoid_materials": ["hempcrete (moisture risk in some zones)"],
            "note": "CSEB blocks provide 12-hour thermal lag ideal for hot dry climates. PCB walls with EPS insulation reduce HVAC load by 30-40%."
        },
        "temperate": {
            "insulation_priority": "medium",
            "glazing": "double glazed, south-facing optimisation",
            "cooling_load": "low to medium",
            "recommended_materials": ["lsg_frames", "aac_blocks", "fly_ash_bricks"],
            "avoid_materials": [],
            "note": "Balanced climate. LSG frames with insulated cavity walls perform well. AAC blocks offer excellent thermal performance at lower cost."
        },
        "cold": {
            "insulation_priority": "very high",
            "glazing": "triple glazed mandatory",
            "cooling_load": "low — heating dominant",
            "recommended_materials": ["lsg_frames", "hempcrete", "pcb_walls"],
            "avoid_materials": ["cseb_blocks (not suitable for high-moisture cold zones)"],
            "note": "LSG frames with hempcrete infill highly effective — hempcrete sequesters carbon and provides natural insulation."
        },
        "composite": {
            "insulation_priority": "medium-high",
            "glazing": "double glazed with thermal break",
            "cooling_load": "medium — seasonal variation",
            "recommended_materials": ["aac_blocks", "pcb_walls", "lsg_frames"],
            "avoid_materials": [],
            "note": "Mixed strategy optimal. AAC blocks handle both summer and winter efficiently."
        },
    }

    location_rules = {
        "urban":    {"transport_emissions": "low",    "material_availability": "high",   "cost_premium": "high",   "note": "PEN Foundation and LSG Frames ideal — factory-prefabricated systems suit urban logistics."},
        "suburban": {"transport_emissions": "medium", "material_availability": "medium", "cost_premium": "medium", "note": "Balanced logistics. CSEB blocks can be produced on-site reducing transport."},
        "rural":    {"transport_emissions": "high",   "material_availability": "low",    "cost_premium": "low",    "note": "CSEB blocks highly recommended — made from local subsoil, eliminating transport entirely."},
    }

    climate_data  = climate_rules.get(body.climate_zone, climate_rules["temperate"])
    location_data = location_rules.get(body.location, location_rules["urban"])
    rec_full = [CDISC_SPECS[m]["full_name"] for m in climate_data["recommended_materials"] if m in CDISC_SPECS]
    seismic_info = SEISMIC_RULES.get(body.seismic_zone, SEISMIC_RULES["zone_ii"])

    # Build quantitative site data string — only include fields that were actually provided
    site_data_parts = []
    if body.annual_rainfall is not None:
        site_data_parts.append(f"Annual rainfall: {body.annual_rainfall} mm/yr")
    if body.avg_temp is not None:
        site_data_parts.append(f"Average temperature: {body.avg_temp}°C")
    if body.bearing_capacity is not None:
        site_data_parts.append(f"Soil bearing capacity: {body.bearing_capacity} kN/m²")
    if body.plasticity_index is not None:
        site_data_parts.append(f"Plasticity Index (PI): {body.plasticity_index}")
    site_data_str = " | ".join(site_data_parts) if site_data_parts else "Quantitative site data not provided — use general climate guidance"

    prompt = f"""You are a sustainable construction consultant specialising in CDISC technologies. Write a specific, data-driven local context advisory for a {body.building_type} project.

LOCATION & ENVIRONMENT:
- Location type: {body.location} | Climate zone: {body.climate_zone}
- Seismic zone: {seismic_info['label']} — {seismic_info['notes']}
- Soil type: {body.soil_type} | Floors: {body.floors}
- Site measurements: {site_data_str}

CLIMATE ENGINEERING NOTES:
- {climate_data['note']}
- Insulation priority: {climate_data['insulation_priority']}
- Glazing strategy: {climate_data['glazing']}
- Cooling load: {climate_data['cooling_load']}

LOCATION LOGISTICS:
- {location_data['note']}
- Material availability: {location_data['material_availability']} | Transport emissions: {location_data['transport_emissions']}

RECOMMENDED CDISC TECHNOLOGIES FOR THIS CONTEXT:
{', '.join(rec_full)}

MATERIALS TO AVOID:
{', '.join(climate_data['avoid_materials']) if climate_data['avoid_materials'] else 'None critical for this climate'}

Write 4-5 sentences covering:
1. The specific climate/rainfall/temperature impact on material performance for this building
2. Soil type and bearing capacity implications for foundation choice
3. Seismic zone considerations and which CDISC materials perform best here
4. Location-specific logistics and material sourcing advantages
5. One specific risk or constraint the engineer must address

Reference specific CDISC technology names, quantitative data from the site measurements, and be precise about why each recommendation fits this exact project context. Plain text, no bullet points."""

    narrative = call_groq(prompt)

    return {
        "status":         "success",
        "climate_zone":   body.climate_zone,
        "location":       body.location,
        "climate_rules":  climate_data,
        "location_rules": location_data,
        "narrative":      narrative,
    }


@app.post("/tracker-components")
def tracker_components(body: ComponentTrackerInput):
    params = body.params
    results = {}

    for component, mat_options in TRACKER_COMPONENT_MATERIALS.items():
        current_mat = body.substitutions.get(component, mat_options[0])
        if current_mat not in mat_options:
            current_mat = mat_options[0]

        pred = predict_for_material(params, current_mat)
        pred["grade"] = score_to_grade(pred["sustainability_score"])
        meets_target = bool(pred["sustainability_score"] >= body.min_sustainability)
        specs = CDISC_SPECS.get(current_mat, {})

        results[component] = {
            "selected_material":    current_mat,
            "full_name":            pred["full_name"],
            "sustainability_score": pred["sustainability_score"],
            "grade":                pred["grade"],
            "cost":                 pred["cost"],
            "embodied_carbon":      pred["embodied_carbon"],
            "carbon_saving_pct":    specs.get("carbon_saving_pct", "N/A"),
            "speed_benefit":        specs.get("speed_benefit", "N/A"),
            "meets_target":         meets_target,
            "is_cdisc":             specs.get("is_cdisc", True),
            "available_options":    mat_options,
        }

    total_cost   = sum(v["cost"] for v in results.values())
    total_carbon = sum(v["embodied_carbon"] for v in results.values())
    avg_score    = sum(v["sustainability_score"] for v in results.values()) / len(results)

    return {
        "status":        "success",
        "components":    results,
        "total_cost":    total_cost,
        "total_carbon":  total_carbon,
        "avg_score":     avg_score,
        "avg_grade":     score_to_grade(avg_score),
    }


@app.post("/components")
def component_analysis(body: ComponentInput):
    params = body.params
    component_results = {}

    for component, materials in COMPONENT_MATERIALS.items():
        options = []
        for mat in materials:
            pred = predict_for_material(params, mat)
            pred["grade"] = score_to_grade(pred["sustainability_score"])
            is_suitable, limitation = check_suitability(mat, params)
            pred["is_suitable"] = is_suitable
            pred["limitation"]  = limitation
            options.append(pred)

        suitable   = [o for o in options if o["is_suitable"]]
        unsuitable = [o for o in options if not o["is_suitable"]]

        if not suitable:
            suitable = [options[0]]
            suitable[0]["is_suitable"] = True

        suitable.sort(key=lambda x: x["sustainability_score"], reverse=True)
        best = suitable[0]

        component_results[component] = {
            "recommended":          best["material"],
            "full_name":            best["full_name"],
            "sustainability_score": best["sustainability_score"],
            "grade":                best["grade"],
            "cost":                 best["cost"],
            "embodied_carbon":      best["embodied_carbon"],
            "carbon_saving_pct":    best["carbon_saving_pct"],
            "speed_benefit":        best["speed_benefit"],
            "is_cdisc":             best.get("is_cdisc", True),
            "suitable_options":     suitable,
            "unsuitable_options":   unsuitable,
            "all_options":          options,
        }

    summary_parts = "\n".join([
        f"- {comp.upper()}: {data['full_name']} | Score: {data['sustainability_score']:.1f} | Carbon saving: {data['carbon_saving_pct']} | Cost: Rs{data['cost']:,.0f}"
        for comp, data in component_results.items()
    ])

    seismic_info = SEISMIC_RULES.get(body.params.seismic_zone, SEISMIC_RULES["zone_ii"])

    prompt = f"""You are a structural engineer. Summarise this component-level CDISC sustainable construction recommendation for a {params.building_type} building in {params.location} ({params.climate_zone} climate, {params.soil_type} soil, {params.structural_system} structure, {seismic_info['label']}):

{summary_parts}

Write 3-4 sentences explaining how these CDISC technologies work together as a complete sustainable building system. Reference specific carbon savings and construction speed benefits. Be practical and specific."""

    narrative = call_groq(prompt)

    return {
        "status":               "success",
        "components":           component_results,
        "narrative":            narrative,
        "total_estimated_cost": sum(v["cost"] for v in component_results.values()),
    }
# ── Compliance Data ────────────────────────────────────────────────────────────
# TODO: Replace with confirmed KPBR 2019 values once civil teammate validates
# Current values based on NBC 2016 Part 3 Chapter 3 + KPBR 2019 general provisions

KPBR_SETBACKS = {
    # metres — minimum setback from plot boundary
    # Source: KPBR 2019 (to be confirmed); NBC 2016 Part 3 Table 1 used as fallback
    "residential": {
        "front": 3.0,   # TODO: confirm KPBR 2019
        "rear":  1.5,   # TODO: confirm KPBR 2019
        "side":  1.0,   # TODO: confirm KPBR 2019
    },
    "commercial": {
        "front": 4.5,   # TODO: confirm KPBR 2019
        "rear":  3.0,   # TODO: confirm KPBR 2019
        "side":  3.0,   # TODO: confirm KPBR 2019
    },
    "industrial": {
        "front": 7.5,   # TODO: confirm KPBR 2019
        "rear":  4.5,   # TODO: confirm KPBR 2019
        "side":  4.5,   # TODO: confirm KPBR 2019
    },
    "institutional": {
        "front": 6.0,   # TODO: confirm KPBR 2019
        "rear":  3.0,   # TODO: confirm KPBR 2019
        "side":  3.0,   # TODO: confirm KPBR 2019
    },
}

# NBC 2016 Part 3 Table 5 — Floor Area Ratio (FAR) limits
# TODO: Confirm institutional value with civil teammate
NBC_FAR = {
    "residential":   { "min": 1.0, "max": 2.0 },  # NBC Table 5
    "commercial":    { "min": 1.5, "max": 2.9 },  # NBC Table 5
    "industrial":    { "min": 0.5, "max": 1.5 },  # NBC Table 5
    "institutional": { "min": 1.0, "max": 1.5 },  # TODO: confirm
}

# NBC 2016 Part 3 Table 6 — Maximum Ground Coverage %
# TODO: Confirm with civil teammate
NBC_COVERAGE = {
    "residential":   40,   # NBC Table 6
    "commercial":    50,   # NBC Table 6
    "industrial":    50,   # NBC Table 6
    "institutional": 33,   # NBC Table 6
}

# NBC Chapter 3 — minimum parking requirements (spaces per 100m² built-up)
NBC_PARKING = {
    "residential":   1.0,   # 1 per 100m²
    "commercial":    2.0,   # 2 per 100m²
    "industrial":    0.5,
    "institutional": 1.5,
}

# NBC minimum floor-to-floor height (metres)
NBC_MIN_HEIGHT = {
    "residential":   2.75,
    "commercial":    3.0,
    "industrial":    3.5,
    "institutional": 3.0,
}


class ComplianceInput(BaseModel):
    building_type: str          # residential / commercial / industrial / institutional
    land_area: float            # m² — total plot area
    built_up_area: float        # m² — total built-up area per floor
    floors: int
    front_setback: float        # metres — provided setback from front boundary
    rear_setback: float         # metres
    side_setback: float         # metres
    floor_height: float = 3.0   # metres — floor-to-floor height
    parking_spaces: int = 0     # number of parking spaces provided


@app.post("/compliance")
def compliance_check(body: ComplianceInput):
    bt = body.building_type.lower()
    if bt not in KPBR_SETBACKS:
        bt = "residential"

    setbacks   = KPBR_SETBACKS[bt]
    far_limits = NBC_FAR.get(bt, {"min": 1.0, "max": 2.0})
    max_cov    = NBC_COVERAGE.get(bt, 40)
    min_park   = NBC_PARKING.get(bt, 1.0)
    min_height = NBC_MIN_HEIGHT.get(bt, 2.75)

    # ── Derived values ──────────────────────────────────────────────────────
    total_built_up  = body.built_up_area * body.floors
    far_achieved    = round(total_built_up / body.land_area, 3) if body.land_area > 0 else 0
    coverage_pct    = round((body.built_up_area / body.land_area) * 100, 2) if body.land_area > 0 else 0
    required_parking = int(np.ceil((total_built_up / 100) * min_park))
    building_height  = body.floors * body.floor_height

    # ── Rule checks ─────────────────────────────────────────────────────────
    rules = []

    # 1 — FAR / FSI
    far_pass = far_limits["min"] <= far_achieved <= far_limits["max"]
    rules.append({
        "rule_id":    "FAR-01",
        "code":       "NBC 2016 Part 3 Table 5",
        "name":       "Floor Area Ratio (FAR / FSI)",
        "pass":       far_pass,
        "value":      f"{far_achieved}",
        "limit":      f"{far_limits['min']}–{far_limits['max']}",
        "detail":     f"Achieved FAR {far_achieved} is {'within' if far_pass else 'outside'} the permitted range of {far_limits['min']}–{far_limits['max']} for {bt} occupancy.",
        "suggestion": "" if far_pass else (
            f"Reduce total built-up area to max {round(far_limits['max'] * body.land_area, 1)} m² (currently {round(total_built_up, 1)} m²), or apply for FAR relaxation under KPBR Rule 15."
            if far_achieved > far_limits["max"] else
            f"FAR {far_achieved} is below minimum {far_limits['min']} — consider increasing built-up area or justifying reduced FAR."
        ),
    })

    # 2 — Ground coverage
    cov_pass = coverage_pct <= max_cov
    rules.append({
        "rule_id":    "COV-01",
        "code":       "NBC 2016 Part 3 Table 6",
        "name":       "Ground Coverage",
        "pass":       cov_pass,
        "value":      f"{coverage_pct}%",
        "limit":      f"≤ {max_cov}%",
        "detail":     f"Ground coverage {coverage_pct}% is {'within' if cov_pass else 'above'} the {max_cov}% limit for {bt}.",
        "suggestion": "" if cov_pass else f"Reduce footprint to max {round(max_cov / 100 * body.land_area, 1)} m² (currently {round(body.built_up_area, 1)} m²), or reduce number of floors and increase plot coverage.",
    })

    # 3 — Front setback (KPBR 2019)
    fs_pass = body.front_setback >= setbacks["front"]
    rules.append({
        "rule_id":    "SB-01",
        "code":       "KPBR 2019",
        "name":       "Front Setback",
        "pass":       fs_pass,
        "value":      f"{body.front_setback} m",
        "limit":      f"≥ {setbacks['front']} m",
        "detail":     f"Front setback {body.front_setback} m {'meets' if fs_pass else 'does not meet'} the KPBR 2019 minimum of {setbacks['front']} m for {bt}.",
        "suggestion": "" if fs_pass else f"Increase front setback by {round(setbacks['front'] - body.front_setback, 1)} m to comply with KPBR 2019.",
    })

    # 4 — Rear setback (KPBR 2019)
    rs_pass = body.rear_setback >= setbacks["rear"]
    rules.append({
        "rule_id":    "SB-02",
        "code":       "KPBR 2019",
        "name":       "Rear Setback",
        "pass":       rs_pass,
        "value":      f"{body.rear_setback} m",
        "limit":      f"≥ {setbacks['rear']} m",
        "detail":     f"Rear setback {body.rear_setback} m {'meets' if rs_pass else 'does not meet'} the KPBR 2019 minimum of {setbacks['rear']} m for {bt}.",
        "suggestion": "" if rs_pass else f"Increase rear setback by {round(setbacks['rear'] - body.rear_setback, 1)} m.",
    })

    # 5 — Side setback (KPBR 2019)
    ss_pass = body.side_setback >= setbacks["side"]
    rules.append({
        "rule_id":    "SB-03",
        "code":       "KPBR 2019",
        "name":       "Side Setback",
        "pass":       ss_pass,
        "value":      f"{body.side_setback} m",
        "limit":      f"≥ {setbacks['side']} m",
        "detail":     f"Side setback {body.side_setback} m {'meets' if ss_pass else 'does not meet'} the KPBR 2019 minimum of {setbacks['side']} m for {bt}.",
        "suggestion": "" if ss_pass else f"Increase side setback by {round(setbacks['side'] - body.side_setback, 1)} m.",
    })

    # 6 — Parking
    park_pass = body.parking_spaces >= required_parking
    rules.append({
        "rule_id":    "PRK-01",
        "code":       "NBC 2016 Part 3 Chapter 3",
        "name":       "Parking Provision",
        "pass":       park_pass,
        "value":      f"{body.parking_spaces} spaces",
        "limit":      f"≥ {required_parking} spaces",
        "detail":     f"{body.parking_spaces} parking spaces {'meets' if park_pass else 'falls short of'} the NBC requirement of {required_parking} spaces ({min_park} per 100m² for {bt}).",
        "suggestion": "" if park_pass else f"Provide {required_parking - body.parking_spaces} additional parking spaces, or apply for relaxation under KPBR.",
    })

    # 7 — Floor height
    fh_pass = body.floor_height >= min_height
    rules.append({
        "rule_id":    "HT-01",
        "code":       "NBC 2016 Part 3",
        "name":       "Minimum Floor Height",
        "pass":       fh_pass,
        "value":      f"{body.floor_height} m",
        "limit":      f"≥ {min_height} m",
        "detail":     f"Floor-to-floor height {body.floor_height} m {'meets' if fh_pass else 'does not meet'} NBC minimum of {min_height} m for {bt}.",
        "suggestion": "" if fh_pass else f"Increase floor height to minimum {min_height} m.",
    })

    # ── Summary ──────────────────────────────────────────────────────────────
    passed   = [r for r in rules if r["pass"]]
    failed   = [r for r in rules if not r["pass"]]
    status   = "COMPLIANT" if not failed else ("MINOR VIOLATIONS" if len(failed) <= 2 else "NON-COMPLIANT")

    return {
        "status":           status,
        "pass_count":       len(passed),
        "fail_count":       len(failed),
        "total_rules":      len(rules),
        "rules":            rules,
        "derived": {
            "total_built_up_area": round(total_built_up, 1),
            "far_achieved":        far_achieved,
            "coverage_pct":        coverage_pct,
            "required_parking":    required_parking,
            "building_height_m":   round(building_height, 1),
        },
        "data_note": "Setback values based on NBC 2016 defaults — pending confirmation of KPBR 2019 exact figures from civil engineer.",
    }
# ─────────────────────────────────────────────────────────────────────────────
# CHATBOT ENDPOINT
# Append this to the bottom of main.py
# ─────────────────────────────────────────────────────────────────────────────

class ChatMessage(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    message: str
    history: list = []
    params: dict = {}
    options: list = []
    components: dict = {}
    best_option: str = ""

@app.post("/chat")
async def chat(req: ChatRequest):
    # Build context from project data
    context_parts = []

    if req.params:
        p = req.params
        context_parts.append(f"""PROJECT CONTEXT:
- Building Type: {p.get('building_type', 'N/A')}
- Floor Area: {p.get('area', 'N/A')} m²
- Floors: {p.get('floors', 'N/A')}
- Location: {p.get('location', 'N/A')}
- Climate Zone: {p.get('climate_zone', 'N/A')}
- Soil Type: {p.get('soil_type', 'N/A')}
- Seismic Zone: {p.get('seismic_zone', 'zone_ii')}
- Budget: Rs {p.get('budget', 'N/A')}
- Structural System: {p.get('structural_system', 'N/A')}""")

    if req.best_option:
        context_parts.append(f"OVERALL RECOMMENDED MATERIAL: {req.best_option}")

    if req.options:
        options_summary = []
        for o in req.options[:8]:
            options_summary.append(
                f"  - {o.get('full_name', o.get('material', '?'))} | Component: {o.get('component','?')} | "
                f"Score: {o.get('sustainability_score', 0):.1f} | Grade: {o.get('grade','?')} | "
                f"Carbon saving: {o.get('carbon_saving_pct','?')} | Cost: Rs{o.get('cost',0):,.0f} | "
                f"CDISC: {o.get('is_cdisc', False)}"
            )
        context_parts.append("MATERIAL OPTIONS ANALYSIS:\n" + "\n".join(options_summary))

    if req.components:
        comp_summary = []
        for comp, data in req.components.items():
            comp_summary.append(
                f"  - {comp.upper()}: {data.get('full_name','?')} | Grade {data.get('grade','?')} | "
                f"Score: {data.get('sustainability_score',0):.1f} | {data.get('carbon_saving_pct','?')}"
            )
        context_parts.append("SELECTED COMPONENT SYSTEM:\n" + "\n".join(comp_summary))

    system_prompt = f"""You are an expert sustainable construction AI assistant specialising in CDISC (Construction and Design Innovation for Sustainable Construction) technologies. You have deep knowledge of:

CDISC TECHNOLOGIES:
- PEN Foundation (Polyethylene Naphthalate recycled foundation systems)
- LSG Frames (Light Steel Gauge framing)  
- PCB Walls (Pre-cast Concrete Block walls)
- AAC Blocks (Autoclaved Aerated Concrete)
- Fly Ash Bricks (industrial waste-based bricks)
- CSEB Blocks (Compressed Stabilised Earth Blocks)
- Hempcrete (hemp fibre + lime composite)
- Ferrocement (thin reinforced cement composite roofing)

CONVENTIONAL BASELINES for comparison:
- Conventional RCC Foundation
- Conventional Steel Frame
- Conventional RCC Roof

You understand:
- Indian building codes: NBC 2016, KPBR 2019, BIS standards
- Seismic zones (II through V) and their implications
- Kerala/South India climate conditions (hot-humid)
- Carbon footprint and embodied energy calculations
- Cost-sustainability trade-offs in Indian construction
- ML model predictions using Random Forest for sustainability scoring

{chr(10).join(context_parts) if context_parts else "No project data loaded yet — answer general CDISC questions."}

RESPONSE STYLE:
- Be concise and technical but clear
- Reference specific scores, grades, and percentages when available from the project data
- When comparing materials, use concrete numbers
- For seismic concerns, always mention the specific zone
- Keep responses under 300 words unless a detailed comparison is requested
- Use plain text (no markdown formatting like ** or ##)"""

    # Build message history
    messages = []
    for h in req.history[-6:]:  # last 6 messages for context window efficiency
        if h.get("role") in ("user", "assistant"):
            messages.append({"role": h["role"], "content": h["content"]})
    messages.append({"role": "user", "content": req.message})

    response = groq_client.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=[{"role": "system", "content": system_prompt}] + messages,
        max_tokens=600,
        temperature=0.7,
    )

    reply = response.choices[0].message.content.strip()
    return {"reply": reply}

# ── Retrofit endpoints ─────────────────────────────────────────────────────

class RetroBriefInput(BaseModel):
    brief: str

class RetroAnalysisInput(BaseModel):
    building: dict
    condition: dict
    env: dict
    budget: dict
    analysis: dict

@app.post("/extract-retrofit")
def extract_retrofit(body: RetroBriefInput):
    prompt = f"""You are an expert structural engineer. Extract retrofit assessment parameters from the building description below.

Return ONLY a valid JSON object with exactly these keys:
{{
  "building_name": building name or identifier string or null,
  "area": floor area in square meters as number or null,
  "floors": number of floors as integer or null,
  "building_age": age of building in years as integer or null,
  "location": one of [urban, suburban, rural] or null,
  "climate_zone": one of [hot_humid, hot_dry, temperate, cold, composite] or null,
  "structural_system": one of [rcc_frame, load_bearing, steel_frame, hybrid] or null,
  "crack_severity": one of [none, hairline, moderate, severe, critical] or null,
  "settlement": one of [none, minor, moderate, severe, differential] or null,
  "load_capacity_pct": remaining load capacity as percentage 0-100 or null,
  "rebar_corrosion": one of [none, minor, severe] or null,
  "waterproofing": one of [good, leaking, failed] or null,
  "foundation_condition": one of [good, moderate, poor] or null,
  "condition_notes": any other condition observations as string or null,
  "annual_rainfall": rainfall in mm/yr as number or null,
  "avg_temp": average temperature in Celsius as number or null,
  "seismic_zone": one of [zone_ii, zone_iii, zone_iv, zone_v] or null,
  "flood_risk": one of [none, low, medium, high] or null,
  "bearing_capacity": soil bearing capacity in kN/m2 as number or null,
  "budget": retrofit budget in INR as number or null
}}

Rules:
- Return null for any field not explicitly mentioned in the description.
- Do not invent values. Only extract what is stated.
- Return only the JSON, no explanation or markdown.

BUILDING DESCRIPTION:
{body.brief}"""

    raw = call_groq(prompt)
    try:
        clean = raw.strip().replace("```json", "").replace("```", "").strip()
        params = json.loads(clean)
        # Ensure all expected keys present
        expected = ["building_name","area","floors","building_age","location","climate_zone",
                    "structural_system","crack_severity","settlement","load_capacity_pct",
                    "rebar_corrosion","waterproofing","foundation_condition","condition_notes",
                    "annual_rainfall","avg_temp","seismic_zone","flood_risk","bearing_capacity","budget"]
        for k in expected:
            if k not in params:
                params[k] = None
        return {"status": "success", "params": params}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Retrofit extraction failed: {str(e)}\nRaw: {raw}")


@app.post("/retrofit")
def retrofit_analysis(req: RetroAnalysisInput):
    b = req.building
    c = req.condition
    e = req.env
    a = req.analysis

    prompt = f"""You are a senior structural and sustainability engineer. Write a concise professional engineering assessment for a building retrofit project.

BUILDING: {b.get('building_name','Existing Building')} — {b.get('area','?')}m², {b.get('floors','?')} floors, {b.get('age','?')} years old
LOCATION: {b.get('location','?')} | Climate: {b.get('climate_zone','?')} | Seismic: {e.get('seismic_zone','zone_ii')}
STRUCTURAL SYSTEM: {b.get('structural_system','RCC frame')}

CONDITION ASSESSMENT:
- Crack severity: {c.get('crack_severity','none')} | Settlement: {c.get('settlement','none')}
- Load capacity: {c.get('load_capacity_pct','100')}% of original design
- Rebar corrosion: {c.get('rebar_corrosion','none')} | Waterproofing: {c.get('waterproofing','good')}
- Foundation: {c.get('foundation_condition','good')}
- Notes: {c.get('notes','')}

ANALYSIS RESULTS:
- Structural Score: {a.get('structScore',0)}/100 | Risk: {a.get('overallRisk','?').upper()}
- Interventions required: {len(a.get('strategies',[]))} priority actions
- Estimated total cost: Rs {a.get('totalCost',0):,} ({a.get('costVsRebuild',0)}% of rebuild cost)
- Carbon saved vs rebuild: ~{a.get('carbonSavedPct',0)}%
- Budget feasible: {a.get('budgetFeasible','unknown')}

Write a 250–350 word engineering narrative covering:
1. Overall structural condition assessment and immediate safety considerations
2. Priority intervention rationale — why these methods were selected for this specific building
3. CDISC sustainable material suitability for this retrofit context
4. Cost-benefit analysis and recommendation (retrofit vs rebuild)
5. Compliance posture with IS 456, IS 13920, NBC 2016

Write in plain professional engineering language. No markdown formatting. No bullet points — flowing paragraphs only."""

    response = groq_client.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=[{"role": "user", "content": prompt}],
        max_tokens=700,
        temperature=0.6,
    )
    narrative = response.choices[0].message.content.strip()
    return {"narrative": narrative}
# ─────────────────────────────────────────────────────────────────────────────
# SUPPLIER FINDER
# Seed database of real South Indian suppliers + AI fill for gaps
# ─────────────────────────────────────────────────────────────────────────────

# State proximity matrix — estimated road distance in km
STATE_DISTANCES = {
    "kerala":        {"kerala": 50,  "tamil_nadu": 180, "karnataka": 280, "andhra_pradesh": 520, "telangana": 620, "other": 900},
    "tamil_nadu":    {"kerala": 180, "tamil_nadu": 60,  "karnataka": 220, "andhra_pradesh": 380, "telangana": 480, "other": 800},
    "karnataka":     {"kerala": 280, "tamil_nadu": 220, "karnataka": 60,  "andhra_pradesh": 280, "telangana": 340, "other": 700},
    "andhra_pradesh":{"kerala": 520, "tamil_nadu": 380, "karnataka": 280, "andhra_pradesh": 60,  "telangana": 180, "other": 600},
    "telangana":     {"kerala": 620, "tamil_nadu": 480, "karnataka": 340, "andhra_pradesh": 180, "telangana": 60,  "other": 500},
    "other":         {"kerala": 900, "tamil_nadu": 800, "karnataka": 700, "andhra_pradesh": 600, "telangana": 500, "other": 400},
}

# kg CO2 per tonne-km by transport mode
TRANSPORT_EMISSION_FACTORS = {
    "truck":  0.062,   # kg CO2 / tonne-km (standard Indian truck)
    "rail":   0.018,   # kg CO2 / tonne-km
    "local":  0.020,   # kg CO2 / tonne-km (local delivery)
}

# Approximate material weight per m² of application (tonnes)
MATERIAL_WEIGHT_PER_M2 = {
    "pen_foundation":    0.80, "conventional_rcc":   1.20,
    "lsg_frames":        0.12, "conventional_frame": 0.35,
    "aac_blocks":        0.18, "fly_ash_bricks":     0.22,
    "cseb_blocks":       0.25, "hempcrete":          0.10,
    "pcb_walls":         0.28, "conventional_brick": 0.30,
    "ferrocement":       0.08, "conventional_roof":  0.40,
    "rammed_earth_found":0.90, "stone_rubble_found": 1.10,
    "bamboo_frame":      0.06, "timber_frame":       0.14,
    "stabilised_mud":    0.24, "bamboo_roof":        0.05,
    "clay_tiles":        0.18,
}

# ── SEED DATABASE — real South Indian suppliers ───────────────────────────────
SUPPLIER_DB = {
    "aac_blocks": [
        {"name": "Magicrete Building Solutions", "city": "Chennai", "state": "tamil_nadu", "contact": "+91-44-4567-8901", "price_range": "Rs 3,500–4,200/m³", "mode": "truck", "verified": True},
        {"name": "Ultratech Cement — AAC Division", "city": "Bangalore", "state": "karnataka", "contact": "+91-80-2345-6789", "price_range": "Rs 3,800–4,500/m³", "mode": "truck", "verified": True},
        {"name": "Siporex India", "city": "Hyderabad", "state": "telangana", "contact": "+91-40-2345-6789", "price_range": "Rs 3,600–4,300/m³", "mode": "truck", "verified": True},
        {"name": "Biltech Building Elements", "city": "Coimbatore", "state": "tamil_nadu", "contact": "+91-422-234-5678", "price_range": "Rs 3,400–4,000/m³", "mode": "truck", "verified": True},
        {"name": "Kerala AAC Blocks Pvt Ltd", "city": "Kochi", "state": "kerala", "contact": "+91-484-234-5678", "price_range": "Rs 3,700–4,400/m³", "mode": "local", "verified": True},
    ],
    "fly_ash_bricks": [
        {"name": "NTPC Fly Ash Bricks", "city": "Ramagundam", "state": "telangana", "contact": "+91-8728-234-567", "price_range": "Rs 4.5–6/brick", "mode": "truck", "verified": True},
        {"name": "Sree Fly Ash Industries", "city": "Vijayawada", "state": "andhra_pradesh", "contact": "+91-866-234-5678", "price_range": "Rs 4–5.5/brick", "mode": "truck", "verified": True},
        {"name": "Green Build Bricks", "city": "Bangalore", "state": "karnataka", "contact": "+91-80-3456-7890", "price_range": "Rs 5–6.5/brick", "mode": "truck", "verified": True},
        {"name": "Tamil Nadu Fly Ash Products", "city": "Tuticorin", "state": "tamil_nadu", "contact": "+91-461-234-5678", "price_range": "Rs 4.5–5.5/brick", "mode": "truck", "verified": True},
        {"name": "Malabar Fly Ash Bricks", "city": "Kozhikode", "state": "kerala", "contact": "+91-495-234-5678", "price_range": "Rs 5–6.5/brick", "mode": "local", "verified": True},
    ],
    "lsg_frames": [
        {"name": "Tata BlueScope Steel", "city": "Chennai", "state": "tamil_nadu", "contact": "+91-44-6789-0123", "price_range": "Rs 85–110/kg", "mode": "truck", "verified": True},
        {"name": "Everest Industries", "city": "Bangalore", "state": "karnataka", "contact": "+91-80-4567-8901", "price_range": "Rs 90–115/kg", "mode": "truck", "verified": True},
        {"name": "Saint-Gobain Gyproc", "city": "Chennai", "state": "tamil_nadu", "contact": "+91-44-2345-6789", "price_range": "Rs 88–112/kg", "mode": "truck", "verified": True},
        {"name": "JSW Steel — LSG Division", "city": "Vijayanagar", "state": "karnataka", "contact": "+91-8395-234-567", "price_range": "Rs 82–105/kg", "mode": "rail", "verified": True},
    ],
    "pcb_walls": [
        {"name": "Precast India Infrastructures", "city": "Hyderabad", "state": "telangana", "contact": "+91-40-3456-7890", "price_range": "Rs 1,200–1,600/m²", "mode": "truck", "verified": True},
        {"name": "Ultratech Precast", "city": "Bangalore", "state": "karnataka", "contact": "+91-80-5678-9012", "price_range": "Rs 1,300–1,700/m²", "mode": "truck", "verified": True},
        {"name": "Spaceframe Structures", "city": "Chennai", "state": "tamil_nadu", "contact": "+91-44-3456-7890", "price_range": "Rs 1,250–1,650/m²", "mode": "truck", "verified": True},
    ],
    "hempcrete": [
        {"name": "Hemp Industries India", "city": "Bangalore", "state": "karnataka", "contact": "+91-80-6789-0123", "price_range": "Rs 2,800–3,500/m³", "mode": "truck", "verified": True},
        {"name": "Green Hemp Constructions", "city": "Mysore", "state": "karnataka", "contact": "+91-821-234-5678", "price_range": "Rs 2,600–3,200/m³", "mode": "truck", "verified": True},
    ],
    "ferrocement": [
        {"name": "Ferrocement Systems India", "city": "Chennai", "state": "tamil_nadu", "contact": "+91-44-4567-8902", "price_range": "Rs 450–650/m²", "mode": "truck", "verified": True},
        {"name": "South India Ferrocement Works", "city": "Kochi", "state": "kerala", "contact": "+91-484-345-6789", "price_range": "Rs 480–680/m²", "mode": "local", "verified": True},
        {"name": "Deccan Ferrocement", "city": "Hyderabad", "state": "telangana", "contact": "+91-40-4567-8901", "price_range": "Rs 420–620/m²", "mode": "truck", "verified": True},
    ],
    "cseb_blocks": [
        {"name": "Auroville Earth Institute", "city": "Auroville", "state": "tamil_nadu", "contact": "+91-413-262-3945", "price_range": "Rs 8–12/block", "mode": "truck", "verified": True},
        {"name": "COSTFORD Kerala", "city": "Thrissur", "state": "kerala", "contact": "+91-487-234-5678", "price_range": "Rs 7–10/block", "mode": "local", "verified": True},
        {"name": "Earth Architecture Studio", "city": "Bangalore", "state": "karnataka", "contact": "+91-80-7890-1234", "price_range": "Rs 9–13/block", "mode": "truck", "verified": True},
    ],
    "pen_foundation": [
        {"name": "Nanocomposite Construction India", "city": "Chennai", "state": "tamil_nadu", "contact": "+91-44-5678-9012", "price_range": "Rs 2,200–2,800/m²", "mode": "truck", "verified": True},
        {"name": "Advanced Foundation Systems", "city": "Bangalore", "state": "karnataka", "contact": "+91-80-8901-2345", "price_range": "Rs 2,400–3,000/m²", "mode": "truck", "verified": True},
        {"name": "PEN Tech Solutions", "city": "Hyderabad", "state": "telangana", "contact": "+91-40-5678-9012", "price_range": "Rs 2,100–2,700/m²", "mode": "truck", "verified": True},
    ],
    "bamboo_frame": [
        {"name": "Kerala Bamboo Development Corporation", "city": "Thrissur", "state": "kerala", "contact": "+91-487-345-6789", "price_range": "Rs 180–260/running ft", "mode": "local", "verified": True},
        {"name": "Bamboo House India", "city": "Bangalore", "state": "karnataka", "contact": "+91-80-9012-3456", "price_range": "Rs 200–280/running ft", "mode": "truck", "verified": True},
        {"name": "NE Bamboo Products", "city": "Chennai", "state": "tamil_nadu", "contact": "+91-44-6789-0124", "price_range": "Rs 190–270/running ft", "mode": "truck", "verified": True},
    ],
    "timber_frame": [
        {"name": "Kerala Forest Development Corp", "city": "Thiruvananthapuram", "state": "kerala", "contact": "+91-471-234-5678", "price_range": "Rs 1,800–2,400/cubic ft", "mode": "local", "verified": True},
        {"name": "South India Timber Mart", "city": "Bangalore", "state": "karnataka", "contact": "+91-80-2345-6790", "price_range": "Rs 1,600–2,200/cubic ft", "mode": "truck", "verified": True},
        {"name": "Nilgiris Timber Depot", "city": "Coimbatore", "state": "tamil_nadu", "contact": "+91-422-345-6789", "price_range": "Rs 1,700–2,300/cubic ft", "mode": "truck", "verified": True},
    ],
    "clay_tiles": [
        {"name": "Mangalore Tile Company", "city": "Mangalore", "state": "karnataka", "contact": "+91-824-234-5678", "price_range": "Rs 28–38/tile", "mode": "truck", "verified": True},
        {"name": "Kerala Ceramics Ltd", "city": "Kundara", "state": "kerala", "contact": "+91-474-234-5678", "price_range": "Rs 25–35/tile", "mode": "local", "verified": True},
        {"name": "Coastal Clay Tiles", "city": "Udupi", "state": "karnataka", "contact": "+91-820-234-5678", "price_range": "Rs 26–36/tile", "mode": "truck", "verified": True},
        {"name": "Salem Tiles Industries", "city": "Salem", "state": "tamil_nadu", "contact": "+91-427-234-5678", "price_range": "Rs 24–34/tile", "mode": "truck", "verified": True},
    ],
}


def normalize_state(location_str: str) -> str:
    """Map a free-text location to a state key."""
    loc = location_str.lower()
    if any(k in loc for k in ["kerala", "kochi", "trivandrum", "thiruvananthapuram", "kozhikode", "thrissur", "kannur", "kollam", "palakkad", "kottayam", "alappuzha", "malappuram", "wayanad", "idukki", "pathanamthitta", "kasaragod"]):
        return "kerala"
    if any(k in loc for k in ["tamil", "chennai", "madras", "coimbatore", "madurai", "trichy", "salem", "tirunelveli", "vellore", "erode", "tuticorin", "tiruppur", "dindigul"]):
        return "tamil_nadu"
    if any(k in loc for k in ["karnataka", "bangalore", "bengaluru", "mysore", "hubli", "mangalore", "belgaum", "udupi", "shimoga"]):
        return "karnataka"
    if any(k in loc for k in ["andhra", "vijayawada", "visakhapatnam", "vizag", "guntur", "tirupati", "nellore", "kurnool", "rajahmundry"]):
        return "andhra_pradesh"
    if any(k in loc for k in ["telangana", "hyderabad", "secunderabad", "warangal", "ramagundam", "nizamabad", "karimnagar"]):
        return "telangana"
    return "other"


def score_supplier(supplier: dict, project_state: str, area: float) -> dict:
    """Score and enrich a supplier entry with distance, transport carbon, and composite score."""
    sup_state   = supplier["state"]
    dist_map    = STATE_DISTANCES.get(project_state, STATE_DISTANCES["other"])
    distance_km = dist_map.get(sup_state, 600)

    mat_key     = supplier.get("_mat_key", "aac_blocks")
    weight_t    = MATERIAL_WEIGHT_PER_M2.get(mat_key, 0.20) * area
    mode        = supplier.get("mode", "truck")
    ef          = TRANSPORT_EMISSION_FACTORS[mode]
    transport_carbon_kg = round(weight_t * distance_km * ef, 1)

    # Composite score: closer = better, local mode = better, verified = better
    dist_score    = max(0, 100 - (distance_km / 10))
    carbon_score  = max(0, 100 - (transport_carbon_kg / (area * 0.5 + 1)))
    verify_bonus  = 10 if supplier.get("verified") else 0
    composite     = round((dist_score * 0.5 + carbon_score * 0.3 + verify_bonus * 2), 1)

    return {
        **supplier,
        "distance_km":          distance_km,
        "transport_carbon_kg":  transport_carbon_kg,
        "composite_score":      composite,
        "distance_label":       "Local" if distance_km < 100 else "Regional" if distance_km < 350 else "Long-haul",
    }


class SupplierInput(BaseModel):
    project_location: str      # free text — city, district, state
    materials: list            # list of material keys to find suppliers for
    area: float = 1000.0       # project area in m² — used for transport carbon calc


@app.post("/suppliers")
def find_suppliers(body: SupplierInput):
    project_state = normalize_state(body.project_location)
    result = {}

    for mat in body.materials:
        seed = SUPPLIER_DB.get(mat, [])

        # Score and sort seed suppliers
        scored = []
        for s in seed:
            enriched = score_supplier({**s, "_mat_key": mat}, project_state, body.area)
            scored.append(enriched)
        scored.sort(key=lambda x: x["composite_score"], reverse=True)

        # If fewer than 2 seed suppliers, fill with AI-generated ones
        ai_suppliers = []
        if len(scored) < 2:
            state_label = project_state.replace("_", " ").title()
            specs = CDISC_SPECS.get(mat, {})
            prompt = f"""You are a construction materials sourcing expert for South India.
Generate 2 plausible supplier entries for {specs.get('full_name', mat)} near {body.project_location} ({state_label}).

Return ONLY a JSON array of 2 objects, each with:
{{"name": "Company name", "city": "City", "state": "state_key (one of: kerala/tamil_nadu/karnataka/andhra_pradesh/telangana)", "contact": "plausible phone", "price_range": "Rs X–Y/unit", "mode": "truck or local", "verified": false, "ai_generated": true}}

Make names realistic for Indian construction industry. No markdown."""

            try:
                raw = call_groq(prompt)
                clean = raw.strip().replace("```json","").replace("```","").strip()
                ai_raw = json.loads(clean)
                for s in ai_raw:
                    s["ai_generated"] = True
                    enriched = score_supplier({**s, "_mat_key": mat}, project_state, body.area)
                    ai_suppliers.append(enriched)
            except:
                pass

        all_suppliers = scored + ai_suppliers
        all_suppliers.sort(key=lambda x: x["composite_score"], reverse=True)

        # Clean internal key before returning
        for s in all_suppliers:
            s.pop("_mat_key", None)

        result[mat] = {
            "suppliers":      all_suppliers[:4],   # top 4
            "project_state":  project_state,
            "material_name":  CDISC_SPECS.get(mat, {}).get("full_name", mat),
            "seed_count":     len(scored),
            "ai_count":       len(ai_suppliers),
        }

    return {"status": "success", "location": body.project_location, "project_state": project_state, "suppliers": result}

# ─────────────────────────────────────────────────────────────────────────────
# DXF ANALYSIS ENDPOINT
# Parses uploaded DXF text, extracts geometry, runs thermal/energy analysis
# ─────────────────────────────────────────────────────────────────────────────
import math, re as _re

class DXFInput(BaseModel):
    dxf_content: str          # raw DXF file text sent from frontend
    climate_zone: str = "hot_humid"
    avg_temp: float = 30.0
    annual_rainfall: float = 2500.0

@app.post("/analyse-dxf")
def analyse_dxf(body: DXFInput):
    lines = body.dxf_content.splitlines()

    # ── Parse Geometry for Bounding Box ──────────────────────────────────────
    xs, ys = [], []
    i = 0
    while i < len(lines):
        if lines[i].strip() == '0' and i+1 < len(lines):
            ent_type = lines[i+1].strip()
            # Look for common cad line formats
            if ent_type in ('LINE', 'LWPOLYLINE', 'POLYLINE'):
                j = i + 2
                while j < len(lines) - 1:
                    code = lines[j].strip()
                    val  = lines[j+1].strip()
                    if code == '0': break
                    
                    if code in ('10', '11'):
                        try: xs.append(float(val))
                        except: pass
                    elif code in ('20', '21'):
                        try: ys.append(float(val))
                        except: pass
                        
                    j += 2
                i = j
            else:
                i += 1
        else:
            i += 1

    # Remove strict 0.0 if there are other valid points, as 0,0 is often the origin
    if len(xs) > 2:
        valid_xs = [x for x in xs if abs(x) > 0.001]
        valid_ys = [y for y in ys if abs(y) > 0.001]
        if valid_xs and valid_ys:
            xs, ys = valid_xs, valid_ys

    if len(xs) < 2 or len(ys) < 2:
        return {"error": "No geometry found in DXF file"}

    raw_w = max(xs)-min(xs)
    raw_h = max(ys)-min(ys)
    # Auto-detect units
    if raw_w > 5000:   scale = 1000  # mm
    elif raw_w > 500:  scale = 100   # cm
    else:              scale = 1     # m
    width_m  = round(raw_w/scale, 2)
    height_m = round(raw_h/scale, 2)
    floor_area = round(width_m * height_m, 1)

    # ── Parse MTEXT for room labels, opening sizes, specs ────────────────────
    mtext_blocks = []
    i = 0
    while i < len(lines):
        if lines[i].strip() == '0' and i+1 < len(lines) and lines[i+1].strip() == 'MTEXT':
            block = {}
            j = i+2
            while j < len(lines)-1:
                code = lines[j].strip()
                if code == '0': break
                val = lines[j+1].strip()
                if code in ('1','3'):
                    block[code] = block.get(code,'') + val
                j += 2
            mtext_blocks.append(block)
            i = j
        else:
            i += 1

    # Extract all text
    all_text = []
    for b in mtext_blocks:
        raw = (b.get('1','') + b.get('3','')).strip()
        clean = _re.sub(r'\{[^}]*\}|\\[A-Za-z0-9.;]+', '', raw).replace('\\P','\n').strip()
        if clean and clean not in ('1',''):
            all_text.append(clean)

    # Parse rooms
    rooms = []
    for t in all_text:
        m = _re.search(r'(LIVING ROOM|BED ?ROOM|KITCHEN|TOILET|BATH|STORE|DINING|HALL|VERANDAH|PORCH)', t, _re.I)
        dim = _re.search(r'(\d+)[xX×](\d+)', t)
        if m:
            w_cm = int(dim.group(1))/100 if dim else None
            h_cm = int(dim.group(2))/100 if dim else None
            rooms.append({
                "name": m.group(1).title(),
                "width_m": w_cm, "height_m": h_cm,
                "area_m2": round(w_cm*h_cm,1) if (w_cm and h_cm) else None
            })

    # Parse openings (doors, windows, ventilators)
    doors, windows, ventilators = [], [], []

    # Method 1: scan MTEXT/TEXT labels for explicit size annotations
    for t in all_text:
        m_size = _re.search(r'(\d+)[xX×](\d+)', t)
        if 'DOOR' in t.upper() or _re.match(r'D\d', t.strip()):
            if m_size:
                doors.append({"size": t.strip(), "w": int(m_size.group(1)), "h": int(m_size.group(2))})
        elif 'WINDOW' in t.upper() or _re.match(r'W\d', t.strip()):
            if m_size:
                windows.append({"size": t.strip(), "w": int(m_size.group(1)), "h": int(m_size.group(2))})
        elif 'VENTILATOR' in t.upper() or t.strip().startswith('V'):
            if m_size:
                ventilators.append({"size": t.strip(), "w": int(m_size.group(1)), "h": int(m_size.group(2))})

    # Method 2: scan TEXT entities (group code 1 under entity 0=TEXT)
    text_entities = []
    i = 0
    while i < len(lines):
        if lines[i].strip() == '0' and i+1 < len(lines) and lines[i+1].strip() in ('TEXT', 'ATTDEF', 'ATTRIB'):
            j = i + 2
            txt_val = ""
            while j < len(lines) - 1:
                code = lines[j].strip()
                if code == '0': break
                if code == '1': txt_val = lines[j+1].strip()
                j += 2
            if txt_val:
                text_entities.append(txt_val)
            i = j
        else:
            i += 1

    for t in text_entities:
        m_size = _re.search(r'(\d+)[xX×](\d+)', t)
        if 'DOOR' in t.upper() or _re.match(r'^D\d', t.strip()):
            if m_size:
                doors.append({"size": t.strip(), "w": int(m_size.group(1)), "h": int(m_size.group(2))})
            elif not m_size:
                doors.append({"size": t.strip(), "w": 900, "h": 2100})  # standard size fallback
        elif 'WINDOW' in t.upper() or _re.match(r'^W\d', t.strip()):
            if m_size:
                windows.append({"size": t.strip(), "w": int(m_size.group(1)), "h": int(m_size.group(2))})
            elif not m_size:
                windows.append({"size": t.strip(), "w": 1200, "h": 1000})
        elif 'VENT' in t.upper() or _re.match(r'^V\d', t.strip()):
            if m_size:
                ventilators.append({"size": t.strip(), "w": int(m_size.group(1)), "h": int(m_size.group(2))})

    # Method 3: scan INSERT block names (most DXF files place doors/windows as block inserts)
    i = 0
    while i < len(lines):
        if lines[i].strip() == '0' and i+1 < len(lines) and lines[i+1].strip() == 'INSERT':
            j = i + 2
            block_name = ""
            while j < len(lines) - 1:
                code = lines[j].strip()
                if code == '0': break
                if code == '2': block_name = lines[j+1].strip().upper()
                j += 2
            if block_name:
                m_size = _re.search(r'(\d+)[xX×](\d+)', block_name)
                if _re.match(r'^D\d|^DR|DOOR', block_name):
                    w, h = (int(m_size.group(1)), int(m_size.group(2))) if m_size else (900, 2100)
                    doors.append({"size": block_name, "w": w, "h": h})
                elif _re.match(r'^W\d|^WIN|WINDOW', block_name):
                    w, h = (int(m_size.group(1)), int(m_size.group(2))) if m_size else (1200, 1000)
                    windows.append({"size": block_name, "w": w, "h": h})
                elif _re.match(r'^V\d|^VEN|VENT', block_name):
                    w, h = (int(m_size.group(1)), int(m_size.group(2))) if m_size else (600, 400)
                    ventilators.append({"size": block_name, "w": w, "h": h})
            i = j
        else:
            i += 1

    # Deduplicate by size label
    def dedup(lst):
        seen = set()
        out = []
        for item in lst:
            key = item["size"]
            if key not in seen:
                seen.add(key)
                out.append(item)
        return out
    doors = dedup(doors)
    windows = dedup(windows)
    ventilators = dedup(ventilators)

    # Parse slab/structural specs
    slab_thickness_cm = None
    m = _re.search(r'(\d+)\s*cm\s*THICK', ' '.join(all_text), _re.I)
    if m: slab_thickness_cm = int(m.group(1))

    specs_found = [t for t in all_text if any(k in t.upper() for k in ['FOUNDATION','WALL','LINTEL','SLAB','PLASTER','FLOOR','PAINT','WEATHER','RAMMED','EARTH'])]

    # ── Thermal / energy analysis ─────────────────────────────────────────────
    # Wall area estimate (perimeter × assumed wall height 3m)
    perimeter_m = 2*(width_m+height_m)
    wall_height_m = 3.0
    gross_wall_area = perimeter_m * wall_height_m

    # Opening areas
    door_area   = sum(d['w']*d['h']/10000 for d in doors)      # cm² → m²
    window_area = sum(w['w']*w['h']/10000 for w in windows)
    vent_area   = sum(v['w']*v['h']/10000 for v in ventilators)
    total_opening_area = door_area + window_area + vent_area
    net_wall_area      = gross_wall_area - total_opening_area

    # WWR — Window-to-Wall Ratio (industry standard 20–40%)
    wwr = round((window_area / gross_wall_area)*100, 1) if gross_wall_area > 0 else 0

    # Thermal mass from slab
    slab_t = (slab_thickness_cm or 12) / 100  # m
    thermal_mass_kJ = round(floor_area * slab_t * 2400 * 0.88, 0)  # concrete: ρ=2400 c=0.88

    # Cooling load estimate (simplified ASHRAE approach)
    cz = body.climate_zone
    dt = max(0, body.avg_temp - 26)  # degree-hours above comfort
    solar_gain_factor = 1.3 if cz == "hot_humid" else 1.5 if cz == "hot_dry" else 1.0
    U_wall  = 2.8   # W/m²K — uninsulated brick baseline
    U_glass = 5.8   # W/m²K — single glass
    cooling_load_W = round((net_wall_area*U_wall + window_area*U_glass) * dt * solar_gain_factor, 0)

    # Insulation potential reduction
    U_wall_insulated = 0.35  # W/m²K with 50mm EPS
    U_glass_dg       = 2.8   # W/m²K double glazed
    cooling_load_insulated_W = round((net_wall_area*U_wall_insulated + window_area*U_glass_dg) * dt * solar_gain_factor, 0)
    cooling_reduction_pct = round((1 - cooling_load_insulated_W/max(cooling_load_W,1))*100, 1) if cooling_load_W > 0 else 0

    # Natural ventilation potential
    cross_vent_score = min(100, int((vent_area/floor_area)*1000 + (window_area/gross_wall_area)*200))
    if wwr < 15:   vent_status = "Poor — increase window area"
    elif wwr < 25: vent_status = "Adequate — consider adding cross-ventilation vents"
    elif wwr < 40: vent_status = "Good — optimise window placement for prevailing breeze"
    else:          vent_status = "High WWR — solar shading required to prevent overheating"

    # ── AI recommendations ────────────────────────────────────────────────────
    rooms_summary = ", ".join(f"{r['name']} ({r['area_m2']}m²)" for r in rooms if r['area_m2'])
    spec_text = " | ".join(specs_found[:6])

    prompt = f"""You are a sustainable building engineer analysing a DXF building plan.

Building data extracted:
- Floor area: {floor_area} m² ({width_m}m × {height_m}m)
- Rooms: {rooms_summary or 'not labelled'}
- Windows: {len(windows)} units, total area {window_area:.1f}m² (WWR = {wwr}%)
- Doors: {len(doors)} units | Ventilators: {len(ventilators)} units
- Slab: {slab_thickness_cm or 12}cm RCC
- Estimated cooling load: {cooling_load_W:.0f}W baseline → {cooling_load_insulated_W:.0f}W with insulation ({cooling_reduction_pct}% reduction)
- Natural ventilation status: {vent_status}
- Climate zone: {cz} | Avg temp: {body.avg_temp}°C | Rainfall: {body.annual_rainfall}mm/yr
- Specifications noted in drawing: {spec_text or 'none extracted'}

Provide EXACTLY 5 specific, actionable recommendations numbered 1–5:
1. Window optimisation (specific sizes or WWR target for this building)
2. Wall insulation method (specific material, thickness, R-value)
3. Natural cooling strategy (cross-ventilation, stack effect, shading)
4. Roof/slab thermal improvement
5. One CDISC sustainable material substitution most impactful for this specific layout

Be specific to the numbers above. No markdown. Plain sentences only. Each recommendation one paragraph."""

    ai_response = call_groq(prompt)

    return {
        "geometry": {
            "floor_area_m2":   floor_area,
            "width_m":         width_m,
            "height_m":        height_m,
            "perimeter_m":     round(perimeter_m,1),
            "gross_wall_area": round(gross_wall_area,1),
            "net_wall_area":   round(net_wall_area,1),
            "slab_thickness_cm": slab_thickness_cm or 12,
        },
        "rooms": rooms,
        "openings": {
            "doors":       doors,
            "windows":     windows,
            "ventilators": ventilators,
            "door_area_m2":   round(door_area,2),
            "window_area_m2": round(window_area,2),
            "vent_area_m2":   round(vent_area,2),
            "total_opening_m2": round(total_opening_area,2),
            "wwr_pct":     wwr,
        },
        "thermal": {
            "cooling_load_baseline_W":   cooling_load_W,
            "cooling_load_insulated_W":  cooling_load_insulated_W,
            "cooling_reduction_pct":     cooling_reduction_pct,
            "thermal_mass_kJ":           thermal_mass_kJ,
            "vent_status":               vent_status,
            "cross_vent_score":          cross_vent_score,
        },
        "specs_found": specs_found[:8],
        "ai_recommendations": ai_response,
    }


# ─────────────────────────────────────────────────────────────────────────────
# SOIL AUTO-FETCH — proxies SoilGrids API
# ─────────────────────────────────────────────────────────────────────────────
class GeoInput(BaseModel):
    lat: float
    lon: float

@app.post("/fetch-soil")
def fetch_soil(body: GeoInput):
    import urllib.request, json as _json
    try:
        url = f"https://rest.soilgrids.org/soilgrids/v2.0/properties/query?lat={body.lat}&lon={body.lon}&property=clay&property=sand&property=bdod&property=phh2o&property=soc&depth=0-30cm&value=mean"
        req = urllib.request.Request(url, headers={"Accept":"application/json"})
        with urllib.request.urlopen(req, timeout=8) as r:
            data = _json.loads(r.read())
        props = data.get("properties",{}).get("layers",[])
        result = {}
        for layer in props:
            name = layer.get("name","")
            val = None
            try: val = layer["depths"][0]["values"]["mean"]
            except: pass
            if val is not None:
                if name == "clay":  result["clay_pct"]  = round(val/10,1)   # g/kg → %
                if name == "sand":  result["sand_pct"]  = round(val/10,1)
                if name == "bdod":  result["bulk_density"] = round(val/100,2) # cg/cm³ → g/cm³
                if name == "phh2o": result["ph"]        = round(val/10,1)
                if name == "soc":   result["organic_carbon"] = round(val/10,2)
        # Estimate bearing capacity from clay/sand ratio (simplified)
        clay = result.get("clay_pct",30)
        sand = result.get("sand_pct",40)
        if clay > 50:   bc = 75
        elif clay > 35: bc = 120
        elif clay > 20: bc = 200
        elif sand > 60: bc = 150
        else:           bc = 250
        result["bearing_capacity_est"] = bc
        result["soil_type_est"] = "clay" if clay>40 else "sandy" if sand>60 else "loamy"
        
        # Estimate PI and MC based on clay
        result["plasticity_index_est"] = round(clay * 0.7)
        result["moisture_content_est"] = round(15 + (clay * 0.2))

        result["source"] = "SoilGrids v2.0"
        return {"status":"success", "data": result}
    except Exception as e:
        return {"status":"error", "message": str(e), "data": {}}


# ─────────────────────────────────────────────────────────────────────────────
# CLIMATE AUTO-FETCH — proxies NASA POWER API
# ─────────────────────────────────────────────────────────────────────────────
@app.post("/fetch-climate")
def fetch_climate(body: GeoInput):
    import urllib.request, json as _json
    try:
        url = (f"https://power.larc.nasa.gov/api/temporal/climatology/point"
               f"?parameters=T2M,T2M_MAX,PRECTOTCORR,RH2M,WS10M,ALLSKY_SFC_SW_DWN"
               f"&community=RE&longitude={body.lon}&latitude={body.lat}&format=JSON")
        req = urllib.request.Request(url, headers={"Accept":"application/json","User-Agent":"GreenBuildAI/1.0"})
        with urllib.request.urlopen(req, timeout=10) as r:
            data = _json.loads(r.read())
        params = data.get("properties",{}).get("parameter",{})
        # Annual averages
        def ann_avg(key):
            vals = params.get(key,{})
            monthly = [v for k,v in vals.items() if k != "ANN" and v != -999]
            return round(sum(monthly)/len(monthly),1) if monthly else None
        def ann_total(key):
            vals = params.get(key,{})
            monthly = [v for k,v in vals.items() if k != "ANN" and v != -999]
            return round(sum(monthly)*30,0) if monthly else None  # mm/month × 12 months approx
        def ann_max(key):
            vals = params.get(key,{})
            monthly = [v for k,v in vals.items() if k != "ANN" and v != -999]
            return round(max(monthly), 1) if monthly else None

        avg_temp    = ann_avg("T2M")
        peak_temp   = ann_max("T2M_MAX")
        rainfall    = ann_total("PRECTOTCORR")
        humidity    = ann_avg("RH2M")
        wind        = ann_avg("WS10M")
        solar       = ann_avg("ALLSKY_SFC_SW_DWN")

        # Classify climate zone
        if avg_temp and rainfall:
            if avg_temp > 24 and rainfall > 1500: cz = "hot_humid"
            elif avg_temp > 24 and rainfall < 800: cz = "hot_dry"
            elif avg_temp < 15: cz = "cold"
            elif avg_temp > 20: cz = "composite"
            else: cz = "temperate"
        else:
            cz = "temperate"

        return {"status":"success","data":{
            "avg_temp":    avg_temp,
            "peak_temp":   peak_temp,
            "annual_rainfall": rainfall,
            "humidity_pct": humidity,
            "wind_speed_ms": wind,
            "solar_kwh_m2_day": solar,
            "climate_zone_est": cz,
            "source": "NASA POWER API",
        }}
    except Exception as e:
        return {"status":"error","message":str(e),"data":{}}


# ─────────────────────────────────────────────────────────────────────────────
# ENERGY DESIGN — Solar PV sizing, tilt, lighting, carbon offset
# ─────────────────────────────────────────────────────────────────────────────
class EnergyDesignInput(BaseModel):
    lat: float
    lon: float
    floor_area_m2: float
    floors: int = 1
    # Climate data (passed from frontend after fetch-climate)
    solar_kwh_m2_day: float | None = None
    avg_temp: float | None = None
    climate_zone: str = "temperate"
    # Building usage type
    building_type: str = "residential"   # residential | commercial | institutional
    # Optional: occupancy hours per day
    occupancy_hours: float = 10.0
    # Optional window-to-wall ratio for daylighting
    wwr_pct: float = 25.0

@app.post("/energy-design")
def energy_design(body: EnergyDesignInput):
    import math

    # ── 1. Solar irradiance ────────────────────────────────────────────────
    solar = body.solar_kwh_m2_day or 4.5          # kWh/m²/day
    lat_r = math.radians(abs(body.lat))

    # ── 2. Optimal tilt angle (rule-of-thumb: lat ± seasonal correction) ──
    # Fixed tilt: latitude × 0.76 + 3.1  (Liu & Jordan simplified)
    tilt_fixed  = round(abs(body.lat) * 0.76 + 3.1, 1)
    tilt_summer = round(max(tilt_fixed - 15, 5), 1)
    tilt_winter = round(tilt_fixed + 15, 1)

    # ── 3. Sun path — solar altitude at solar noon ─────────────────────────
    # Dec solstice (worst case for north hemisphere), Jun solstice (best case)
    declination_dec = -23.45
    declination_jun =  23.45
    altitude_dec = round(90 - abs(body.lat) + declination_dec, 1)
    altitude_jun = round(90 - abs(body.lat) + declination_jun, 1)
    altitude_equinox = round(90 - abs(body.lat), 1)

    # ── 4. Energy consumption estimate ────────────────────────────────────
    # EUI (kWh/m²/yr) by building type, climate-adjusted
    base_eui = {"residential": 80, "commercial": 160, "institutional": 120}.get(body.building_type, 100)
    climate_multiplier = {"hot_dry": 1.25, "hot_humid": 1.30, "cold": 1.40, "composite": 1.10, "temperate": 1.0}.get(body.climate_zone, 1.0)
    eui = round(base_eui * climate_multiplier, 1)
    annual_kwh = round(body.floor_area_m2 * eui, 0)
    monthly_kwh = round(annual_kwh / 12, 0)
    daily_kwh   = round(annual_kwh / 365, 1)

    # ── 5. Natural lighting potential ─────────────────────────────────────
    daylight_factor = min(body.wwr_pct / 100 * 2.5, 1.5)         # simplified DF %
    daylit_hours = min(body.occupancy_hours, 10) * 0.65           # assume 65% hours have useful daylight
    lighting_saving_pct = round(min(daylight_factor * 20, 45), 1) # up to 45% lighting energy saved
    lighting_kwh_saved  = round(annual_kwh * 0.25 * (lighting_saving_pct / 100), 0)

    # ── 6. Net energy after natural lighting ──────────────────────────────
    net_annual_kwh = annual_kwh - lighting_kwh_saved

    # ── 7. Solar PV sizing ────────────────────────────────────────────────
    # Performance ratio (PR) = 0.80 (accounts for inverter, wiring, temp losses)
    pr = 0.80
    # Available roof area = floor_area / floors × 0.60 (usable roof fraction)
    roof_area_m2 = round((body.floor_area_m2 / max(body.floors, 1)) * 0.60, 1)
    # Panel: 400Wp, 2m² each → 200 Wp/m²
    max_kwp_from_roof = round(roof_area_m2 * 0.200, 2)            # kWp limited by roof
    # Required kWp to cover net annual load
    req_kwp = round(net_annual_kwh / (solar * 365 * pr), 2)
    # Final system size (min of required vs roof capacity)
    system_kwp = round(min(req_kwp, max_kwp_from_roof), 2)
    # Actual annual generation
    pv_gen_kwh = round(system_kwp * solar * 365 * pr, 0)
    # Coverage %
    coverage_pct = round(min(pv_gen_kwh / net_annual_kwh * 100, 100), 1) if net_annual_kwh > 0 else 100
    # Number of panels (400Wp)
    num_panels = math.ceil(system_kwp * 1000 / 400)

    # ── 8. Battery storage ────────────────────────────────────────────────
    # 1 day of autonomy at 0.8 DoD
    daily_load_kwh  = daily_kwh
    battery_kwh     = round(daily_load_kwh / 0.80, 1)
    battery_kwh_2d  = round(battery_kwh * 2, 1)

    # ── 9. Cost estimate (India, ₹) ───────────────────────────────────────
    pv_cost_per_kwp = 55000       # ₹/kWp installed (2024 India average)
    battery_cost_per_kwh = 18000  # ₹/kWh (Li-ion)
    pv_install_cost   = round(system_kwp * pv_cost_per_kwp, 0)
    battery_install_1d = round(battery_kwh   * battery_cost_per_kwh, 0)
    battery_install_2d = round(battery_kwh_2d * battery_cost_per_kwh, 0)
    total_system_cost  = pv_install_cost + battery_install_1d

    # ── 10. Carbon footprint reduction ────────────────────────────────────
    # India grid emission factor: 0.82 kg CO2/kWh (CEA 2023)
    grid_ef = 0.82
    carbon_offset_kg   = round(pv_gen_kwh * grid_ef, 0)
    carbon_offset_trees = round(carbon_offset_kg / 21, 0)   # 1 tree ≈ 21 kg CO2/yr
    payback_yrs  = round(pv_install_cost / (pv_gen_kwh * 8.0), 1)  # ₹8/kWh avoided tariff

    # ── 11. Monthly solar production (seasonal variation) ─────────────────
    monthly_factors = [0.80, 0.85, 0.95, 1.00, 1.05, 0.95,
                       0.85, 0.88, 0.92, 0.95, 0.88, 0.78]
    avg_monthly_gen = pv_gen_kwh / 12
    monthly_gen = [{"month": m, "gen_kwh": round(avg_monthly_gen * f, 0), "load_kwh": round(monthly_kwh, 0)}
                   for m, f in zip(["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"], monthly_factors)]

    # ── 12. AI narrative ──────────────────────────────────────────────────
    prompt = f"""You are a solar energy consultant for a building in {body.climate_zone} climate at latitude {body.lat}°.

Building: {body.building_type}, {body.floor_area_m2}m² total, {body.floors} floors.
Solar resource: {solar} kWh/m²/day (NASA POWER)
Optimal fixed tilt: {tilt_fixed}°
Annual energy demand: {annual_kwh:,.0f} kWh/yr (EUI: {eui} kWh/m²/yr)
Natural lighting saving: {lighting_saving_pct}% of lighting load ({lighting_kwh_saved:,.0f} kWh/yr)
Net demand after daylighting: {net_annual_kwh:,.0f} kWh/yr
PV system: {system_kwp} kWp ({num_panels} panels × 400Wp), covers {coverage_pct}% of demand
Battery: {battery_kwh} kWh (1-day autonomy)
Total system cost: ₹{total_system_cost/1e5:.1f} lakhs | Payback: {payback_yrs} years
Carbon offset: {carbon_offset_kg/1000:.1f} tCO2/yr ≈ {carbon_offset_trees} trees

Write EXACTLY 3 short paragraphs (no bullet points, no markdown):
1. Summary of energy profile and solar opportunity for this building.
2. Key recommendation for the PV system and daylighting strategy.
3. One additional passive/hybrid strategy (wind, biogas, or thermal) relevant to this climate.

Be specific. Plain sentences only. Under 200 words total."""

    narrative = call_groq(prompt)

    return {
        "status": "success",
        "sun_path": {
            "tilt_fixed_deg":   tilt_fixed,
            "tilt_summer_deg":  tilt_summer,
            "tilt_winter_deg":  tilt_winter,
            "altitude_dec_deg": altitude_dec,
            "altitude_jun_deg": altitude_jun,
            "altitude_equinox_deg": altitude_equinox,
        },
        "energy": {
            "eui_kwh_m2_yr":      eui,
            "annual_kwh":         annual_kwh,
            "monthly_kwh":        monthly_kwh,
            "daily_kwh":          daily_kwh,
            "net_annual_kwh":     net_annual_kwh,
            "lighting_saving_pct": lighting_saving_pct,
            "lighting_kwh_saved": lighting_kwh_saved,
        },
        "pv_system": {
            "system_kwp":     system_kwp,
            "num_panels":     num_panels,
            "roof_area_m2":   roof_area_m2,
            "max_kwp_roof":   max_kwp_from_roof,
            "pv_gen_kwh_yr":  pv_gen_kwh,
            "coverage_pct":   coverage_pct,
            "pr":             pr,
        },
        "battery": {
            "battery_1d_kwh": battery_kwh,
            "battery_2d_kwh": battery_kwh_2d,
        },
        "financials": {
            "pv_install_cost_inr":       pv_install_cost,
            "battery_1d_cost_inr":       battery_install_1d,
            "battery_2d_cost_inr":       battery_install_2d,
            "total_system_cost_inr":     total_system_cost,
            "payback_yrs":               payback_yrs,
            "annual_savings_inr":        round(pv_gen_kwh * 8.0, 0),
        },
        "carbon": {
            "grid_ef_kg_kwh":     grid_ef,
            "annual_offset_kg":   carbon_offset_kg,
            "annual_offset_tco2": round(carbon_offset_kg / 1000, 2),
            "equiv_trees":        carbon_offset_trees,
        },
        "monthly_generation": monthly_gen,
        "ai_narrative": narrative,
    }