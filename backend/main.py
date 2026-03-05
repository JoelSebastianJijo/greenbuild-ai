import os, sys, json, joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

# ── App ───────────────────────────────────────────────────────────────────────
app = FastAPI(title="GreenBuild AI", version="1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Load model ────────────────────────────────────────────────────────────────
MODEL_PATH   = os.path.join(os.path.dirname(__file__), "../model/model.pkl")
TARGETS_PATH = os.path.join(os.path.dirname(__file__), "../model/targets.pkl")

ml_model = joblib.load(MODEL_PATH)
targets  = joblib.load(TARGETS_PATH)

# ── Gemini wrapper ────────────────────────────────────────────────────────────
groq_client = Groq(api_key=os.getenv("GROQ_API_KEY"))

def call_claude(prompt: str, system: str = "") -> str:
    """Single entry point for all AI API calls."""
    messages = [{"role": "user", "content": prompt}]
    if system:
        messages.insert(0, {"role": "system", "content": system})
    response = groq_client.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=messages,
        max_tokens=1500,
    )
    return response.choices[0].message.content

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
    building_type: str       # residential | commercial | industrial | institutional
    material: str            # concrete | steel | wood | clt | composite | recycled_aggregate
    location: str            # urban | suburban | rural
    climate_zone: str        # hot_humid | hot_dry | temperate | cold | composite
    soil_type: str           # clay | sandy | rocky | loamy
    structural_system: str   # frame | load_bearing | hybrid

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

# ── Materials to compare ──────────────────────────────────────────────────────
MATERIALS = ["concrete", "steel", "wood", "clt", "composite", "recycled_aggregate"]

def predict_for_material(params: ProjectParams, material: str) -> dict:
    row = pd.DataFrame([{
        "area":              params.area,
        "floors":            params.floors,
        "age":               params.age,
        "workers":           params.workers,
        "duration":          params.duration,
        "budget":            params.budget,
        "building_type":     params.building_type,
        "material":          material,
        "location":          params.location,
        "climate_zone":      params.climate_zone,
        "soil_type":         params.soil_type,
        "structural_system": params.structural_system,
    }])
    pred = ml_model.predict(row)[0]
    result = dict(zip(targets, pred))
    result["material"] = material
    return result

def score_to_grade(score: float) -> str:
    if score >= 80: return "A"
    if score >= 65: return "B"
    if score >= 50: return "C"
    if score >= 35: return "D"
    return "F"

# ── Endpoints ─────────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {"status": "GreenBuild AI backend running"}


@app.post("/extract")
def extract_parameters(body: BriefInput):
    """Takes raw project brief text, returns structured parameters."""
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
  "age": 0
}}

If a value is not mentioned, use a reasonable default.
Do not include any explanation or markdown. Return only the JSON.

PROJECT BRIEF:
{body.brief}"""

    raw = call_claude(prompt)
    try:
        clean = raw.strip().replace("```json", "").replace("```", "").strip()
        params = json.loads(clean)
        return {"status": "success", "params": params}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Extraction failed: {str(e)}\nRaw: {raw}")


@app.post("/predict")
def predict(params: ProjectParams):
    """Takes project parameters, returns ML predictions for all materials."""
    results = []
    for mat in MATERIALS:
        pred = predict_for_material(params, mat)
        pred["grade"] = score_to_grade(pred["sustainability_score"])
        results.append(pred)

    results.sort(key=lambda x: x["sustainability_score"], reverse=True)
    return {"status": "success", "predictions": results}


@app.post("/negotiate")
def negotiate(body: NegotiateInput):
    """Evaluates options against constraints, returns ranked options with feasibility."""
    params = body.params
    results = []

    for mat in MATERIALS:
        pred = predict_for_material(params, mat)
        pred["grade"] = score_to_grade(pred["sustainability_score"])

        within_budget    = pred["cost"] <= body.max_budget
        within_timeline  = pred["construction_speed"] * params.floors <= body.max_duration
        meets_sustain    = pred["sustainability_score"] >= body.min_sustainability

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

    results.sort(key=lambda x: (x["feasibility_score"], x["sustainability_score"]), reverse=True)
    best = results[0]["material"]

    return {
        "status": "success",
        "options": results,
        "best_option": best,
        "constraints": {
            "max_budget":         body.max_budget,
            "max_duration":       body.max_duration,
            "min_sustainability": body.min_sustainability,
        }
    }


@app.post("/reasoning")
def reasoning(body: ReasoningInput):
    """Generates engineering justification for each option using Gemini."""
    options_summary = "\n".join([
        f"- {o['material'].upper()}: cost=Rs{o['cost']:,.0f}, carbon={o['embodied_carbon']:,.0f}kg CO2, "
        f"sustainability={o['sustainability_score']:.1f}/100 (Grade {o['grade']}), "
        f"feasibility={o['feasibility_label']}"
        for o in body.options[:6]
    ])

    prompt = f"""You are a senior structural engineer advising on sustainable construction.

PROJECT PARAMETERS:
- Building type: {body.params.building_type}
- Floor area: {body.params.area} m2
- Floors: {body.params.floors}
- Location: {body.params.location}
- Climate zone: {body.params.climate_zone}
- Soil type: {body.params.soil_type}
- Structural system: {body.params.structural_system}
- Budget: Rs{body.params.budget:,.0f}

