import { useState, useRef, useEffect, useCallback } from "react";
import axios from "axios";
import jsPDF from "jspdf";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from "recharts";
import { ClipboardList, SlidersHorizontal, BarChart2, Layers, MapPin, GitCompare, Truck, MessageSquare, Download, Building2, CloudSun, Microscope, Wrench, CircleDollarSign, ClipboardCheck, Anchor, Frame, Square, Home, BrainCircuit, AlertTriangle, Lightbulb, Lock, Search, FolderOpen, FileText, Globe, HardHat, Mountain, CheckCircle2, XCircle, Info, Leaf, RotateCcw, Store, ChevronRight, Zap, Calendar, Shield, LogIn, Wind } from "lucide-react";

const API = "http://localhost:8000";

const C = {
  bg: "#F5F7FA", sidebar: "#1A2332", sidebarAct: "#243447",
  white: "#FFFFFF", border: "#E2E8F0", text: "#1A2332",
  textMid: "#4A5568", textDim: "#94A3B8",
  primary: "#0D9E73", accent: "#0D9E73", amber: "#F59E0B", red: "#EF4444",
  pastelGreen: "#EEF9F5", pastelBlue: "#EEF4FF", pastelAmber: "#FEF9EE", pastelPurple: "#F4F0FF",
};

const GRADE_COLOR = { A: "#0D9E73", B: "#10B981", C: "#F59E0B", D: "#F97316", F: "#EF4444" };
const MAT_COLORS  = ["#0D9E73","#14B8A6","#06B6D4","#3B82F6","#8B5CF6","#F59E0B","#F97316","#10B981"];

const CDISC_MATERIALS = [
  // Foundation
  { key: "pen_foundation",     label: "PEN Foundation",          component: "foundation" },
  { key: "rammed_earth_found", label: "Rammed Earth Foundation", component: "foundation" },
  { key: "stone_rubble_found", label: "Stone Rubble Foundation", component: "foundation" },
  { key: "conventional_rcc",   label: "Conventional RCC (Baseline)", component: "foundation" },
  // Framing
  { key: "lsg_frames",         label: "LSG Frames",              component: "framing" },
  { key: "bamboo_frame",       label: "Bamboo Composite Frame",  component: "framing" },
  { key: "timber_frame",       label: "Engineered Timber Frame", component: "framing" },
  { key: "conventional_frame", label: "Conventional Frame (Baseline)", component: "framing" },
  // Walls
  { key: "pcb_walls",          label: "PCB Walls",               component: "walls" },
  { key: "aac_blocks",         label: "AAC Blocks",              component: "walls" },
  { key: "fly_ash_bricks",     label: "Fly Ash Bricks",          component: "walls" },
  { key: "cseb_blocks",        label: "CSEB Blocks",             component: "walls" },
  { key: "hempcrete",          label: "Hempcrete",               component: "walls" },
  { key: "stabilised_mud",     label: "Stabilised Mud Block",    component: "walls" },
  { key: "conventional_brick", label: "Conventional Brick (Baseline)", component: "walls" },
  // Roofing
  { key: "ferrocement",        label: "Ferrocement",             component: "roofing" },
  { key: "bamboo_roof",        label: "Bamboo Reinforced Roof",  component: "roofing" },
  { key: "clay_tiles",         label: "Clay Tiles",              component: "roofing" },
  { key: "conventional_roof",  label: "Conventional RCC Roof (Baseline)", component: "roofing" },
];

// Scores aligned with retrained model — each material has distinct sustainability_score,
// carbon, and cost values derived from MATERIAL_PROPS in dataset.py
const HARDCODED_BASE_SCORES = {
  rammed_earth_found: { sustainability_score: 63, embodied_carbon: 42000,  cost_factor: 0.75, cost_per_m2: 850,  grade: "B", carbon_saving_pct: "~38% vs RCC",  speed_benefit: "Moderate (×1.0)", feasibility_label: "Medium", is_cdisc: true,  full_name: "Rammed Earth Foundation — Compressed natural soil layers" },
  stone_rubble_found: { sustainability_score: 47, embodied_carbon: 68000,  cost_factor: 0.65, cost_per_m2: 750,  grade: "C", carbon_saving_pct: "~25% vs RCC",  speed_benefit: "Slow (×0.85)",    feasibility_label: "Medium", is_cdisc: true,  full_name: "Stone Rubble Foundation — Local stone with lime mortar" },
  bamboo_frame:       { sustainability_score: 78, embodied_carbon: 28000,  cost_factor: 0.60, cost_per_m2: 680,  grade: "A", carbon_saving_pct: "~72% vs Steel", speed_benefit: "Fast (×1.4)",     feasibility_label: "Medium", is_cdisc: true,  full_name: "Bamboo Composite Frame — Engineered bamboo structural system" },
  timber_frame:       { sustainability_score: 71, embodied_carbon: 38000,  cost_factor: 0.80, cost_per_m2: 1100, grade: "B", carbon_saving_pct: "~62% vs Steel", speed_benefit: "Fast (×1.3)",     feasibility_label: "High",   is_cdisc: true,  full_name: "Engineered Timber Frame — GLT/LVL structural timber" },
  stabilised_mud:     { sustainability_score: 48, embodied_carbon: 55000,  cost_factor: 0.45, cost_per_m2: 520,  grade: "C", carbon_saving_pct: "~30% vs Brick", speed_benefit: "Slow (×0.90)",    feasibility_label: "Low",    is_cdisc: true,  full_name: "Stabilised Mud Block — Lime-stabilised compressed earth block" },
  conventional_brick: { sustainability_score: 38, embodied_carbon: 105000, cost_factor: 0.90, cost_per_m2: 1350, grade: "D", carbon_saving_pct: "Baseline",       speed_benefit: "Standard (×1.0)", feasibility_label: "High",  is_cdisc: false, full_name: "Conventional Fired Brick — Standard clay fired brick (Baseline)" },
  bamboo_roof:        { sustainability_score: 74, embodied_carbon: 30000,  cost_factor: 0.55, cost_per_m2: 620,  grade: "B", carbon_saving_pct: "~65% vs RCC",   speed_benefit: "Fast (×1.3)",     feasibility_label: "Medium", is_cdisc: true,  full_name: "Bamboo Reinforced Roof — Bamboo mat + lime plaster roofing" },
  clay_tiles:         { sustainability_score: 61, embodied_carbon: 62000,  cost_factor: 0.70, cost_per_m2: 900,  grade: "B", carbon_saving_pct: "~20% vs RCC",   speed_benefit: "Moderate (×1.1)", feasibility_label: "High",   is_cdisc: true,  full_name: "Clay Tiles — Traditional fired clay roofing tiles" },
};

// Apply parameter-based score adjustments so hardcoded materials respond to project context
function applyParamAdjustments(scores, params) {
  if (!params) return scores;
  const f  = Number(params.floors)      || 1;
  const sz = params.seismic_zone        || "zone_ii";
  const cz = params.climate_zone        || "temperate";
  const lo = params.location            || "urban";
  const soil = params.soil_type         || "loamy";

  return Object.fromEntries(Object.entries(scores).map(([key, data]) => {
    let s = data.sustainability_score;

    if (key === "bamboo_frame") {
      if (f > 3) s -= (f - 3) * 8;           // loses 8pts per floor above 3
      if (["zone_iv","zone_v"].includes(sz)) s -= 15;
      if (cz === "hot_humid" && lo === "urban") s -= 8;
      if (lo === "rural") s += 5;
    }
    if (key === "timber_frame") {
      if (f > 5) s -= (f - 5) * 6;
      if (cz === "hot_humid") s -= 10;
      if (["zone_iv","zone_v"].includes(sz)) s -= 8;
      if (lo === "rural" && cz === "cold") s += 8;
    }
    if (key === "rammed_earth_found") {
      if (f > 2) s -= (f - 2) * 5;
      if (sz === "zone_v") s -= 18;
      if (["zone_iv"].includes(sz)) s -= 8;
      if (lo === "urban") s -= 6;
      if (["clay","loamy"].includes(soil)) s += 5;
    }
    if (key === "stone_rubble_found") {
      if (["zone_iv","zone_v"].includes(sz)) s -= 20;
      if (lo === "urban") s -= 8;
      if (lo === "rural" && ["rocky"].includes(soil)) s += 10;
    }
    if (key === "stabilised_mud") {
      if (f > 1) s -= (f - 1) * 7;
      if (["zone_iv","zone_v"].includes(sz)) s -= 15;
      if (lo === "urban") s -= 10;
    }
    if (key === "bamboo_roof") {
      if (cz === "hot_humid") s += 6;
      if (["zone_iv","zone_v"].includes(sz)) s -= 10;
      if (lo === "urban") s -= 4;
    }
    if (key === "clay_tiles") {
      if (cz === "hot_dry" || cz === "temperate") s += 8;
      if (cz === "cold") s -= 5;
      if (lo === "rural") s += 4;
    }

    s = Math.max(5, Math.min(98, Math.round(s)));
    const grade = s >= 80 ? "A+" : s >= 70 ? "A" : s >= 60 ? "B" : s >= 45 ? "C" : s >= 30 ? "D" : "F";
    return [key, { ...data, sustainability_score: s, grade }];
  }));
}

// HARDCODED_SCORES is now a function that returns adjusted scores
const getHardcodedScores = (params) => applyParamAdjustments(HARDCODED_BASE_SCORES, params);
// Keep static version for places that don't have params context
const HARDCODED_SCORES = HARDCODED_BASE_SCORES;

const TRACKER_POOLS = {
  foundation: ["pen_foundation", "rammed_earth_found", "stone_rubble_found", "conventional_rcc"],
  framing:    ["lsg_frames", "bamboo_frame", "timber_frame", "conventional_frame"],
  walls:      ["pcb_walls", "aac_blocks", "fly_ash_bricks", "cseb_blocks", "hempcrete", "stabilised_mud", "conventional_brick"],
  roofing:    ["ferrocement", "bamboo_roof", "clay_tiles", "conventional_roof"],
};

const COMPONENT_LABELS = { foundation: "Foundation", framing: "Framing", walls: "Walls", roofing: "Roofing" };
const COMPONENT_ICONS  = { foundation: Anchor, framing: Frame, walls: Square, roofing: Home };

const NAV = [
  { id: "brief",        label: "Project Brief",      Icon: ClipboardList,     step: 1 },
  { id: "params",       label: "Parameters",         Icon: SlidersHorizontal, step: 2 },
  { id: "analysis",     label: "Material Analysis",  Icon: BarChart2,         step: 3 },
  { id: "components",   label: "Components",         Icon: Layers,            step: 4 },
  { id: "siteanalysis",  label: "Site & Compliance",  Icon: MapPin,            step: 5 },
  { id: "energydesign", label: "Energy Design",      Icon: Zap,               step: 6 },
  { id: "tracker",      label: "Impact Tracker",     Icon: GitCompare,        step: 7 },
  { id: "suppliers",    label: "Supplier Finder",    Icon: Truck,             step: 8 },
  { id: "export",       label: "Export",             Icon: Download,          step: 9 },
];

const RETROFIT_NAV = [
  { id: "brief",         label: "Project Brief",        Icon: ClipboardList,    step: 1 },
  { id: "retro_building",label: "Building Condition",   Icon: Building2,        step: 2 },
  { id: "retro_env",     label: "Environmental Data",   Icon: CloudSun,         step: 3 },
  { id: "retro_struct",  label: "Structural Analysis",  Icon: Microscope,       step: 4 },
  { id: "retro_strategy",label: "Retrofit Strategy",    Icon: Wrench,           step: 5 },
  { id: "retro_cost",    label: "Cost & Carbon",        Icon: CircleDollarSign, step: 6 },
  { id: "retro_output",  label: "Recommendations",      Icon: ClipboardCheck,   step: 7 },
  { id: "export",        label: "Export",               Icon: Download,         step: 8 },
];


// Retrofit intervention costs in ₹/m²
const RETRO_COSTS = {
  // Structural
  jacketing_rcc:       { label: "RCC Column/Beam Jacketing",     cost: 850,  carbon_factor: 0.72, category: "structural" },
  steel_bracing:       { label: "Steel Bracing / Cross-bracing",  cost: 1200, carbon_factor: 0.65, category: "structural" },
  frp_wrap:            { label: "FRP Wrapping (Fibres)",          cost: 1800, carbon_factor: 0.55, category: "structural" },
  shear_wall:          { label: "RC Shear Wall Addition",         cost: 2200, carbon_factor: 0.80, category: "structural" },
  // Foundation
  micro_piling:        { label: "Micro-piling",                   cost: 3500, carbon_factor: 0.90, category: "foundation" },
  grouting:            { label: "Pressure Grouting",              cost: 1400, carbon_factor: 0.50, category: "foundation" },
  underpinning:        { label: "Underpinning",                   cost: 2800, carbon_factor: 0.85, category: "foundation" },
  // Walls - CDISC options for retrofit
  aac_cladding:        { label: "AAC Block Wall Cladding",        cost: 680,  carbon_factor: 0.35, category: "walls", cdisc: true },
  hempcrete_insul:     { label: "Hempcrete Infill / Insulation",  cost: 950,  carbon_factor: 0.10, category: "walls", cdisc: true },
  pcb_overlay:         { label: "PCB Panel Overlay",              cost: 1100, carbon_factor: 0.28, category: "walls", cdisc: true },
  fly_ash_repoint:     { label: "Fly Ash Brick Re-pointing",      cost: 320,  carbon_factor: 0.25, category: "walls", cdisc: true },
  // Roofing
  ferrocement_roof:    { label: "Ferrocement Roof Overlay",       cost: 750,  carbon_factor: 0.30, category: "roofing", cdisc: true },
  clay_tile_reroof:    { label: "Clay Tile Re-roofing",           cost: 580,  carbon_factor: 0.35, category: "roofing", cdisc: true },
  green_roof:          { label: "Green / Inverted Roof System",   cost: 1600, carbon_factor: 0.15, category: "roofing", cdisc: true },
  cool_roof_coat:      { label: "Cool Roof Coating",              cost: 280,  carbon_factor: 0.20, category: "roofing", cdisc: true },
  // Energy
  solar_retrofit:      { label: "Solar PV Retrofit",              cost: 4500, carbon_factor: -0.90, category: "energy" },
  insul_upgrade:       { label: "Thermal Insulation Upgrade",     cost: 420,  carbon_factor: 0.18, category: "energy" },
};

// Crack severity / structural condition thresholds
const CRACK_RISK = {
  none:     { risk: "low",      label: "No Cracks",             score: 90 },
  hairline: { risk: "low",      label: "Hairline Cracks",       score: 75 },
  moderate: { risk: "medium",   label: "Moderate Cracking",     score: 55 },
  severe:   { risk: "high",     label: "Severe Cracking",       score: 30 },
  critical: { risk: "critical", label: "Critical / Spalling",   score: 10 },
};
const SETTLEMENT_RISK = {
  none:       { risk: "low",      label: "No Settlement",           score: 90 },
  minor:      { risk: "low",      label: "Minor (<10mm)",           score: 72 },
  moderate:   { risk: "medium",   label: "Moderate (10–25mm)",      score: 48 },
  severe:     { risk: "high",     label: "Severe (>25mm)",          score: 22 },
  differential:{ risk: "critical",label: "Differential Settlement", score: 10 },
};

// ─────────────────────────────────────────────────────────────────────────────
// ALL UI COMPONENTS DEFINED OUTSIDE App() — FIX FOR CURSOR/FOCUS BUG
// When components are defined inside App(), React re-creates them on every
// state change, causing input fields to lose focus after every keypress.
// ─────────────────────────────────────────────────────────────────────────────

const Card = ({ children, style = {} }) => (
  <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 14, padding: 24, boxShadow: "0 1px 4px rgba(0,0,0,0.05)", ...style }}>
    {children}
  </div>
);

const SectionTitle = ({ children, sub }) => (
  <div style={{ marginBottom: 24 }}>
    <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: C.text, letterSpacing: -0.3 }}>{children}</h2>
    {sub && <p style={{ margin: "5px 0 0", fontSize: 13, color: C.textDim, lineHeight: 1.5 }}>{sub}</p>}
  </div>
);

const Label = ({ children }) => (
  <div style={{ fontSize: 11, fontWeight: 700, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.9, marginBottom: 6 }}>{children}</div>
);

const Pill = ({ children, color = C.primary }) => (
  <span style={{ display: "inline-flex", alignItems: "center", padding: "4px 12px", borderRadius: 20, fontSize: 12, fontWeight: 600, background: `${color}15`, color, border: `1px solid ${color}30` }}>{children}</span>
);

const Btn = ({ onClick, disabled, variant = "primary", children, style = {} }) => {
  const s = {
    primary:   { background: C.primary, color: "#fff", border: "none" },
    secondary: { background: C.white,   color: C.text, border: `1px solid ${C.border}` },
    accent:    { background: C.primary, color: "#fff", border: "none" },
    ghost:     { background: "transparent", color: C.primary, border: `1px solid ${C.primary}40` },
    danger:    { background: C.red,     color: "#fff", border: "none" },
  };
  return (
    <button onClick={onClick} disabled={disabled} style={{ ...s[variant], borderRadius: 8, padding: "10px 22px", fontSize: 13, fontWeight: 600, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1, display: "inline-flex", alignItems: "center", gap: 6, ...style }}>
      {children}
    </button>
  );
};

const STAT_PASTELS = [C.pastelGreen, C.pastelBlue, C.pastelAmber, C.pastelPurple];
let _statCardIdx = 0;
const StatCard = ({ label, value, sub, color, Icon: IconComp, icon }) => {
  const bg = STAT_PASTELS[_statCardIdx++ % STAT_PASTELS.length];
  return (
    <Card style={{ padding: 20, background: bg, border: `1px solid ${C.border}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <Label>{label}</Label>
          <div style={{ fontSize: 22, fontWeight: 700, color: color || C.text, letterSpacing: -0.5 }}>{value}</div>
          {sub && <div style={{ fontSize: 12, color: C.textMid, marginTop: 4 }}>{sub}</div>}
        </div>
        {IconComp && <div style={{ width:36, height:36, borderRadius:10, background:C.white, display:"flex", alignItems:"center", justifyContent:"center", boxShadow:"0 1px 3px rgba(0,0,0,0.08)" }}><IconComp size={18} color={color || C.primary} /></div>}
      </div>
    </Card>
  );
};

const FeasDot = ({ label }) => {
  const color = label === "High" ? C.primary : label === "Medium" ? C.amber : C.red;
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 600, color }}><span style={{ width: 7, height: 7, borderRadius: "50%", background: color, display: "inline-block" }} />{label}</span>;
};

// InputField OUTSIDE App — stable component identity, no focus loss
const InputField = ({ label, value, onChange, type = "text", options, style = {}, borderColor }) => (
  <div style={style}>
    <Label>{label}</Label>
    {options ? (
      <select value={value} onChange={e => onChange(e.target.value)}
        style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${borderColor || C.border}`, fontSize: 13, color: C.text, background: C.white, outline: "none" }}>
        {options.map(o => <option key={typeof o === "string" ? o : o.key} value={typeof o === "string" ? o : o.key}>{typeof o === "string" ? o : o.label}</option>)}
      </select>
    ) : (
      <input type={type} value={value} onChange={e => onChange(e.target.value)}
        style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${borderColor || C.border}`, fontSize: 13, color: C.text, background: C.white, outline: "none", boxSizing: "border-box" }} />
    )}
  </div>
);

const EmptyState = ({ icon, Icon: IconComp, message, action, actionLabel }) => (
  <div style={{ textAlign: "center", padding: 80, color: C.textDim }}>
    <div style={{ display:"flex", justifyContent:"center", marginBottom: 12, opacity:0.4 }}>
      {IconComp ? <IconComp size={44} /> : <span style={{ fontSize: 40 }}>{icon}</span>}
    </div>
    <div style={{ fontSize: 15, marginBottom: 20 }}>{message}</div>
    {action && <Btn onClick={action} variant="ghost">{actionLabel}</Btn>}
  </div>
);

// Warning Modal — outside App
const WarningModal = ({ warning, onProceed, onCancel }) => {
  if (!warning.show) return null;
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ background: C.white, borderRadius: 16, padding: 36, maxWidth: 480, width: "90%", border: `2px solid ${C.red}`, boxShadow: "0 20px 60px rgba(220,38,38,0.25)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 20 }}>
          <div style={{ width: 52, height: 52, borderRadius: "50%", background: `${C.red}15`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><AlertTriangle size={26} color={C.red} /></div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 18, color: C.red }}>Poor Impact Warning</div>
            <div style={{ fontSize: 13, color: C.textDim, marginTop: 2 }}>Engineer review required before proceeding</div>
          </div>
        </div>
        <div style={{ background: `${C.red}08`, border: `1px solid ${C.red}25`, borderRadius: 10, padding: "14px 16px", marginBottom: 20 }}>
          <div style={{ fontSize: 13, color: C.text, lineHeight: 1.7 }}>
            <strong>{warning.componentLabel || "Selected material"}</strong> scored{" "}
            <strong style={{ color: C.red }}>{warning.score?.toFixed(1)} / 100 (Grade {warning.grade})</strong> — below the acceptable threshold.
          </div>
          <div style={{ fontSize: 12, color: C.textMid, marginTop: 8, lineHeight: 1.6 }}>
            This selection may result in poor sustainability outcomes, higher carbon emissions, or structural concerns.
          </div>
        </div>
        {warning.seismicNote && (
          <div style={{ background: `${C.amber}10`, border: `1px solid ${C.amber}30`, borderRadius: 8, padding: "10px 14px", marginBottom: 20, fontSize: 12, color: C.amber }}>
            Seismic Note: {warning.seismicNote}
          </div>
        )}
        <div style={{ fontSize: 12, color: C.textDim, marginBottom: 20, fontStyle: "italic" }}>
          By clicking "Proceed", you confirm you have reviewed this selection and accept responsibility for the engineering decision.
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          <Btn onClick={onCancel} variant="secondary" style={{ flex: 1 }}>← Go Back</Btn>
          <Btn onClick={onProceed} variant="danger" style={{ flex: 1 }}>Proceed Anyway</Btn>
        </div>
      </div>
    </div>
  );
};

// Best Combination Card — outside App
const BestCombinationCard = ({ components }) => {
  if (!components) return null;
  const comps = components.components;
  const scores = Object.values(comps).map(d => d.sustainability_score);
  const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;
  const avgGrade = avgScore >= 80 ? "A" : avgScore >= 65 ? "B" : avgScore >= 50 ? "C" : avgScore >= 35 ? "D" : "F";
  return (
    <Card style={{ marginBottom: 24, background: `linear-gradient(135deg, ${C.primary}08, ${C.accent}08)`, border: `1.5px solid ${C.primary}40` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 20 }}>⭐</span>
            <div style={{ fontWeight: 800, fontSize: 16, color: C.text }}>Optimal CDISC Combination</div>
            <span style={{ background: C.primary, color: "#fff", fontSize: 10, fontWeight: 700, padding: "2px 10px", borderRadius: 20 }}>RECOMMENDED SYSTEM</span>
          </div>
          <div style={{ fontSize: 13, color: C.textDim }}>Best-performing material for each structural component based on ML analysis</div>
        </div>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.8 }}>System Grade</div>
          <div style={{ fontSize: 42, fontWeight: 900, color: GRADE_COLOR[avgGrade], lineHeight: 1 }}>{avgGrade}</div>
          <div style={{ fontSize: 12, color: GRADE_COLOR[avgGrade], fontWeight: 600 }}>{avgScore.toFixed(1)} / 100</div>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
        {Object.entries(comps).map(([comp, data]) => (
          <div key={comp} style={{ background: C.white, borderRadius: 10, padding: "14px 12px", border: `1px solid ${GRADE_COLOR[data.grade]}40` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ display:"flex" }}>{(() => { const I = COMPONENT_ICONS[comp]; return I ? <I size={18} color={C.primary} /> : null; })()}</span>
              <span style={{ fontWeight: 900, fontSize: 20, color: GRADE_COLOR[data.grade] }}>{data.grade}</span>
            </div>
            <div style={{ fontSize: 10, fontWeight: 700, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.7, marginBottom: 4 }}>{COMPONENT_LABELS[comp]}</div>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.text, lineHeight: 1.3, marginBottom: 8 }}>{data.full_name?.split("—")[0]?.trim()}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontSize: 10, color: C.textDim }}>Score</span>
                <span style={{ fontSize: 11, fontWeight: 700, color: GRADE_COLOR[data.grade] }}>{data.sustainability_score?.toFixed(1)}</span>
              </div>
              <div style={{ height: 4, background: C.border, borderRadius: 2, overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${data.sustainability_score}%`, background: GRADE_COLOR[data.grade], borderRadius: 2 }} />
              </div>
              <div style={{ fontSize: 10, color: C.primary, fontWeight: 600, marginTop: 2 }}>{data.carbon_saving_pct}</div>
            </div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 16, paddingTop: 16, borderTop: `1px solid ${C.border}`, display: "flex", gap: 24 }}>
        <div style={{ fontSize: 13, color: C.textMid }}>Combined System Cost: <strong>₹{Math.round(components.total_estimated_cost).toLocaleString()}</strong></div>
      </div>
    </Card>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// MAIN APP