ML MODEL PREDICTIONS (all materials evaluated):
{options_summary}

BEST BALANCED OPTION: {body.best_option.upper()}

Generate a JSON object with a reasoning chain for each material option. Format:
{{
  "material_name": {{
    "headline": "one sentence recommendation or caution",
    "reasons": ["reason 1 with specific numbers", "reason 2", "reason 3"],
    "risk": "main risk or tradeoff if any"
  }},
  ...
}}

Reference actual numbers from the analysis. Be specific. No generic statements.
Return ONLY the JSON, no markdown."""

    raw = call_claude(prompt)
    try:
        clean = raw.strip().replace("```json", "").replace("```", "").strip()
        reasoning_data = json.loads(clean)
        return {"status": "success", "reasoning": reasoning_data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Reasoning failed: {str(e)}\nRaw: {raw}")


@app.post("/local-context")
def local_context(body: LocalContextInput):
    """Returns climate and regional adjustments for a given location."""

    climate_rules = {
        "hot_humid": {
            "insulation_priority": "medium",
            "glazing": "low-e double glazed — avoid triple glazed (cost inefficient in heat)",
            "cooling_load": "high — prioritise passive ventilation and shading",
            "recommended_materials": ["clt", "recycled_aggregate"],
            "avoid_materials": ["steel (high thermal mass — poor in hot climates)"],
            "note": "Focus on solar shading, cross ventilation, and low embodied carbon materials."
        },
        "hot_dry": {
            "insulation_priority": "high (night cooling potential)",
            "glazing": "small openings, high thermal mass walls",
            "cooling_load": "very high — thermal mass critical",
            "recommended_materials": ["concrete", "recycled_aggregate"],
            "avoid_materials": ["wood (moisture risk low but fire risk high)"],
            "note": "Thermal mass delays heat gain. Night purge ventilation effective."
        },
        "temperate": {
            "insulation_priority": "medium",
            "glazing": "double glazed, south-facing optimisation",
            "cooling_load": "low to medium",
            "recommended_materials": ["clt", "wood", "composite"],
            "avoid_materials": [],
            "note": "Balanced climate — most materials perform well. Prioritise embodied carbon."
        },
        "cold": {
            "insulation_priority": "very high",
            "glazing": "triple glazed mandatory",
            "cooling_load": "low — heating dominant",
            "recommended_materials": ["clt", "wood"],
            "avoid_materials": ["steel (thermal bridging risk)"],
            "note": "Airtightness and insulation continuity are critical. CLT performs well."
        },
        "composite": {
            "insulation_priority": "medium-high",
            "glazing": "double glazed with thermal break",
            "cooling_load": "medium — seasonal variation",
            "recommended_materials": ["clt", "composite", "recycled_aggregate"],
            "avoid_materials": [],
            "note": "Design for both summer cooling and winter heating. Mixed strategy optimal."
        },
    }

    location_rules = {
        "urban":    {"transport_emissions": "low",    "material_availability": "high",   "cost_premium": "high",   "note": "Good supplier access. Higher labour costs. Prioritise low-carbon materials."},
        "suburban": {"transport_emissions": "medium", "material_availability": "medium", "cost_premium": "medium", "note": "Balanced logistics. Standard supply chains apply."},
        "rural":    {"transport_emissions": "high",   "material_availability": "low",    "cost_premium": "low",    "note": "Transport emissions significant. Source locally wherever possible."},
    }

    climate_data  = climate_rules.get(body.climate_zone, climate_rules["temperate"])
    location_data = location_rules.get(body.location, location_rules["urban"])

    prompt = f"""You are a sustainable construction consultant. Write a concise 3-4 sentence local context advisory for a {body.building_type} project.

Location type: {body.location}
Climate zone: {body.climate_zone}
Climate notes: {climate_data['note']}
Location notes: {location_data['note']}
Recommended materials: {', '.join(climate_data['recommended_materials'])}
Materials to avoid: {', '.join(climate_data['avoid_materials']) if climate_data['avoid_materials'] else 'none'}

Be specific and practical. Reference the climate zone and location type directly."""

    narrative = call_claude(prompt)

    return {
        "status":         "success",
        "climate_zone":   body.climate_zone,
        "location":       body.location,
        "climate_rules":  climate_data,
        "location_rules": location_data,
        "narrative":      narrative,
    }


@app.post("/tracker")
def tracker(body: NegotiateInput):
    """Recalculates sustainability after a material substitution."""
    pred = predict_for_material(body.params, body.params.material)
    pred["grade"] = score_to_grade(pred["sustainability_score"])

    meets_target = bool(pred["sustainability_score"] >= body.min_sustainability)
    delta_budget = round(float(pred["cost"] - body.max_budget) / body.max_budget * 100, 1)

    suggestion = ""
    if not meets_target:
        gap = body.min_sustainability - pred["sustainability_score"]
        suggestion = f"Sustainability is {gap:.1f} points below target. Consider switching to CLT or adding renewable energy integration to recover score."

    return {
        "status":               "success",
        "material":             body.params.material,
        "cost":                 pred["cost"],
        "embodied_carbon":      pred["embodied_carbon"],
        "sustainability_score": pred["sustainability_score"],
        "grade":                pred["grade"],
        "meets_target":         meets_target,
        "budget_delta_pct":     delta_budget,
        "suggestion":           suggestion,
    }