// ─────────────────────────────────────────────────────────────────────────────
export default function App() {
  const [mode,             setMode]             = useState("newbuild"); // "newbuild" | "retrofit"
  const [activeNav,        setActiveNav]        = useState("brief");
  const [showHome,         setShowHome]         = useState(true);   // landing page
  const [chatOpen,         setChatOpen]         = useState(false);  // floating chat widget
  const [brief,            setBrief]            = useState("");
  const [editedParams,     setEditedParams]      = useState(null);
  const [constraints,      setConstraints]       = useState({ max_budget: "", max_duration: "", min_sustainability: "" });
  const [options,          setOptions]           = useState(null);
  const [bestOption,       setBestOption]        = useState(null);
  const [reasoning,        setReasoning]         = useState(null);
  const [localContext,     setLocalContext]       = useState(null);
  const [components,       setComponents]        = useState(null);
  const [loadingComp,      setLoadingComp]       = useState(false);
  const [expandedComp,     setExpandedComp]      = useState({});
  const [trackerSubs,      setTrackerSubs]       = useState({ foundation: "pen_foundation", framing: "lsg_frames", walls: "aac_blocks", roofing: "ferrocement" });
  const [trackerResult,    setTrackerResult]     = useState(null);
  const [baselineResult,   setBaselineResult]    = useState(null);
  const [loadingTracker,   setLoadingTracker]    = useState(false);
  const [loading,          setLoading]           = useState({ extract: false, negotiate: false, reasoning: false, context: false });
  const [error,            setError]             = useState("");
  const [complianceInputs, setComplianceInputs]  = useState({ land_area: "", built_up_area: "", floors: "", front_setback: "", rear_setback: "", side_setback: "", floor_height: "3.0", parking_spaces: "0" });
  const [complianceResult, setComplianceResult]  = useState(null);
  const [loadingCompliance,setLoadingCompliance] = useState(false);
  const [chatMessages,     setChatMessages]      = useState([]);
  const [chatInput,        setChatInput]         = useState("");
  const [loadingChat,      setLoadingChat]       = useState(false);
  const [warning,          setWarning]           = useState({ show: false, score: null, grade: null, componentLabel: null, seismicNote: null, pendingAction: null });
  const [siteParams,       setSiteParams]        = useState({
    moisture_content: "", bearing_capacity: "", clay_pct: "", sand_pct: "", plasticity_index: "",
    annual_rainfall: "", avg_temp: "", peak_temp: "", solar_kwh_m2_day: "", climate_zone_est: "", lat: "", lon: "",
  });
  const [supplierResult,   setSupplierResult]   = useState(null);
  const [loadingSuppliers, setLoadingSuppliers] = useState(false);
  const [supplierLocation, setSupplierLocation] = useState("");
  const [dxfResult,        setDxfResult]        = useState(null);
  const [loadingDxf,       setLoadingDxf]       = useState(false);
  const [loadingGeo,       setLoadingGeo]       = useState(false);
  // ── Energy Design state ───────────────────────────────────────────────────
  const [energyResult,     setEnergyResult]     = useState(null);
  const [loadingEnergy,    setLoadingEnergy]    = useState(false);
  const [energyError,      setEnergyError]      = useState(null);
  // ── Retrofit state ────────────────────────────────────────────────────────
  const [retroBrief,       setRetroBrief]        = useState("");
  const [retroBuilding,    setRetroBuilding]      = useState({
    building_name: "", area: "", floors: "", age: "", location: "", climate_zone: "hot_humid",
    structural_system: "rcc_frame", original_material: "conventional_brick",
    current_use: "residential", ownership: "private",
  });
  const [retroCondition,   setRetroCondition]    = useState({
    crack_severity: "none", settlement: "none",
    load_capacity_pct: "100", // % of original design load
    rebar_corrosion: "none",  // none / minor / severe
    waterproofing: "good",    // good / leaking / failed
    foundation_condition: "good",
    notes: "",
  });
  const [retroEnv,         setRetroEnv]          = useState({
    annual_rainfall: "", avg_temp: "", seismic_zone: "zone_ii",
    flood_risk: "none", bearing_capacity: "",
  });
  const [retroBudget,      setRetroBudget]       = useState({ total_budget: "", maintenance_annual: "", target_energy_saving: "30" });
  const [retroAnalysis,    setRetroAnalysis]      = useState(null);   // computed from thresholds
  const [retroNarrative,   setRetroNarrative]    = useState(null);   // from Groq /retrofit
  const [loadingRetro,     setLoadingRetro]      = useState(false);
  const chatEndRef  = useRef(null);
  const contentRef  = useRef(null);

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [chatMessages]);

  // Scroll right panel to top on every nav change
  useEffect(() => {
    if (contentRef.current) contentRef.current.scrollTop = 0;
  }, [activeNav]);

  const siteParamsFilled = !!(siteParams.bearing_capacity && siteParams.plasticity_index && siteParams.annual_rainfall && siteParams.avg_temp);

  const completedSteps = {
    brief: !!brief.trim(), params: !!editedParams, analysis: !!options,
    components: !!components, reasoning: !!reasoning, context: !!localContext,
    tracker: !!trackerResult, compliance: !!complianceResult,
    siteiq: siteParamsFilled, chatbot: chatMessages.length > 0, export: !!options,
    // retrofit steps
    retro_building: !!(retroBuilding.area && retroBuilding.floors),
    retro_env:      !!(retroEnv.annual_rainfall || retroEnv.avg_temp),
    retro_struct:   !!retroAnalysis,
    retro_strategy: !!retroAnalysis,
    retro_cost:     !!retroAnalysis,
    retro_output:   !!(retroAnalysis && retroNarrative),
  };

  // Stable callbacks — won't cause re-renders of child components
  const updateParam = useCallback((key, val) =>
    setEditedParams(p => ({ ...p, [key]: isNaN(val) || val === "" ? val : Number(val) })), []);

  const updateCI = useCallback((key, val) =>
    setComplianceInputs(c => ({ ...c, [key]: val })), []);

  const updateSP = useCallback((key, val) =>
    setSiteParams(s => ({ ...s, [key]: val })), []);

  const updateRetroBuilding  = useCallback((k,v) => setRetroBuilding(p  => ({...p,[k]:v})),[]);
  const updateRetroCondition = useCallback((k,v) => setRetroCondition(p => ({...p,[k]:v})),[]);
  const updateRetroEnv       = useCallback((k,v) => setRetroEnv(p       => ({...p,[k]:v})),[]);
  const updateRetroBudget    = useCallback((k,v) => setRetroBudget(p    => ({...p,[k]:v})),[]);

  const updateConstraint = useCallback((key, val) =>
    setConstraints(c => ({ ...c, [key]: val })), []);

  const triggerWarningIfNeeded = useCallback((score, grade, componentLabel, seismicNote, onProceed) => {
    if (score < 40 || grade === "D" || grade === "F") {
      setWarning({ show: true, score, grade, componentLabel, seismicNote, pendingAction: onProceed });
      return true;
    }
    return false;
  }, []);

  const handleWarningProceed = useCallback(() => {
    setWarning(w => {
      if (w.pendingAction) w.pendingAction();
      return { show: false, score: null, grade: null, componentLabel: null, seismicNote: null, pendingAction: null };
    });
  }, []);

  const handleWarningCancel = useCallback(() => {
    setWarning({ show: false, score: null, grade: null, componentLabel: null, seismicNote: null, pendingAction: null });
  }, []);

  // ── API Handlers ──────────────────────────────────────────────────────────
  const handleExtract = async () => {
    if (!brief.trim()) return;
    setLoading(l => ({ ...l, extract: true })); setError("");
    try {
      const res = await axios.post(`${API}/extract`, { brief });
      const p = res.data.params;
      setEditedParams({ ...p, material: "aac_blocks", seismic_zone: p.seismic_zone || "zone_ii" });
      setConstraints({ max_budget: p.budget, max_duration: p.duration, min_sustainability: 60 });
      // Auto-fill compliance inputs
      setComplianceInputs(ci => ({
        ...ci,
        built_up_area: p.area        ? String(p.area)         : ci.built_up_area,
        floors:        p.floors      ? String(p.floors)       : ci.floors,
        floor_height:  p.floor_height? String(p.floor_height) : ci.floor_height,
      }));
      // Auto-fill site geotechnical + climate params if extracted from brief
      setSiteParams(sp => ({
        moisture_content: p.moisture_content != null ? String(p.moisture_content) : sp.moisture_content,
        bearing_capacity: p.bearing_capacity != null ? String(p.bearing_capacity) : sp.bearing_capacity,
        clay_pct:         p.clay_pct         != null ? String(p.clay_pct)         : sp.clay_pct,
        sand_pct:         p.sand_pct         != null ? String(p.sand_pct)         : sp.sand_pct,
        plasticity_index: p.plasticity_index != null ? String(p.plasticity_index) : sp.plasticity_index,
        annual_rainfall:  p.annual_rainfall  != null ? String(p.annual_rainfall)  : sp.annual_rainfall,
        avg_temp:         p.avg_temp         != null ? String(p.avg_temp)         : sp.avg_temp,
        peak_temp:        p.peak_temp        != null ? String(p.peak_temp)        : sp.peak_temp,
      }));
      axios.post(`${API}/local-context`, {
        location: p.location, climate_zone: p.climate_zone, building_type: p.building_type,
        seismic_zone: p.seismic_zone || "zone_ii", soil_type: p.soil_type || "clay",
        floors: p.floors || 1,
        annual_rainfall: p.annual_rainfall || null, avg_temp: p.avg_temp || null,
        bearing_capacity: p.bearing_capacity || null, plasticity_index: p.plasticity_index || null,
      }).then(r => setLocalContext(r.data)).catch(() => {});
      setActiveNav("params");
    } catch { setError("Extraction failed. Check backend."); }
    setLoading(l => ({ ...l, extract: false }));
  };

  const handleNegotiate = async () => {
    setLoading(l => ({ ...l, negotiate: true })); setError("");
    try {
      const res = await axios.post(`${API}/negotiate`, {
        params: editedParams,
        max_budget: Number(constraints.max_budget),
        max_duration: Number(constraints.max_duration),
        min_sustainability: Number(constraints.min_sustainability),
      });
      setOptions(res.data.options);
      setBestOption(res.data.best_option);
      setLoading(l => ({ ...l, reasoning: true }));
      setActiveNav("analysis");
      axios.post(`${API}/reasoning`, { params: editedParams, options: res.data.options, best_option: res.data.best_option })
        .then(r => setReasoning(r.data.reasoning)).catch(() => {})
        .finally(() => setLoading(l => ({ ...l, reasoning: false })));
    } catch { setError("Analysis failed."); }
    setLoading(l => ({ ...l, negotiate: false }));
  };

  const handleComponents = async () => {
    setLoadingComp(true);
    try {
      const res = await axios.post(`${API}/components`, {
        params: editedParams,
        max_budget: Number(constraints.max_budget),
        max_duration: Number(constraints.max_duration),
        min_sustainability: Number(constraints.min_sustainability),
      });
      setComponents(res.data);
    } catch {}
    setLoadingComp(false);
  };

  // FIX: runTracker separated from handleTracker so it can be passed as callback
  const runTracker = useCallback(async () => {
    setLoadingTracker(true);
    try {
      const res = await axios.post(`${API}/tracker-components`, {
        params: editedParams,
        max_budget: Number(constraints.max_budget),
        max_duration: Number(constraints.max_duration),
        min_sustainability: Number(constraints.min_sustainability),
        substitutions: trackerSubs,
      });
      setTrackerResult(res.data);
      // First run becomes the fixed baseline (Run 1) — never overwritten after that
      setBaselineResult(prev => prev === null ? res.data : prev);
    } catch {}
    setLoadingTracker(false);
  }, [editedParams, constraints, trackerSubs]);

  // FIX: warning check runs EVERY time, not gated on existing trackerResult
  const handleTracker = useCallback(() => {
    if (options) {
      for (const [comp, matKey] of Object.entries(trackerSubs)) {
        const matData = options.find(o => o.material === matKey);
        if (matData && (matData.sustainability_score < 40 || matData.grade === "D" || matData.grade === "F")) {
          const triggered = triggerWarningIfNeeded(
            matData.sustainability_score, matData.grade,
            `${COMPONENT_LABELS[comp]}: ${matData.full_name?.split("—")[0]?.trim()}`,
            matData.seismic_note,
            runTracker,
          );
          if (triggered) return;
        }
      }
    }
    runTracker();
  }, [options, trackerSubs, triggerWarningIfNeeded, runTracker]);

  const handleCompliance = async () => {
    setLoadingCompliance(true);
    try {
      const res = await axios.post(`${API}/compliance`, {
        building_type:  editedParams?.building_type || "residential",
        land_area:      Number(complianceInputs.land_area),
        built_up_area:  Number(complianceInputs.built_up_area) || Number(editedParams?.area) || 0,
        floors:         Number(complianceInputs.floors) || editedParams?.floors || 1,
        front_setback:  Number(complianceInputs.front_setback),
        rear_setback:   Number(complianceInputs.rear_setback),
        side_setback:   Number(complianceInputs.side_setback),
        floor_height:   Number(complianceInputs.floor_height) || 3.0,
        parking_spaces: Number(complianceInputs.parking_spaces) || 0,
      });
      setComplianceResult(res.data);
    } catch { setError("Compliance check failed. Ensure backend is running."); }
    setLoadingCompliance(false);
  };

  const handleEnergyDesign = async (payload) => {
    setLoadingEnergy(true);
    setEnergyError(null);
    try {
      const res = await axios.post(`${API}/energy-design`, payload);
      setEnergyResult(res.data);
    } catch (e) {
      setEnergyError("Energy design calculation failed. Ensure backend is running.");
    }
    setLoadingEnergy(false);
  };

  // Auto-fetch soil + climate from location string
  const handleFetchGeoData = useCallback(async (locationStr) => {
    const loc = locationStr || editedParams?.location || "";
    if (!loc) return;
    setLoadingGeo(true);
    try {
      // Geocode via Nominatim (free, no API key, called from frontend)
      const geoRes = await axios.get(`https://nominatim.openstreetmap.org/search`, {
        params: { q: loc + ", India", format: "json", limit: 1 },
        headers: { "User-Agent": "GreenBuildAI/1.0" }
      });
      if (!geoRes.data?.length) { setLoadingGeo(false); return; }
      const { lat, lon } = geoRes.data[0];
      const latF = parseFloat(lat), lonF = parseFloat(lon);
      setSiteParams(sp => ({ ...sp, lat: String(latF), lon: String(lonF) }));

      // ── Soil: call SoilGrids directly from frontend ──
      try {
        const soilUrl = `https://rest.soilgrids.org/soilgrids/v2.0/properties/query?lat=${latF}&lon=${lonF}&property=clay&property=sand&property=bdod&depth=0-30cm&value=mean`;
        const soilRes = await axios.get(soilUrl);
        const layers = soilRes.data?.properties?.layers || [];
        let clay = null, sand = null;
        layers.forEach(l => {
          const val = l?.depths?.[0]?.values?.mean;
          if (val == null) return;
          if (l.name === "clay") clay = Math.round(val / 10);
          if (l.name === "sand") sand = Math.round(val / 10);
        });
        const bc = clay == null ? null : clay > 50 ? 75 : clay > 35 ? 120 : clay > 20 ? 200 : sand > 60 ? 150 : 250;
        const soilType = clay == null ? null : clay > 40 ? "clay" : sand > 60 ? "sandy" : "loamy";
        setSiteParams(sp => ({
          ...sp,
          clay_pct:         clay != null ? String(clay) : sp.clay_pct,
          sand_pct:         sand != null ? String(sand) : sp.sand_pct,
          bearing_capacity: bc   != null ? String(bc)   : sp.bearing_capacity,
        }));
        if (soilType) updateParam("soil_type", soilType);
      } catch {}

      // ── Climate: call NASA POWER directly from frontend ──
      try {
        const nasaUrl = `https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=T2M,PRECTOTCORR,ALLSKY_SFC_SW_DWN&community=RE&longitude=${lonF}&latitude=${latF}&format=JSON`;
        const climRes = await axios.get(nasaUrl, { headers: { "User-Agent": "GreenBuildAI/1.0" } });
        const params = climRes.data?.properties?.parameter || {};
        const monthlyTemp = Object.entries(params.T2M || {}).filter(([k]) => k !== "ANN").map(([,v]) => v).filter(v => v !== -999);
        const monthlyRain = Object.entries(params.PRECTOTCORR || {}).filter(([k]) => k !== "ANN").map(([,v]) => v).filter(v => v !== -999);
        const monthlySolar = Object.entries(params.ALLSKY_SFC_SW_DWN || {}).filter(([k]) => k !== "ANN").map(([,v]) => v).filter(v => v !== -999);
        const avgTemp = monthlyTemp.length ? +(monthlyTemp.reduce((a,b)=>a+b,0)/monthlyTemp.length).toFixed(1) : null;
        const rainfall = monthlyRain.length ? Math.round(monthlyRain.reduce((a,b)=>a+b,0) * 30) : null;
        const solar = monthlySolar.length ? +(monthlySolar.reduce((a,b)=>a+b,0)/monthlySolar.length).toFixed(2) : null;
        const cz = avgTemp && rainfall
          ? avgTemp > 24 && rainfall > 1500 ? "hot_humid"
          : avgTemp > 24 && rainfall < 800  ? "hot_dry"
          : avgTemp < 15 ? "cold"
          : avgTemp > 20 ? "composite" : "temperate"
          : null;
        setSiteParams(sp => ({
          ...sp,
          annual_rainfall: rainfall != null ? String(rainfall) : sp.annual_rainfall,
          avg_temp:        avgTemp  != null ? String(avgTemp)  : sp.avg_temp,
          solar_kwh_m2_day: solar  != null ? String(solar)    : sp.solar_kwh_m2_day,
          climate_zone_est: cz     != null ? cz               : sp.climate_zone_est,
        }));
        if (cz) updateParam("climate_zone", cz);
      } catch {}

    } catch {}
    setLoadingGeo(false);
  }, [editedParams, updateParam]);

  // DXF upload and analysis
  const handleDxfUpload = useCallback(async (file) => {
    if (!file) return;
    setLoadingDxf(true);
    setDxfResult(null);
    try {
      const text = await file.text();
      if (!text || text.trim().length < 20) {
        setDxfResult({ error: "File appears empty or unreadable. Ensure it is a valid .dxf file." });
        setLoadingDxf(false);
        return;
      }
      const res = await axios.post(`${API}/analyse-dxf`, {
        dxf_content: text,
        climate_zone:    editedParams?.climate_zone    || "hot_humid",
        avg_temp:        parseFloat(editedParams?.avg_temp || siteParams.avg_temp) || 30,
        annual_rainfall: parseFloat(editedParams?.annual_rainfall || siteParams.annual_rainfall) || 2500,
      });
      if (res.data?.error) {
        setDxfResult({ error: res.data.error });
      } else {
        setDxfResult(res.data);
        if (res.data.geometry?.floor_area_m2) {
          updateParam("area", Math.round(res.data.geometry.floor_area_m2));
        }
      }
    } catch (e) {
      const msg = e?.response?.data?.detail || e?.response?.data?.error || e?.message || "Unknown error";
      setDxfResult({ error: "Upload failed: " + msg + ". Check the backend is running." });
    }
    setLoadingDxf(false);
  }, [editedParams, siteParams, updateParam]);

  const handleSuppliers = useCallback(async (locationOverride) => {
    const loc = locationOverride || supplierLocation || editedParams?.location || "Kerala";
    if (!components) return;
    setLoadingSuppliers(true);
    try {
      // Get recommended materials from components panel
      const recMaterials = Object.values(components.components).map(c => c.recommended);
      const res = await axios.post(`${API}/suppliers`, {
        project_location: loc,
        materials: recMaterials,
        area: editedParams?.area || 1000,
      });
      setSupplierResult(res.data);
      if (locationOverride) setSupplierLocation(locationOverride);
    } catch {}
    setLoadingSuppliers(false);
  }, [supplierLocation, editedParams, components]);

  const handleRefreshContext = useCallback(async () => {
    if (!editedParams) return;
    setLoading(l => ({ ...l, context: true }));
    try {
      const res = await axios.post(`${API}/local-context`, {
        location:        editedParams.location,
        climate_zone:    editedParams.climate_zone,
        building_type:   editedParams.building_type,
        seismic_zone:    editedParams.seismic_zone   || "zone_ii",
        soil_type:       editedParams.soil_type      || "clay",
        floors:          editedParams.floors         || 1,
        annual_rainfall: siteParams.annual_rainfall  ? Number(siteParams.annual_rainfall)  : null,
        avg_temp:        siteParams.avg_temp         ? Number(siteParams.avg_temp)         : null,
        bearing_capacity:siteParams.bearing_capacity ? Number(siteParams.bearing_capacity) : null,
        plasticity_index:siteParams.plasticity_index ? Number(siteParams.plasticity_index) : null,
      });
      setLocalContext(res.data);
    } catch {}
    setLoading(l => ({ ...l, context: false }));
  }, [editedParams, siteParams]);

  const handleChat = async () => {
    if (!chatInput.trim() || loadingChat) return;
    const userMsg = { role: "user", content: chatInput.trim() };
    setChatMessages(m => [...m, userMsg]);
    setChatInput("");
    setLoadingChat(true);
    try {
      const res = await axios.post(`${API}/chat`, {
        message: userMsg.content,
        history: chatMessages,
        params:  editedParams,
        options: options?.slice(0, 8) || [],
        components: components ? Object.fromEntries(
          Object.entries(components.components).map(([k, v]) => [k, {
            full_name: v.full_name, grade: v.grade,
            sustainability_score: v.sustainability_score,
            carbon_saving_pct: v.carbon_saving_pct,
          }])
        ) : {},
        best_option: bestOption,
      });
      setChatMessages(m => [...m, { role: "assistant", content: res.data.reply }]);
    } catch {
      setChatMessages(m => [...m, { role: "assistant", content: "Sorry, couldn't reach the AI. Check that the backend is running." }]);
    }
    setLoadingChat(false);
  };

  const handleChatKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleChat(); }
  };

  // ── Retrofit: extract brief ───────────────────────────────────────────────
  const handleRetroExtract = async () => {
    if (!retroBrief.trim()) return;
    setLoading(l => ({...l, extract: true})); setError("");
    try {
      const res = await axios.post(`${API}/extract-retrofit`, { brief: retroBrief });
      const p = res.data.params;
      setRetroBuilding(b => ({
        ...b,
        area:              p.area        ? String(p.area)         : b.area,
        floors:            p.floors      ? String(p.floors)       : b.floors,
        age:               p.building_age? String(p.building_age) : b.age,
        location:          p.location    || b.location,
        climate_zone:      p.climate_zone|| b.climate_zone,
        structural_system: p.structural_system || b.structural_system,
        building_name:     p.building_name || b.building_name,
      }));
      setRetroCondition(c => ({
        ...c,
        crack_severity:       p.crack_severity       || c.crack_severity,
        settlement:           p.settlement           || c.settlement,
        load_capacity_pct:    p.load_capacity_pct    ? String(p.load_capacity_pct) : c.load_capacity_pct,
        rebar_corrosion:      p.rebar_corrosion       || c.rebar_corrosion,
        waterproofing:        p.waterproofing         || c.waterproofing,
        foundation_condition: p.foundation_condition  || c.foundation_condition,
        notes:                p.condition_notes       || c.notes,
      }));
      setRetroEnv(e => ({
        ...e,
        annual_rainfall: p.annual_rainfall ? String(p.annual_rainfall) : e.annual_rainfall,
        avg_temp:        p.avg_temp        ? String(p.avg_temp)        : e.avg_temp,
        seismic_zone:    p.seismic_zone    || e.seismic_zone,
        flood_risk:      p.flood_risk      || e.flood_risk,
        bearing_capacity:p.bearing_capacity? String(p.bearing_capacity): e.bearing_capacity,
      }));
      setRetroBudget(b => ({
        ...b,
        total_budget: p.budget ? String(p.budget) : b.total_budget,
      }));
      setActiveNav("retro_building");
    } catch { setError("Retrofit extraction failed. Check backend."); }
    setLoading(l => ({...l, extract: false}));
  };

  // ── Retrofit: run analysis (frontend rules + Groq narrative) ─────────────
  const handleRetroAnalyze = async () => {
    setLoadingRetro(true); setError("");
    // ── 1. Frontend structural scoring ──
    const crackData  = CRACK_RISK[retroCondition.crack_severity]  || CRACK_RISK.none;
    const settleData = SETTLEMENT_RISK[retroCondition.settlement]  || SETTLEMENT_RISK.none;
    const loadPct    = parseFloat(retroCondition.load_capacity_pct) || 100;
    const age        = parseFloat(retroBuilding.age) || 0;
    const area       = parseFloat(retroBuilding.area) || 1000;
    const budget     = parseFloat(retroBudget.total_budget) || 0;
    const rain       = parseFloat(retroEnv.annual_rainfall) || 0;
    const avgt       = parseFloat(retroEnv.avg_temp) || 25;
    const bc         = parseFloat(retroEnv.bearing_capacity) || 150;

    const structScore = Math.round(
      crackData.score * 0.30 + settleData.score * 0.25 +
      Math.min(100, loadPct) * 0.25 +
      (retroCondition.rebar_corrosion === "none" ? 100 : retroCondition.rebar_corrosion === "minor" ? 60 : 20) * 0.10 +
      (retroCondition.waterproofing === "good" ? 100 : retroCondition.waterproofing === "leaking" ? 50 : 20) * 0.10
    );

    const overallRisk = structScore >= 75 ? "low" : structScore >= 50 ? "medium" : structScore >= 30 ? "high" : "critical";
    const ageRisk = age >= 50 ? "critical" : age >= 30 ? "high" : age >= 15 ? "medium" : "low";

    // ── 2. Strategy selection ──
    const strategies = [];
    if (crackData.risk === "critical" || crackData.risk === "high") {
      strategies.push({ type: "structural", priority: "CRITICAL", action: "Column/Beam Jacketing or FRP Wrap", interventions: ["jacketing_rcc","frp_wrap"], reason: `${crackData.label} detected — immediate structural intervention required` });
    } else if (crackData.risk === "medium") {
      strategies.push({ type: "structural", priority: "HIGH", action: "Beam Jacketing + Crack Repair", interventions: ["jacketing_rcc"], reason: "Moderate cracking indicates reduced load transfer capacity" });
    }
    if (settleData.risk === "critical" || settleData.risk === "high") {
      strategies.push({ type: "foundation", priority: "CRITICAL", action: "Micro-piling or Underpinning", interventions: ["micro_piling","underpinning"], reason: `${settleData.label} — foundation must be stabilised before other work` });
    } else if (settleData.risk === "medium") {
      strategies.push({ type: "foundation", priority: "HIGH", action: "Pressure Grouting", interventions: ["grouting"], reason: "Moderate settlement risk — grout voids beneath slab" });
    }
    if (bc < 75) strategies.push({ type: "foundation", priority: "CRITICAL", action: "Piled Raft / Micro-piling", interventions: ["micro_piling"], reason: `Bearing capacity ${bc} kN/m² is critically low` });
    if (retroCondition.waterproofing !== "good") {
      strategies.push({ type: "roofing", priority: retroCondition.waterproofing === "failed" ? "CRITICAL" : "HIGH", action: rain > 1500 ? "Full Re-roofing with Ferrocement + DPC" : "Cool Roof Coating + Waterproofing", interventions: rain > 1500 ? ["ferrocement_roof","cool_roof_coat"] : ["cool_roof_coat"], reason: `Waterproofing ${retroCondition.waterproofing} — rainfall ${rain}mm/yr` });
    }
    if (retroCondition.rebar_corrosion !== "none") {
      strategies.push({ type: "structural", priority: retroCondition.rebar_corrosion === "severe" ? "CRITICAL" : "HIGH", action: "Corrosion Treatment + FRP Wrap", interventions: ["frp_wrap"], reason: `Rebar corrosion (${retroCondition.rebar_corrosion}) — section loss reduces capacity` });
    }
    if (loadPct < 70) {
      strategies.push({ type: "structural", priority: "HIGH", action: "Shear Wall Addition", interventions: ["shear_wall"], reason: `Load capacity at ${loadPct}% of design — lateral resistance upgrade needed` });
    }

    // ── 3. Material recommendations ──
    const wallRecs = [], roofRecs = [];
    if (avgt > 28) wallRecs.push("aac_cladding", "hempcrete_insul");
    else wallRecs.push("pcb_overlay", "fly_ash_repoint");
    if (rain > 1500) roofRecs.push("ferrocement_roof", "green_roof");
    else roofRecs.push("clay_tile_reroof", "cool_roof_coat");

    const allInterventions = [...new Set(strategies.flatMap(s => s.interventions))];
    const totalCost = allInterventions.reduce((sum, k) => sum + (RETRO_COSTS[k]?.cost || 0) * area, 0)
      + wallRecs.reduce((sum, k) => sum + (RETRO_COSTS[k]?.cost || 0) * area * 0.6, 0)
      + roofRecs.slice(0,1).reduce((sum, k) => sum + (RETRO_COSTS[k]?.cost || 0) * area, 0);

    const rebuildCost = area * 3500 * (parseFloat(retroBuilding.floors)||1);
    const carbonSavedPct = Math.round(40 + (100 - structScore) * 0.3); // retrofit vs demolish-rebuild
    const maintenanceSaving = Math.round(totalCost * 0.08); // 8% annualised saving estimate
    const complianceGap = structScore < 50 || age > 40;

    const analysis = {
      structScore, overallRisk, ageRisk, strategies,
      wallRecs, roofRecs, allInterventions,
      totalCost: Math.round(totalCost),
      rebuildCost: Math.round(rebuildCost),
      costVsRebuild: Math.round((totalCost / rebuildCost) * 100),
      carbonSavedPct,
      maintenanceSaving,
      complianceGap,
      budgetFeasible: budget > 0 ? totalCost <= budget : null,
    };
    setRetroAnalysis(analysis);

    // ── 4. Groq narrative ──
    try {
      const res = await axios.post(`${API}/retrofit`, {
        building: retroBuilding, condition: retroCondition, env: retroEnv,
        budget: retroBudget, analysis,
      });
      setRetroNarrative(res.data.narrative);
    } catch { setRetroNarrative(null); }

    setLoadingRetro(false);
    setActiveNav("retro_struct");
  };

  // ── PDF Export ────────────────────────────────────────────────────────────
  const exportTechnical = () => {
    const doc = new jsPDF();
    const addLine = (text, x, y, size = 10, style = "normal") => {
      doc.setFontSize(size); doc.setFont("helvetica", style);
      const lines = doc.splitTextToSize(text, 180);
      doc.text(lines, x, y);
      return y + lines.length * (size * 0.45);
    };
    doc.setFillColor(15, 25, 35); doc.rect(0, 0, 210, 30, "F");
    doc.setTextColor(255, 255, 255); doc.setFontSize(16); doc.setFont("helvetica", "bold");
    doc.text("GreenBuild AI — Technical Report", 14, 13);
    doc.setFontSize(9); doc.setFont("helvetica", "normal");
    doc.text("CDISC Sustainable Construction Analysis", 14, 21);
    doc.setTextColor(0, 0, 0);
    let y = 38;
    if (editedParams) {
      doc.setFillColor(248, 249, 252); doc.rect(14, y - 5, 182, 28, "F");
      doc.setFontSize(9); doc.setFont("helvetica", "bold"); doc.setTextColor(14, 163, 113);
      doc.text("PROJECT OVERVIEW", 18, y + 2);
      doc.setFont("helvetica", "normal"); doc.setTextColor(0, 0, 0);
      y = addLine(`Building Type: ${editedParams.building_type} | Area: ${editedParams.area}m² | Floors: ${editedParams.floors}`, 18, y + 8, 9);
      y = addLine(`Budget: Rs ${Number(editedParams.budget).toLocaleString()} | Location: ${editedParams.location} | Climate: ${editedParams.climate_zone}`, 18, y + 2, 9);
      y = addLine(`Soil: ${editedParams.soil_type} | Seismic: ${(editedParams.seismic_zone || "zone_ii").replace("_", " ").toUpperCase()}`, 18, y + 2, 9);
      y += 10;
    }
    const clean = s => (s || "").replace(/[~]/g, "").replace(/×/g, "x").replace(/m³/g, "m3").replace(/m²/g, "m2").replace(/[^\x00-\x7F]/g, "");
    if (options) {
      doc.setFontSize(12); doc.setFont("helvetica", "bold"); doc.setTextColor(14, 163, 113);
      doc.text("CDISC MATERIAL ANALYSIS", 14, y);
      doc.setDrawColor(14, 163, 113); doc.line(14, y + 2, 196, y + 2); y += 10;
      const byComp = {};
      options.forEach(o => { const c = o.component || "general"; byComp[c] = byComp[c] || []; byComp[c].push(o); });
      Object.entries(byComp).forEach(([comp, mats]) => {
        if (y > 250) { doc.addPage(); y = 20; }
        doc.setFontSize(10); doc.setFont("helvetica", "bold"); doc.setTextColor(21, 101, 192);
        doc.text(comp.toUpperCase(), 14, y); y += 6;
        doc.setFont("helvetica", "normal"); doc.setTextColor(0, 0, 0);
        mats.forEach(o => {
          if (y > 270) { doc.addPage(); y = 20; }
          const isBest = o.material === bestOption;
          if (isBest) { doc.setFillColor(240, 253, 244); doc.rect(14, y - 3, 182, 8, "F"); }
          const shortName = (o.full_name || o.material).split("—")[0].trim().substring(0, 32);
          y = addLine(`${isBest ? "* " : "  "}${shortName} | Score: ${o.sustainability_score.toFixed(1)} (${o.grade}) | ${clean(o.carbon_saving_pct)} | Rs${Math.round(o.cost).toLocaleString()} | ${o.feasibility_label}`, 16, y, 8); y += 1;
        }); y += 4;
      });
    }
    if (complianceResult) {
      if (y > 200) { doc.addPage(); y = 20; }
      // Section header
      doc.setFontSize(12); doc.setFont("helvetica", "bold"); doc.setTextColor(14, 163, 113);
      doc.text("COMPLIANCE CHECK RESULTS", 14, y);
      doc.setDrawColor(14, 163, 113); doc.setLineWidth(0.5); doc.line(14, y + 2, 196, y + 2); y += 12;

      // Status banner
      const sColor = complianceResult.status === "COMPLIANT" ? [14, 163, 113] : complianceResult.status === "MINOR VIOLATIONS" ? [217, 119, 6] : [220, 38, 38];
      doc.setFillColor(...sColor.map(v => Math.round(v * 0.12 + 255 * 0.88)));
      doc.rect(14, y - 4, 182, 14, "F");
      doc.setFontSize(10); doc.setFont("helvetica", "bold"); doc.setTextColor(...sColor);
      doc.text(`${complianceResult.status}  —  ${complianceResult.pass_count} of ${complianceResult.total_rules} rules passed`, 18, y + 4);
      y += 18;

      // Derived metrics row
      const d = complianceResult.derived;
      doc.setFontSize(8); doc.setFont("helvetica", "normal"); doc.setTextColor(74, 85, 104);
      const metrics = [
        `FAR: ${d.far_achieved}`,
        `Coverage: ${d.coverage_pct}%`,
        `Total Built-up: ${d.total_built_up_area}m2`,
        `Height: ${d.building_height_m}m`,
        `Parking req: ${d.required_parking}`,
      ];
      doc.text(metrics.join("   |   "), 14, y); y += 10;

      // Rules table header
      doc.setFillColor(240, 242, 245);
      doc.rect(14, y - 3, 182, 8, "F");
      doc.setFontSize(8); doc.setFont("helvetica", "bold"); doc.setTextColor(74, 85, 104);
      doc.text("Rule", 18, y + 2);
      doc.text("Code", 110, y + 2);
      doc.text("Provided", 140, y + 2);
      doc.text("Limit", 165, y + 2);
      doc.text("Status", 185, y + 2);
      y += 10;

      // Rules rows
      complianceResult.rules.forEach(r => {
        if (y > 265) { doc.addPage(); y = 20; }
        const rowColor = r.pass ? [240, 253, 244] : [254, 242, 242];
        doc.setFillColor(...rowColor);
        doc.rect(14, y - 3, 182, 16, "F");
        doc.setDrawColor(228, 233, 240); doc.setLineWidth(0.3);
        doc.line(14, y + 13, 196, y + 13);

        // Rule name
        doc.setFontSize(8); doc.setFont("helvetica", "bold"); doc.setTextColor(15, 25, 35);
        const nameLines = doc.splitTextToSize(r.name, 88);
        doc.text(nameLines[0], 18, y + 2);

        // Code badge
        doc.setFont("helvetica", "normal"); doc.setTextColor(74, 85, 104);
        doc.text(r.code || "", 110, y + 2);

        // Value / limit
        doc.setFont("helvetica", "bold");
        doc.setTextColor(r.pass ? 14 : 220, r.pass ? 163 : 38, r.pass ? 113 : 38);
        doc.text(String(r.value || ""), 140, y + 2);
        doc.setFont("helvetica", "normal"); doc.setTextColor(74, 85, 104);
        doc.text(String(r.limit || ""), 165, y + 2);

        // Pass/fail
        doc.setFont("helvetica", "bold");
        doc.setTextColor(r.pass ? 14 : 220, r.pass ? 163 : 38, r.pass ? 113 : 38);
        doc.text(r.pass ? "PASS" : "FAIL", 185, y + 2);

        // Detail line
        doc.setFont("helvetica", "normal"); doc.setTextColor(100, 116, 139); doc.setFontSize(7);
        const detail = r.detail ? r.detail.substring(0, 90) : "";
        doc.text(detail, 18, y + 8);

        y += 18;

        // Suggestion for failed rules
        if (!r.pass && r.suggestion) {
          if (y > 265) { doc.addPage(); y = 20; }
          doc.setFillColor(255, 251, 235);
          doc.rect(18, y - 2, 174, 8, "F");
          doc.setFontSize(7); doc.setFont("helvetica", "italic"); doc.setTextColor(180, 100, 0);
          const sug = ("Fix: " + r.suggestion).substring(0, 110);
          doc.text(sug, 22, y + 3);
          y += 10;
        }
      });

      doc.setFontSize(7); doc.setFont("helvetica", "italic"); doc.setTextColor(148, 163, 184);
      y = addLine("Note: Setback values based on NBC 2016 defaults — pending confirmation of KPBR 2019 exact figures.", 14, y + 4, 7);
      y += 6;
    }
    doc.setFontSize(8); doc.setFont("helvetica", "normal"); doc.setTextColor(148, 163, 184);
    doc.text(`Generated by GreenBuild AI | ${new Date().toLocaleDateString()}`, 14, 287);
    doc.save("greenbuild-technical-report.pdf");
  };

  const exportExecutive = () => {
    const doc = new jsPDF();
    doc.setFillColor(14, 163, 113); doc.rect(0, 0, 210, 35, "F");
    doc.setTextColor(255, 255, 255); doc.setFontSize(18); doc.setFont("helvetica", "bold");
    doc.text("GreenBuild AI — Executive Summary", 14, 14);
    doc.setFontSize(9); doc.setFont("helvetica", "normal");
    doc.text("Sustainable CDISC Construction Recommendation", 14, 23);
    doc.setTextColor(0, 0, 0);
    let y = 45;
    if (bestOption && options) {
      const best = options.find(o => o.material === bestOption);
      if (best) {
        doc.setFillColor(240, 253, 244); doc.rect(14, y, 182, 40, "F");
        doc.setFontSize(9); doc.setFont("helvetica", "bold"); doc.setTextColor(14, 163, 113);
        doc.text("PRIMARY RECOMMENDATION", 18, y + 8);
        doc.setFontSize(13); doc.setTextColor(15, 25, 35);
        doc.text((best.full_name || bestOption).split("—")[0].trim(), 18, y + 17);
        doc.setFontSize(9); doc.setFont("helvetica", "normal"); doc.setTextColor(74, 85, 104);
        doc.text(`Grade: ${best.grade} (${best.sustainability_score.toFixed(1)}/100) | Cost: Rs ${Math.round(best.cost).toLocaleString()}`, 18, y + 25);
        y += 48;
      }
    }
    if (components) {
      doc.setFontSize(11); doc.setFont("helvetica", "bold"); doc.setTextColor(21, 101, 192);
      doc.text("COMPONENT SYSTEM", 14, y);
      doc.setDrawColor(21, 101, 192); doc.line(14, y + 2, 196, y + 2); y += 10;
      Object.entries(components.components).forEach(([comp, data]) => {
        doc.setFillColor(248, 249, 252); doc.rect(14, y - 3, 182, 14, "F");
        doc.setFontSize(9); doc.setFont("helvetica", "bold"); doc.setTextColor(15, 25, 35);
        doc.text(`${comp.charAt(0).toUpperCase() + comp.slice(1)}: ${(data.full_name || "").split("—")[0].trim()}`, 18, y + 4);
        doc.setFont("helvetica", "normal"); doc.setTextColor(74, 85, 104); doc.setFontSize(8);
        doc.text(`Grade ${data.grade} | ${(data.carbon_saving_pct || "").replace(/[~]/g, "")}`, 18, y + 10);
        y += 18;
      });
    }
    if (complianceResult) {
      y += 5;
      doc.setFontSize(10); doc.setFont("helvetica", "bold"); doc.setTextColor(14, 163, 113);
      doc.text(`Compliance: ${complianceResult.status} (${complianceResult.pass_count}/${complianceResult.total_rules} rules passed)`, 14, y);
    }
    doc.setFontSize(8); doc.setFont("helvetica", "normal"); doc.setTextColor(148, 163, 184);
    doc.text(`Generated by GreenBuild AI | ${new Date().toLocaleDateString()}`, 14, 287);
    doc.save("greenbuild-executive-summary.pdf");
  };

  // ── Panel renderer ────────────────────────────────────────────────────────
  const renderPanel = () => {
    if (mode === "retrofit") {
      switch (activeNav) {
        case "brief":          return <RetroBriefPanel retroBrief={retroBrief} setRetroBrief={setRetroBrief} loading={loading} error={error} onExtract={handleRetroExtract} />;
        case "retro_building": return <RetroBuildingPanel retroBuilding={retroBuilding} retroCondition={retroCondition} updateRetroBuilding={updateRetroBuilding} updateRetroCondition={updateRetroCondition} onNext={() => setActiveNav("retro_env")} />;
        case "retro_env":      return <RetroEnvPanel retroEnv={retroEnv} retroBudget={retroBudget} updateRetroEnv={updateRetroEnv} updateRetroBudget={updateRetroBudget} loadingRetro={loadingRetro} onAnalyze={handleRetroAnalyze} onNav={setActiveNav} />;
        case "retro_struct":   return <RetroStructPanel retroAnalysis={retroAnalysis} retroBuilding={retroBuilding} retroCondition={retroCondition} onNav={setActiveNav} />;
        case "retro_strategy": return <RetroStrategyPanel retroAnalysis={retroAnalysis} retroBuilding={retroBuilding} onNav={setActiveNav} />;
        case "retro_cost":     return <RetroCostPanel retroAnalysis={retroAnalysis} retroBuilding={retroBuilding} retroBudget={retroBudget} onNav={setActiveNav} />;
        case "retro_output":   return <RetroOutputPanel retroAnalysis={retroAnalysis} retroNarrative={retroNarrative} retroBuilding={retroBuilding} retroCondition={retroCondition} retroEnv={retroEnv} retroBudget={retroBudget} onNav={setActiveNav} />;
        case "chatbot":        return <ChatbotPanel chatMessages={chatMessages} chatInput={chatInput} setChatInput={setChatInput} loadingChat={loadingChat} onChat={handleChat} onChatKey={handleChatKey} editedParams={editedParams} chatEndRef={chatEndRef} />;
        case "export":         return <RetroExportPanel retroAnalysis={retroAnalysis} retroNarrative={retroNarrative} retroBuilding={retroBuilding} />;
        default:               return <RetroBriefPanel retroBrief={retroBrief} setRetroBrief={setRetroBrief} loading={loading} error={error} onExtract={handleRetroExtract} />;
      }
    }
    switch (activeNav) {
      case "brief":        return <BriefPanel brief={brief} setBrief={setBrief} loading={loading} error={error} onExtract={handleExtract} />;
      case "params":       return <ParamsPanel editedParams={editedParams} constraints={constraints} loading={loading} updateParam={updateParam} updateConstraint={updateConstraint} onNegotiate={handleNegotiate} onNav={setActiveNav} siteParams={siteParams} updateSP={updateSP} complianceInputs={complianceInputs} updateCI={updateCI} dxfResult={dxfResult} loadingDxf={loadingDxf} onDxfUpload={handleDxfUpload} loadingGeo={loadingGeo} onFetchGeo={handleFetchGeoData} />;
      case "analysis":     return <AnalysisPanel options={options} bestOption={bestOption} onNav={setActiveNav} editedParams={editedParams} />;
      case "components":   return <ComponentsPanel options={options} components={components} loadingComp={loadingComp} expandedComp={expandedComp} setExpandedComp={setExpandedComp} onComponents={handleComponents} onNav={setActiveNav} supplierResult={supplierResult} loadingSuppliers={loadingSuppliers} onSuppliers={handleSuppliers} />;
      case "siteanalysis": return <SiteAnalysisPanel editedParams={editedParams} options={options} siteParams={siteParams} updateSP={updateSP} onNav={setActiveNav} complianceInputs={complianceInputs} updateCI={updateCI} complianceResult={complianceResult} loadingCompliance={loadingCompliance} onCompliance={handleCompliance} dxfResult={dxfResult} />;
      case "energydesign": return <EnergyDesignPanel extractedParams={editedParams} climateData={siteParams} onRun={handleEnergyDesign} loading={loadingEnergy} result={energyResult} error={energyError} />;
      case "tracker":      return <TrackerPanel editedParams={editedParams} options={options} trackerSubs={trackerSubs} setTrackerSubs={setTrackerSubs} trackerResult={trackerResult} baselineResult={baselineResult} loadingTracker={loadingTracker} onTracker={handleTracker} onNav={setActiveNav} />;
      case "suppliers":    return <SupplierPanel components={components} supplierResult={supplierResult} loadingSuppliers={loadingSuppliers} onSuppliers={handleSuppliers} supplierLocation={supplierLocation} setSupplierLocation={setSupplierLocation} onNav={setActiveNav} editedParams={editedParams} />;
      case "chatbot":      return <ChatbotPanel chatMessages={chatMessages} chatInput={chatInput} setChatInput={setChatInput} loadingChat={loadingChat} onChat={handleChat} onChatKey={handleChatKey} editedParams={editedParams} chatEndRef={chatEndRef} />;
      case "export":       return <ExportPanel options={options} onTechnical={exportTechnical} onExecutive={exportExecutive} />;
      case "reasoning": case "context": case "siteiq": case "compliance":
        return <SiteAnalysisPanel editedParams={editedParams} options={options} siteParams={siteParams} updateSP={updateSP} onNav={setActiveNav} complianceInputs={complianceInputs} updateCI={updateCI} complianceResult={complianceResult} loadingCompliance={loadingCompliance} onCompliance={handleCompliance} dxfResult={dxfResult} />;
      default:             return <BriefPanel brief={brief} setBrief={setBrief} loading={loading} error={error} onExtract={handleExtract} />;
    }
  };

  return (
    <div style={{ display: "flex", minHeight: "100vh", fontFamily: "'Plus Jakarta Sans','DM Sans','Segoe UI',sans-serif", background: C.bg, color: C.text }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        @keyframes pulse { 0%,100%{opacity:0.3} 50%{opacity:1} }
        @keyframes slideUp { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
        * { font-family: 'Plus Jakarta Sans', 'DM Sans', 'Segoe UI', sans-serif; }
        ::-webkit-scrollbar { width: 5px; height: 5px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: ${C.border}; border-radius: 10px; }
      `}</style>

      {/* ── Home Page ── */}
      {showHome && (
        <div style={{ position: "fixed", inset: 0, zIndex: 200 }}>
          <HomePage onStart={() => setShowHome(false)} onMode={setMode} />
        </div>
      )}

      {/* ── Floating Chat Widget ── */}
      {!showHome && (
        <>
          {/* Chat bubble button */}
          <button
            onClick={() => setChatOpen(o => !o)}
            style={{
              position: "fixed", bottom: 24, right: 24, zIndex: 300,
              width: 52, height: 52, borderRadius: "50%", border: "none",
              background: C.primary, color: "#fff", cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: "0 4px 20px rgba(13,158,115,0.45)",
              transition: "transform 0.2s, box-shadow 0.2s",
            }}
            title="AI Assistant"
          >
            {chatOpen ? <XCircle size={22} /> : <MessageSquare size={22} />}
          </button>

          {/* Chat drawer */}
          {chatOpen && (
            <div style={{
              position: "fixed", bottom: 86, right: 24, zIndex: 299,
              width: 380, height: 540, background: C.white,
              borderRadius: 16, boxShadow: "0 8px 40px rgba(0,0,0,0.18)",
              border: `1px solid ${C.border}`, display: "flex", flexDirection: "column",
              overflow: "hidden", animation: "slideUp 0.2s ease",
            }}>
              {/* Header */}
              <div style={{ padding: "14px 18px", borderBottom: `1px solid ${C.border}`, background: C.sidebar, display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 32, height: 32, background: C.primary, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <BrainCircuit size={16} color="#fff" />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 13, color: "#fff" }}>AI Assistant</div>
                  <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }}>CDISC Engineering · Groq Llama 3.3</div>
                </div>
                <button onClick={() => setChatOpen(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.4)", display: "flex", padding: 4 }}>
                  <XCircle size={16} />
                </button>
              </div>
              {/* Messages */}
              <div style={{ flex: 1, overflowY: "auto", padding: "14px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
                {chatMessages.length === 0 && (
                  <div style={{ textAlign: "center", padding: "24px 12px", color: C.textDim }}>
                    <BrainCircuit size={32} style={{ margin: "0 auto 10px", display: "block", opacity: 0.3 }} />
                    <div style={{ fontSize: 13, marginBottom: 14 }}>Ask about materials, seismic risks, carbon trade-offs, or your project.</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>
                      {["Why AAC Blocks?", "Seismic risks?", "Best for carbon?", "PEN vs RCC?"].map(s => (
                        <button key={s} onClick={() => setChatInput(s)}
                          style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: 20, padding: "5px 12px", fontSize: 11, color: C.textMid, cursor: "pointer" }}>
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {chatMessages.map((msg, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start" }}>
                    <div style={{
                      maxWidth: "82%", padding: "9px 13px",
                      borderRadius: msg.role === "user" ? "12px 12px 2px 12px" : "12px 12px 12px 2px",
                      background: msg.role === "user" ? C.primary : C.bg,
                      color: msg.role === "user" ? "#fff" : C.text,
                      border: msg.role === "user" ? "none" : `1px solid ${C.border}`,
                      fontSize: 13, lineHeight: 1.65, whiteSpace: "pre-wrap",
                    }}>
                      {msg.content}
                    </div>
                  </div>
                ))}
                {loadingChat && (
                  <div style={{ display: "flex", justifyContent: "flex-start" }}>
                    <div style={{ padding: "9px 14px", borderRadius: "12px 12px 12px 2px", background: C.bg, border: `1px solid ${C.border}` }}>
                      <span style={{ display: "inline-flex", gap: 4 }}>
                        {[0,1,2].map(i => <span key={i} style={{ width:6, height:6, borderRadius:"50%", background:C.textDim, display:"inline-block", animation:`pulse 1.2s ${i*0.2}s infinite` }} />)}
                      </span>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
              {/* Input */}
              <div style={{ padding: "10px 12px", borderTop: `1px solid ${C.border}`, display: "flex", gap: 8 }}>
                <textarea
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={handleChatKey}
                  placeholder="Ask anything... (Enter to send)"
                  rows={2}
                  style={{ flex: 1, padding: "8px 12px", borderRadius: 8, border: `1px solid ${C.border}`, fontSize: 13, color: C.text, background: C.white, outline: "none", resize: "none", fontFamily: "inherit", lineHeight: 1.5 }}
                />
                <Btn onClick={handleChat} disabled={loadingChat || !chatInput.trim()} style={{ alignSelf: "flex-end", padding: "9px 14px" }}>
                  {loadingChat ? "..." : "Send"}
                </Btn>
              </div>
            </div>
          )}
        </>
      )}

      <WarningModal warning={warning} onProceed={handleWarningProceed} onCancel={handleWarningCancel} />

      {/* ── Main App (hidden when home page is showing) ── */}
      {!showHome && <>

      <aside style={{ width: 240, background: C.sidebar, display: "flex", flexDirection: "column", position: "fixed", top: 0, left: 0, bottom: 0, zIndex: 50 }}>
        <div style={{ padding: "24px 20px 16px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
            <div style={{ width: 34, height: 34, background: C.primary, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center" }}><Leaf size={18} color="#fff" /></div>
            <div>
              <div style={{ fontWeight: 800, fontSize: 15, color: "#fff" }}>GreenBuild</div>
              <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", letterSpacing: 1 }}>AI PLATFORM</div>
            </div>
          </div>
          {/* Mode Toggle */}
          <div style={{ display: "flex", background: "rgba(255,255,255,0.08)", borderRadius: 8, padding: 3, gap: 3 }}>
            {[["newbuild", <><Home size={11} style={{display:"inline",marginRight:4}}/>New Build</>], ["retrofit", <><Wrench size={11} style={{display:"inline",marginRight:4}}/>Retrofit</>]].map(([m, label]) => (
              <button key={m} onClick={() => { setMode(m); setActiveNav("brief"); }} style={{ flex:1, padding:"6px 4px", borderRadius:6, border:"none", cursor:"pointer", fontSize:11, fontWeight: mode===m ? 700 : 400, background: mode===m ? C.primary : "transparent", color: mode===m ? "#fff" : "rgba(255,255,255,0.5)", transition:"all 0.15s" }}>{label}</button>
            ))}
          </div>
        </div>
        <nav style={{ flex: 1, padding: "16px 12px", display: "flex", flexDirection: "column", gap: 2, overflowY: "auto" }}>
          {(mode === "retrofit" ? RETROFIT_NAV : NAV).map(item => {
            const done = completedSteps[item.id];
            const active = activeNav === item.id;
            const IconComp = item.Icon;
            return (
              <button key={item.id} onClick={() => setActiveNav(item.id)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 8, border: "none", cursor: "pointer", background: active ? C.sidebarAct : "transparent", color: active ? "#fff" : "rgba(255,255,255,0.55)", textAlign: "left", width: "100%", transition: "all 0.15s" }}>
                <span style={{ display:"flex", alignItems:"center", opacity: active ? 1 : 0.7 }}><IconComp size={15} /></span>
                <span style={{ fontSize: 13, fontWeight: active ? 600 : 400, flex: 1 }}>{item.label}</span>
                {done && <span style={{ width: 7, height: 7, borderRadius: "50%", background: C.primary, flexShrink: 0 }} />}
              </button>
            );
          })}
        </nav>
        <div style={{ padding: "16px 20px", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
          {mode === "retrofit"
            ? retroAnalysis
              ? <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: C.primary }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: C.primary }} />Retrofit Analysis Ready</div>
              : <div style={{ fontSize: 12, color: "rgba(255,255,255,0.3)" }}>No retrofit analysis yet</div>
            : options
              ? <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: C.primary }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: C.primary }} />Analysis Ready</div>
              : <div style={{ fontSize: 12, color: "rgba(255,255,255,0.3)" }}>No analysis yet</div>
          }
          <button onClick={() => setShowHome(true)} style={{ marginTop: 10, width: "100%", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "7px 12px", fontSize: 11, color: "rgba(255,255,255,0.4)", cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
            <Home size={12} /> Back to Home
          </button>
        </div>
      </aside>

      <main ref={contentRef} style={{ marginLeft: 240, flex: 1, padding: "32px 36px", maxWidth: "calc(100vw - 240px)", overflowY: "auto", height: "100vh" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 28 }}>
          <div>
            {(() => {
              const nav = mode === "retrofit" ? RETROFIT_NAV : NAV;
              const item = nav.find(n => n.id === activeNav);
              return <>
                <div style={{ fontSize: 11, color: C.textDim, textTransform: "uppercase", letterSpacing: 1, marginBottom: 2 }}>
                  {mode === "retrofit" ? "Retrofit" : "New Build"} · Step {item?.step} of {nav.length}
                </div>
                <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, letterSpacing: -0.5 }}>{item?.label}</h1>
              </>;
            })()}
          </div>
          {editedParams && mode === "newbuild" && (
            <div style={{ display: "flex", gap: 8 }}>
              <Pill>{editedParams.building_type}</Pill>
              <Pill>{editedParams.location}</Pill>
              <Pill>{editedParams.climate_zone}</Pill>
              {editedParams.seismic_zone && <Pill color={editedParams.seismic_zone === "zone_v" ? C.red : editedParams.seismic_zone === "zone_iv" ? C.amber : C.accent}>{editedParams.seismic_zone.replace("_", " ").toUpperCase()}</Pill>}
            </div>
          )}
          {retroBuilding.area && mode === "retrofit" && (
            <div style={{ display: "flex", gap: 8 }}>
              {retroBuilding.building_name && <Pill>{retroBuilding.building_name}</Pill>}
              <Pill>{retroBuilding.area}m²</Pill>
              {retroBuilding.age && <Pill color={parseInt(retroBuilding.age)>40?C.red:parseInt(retroBuilding.age)>20?C.amber:C.primary}>{retroBuilding.age}yr old</Pill>}
            </div>
          )}
        </div>
        {error && <div style={{ background: `${C.red}10`, border: `1px solid ${C.red}40`, borderRadius: 8, padding: "12px 16px", marginBottom: 20, fontSize: 13, color: C.red }}>{error}</div>}
        {renderPanel()}
      </main>
      </>}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// PANEL COMPONENTS — ALL OUTSIDE APP, receive props, no re-creation on render
// ─────────────────────────────────────────────────────────────────────────────

function BriefPanel({ brief, setBrief, loading, error, onExtract }) {
  return (
    <div>
      <SectionTitle sub="Paste your raw project brief. The AI will extract all structured parameters automatically.">Project Brief</SectionTitle>
      <Card>
        <Label>Project Description</Label>
        <textarea rows={8}
          placeholder="e.g. Commercial office in Kochi, 6000 sqm, 5 floors, budget 18 crores, clay soil, urban, hot humid climate..."
          value={brief} onChange={e => setBrief(e.target.value)}
          style={{ width: "100%", boxSizing: "border-box", resize: "vertical", borderRadius: 8, border: `1px solid ${C.border}`, padding: "12px 14px", fontSize: 14, color: C.text, lineHeight: 1.7, outline: "none", fontFamily: "inherit", background: C.bg }}
        />
        <div style={{ marginTop: 16, display: "flex", alignItems: "center", gap: 12 }}>
          <Btn onClick={onExtract} disabled={loading.extract || !brief.trim()}>
            {loading.extract ? "Extracting..." : "Extract Parameters →"}
          </Btn>
          {error && <span style={{ fontSize: 13, color: C.red }}>{error}</span>}
        </div>
      </Card>
      <div style={{ marginTop: 24, display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 16 }}>
        {[
          { Icon: BrainCircuit, title: "AI Brief Extraction", desc: "LLM reads raw project text and outputs structured parameters — building type, area, soil, climate, budget.", bg: C.pastelGreen },
          { Icon: BarChart2,    title: "CDISC ML Analysis",   desc: "Random Forest model evaluates all 8 CDISC validated technologies against your project constraints.", bg: C.pastelBlue },
          { Icon: Layers,       title: "Component Intelligence", desc: "Separate recommendations for foundation, framing, walls and roofing — PEN, LSG, PCB, AAC and more.", bg: C.pastelPurple },
        ].map(({ Icon: I, title, desc, bg }) => (
          <Card key={title} style={{ padding: 18, background: bg, border: `1px solid ${C.border}` }}>
            <div style={{ width:40, height:40, borderRadius:10, background:C.white, display:"flex", alignItems:"center", justifyContent:"center", marginBottom:12, boxShadow:"0 1px 4px rgba(0,0,0,0.08)" }}><I size={20} color={C.primary} /></div>
            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{title}</div>
            <div style={{ fontSize: 12, color: C.textMid, lineHeight: 1.6 }}>{desc}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// UNIFIED PARAMS PANEL — tabbed: Basic | Site & Soil | Climate | Compliance
// Replaces separate ParamsPanel + CompliancePanel inputs + SiteIQ inputs
// ─────────────────────────────────────────────────────────────────────────────
const PARAM_TABS = [
  { id: "basic",      label: "Basic",        Icon: Home },
  { id: "soil",       label: "Site & Soil",  Icon: Mountain },
  { id: "climate",    label: "Climate",      Icon: CloudSun },
  { id: "compliance", label: "Compliance",   Icon: Shield },
];

function ParamsPanel({ editedParams, constraints, loading, updateParam, updateConstraint, onNegotiate, onNav, siteParams, updateSP, complianceInputs, updateCI, dxfResult, loadingDxf, onDxfUpload, loadingGeo, onFetchGeo }) {
  const [activeTab, setActiveTab] = useState("basic");
  const [geoLoc, setGeoLoc] = useState("");
  if (!editedParams) return <EmptyState Icon={ClipboardList} message="Extract a project brief first." action={() => onNav("brief")} actionLabel="Go to Brief →" />;

  // Completion dots — which tabs have all key fields filled
  const tabComplete = {
    basic:      !!(editedParams.area && editedParams.floors && editedParams.budget),
    soil:       !!(siteParams.bearing_capacity && siteParams.plasticity_index),
    climate:    !!(siteParams.annual_rainfall && siteParams.avg_temp),
    compliance: !!(complianceInputs.land_area && complianceInputs.built_up_area),
  };

  return (
    <div>
      <SectionTitle sub="All project inputs in one place — auto-filled from brief, edit as needed.">Project Details</SectionTitle>

      {/* Tab bar */}
      <div style={{ display: "flex", gap: 4, marginBottom: 20, background: C.bg, padding: 4, borderRadius: 10, border: `1px solid ${C.border}` }}>
        {PARAM_TABS.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
            flex: 1, padding: "9px 8px", borderRadius: 7, border: "none", cursor: "pointer",
            background: activeTab === tab.id ? C.white : "transparent",
            color: activeTab === tab.id ? C.primary : C.textMid,
            fontWeight: activeTab === tab.id ? 700 : 400,
            fontSize: 12, display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
            boxShadow: activeTab === tab.id ? "0 1px 4px rgba(0,0,0,0.10)" : "none",
            transition: "all 0.15s",
          }}>
            <tab.Icon size={13} />
            <span>{tab.label}</span>
            {tabComplete[tab.id] && <span style={{ width: 6, height: 6, borderRadius: "50%", background: C.primary, display: "inline-block", marginLeft: 2 }} />}
          </button>
        ))}
      </div>

      {/* ── Tab: Basic ──────────────────────────────────────────────────────── */}
      {activeTab === "basic" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Card>
            <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 12, color: C.textMid, textTransform: "uppercase", letterSpacing: 0.8 }}>Building Specifications</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <InputField label="Floor Area (m²)" value={editedParams.area} onChange={v => updateParam("area", v)} type="number" />
              <InputField label="Number of Floors" value={editedParams.floors} onChange={v => updateParam("floors", v)} type="number" />
              <InputField label="Estimated Workers" value={editedParams.workers} onChange={v => updateParam("workers", v)} type="number" />
              <InputField label="Duration (days)" value={editedParams.duration} onChange={v => updateParam("duration", v)} type="number" />
              <InputField label="Building Type" value={editedParams.building_type} onChange={v => updateParam("building_type", v)}
                options={["residential","commercial","industrial","institutional"]} style={{ gridColumn: "span 2" }} />
              <InputField label="Structural System" value={editedParams.structural_system} onChange={v => updateParam("structural_system", v)}
                options={["frame","load_bearing","hybrid"]} />
              <InputField label="Budget (Rs)" value={editedParams.budget} onChange={v => updateParam("budget", v)} type="number" />
            </div>
          </Card>
          <Card>
            <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 12, color: C.textMid, textTransform: "uppercase", letterSpacing: 0.8 }}>Location & Seismic</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <InputField label="Location" value={editedParams.location} onChange={v => updateParam("location", v)} options={["urban","suburban","rural"]} />
              <InputField label="Seismic Zone" value={editedParams.seismic_zone || "zone_ii"} onChange={v => updateParam("seismic_zone", v)}
                options={[{key:"zone_ii",label:"Zone II — Low"},{key:"zone_iii",label:"Zone III — Moderate"},{key:"zone_iv",label:"Zone IV — High"},{key:"zone_v",label:"Zone V — Very High"}]} />
            </div>
            {editedParams.seismic_zone && editedParams.seismic_zone !== "zone_ii" && (
              <div style={{ marginTop: 12, padding: "10px 14px", borderRadius: 8, background: `${C.amber}10`, border: `1px solid ${C.amber}30`, fontSize: 12, color: C.amber }}>
                {editedParams.seismic_zone === "zone_v" ? "Very high" : editedParams.seismic_zone === "zone_iv" ? "High" : "Moderate"} seismic zone — material suitability and scores will reflect seismic constraints.
              </div>
            )}
          </Card>

          {/* ── Auto-fetch soil + climate from location ── */}
          <Card style={{ border: `1px solid ${C.primary}30`, background: `${C.primary}03` }}>
            <div style={{ fontWeight: 700, marginBottom: 4, fontSize: 12, color: C.textMid, textTransform: "uppercase", letterSpacing: 0.8 }}>Auto-fetch Site Data</div>
            <div style={{ fontSize: 12, color: C.textDim, marginBottom: 12 }}>Enter a city or district — soil type, bearing capacity, rainfall, temperature, and climate zone will be fetched and auto-filled in the Soil and Climate tabs.</div>
            <div style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 11, fontWeight: 600, color: C.textMid, textTransform: "uppercase", letterSpacing: 0.5, display: "block", marginBottom: 5 }}>City / District</label>
                <input value={geoLoc || editedParams.project_location || ""} onChange={e => setGeoLoc(e.target.value)}
                  placeholder="e.g. Kochi, Thrissur, Chennai..."
                  style={{ width: "100%", padding: "8px 12px", borderRadius: 8, border: `1px solid ${C.border}`, fontSize: 13, color: C.text, background: C.white, outline: "none", boxSizing: "border-box" }} />
              </div>
              <Btn onClick={() => onFetchGeo(geoLoc || editedParams.project_location)} disabled={loadingGeo || !(geoLoc || editedParams.project_location)}>
                {loadingGeo ? "Fetching..." : "Fetch →"}
              </Btn>
            </div>
            {(siteParams.annual_rainfall || siteParams.clay_pct) && (
              <div style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap" }}>
                {[
                  siteParams.annual_rainfall && `${siteParams.annual_rainfall}mm rain`,
                  siteParams.avg_temp && `${siteParams.avg_temp}°C avg`,
                  editedParams.climate_zone && `${editedParams.climate_zone.replace("_"," ")}`,
                  siteParams.clay_pct && `Clay ${siteParams.clay_pct}%`,
                  siteParams.bearing_capacity && `BC ${siteParams.bearing_capacity} kN/m²`,
                ].filter(Boolean).map(t => (
                  <span key={t} style={{ fontSize: 11, fontWeight: 600, color: C.primary, background: `${C.primary}12`, padding: "3px 10px", borderRadius: 20 }}>{t}</span>
                ))}
              </div>
            )}
          </Card>

          {/* ── DXF Upload ── */}
          <Card style={{ border: `1px solid ${C.accent}30`, background: `${C.accent}03` }}>
            <div style={{ fontWeight: 700, marginBottom: 4, fontSize: 12, color: C.textMid, textTransform: "uppercase", letterSpacing: 0.8 }}>DXF Building Plan</div>
            <div style={{ fontSize: 12, color: C.textDim, marginBottom: 12 }}>Upload your AutoCAD DXF file — floor area will be auto-filled and building geometry extracted for energy analysis in Site & Compliance.</div>
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "9px 18px", borderRadius: 8, background: loadingDxf ? C.border : C.accent, color: C.white, fontSize: 12, fontWeight: 700, cursor: loadingDxf ? "default" : "pointer", transition: "all 0.15s" }}>
                {loadingDxf ? "Analysing..." : "Upload DXF"}
                <input type="file" accept=".dxf" style={{ display: "none" }}
                  onChange={e => e.target.files?.[0] && onDxfUpload(e.target.files[0])} disabled={loadingDxf} />
              </label>
              {dxfResult && !dxfResult.error && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {[
                    `${dxfResult.geometry.floor_area_m2}m² floor area`,
                    dxfResult.openings.doors.length > 0 ? `${dxfResult.openings.doors.length} doors` : "doors — AI suggested",
                    dxfResult.openings.windows.length > 0 ? `${dxfResult.openings.windows.length} windows` : "windows — AI suggested",
                    `WWR ${dxfResult.openings.wwr_pct}%`,
                  ].map(t => (
                    <span key={t} style={{ fontSize: 11, fontWeight: 600, color: C.accent, background: `${C.accent}12`, padding: "3px 10px", borderRadius: 20 }}>{t}</span>
                  ))}
                  <span style={{ fontSize: 11, color: C.primary, fontWeight: 600 }}>Full analysis in Site & Compliance →</span>
                </div>
              )}
              {dxfResult?.error && <span style={{ fontSize: 12, color: C.red }}>{dxfResult.error}</span>}
              {!dxfResult && !loadingDxf && <span style={{ fontSize: 12, color: C.textDim }}>Accepts .dxf (AutoCAD export)</span>}
            </div>
          </Card>

          <Card>
            <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 12, color: C.textMid, textTransform: "uppercase", letterSpacing: 0.8 }}>Analysis Constraints</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 14 }}>
              <InputField label="Max Budget (Rs)" value={constraints.max_budget} onChange={v => updateConstraint("max_budget", v)} type="number" />
              <InputField label="Max Duration (days)" value={constraints.max_duration} onChange={v => updateConstraint("max_duration", v)} type="number" />
              <InputField label="Min Sustainability Score" value={constraints.min_sustainability} onChange={v => updateConstraint("min_sustainability", v)} type="number" />
            </div>
          </Card>
        </div>
      )}

      {/* ── Tab: Site & Soil ─────────────────────────────────────────────────── */}
      {activeTab === "soil" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Card>
            <div style={{ fontWeight: 700, marginBottom: 4, fontSize: 12, color: C.textMid, textTransform: "uppercase", letterSpacing: 0.8 }}>Soil Classification</div>
            <div style={{ fontSize: 12, color: C.textDim, marginBottom: 16 }}>Used for foundation recommendation and ML scoring. Auto-filled from brief if mentioned.</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <InputField label="Soil Type" value={editedParams.soil_type} onChange={v => updateParam("soil_type", v)} options={["clay","sandy","rocky","loamy"]} />
              <InputField label="Bearing Capacity (kN/m²)" value={siteParams.bearing_capacity} onChange={v => updateSP("bearing_capacity", v)} type="number" />
              <InputField label="Plasticity Index (PI)" value={siteParams.plasticity_index} onChange={v => updateSP("plasticity_index", v)} type="number" />
              <InputField label="Moisture Content (%)" value={siteParams.moisture_content} onChange={v => updateSP("moisture_content", v)} type="number" />
              <InputField label="Clay Content (%)" value={siteParams.clay_pct} onChange={v => updateSP("clay_pct", v)} type="number" />
              <InputField label="Sand Content (%)" value={siteParams.sand_pct} onChange={v => updateSP("sand_pct", v)} type="number" />
            </div>
          </Card>
          <Card>
            <div style={{ fontWeight: 700, marginBottom: 4, fontSize: 12, color: C.textMid, textTransform: "uppercase", letterSpacing: 0.8 }}>SPT / Foundation Reference</div>
            <div style={{ fontSize: 12, color: C.textDim, marginBottom: 14 }}>IS 1892 standard — used by Site Intelligence to recommend foundation type.</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8 }}>
              {[{range:"0–10",desc:"Loose / Very soft",found:"Raft / Pile"},
                {range:"10–30",desc:"Medium dense",found:"Isolated / Strip"},
                {range:"30–50",desc:"Dense",found:"Isolated / Raft"},
                {range:"50+",desc:"Very dense / Rock",found:"Spread Footing"},
              ].map(r => (
                <div key={r.range} style={{ padding:"10px 12px", borderRadius:8, background:C.bg, border:`1px solid ${C.border}`, fontSize:11 }}>
                  <div style={{ fontWeight:700, color:C.primary, marginBottom:4 }}>SPT {r.range}</div>
                  <div style={{ color:C.textMid, marginBottom:4 }}>{r.desc}</div>
                  <div style={{ color:C.accent, fontWeight:600 }}>{r.found}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* ── Tab: Climate ─────────────────────────────────────────────────────── */}
      {activeTab === "climate" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Card>
            <div style={{ fontWeight: 700, marginBottom: 4, fontSize: 12, color: C.textMid, textTransform: "uppercase", letterSpacing: 0.8 }}>Climate Parameters</div>
            <div style={{ fontSize: 12, color: C.textDim, marginBottom: 16 }}>Feeds into Site Intelligence material recommendations and ML model.</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <InputField label="Climate Zone" value={editedParams.climate_zone} onChange={v => updateParam("climate_zone", v)}
                options={["hot_humid","hot_dry","temperate","cold","composite"]} />
              <InputField label="Annual Rainfall (mm/yr)" value={siteParams.annual_rainfall} onChange={v => updateSP("annual_rainfall", v)} type="number" />
              <InputField label="Avg Temperature (°C)" value={siteParams.avg_temp} onChange={v => updateSP("avg_temp", v)} type="number" />
              <InputField label="Peak Temperature (°C)" value={siteParams.peak_temp} onChange={v => updateSP("peak_temp", v)} type="number" />
            </div>
          </Card>
          <Card>
            <div style={{ fontWeight: 700, marginBottom: 12, fontSize: 12, color: C.textMid, textTransform: "uppercase", letterSpacing: 0.8 }}>Climate Zone Guide</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {[{zone:"hot_humid",label:"Hot Humid",recs:"AAC Blocks, PCB Walls, Hempcrete",avoid:"CSEB (moisture risk)"},
                {zone:"hot_dry",label:"Hot Dry",recs:"CSEB, PCB Walls, AAC Blocks",avoid:"Hempcrete (in very dry zones)"},
                {zone:"temperate",label:"Temperate",recs:"LSG Frames, AAC Blocks, Fly Ash",avoid:"—"},
                {zone:"cold",label:"Cold",recs:"LSG Frames, Hempcrete, PCB Walls",avoid:"CSEB (cold-moisture risk)"},
                {zone:"composite",label:"Composite",recs:"AAC Blocks, PCB Walls, LSG Frames",avoid:"—"},
              ].map(z => (
                <div key={z.zone} style={{ padding:"10px 12px", borderRadius:8,
                  background: editedParams.climate_zone === z.zone ? `${C.primary}08` : C.bg,
                  border:`1px solid ${editedParams.climate_zone === z.zone ? C.primary : C.border}`,
                  fontSize:11
                }}>
                  <div style={{ fontWeight:700, color: editedParams.climate_zone === z.zone ? C.primary : C.text, marginBottom:4 }}>{z.label} {editedParams.climate_zone === z.zone }</div>
                  <div style={{ color:C.primary, marginBottom:3 }}>{z.recs}</div>
                  {z.avoid !== "—" && <div style={{ color:C.red }}>Avoid: {z.avoid}</div>}
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* ── Tab: Compliance ──────────────────────────────────────────────────── */}
      {activeTab === "compliance" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Card>
            <div style={{ fontWeight: 700, marginBottom: 4, fontSize: 12, color: C.textMid, textTransform: "uppercase", letterSpacing: 0.8 }}>Plot Dimensions</div>
            <div style={{ fontSize: 12, color: C.textDim, marginBottom: 16 }}>Used for KPBR 2019 + NBC compliance check in Step 8. Built-up area auto-filled from floor area.</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <InputField label="Land / Plot Area (m²)" value={complianceInputs.land_area} onChange={v => updateCI("land_area", v)} type="number" />
              <InputField label="Built-up Area per Floor (m²)" value={complianceInputs.built_up_area || editedParams.area} onChange={v => updateCI("built_up_area", v)} type="number" />
              <InputField label="Number of Floors" value={complianceInputs.floors || editedParams.floors} onChange={v => updateCI("floors", v)} type="number" />
              <InputField label="Floor Height (m)" value={complianceInputs.floor_height} onChange={v => updateCI("floor_height", v)} type="number" />
            </div>
          </Card>
          <Card>
            <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 12, color: C.textMid, textTransform: "uppercase", letterSpacing: 0.8 }}>Setbacks & Parking</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14 }}>
              <InputField label="Front Setback (m)" value={complianceInputs.front_setback} onChange={v => updateCI("front_setback", v)} type="number" />
              <InputField label="Rear Setback (m)" value={complianceInputs.rear_setback} onChange={v => updateCI("rear_setback", v)} type="number" />
              <InputField label="Side Setback (m)" value={complianceInputs.side_setback} onChange={v => updateCI("side_setback", v)} type="number" />
              <InputField label="Parking Spaces" value={complianceInputs.parking_spaces} onChange={v => updateCI("parking_spaces", v)} type="number" style={{ gridColumn: "span 3" }} />
            </div>
          </Card>
          <Card style={{ background: `${C.accent}06`, border: `1px solid ${C.accent}20` }}>
            <div style={{ fontSize: 12, color: C.textMid, lineHeight: 1.7 }}>
              <strong style={{ color: C.accent }}>ℹ Compliance note:</strong> These values feed directly into the Compliance panel (Step 8).
              After running analysis, go to Step 8 to see FAR, coverage, setback, parking and height checks against KPBR 2019 and NBC 2016.
              Setback minimums: Residential front 3m / rear 1.5m / side 1m · Commercial front 4.5m / rear 3m / side 3m.
            </div>
          </Card>
        </div>
      )}

      {/* Run analysis button — always visible at bottom */}
      <div style={{ marginTop: 20, padding: "18px 0 4px", borderTop: `1px solid ${C.border}`, display: "flex", alignItems: "center", gap: 16 }}>
        <Btn onClick={onNegotiate} disabled={loading.negotiate}>
          {loading.negotiate ? "⏳ Running Analysis..." : "▶ Run Material Analysis →"}
        </Btn>
        <div style={{ fontSize: 12, color: C.textDim }}>
          {["basic","soil","climate","compliance"].map(t => (
            <span key={t} style={{ display:"inline-flex", alignItems:"center", gap:4, marginRight:12, fontSize:11, color: tabComplete[t] ? C.primary : C.textDim }}>
              {tabComplete[t] ? <CheckCircle2 size={11} /> : <span style={{ width:8, height:8, borderRadius:"50%", border:`1.5px solid ${C.border}`, display:"inline-block" }}/>}
              {PARAM_TABS.find(p=>p.id===t)?.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// Analysis panel — merges ML options with hardcoded new materials, highlights climate/soil recommendations
function AnalysisPanel({ options, bestOption, onNav, editedParams }) {
  if (!options) return <EmptyState Icon={BarChart2} message="No analysis yet." action={() => onNav("params")} actionLabel="Go to Parameters →" />;

  // Climate and soil based material highlights
  const CLIMATE_FAVOURED = {
    hot_humid:  ["aac_blocks", "hempcrete", "ferrocement", "bamboo_roof"],
    hot_dry:    ["fly_ash_bricks", "rammed_earth_found", "clay_tiles", "stabilised_mud"],
    temperate:  ["aac_blocks", "timber_frame", "bamboo_frame", "clay_tiles"],
    cold:       ["hempcrete", "timber_frame", "bamboo_frame", "aac_blocks"],
    composite:  ["aac_blocks", "fly_ash_bricks", "lsg_frames", "ferrocement"],
  };
  const SOIL_FAVOURED = {
    clay:  ["pen_foundation", "rammed_earth_found"],
    sandy: ["pen_foundation", "stone_rubble_found"],
    rocky: ["stone_rubble_found", "pen_foundation"],
    loamy: ["pen_foundation", "rammed_earth_found"],
  };
  const climate = editedParams?.climate_zone || "";
  const soil    = editedParams?.soil_type    || "";
  const favouredKeys = new Set([...(CLIMATE_FAVOURED[climate] || []), ...(SOIL_FAVOURED[soil] || [])]);

  // Merge ML options with hardcoded materials — hardcoded only appear if not already returned by backend
  const backendKeys = new Set(options.map(o => o.material));
  const adjustedHardcoded = getHardcodedScores(editedParams);
  const hardcodedExtras = Object.entries(adjustedHardcoded)
    .filter(([key]) => !backendKeys.has(key))
    .map(([key, data]) => {
      const matInfo = CDISC_MATERIALS.find(m => m.key === key);
      const baseOption = options[0] || {};
      return {
        material: key,
        component: matInfo?.component || "general",
        ...data,
        cost: Math.round((data.cost_per_m2 || (baseOption.cost / (editedParams?.area || 1000)) * data.cost_factor) * (editedParams?.area || baseOption.area || 1000)),
        within_budget: true,
        hardcoded: true,
      };
    });

  const allOptions = [...options, ...hardcodedExtras];
  const byComp = {};
  allOptions.forEach(o => { const c = o.component || "general"; byComp[c] = byComp[c] || []; byComp[c].push(o); });

  // Frontend suitability mirror — matches backend check_suitability logic
  const isSuitable = (matKey) => {
    const f  = editedParams?.floors || 1;
    const sz = editedParams?.seismic_zone || "zone_ii";
    const cz = editedParams?.climate_zone || "temperate";
    const lo = editedParams?.location || "urban";
    const st = editedParams?.structural_system || "frame";
    const soil = editedParams?.soil_type || "loamy";
    if (matKey === "cseb_blocks" && (["zone_iv","zone_v"].includes(sz) || f > 2 || cz === "hot_humid" || lo === "urban")) return false;
    if (matKey === "stabilised_mud" && (["zone_iv","zone_v"].includes(sz) || f > 2 || ["hot_humid","cold"].includes(cz) || lo === "urban")) return false;
    if (matKey === "hempcrete" && (st === "load_bearing" || f > 4)) return false;
    if (matKey === "bamboo_frame" && (f > 5 || (["zone_iv","zone_v"].includes(sz) && f > 3))) return false;
    if (matKey === "stone_rubble_found" && (["zone_iv","zone_v"].includes(sz) || ["sandy","clay"].includes(soil) || lo === "urban")) return false;
    if (matKey === "rammed_earth_found" && (sz === "zone_v" || f > 4)) return false;
    if (matKey === "timber_frame" && f > 8) return false;
    return true;
  };

  const compBests = ["foundation", "framing", "walls", "roofing"].map(comp => {
    const mats = (byComp[comp] || []).filter(o => o.is_cdisc && isSuitable(o.material));
    if (!mats.length) {
      // fallback: take best even if unsuitable
      const all = (byComp[comp] || []).filter(o => o.is_cdisc);
      if (!all.length) return null;
      return all.reduce((a, b) => a.sustainability_score > b.sustainability_score ? a : b);
    }
    return mats.reduce((a, b) => a.sustainability_score > b.sustainability_score ? a : b);
  }).filter(Boolean);

  return (
    <div>
      <SectionTitle sub="ML predictions + hardcoded estimates for all CDISC technologies, grouped by building component.  = climate-favoured  soil-favoured">Material Analysis</SectionTitle>

      {(climate || soil) && (
        <div style={{ background: `${C.accent}08`, border: `1px solid ${C.accent}25`, borderRadius: 8, padding: "10px 16px", marginBottom: 16, fontSize: 12, color: C.accent, display: "flex", gap: 16 }}>
          {climate && <span><strong>{climate.replace("_"," ")}</strong> — climate-favoured materials highlighted</span>}
          {soil    && <span><strong>{soil}</strong> soil — soil-compatible materials highlighted</span>}
        </div>
      )}

      {/* 4 best-per-component cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16, marginBottom: 20 }}>
        {compBests.map(best => (
          <Card key={best.component} style={{ padding: 16, border: `1px solid ${GRADE_COLOR[best.grade]}30`, background: favouredKeys.has(best.material) ? `${C.primary}05` : C.white }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
              <div style={{ display:"flex" }}>{(() => { const I = COMPONENT_ICONS[best.component]; return I ? <I size={18} color={C.primary} /> : null; })()}</div>
              <span style={{ fontWeight: 900, fontSize: 22, color: GRADE_COLOR[best.grade] }}>{best.grade}</span>
            </div>
            <div style={{ fontSize: 10, fontWeight: 700, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.7, marginBottom: 2 }}>{COMPONENT_LABELS[best.component]}</div>
            <div style={{ fontSize: 11, fontWeight: 600, color: C.primary, marginBottom: 4, lineHeight: 1.3 }}>Best CDISC</div>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.text, lineHeight: 1.3, marginBottom: 6 }}>{best.full_name?.split("—")[0]?.trim()}</div>
            <div style={{ fontSize: 11, color: C.textMid }}>Score: <strong style={{ color: GRADE_COLOR[best.grade] }}>{best.sustainability_score.toFixed(1)}</strong></div>
            <div style={{ fontSize: 11, color: C.primary, fontWeight: 600 }}>{best.carbon_saving_pct}</div>
            {favouredKeys.has(best.material) && <div style={{ marginTop: 6, fontSize: 10, color: C.accent, fontWeight: 700 }}>Climate/Soil recommended</div>}
          </Card>
        ))}
      </div>

      {Object.entries(byComp).map(([comp, mats]) => (
        <Card key={comp} style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
            <span style={{ fontSize: 18 }}>{null}</span>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{COMPONENT_LABELS[comp] || comp.toUpperCase()}</div>
              <div style={{ fontSize: 11, color: C.textDim }}>{mats.length} option{mats.length > 1 ? "s" : ""} evaluated</div>
            </div>
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
            <thead>
              <tr style={{ borderBottom: `2px solid ${C.border}` }}>
                {["Technology", "Cost (Rs)", "Carbon (kg CO₂)", "Score", "Grade", "Carbon Saving", "Speed", "Feasibility"].map(h => (
                  <th key={h} style={{ padding: "8px 10px", textAlign: h === "Technology" ? "left" : "center", fontSize: 10, fontWeight: 600, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.5, whiteSpace: "nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {mats.map((o, i) => {
                const isFavoured = favouredKeys.has(o.material);
                return (
                  <tr key={o.material} style={{ borderBottom: `1px solid ${C.border}`, background: o.material === bestOption ? `${C.primary}08` : isFavoured ? `${C.accent}05` : i % 2 === 0 ? C.bg : C.white }}>
                    <td style={{ padding: "10px", fontWeight: 700, color: o.material === bestOption ? C.primary : C.text, minWidth: 180 }}>
                      {o.material === bestOption && <span style={{ marginRight: 6 }}>●</span>}
                      <div style={{ fontSize: 12 }}>{o.full_name?.split("—")[0]?.trim() || o.material}</div>
                      <div style={{ display: "flex", gap: 4, marginTop: 3, flexWrap: "wrap" }}>
                        {!o.is_cdisc && <span style={{ fontSize: 9, color: C.amber, fontWeight: 600, background: `${C.amber}15`, padding: "1px 5px", borderRadius: 3 }}>Baseline</span>}
                        {o.hardcoded  && <span style={{ fontSize: 9, color: C.accent, fontWeight: 600, background: `${C.accent}15`, padding: "1px 5px", borderRadius: 3 }}>Est.</span>}
                        {isFavoured   && <span style={{ fontSize: 9, color: C.primary, fontWeight: 600, background: `${C.primary}15`, padding: "1px 5px", borderRadius: 3 }}>Recommended</span>}
                      </div>
                    </td>
                    <td style={{ textAlign: "center", padding: "10px", fontSize: 11 }}>₹{Math.round(o.cost).toLocaleString()}</td>
                    <td style={{ textAlign: "center", padding: "10px", fontSize: 11 }}>{Math.round(o.embodied_carbon).toLocaleString()}</td>
                    <td style={{ textAlign: "center", padding: "10px" }}>
                      <div style={{ display: "inline-block", background: `${GRADE_COLOR[o.grade]}15`, borderRadius: 6, padding: "2px 8px", fontWeight: 700, color: GRADE_COLOR[o.grade] }}>{o.sustainability_score.toFixed(1)}</div>
                    </td>
                    <td style={{ textAlign: "center", padding: "10px" }}><span style={{ fontWeight: 800, fontSize: 14, color: GRADE_COLOR[o.grade] }}>{o.grade}</span></td>
                    <td style={{ textAlign: "center", padding: "10px" }}><span style={{ fontSize: 11, fontWeight: 600, color: o.is_cdisc ? C.primary : C.amber }}>{o.carbon_saving_pct}</span></td>
                    <td style={{ textAlign: "center", padding: "10px", fontSize: 10, color: C.textMid, maxWidth: 110 }}>{o.speed_benefit}</td>
                    <td style={{ textAlign: "center", padding: "10px" }}><FeasDot label={o.feasibility_label} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      ))}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginTop: 4 }}>
        <Card>
          <SectionTitle sub="Embodied carbon by technology">Carbon Footprint</SectionTitle>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={options.map(o => ({ name: o.full_name?.split("—")[0]?.trim().split(" ").slice(0, 2).join(" ") || o.material, value: Math.round(o.embodied_carbon) }))} margin={{ top: 0, right: 10, left: 0, bottom: 30 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 8, fill: C.textDim }} angle={-20} textAnchor="end" interval={0} />
              <YAxis tick={{ fontSize: 10, fill: C.textDim }} />
              <Tooltip contentStyle={{ background: C.white, border: `1px solid ${C.border}`, fontSize: 12 }} />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>{options.map((o, i) => <Cell key={o.material} fill={MAT_COLORS[i % MAT_COLORS.length]} />)}</Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card>
          <SectionTitle sub="Estimated cost per m² by technology">Cost Comparison (₹/m²)</SectionTitle>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={allOptions.map(o => {
              // Use explicit cost_per_m2 first, then lookup table, then derive from absolute cost
              const MAT_C = {
                pen_foundation:1100, rammed_earth_found:850, stone_rubble_found:750, conventional_rcc:1400,
                lsg_frames:950, bamboo_frame:680, timber_frame:1100, conventional_frame:1500,
                pcb_walls:780, aac_blocks:850, fly_ash_bricks:700, cseb_blocks:620, hempcrete:920,
                stabilised_mud:520, conventional_brick:1350,
                ferrocement:850, bamboo_roof:620, clay_tiles:900, conventional_roof:1600,
              };
              const cpm2 = o.cost_per_m2 || MAT_C[o.material] || Math.round(o.cost / (editedParams?.area || 1000));
              return { name: o.full_name?.split("—")[0]?.trim().split(" ").slice(0,2).join(" ") || o.material, value: cpm2 };
            })} margin={{ top: 0, right: 10, left: 0, bottom: 30 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 8, fill: C.textDim }} angle={-20} textAnchor="end" interval={0} />
              <YAxis tick={{ fontSize: 10, fill: C.textDim }} domain={[0, "auto"]} />
              <Tooltip contentStyle={{ background: C.white, border: `1px solid ${C.border}`, fontSize: 12 }} formatter={v => [`₹${v}/m²`, "Cost per m²"]} />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>{allOptions.map((o, i) => <Cell key={o.material} fill={MAT_COLORS[i % MAT_COLORS.length]} />)}</Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}

function ComponentsPanel({ options, components, loadingComp, expandedComp, setExpandedComp, onComponents, onNav, supplierResult, loadingSuppliers, onSuppliers }) {
  if (!options) return <EmptyState Icon={Layers} message="Run the material analysis first." action={() => onNav("params")} actionLabel="Go to Parameters →" />;
  return (
    <div>
      <SectionTitle sub="Component-level CDISC technology recommendations for each part of the building.">Component Analysis</SectionTitle>
      <BestCombinationCard components={components} />
      {!components ? (
        <Card style={{ textAlign: "center", padding: 48 }}>
          <div style={{ display:"flex", justifyContent:"center", marginBottom:12 }}><Layers size={36} color={C.textDim} /></div>
          <div style={{ fontSize: 14, color: C.textDim, marginBottom: 20 }}>Analyse each structural component separately with CDISC alternatives and conventional baselines.</div>
          <Btn onClick={onComponents} disabled={loadingComp}>{loadingComp ? "Analysing..." : "Run Component Analysis →"}</Btn>
        </Card>
      ) : (
        <div>
          <Card style={{ marginBottom: 20, background: `${C.primary}06`, border: `1px solid ${C.primary}30` }}>
            <Label>System Integration Summary</Label>
            <span style={{ fontSize: 13, color: C.textMid }}>Total Estimated System Cost: <strong>₹{Math.round(components.total_estimated_cost).toLocaleString()}</strong></span>
          </Card>

          {/* Supplier mini-summary */}
          <Card style={{ marginBottom: 20, border: `1px solid ${C.accent}30`, background: `${C.accent}04` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13, color: C.text }}>Where to Source These Materials</div>
                <div style={{ fontSize: 11, color: C.textDim, marginTop: 2 }}>Top supplier for each recommended material — sorted by proximity and transport carbon</div>
              </div>
              <Btn onClick={() => onSuppliers()} disabled={loadingSuppliers} variant="ghost" style={{ fontSize: 11, padding: "6px 14px" }}>
                {loadingSuppliers ? "⏳" : supplierResult ? "Refresh" : "Find Suppliers →"}
              </Btn>
            </div>
            {!supplierResult ? (
              <div style={{ fontSize: 12, color: C.textDim, padding: "8px 0" }}>Click "Find Suppliers" to see the closest sources. For full details go to Step 10 → Supplier Finder.</div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10 }}>
                {Object.entries(components.components).map(([comp, data]) => {
                  const matData = supplierResult.suppliers?.[data.recommended];
                  const top = matData?.suppliers?.[0];
                  return (
                    <div key={comp} style={{ padding: "10px 12px", borderRadius: 8, background: C.white, border: `1px solid ${C.border}` }}>
                      <div style={{ fontSize: 9, fontWeight: 700, color: C.textDim, textTransform: "uppercase", marginBottom: 4 }}>{COMPONENT_LABELS[comp]}</div>
                      {top ? <>
                        <div style={{ fontWeight: 700, fontSize: 11, color: C.text, marginBottom: 3 }}>{top.name}</div>
                        <div style={{ fontSize: 10, color: C.textMid }}>{top.city}</div>
                        <div style={{ fontSize: 10, fontWeight: 700, color: DISTANCE_COLOR[top.distance_label] || C.text, marginTop: 3 }}>{top.distance_km} km · {top.distance_label}</div>
                        <div style={{ fontSize: 10, color: C.primary, marginTop: 2 }}>{top.price_range}</div>
                        {top.ai_generated && <div style={{ fontSize: 9, color: C.accent, marginTop: 2 }}>AI Est.</div>}
                      </> : <div style={{ fontSize: 11, color: C.textDim }}>No data</div>}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 16 }}>
            {Object.entries(components.components).map(([comp, data]) => (
              <Card key={comp} style={{ padding: 0, overflow: "hidden" }}>
                <div style={{ background: `${C.primary}10`, padding: "14px 18px", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ display:"flex" }}>{(() => { const I = COMPONENT_ICONS[comp]; return I ? <I size={20} color={C.primary} /> : null; })()}</span>
                    <div>
                      <div style={{ fontSize: 10, fontWeight: 600, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.8 }}>{COMPONENT_LABELS[comp]}</div>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{data.full_name?.split("—")[0]?.trim()}</div>
                    </div>
                  </div>
                  <span style={{ fontWeight: 800, fontSize: 22, color: GRADE_COLOR[data.grade] }}>{data.grade}</span>
                </div>
                <div style={{ padding: "14px 18px" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                    {[["Sustainability Score", `${data.sustainability_score.toFixed(1)} / 100`, GRADE_COLOR[data.grade]], ["Carbon Saving", data.carbon_saving_pct, C.primary], ["Construction Speed", data.speed_benefit, C.accent], ["Estimated Cost", `₹${Math.round(data.cost).toLocaleString()}`, C.text]].map(([k, v, c]) => (
                      <div key={k} style={{ background: C.bg, borderRadius: 8, padding: "8px 10px", border: `1px solid ${C.border}` }}>
                        <Label>{k}</Label>
                        <div style={{ fontSize: 12, fontWeight: 700, color: c }}>{v}</div>
                      </div>
                    ))}
                  </div>
                  {data.suitable_options?.length > 1 && (
                    <div style={{ marginBottom: 10 }}>
                      <button onClick={() => setExpandedComp(e => ({ ...e, [`${comp}_alt`]: !e[`${comp}_alt`] }))} style={{ background: "none", border: "none", fontSize: 12, color: C.primary, cursor: "pointer", padding: 0, fontWeight: 600 }}>
                        {expandedComp[`${comp}_alt`] ? "▲ Hide" : "▼ Show"} {data.suitable_options.length - 1} alternative{data.suitable_options.length > 2 ? "s" : ""}
                      </button>
                      {expandedComp[`${comp}_alt`] && (
                        <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
                          {data.suitable_options.slice(1).map(alt => (
                            <div key={alt.material} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 10px", background: C.bg, borderRadius: 6, border: `1px solid ${C.border}`, fontSize: 12 }}>
                              <div>
                                <div style={{ color: C.textMid, fontWeight: 600 }}>{alt.full_name?.split("—")[0]?.trim()}</div>
                                {!alt.is_cdisc && <div style={{ fontSize: 10, color: C.amber }}>Conventional baseline</div>}
                              </div>
                              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                                <span style={{ color: C.primary, fontWeight: 600, fontSize: 11 }}>{alt.carbon_saving_pct}</span>
                                <span style={{ fontWeight: 800, color: GRADE_COLOR[alt.grade] }}>{alt.grade}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  {data.unsuitable_options?.length > 0 && (
                    <div>
                      <button onClick={() => setExpandedComp(e => ({ ...e, [`${comp}_unsuit`]: !e[`${comp}_unsuit`] }))} style={{ background: "none", border: "none", fontSize: 12, color: C.red, cursor: "pointer", padding: 0, fontWeight: 600 }}>
                        {expandedComp[`${comp}_unsuit`] ? "▲ Hide" : "▼ Show"} {data.unsuitable_options.length} not recommended
                      </button>
                      {expandedComp[`${comp}_unsuit`] && (
                        <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
                          {data.unsuitable_options.map(u => (
                            <div key={u.material} style={{ padding: "8px 10px", background: `${C.red}06`, border: `1px solid ${C.red}20`, borderRadius: 6, fontSize: 12 }}>
                              <div style={{ fontWeight: 600, color: C.red }}>{u.full_name?.split("—")[0]?.trim()}</div>
                              <div style={{ color: C.textDim, fontSize: 11, marginTop: 2 }}>{u.limitation}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
          <div style={{ marginTop: 16 }}>
            <Btn onClick={onComponents} disabled={loadingComp} variant="ghost">{loadingComp ? "⏳ Re-analysing..." : "↻ Re-run Component Analysis"}</Btn>
          </div>
        </div>
      )}
    </div>
  );
}

function ReasoningPanel({ reasoning, loading }) {
  return (
    <div>
      <SectionTitle sub="Component-wise engineering justification.">
        Engineering Reasoning
        {loading.reasoning && <span style={{ fontSize: 12, color: C.textDim, marginLeft: 10, fontWeight: 400 }}>⏳ Generating...</span>}
      </SectionTitle>
      {!reasoning ? (
        <Card style={{ textAlign: "center", padding: 60, color: C.textDim }}>
          <div style={{ display:"flex", justifyContent:"center", marginBottom:12 }}><BrainCircuit size={32} color={C.primary} /></div>
          {loading.reasoning ? "AI is generating engineering justifications..." : "Run the analysis first to see reasoning."}
        </Card>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {Object.entries(reasoning).map(([comp, data]) => (
            <Card key={comp} style={{ padding: 0, overflow: "hidden" }}>
              <div style={{ background: `${C.accent}08`, padding: "12px 20px", borderBottom: `1px solid ${C.border}`, display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 18 }}>{null}</span>
                <div style={{ fontWeight: 700, fontSize: 14, color: C.accent }}>{COMPONENT_LABELS[comp] || comp.toUpperCase()}</div>
              </div>
              <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 12 }}>
                {data.recommended && (
                  <div style={{ background: `${C.primary}06`, border: `1px solid ${C.primary}30`, borderRadius: 10, padding: "14px 16px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <span style={{ background: C.primary, color: "#fff", fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 20 }}>RECOMMENDED</span>
                      <span style={{ fontWeight: 700, color: C.primary, fontSize: 13 }}>{CDISC_MATERIALS.find(m => m.key === data.recommended.material)?.label || data.recommended.material?.replace("_", " ").toUpperCase()}</span>
                    </div>
                    <div style={{ fontSize: 13, color: C.textMid, fontStyle: "italic", marginBottom: 8 }}>{data.recommended.headline}</div>
                    <ul style={{ margin: "0 0 8px", paddingLeft: 20, color: C.textMid, fontSize: 13, lineHeight: 2 }}>
                      {(data.recommended.reasons || []).map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                    {data.recommended.risk
                      ? <div style={{ background: `${C.amber}12`, border: `1px solid ${C.amber}40`, borderRadius: 8, padding: "8px 12px", fontSize: 12, color: C.amber }}>Risk: {data.recommended.risk}</div>
                      : <div style={{ background: `${C.primary}10`, border: `1px solid ${C.primary}30`, borderRadius: 8, padding: "8px 12px", fontSize: 12, color: C.primary }}>No significant risks identified</div>}
                  </div>
                )}
                {data.alternatives?.length > 0 && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 8 }}>Alternatives</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {data.alternatives.map((alt, i) => (
                        <div key={i} style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: 8, padding: "12px 14px" }}>
                          <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 4 }}>{CDISC_MATERIALS.find(m => m.key === alt.material)?.label || alt.material?.replace("_", " ").toUpperCase()}</div>
                          <div style={{ fontSize: 12, color: C.textMid, marginBottom: 4 }}>{alt.headline}</div>
                          {alt.tradeoff && <div style={{ fontSize: 11, color: C.textDim, fontStyle: "italic" }}>Tradeoff: {alt.tradeoff}</div>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ContextPanel({ localContext, onNav, editedParams, siteParams, onRefresh }) {
  if (!localContext) return <EmptyState Icon={Globe} message="Extract a brief first to load local context." action={() => onNav("brief")} actionLabel="Go to Brief →" />;

  // Show which site data was available when context was generated
  const hasSiteData = siteParams && (siteParams.annual_rainfall || siteParams.avg_temp || siteParams.bearing_capacity);

  return (
    <div>
      <SectionTitle sub="Climate, soil and regional advisory for your specific project site.">Local Context</SectionTitle>

      {/* Site data status + refresh */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16, padding: "10px 16px", borderRadius: 8, background: hasSiteData ? `${C.primary}08` : `${C.amber}08`, border: `1px solid ${hasSiteData ? C.primary : C.amber}30` }}>
        <div style={{ fontSize: 12, color: hasSiteData ? C.primary : C.amber }}>
          {hasSiteData
            ? `Using site data: ${[siteParams.annual_rainfall && `${siteParams.annual_rainfall}mm rainfall`, siteParams.avg_temp && `${siteParams.avg_temp}°C`, siteParams.bearing_capacity && `BC ${siteParams.bearing_capacity}kN/m²`].filter(Boolean).join(" · ")}`
            : "⚠ No site measurements entered — advisory uses climate zone defaults. Add rainfall/temp in Project Details → Climate tab, then refresh."}
        </div>
        <button onClick={onRefresh} style={{ padding: "6px 14px", borderRadius: 6, border: `1px solid ${C.primary}`, background: "transparent", color: C.primary, fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
          Refresh with current data
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 20 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Card>
            <Label>Advisory Narrative</Label>
            <p style={{ margin: 0, fontSize: 14, color: C.textMid, lineHeight: 1.8, background: C.bg, borderRadius: 8, padding: 14 }}>{localContext.narrative}</p>
          </Card>
          <Card>
            <Label>Climate Rules — {localContext.climate_zone}</Label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 10 }}>
              {[["Insulation Priority", localContext.climate_rules.insulation_priority], ["Cooling Load", localContext.climate_rules.cooling_load], ["Glazing", localContext.climate_rules.glazing], ["Cost Premium", localContext.location_rules.cost_premium]].map(([k, v]) => (
                <div key={k} style={{ background: C.bg, borderRadius: 8, padding: 12, border: `1px solid ${C.border}` }}>
                  <Label>{k}</Label>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{v}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Card>
            <Label>Recommended CDISC Technologies</Label>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
              {localContext.climate_rules.recommended_materials.map(m => (
                <div key={m} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", background: `${C.primary}08`, border: `1px solid ${C.primary}30`, borderRadius: 8 }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: C.primary, flexShrink: 0 }} />
                  <span style={{ fontSize: 12, fontWeight: 600, color: C.primary }}>{CDISC_MATERIALS.find(mat => mat.key === m)?.label || m.replace("_", " ").toUpperCase()}</span>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <Label>Location Logistics</Label>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 8 }}>
              {[["Transport Emissions", localContext.location_rules.transport_emissions, { low: C.primary, medium: C.amber, high: C.red }], ["Material Availability", localContext.location_rules.material_availability, { high: C.primary, medium: C.amber, low: C.red }]].map(([k, v, cm]) => (
                <div key={k}><Label>{k}</Label><div style={{ fontSize: 13, fontWeight: 700, color: cm[v] || C.text }}>{v?.toUpperCase()}</div></div>
              ))}
            </div>
          </Card>
          {editedParams && (
            <Card>
              <Label>Project Parameters Used</Label>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8, fontSize: 12, color: C.textMid }}>
                {[
                  ["Seismic Zone", editedParams.seismic_zone?.replace("zone_","Zone ").toUpperCase()],
                  ["Soil Type", editedParams.soil_type],
                  ["Floors", editedParams.floors],
                  siteParams?.annual_rainfall && ["Rainfall", `${siteParams.annual_rainfall} mm/yr`],
                  siteParams?.avg_temp && ["Avg Temp", `${siteParams.avg_temp}°C`],
                  siteParams?.bearing_capacity && ["Bearing Capacity", `${siteParams.bearing_capacity} kN/m²`],
                ].filter(Boolean).map(([k, v]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>{k}</span><strong style={{ color: C.text }}>{v}</strong>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SUPPLIER FINDER COMPONENTS
// ─────────────────────────────────────────────────────────────────────────────

const DISTANCE_COLOR = { "Local": "#0EA371", "Regional": "#D97706", "Long-haul": "#DC2626" };

function SupplierCard({ supplier, materialName }) {
  const distColor = DISTANCE_COLOR[supplier.distance_label] || C.textMid;
  return (
    <div style={{ padding: "12px 14px", borderRadius: 10, border: `1px solid ${C.border}`, background: supplier.ai_generated ? `${C.accent}05` : C.white, display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 13, color: C.text }}>{supplier.name}</div>
          <div style={{ fontSize: 11, color: C.textMid }}>{supplier.city}, {supplier.state?.replace("_"," ").replace(/\b\w/g,c=>c.toUpperCase())}</div>
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          {supplier.ai_generated && <span style={{ fontSize: 9, fontWeight: 700, color: C.accent, background: `${C.accent}15`, padding: "2px 7px", borderRadius: 4 }}>AI Est.</span>}
          {supplier.verified && <span style={{ fontSize: 9, fontWeight: 700, color: C.primary, background: `${C.primary}15`, padding: "2px 7px", borderRadius: 4 }}>Verified</span>}
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
        <div style={{ background: C.bg, borderRadius: 6, padding: "6px 8px" }}>
          <div style={{ fontSize: 9, color: C.textDim, fontWeight: 600, textTransform: "uppercase", marginBottom: 2 }}>Distance</div>
          <div style={{ fontSize: 11, fontWeight: 700, color: distColor }}>{supplier.distance_km} km</div>
          <div style={{ fontSize: 9, color: distColor }}>{supplier.distance_label}</div>
        </div>
        <div style={{ background: C.bg, borderRadius: 6, padding: "6px 8px" }}>
          <div style={{ fontSize: 9, color: C.textDim, fontWeight: 600, textTransform: "uppercase", marginBottom: 2 }}>Price</div>
          <div style={{ fontSize: 10, fontWeight: 700, color: C.text }}>{supplier.price_range}</div>
        </div>
        <div style={{ background: C.bg, borderRadius: 6, padding: "6px 8px" }}>
          <div style={{ fontSize: 9, color: C.textDim, fontWeight: 600, textTransform: "uppercase", marginBottom: 2 }}>Transport CO₂</div>
          <div style={{ fontSize: 11, fontWeight: 700, color: C.text }}>{supplier.transport_carbon_kg} kg</div>
          <div style={{ fontSize: 9, color: C.textDim }}>{supplier.mode}</div>
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 11, color: C.textMid }}>{supplier.contact}</span>
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <div style={{ fontSize: 9, color: C.textDim }}>Score</div>
          <div style={{ fontWeight: 700, fontSize: 12, color: supplier.composite_score > 70 ? C.primary : supplier.composite_score > 40 ? C.amber : C.red }}>{supplier.composite_score}</div>
        </div>
      </div>
    </div>
  );
}

function SupplierPanel({ components, supplierResult, loadingSuppliers, onSuppliers, supplierLocation, setSupplierLocation, onNav, editedParams }) {
  const [localLoc, setLocalLoc] = useState(supplierLocation || editedParams?.location || "");

  if (!components) return <EmptyState Icon={Truck} message="Run Component Analysis first to identify recommended materials." action={() => onNav("components")} actionLabel="Go to Components →" />;

  const handleSearch = () => {
    if (localLoc.trim()) {
      setSupplierLocation(localLoc);
      onSuppliers(localLoc);
    }
  };

  return (
    <div>
      <SectionTitle sub="Find suppliers for your recommended CDISC materials — with distance, price, and transport carbon estimates.">Supplier Finder</SectionTitle>

      {/* Location input */}
      <Card style={{ marginBottom: 20 }}>
        <div style={{ fontWeight: 700, marginBottom: 4, fontSize: 12, color: C.textMid, textTransform: "uppercase", letterSpacing: 0.8 }}>Project Location</div>
        <div style={{ fontSize: 12, color: C.textDim, marginBottom: 12 }}>Enter your city, district, or state to find the closest suppliers for your recommended materials.</div>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-end" }}>
          <div style={{ flex: 1 }}>
            <InputField label="City / District / State" value={localLoc} onChange={setLocalLoc} />
          </div>
          <Btn onClick={handleSearch} disabled={loadingSuppliers || !localLoc.trim()}>
            {loadingSuppliers ? "⏳ Searching..." : "Find Suppliers →"}
          </Btn>
        </div>
        {supplierResult && (
          <div style={{ marginTop: 10, fontSize: 12, color: C.primary }}>
            Showing suppliers for <strong>{supplierResult.location}</strong> — detected as <strong>{supplierResult.project_state?.replace("_"," ").replace(/\b\w/g,c=>c.toUpperCase())}</strong>
          </div>
        )}
      </Card>

      {/* Recommended materials summary */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 20 }}>
        {Object.entries(components.components).map(([comp, data]) => (
          <div key={comp} style={{ padding: "10px 12px", borderRadius: 8, background: C.bg, border: `1px solid ${C.border}`, fontSize: 12 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: C.textDim, textTransform: "uppercase", marginBottom: 4 }}>{COMPONENT_LABELS[comp]}</div>
            <div style={{ fontWeight: 700, color: C.text, lineHeight: 1.3 }}>{data.full_name?.split("—")[0]?.trim()}</div>
            {supplierResult?.suppliers?.[data.recommended] && (
              <div style={{ marginTop: 4, fontSize: 10, color: C.primary, fontWeight: 600 }}>
                {supplierResult.suppliers[data.recommended].suppliers?.length} supplier{supplierResult.suppliers[data.recommended].suppliers?.length !== 1 ? "s" : ""} found
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Supplier results */}
      {!supplierResult && !loadingSuppliers && (
        <Card style={{ textAlign: "center", padding: 60 }}>
          <div style={{ display:"flex", justifyContent:"center", marginBottom:12 }}><Truck size={40} color={C.textDim} /></div>
          <div style={{ fontSize: 14, color: C.textDim }}>Enter your location above and click Find Suppliers to see the closest sources for your recommended CDISC materials.</div>
        </Card>
      )}

      {supplierResult && Object.entries(supplierResult.suppliers).map(([matKey, matData]) => (
        <Card key={matKey} style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14, color: C.text }}>{matData.material_name?.split("—")[0]?.trim()}</div>
              <div style={{ fontSize: 11, color: C.textDim, marginTop: 2 }}>
                {matData.seed_count} verified · {matData.ai_count} AI estimated · showing top {matData.suppliers?.length}
              </div>
            </div>
            <Pill color={C.primary}>{matData.suppliers?.length} sources</Pill>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 12 }}>
            {matData.suppliers?.map((s, i) => <SupplierCard key={i} supplier={s} materialName={matData.material_name} />)}
          </div>
        </Card>
      ))}

      <Card style={{ background: `${C.amber}06`, border: `1px solid ${C.amber}25`, marginTop: 8 }}>
        <div style={{ fontSize: 12, color: C.textMid, lineHeight: 1.7 }}>
          <strong style={{ color: C.amber }}>Disclaimer:</strong> Verified suppliers are from our South India seed database. AI Estimated entries are generated by Groq AI and should be independently verified before procurement. Prices are indicative ranges — contact suppliers directly for project-specific quotes. Transport carbon is estimated based on road distance and material weight.
        </div>
      </Card>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SITE & COMPLIANCE ANALYSIS PANEL
// Tabs: Soil | Climate | Workforce | Compliance | DXF Results
// ─────────────────────────────────────────────────────────────────────────────
const SITE_TABS = [
  { id: "soil",       label: "Soil Analysis",  Icon: Mountain },
  { id: "climate",    label: "Climate",        Icon: CloudSun },
  { id: "workforce",  label: "Workforce",      Icon: HardHat },
  { id: "compliance", label: "Compliance",     Icon: Shield },
  { id: "dxf",        label: "DXF Analysis",   Icon: FolderOpen },
];

function SiteAnalysisPanel({ editedParams, options, siteParams, updateSP, onNav, complianceInputs, updateCI, complianceResult, loadingCompliance, onCompliance, dxfResult }) {
  const [activeTab, setActiveTab] = useState("soil");
  const [dxfAiExpanded, setDxfAiExpanded] = useState(false);
  const [openingSuggestions, setOpeningSuggestions] = useState(null);
  const [loadingOpenings, setLoadingOpenings] = useState(false);

  const fetchOpeningSuggestions = async () => {
    if (!dxfResult) return;
    setLoadingOpenings(true);
    try {
      const prompt = `You are a sustainable building design expert. Based on this building's DXF analysis data, recommend the optimal number, size, and placement of windows and doors.

Building Data:
- Floor Area: ${dxfResult.geometry?.floor_area_m2} m²
- Wall Area: ${dxfResult.geometry?.gross_wall_area} m²
- Footprint: ${dxfResult.geometry?.width_m}m × ${dxfResult.geometry?.height_m}m
- Rooms: ${dxfResult.rooms?.map(r => `${r.name}${r.area_m2 ? ` (${r.area_m2}m²)` : ""}`).join(", ") || "Not detected"}
- Climate Zone: ${editedParams?.climate_zone || "composite"}
- Location: ${editedParams?.location || "South India"}
- Baseline Cooling Load: ${dxfResult.thermal?.cooling_load_baseline_W} W
- Current WWR: ${dxfResult.openings?.wwr_pct || 0}%

Respond ONLY as a JSON object with this exact structure, no markdown, no preamble:
{
  "target_wwr": "20-25%",
  "windows": [
    { "room": "Living Room", "count": 2, "size": "1.2m × 1.0m", "reason": "Cross-ventilation" }
  ],
  "doors": [
    { "type": "Main Entry", "count": 1, "size": "0.9m × 2.1m", "reason": "Standard egress" }
  ],
  "ventilators": [
    { "room": "Kitchen", "count": 1, "size": "0.6m × 0.4m", "reason": "Exhaust heat" }
  ],
  "summary": "One sentence summary of the recommendation strategy"
}`;
      const res = await axios.post(`${API}/chat`, { message: prompt, history: [] });
      const text = res.data?.reply || res.data?.response || res.data?.message || "";
      // Strip markdown code fences and find the JSON object
      const clean = text.replace(/```json|```/g, "").trim();
      const jsonMatch = clean.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON found");
      const parsed = JSON.parse(jsonMatch[0]);
      setOpeningSuggestions(parsed);
    } catch {
      setOpeningSuggestions({ error: true });
    }
    setLoadingOpenings(false);
  };
  if (!editedParams) return <EmptyState Icon={MapPin} message="Extract a project brief first." action={() => onNav("brief")} actionLabel="Go to Brief →" />;

  const tabs = SITE_TABS; // always show all 5 tabs including DXF

  return (
    <div>
      <SectionTitle sub="Soil engineering, climate analysis, workforce optimisation, compliance check, and DXF building analysis — all in one place.">Site & Compliance Analysis</SectionTitle>

      {/* Tab bar */}
      <div style={{ display: "flex", gap: 4, marginBottom: 20, background: C.bg, padding: 4, borderRadius: 10, border: `1px solid ${C.border}` }}>
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
            flex: 1, padding: "9px 8px", borderRadius: 7, border: "none", cursor: "pointer",
            background: activeTab === tab.id ? C.white : "transparent",
            color: activeTab === tab.id ? C.primary : C.textMid,
            fontWeight: activeTab === tab.id ? 700 : 400,
            fontSize: 12, display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
            boxShadow: activeTab === tab.id ? "0 1px 4px rgba(0,0,0,0.10)" : "none",
          }}>
            <tab.Icon size={13} /><span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Soil + Climate + Workforce reuse SiteIQContent */}
      {(activeTab === "soil" || activeTab === "climate" || activeTab === "workforce") && (
        <SiteIQContent editedParams={editedParams} options={options} siteParams={siteParams} updateSP={updateSP} onNav={onNav} activeSection={activeTab} />
      )}

      {/* Compliance tab */}
      {activeTab === "compliance" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <CompliancePanel complianceInputs={complianceInputs} updateCI={updateCI} complianceResult={complianceResult} loadingCompliance={loadingCompliance} onCompliance={onCompliance} />
        </div>
      )}

      {/* DXF Results tab */}
      {activeTab === "dxf" && (
        !dxfResult ? (
          <Card style={{ textAlign:"center", padding:48, border:`1.5px dashed ${C.accent}40`, background:`${C.accent}03` }}>
            <div style={{ display:"flex", justifyContent:"center", marginBottom:12 }}><FolderOpen size={40} color={C.textDim} /></div>
            <div style={{ fontWeight:700, fontSize:16, marginBottom:8 }}>No DXF File Uploaded Yet</div>
            <div style={{ fontSize:13, color:C.textMid, marginBottom:20, lineHeight:1.7 }}>
              Upload your AutoCAD DXF file in <strong>Parameters → Basic tab</strong> to see floor area extraction,
              room detection, opening analysis, WWR, and AI energy recommendations here.
            </div>
            <div style={{ fontSize:11, color:C.textDim }}>Accepts standard AutoCAD .dxf exports</div>
          </Card>
        ) : dxfResult.error ? (
          <Card style={{ textAlign:"center", padding:32, border:`1px solid ${C.red}30`, background:`${C.red}05` }}>
            <div style={{ display:"flex", justifyContent:"center", marginBottom:8 }}><AlertTriangle size={28} color={C.red} /></div>
            <div style={{ fontWeight:700, marginBottom:6, color:C.red }}>DXF Parse Error</div>
            <div style={{ fontSize:13, color:C.textMid }}>{dxfResult.error}</div>
          </Card>
        ) : (
          <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
            <Card>
              <Label>Building Geometry</Label>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:10, marginTop:10 }}>
                {[
                  [BarChart2,   "Floor Area", `${dxfResult.geometry?.floor_area_m2} m²`],
                  [Frame,       "Footprint",  `${dxfResult.geometry?.width_m}m × ${dxfResult.geometry?.height_m}m`],
                  [Square,      "Wall Area",  `${dxfResult.geometry?.gross_wall_area} m²`],
                  [Layers,      "Slab",       `${dxfResult.geometry?.slab_thickness_cm}cm RCC`],
                ].map(([Ic,l,v]) => (
                  <div key={l} style={{ background:C.bg, borderRadius:8, padding:"12px 14px", border:`1px solid ${C.border}` }}>
                    <div style={{ marginBottom:8, opacity:0.4 }}><Ic size={18} color={C.primary} /></div>
                    <div style={{ fontSize:9, fontWeight:700, color:C.textDim, textTransform:"uppercase", marginBottom:2 }}>{l}</div>
                    <div style={{ fontSize:14, fontWeight:700 }}>{v}</div>
                  </div>
                ))}
              </div>
            </Card>
            {dxfResult.rooms?.length > 0 && (
              <Card>
                <Label>Rooms Detected ({dxfResult.rooms.length})</Label>
                <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginTop:8 }}>
                  {dxfResult.rooms.map((r,i) => (
                    <div key={i} style={{ padding:"8px 14px", borderRadius:20, background:`${C.primary}10`, border:`1px solid ${C.primary}30`, fontSize:12, fontWeight:600, color:C.primary }}>
                      {r.name}{r.area_m2 ? ` — ${r.area_m2}m²` : ""}
                    </div>
                  ))}
                </div>
              </Card>
            )}
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
              <Card>
                <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:12 }}>
                  <Label style={{ margin:0 }}>AI Opening Suggestions</Label>
                  <button onClick={fetchOpeningSuggestions} disabled={loadingOpenings} style={{ background:loadingOpenings?"#ccc":C.primary, color:"#fff", border:"none", borderRadius:6, padding:"5px 12px", fontSize:11, fontWeight:700, cursor:loadingOpenings?"not-allowed":"pointer" }}>
                    {loadingOpenings ? "Analysing..." : openingSuggestions ? "Refresh ↺" : "Suggest ✦"}
                  </button>
                </div>
                {!openingSuggestions && !loadingOpenings && (
                  <div style={{ fontSize:12, color:C.textDim, textAlign:"center", padding:"20px 0" }}>
                    Click <strong>Suggest</strong> to get AI-recommended windows, doors &amp; ventilators based on your floor plan.
                  </div>
                )}
                {loadingOpenings && (
                  <div style={{ fontSize:12, color:C.textMid, textAlign:"center", padding:"20px 0" }}>⏳ Analysing floor plan geometry...</div>
                )}
                {openingSuggestions?.error && (
                  <div style={{ fontSize:12, color:C.red, padding:"8px 0" }}>Could not parse AI response. Try again.</div>
                )}
                {openingSuggestions && !openingSuggestions.error && (
                  <div style={{ display:"flex", flexDirection:"column", gap:10, fontSize:12 }}>
                    <div style={{ background:`${C.primary}10`, borderRadius:8, padding:"8px 12px", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                      <span style={{ fontWeight:700, color:C.textMid }}>Target WWR</span>
                      <span style={{ fontWeight:800, fontSize:14, color:C.primary }}>{openingSuggestions.target_wwr}</span>
                    </div>
                    {openingSuggestions.summary && (
                      <div style={{ fontSize:11, color:C.textMid, fontStyle:"italic", padding:"2px 4px" }}>{openingSuggestions.summary}</div>
                    )}
                    {[
                      { label:"Windows", icon: Square, items: openingSuggestions.windows },
                      { label:"Doors",   icon: LogIn,  items: openingSuggestions.doors },
                      { label:"Ventilators", icon: Wind, items: openingSuggestions.ventilators },
                    ].map(({ label, icon: Ic, items }) => items?.length > 0 && (
                      <div key={label}>
                        <div style={{ fontSize:10, fontWeight:700, color:C.textDim, textTransform:"uppercase", marginBottom:5, display:"flex", alignItems:"center", gap:4 }}>
                          <Ic size={11} />{label}
                        </div>
                        {items.map((item, i) => (
                          <div key={i} style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", padding:"5px 0", borderBottom:`1px solid ${C.border}` }}>
                            <div>
                              <span style={{ fontWeight:600, color:C.text }}>{item.room || item.type}</span>
                              <span style={{ color:C.textDim, marginLeft:6 }}>× {item.count}</span>
                              <div style={{ fontSize:10, color:C.textDim, marginTop:2 }}>{item.reason}</div>
                            </div>
                            <span style={{ fontWeight:700, color:C.primary, whiteSpace:"nowrap", marginLeft:8 }}>{item.size}</span>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
              <Card>
                <Label>Thermal Performance</Label>
                <div style={{ display:"flex", flexDirection:"column", gap:8, marginTop:10, fontSize:13 }}>
                  {[
                    ["Baseline Cooling Load", `${dxfResult.thermal?.cooling_load_baseline_W?.toLocaleString()||"—"} W`, C.red],
                    ["With Insulation",       `${dxfResult.thermal?.cooling_load_insulated_W?.toLocaleString()||"—"} W`, C.primary],
                    ["Reduction Potential",   `${dxfResult.thermal?.cooling_reduction_pct||"—"}%`, C.primary],
                    ["Thermal Mass",          `${((dxfResult.thermal?.thermal_mass_kJ||0)/1000).toFixed(0)} MJ`, C.text],
                  ].map(([l,v,c]) => (
                    <div key={l} style={{ display:"flex", justifyContent:"space-between", padding:"6px 0", borderBottom:`1px solid ${C.border}` }}>
                      <span style={{ color:C.textMid }}>{l}</span><strong style={{ color:c }}>{v}</strong>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
            {dxfResult.ai_recommendations && (() => {
              const lines = dxfResult.ai_recommendations.trim().split("\n").filter(Boolean);
              const preview = lines.slice(0, 2).join("\n");
              return (
                <Card style={{ background:`${C.primary}05`, border:`1px solid ${C.primary}20` }}>
                  <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom: dxfAiExpanded ? 12 : 0 }}>
                    <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                      <BrainCircuit size={15} color={C.primary} />
                      <Label style={{ margin:0 }}>AI Energy Optimisation Recommendations</Label>
                    </div>
                    <button onClick={() => setDxfAiExpanded(e => !e)} style={{ background:"none", border:`1px solid ${C.primary}30`, borderRadius:6, padding:"3px 10px", fontSize:11, color:C.primary, cursor:"pointer", fontWeight:600 }}>
                      {dxfAiExpanded ? "Collapse ▲" : `Show all ${lines.length} points ▼`}
                    </button>
                  </div>
                  <div style={{ fontSize:13, color:C.textMid, lineHeight:1.8, whiteSpace:"pre-wrap" }}>
                    {dxfAiExpanded ? dxfResult.ai_recommendations : preview + (lines.length > 2 ? "\n..." : "")}
                  </div>
                </Card>
              );
            })()}
            {dxfResult.specs_found?.length > 0 && (
              <Card>
                <Label>Specifications Found in Drawing</Label>
                <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginTop:8 }}>
                  {dxfResult.specs_found.map((s,i) => (
                    <span key={i} style={{ fontSize:11, padding:"4px 10px", borderRadius:20, background:C.bg, border:`1px solid ${C.border}`, color:C.textMid }}>{s.substring(0,60)}</span>
                  ))}
                </div>
              </Card>
            )}
          </div>
        )
      )}
    </div>
  );
}

function TrackerPanel({ editedParams, options, trackerSubs, setTrackerSubs, trackerResult, baselineResult, loadingTracker, onTracker, onNav }) {
  const dynamicHardcoded = getHardcodedScores(editedParams);
  // Get score for any material key — from options (ML) or hardcoded
  const getMatData = (key) => {
    const fromOptions = options?.find(o => o.material === key);
    if (fromOptions) return fromOptions;
    if (dynamicHardcoded[key]) return { ...dynamicHardcoded[key], material: key };
    return null;
  };

  const getWarn = (comp, matKey) => {
    const d = getMatData(matKey);
    if (d && (d.sustainability_score < 40 || d.grade === "D" || d.grade === "F")) return { score: d.sustainability_score, grade: d.grade };
    return null;
  };

  if (!editedParams) return <EmptyState Icon={GitCompare} message="Run the analysis first." action={() => onNav("params")} actionLabel="Go to Parameters →" />;

  // Delta helper
  const delta = (curr, base) => {
    if (curr == null || base == null) return null;
    const d = curr - base;
    return { val: d, pct: base !== 0 ? ((d / base) * 100).toFixed(1) : "0", better: d > 0 };
  };

  const DeltaBadge = ({ d, higherIsBetter = true }) => {
    if (!d) return null;
    const good = higherIsBetter ? d.better : !d.better;
    const color = good ? C.primary : C.red;
    const arrow = d.val > 0 ? "↑" : "↓";
    return (
      <span style={{ fontSize: 11, fontWeight: 700, color, background: `${color}15`, padding: "2px 7px", borderRadius: 10, marginLeft: 6 }}>
        {arrow} {Math.abs(d.val).toFixed(1)} ({Math.abs(d.pct)}%)
      </span>
    );
  };

  // System averages for comparison chart
  const r1Comps = baselineResult?.components || {};
  const r2Comps = trackerResult?.components  || {};
  const compKeys = ["foundation", "framing", "walls", "roofing"];
  const area = editedParams?.area || 1000;

  // Cost per m² lookup — ML model predicts total cost ≈ budget (not useful for comparison)
  // Use hardcoded ₹/m² rates per material for meaningful cost charts
  const MAT_COST_PER_M2 = {
    pen_foundation: 1100, rammed_earth_found: 850, stone_rubble_found: 750, conventional_rcc: 1400,
    lsg_frames: 950, bamboo_frame: 680, timber_frame: 1100, conventional_frame: 1500,
    pcb_walls: 780, aac_blocks: 850, fly_ash_bricks: 700, cseb_blocks: 620, hempcrete: 920,
    stabilised_mud: 520, conventional_brick: 1350,
    ferrocement: 850, bamboo_roof: 620, clay_tiles: 900, conventional_roof: 1600,
  };
  const costPerM2 = (comp) => MAT_COST_PER_M2[comp?.selected_material] || MAT_COST_PER_M2[comp?.material] || 1000;

  const avgScore = (comps) => {
    const vals = compKeys.map(k => comps[k]?.sustainability_score).filter(Boolean);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  };
  const totalCarbon = (comps) => compKeys.reduce((s, k) => s + (comps[k]?.embodied_carbon || 0), 0);
  const totalCostCalc = (comps) => compKeys.reduce((s, k) => s + costPerM2(comps[k]) * area, 0);

  const r1AvgScore = avgScore(r1Comps);
  const r2AvgScore = avgScore(r2Comps);
  const r1Carbon   = totalCarbon(r1Comps);
  const r2Carbon   = totalCarbon(r2Comps);
  const r1Cost     = totalCostCalc(r1Comps);
  const r2Cost     = totalCostCalc(r2Comps);

  // Chart data — per-component for meaningful bar differences
  const avgChartData = compKeys.map(k => ({
    name: COMPONENT_LABELS[k],
    "Run 1": parseFloat((r1Comps[k]?.sustainability_score || 0).toFixed(1)),
    "Run 2": parseFloat((r2Comps[k]?.sustainability_score || 0).toFixed(1)),
  }));
  const carbonChartData = compKeys.map(k => ({
    name: COMPONENT_LABELS[k],
    "Run 1": parseFloat(((r1Comps[k]?.embodied_carbon || 0) / 1000).toFixed(1)),
    "Run 2": parseFloat(((r2Comps[k]?.embodied_carbon || 0) / 1000).toFixed(1)),
  }));
  const costChartData = compKeys.map(k => ({
    name: COMPONENT_LABELS[k],
    "Run 1": costPerM2(r1Comps[k]),
    "Run 2": costPerM2(r2Comps[k]),
  }));

  // Keep compChartData for any legacy references
  const compChartData = avgChartData;

  return (
    <div>
      <SectionTitle sub="Select materials and recalculate to compare Run 2 against the fixed Run 1 baseline from your initial analysis.">Impact Tracker</SectionTitle>

      {/* Material selection */}
      <Card style={{ marginBottom: 20 }}>
        <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 13, color: C.textMid }}>SELECT MATERIALS PER COMPONENT — RUN 2</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 14, marginBottom: 16 }}>
          {Object.entries(TRACKER_POOLS).map(([comp, pool]) => {
            const selWarn = getWarn(comp, trackerSubs[comp]);
            return (
              <div key={comp}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                  <span style={{ display:"flex" }}>{(() => { const I = COMPONENT_ICONS[comp]; return I ? <I size={14} color={C.primary} /> : null; })()}</span>
                  <Label>{COMPONENT_LABELS[comp]}</Label>
                </div>
                <select value={trackerSubs[comp]} onChange={e => setTrackerSubs(s => ({ ...s, [comp]: e.target.value }))}
                  style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${selWarn ? C.red : C.border}`, fontSize: 12, color: C.text, background: C.white, outline: "none" }}>
                  {pool.map(k => { const m = CDISC_MATERIALS.find(x => x.key === k); return <option key={k} value={k}>{m?.label || k}</option>; })}
                </select>
                {selWarn && <div style={{ fontSize: 10, color: C.red, marginTop: 3, fontWeight: 600 }}>Grade {selWarn.grade} — low score</div>}
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Btn onClick={onTracker} disabled={loadingTracker} variant="accent">
            {loadingTracker ? "⏳ Calculating..." : baselineResult ? "Recalculate Run 2 →" : "Calculate Run 1 (sets baseline) →"}
          </Btn>
          {baselineResult && !trackerResult && <span style={{ fontSize: 12, color: C.textDim }}>Run 1 baseline set. Change materials above and recalculate for Run 2.</span>}
          {baselineResult && trackerResult && <span style={{ fontSize: 12, color: C.primary, fontWeight: 600 }}>Comparing Run 2 vs fixed Run 1 baseline</span>}
        </div>
      </Card>

      {/* Only show comparison when we have both runs */}
      {baselineResult && trackerResult && (
        <>
          {/* ── SECTION 1: System Average ── */}
          <div style={{ fontSize: 11, fontWeight: 700, color: C.textDim, textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>Section 1 — System Average</div>

          {/* KPI row */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 16, marginBottom: 20 }}>
            {[
              { label: "Avg Sustainability Score", r1: r1AvgScore.toFixed(1), r2: r2AvgScore.toFixed(1), d: delta(r2AvgScore, r1AvgScore), higherBetter: true, Icon: BarChart2 },
              { label: "Total Carbon (t CO₂)", r1: (r1Carbon/1000).toFixed(1), r2: (r2Carbon/1000).toFixed(1), d: delta(r2Carbon/1000, r1Carbon/1000), higherBetter: false, Icon: Leaf },
              { label: "Total Cost (₹/m²)", r1: `₹${Math.round(r1Cost/area)}`, r2: `₹${Math.round(r2Cost/area)}`, d: delta(r2Cost/area, r1Cost/area), higherBetter: false, Icon: CircleDollarSign },
            ].map(({ label, r1, r2, d, higherBetter, Icon: I }) => {
              const good = higherBetter ? d?.better : !d?.better;
              return (
                <Card key={label} style={{ padding: 18, border: d ? `1px solid ${good ? C.primary : C.red}30` : `1px solid ${C.border}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                    <Label>{label}</Label>
                    <span style={{ display:"flex", alignItems:"center", opacity:0.5 }}><I size={18} /></span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                    <div>
                      <div style={{ fontSize: 10, color: C.textDim, marginBottom: 2 }}>Run 1 Baseline</div>
                      <div style={{ fontSize: 18, fontWeight: 700, color: C.amber }}>{r1}</div>
                    </div>
                    <div style={{ fontSize: 20, color: C.border }}>→</div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 10, color: C.textDim, marginBottom: 2 }}>Run 2 Current</div>
                      <div style={{ fontSize: 18, fontWeight: 700, color: C.primary }}>{r2}</div>
                    </div>
                  </div>
                  {d && (
                    <div style={{ marginTop: 10, paddingTop: 10, borderTop: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <DeltaBadge d={d} higherIsBetter={higherBetter} />
                    </div>
                  )}
                </Card>
              );
            })}
          </div>

          {/* System avg charts */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 28 }}>
            {[
              { title: "Sustainability Score by Component", data: avgChartData,    key1: "Run 1", key2: "Run 2", domain: [0, 100], fmt: v => [`${v}/100`, "Score"] },
              { title: "Embodied Carbon (t CO₂) by Component", data: carbonChartData, key1: "Run 1", key2: "Run 2", domain: [0, "auto"], fmt: v => [`${v}t`, "Carbon"] },
              { title: "Cost (₹/m²) by Component",  data: costChartData,   key1: "Run 1", key2: "Run 2", domain: [0, "auto"], fmt: v => [`₹${v}/m²`, "Cost/m²"] },
            ].map(({ title, data, key1, key2, domain, fmt }) => (
              <Card key={title} style={{ padding: 16 }}>
                <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 12 }}>{title}</div>
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={data} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 9, fill: C.textDim }} />
                    <YAxis tick={{ fontSize: 9, fill: C.textDim }} domain={domain || ["auto", "auto"]} />
                    <Tooltip contentStyle={{ background: C.white, border: `1px solid ${C.border}`, fontSize: 11 }} formatter={fmt} />
                    <Bar dataKey={key1} fill={C.amber}   radius={[4,4,0,0]} name="Run 1 — Baseline" />
                    <Bar dataKey={key2} fill={C.primary} radius={[4,4,0,0]} name="Run 2 — Current" />
                  </BarChart>
                </ResponsiveContainer>
              </Card>
            ))}
          </div>

          {/* ── SECTION 2: Per Component ── */}
          <div style={{ fontSize: 11, fontWeight: 700, color: C.textDim, textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>Section 2 — Per Component Detail</div>

          {/* Per-component detail cards with deltas */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 16 }}>
            {compKeys.map(comp => {
              const r1d = r1Comps[comp];
              const r2d = r2Comps[comp];
              if (!r1d || !r2d) return null;
              const scoreDelta  = delta(r2d.sustainability_score, r1d.sustainability_score);
              const carbonDelta = delta(r2d.embodied_carbon, r1d.embodied_carbon);
              const costDelta   = delta(r2d.cost, r1d.cost);
              const improved    = scoreDelta?.better;
              return (
                <Card key={comp} style={{ padding: 0, overflow: "hidden", border: `1px solid ${improved ? C.primary : C.red}30` }}>
                  <div style={{ background: improved ? `${C.primary}10` : `${C.amber}08`, padding: "12px 16px", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ display:"flex" }}>{(() => { const I = COMPONENT_ICONS[comp]; return I ? <I size={18} color={C.primary} /> : null; })()}</span>
                      <div>
                        <div style={{ fontSize: 10, fontWeight: 600, color: C.textDim, textTransform: "uppercase" }}>{COMPONENT_LABELS[comp]}</div>
                        <div style={{ fontSize: 11, color: C.textDim }}>
                          <span style={{ color: C.amber, fontWeight: 600 }}>{r1d.full_name?.split("—")[0]?.trim()}</span>
                          <span style={{ margin: "0 6px" }}>→</span>
                          <span style={{ color: C.primary, fontWeight: 600 }}>{r2d.full_name?.split("—")[0]?.trim()}</span>
                        </div>
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 10, color: C.textDim }}>Score</div>
                      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color: C.amber }}>{r1d.sustainability_score.toFixed(1)}</span>
                        <span style={{ color: C.textDim }}>→</span>
                        <span style={{ fontSize: 14, fontWeight: 700, color: C.primary }}>{r2d.sustainability_score.toFixed(1)}</span>
                        <DeltaBadge d={scoreDelta} higherIsBetter={true} />
                      </div>
                    </div>
                  </div>
                  <div style={{ padding: "12px 16px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    {[
                      ["Carbon (t CO₂)", (r1d.embodied_carbon/1000).toFixed(1), (r2d.embodied_carbon/1000).toFixed(1), carbonDelta, false],
                      ["Cost (₹/m²)", `₹${costPerM2(r1d)}/m²`, `₹${costPerM2(r2d)}/m²`, null, false],
                    ].map(([label, v1, v2, d, higherBetter]) => (
                      <div key={label} style={{ background: C.bg, borderRadius: 8, padding: "8px 10px", border: `1px solid ${C.border}` }}>
                        <Label>{label}</Label>
                        <div style={{ fontSize: 11, color: C.amber, fontWeight: 600 }}>{v1}</div>
                        <div style={{ fontSize: 11, color: C.primary, fontWeight: 600 }}>→ {v2}</div>
                        <DeltaBadge d={d} higherIsBetter={higherBetter} />
                      </div>
                    ))}
                  </div>
                </Card>
              );
            })}
          </div>

          <div style={{ marginTop: 16, fontSize: 11, color: C.textDim, fontStyle: "italic" }}>
            🔒 Run 1 baseline is fixed from your initial analysis and never changes. Each recalculation updates Run 2 only.
          </div>
        </>
      )}

      {/* Show if only baseline exists but no Run 2 yet */}
      {baselineResult && !trackerResult && (
        <Card style={{ textAlign: "center", padding: 48 }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>🔄</div>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>Run 1 Baseline Set</div>
          <div style={{ fontSize: 13, color: C.textDim, marginBottom: 16 }}>Change the materials above and click Recalculate to generate Run 2 for comparison.</div>
        </Card>
      )}
    </div>
  );
}

function CompliancePanel({ complianceInputs, updateCI, complianceResult, loadingCompliance, onCompliance }) {
  const STATUS_COLOR = { "COMPLIANT": C.primary, "MINOR VIOLATIONS": C.amber, "NON-COMPLIANT": C.red };
  const STATUS_ICON  = { "COMPLIANT": <CheckCircle2 size={22} color={C.primary} />, "MINOR VIOLATIONS": <AlertTriangle size={22} color={C.amber} />, "NON-COMPLIANT": <XCircle size={22} color={C.red} /> };
  return (
    <div>
      <SectionTitle sub="Check building design against KPBR 2019 setback rules and NBC Chapter 3 FAR, coverage, parking, and height requirements.">Compliance Checker</SectionTitle>
      <div style={{ background: `${C.amber}10`, border: `1px solid ${C.amber}30`, borderRadius: 8, padding: "10px 16px", marginBottom: 20, fontSize: 12, color: C.amber }}>
        Note: Setback values based on NBC 2016 defaults — pending confirmation of exact KPBR 2019 figures.
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 20 }}>
        <Card>
          <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 13, color: C.textMid }}>PLOT & BUILDING DIMENSIONS</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <InputField label="Land / Plot Area (m²)" value={complianceInputs.land_area} onChange={v => updateCI("land_area", v)} type="number" />
            <InputField label="Built-up Area per Floor (m²)" value={complianceInputs.built_up_area} onChange={v => updateCI("built_up_area", v)} type="number" />
            <InputField label="Number of Floors" value={complianceInputs.floors} onChange={v => updateCI("floors", v)} type="number" />
            <InputField label="Floor-to-Floor Height (m)" value={complianceInputs.floor_height} onChange={v => updateCI("floor_height", v)} type="number" />
            <InputField label="Parking Spaces Provided" value={complianceInputs.parking_spaces} onChange={v => updateCI("parking_spaces", v)} type="number" style={{ gridColumn: "span 2" }} />
          </div>
        </Card>
        <Card>
          <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 13, color: C.textMid }}>SETBACKS FROM BOUNDARY (metres)</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <InputField label="Front Setback (m)" value={complianceInputs.front_setback} onChange={v => updateCI("front_setback", v)} type="number" />
            <InputField label="Rear Setback (m)" value={complianceInputs.rear_setback} onChange={v => updateCI("rear_setback", v)} type="number" />
            <InputField label="Side Setback (m)" value={complianceInputs.side_setback} onChange={v => updateCI("side_setback", v)} type="number" />
          </div>
          <div style={{ marginTop: 20 }}>
            <Btn onClick={onCompliance} disabled={loadingCompliance || !complianceInputs.land_area} variant="accent">
              {loadingCompliance ? "Checking..." : "Run Compliance Check →"}
            </Btn>
          </div>
        </Card>
      </div>

      {complianceResult && (() => {
        const sc = STATUS_COLOR[complianceResult.status] || C.textMid;
        const si = STATUS_ICON[complianceResult.status] || "📋";
        const d  = complianceResult.derived;
        return (
          <div>
            <div style={{ background: `${sc}12`, border: `2px solid ${sc}50`, borderRadius: 12, padding: "18px 22px", marginBottom: 20, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                  <span style={{ fontSize: 22 }}>{si}</span>
                  <span style={{ fontWeight: 800, fontSize: 18, color: sc }}>{complianceResult.status}</span>
                </div>
                <div style={{ fontSize: 13, color: C.textMid }}>
                  {complianceResult.pass_count} of {complianceResult.total_rules} rules passed
                  {complianceResult.fail_count > 0 && <span style={{ color: C.red, marginLeft: 8 }}>— {complianceResult.fail_count} violation{complianceResult.fail_count > 1 ? "s" : ""} require attention</span>}
                </div>
              </div>
              <div style={{ display: "flex", gap: 20 }}>
                {[["FAR Achieved", d.far_achieved], ["Coverage", `${d.coverage_pct}%`], ["Total Built-up", `${d.total_built_up_area}m²`], ["Building Height", `${d.building_height_m}m`], ["Parking Required", d.required_parking]].map(([label, val]) => (
                  <div key={label} style={{ textAlign: "center" }}>
                    <div style={{ fontSize: 10, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.7, marginBottom: 2 }}>{label}</div>
                    <div style={{ fontSize: 15, fontWeight: 700 }}>{val}</div>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {complianceResult.rules.map(rule => (
                <Card key={rule.rule_id} style={{ padding: 0, overflow: "hidden", border: `1px solid ${rule.pass ? C.primary + "30" : C.red + "40"}` }}>
                  <div style={{ display: "flex", alignItems: "stretch" }}>
                    <div style={{ width: 5, flexShrink: 0, background: rule.pass ? C.primary : C.red }} />
                    <div style={{ flex: 1, padding: "14px 18px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: !rule.pass ? 10 : 0 }}>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                            <span style={{ display:"flex", alignItems:"center" }}>{rule.pass ? <CheckCircle2 size={16} color={C.primary} /> : <XCircle size={16} color={C.red} />}</span>
                            <span style={{ fontWeight: 700, fontSize: 14 }}>{rule.name}</span>
                            <span style={{ fontSize: 10, color: C.textDim, background: C.bg, border: `1px solid ${C.border}`, borderRadius: 4, padding: "1px 6px" }}>{rule.code}</span>
                          </div>
                          <div style={{ fontSize: 12, color: C.textMid }}>{rule.detail}</div>
                        </div>
                        <div style={{ textAlign: "right", flexShrink: 0, marginLeft: 16 }}>
                          <div style={{ fontSize: 11, color: C.textDim, marginBottom: 2 }}>Provided / Limit</div>
                          <div style={{ fontWeight: 700, fontSize: 13, color: rule.pass ? C.primary : C.red }}>{rule.value}</div>
                          <div style={{ fontSize: 11, color: C.textDim }}>{rule.limit}</div>
                        </div>
                      </div>
                      {!rule.pass && rule.suggestion && (
                        <div style={{ background: `${C.amber}10`, border: `1px solid ${C.amber}30`, borderRadius: 8, padding: "8px 12px", fontSize: 12, color: C.amber }}>
                          Fix: {rule.suggestion}
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
            <div style={{ marginTop: 16, fontSize: 11, color: C.textDim, fontStyle: "italic" }}>{complianceResult.data_note}</div>
          </div>
        );
      })()}
    </div>
  );
}

// Chatbot panel — outside App, stable component
function ChatbotPanel({ chatMessages, chatInput, setChatInput, loadingChat, onChat, onChatKey, editedParams, chatEndRef }) {
  const SUGGESTIONS = [
    "Why was AAC Blocks recommended for walls?",
    "What are the seismic risks for this project?",
    "Compare PEN Foundation vs conventional RCC",
    "How does the climate zone affect material choice?",
    "What CDISC materials reduce carbon the most?",
  ];
  return (
    <div>
      <SectionTitle sub="Ask anything about your project — materials, CDISC technology, compliance, or engineering trade-offs. Fully context-aware.">AI Engineering Assistant</SectionTitle>
      {!editedParams && (
        <div style={{ background: `${C.amber}10`, border: `1px solid ${C.amber}30`, borderRadius: 8, padding: "10px 16px", marginBottom: 16, fontSize: 12, color: C.amber }}>
          ⚠ Extract a project brief first for context-aware answers. You can still ask general CDISC questions.
        </div>
      )}
      <Card style={{ padding: 0, marginBottom: 16, overflow: "hidden" }}>
        <div style={{ padding: "12px 18px", borderBottom: `1px solid ${C.border}`, background: C.bg, display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: C.primary }} />
          <span style={{ fontSize: 12, fontWeight: 600, color: C.textMid }}>GreenBuild AI — CDISC Engineering Assistant</span>
          {editedParams && <Pill color={C.accent}>{editedParams.building_type} · {editedParams.location}</Pill>}
        </div>
        <div style={{ height: 420, overflowY: "auto", padding: "16px 18px", display: "flex", flexDirection: "column", gap: 12 }}>
          {chatMessages.length === 0 && (
            <div style={{ textAlign: "center", padding: "40px 20px", color: C.textDim }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>💬</div>
              <div style={{ fontSize: 14, marginBottom: 20 }}>Ask me anything about CDISC materials, seismic risks, carbon trade-offs, or your specific project.</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
                {SUGGESTIONS.map(s => (
                  <button key={s} onClick={() => setChatInput(s)}
                    style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: 20, padding: "6px 14px", fontSize: 11, color: C.textMid, cursor: "pointer", fontWeight: 500 }}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {chatMessages.map((msg, i) => (
            <div key={i} style={{ display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start" }}>
              <div style={{
                maxWidth: "75%", padding: "10px 14px",
                borderRadius: msg.role === "user" ? "12px 12px 2px 12px" : "12px 12px 12px 2px",
                background: msg.role === "user" ? C.accent : C.white,
                color: msg.role === "user" ? "#fff" : C.text,
                border: msg.role === "user" ? "none" : `1px solid ${C.border}`,
                fontSize: 13, lineHeight: 1.7, whiteSpace: "pre-wrap",
                boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
              }}>
                {msg.content}
              </div>
            </div>
          ))}
          {loadingChat && (
            <div style={{ display: "flex", justifyContent: "flex-start" }}>
              <div style={{ padding: "10px 16px", borderRadius: "12px 12px 12px 2px", background: C.white, border: `1px solid ${C.border}`, fontSize: 13, color: C.textDim }}>
                <span style={{ display: "inline-flex", gap: 4 }}>
                  {[0, 1, 2].map(i => <span key={i} style={{ width: 6, height: 6, borderRadius: "50%", background: C.textDim, display: "inline-block", animation: `pulse 1.2s ${i * 0.2}s infinite` }} />)}
                </span>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>
        <div style={{ padding: "12px 16px", borderTop: `1px solid ${C.border}`, display: "flex", gap: 10 }}>
          <textarea
            value={chatInput}
            onChange={e => setChatInput(e.target.value)}
            onKeyDown={onChatKey}
            placeholder="Ask about materials, seismic risks, carbon savings, CDISC specs... (Enter to send)"
            rows={2}
            style={{ flex: 1, padding: "8px 12px", borderRadius: 8, border: `1px solid ${C.border}`, fontSize: 13, color: C.text, background: C.white, outline: "none", resize: "none", fontFamily: "inherit", lineHeight: 1.5 }}
          />
          <Btn onClick={onChat} disabled={loadingChat || !chatInput.trim()} variant="accent" style={{ alignSelf: "flex-end", padding: "9px 18px" }}>
            {loadingChat ? "..." : "Send →"}
          </Btn>
        </div>
      </Card>
      {chatMessages.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {SUGGESTIONS.slice(0, 3).map(s => (
            <button key={s} onClick={() => setChatInput(s)}
              style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 20, padding: "5px 12px", fontSize: 11, color: C.textMid, cursor: "pointer" }}>
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ExportPanel({ options, onTechnical, onExecutive }) {
  return (
    <div>
      <SectionTitle sub="Download PDF reports for your team and stakeholders.">Export Reports</SectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        {[
          { title: "Technical Report", desc: "Full ML analysis, all 8 CDISC technology predictions grouped by component, engineering justification, component breakdown, compliance results. For structural engineers.", Icon: FileText, action: onTechnical, variant: "accent", bg: C.pastelBlue },
          { title: "Executive Summary", desc: "High-level CDISC recommendation, sustainability grade, carbon savings, component system overview, compliance status. For stakeholders.", Icon: BarChart2, action: onExecutive, variant: "primary", bg: C.pastelGreen },
        ].map(({ title, desc, Icon: I, action, variant, bg }) => (
          <Card key={title} style={{ display: "flex", flexDirection: "column", gap: 16, background: bg }}>
            <div style={{ width:52, height:52, borderRadius:14, background:C.white, display:"flex", alignItems:"center", justifyContent:"center", boxShadow:"0 1px 4px rgba(0,0,0,0.08)" }}><I size={26} color={C.primary} /></div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 6 }}>{title}</div>
              <div style={{ fontSize: 13, color: C.textMid, lineHeight: 1.7 }}>{desc}</div>
            </div>
            <Btn onClick={action} disabled={!options} variant={variant}>Download PDF →</Btn>
          </Card>
        ))}
      </div>
    </div>
  );
}


// ─────────────────────────────────────────────────────────────────────────────
// WORKFORCE PRODUCTIVITY PANEL
// ─────────────────────────────────────────────────────────────────────────────
// InputRow and RiskTag OUTSIDE SiteIQPanel — stable component identity prevents focus loss on each keystroke
const SiteInputRow = ({ label, field, unit, placeholder, hint, siteParams, updateSP }) => (
  <div>
    <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
      <label style={{ fontSize:11, fontWeight:600, color:C.textMid, textTransform:"uppercase", letterSpacing:0.5 }}>{label}</label>
      <span style={{ fontSize:10, color:C.textDim }}>{unit}</span>
    </div>
    <input
      type="number" value={siteParams[field]} onChange={e => updateSP(field, e.target.value)}
      placeholder={placeholder}
      style={{ width:"100%", boxSizing:"border-box", padding:"8px 10px", borderRadius:8, border:`1px solid ${siteParams[field] ? C.primary+"60" : C.border}`, fontSize:13, color:C.text, background: siteParams[field] ? `${C.primary}04` : C.white, outline:"none", fontFamily:"inherit" }}
    />
    {hint && <div style={{ fontSize:10, color:C.textDim, marginTop:3, fontStyle:"italic" }}>{hint}</div>}
  </div>
);

const RiskTag = ({ level }) => {
  const col = level==="critical"?C.red : level==="high"?C.red : level==="medium"?C.amber : C.primary;
  const lbl = level==="critical"?"CRITICAL" : level==="high"?"HIGH" : level==="medium"?"MODERATE":"LOW";
  return <span style={{ fontSize:9, fontWeight:800, color:col, background:`${col}15`, padding:"2px 7px", borderRadius:10, marginRight:6 }}>{lbl}</span>;
};

function SiteIQPanel({ editedParams, options, siteParams, updateSP, onNav, dxfResult, loadingDxf, onDxfUpload, loadingGeo, onFetchGeo }) {
  const [geoLoc, setGeoLoc] = useState(editedParams?.location || "");
  const [siteAiExpanded, setSiteAiExpanded] = useState(false);
  if (!editedParams) return <EmptyState Icon={Leaf} message="Extract a project brief first." action={() => onNav("brief")} actionLabel="Go to Brief →" />;

  return (
    <div>
      <SectionTitle sub="Auto-fetch soil and climate data by location, analyse DXF drawings for energy optimisation, and get site-specific material recommendations.">Site Intelligence</SectionTitle>

      {/* ── AUTO-FETCH SOIL + CLIMATE ─────────────────────────────────────── */}
      <Card style={{ marginBottom: 20, border: `1px solid ${C.primary}30`, background: `${C.primary}04` }}>
        <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>🌍 Auto-fetch Soil & Climate Data</div>
        <div style={{ fontSize: 12, color: C.textDim, marginBottom: 12 }}>Enter your project location — soil type, bearing capacity, rainfall, and temperature will be fetched automatically and pre-filled below.</div>
        <div style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
          <div style={{ flex: 1 }}>
            <InputField label="Project Location (city / district)" value={geoLoc} onChange={setGeoLoc} />
          </div>
          <Btn onClick={() => onFetchGeo(geoLoc)} disabled={loadingGeo || !geoLoc.trim()}>
            {loadingGeo ? "Fetching..." : "🔍 Fetch Data →"}
          </Btn>
        </div>
        {siteParams.annual_rainfall && (
          <div style={{ marginTop: 10, display: "flex", gap: 16, flexWrap: "wrap" }}>
            {[
              siteParams.annual_rainfall && `🌧 ${siteParams.annual_rainfall}mm/yr rainfall`,
              siteParams.avg_temp && `🌡 ${siteParams.avg_temp}°C avg temp`,
              editedParams.climate_zone && `${editedParams.climate_zone?.replace("_"," ")}`,
              siteParams.clay_pct && `Clay ${siteParams.clay_pct}%`,
              siteParams.bearing_capacity && `BC ${siteParams.bearing_capacity} kN/m²`,
              editedParams.soil_type && `soil_type} soil`,
            ].filter(Boolean).map(t => (
              <span key={t} style={{ fontSize: 11, fontWeight: 600, color: C.primary, background: `${C.primary}10`, padding: "3px 10px", borderRadius: 20 }}>{t}</span>
            ))}
          </div>
        )}
      </Card>

      {/* ── DXF UPLOAD ───────────────────────────────────────────────────────── */}
      <Card style={{ marginBottom: 20, border: `1px solid ${C.accent}30`, background: `${C.accent}04` }}>
        <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>📐 DXF Building Plan Analysis</div>
        <div style={{ fontSize: 12, color: C.textDim, marginBottom: 12 }}>Upload your building plan as a DXF file. The system will extract room dimensions, openings, wall area, and run thermal/energy optimisation analysis.</div>
        <label style={{ display: "inline-block", padding: "8px 18px", borderRadius: 8, background: loadingDxf ? C.border : C.accent, color: C.white, fontSize: 12, fontWeight: 700, cursor: loadingDxf ? "default" : "pointer" }}>
          {loadingDxf ? "Analysing..." : "📂 Upload DXF File"}
          <input type="file" accept=".dxf" style={{ display: "none" }}
            onChange={e => e.target.files?.[0] && onDxfUpload(e.target.files[0])} disabled={loadingDxf} />
        </label>
        <span style={{ fontSize: 11, color: C.textDim, marginLeft: 12 }}>Accepts .dxf format (AutoCAD export)</span>

        {dxfResult && !dxfResult.error && (
          <div style={{ marginTop: 16 }}>
            {/* Geometry summary */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10, marginBottom: 14 }}>
              {[
                ["Floor Area", `${dxfResult.geometry.floor_area_m2} m²`, "—"],
                ["Footprint", `${dxfResult.geometry.width_m}m × ${dxfResult.geometry.height_m}m`, "—"],
                ["Wall Area", `${dxfResult.geometry.gross_wall_area} m²`, "—"],
                ["Slab Thickness", `${dxfResult.geometry.slab_thickness_cm}cm`, "—"],
              ].map(([l,v,ic]) => (
                <div key={l} style={{ background: C.white, borderRadius: 8, padding: "10px 12px", border: `1px solid ${C.border}` }}>
                  <div style={{ fontSize: 18, marginBottom: 4 }}>{ic}</div>
                  <div style={{ fontSize: 9, fontWeight: 700, color: C.textDim, textTransform: "uppercase" }}>{l}</div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{v}</div>
                </div>
              ))}
            </div>

            {/* Rooms */}
            {dxfResult.rooms?.length > 0 && (
              <div style={{ marginBottom: 14 }}>
                <Label>Rooms Detected</Label>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
                  {dxfResult.rooms.map((r,i) => (
                    <div key={i} style={{ padding: "6px 12px", borderRadius: 20, background: `${C.primary}10`, border: `1px solid ${C.primary}30`, fontSize: 11, fontWeight: 600, color: C.primary }}>
                      {r.name} {r.area_m2 ? `— ${r.area_m2}m²` : ""}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Openings + WWR */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
              <div style={{ background: C.white, borderRadius: 8, padding: 14, border: `1px solid ${C.border}` }}>
                <Label>Openings Summary</Label>
                <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8, fontSize: 12 }}>
                  {[
                    ["Doors",      dxfResult.openings.doors.length,      `${dxfResult.openings.door_area_m2}m²`],
                    ["Windows",    dxfResult.openings.windows.length,    `${dxfResult.openings.window_area_m2}m²`],
                    ["Ventilators",dxfResult.openings.ventilators.length,`${dxfResult.openings.vent_area_m2}m²`],
                  ].map(([l,n,a]) => (
                    <div key={l} style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: C.textMid }}>{l}: <strong>{n}</strong></span>
                      <span style={{ color: C.textDim }}>{a}</span>
                    </div>
                  ))}
                  <div style={{ borderTop: `1px solid ${C.border}`, paddingTop: 6, marginTop: 2, display: "flex", justifyContent: "space-between" }}>
                    <span style={{ fontWeight: 700 }}>Window-Wall Ratio</span>
                    <span style={{ fontWeight: 700, color: dxfResult.openings.wwr_pct < 15 ? C.red : dxfResult.openings.wwr_pct < 40 ? C.primary : C.amber }}>
                      {dxfResult.openings.wwr_pct}%
                    </span>
                  </div>
                </div>
              </div>

              <div style={{ background: C.white, borderRadius: 8, padding: 14, border: `1px solid ${C.border}` }}>
                <Label>Thermal Analysis</Label>
                <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8, fontSize: 12 }}>
                  {[
                    ["Baseline Cooling Load", `${dxfResult.thermal.cooling_load_baseline_W.toLocaleString()} W`],
                    ["With Insulation",        `${dxfResult.thermal.cooling_load_insulated_W.toLocaleString()} W`],
                    ["Potential Reduction",    `${dxfResult.thermal.cooling_reduction_pct}%`],
                    ["Thermal Mass",           `${(dxfResult.thermal.thermal_mass_kJ/1000).toFixed(0)} MJ`],
                  ].map(([l,v]) => (
                    <div key={l} style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: C.textMid }}>{l}</span>
                      <strong style={{ color: l.includes("Reduction") ? C.primary : C.text }}>{v}</strong>
                    </div>
                  ))}
                  <div style={{ marginTop: 4, padding: "6px 8px", borderRadius: 6, background: `${C.accent}10`, fontSize: 11, color: C.accent, fontWeight: 600 }}>
                    {dxfResult.thermal.vent_status}
                  </div>
                </div>
              </div>
            </div>

            {/* AI Recommendations */}
            {dxfResult.ai_recommendations && (() => {
              const lines = dxfResult.ai_recommendations.trim().split("\n").filter(Boolean);
              return (
                <div style={{ background:`${C.primary}06`, borderRadius:8, padding:14, border:`1px solid ${C.primary}20` }}>
                  <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom: siteAiExpanded ? 10 : 0 }}>
                    <div style={{ display:"flex", alignItems:"center", gap:8 }}><BrainCircuit size={14} color={C.primary} /><Label style={{ margin:0 }}>AI Energy Optimisation Recommendations</Label></div>
                    <button onClick={() => setSiteAiExpanded(e => !e)} style={{ background:"none", border:`1px solid ${C.primary}30`, borderRadius:6, padding:"2px 8px", fontSize:11, color:C.primary, cursor:"pointer", fontWeight:600 }}>
                      {siteAiExpanded ? "▲" : `${lines.length} points ▼`}
                    </button>
                  </div>
                  {siteAiExpanded && <div style={{ marginTop:10, fontSize:13, color:C.textMid, lineHeight:1.8, whiteSpace:"pre-wrap" }}>{dxfResult.ai_recommendations}</div>}
                  {!siteAiExpanded && <div style={{ fontSize:13, color:C.textMid, lineHeight:1.8 }}>{lines[0]}</div>}
                </div>
              );
            })()}

            {dxfResult.specs_found?.length > 0 && (
              <div style={{ marginTop: 12 }}>
                <Label>Specifications Found in Drawing</Label>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
                  {dxfResult.specs_found.map((s,i) => (
                    <span key={i} style={{ fontSize: 10, padding: "3px 10px", borderRadius: 20, background: C.bg, border: `1px solid ${C.border}`, color: C.textMid }}>{s.substring(0,40)}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        {dxfResult?.error && (
          <div style={{ marginTop: 12, color: C.red, fontSize: 12 }}>{dxfResult.error}</div>
        )}
      </Card>

      {/* ── EXISTING SITE IQ CONTENT BELOW ────────────────────────────────── */}
      <SiteIQContent editedParams={editedParams} options={options} siteParams={siteParams} updateSP={updateSP} onNav={onNav} />
    </div>
  );
}

// Extracted existing SiteIQ soil/climate/workforce content
function SiteIQContent({ editedParams, options, siteParams, updateSP, onNav, activeSection }) {

  // ── Parse inputs ──────────────────────────────────────────────────────────
  const mc   = parseFloat(siteParams.moisture_content) || null;  // %
  const bc   = parseFloat(siteParams.bearing_capacity) || null;  // kN/m²
  const clay = parseFloat(siteParams.clay_pct)         || null;  // %
  const sand = parseFloat(siteParams.sand_pct)         || null;  // %
  const pi   = parseFloat(siteParams.plasticity_index) || null;  // dimensionless
  const rain = parseFloat(siteParams.annual_rainfall)  || null;  // mm/yr
  const avgt = parseFloat(siteParams.avg_temp)         || null;  // °C
  const pkt  = parseFloat(siteParams.peak_temp)        || null;  // °C

  // Required fields to run analysis
  const soilReady    = bc != null && pi != null;
  const climateReady = rain != null && avgt != null;
  const allReady     = soilReady && climateReady;

  // ── Workforce calc (always available once editedParams exists) ────────────
  const inputWorkers = Number(editedParams.workers) || 20;
  const floors       = Number(editedParams.floors)  || 1;
  const area         = Number(editedParams.area)    || 1000;
  const duration     = Number(editedParams.duration)|| 365;
  const totalArea    = area * floors;
  const SPEED_MULT   = { pen_foundation:1.40, lsg_frames:1.60, pcb_walls:1.50, aac_blocks:1.30, fly_ash_bricks:1.10, cseb_blocks:1.00, hempcrete:0.95, ferrocement:1.20, bamboo_frame:1.40, timber_frame:1.30, rammed_earth_found:1.00, stone_rubble_found:0.85, stabilised_mud:0.90, bamboo_roof:1.30, clay_tiles:1.10, conventional_brick:1.00 };
  const PROD_CONV    = 2.5;
  const labourRate   = 800;
  const overhead     = 1.15;
  const cdiscOpts    = options ? options.filter(o => o.is_cdisc && o.sustainability_score >= 55) : [];
  const avgMult      = cdiscOpts.length > 0 ? cdiscOpts.reduce((s,o) => s+(SPEED_MULT[o.material]||1.1),0)/cdiscOpts.length : 1.2;
  const optWorkers   = Math.max(3, Math.min(Math.ceil(totalArea/(duration*PROD_CONV*avgMult)), 200));
  const convDays     = Math.round(totalArea/(inputWorkers*PROD_CONV));
  const cdiscDays    = Math.round(totalArea/(optWorkers*PROD_CONV*avgMult));
  const daysSaved    = convDays - cdiscDays;
  const labourSaving = Math.round(daysSaved*optWorkers*labourRate*overhead);
  const workerDiff   = inputWorkers - optWorkers;
  const isOver       = workerDiff >  3;
  const isUnder      = workerDiff < -3;

  // ── SOIL ENGINEERING THRESHOLDS ───────────────────────────────────────────
  // Only computed when soilReady
  const soilAnalysis = soilReady ? (() => {
    const risks = [];
    const recommendations = [];
    const avoidMaterials  = [];
    const favourMaterials = [];

    // Bearing capacity classification
    let bcClass, bcColor, foundationType;
    if (bc < 75) {
      bcClass = "Very Soft / Poor"; bcColor = C.red;
      foundationType = "Piled Raft — mandatory";
      risks.push({ level: "critical", msg: `Bearing capacity ${bc} kN/m² is critically low — shallow foundations will fail. Pile or raft foundation mandatory.` });
      recommendations.push("Piled raft or deep pile foundation — min 6–8m depth");
      recommendations.push("Geotechnical investigation mandatory before design");
      favourMaterials.push("pen_foundation");
    } else if (bc < 150) {
      bcClass = "Soft — Low capacity"; bcColor = C.red;
      foundationType = "Raft or deep strip footing";
      risks.push({ level: "high", msg: `Bearing capacity ${bc} kN/m² is low — raft foundation or pile required.` });
      recommendations.push("Raft slab — distribute load over maximum area");
      recommendations.push("PEN Foundation preferred — lightweight, reduces imposed load");
      favourMaterials.push("pen_foundation", "rammed_earth_found");
    } else if (bc < 300) {
      bcClass = "Moderate"; bcColor = C.amber;
      foundationType = "Strip footing or raft";
      recommendations.push("Standard strip footing suitable — check settlement");
      favourMaterials.push("pen_foundation", "rammed_earth_found");
    } else {
      bcClass = "Good — High capacity"; bcColor = C.primary;
      foundationType = "Strip footing — standard";
      recommendations.push("All foundation types suitable");
      favourMaterials.push("pen_foundation", "stone_rubble_found", "rammed_earth_found");
    }

    // Plasticity Index classification (Atterberg limits)
    let piClass, shrinkSwell;
    if (pi < 7) {
      piClass = "Non-plastic / Low plasticity"; shrinkSwell = "Negligible";
      recommendations.push("Low plasticity — minimal shrink-swell movement. CSEB blocks suitable.");
    } else if (pi < 17) {
      piClass = "Medium plasticity"; shrinkSwell = "Moderate";
      risks.push({ level: "medium", msg: `PI ${pi} — moderate plasticity. Allow for 10–20mm differential movement in foundation design.` });
      recommendations.push("Flexible DPC membrane at all slab-wall junctions");
    } else if (pi < 35) {
      piClass = "High plasticity"; shrinkSwell = "High";
      risks.push({ level: "high", msg: `PI ${pi} — high plasticity clay. Significant shrink-swell cycles expected. Avoid CSEB at ground level.` });
      avoidMaterials.push({ key: "cseb_blocks", reason: "High PI clay causes CSEB base erosion and block cracking under shrink-swell cycles" });
      avoidMaterials.push({ key: "stabilised_mud", reason: "Stabilised mud blocks are vulnerable to high-plasticity clay movement" });
      recommendations.push("Lime stabilisation of sub-base before any ground-bearing slab");
      recommendations.push("Min 450mm hardcore layer under all slabs");
      recommendations.push("Flexible sealants at all ground-floor wall junctions");
    } else {
      piClass = "Very High plasticity"; shrinkSwell = "Very High — critical";
      risks.push({ level: "critical", msg: `PI ${pi} — very high plasticity. Extreme shrink-swell. Lightweight superstructure mandatory to reduce differential settlement damage.` });
      avoidMaterials.push({ key: "cseb_blocks", reason: "Will crack and fail under extreme shrink-swell of PI > 35 clay" });
      avoidMaterials.push({ key: "stabilised_mud", reason: "Not suitable — very high plasticity clay incompatible with earth blocks" });
      avoidMaterials.push({ key: "conventional_brick", reason: "Heavy conventional masonry amplifies differential settlement damage" });
      favourMaterials.push("lsg_frames", "aac_blocks", "pcb_walls");
      recommendations.push("Lightweight CDISC framing strongly recommended — LSG + AAC minimises dead load");
      recommendations.push("Continuous reinforced raft slab — no strip footings");
      recommendations.push("Geotechnical engineer sign-off mandatory");
    }

    // Moisture content
    if (mc != null) {
      if (mc > 30) {
        risks.push({ level: "high", msg: `Moisture content ${mc}% is very high — waterlogged or near-saturated soil. Drainage works required before construction.` });
        recommendations.push("Install French drains or perimeter drainage before construction");
        recommendations.push("Waterproofing membrane on all below-grade surfaces — BS 8102 Grade 3");
        avoidMaterials.push({ key: "hempcrete", reason: "Hempcrete is moisture-sensitive — high moisture content soil risks capillary ingress at base" });
      } else if (mc > 20) {
        risks.push({ level: "medium", msg: `Moisture content ${mc}% is elevated — ensure adequate drainage and DPC.` });
        recommendations.push("DPC membrane and cavity drainage at all ground-floor interfaces");
      }
    }

    // Clay/Sand mix
    if (clay != null && clay > 50) {
      risks.push({ level: "medium", msg: `${clay}% clay content — high clay fraction. Combined with PI ${pi || "?"}, shrink-swell movement risk is elevated.` });
      if (pi != null && pi > 17) {
        avoidMaterials.push({ key: "rammed_earth_found", reason: `High clay (${clay}%) + PI ${pi} — rammed earth foundation may be unstable under wet/dry cycles` });
      }
    }
    if (sand != null && sand > 70) {
      risks.push({ level: "medium", msg: `${sand}% sand content — loose sandy soil. Check for liquefaction risk if seismic zone III+.` });
      recommendations.push("Compact to 95% Proctor density before any foundation work");
    }

    const overallRisk = risks.some(r => r.level === "critical") ? "Critical"
      : risks.some(r => r.level === "high") ? "High"
      : risks.some(r => r.level === "medium") ? "Moderate" : "Low";
    const overallRiskColor = overallRisk === "Critical" ? C.red : overallRisk === "High" ? C.red : overallRisk === "Moderate" ? C.amber : C.primary;

    return { risks, recommendations, avoidMaterials, favourMaterials, bcClass, bcColor, foundationType, piClass, shrinkSwell, overallRisk, overallRiskColor };
  })() : null;

  // ── CLIMATE ENGINEERING THRESHOLDS ────────────────────────────────────────
  const climateAnalysis = climateReady ? (() => {
    const risks   = [];
    const recommendations = [];
    const avoidMaterials  = [];
    const favourMaterials = [];

    // Rainfall classification
    let rainClass, rainColor, monsoonRisk;
    if (rain > 3000) {
      rainClass = "Very High — Heavy Monsoon"; rainColor = C.red; monsoonRisk = "Critical";
      risks.push({ level: "high", msg: `Annual rainfall ${rain}mm — extremely high. All materials must have waterproofing. Hempcrete not recommended.` });
      avoidMaterials.push({ key: "hempcrete",      reason: `Rainfall ${rain}mm — hempcrete saturates and loses structural integrity in sustained heavy rain` });
      avoidMaterials.push({ key: "stabilised_mud", reason: `Rainfall ${rain}mm — stabilised mud blocks dissolve under persistent monsoon exposure` });
      avoidMaterials.push({ key: "cseb_blocks",    reason: `Rainfall ${rain}mm — CSEB blocks require full waterproofing and raised plinth (min 600mm) to survive` });
      recommendations.push("Raised plinth minimum 600mm above ground level — mandatory");
      recommendations.push("Roof overhangs minimum 900mm all sides");
      recommendations.push("All external walls need waterproofing render coat");
      favourMaterials.push("pcb_walls", "aac_blocks", "ferrocement", "bamboo_roof");
    } else if (rain > 1500) {
      rainClass = "High — Seasonal Monsoon"; rainColor = C.amber; monsoonRisk = "High";
      risks.push({ level: "medium", msg: `Annual rainfall ${rain}mm — high monsoon exposure. DPC and waterproofing mandatory.` });
      avoidMaterials.push({ key: "stabilised_mud", reason: `Rainfall ${rain}mm — stabilised mud vulnerable to sustained seasonal wetting without specialist waterproofing` });
      recommendations.push("DPC at all ground-floor interfaces");
      recommendations.push("Roof overhangs 600–900mm recommended");
      recommendations.push("CSEB blocks need waterproofing render — plain face not acceptable");
      favourMaterials.push("aac_blocks", "pcb_walls", "ferrocement");
    } else if (rain > 600) {
      rainClass = "Moderate"; rainColor = C.primary; monsoonRisk = "Low";
      recommendations.push("Standard waterproofing details sufficient");
      favourMaterials.push("aac_blocks", "fly_ash_bricks", "clay_tiles");
    } else {
      rainClass = "Low — Arid / Semi-arid"; rainColor = C.accent; monsoonRisk = "Negligible";
      recommendations.push("Focus on dust infiltration management rather than waterproofing");
      recommendations.push("Rammed earth and CSEB highly suitable in low-rainfall conditions");
      favourMaterials.push("rammed_earth_found", "cseb_blocks", "stabilised_mud", "fly_ash_bricks", "clay_tiles");
    }

    // Temperature classification
    let tempClass, coolingLoad, insulation;
    if (avgt > 30) {
      tempClass = "Very Hot"; coolingLoad = "Extreme"; insulation = "Roof insulation critical — 70% of heat gain via roof";
      risks.push({ level: "medium", msg: `Average temperature ${avgt}°C — extreme heat. High thermal mass or high insulation walls mandatory to reduce AC load.` });
      recommendations.push("AAC blocks (200mm) — R2.5 thermal resistance, cuts AC load 30–40%");
      recommendations.push("Ferrocement roof with reflective coating — reduces surface temp by 15–20°C vs RCC");
      recommendations.push("Cross-ventilation layout — all habitable rooms must have openings on 2 sides");
      favourMaterials.push("aac_blocks", "hempcrete", "ferrocement", "bamboo_roof");
    } else if (avgt > 22) {
      tempClass = "Warm / Tropical"; coolingLoad = "High"; insulation = "Moderate insulation with good ventilation";
      recommendations.push("Light-coloured external finishes — reduces solar absorption");
      recommendations.push("AAC or fly ash bricks provide adequate thermal buffer");
      favourMaterials.push("aac_blocks", "fly_ash_bricks", "ferrocement");
    } else if (avgt > 12) {
      tempClass = "Temperate"; coolingLoad = "Moderate"; insulation = "Balanced insulation — heating and cooling";
      favourMaterials.push("aac_blocks", "timber_frame", "bamboo_frame", "clay_tiles");
    } else {
      tempClass = "Cold"; coolingLoad = "Low"; insulation = "Maximum insulation — heating dominant";
      risks.push({ level: "medium", msg: `Average temperature ${avgt}°C — cold climate. Hempcrete provides highest insulation. Freeze-thaw detailing required.` });
      avoidMaterials.push({ key: "rammed_earth_found", reason: "Freeze-thaw cycles damage rammed earth in cold climates" });
      favourMaterials.push("hempcrete", "timber_frame", "bamboo_frame", "aac_blocks");
    }

    // Peak temperature thermal stress
    if (pkt != null && pkt > 42) {
      risks.push({ level: "medium", msg: `Peak temperature ${pkt}°C — extreme thermal stress on structure. Expansion joints and heat-resistant fixings required.` });
      recommendations.push("Expansion joints at max 15m intervals in all masonry walls");
      recommendations.push("Heat-resistant sealants and EPDM gaskets at all openings");
    }

    // Combined hot + high rain = hot humid
    const hvacSaving = avgt > 28 && rain > 1500 ? "35–45% AC energy reduction with CDISC wall+roof combo"
      : avgt > 22 ? "20–35% HVAC saving with CDISC materials"
      : "15–25% heating/cooling saving with CDISC insulating materials";

    const overallRisk = risks.some(r => r.level === "high") ? "High" : risks.some(r => r.level === "medium") ? "Moderate" : "Low";
    const overallRiskColor = overallRisk === "High" ? C.red : overallRisk === "Moderate" ? C.amber : C.primary;

    return { risks, recommendations, avoidMaterials, favourMaterials, rainClass, rainColor, monsoonRisk, tempClass, coolingLoad, insulation, hvacSaving, overallRisk, overallRiskColor };
  })() : null;

  // All avoid/favour keys for AnalysisPanel highlighting (passed via context — used here for local display)
  const allFavour = new Set([...(soilAnalysis?.favourMaterials||[]), ...(climateAnalysis?.favourMaterials||[])]);
  const allAvoid  = new Set([...(soilAnalysis?.avoidMaterials||[]).map(a=>a.key), ...(climateAnalysis?.avoidMaterials||[]).map(a=>a.key)]);

  return (
    <div>
      {!activeSection && (
        <SectionTitle sub="Enter geotechnical and meteorological parameters — extracted from brief where available, or fill manually.">
          Site Intelligence Engine
        </SectionTitle>
      )}

      {/* ── SOIL section ── */}
      {(!activeSection || activeSection === "soil") && (
        <div style={{ marginBottom: 24 }}>
          <Card style={{ border: soilReady ? `1px solid ${C.primary}40` : `1px solid ${C.border}`, marginBottom: 16 }}>
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:16 }}>
              <Mountain size={20} color={C.primary} />
              <div style={{ fontWeight:700, fontSize:14 }}>Soil / Geotechnical Parameters</div>
              {soilReady
                ? <span style={{ fontSize:10, fontWeight:700, color:C.primary, background:`${C.primary}15`, padding:"2px 8px", borderRadius:10 }}>Ready</span>
                : <span style={{ fontSize:10, fontWeight:700, color:C.amber,   background:`${C.amber}15`,   padding:"2px 8px", borderRadius:10 }}>Bearing capacity + PI required</span>}
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
              <SiteInputRow siteParams={siteParams} updateSP={updateSP} label="Bearing Capacity *" field="bearing_capacity" unit="kN/m²" placeholder="e.g. 120" hint="Required — foundation type derived from this" />
              <SiteInputRow siteParams={siteParams} updateSP={updateSP} label="Plasticity Index *"  field="plasticity_index" unit="—"    placeholder="e.g. 18"  hint="Required — shrink-swell risk from this" />
              <SiteInputRow siteParams={siteParams} updateSP={updateSP} label="Moisture Content"    field="moisture_content" unit="%"     placeholder="e.g. 22"  hint="Optional — waterlogging risk" />
              <SiteInputRow siteParams={siteParams} updateSP={updateSP} label="Clay Content"        field="clay_pct"         unit="%"     placeholder="e.g. 45"  hint="Optional — with sand %" />
              <SiteInputRow siteParams={siteParams} updateSP={updateSP} label="Sand Content"        field="sand_pct"         unit="%"     placeholder="e.g. 35"  hint="Optional — liquefaction check" />
            </div>
          </Card>
          {!soilReady && activeSection === "soil" && (
            <Card style={{ textAlign:"center", padding:32, border:`1.5px dashed ${C.amber}50`, background:`${C.amber}04` }}>
              <div style={{ display:"flex", justifyContent:"center", marginBottom:8 }}><Lock size={28} color={C.amber} /></div>
              <div style={{ fontWeight:700, marginBottom:6 }}>Fill Bearing Capacity + Plasticity Index to unlock soil analysis</div>
              <div style={{ fontSize:12, color:C.textDim }}>Or use Auto-fetch in Parameters → Basic tab to fill automatically from location.</div>
            </Card>
          )}
          {soilReady && activeSection === "soil" && soilAnalysis && (
            <SoilAnalysisResults soilAnalysis={soilAnalysis} bc={bc} pi={pi} mc={mc} clay={clay} sand={sand} />
          )}
        </div>
      )}

      {/* ── CLIMATE section ── */}
      {(!activeSection || activeSection === "climate") && (
        <div style={{ marginBottom: 24 }}>
          <Card style={{ border: climateReady ? `1px solid ${C.primary}40` : `1px solid ${C.border}`, marginBottom: 16 }}>
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:16 }}>
              <span style={{ fontSize:20 }}></span>
              <div style={{ fontWeight:700, fontSize:14 }}>Climate / Meteorological Parameters</div>
              {climateReady
                ? <span style={{ fontSize:10, fontWeight:700, color:C.primary, background:`${C.primary}15`, padding:"2px 8px", borderRadius:10 }}>Ready</span>
                : <span style={{ fontSize:10, fontWeight:700, color:C.amber,   background:`${C.amber}15`,   padding:"2px 8px", borderRadius:10 }}>Rainfall + avg temp required</span>}
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
              <SiteInputRow siteParams={siteParams} updateSP={updateSP} label="Annual Rainfall *" field="annual_rainfall" unit="mm/yr" placeholder="e.g. 2800" hint="Required" />
              <SiteInputRow siteParams={siteParams} updateSP={updateSP} label="Avg Temperature *" field="avg_temp"        unit="°C"    placeholder="e.g. 28"   hint="Required" />
              <SiteInputRow siteParams={siteParams} updateSP={updateSP} label="Peak Temperature"  field="peak_temp"       unit="°C"    placeholder="e.g. 38"   hint="Optional" />
            </div>
            <div style={{ marginTop:12, padding:"10px 12px", background:`${C.accent}06`, borderRadius:8, border:`1px solid ${C.accent}20`, fontSize:11, color:C.textDim }}>
              💡 Use Auto-fetch in Parameters → Basic tab to fill from location automatically.
            </div>
          </Card>
          {!climateReady && activeSection === "climate" && (
            <Card style={{ textAlign:"center", padding:32, border:`1.5px dashed ${C.amber}50`, background:`${C.amber}04` }}>
              <div style={{ display:"flex", justifyContent:"center", marginBottom:8 }}><Lock size={28} color={C.amber} /></div>
              <div style={{ fontWeight:700, marginBottom:6 }}>Fill Annual Rainfall + Avg Temperature to unlock climate analysis</div>
            </Card>
          )}
          {climateReady && activeSection === "climate" && climateAnalysis && (
            <ClimateAnalysisResults climateAnalysis={climateAnalysis} rain={rain} avgt={avgt} pkt={pkt} />
          )}
        </div>
      )}

      {/* ── WORKFORCE section ── */}
      {(!activeSection || activeSection === "workforce") && (
        <WorkforceResults inputWorkers={inputWorkers} optWorkers={optWorkers} convDays={convDays}
          cdiscDays={cdiscDays} daysSaved={daysSaved} labourSaving={labourSaving}
          workerDiff={workerDiff} isOver={isOver} isUnder={isUnder} avgMult={avgMult}
          duration={duration} totalArea={totalArea} labourRate={labourRate} />
      )}

      {/* Full combined analysis when no activeSection (legacy SiteIQPanel view) */}
      {!activeSection && allReady && soilAnalysis && climateAnalysis && (
        <>
          <SoilAnalysisResults soilAnalysis={soilAnalysis} bc={bc} pi={pi} mc={mc} clay={clay} sand={sand} />
          <div style={{ height:20 }} />
          <ClimateAnalysisResults climateAnalysis={climateAnalysis} rain={rain} avgt={avgt} pkt={pkt} />
        </>
      )}
      {!activeSection && !allReady && (
        <Card style={{ textAlign:"center", padding:40, border:`1.5px dashed ${C.amber}50`, background:`${C.amber}04` }}>
          <div style={{ display:"flex", justifyContent:"center", marginBottom:12 }}><Lock size={32} color={C.amber} /></div>
          <div style={{ fontWeight:700, fontSize:15, marginBottom:8 }}>Analysis Blocked</div>
          <div style={{ fontSize:13, color:C.textMid, lineHeight:1.7 }}>
            {!soilReady    && <span style={{ color:C.red, display:"block" }}>Missing: Bearing Capacity + Plasticity Index</span>}
            {!climateReady && <span style={{ color:C.red, display:"block" }}>Missing: Annual Rainfall + Avg Temperature</span>}
          </div>
        </Card>
      )}
    </div>
  );
}


// ── Soil results sub-component ────────────────────────────────────────────────
function SoilAnalysisResults({ soilAnalysis, bc, pi, mc, clay, sand }) {
  if (!soilAnalysis) return null;
  return (
    <Card>
      <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:14 }}>
        <Mountain size={18} color={C.primary} />
        <div style={{ fontWeight:700, fontSize:14 }}>Soil Analysis Results</div>
        <span style={{ background:soilAnalysis.overallRiskColor, color:"#fff", fontSize:9, fontWeight:700, padding:"2px 7px", borderRadius:20 }}>{soilAnalysis.overallRisk}</span>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:14 }}>
        {[
          ["Bearing Capacity", `${bc} kN/m²`, soilAnalysis.bcColor],
          ["Foundation Required", soilAnalysis.foundationType, soilAnalysis.bcColor],
          ["Plasticity Index", `${pi} — ${soilAnalysis.piClass}`, pi>17?C.red:pi>7?C.amber:C.primary],
          ["Shrink-Swell Risk", soilAnalysis.shrinkSwell, pi>17?C.red:pi>7?C.amber:C.primary],
          ...(mc != null ? [["Moisture Content", `${mc}%`, mc>30?C.red:mc>20?C.amber:C.primary]] : []),
          ...(clay != null ? [["Clay / Sand", `${clay}% / ${sand||"?"}%`, clay>50?C.amber:C.primary]] : []),
        ].map(([k,v,c]) => (
          <div key={k} style={{ background:C.bg, borderRadius:8, padding:"8px 10px", border:`1px solid ${C.border}` }}>
            <Label>{k}</Label><div style={{ fontSize:12, fontWeight:600, color:c, lineHeight:1.4 }}>{v}</div>
          </div>
        ))}
      </div>
      {soilAnalysis.risks.length > 0 && (
        <div style={{ marginBottom:14 }}>
          <Label>Risk Flags</Label>
          {soilAnalysis.risks.map((r,i) => (
            <div key={i} style={{ display:"flex", alignItems:"flex-start", gap:6, marginTop:8, padding:"8px 10px", borderRadius:8, background:`${r.level==="critical"?C.red:r.level==="high"?C.red:C.amber}06`, border:`1px solid ${r.level==="critical"?C.red:r.level==="high"?C.red:C.amber}25` }}>
              <RiskTag level={r.level} /><span style={{ fontSize:11, color:C.textMid, lineHeight:1.5 }}>{r.msg}</span>
            </div>
          ))}
        </div>
      )}
      {soilAnalysis.avoidMaterials.length > 0 && (
        <div style={{ marginBottom:14 }}>
          <Label>Avoid — Soil Incompatible</Label>
          {soilAnalysis.avoidMaterials.map((a,i) => (
            <div key={i} style={{ display:"flex", gap:8, marginTop:6, padding:"7px 10px", background:`${C.red}06`, border:`1px solid ${C.red}20`, borderRadius:7, fontSize:11 }}>
              <span style={{ display:"flex", alignItems:"center", flexShrink:0 }}><XCircle size={14} color={C.red} /></span>
              <div><strong style={{ color:C.red }}>{CDISC_MATERIALS.find(m=>m.key===a.key)?.label||a.key}</strong><br/><span style={{ color:C.textMid }}>{a.reason}</span></div>
            </div>
          ))}
        </div>
      )}
      <Label>Engineering Recommendations</Label>
      {soilAnalysis.recommendations.map((r,i) => (
        <div key={i} style={{ display:"flex", gap:8, padding:"5px 0", borderBottom:i<soilAnalysis.recommendations.length-1?`1px solid ${C.border}`:"none", fontSize:11, color:C.textMid }}>
          <span style={{ color:C.primary, fontWeight:700, flexShrink:0 }}>›</span>{r}
        </div>
      ))}
    </Card>
  );
}

// ── Climate results sub-component ─────────────────────────────────────────────
function ClimateAnalysisResults({ climateAnalysis, rain, avgt, pkt }) {
  if (!climateAnalysis) return null;
  return (
    <Card>
      <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:14 }}>
        <span style={{ fontSize:18 }}></span>
        <div style={{ fontWeight:700, fontSize:14 }}>Climate Analysis Results</div>
        <span style={{ background:climateAnalysis.overallRiskColor, color:"#fff", fontSize:9, fontWeight:700, padding:"2px 7px", borderRadius:20 }}>{climateAnalysis.overallRisk}</span>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:14 }}>
        {[
          ["Annual Rainfall", `${rain}mm — ${climateAnalysis.rainClass}`, climateAnalysis.rainColor],
          ["Monsoon Risk", climateAnalysis.monsoonRisk, climateAnalysis.rainColor],
          ["Avg Temperature", `${avgt}°C — ${climateAnalysis.tempClass}`, avgt>30?C.red:avgt>22?C.amber:C.primary],
          ["Cooling Load", climateAnalysis.coolingLoad, avgt>30?C.red:avgt>22?C.amber:C.primary],
          ...(pkt!=null?[["Peak Temperature",`${pkt}°C`,pkt>42?C.red:C.amber]]:[]),
          ["Insulation Strategy", climateAnalysis.insulation, C.accent],
        ].map(([k,v,c]) => (
          <div key={k} style={{ background:C.bg, borderRadius:8, padding:"8px 10px", border:`1px solid ${C.border}` }}>
            <Label>{k}</Label><div style={{ fontSize:11, fontWeight:600, color:c, lineHeight:1.4 }}>{v}</div>
          </div>
        ))}
      </div>
      {climateAnalysis.risks.length > 0 && (
        <div style={{ marginBottom:14 }}>
          <Label>Risk Flags</Label>
          {climateAnalysis.risks.map((r,i) => (
            <div key={i} style={{ display:"flex", alignItems:"flex-start", gap:6, marginTop:8, padding:"8px 10px", borderRadius:8, background:`${r.level==="high"?C.red:C.amber}06`, border:`1px solid ${r.level==="high"?C.red:C.amber}25` }}>
              <RiskTag level={r.level} /><span style={{ fontSize:11, color:C.textMid, lineHeight:1.5 }}>{r.msg}</span>
            </div>
          ))}
        </div>
      )}
      {climateAnalysis.avoidMaterials.length > 0 && (
        <div style={{ marginBottom:14 }}>
          <Label>Avoid — Climate Incompatible</Label>
          {climateAnalysis.avoidMaterials.map((a,i) => (
            <div key={i} style={{ display:"flex", gap:8, marginTop:6, padding:"7px 10px", background:`${C.red}06`, border:`1px solid ${C.red}20`, borderRadius:7, fontSize:11 }}>
              <span style={{ display:"flex", alignItems:"center", flexShrink:0 }}><XCircle size={14} color={C.red} /></span>
              <div><strong style={{ color:C.red }}>{CDISC_MATERIALS.find(m=>m.key===a.key)?.label||a.key}</strong><br/><span style={{ color:C.textMid }}>{a.reason}</span></div>
            </div>
          ))}
        </div>
      )}
      <Label>Climate Recommendations</Label>
      {climateAnalysis.recommendations.map((r,i) => (
        <div key={i} style={{ display:"flex", gap:8, padding:"5px 0", borderBottom:i<climateAnalysis.recommendations.length-1?`1px solid ${C.border}`:"none", fontSize:11, color:C.textMid }}>
          <span style={{ color:C.accent, fontWeight:700, flexShrink:0 }}>›</span>{r}
        </div>
      ))}
    </Card>
  );
}

// ── Workforce results sub-component ───────────────────────────────────────────
function WorkforceResults({ inputWorkers, optWorkers, convDays, cdiscDays, daysSaved, labourSaving, workerDiff, isOver, isUnder, avgMult, duration, totalArea, labourRate }) {
  return (
    <Card>
      <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:14 }}>
        <span style={{ fontSize:20 }}>👷</span>
        <div style={{ fontWeight:700, fontSize:14 }}>Workforce Optimisation</div>
      </div>
      {(isOver||isUnder) && (
        <div style={{ background:`${C.amber}10`, border:`1px solid ${C.amber}30`, borderRadius:8, padding:"8px 12px", marginBottom:12, fontSize:11, color:C.amber }}>
          ⚠ Brief states <strong>{inputWorkers} workers</strong> — optimal with CDISC is <strong>{optWorkers}</strong>.
          {isOver ? ` Reducing by ${workerDiff} saves labour cost without extending timeline.` : ` Need ${Math.abs(workerDiff)} more workers to meet the ${duration}-day duration.`}
        </div>
      )}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:12 }}>
        {[
          ["Workers (Brief)", `${inputWorkers}`, C.amber, "👷"],
          ["Optimal Workers", `${optWorkers}`,   C.primary, "⚡"],
          ["CDISC Build Time",`${cdiscDays}d`,   C.primary, "📅"],
          ["Labour Saving",   `₹${(labourSaving/1e5).toFixed(1)}L`, C.primary, "💰"],
        ].map(([k,v,c,icon]) => (
          <div key={k} style={{ background:C.bg, borderRadius:8, padding:"12px 14px", border:`1px solid ${C.border}` }}>
            <div style={{ fontSize:18, marginBottom:3 }}>{icon}</div>
            <Label>{k}</Label>
            <div style={{ fontSize:20, fontWeight:800, color:c }}>{v}</div>
          </div>
        ))}
      </div>
      {totalArea && <div style={{ marginTop:10, fontSize:10, color:C.textDim, fontStyle:"italic" }}>
        Optimal = workers to complete {totalArea?.toLocaleString()}m² in {duration} days at CDISC speed ×{avgMult?.toFixed(2)}. Labour ₹{labourRate}/day + 15% overhead.
      </div>}
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ENERGY DESIGN PANEL
// ─────────────────────────────────────────────────────────────────────────────

function SunDialSVG({ tilt, altitude }) {
  // Simple arc diagram showing sun angle and panel tilt
  const cx = 110, cy = 130, r = 80;
  const toRad = d => (d * Math.PI) / 180;
  // Sun position arc: altitude from horizon
  const sunAngle = 90 - altitude;
  const sx = cx + r * Math.sin(toRad(sunAngle));
  const sy = cy - r * Math.cos(toRad(sunAngle));
  // Panel line: tilt from horizontal
  const px1 = cx - 50, py1 = cy;
  const px2 = cx + 50 * Math.cos(toRad(tilt));
  const py2 = cy - 50 * Math.sin(toRad(tilt));
  return (
    <svg width={220} height={160} style={{ display: "block", margin: "0 auto" }}>
      {/* Ground */}
      <line x1={20} y1={cy} x2={200} y2={cy} stroke="#E2E8F0" strokeWidth={2} />
      {/* Sun arc */}
      <path d={`M ${20} ${cy} A ${r} ${r} 0 0 1 ${200} ${cy}`} fill="none" stroke="#FEF08A" strokeWidth={1.5} strokeDasharray="4 3" />
      {/* Sun circle */}
      <circle cx={sx} cy={sy} r={10} fill="#FDE047" />
      <line cx={sx} cy={sy} x1={sx} y1={sy} x2={cx} y2={cy} stroke="#FDE047" strokeWidth={1} strokeDasharray="3 2" />
      {/* Panel */}
      <line x1={px1} y1={py1} x2={px2} y2={py2} stroke="#0D9E73" strokeWidth={4} strokeLinecap="round" />
      {/* Tilt arc */}
      <path d={`M ${cx + 24} ${cy} A 24 24 0 0 0 ${cx + 24 * Math.cos(toRad(tilt))} ${cy - 24 * Math.sin(toRad(tilt))}`} fill="none" stroke="#0D9E7380" strokeWidth={1.5} />
      {/* Labels */}
      <text x={cx + 28} y={cy - 10} fontSize={9} fill="#0D9E73" fontWeight={700}>{tilt}°</text>
      <text x={sx + 12} y={sy - 4} fontSize={9} fill="#92400E" fontWeight={700}>{altitude}°</text>
      <text x={50} y={cy + 14} fontSize={9} fill="#94A3B8">Panel Tilt</text>
      <text x={140} y={sy + 20} fontSize={9} fill="#94A3B8">Sun Alt.</text>
    </svg>
  );
}

function MonthlyGenChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data} margin={{ top: 4, right: 8, left: -20, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
        <XAxis dataKey="month" tick={{ fontSize: 10, fill: C.textDim }} />
        <YAxis tick={{ fontSize: 10, fill: C.textDim }} />
        <Tooltip
          contentStyle={{ fontSize: 12, borderRadius: 8, border: `1px solid ${C.border}` }}
          formatter={(v, name) => [`${v.toLocaleString()} kWh`, name === "gen_kwh" ? "PV Generation" : "Load"]}
        />
        <Legend wrapperStyle={{ fontSize: 11 }} formatter={n => n === "gen_kwh" ? "PV Generation" : "Building Load"} />
        <Bar dataKey="load_kwh" fill={`${C.amber}50`} radius={[3, 3, 0, 0]} name="load_kwh" />
        <Bar dataKey="gen_kwh"  fill={C.primary}        radius={[3, 3, 0, 0]} name="gen_kwh" />
      </BarChart>
    </ResponsiveContainer>
  );
}

function EnergyDesignPanel({ extractedParams, climateData, onRun, loading, result, error }) {
  const [buildingType, setBuildingType]     = useState("residential");
  const [occupancyHrs, setOccupancyHrs]     = useState("10");
  const [manualArea,   setManualArea]       = useState("");
  const [manualFloors, setManualFloors]     = useState("");
  const [manualSolar,  setManualSolar]      = useState("");

  // Sync building type from brief on first load
  useEffect(() => {
    if (extractedParams?.building_type) setBuildingType(extractedParams.building_type);
  }, [extractedParams?.building_type]);

  // Prefill from extracted params / climate
  const floorArea = manualArea   || extractedParams?.area || extractedParams?.floor_area_m2 || "";
  const floors    = manualFloors || extractedParams?.floors || "1";
  const solar     = manualSolar  || climateData?.solar_kwh_m2_day || "";
  const lat       = climateData?.lat || 12.9;
  const lon       = climateData?.lon || 77.6;
  const wwr       = extractedParams?.wwr_pct || 25;
  const climate   = climateData?.climate_zone_est || extractedParams?.climate_zone || "temperate";
  // Auto-set buildingType from brief if not manually changed
  const effectiveBuildingType = buildingType !== "residential"
    ? buildingType
    : (extractedParams?.building_type || buildingType);

  const canRun = floorArea && lat && !loading;

  function handleRun() {
    onRun({
      lat: Number(lat),
      lon: Number(lon),
      floor_area_m2:  Number(floorArea),
      floors:         Number(floors),
      solar_kwh_m2_day: solar ? Number(solar) : null,
      avg_temp:       climateData?.avg_temp || null,
      climate_zone:   climate,
      building_type:  effectiveBuildingType,
      occupancy_hours: Number(occupancyHrs),
      wwr_pct:        Number(wwr),
    });
  }

  const R = result;

  return (
    <div>
      <SectionTitle
        sub="Full pipeline: sun path → tilt → lighting → energy demand → PV sizing → battery → carbon offset."
      >
        ⚡ Energy Design
      </SectionTitle>

      {/* Input card */}
      <Card style={{ marginBottom: 24 }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 16, color: C.text }}>Building Energy Inputs</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 14 }}>
          <InputField label="Floor Area (m²)" value={String(floorArea)} onChange={setManualArea} type="number" />
          <InputField label="Floors" value={String(floors)} onChange={setManualFloors} type="number" />
          <InputField label="Building Type" value={buildingType} onChange={setBuildingType}
            options={[{key:"residential",label:"Residential"},{key:"commercial",label:"Commercial"},{key:"institutional",label:"Institutional"}]} />
          <InputField label="Occupancy Hours/Day" value={occupancyHrs} onChange={setOccupancyHrs} type="number" />
          <InputField label="Solar Irradiance (kWh/m²/day)" value={String(solar)} onChange={setManualSolar} type="number" />
          <div>
            <Label>Climate Zone</Label>
            <div style={{ padding: "9px 12px", background: C.bg, borderRadius: 8, border: `1px solid ${C.border}`, fontSize: 13, color: C.textMid }}>
              {climate} {climateData ? "✓ auto" : "(from params)"}
            </div>
          </div>
        </div>
        <div style={{ marginTop: 18, display: "flex", alignItems: "center", gap: 14 }}>
          <Btn onClick={handleRun} disabled={!canRun}>
            <Zap size={14} /> {loading ? "Calculating…" : "Run Energy Design →"}
          </Btn>
          {!floorArea && <span style={{ fontSize: 12, color: C.amber }}>⚠ Floor area not found — enter manually or complete Project Brief + fetch geo data first</span>}
          {error && <span style={{ fontSize: 12, color: C.red }}>{error}</span>}
        </div>
      </Card>

      {!R && !loading && (
        <EmptyState Icon={Zap} message="Run Energy Design to see solar PV sizing, tilt angles, battery storage, and carbon offset for this building." />
      )}
      {loading && (
        <div style={{ textAlign: "center", padding: 60, color: C.textDim }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>⚡</div>
          <div>Calculating sun path, energy demand & PV system…</div>
        </div>
      )}

      {R && (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

          {/* ── Row 1: Top KPIs ── */}
          {(() => { _statCardIdx = 0; return null; })()}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16 }}>
            <StatCard label="PV System Size"     value={`${R.pv_system.system_kwp} kWp`}  sub={`${R.pv_system.num_panels} panels × 400Wp`}   Icon={Zap}    color={C.primary} />
            <StatCard label="Demand Coverage"    value={`${R.pv_system.coverage_pct}%`}    sub={`${(R.pv_system.pv_gen_kwh_yr/1000).toFixed(1)} MWh/yr generated`} Icon={CloudSun} color={C.primary} />
            <StatCard label="Carbon Offset"      value={`${R.carbon.annual_offset_tco2} tCO₂/yr`} sub={`≈ ${R.carbon.equiv_trees} trees`}      Icon={Leaf}   color={C.primary} />
            <StatCard label="Payback Period"     value={`${R.financials.payback_yrs} yrs`} sub={`₹${(R.financials.total_system_cost_inr/1e5).toFixed(1)}L install cost`} Icon={CircleDollarSign} color={C.amber} />
          </div>

          {/* ── Row 2: Sun Path + Energy Demand ── */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <Card>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>☀ Sun Path & Panel Tilt</div>
              <div style={{ fontSize: 11, color: C.textDim, marginBottom: 12 }}>Lat {lat}° — optimal fixed tilt for max annual yield</div>
              <SunDialSVG tilt={R.sun_path.tilt_fixed_deg} altitude={R.sun_path.altitude_equinox_deg} />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginTop: 14 }}>
                {[
                  ["Fixed Tilt", `${R.sun_path.tilt_fixed_deg}°`,  C.primary],
                  ["Summer Tilt",`${R.sun_path.tilt_summer_deg}°`, C.textMid],
                  ["Winter Tilt",`${R.sun_path.tilt_winter_deg}°`, C.textMid],
                  ["Dec Altitude",`${R.sun_path.altitude_dec_deg}°`, C.amber],
                  ["Equinox Alt.",`${R.sun_path.altitude_equinox_deg}°`, C.primary],
                  ["Jun Altitude",`${R.sun_path.altitude_jun_deg}°`, C.primary],
                ].map(([k, v, c]) => (
                  <div key={k} style={{ background: C.bg, borderRadius: 8, padding: "8px 10px", border: `1px solid ${C.border}` }}>
                    <div style={{ fontSize: 10, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.7 }}>{k}</div>
                    <div style={{ fontSize: 16, fontWeight: 800, color: c, marginTop: 2 }}>{v}</div>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>🏗 Energy Profile</div>
              <div style={{ fontSize: 11, color: C.textDim, marginBottom: 14 }}>{buildingType} · {climate} · EUI {R.energy.eui_kwh_m2_yr} kWh/m²/yr</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                {[
                  ["Gross Demand",    `${(R.energy.annual_kwh/1000).toFixed(1)} MWh/yr`, C.text],
                  ["Daily Load",      `${R.energy.daily_kwh} kWh/day`,                  C.text],
                  ["Lighting Saving", `${R.energy.lighting_saving_pct}%`,               C.primary],
                  ["Light kWh Saved", `${(R.energy.lighting_kwh_saved/1000).toFixed(1)} MWh/yr`, C.primary],
                  ["Net Demand",      `${(R.energy.net_annual_kwh/1000).toFixed(1)} MWh/yr`, C.amber],
                  ["Monthly Avg",     `${(R.energy.monthly_kwh/1000).toFixed(2)} MWh`, C.textMid],
                ].map(([k, v, c]) => (
                  <div key={k} style={{ background: C.bg, borderRadius: 8, padding: "10px 12px", border: `1px solid ${C.border}` }}>
                    <div style={{ fontSize: 10, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.7 }}>{k}</div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: c, marginTop: 2 }}>{v}</div>
                  </div>
                ))}
              </div>
              {/* Natural lighting bar */}
              <div style={{ marginTop: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: C.textDim, marginBottom: 4 }}>
                  <span>Natural Lighting Offset</span>
                  <span style={{ fontWeight: 700, color: C.primary }}>{R.energy.lighting_saving_pct}% of lighting load</span>
                </div>
                <div style={{ height: 7, borderRadius: 4, background: C.border, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${R.energy.lighting_saving_pct}%`, background: C.primary, borderRadius: 4, transition: "width 1s" }} />
                </div>
              </div>
            </Card>
          </div>

          {/* ── Row 3: PV System + Battery ── */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <Card>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 14 }}>🔆 Solar PV System Design</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                {[
                  ["System Size",     `${R.pv_system.system_kwp} kWp`,        C.primary],
                  ["No. of Panels",   `${R.pv_system.num_panels} panels`,     C.text],
                  ["Roof Area Used",  `${R.pv_system.roof_area_m2} m²`,       C.text],
                  ["Max Roof Capacity",`${R.pv_system.max_kwp_roof} kWp`,     C.textMid],
                  ["Annual Gen",      `${(R.pv_system.pv_gen_kwh_yr/1000).toFixed(1)} MWh`, C.primary],
                  ["Perf. Ratio",     `${(R.pv_system.pr * 100).toFixed(0)}%`, C.primary],
                ].map(([k, v, c]) => (
                  <div key={k} style={{ background: C.bg, borderRadius: 8, padding: "10px 12px", border: `1px solid ${C.border}` }}>
                    <div style={{ fontSize: 10, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.7 }}>{k}</div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: c, marginTop: 2 }}>{v}</div>
                  </div>
                ))}
              </div>
              {/* Coverage bar */}
              <div style={{ marginTop: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: C.textDim, marginBottom: 4 }}>
                  <span>Demand Coverage</span>
                  <span style={{ fontWeight: 700, color: R.pv_system.coverage_pct >= 80 ? C.primary : C.amber }}>{R.pv_system.coverage_pct}%</span>
                </div>
                <div style={{ height: 10, borderRadius: 5, background: C.border, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${R.pv_system.coverage_pct}%`, background: R.pv_system.coverage_pct >= 80 ? C.primary : C.amber, borderRadius: 5, transition: "width 1.2s" }} />
                </div>
              </div>
            </Card>

            <Card>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 14 }}>🔋 Battery Storage & Financials</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                {[
                  ["1-Day Battery",   `${R.battery.battery_1d_kwh} kWh`,     C.primary],
                  ["2-Day Battery",   `${R.battery.battery_2d_kwh} kWh`,     C.textMid],
                  ["PV Install Cost", `₹${(R.financials.pv_install_cost_inr/1e5).toFixed(1)}L`, C.text],
                  ["Battery (1-Day)", `₹${(R.financials.battery_1d_cost_inr/1e5).toFixed(1)}L`, C.text],
                  ["Annual Savings",  `₹${(R.financials.annual_savings_inr/1e3).toFixed(0)}k/yr`, C.primary],
                  ["Payback",         `${R.financials.payback_yrs} yrs`,      C.amber],
                ].map(([k, v, c]) => (
                  <div key={k} style={{ background: C.bg, borderRadius: 8, padding: "10px 12px", border: `1px solid ${C.border}` }}>
                    <div style={{ fontSize: 10, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.7 }}>{k}</div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: c, marginTop: 2 }}>{v}</div>
                  </div>
                ))}
              </div>
              {/* Total cost pill */}
              <div style={{ background: C.pastelGreen, borderRadius: 10, padding: "12px 16px", border: `1px solid ${C.primary}20`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 11, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.7 }}>Total System (PV + 1-Day Battery)</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: C.primary, marginTop: 2 }}>₹{(R.financials.total_system_cost_inr / 1e5).toFixed(1)} Lakhs</div>
                </div>
                <Leaf size={28} color={C.primary} />
              </div>
            </Card>
          </div>

          {/* ── Row 4: Monthly chart + carbon ── */}
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16 }}>
            <Card>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 14 }}>📊 Monthly Generation vs Load</div>
              <MonthlyGenChart data={R.monthly_generation} />
            </Card>

            <Card>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 14 }}>🌱 Carbon Offset</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {[
                  ["Grid Emission Factor", `${R.carbon.grid_ef_kg_kwh} kg/kWh`, C.text],
                  ["Annual CO₂ Offset",    `${R.carbon.annual_offset_tco2} tCO₂`, C.primary],
                  ["Equivalent Trees",     `${R.carbon.equiv_trees} trees/yr`,    C.primary],
                ].map(([k, v, c]) => (
                  <div key={k} style={{ background: C.pastelGreen, borderRadius: 8, padding: "10px 14px", border: `1px solid ${C.border}` }}>
                    <div style={{ fontSize: 10, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.7 }}>{k}</div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: c, marginTop: 2 }}>{v}</div>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 14, background: C.bg, borderRadius: 8, padding: "10px 12px", border: `1px solid ${C.border}` }}>
                <div style={{ fontSize: 10, color: C.textDim, marginBottom: 4 }}>25-Year Lifetime Offset</div>
                <div style={{ fontSize: 18, fontWeight: 800, color: C.primary }}>{(R.carbon.annual_offset_tco2 * 25).toFixed(0)} tCO₂</div>
                <div style={{ fontSize: 11, color: C.textDim }}>CEA 2023 grid factor</div>
              </div>
            </Card>
          </div>

          {/* ── Row 5: AI Narrative ── */}
          {R.ai_narrative && (
            <Card style={{ background: C.pastelBlue }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
                <div style={{ width: 36, height: 36, background: C.white, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 1px 4px rgba(0,0,0,0.08)" }}>
                  <BrainCircuit size={18} color={C.primary} />
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>AI Energy Consultant</div>
                  <div style={{ fontSize: 11, color: C.textDim }}>Groq LLaMA 3.3 · Site-specific recommendations</div>
                </div>
              </div>
              {R.ai_narrative.split("\n\n").filter(Boolean).map((para, i) => (
                <p key={i} style={{ margin: i === 0 ? 0 : "12px 0 0", fontSize: 13.5, color: C.text, lineHeight: 1.75 }}>{para}</p>
              ))}
            </Card>
          )}

        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// RETROFIT PANELS
// ─────────────────────────────────────────────────────────────────────────────

function RetroBriefPanel({ retroBrief, setRetroBrief, loading, error, onExtract }) {
  return (
    <div>
      <SectionTitle sub="Describe the existing building. AI will extract condition, age, structural system, and environmental context automatically.">Existing Building Brief</SectionTitle>
      <Card>
        <Label>Building Description</Label>
        <textarea rows={8}
          placeholder="e.g. 30-year-old RCC framed residential building in Kochi, 800 sqm, 3 floors. Moderate cracking on columns, minor settlement on south side. Leaking roof, estimated 60% load capacity remaining. Budget ₹45 lakhs for retrofitting..."
          value={retroBrief} onChange={e => setRetroBrief(e.target.value)}
          style={{ width:"100%", boxSizing:"border-box", resize:"vertical", borderRadius:8, border:`1px solid ${C.border}`, padding:"12px 14px", fontSize:14, color:C.text, lineHeight:1.7, outline:"none", fontFamily:"inherit", background:C.bg }}
        />
        <div style={{ marginTop:16, display:"flex", alignItems:"center", gap:12 }}>
          <Btn onClick={onExtract} disabled={loading.extract || !retroBrief.trim()}>
            {loading.extract ? "Extracting..." : "Extract Building Data →"}
          </Btn>
          {error && <span style={{ fontSize:13, color:C.red }}>{error}</span>}
        </div>
      </Card>
      <div style={{ marginTop:24, display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:16 }}>
        {[
          { icon:"🏚", title:"Condition Assessment", desc:"AI extracts structural condition data — crack severity, settlement, load capacity, corrosion, and waterproofing status from your description." },
          { icon:"🛠", title:"CDISC Retrofit Materials", desc:"Recommends CDISC-validated materials for wall cladding, roofing, and structural wrapping that minimise embodied carbon in retrofit context." },
          { icon:"💰", title:"Cost vs Rebuild Analysis", desc:"Compares total retrofit cost against demolish-rebuild, estimating carbon savings, maintenance reduction, and compliance uplift." },
        ].map(({ icon, title, desc }) => (
          <Card key={title} style={{ padding:18 }}>
            <div style={{ fontSize:26, marginBottom:8 }}>{icon}</div>
            <div style={{ fontWeight:700, fontSize:14, marginBottom:4 }}>{title}</div>
            <div style={{ fontSize:12, color:C.textDim, lineHeight:1.6 }}>{desc}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ── Retrofit field input (stable, outside panels) ──────────────────────────
const RetroField = ({ label, value, onChange, type="text", options, hint, style={} }) => (
  <div style={style}>
    <Label>{label}</Label>
    {options ? (
      <select value={value} onChange={e => onChange(e.target.value)}
        style={{ width:"100%", padding:"8px 10px", borderRadius:8, border:`1px solid ${C.border}`, fontSize:13, color:C.text, background:C.white, outline:"none" }}>
        {options.map(o => <option key={typeof o==="string"?o:o.key} value={typeof o==="string"?o:o.key}>{typeof o==="string"?o:o.label}</option>)}
      </select>
    ) : (
      <input type={type} value={value} onChange={e => onChange(e.target.value)}
        style={{ width:"100%", padding:"8px 10px", borderRadius:8, border:`1px solid ${C.border}`, fontSize:13, color:C.text, background:C.white, outline:"none", boxSizing:"border-box" }} />
    )}
    {hint && <div style={{ fontSize:10, color:C.textDim, marginTop:3, fontStyle:"italic" }}>{hint}</div>}
  </div>
);

function RetroBuildingPanel({ retroBuilding, retroCondition, updateRetroBuilding, updateRetroCondition, onNext }) {
  const riskColor = { none:C.primary, hairline:C.primary, moderate:C.amber, severe:C.red, critical:C.red, minor:C.primary, good:C.primary, leaking:C.amber, failed:C.red, differential:C.red };
  return (
    <div>
      <SectionTitle sub="Enter building details and structural condition — auto-filled from brief where available. All fields can be overridden.">Building Condition Data</SectionTitle>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20, marginBottom:20 }}>
        <Card>
          <div style={{ fontWeight:700, marginBottom:16, fontSize:13, color:C.textMid }}>BUILDING INFORMATION</div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
            <RetroField label="Building Name / ID" value={retroBuilding.building_name} onChange={v=>updateRetroBuilding("building_name",v)} style={{ gridColumn:"span 2" }} />
            <RetroField label="Floor Area (m²)" value={retroBuilding.area} onChange={v=>updateRetroBuilding("area",v)} type="number" />
            <RetroField label="Number of Floors" value={retroBuilding.floors} onChange={v=>updateRetroBuilding("floors",v)} type="number" />
            <RetroField label="Building Age (years)" value={retroBuilding.age} onChange={v=>updateRetroBuilding("age",v)} type="number" hint="Age is key factor in structural scoring" />
            <RetroField label="Current Use" value={retroBuilding.current_use} onChange={v=>updateRetroBuilding("current_use",v)} options={["residential","commercial","industrial","institutional","mixed"]} />
            <RetroField label="Structural System" value={retroBuilding.structural_system} onChange={v=>updateRetroBuilding("structural_system",v)} options={[{key:"rcc_frame",label:"RCC Frame"},{key:"load_bearing",label:"Load Bearing Masonry"},{key:"steel_frame",label:"Steel Frame"},{key:"hybrid",label:"Hybrid"}]} style={{ gridColumn:"span 2" }} />
            <RetroField label="Existing Wall Material" value={retroBuilding.original_material} onChange={v=>updateRetroBuilding("original_material",v)} options={[{key:"conventional_brick",label:"Fired Clay Brick"},{key:"rcc_walls",label:"RCC Walls"},{key:"stone_masonry",label:"Stone Masonry"},{key:"aac_blocks",label:"AAC Blocks"},{key:"mixed",label:"Mixed"}]} style={{ gridColumn:"span 2" }} />
          </div>
        </Card>
        <Card>
          <div style={{ fontWeight:700, marginBottom:16, fontSize:13, color:C.textMid }}>STRUCTURAL CONDITION</div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
            <RetroField label="Crack Severity" value={retroCondition.crack_severity} onChange={v=>updateRetroCondition("crack_severity",v)}
              options={[{key:"none",label:"None"},{key:"hairline",label:"Hairline"},{key:"moderate",label:"Moderate"},{key:"severe",label:"Severe"},{key:"critical",label:"Critical / Spalling"}]} />
            <RetroField label="Foundation Settlement" value={retroCondition.settlement} onChange={v=>updateRetroCondition("settlement",v)}
              options={[{key:"none",label:"None"},{key:"minor",label:"Minor (<10mm)"},{key:"moderate",label:"Moderate (10–25mm)"},{key:"severe",label:"Severe (>25mm)"},{key:"differential",label:"Differential"}]} />
            <RetroField label="Load Capacity (%)" value={retroCondition.load_capacity_pct} onChange={v=>updateRetroCondition("load_capacity_pct",v)} type="number" hint="% of original design load capacity" />
            <RetroField label="Rebar Corrosion" value={retroCondition.rebar_corrosion} onChange={v=>updateRetroCondition("rebar_corrosion",v)}
              options={[{key:"none",label:"None"},{key:"minor",label:"Minor — surface staining"},{key:"severe",label:"Severe — section loss"}]} />
            <RetroField label="Waterproofing Status" value={retroCondition.waterproofing} onChange={v=>updateRetroCondition("waterproofing",v)}
              options={[{key:"good",label:"Good"},{key:"leaking",label:"Leaking"},{key:"failed",label:"Failed"}]} style={{ gridColumn:"span 2" }} />
            <RetroField label="Foundation Condition" value={retroCondition.foundation_condition} onChange={v=>updateRetroCondition("foundation_condition",v)}
              options={[{key:"good",label:"Good"},{key:"moderate",label:"Moderate"},{key:"poor",label:"Poor"}]} style={{ gridColumn:"span 2" }} />
          </div>
        </Card>
      </div>
      <Card>
        <Label>Additional Condition Notes (optional)</Label>
        <textarea rows={3} value={retroCondition.notes} onChange={e=>updateRetroCondition("notes",e.target.value)} placeholder="Any other observations about the building condition, previous repairs, or special considerations..."
          style={{ width:"100%", boxSizing:"border-box", borderRadius:8, border:`1px solid ${C.border}`, padding:"10px 12px", fontSize:13, resize:"vertical", outline:"none", fontFamily:"inherit" }} />
      </Card>
      <div style={{ marginTop:20, display:"flex", justifyContent:"flex-end" }}>
        <Btn onClick={onNext}>Next: Environmental Data →</Btn>
      </div>
    </div>
  );
}

function RetroEnvPanel({ retroEnv, retroBudget, updateRetroEnv, updateRetroBudget, loadingRetro, onAnalyze, onNav }) {
  return (
    <div>
      <SectionTitle sub="Environmental context and budget for the retrofit project.">Environmental Data & Budget</SectionTitle>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20, marginBottom:20 }}>
        <Card>
          <div style={{ fontWeight:700, marginBottom:16, fontSize:13, color:C.textMid }}>SITE & CLIMATE</div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
            <RetroField label="Annual Rainfall (mm/yr)" value={retroEnv.annual_rainfall} onChange={v=>updateRetroEnv("annual_rainfall",v)} type="number" hint="Drives waterproofing and roofing strategy" />
            <RetroField label="Avg Temperature (°C)" value={retroEnv.avg_temp} onChange={v=>updateRetroEnv("avg_temp",v)} type="number" hint="Affects insulation and thermal mass choices" />
            <RetroField label="Bearing Capacity (kN/m²)" value={retroEnv.bearing_capacity} onChange={v=>updateRetroEnv("bearing_capacity",v)} type="number" hint="Existing soil — affects foundation strategy" />
            <RetroField label="Flood Risk" value={retroEnv.flood_risk} onChange={v=>updateRetroEnv("flood_risk",v)} options={[{key:"none",label:"None"},{key:"low",label:"Low"},{key:"medium",label:"Medium"},{key:"high",label:"High"}]} />
            <RetroField label="Seismic Zone" value={retroEnv.seismic_zone} onChange={v=>updateRetroEnv("seismic_zone",v)}
              options={[{key:"zone_ii",label:"Zone II — Low"},{key:"zone_iii",label:"Zone III — Moderate"},{key:"zone_iv",label:"Zone IV — High"},{key:"zone_v",label:"Zone V — Very High"}]}
              style={{ gridColumn:"span 2" }} />
          </div>
        </Card>
        <Card>
          <div style={{ fontWeight:700, marginBottom:16, fontSize:13, color:C.textMid }}>BUDGET & TARGETS</div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
            <RetroField label="Total Retrofit Budget (₹)" value={retroBudget.total_budget} onChange={v=>updateRetroBudget("total_budget",v)} type="number" hint="Total available for all interventions" style={{ gridColumn:"span 2" }} />
            <RetroField label="Annual Maintenance (₹/yr)" value={retroBudget.maintenance_annual} onChange={v=>updateRetroBudget("maintenance_annual",v)} type="number" hint="Current annual maintenance spend" />
            <RetroField label="Energy Saving Target (%)" value={retroBudget.target_energy_saving} onChange={v=>updateRetroBudget("target_energy_saving",v)} type="number" hint="% reduction in energy costs" />
          </div>
          <div style={{ marginTop:16, padding:"12px 14px", background:`${C.primary}08`, borderRadius:8, border:`1px solid ${C.primary}20` }}>
            <div style={{ fontSize:12, color:C.textMid, lineHeight:1.6 }}>
              <strong style={{ color:C.primary }}>What happens next:</strong> Frontend threshold rules compute structural risk scores, intervention priorities, and cost estimates. Groq AI then generates a narrative engineering assessment with compliance evaluation.
            </div>
          </div>
        </Card>
      </div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
        <Btn variant="secondary" onClick={()=>onNav("retro_building")}>← Back</Btn>
        <Btn onClick={onAnalyze} disabled={loadingRetro}>
          {loadingRetro ? "Analysing..." : "🔬 Run Retrofit Analysis →"}
        </Btn>
      </div>
    </div>
  );
}

// Risk badge for structural analysis
const RetroRisk = ({ level }) => {
  const map = { critical:[C.red,"CRITICAL"], high:[C.red,"HIGH"], medium:[C.amber,"MODERATE"], low:[C.primary,"LOW"] };
  const [col, lbl] = map[level] || [C.textDim,"UNKNOWN"];
  return <span style={{ fontSize:9, fontWeight:800, color:col, background:`${col}15`, padding:"2px 8px", borderRadius:10 }}>{lbl}</span>;
};

function RetroStructPanel({ retroAnalysis, retroBuilding, retroCondition, onNav }) {
  if (!retroAnalysis) return <EmptyState Icon={Microscope} message="Run the retrofit analysis first." action={()=>onNav("retro_env")} actionLabel="Go to Environmental Data →" />;
  const { structScore, overallRisk, ageRisk, strategies } = retroAnalysis;
  const scoreColor = structScore>=75?C.primary:structScore>=50?C.amber:C.red;
  return (
    <div>
      <SectionTitle sub="Threshold-based structural condition scoring and risk identification.">Structural Condition Analysis</SectionTitle>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:16, marginBottom:20 }}>
        <StatCard label="Structural Score" value={`${structScore}/100`} color={scoreColor} Icon={Building2} sub={overallRisk.toUpperCase()+" risk"} />
        <StatCard label="Building Age Risk" value={retroBuilding.age ? `${retroBuilding.age} yrs` : "—"} color={ageRisk==="critical"?C.red:ageRisk==="high"?C.amber:C.primary} Icon={Calendar} sub={ageRisk.toUpperCase()+" age risk"} />
        <StatCard label="Interventions Required" value={strategies.length} color={strategies.length>=3?C.red:strategies.length>=1?C.amber:C.primary} Icon={Wrench} sub="priority actions" />
        <StatCard label="Load Capacity" value={`${retroCondition.load_capacity_pct||"—"}%`} color={parseFloat(retroCondition.load_capacity_pct)<70?C.red:parseFloat(retroCondition.load_capacity_pct)<85?C.amber:C.primary} Icon={Shield} sub="of design load" />
      </div>

      {/* Score breakdown */}
      <Card style={{ marginBottom:20 }}>
        <div style={{ fontWeight:700, marginBottom:16, fontSize:14 }}>Score Breakdown</div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(5,1fr)", gap:12 }}>
          {[
            ["Crack Severity", CRACK_RISK[retroCondition.crack_severity]?.score||90, "30% weight"],
            ["Settlement",     SETTLEMENT_RISK[retroCondition.settlement]?.score||90, "25% weight"],
            ["Load Capacity",  Math.min(100,parseFloat(retroCondition.load_capacity_pct)||100), "25% weight"],
            ["Rebar State",    retroCondition.rebar_corrosion==="none"?100:retroCondition.rebar_corrosion==="minor"?60:20, "10% weight"],
            ["Waterproofing",  retroCondition.waterproofing==="good"?100:retroCondition.waterproofing==="leaking"?50:20, "10% weight"],
          ].map(([lbl,score,w])=>{
            const col = score>=75?C.primary:score>=50?C.amber:C.red;
            return (
              <div key={lbl} style={{ background:C.bg, borderRadius:10, padding:"14px 12px" }}>
                <div style={{ fontSize:10, fontWeight:600, color:C.textMid, textTransform:"uppercase", letterSpacing:0.5, marginBottom:6 }}>{lbl}</div>
                <div style={{ fontSize:22, fontWeight:800, color:col, marginBottom:4 }}>{score}</div>
                <div style={{ height:4, background:C.border, borderRadius:2, overflow:"hidden", marginBottom:4 }}>
                  <div style={{ height:"100%", width:`${score}%`, background:col, borderRadius:2 }} />
                </div>
                <div style={{ fontSize:10, color:C.textDim }}>{w}</div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Intervention flags */}
      <Card style={{ marginBottom:20 }}>
        <div style={{ fontWeight:700, marginBottom:16, fontSize:14 }}>Identified Intervention Requirements</div>
        {strategies.length === 0 ? (
          <div style={{ padding:20, textAlign:"center", color:C.primary, fontWeight:600 }}>✅ No critical interventions identified — building in acceptable condition</div>
        ) : (
          <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
            {strategies.map((s,i) => (
              <div key={i} style={{ display:"flex", gap:14, padding:"12px 16px", borderRadius:10, background:s.priority==="CRITICAL"?`${C.red}06`:s.priority==="HIGH"?`${C.amber}08`:`${C.primary}06`, border:`1px solid ${s.priority==="CRITICAL"?C.red:s.priority==="HIGH"?C.amber:C.primary}30` }}>
                <div style={{ fontSize:20 }}>{s.type==="structural" ? <Building2 size={18} color={C.primary}/> : s.type==="foundation" ? <Anchor size={18} color={C.primary}/> : s.type==="roofing" ? <Home size={18} color={C.primary}/> : <Square size={18} color={C.primary}/>}</div>
                <div style={{ flex:1 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
                    <RetroRisk level={s.priority==="CRITICAL"?"critical":"high"} />
                    <span style={{ fontSize:12, fontWeight:700, color:C.text }}>{s.action}</span>
                    <span style={{ fontSize:10, color:C.textDim, textTransform:"uppercase" }}>{s.type}</span>
                  </div>
                  <div style={{ fontSize:12, color:C.textMid }}>{s.reason}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      <div style={{ display:"flex", justifyContent:"space-between" }}>
        <Btn variant="secondary" onClick={()=>onNav("retro_env")}>← Back</Btn>
        <Btn onClick={()=>onNav("retro_strategy")}>Next: Retrofit Strategy →</Btn>
      </div>
    </div>
  );
}

function RetroStrategyPanel({ retroAnalysis, retroBuilding, onNav }) {
  if (!retroAnalysis) return <EmptyState Icon={Wrench} message="Run analysis first." action={()=>onNav("retro_env")} actionLabel="Go to Environmental Data →" />;
  const { strategies, wallRecs, roofRecs, allInterventions } = retroAnalysis;
  const structInterventions = allInterventions.filter(k => RETRO_COSTS[k]?.category === "structural" || RETRO_COSTS[k]?.category === "foundation");
  return (
    <div>
      <SectionTitle sub="Recommended structural strengthening methods, CDISC sustainable materials for walls and roofing.">Retrofit Strategy</SectionTitle>

      {/* Structural interventions */}
      <Card style={{ marginBottom:20 }}>
        <div style={{ fontWeight:700, marginBottom:16, fontSize:14, display:"flex", alignItems:"center", gap:8 }}>🏗 Structural Strengthening Methods</div>
        {structInterventions.length === 0 ? (
          <div style={{ padding:16, color:C.primary, fontWeight:600, fontSize:13 }}>✅ No structural interventions required</div>
        ) : (
          <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:12 }}>
            {structInterventions.map(k => {
              const r = RETRO_COSTS[k];
              return (
                <div key={k} style={{ padding:"14px 16px", borderRadius:10, background:C.bg, border:`1px solid ${C.border}` }}>
                  <div style={{ fontWeight:700, fontSize:13, marginBottom:4 }}>{r.label}</div>
                  <div style={{ display:"flex", gap:16, fontSize:12, color:C.textMid }}>
                    <span>₹{r.cost}/m²</span>
                    <span>Carbon factor: ×{r.carbon_factor}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* CDISC wall recommendations */}
      <Card style={{ marginBottom:20 }}>
        <div style={{ fontWeight:700, marginBottom:4, fontSize:14, display:"flex", alignItems:"center", gap:8 }}>
          🧱 Sustainable Wall Solutions
          <span style={{ background:C.primary, color:"#fff", fontSize:10, fontWeight:700, padding:"2px 8px", borderRadius:10 }}>CDISC VALIDATED</span>
        </div>
        <div style={{ fontSize:12, color:C.textDim, marginBottom:14 }}>Climate-appropriate cladding and infill materials that minimise embodied carbon</div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:12 }}>
          {wallRecs.map((k,i) => {
            const r = RETRO_COSTS[k];
            return (
              <div key={k} style={{ padding:"14px 16px", borderRadius:10, background:i===0?`${C.primary}06`:C.bg, border:`1.5px solid ${i===0?C.primary:C.border}` }}>
                {i===0 && <div style={{ fontSize:10, fontWeight:700, color:C.primary, marginBottom:6 }}>⭐ TOP RECOMMENDATION</div>}
                <div style={{ fontWeight:700, fontSize:13, marginBottom:6 }}>{r.label}</div>
                <div style={{ display:"flex", gap:16, fontSize:12, color:C.textMid }}>
                  <span>₹{r.cost}/m²</span>
                  <span style={{ color:C.primary }}>Carbon ×{r.carbon_factor} (vs brick 1.0)</span>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* CDISC roof recommendations */}
      <Card style={{ marginBottom:20 }}>
        <div style={{ fontWeight:700, marginBottom:4, fontSize:14, display:"flex", alignItems:"center", gap:8 }}>
          🏠 Sustainable Roofing Solutions
          <span style={{ background:C.primary, color:"#fff", fontSize:10, fontWeight:700, padding:"2px 8px", borderRadius:10 }}>CDISC VALIDATED</span>
        </div>
        <div style={{ fontSize:12, color:C.textDim, marginBottom:14 }}>Roofing interventions based on rainfall and thermal context</div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:12 }}>
          {roofRecs.map((k,i) => {
            const r = RETRO_COSTS[k];
            return (
              <div key={k} style={{ padding:"14px 16px", borderRadius:10, background:i===0?`${C.primary}06`:C.bg, border:`1.5px solid ${i===0?C.primary:C.border}` }}>
                {i===0 && <div style={{ fontSize:10, fontWeight:700, color:C.primary, marginBottom:6 }}>⭐ TOP RECOMMENDATION</div>}
                <div style={{ fontWeight:700, fontSize:13, marginBottom:6 }}>{r.label}</div>
                <div style={{ display:"flex", gap:16, fontSize:12, color:C.textMid }}>
                  <span>₹{r.cost}/m²</span>
                  <span style={{ color:C.primary }}>Carbon ×{r.carbon_factor}</span>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
      <div style={{ display:"flex", justifyContent:"space-between" }}>
        <Btn variant="secondary" onClick={()=>onNav("retro_struct")}>← Back</Btn>
        <Btn onClick={()=>onNav("retro_cost")}>Next: Cost & Carbon →</Btn>
      </div>
    </div>
  );
}

function RetroCostPanel({ retroAnalysis, retroBuilding, retroBudget, onNav }) {
  if (!retroAnalysis) return <EmptyState Icon={CircleDollarSign} message="Run analysis first." action={()=>onNav("retro_env")} actionLabel="Go to Environmental Data →" />;
  const { totalCost, rebuildCost, costVsRebuild, carbonSavedPct, maintenanceSaving, budgetFeasible, allInterventions, wallRecs, roofRecs } = retroAnalysis;
  const area = parseFloat(retroBuilding.area) || 1000;
  return (
    <div>
      <SectionTitle sub="Retrofit cost estimation, maintenance savings, and carbon footprint compared to demolish-rebuild.">Cost & Carbon Analysis</SectionTitle>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:16, marginBottom:20 }}>
        <StatCard label="Total Retrofit Cost" value={`₹${(totalCost/1e5).toFixed(1)}L`} color={budgetFeasible===false?C.red:C.primary} Icon={CircleDollarSign} sub={`₹${Math.round(totalCost/area).toLocaleString()}/m²`} />
        <StatCard label="Vs. Demolish-Rebuild" value={`${costVsRebuild}%`} color={costVsRebuild<50?C.primary:costVsRebuild<80?C.amber:C.red} Icon={RotateCcw} sub={`₹${(rebuildCost/1e5).toFixed(1)}L rebuild cost`} />
        <StatCard label="Carbon Saved" value={`~${carbonSavedPct}%`} color={C.primary} Icon={Leaf} sub="vs demolish-rebuild" />
        <StatCard label="Annual Maint. Saving" value={`₹${(maintenanceSaving/1e3).toFixed(0)}K`} color={C.primary} Icon={BarChart2} sub="estimated per year" />
      </div>

      {budgetFeasible === false && (
        <div style={{ background:`${C.amber}10`, border:`1px solid ${C.amber}40`, borderRadius:10, padding:"14px 18px", marginBottom:20, fontSize:13, color:C.amber }}>
          ⚠️ <strong>Budget Alert:</strong> Estimated retrofit cost ₹{(totalCost/1e5).toFixed(1)}L exceeds stated budget ₹{(parseFloat(retroBudget.total_budget)/1e5).toFixed(1)}L — consider phasing interventions.
        </div>
      )}

      {/* Cost breakdown */}
      <Card style={{ marginBottom:20 }}>
        <div style={{ fontWeight:700, marginBottom:16, fontSize:14 }}>Cost Breakdown by Intervention</div>
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          {[
            ...allInterventions.map(k => ({ k, area_mult:1, label:RETRO_COSTS[k]?.label })),
            ...wallRecs.map(k => ({ k, area_mult:0.6, label:RETRO_COSTS[k]?.label+" (walls)" })),
            ...(roofRecs.slice(0,1).map(k => ({ k, area_mult:1, label:RETRO_COSTS[k]?.label+" (roof)" }))),
          ].map(({ k, area_mult, label },i) => {
            const r = RETRO_COSTS[k];
            if (!r) return null;
            const cost = r.cost * area * area_mult;
            const pct = (cost/totalCost)*100;
            return (
              <div key={`${k}-${i}`} style={{ display:"flex", alignItems:"center", gap:12 }}>
                <div style={{ width:160, fontSize:12, color:C.text, flexShrink:0 }}>{label}</div>
                <div style={{ flex:1, height:8, background:C.border, borderRadius:4, overflow:"hidden" }}>
                  <div style={{ height:"100%", width:`${pct}%`, background:r.category==="structural"||r.category==="foundation"?C.accent:C.primary, borderRadius:4 }} />
                </div>
                <div style={{ width:80, textAlign:"right", fontSize:12, fontWeight:600, color:C.text }}>₹{Math.round(cost/1000).toLocaleString()}K</div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Rebuild comparison */}
      <Card style={{ marginBottom:20 }}>
        <div style={{ fontWeight:700, marginBottom:16, fontSize:14 }}>Retrofit vs Demolish-Rebuild</div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>
          {[
            { label:"Retrofit", cost:totalCost, carbon:"-"+carbonSavedPct+"% carbon", time:"4–12 weeks", badge:"RECOMMENDED", color:C.primary },
            { label:"Demolish & Rebuild", cost:rebuildCost, carbon:"Full embodied carbon", time:"18–36 months", badge:"BASELINE", color:C.textDim },
          ].map(o => (
            <div key={o.label} style={{ padding:"20px 18px", borderRadius:12, border:`2px solid ${o.color}40`, background:`${o.color}04` }}>
              <div style={{ display:"flex", justifyContent:"space-between", marginBottom:10 }}>
                <div style={{ fontWeight:700, fontSize:15, color:C.text }}>{o.label}</div>
                <span style={{ fontSize:10, fontWeight:700, color:o.color, background:`${o.color}15`, padding:"3px 8px", borderRadius:8 }}>{o.badge}</span>
              </div>
              <div style={{ fontSize:22, fontWeight:800, color:o.color, marginBottom:4 }}>₹{(o.cost/1e5).toFixed(1)}L</div>
              <div style={{ fontSize:12, color:C.textMid }}>{o.carbon}</div>
              <div style={{ fontSize:12, color:C.textMid }}>Duration: {o.time}</div>
            </div>
          ))}
        </div>
      </Card>
      <div style={{ display:"flex", justifyContent:"space-between" }}>
        <Btn variant="secondary" onClick={()=>onNav("retro_strategy")}>← Back</Btn>
        <Btn onClick={()=>onNav("retro_output")}>Next: Final Recommendations →</Btn>
      </div>
    </div>
  );
}

function RetroOutputPanel({ retroAnalysis, retroNarrative, retroBuilding, retroCondition, retroEnv, retroBudget, onNav }) {
  if (!retroAnalysis) return <EmptyState Icon={ClipboardList} message="Run analysis first." action={()=>onNav("retro_env")} actionLabel="Go to Environmental Data →" />;
  const { structScore, overallRisk, strategies, wallRecs, roofRecs, totalCost, carbonSavedPct, maintenanceSaving, complianceGap } = retroAnalysis;
  const scoreColor = structScore>=75?C.primary:structScore>=50?C.amber:C.red;
  return (
    <div>
      <SectionTitle sub="Complete retrofit assessment — structural recommendations, CDISC materials, compliance, and Groq AI narrative.">Retrofit Recommendations</SectionTitle>

      {/* AI Narrative removed — use AI Assistant for detailed narrative */}

      {/* Summary */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:16, marginBottom:20 }}>
        <StatCard label="Structural Score" value={`${structScore}/100`} color={scoreColor} Icon={Building2} sub={overallRisk.toUpperCase()+" risk"} />
        <StatCard label="Estimated Retrofit Cost" value={`₹${(totalCost/1e5).toFixed(1)}L`} color={C.primary} Icon={CircleDollarSign} sub="all interventions" />
        <StatCard label="Carbon Benefit" value={`~${carbonSavedPct}%`} color={C.primary} Icon={Leaf} sub="vs demolish-rebuild" />
      </div>

      {/* Prioritised actions */}
      <Card style={{ marginBottom:20 }}>
        <div style={{ fontWeight:700, marginBottom:14, fontSize:14 }}>Prioritised Action Plan</div>
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          {strategies.length === 0 && <div style={{ fontSize:13, color:C.primary }}>✅ No critical structural interventions required.</div>}
          {strategies.map((s,i) => (
            <div key={i} style={{ display:"flex", gap:12, padding:"10px 14px", borderRadius:8, background:C.bg, border:`1px solid ${C.border}` }}>
              <div style={{ fontWeight:800, fontSize:16, color:C.textDim, minWidth:24 }}>{i+1}.</div>
              <div>
                <div style={{ fontSize:13, fontWeight:700, marginBottom:2 }}>{s.action} <RetroRisk level={s.priority==="CRITICAL"?"critical":"high"} /></div>
                <div style={{ fontSize:12, color:C.textMid }}>{s.reason}</div>
              </div>
            </div>
          ))}
          {wallRecs.slice(0,1).map(k => (
            <div key={k} style={{ display:"flex", gap:12, padding:"10px 14px", borderRadius:8, background:C.bg, border:`1px solid ${C.border}` }}>
              <div style={{ fontWeight:800, fontSize:16, color:C.textDim, minWidth:24 }}>{strategies.length+1}.</div>
              <div><div style={{ fontSize:13, fontWeight:700 }}>Walls: {RETRO_COSTS[k]?.label} <RetroRisk level="medium" /></div><div style={{ fontSize:12, color:C.textMid }}>CDISC sustainable wall cladding/infill</div></div>
            </div>
          ))}
          {roofRecs.slice(0,1).map(k => (
            <div key={k} style={{ display:"flex", gap:12, padding:"10px 14px", borderRadius:8, background:C.bg, border:`1px solid ${C.border}` }}>
              <div style={{ fontWeight:800, fontSize:16, color:C.textDim, minWidth:24 }}>{strategies.length+2}.</div>
              <div><div style={{ fontSize:13, fontWeight:700 }}>Roofing: {RETRO_COSTS[k]?.label} <RetroRisk level="medium" /></div><div style={{ fontSize:12, color:C.textMid }}>CDISC sustainable roofing system</div></div>
            </div>
          ))}
        </div>
      </Card>

      {/* Compliance note */}
      <Card style={{ marginBottom:20 }}>
        <div style={{ fontWeight:700, marginBottom:12, fontSize:14 }}>Compliance with Modern Standards</div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
          {[
            { label:"IS 456:2000 — RCC Design", pass: structScore>=60, note:"Structural adequacy check" },
            { label:"IS 13920 — Seismic Detailing", pass: retroEnv.seismic_zone==="zone_ii"||structScore>=70, note:"Based on seismic zone and condition" },
            { label:"NBC 2016 — Safety", pass: !complianceGap, note:"Age + condition compliance" },
            { label:"ECBC 2017 — Energy Efficiency", pass: parseFloat(retroEnv.avg_temp||25)<30||parseFloat(retroBudget?.target_energy_saving||0)>20, note:"Energy conservation compliance" },
          ].map(c => (
            <div key={c.label} style={{ display:"flex", gap:12, padding:"10px 14px", borderRadius:8, background:c.pass?`${C.primary}06`:`${C.red}06`, border:`1px solid ${c.pass?C.primary:C.red}30` }}>
              <div style={{ display:"flex", alignItems:"center" }}>{c.pass ? <CheckCircle2 size={18} color={C.primary} /> : <XCircle size={18} color={C.red} />}</div>
              <div>
                <div style={{ fontSize:12, fontWeight:700, color:C.text }}>{c.label}</div>
                <div style={{ fontSize:11, color:C.textMid }}>{c.note}</div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function RetroExportPanel({ retroAnalysis, retroNarrative, retroBuilding }) {
  const handleExport = () => {
    if (!retroAnalysis) return;
    const doc = new jsPDF();
    doc.setFillColor(15,25,35); doc.rect(0,0,210,30,"F");
    doc.setTextColor(255,255,255); doc.setFontSize(16); doc.setFont("helvetica","bold");
    doc.text("GreenBuild AI — Retrofit Assessment Report",14,13);
    doc.setFontSize(9); doc.setFont("helvetica","normal");
    doc.text("CDISC Sustainable Retrofitting Analysis",14,21);
    doc.setTextColor(0,0,0);
    let y = 38;
    const add = (text,x,fy,size=10,style="normal") => {
      doc.setFontSize(size); doc.setFont("helvetica",style);
      const lines = doc.splitTextToSize(text,180);
      doc.text(lines,x,fy); return fy + lines.length*(size*0.45);
    };
    doc.setFillColor(248,249,252); doc.rect(14,y-5,182,22,"F");
    doc.setFontSize(9); doc.setFont("helvetica","bold"); doc.setTextColor(14,163,113);
    doc.text("BUILDING OVERVIEW",18,y+2);
    doc.setFont("helvetica","normal"); doc.setTextColor(0,0,0);
    y = add(`${retroBuilding.building_name||"Existing Building"} | Area: ${retroBuilding.area||"—"}m² | ${retroBuilding.floors||"—"} floors | Age: ${retroBuilding.age||"—"} years`,18,y+8,9);
    y += 8;
    doc.setFontSize(11); doc.setFont("helvetica","bold"); doc.setTextColor(14,163,113);
    doc.text("STRUCTURAL ANALYSIS",14,y); doc.setDrawColor(14,163,113); doc.line(14,y+2,196,y+2); y+=10;
    doc.setFont("helvetica","normal"); doc.setTextColor(0,0,0);
    y = add(`Structural Score: ${retroAnalysis.structScore}/100 | Risk Level: ${retroAnalysis.overallRisk.toUpperCase()} | Interventions: ${retroAnalysis.strategies.length}`,16,y,9); y+=6;
    if (retroNarrative) {
      if (y>200) { doc.addPage(); y=20; }
      doc.setFontSize(11); doc.setFont("helvetica","bold"); doc.setTextColor(21,101,192);
      doc.text("AI ENGINEERING NARRATIVE",14,y); doc.setDrawColor(21,101,192); doc.line(14,y+2,196,y+2); y+=10;
      doc.setFont("helvetica","normal"); doc.setTextColor(0,0,0);
      y = add(retroNarrative.substring(0,800),14,y,8); y+=6;
    }
    doc.setFontSize(11); doc.setFont("helvetica","bold"); doc.setTextColor(14,163,113);
    doc.text("COST SUMMARY",14,y); doc.setDrawColor(14,163,113); doc.line(14,y+2,196,y+2); y+=10;
    doc.setFont("helvetica","normal"); doc.setTextColor(0,0,0);
    y = add(`Total Retrofit: Rs ${Math.round(retroAnalysis.totalCost).toLocaleString()} | vs Rebuild: Rs ${Math.round(retroAnalysis.rebuildCost).toLocaleString()} (${retroAnalysis.costVsRebuild}% of rebuild)`,16,y,9); y+=4;
    y = add(`Carbon Saved vs Rebuild: ~${retroAnalysis.carbonSavedPct}% | Annual Maintenance Saving: Rs ${retroAnalysis.maintenanceSaving.toLocaleString()}`,16,y,9);
    doc.save(`GreenBuild_Retrofit_${retroBuilding.building_name||"Report"}.pdf`);
  };
  return (
    <div>
      <SectionTitle sub="Download the retrofit assessment as a PDF report.">Export Retrofit Report</SectionTitle>
      <Card>
        <div style={{ padding:20, textAlign:"center" }}>
          <div style={{ fontSize:40, marginBottom:12 }}>📄</div>
          <div style={{ fontWeight:700, fontSize:16, marginBottom:8 }}>Retrofit Assessment PDF</div>
          <div style={{ fontSize:13, color:C.textDim, marginBottom:20 }}>Includes structural analysis, CDISC material strategy, cost vs rebuild comparison, and AI narrative.</div>
          <Btn onClick={handleExport} disabled={!retroAnalysis}>📥 Download Retrofit Report</Btn>
        </div>
      </Card>
    </div>
  );
}
// ── Home / Landing Page ───────────────────────────────────────────────────────
function HomePage({ onStart, onMode }) {
  const features = [
    { Icon: BrainCircuit,     title: "AI Brief Extraction",     desc: "Paste raw project text — LLM extracts all parameters automatically.", bg: C.pastelGreen },
    { Icon: BarChart2,        title: "CDISC ML Analysis",       desc: "Random Forest model scores all 8 CDISC technologies for your constraints.", bg: C.pastelBlue },
    { Icon: Layers,           title: "Component Intelligence",  desc: "Foundation · Framing · Walls · Roofing — each evaluated independently.", bg: C.pastelPurple },
    { Icon: MapPin,           title: "Site & Compliance",       desc: "Auto-fetch soil & climate data, DXF upload, NBC/ECBC/IS compliance check.", bg: C.pastelAmber },
    { Icon: GitCompare,       title: "Impact Tracker",          desc: "Run 1 vs Run 2 comparison — track carbon, cost, and sustainability gains.", bg: C.pastelGreen },
    { Icon: Truck,            title: "Supplier Finder",         desc: "Verified South India supplier database + Groq AI estimated sources.", bg: C.pastelBlue },
  ];
  return (
    <div style={{ minHeight: "100vh", background: C.bg, display: "flex", flexDirection: "column" }}>
      {/* Top nav */}
      <div style={{ background: C.white, borderBottom: `1px solid ${C.border}`, padding: "0 40px", height: 60, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 32, height: 32, background: C.primary, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center" }}><Leaf size={17} color="#fff" /></div>
          <span style={{ fontWeight: 800, fontSize: 16, color: C.text }}>GreenBuild AI</span>
          <span style={{ fontSize: 11, color: C.textDim, background: C.bg, border: `1px solid ${C.border}`, borderRadius: 20, padding: "2px 10px", marginLeft: 4 }}>CDISC Platform</span>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <Btn variant="secondary" onClick={() => { onMode("newbuild"); onStart(); }}>New Build</Btn>
          <Btn variant="primary"  onClick={() => { onMode("retrofit");  onStart(); }}>Retrofit Assessment</Btn>
        </div>
      </div>

      {/* Hero */}
      <div style={{ background: C.sidebar, padding: "72px 40px 64px", textAlign: "center" }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: `${C.primary}25`, border: `1px solid ${C.primary}40`, borderRadius: 20, padding: "5px 16px", fontSize: 12, color: C.primary, fontWeight: 600, marginBottom: 24 }}>
          <Leaf size={12} /> CDISC Sustainable Construction Intelligence
        </div>
        <h1 style={{ margin: "0 0 18px", fontSize: 44, fontWeight: 800, color: "#fff", letterSpacing: -1.5, lineHeight: 1.15 }}>
          AI-Powered Green Building<br />
          <span style={{ color: C.primary }}>Analysis Platform</span>
        </h1>
        <p style={{ margin: "0 auto 36px", fontSize: 16, color: "rgba(255,255,255,0.55)", maxWidth: 520, lineHeight: 1.7 }}>
          Paste your project brief. Get ML-ranked sustainable material recommendations, compliance checks, carbon impact, and supplier sourcing — all in one workflow.
        </p>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          <Btn style={{ fontSize: 14, padding: "12px 32px" }} onClick={() => { onMode("newbuild"); onStart(); }}>
            <Building2 size={16} /> Start New Build →
          </Btn>
          <Btn variant="ghost" style={{ fontSize: 14, padding: "12px 32px", borderColor: "rgba(255,255,255,0.2)", color: "#fff" }} onClick={() => { onMode("retrofit"); onStart(); }}>
            <Wrench size={16} /> Retrofit Assessment
          </Btn>
        </div>

        {/* Quick stats */}
        <div style={{ display: "flex", gap: 32, justifyContent: "center", marginTop: 48 }}>
          {[["8+", "CDISC Technologies"], ["NBC/ECBC/IS", "Standards Checked"], ["ML + Groq", "AI Stack"], ["South India", "Supplier Database"]].map(([v, l]) => (
            <div key={l} style={{ textAlign: "center" }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: C.primary }}>{v}</div>
              <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", marginTop: 2 }}>{l}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Features grid */}
      <div style={{ padding: "56px 40px", maxWidth: 1100, margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <h2 style={{ margin: "0 0 8px", fontSize: 28, fontWeight: 800, color: C.text, letterSpacing: -0.5 }}>Everything in one workflow</h2>
          <p style={{ margin: 0, fontSize: 14, color: C.textDim }}>From raw brief to procurement-ready recommendations in 9 steps</p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 20 }}>
          {features.map(({ Icon: I, title, desc, bg }) => (
            <div key={title} style={{ background: bg, borderRadius: 14, padding: 24, border: `1px solid ${C.border}` }}>
              <div style={{ width: 44, height: 44, background: C.white, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 14, boxShadow: "0 1px 4px rgba(0,0,0,0.08)" }}>
                <I size={22} color={C.primary} />
              </div>
              <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 6, color: C.text }}>{title}</div>
              <div style={{ fontSize: 13, color: C.textMid, lineHeight: 1.6 }}>{desc}</div>
            </div>
          ))}
        </div>
      </div>

      {/* CTA bottom */}
      <div style={{ background: C.white, borderTop: `1px solid ${C.border}`, padding: "32px 40px", textAlign: "center" }}>
        <Btn style={{ fontSize: 14, padding: "12px 40px" }} onClick={() => { onMode("newbuild"); onStart(); }}>
          Get Started — New Build Project →
        </Btn>
        <div style={{ marginTop: 12, fontSize: 12, color: C.textDim }}>No setup required · Works with any project brief</div>
      </div>
    </div>
  );
}