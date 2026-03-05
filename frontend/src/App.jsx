import { useState } from "react";
import axios from "axios";
import jsPDF from "jspdf";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ResponsiveContainer, Cell, RadialBarChart, RadialBar,
} from "recharts";

const API = "http://localhost:8000";

// ── Design tokens ─────────────────────────────────────────────────────────────
const C = {
  bg:         "#F8F9FC",
  sidebar:    "#0F1923",
  sidebarAct: "#1A2D42",
  white:      "#FFFFFF",
  border:     "#E4E9F0",
  borderDark: "#CBD5E1",
  text:       "#0F1923",
  textMid:    "#4A5568",
  textDim:    "#94A3B8",
  primary:    "#0EA371",   // green
  primaryDk:  "#0B8A5E",
  accent:     "#1565C0",   // blue
  amber:      "#D97706",
  red:        "#DC2626",
  surface:    "#FFFFFF",
  hover:      "#F1F5F9",
};

const GRADE_COLOR  = { A: "#0EA371", B: "#10B981", C: "#D97706", D: "#F97316", F: "#DC2626" };
const MAT_COLORS   = ["#0EA371","#1565C0","#7C3AED","#D97706","#DC2626","#0891B2"];
const MATERIALS    = ["concrete","steel","wood","clt","composite","recycled_aggregate"];

// ── Nav items ─────────────────────────────────────────────────────────────────
const NAV = [
  { id: "brief",      label: "Project Brief",    icon: "📋", step: 1 },
  { id: "params",     label: "Parameters",       icon: "⚙️", step: 2 },
  { id: "analysis",   label: "Analysis",         icon: "📊", step: 3 },
  { id: "reasoning",  label: "AI Reasoning",     icon: "🧠", step: 4 },
  { id: "context",    label: "Local Context",    icon: "🌍", step: 5 },
  { id: "tracker",    label: "Impact Tracker",   icon: "🔄", step: 6 },
  { id: "export",     label: "Export",           icon: "📤", step: 7 },
];

// ── Small reusable components ─────────────────────────────────────────────────
const Card = ({ children, style = {}, className = "" }) => (
  <div style={{
    background: C.white, border: `1px solid ${C.border}`,
    borderRadius: 12, padding: 24, boxShadow: "0 1px 3px rgba(0,0,0,0.06)", ...style
  }} className={className}>
    {children}
  </div>
);

const SectionTitle = ({ children, sub }) => (
  <div style={{ marginBottom: 20 }}>
    <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: C.text, letterSpacing: -0.3 }}>{children}</h2>
    {sub && <p style={{ margin: "4px 0 0", fontSize: 13, color: C.textDim }}>{sub}</p>}
  </div>
);

const Label = ({ children }) => (
  <div style={{ fontSize: 11, fontWeight: 600, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 6 }}>
    {children}
  </div>
);

const Value = ({ children, color, size = 15 }) => (
  <div style={{ fontSize: size, fontWeight: 700, color: color || C.text }}>{children}</div>
);

const Pill = ({ children, color = C.primary, bg }) => (
  <span style={{
    display: "inline-flex", alignItems: "center", padding: "3px 10px", borderRadius: 20,
    fontSize: 11, fontWeight: 600,
    background: bg || `${color}18`,
    color: color,
    border: `1px solid ${color}40`,
  }}>{children}</span>
);

const Btn = ({ onClick, disabled, variant = "primary", children, style = {} }) => {
  const styles = {
    primary:   { background: C.primary,  color: "#fff", border: "none" },
    secondary: { background: C.white,    color: C.text, border: `1px solid ${C.border}` },
    accent:    { background: C.accent,   color: "#fff", border: "none" },
    ghost:     { background: "transparent", color: C.primary, border: `1px solid ${C.primary}` },
  };
  return (
    <button onClick={onClick} disabled={disabled} style={{
      ...styles[variant],
      borderRadius: 8, padding: "9px 20px",
      fontSize: 13, fontWeight: 600, cursor: disabled ? "not-allowed" : "pointer",
      opacity: disabled ? 0.5 : 1, transition: "all 0.15s",
      display: "inline-flex", alignItems: "center", gap: 6, ...style
    }}>
      {children}
    </button>
  );
};

const StatCard = ({ label, value, sub, color, icon }) => (
  <Card style={{ padding: 18 }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
      <div>
        <Label>{label}</Label>
        <Value size={22} color={color}>{value}</Value>
        {sub && <div style={{ fontSize: 12, color: C.textDim, marginTop: 3 }}>{sub}</div>}
      </div>
      {icon && <div style={{ fontSize: 22, opacity: 0.7 }}>{icon}</div>}
    </div>
  </Card>
);

const FeasibilityDot = ({ label }) => {
  const color = label === "High" ? C.primary : label === "Medium" ? C.amber : C.red;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 600, color }}>
      <span style={{ width: 7, height: 7, borderRadius: "50%", background: color, display: "inline-block" }} />
      {label}
    </span>
  );
};

const Input = ({ label, value, onChange, type = "text", options, style = {} }) => (
  <div style={{ ...style }}>
    <Label>{label}</Label>
    {options ? (
      <select value={value} onChange={e => onChange(e.target.value)} style={{
        width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${C.border}`,
        fontSize: 13, color: C.text, background: C.white, outline: "none",
      }}>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    ) : (
      <input type={type} value={value} onChange={e => onChange(e.target.value)} style={{
        width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${C.border}`,
        fontSize: 13, color: C.text, background: C.white, outline: "none", boxSizing: "border-box",
      }} />
    )}
  </div>
);

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [activeNav,       setActiveNav]       = useState("brief");
  const [brief,           setBrief]           = useState("");
  const [editedParams,    setEditedParams]     = useState(null);
  const [constraints,     setConstraints]      = useState({ max_budget: "", max_duration: "", min_sustainability: "" });
  const [options,         setOptions]          = useState(null);
  const [bestOption,      setBestOption]       = useState(null);
  const [reasoning,       setReasoning]        = useState(null);
  const [localContext,    setLocalContext]      = useState(null);
  const [expandedR,       setExpandedR]        = useState({});
  const [trackerMat,      setTrackerMat]       = useState("concrete");
  const [trackerBefore,   setTrackerBefore]    = useState(null);
  const [trackerResult,   setTrackerResult]    = useState(null);
  const [loadingTracker,  setLoadingTracker]   = useState(false);
  const [loading,         setLoading]          = useState({ extract: false, negotiate: false, reasoning: false });
  const [error,           setError]            = useState("");

  const completedSteps = {
    brief:    !!brief.trim(),
    params:   !!editedParams,
    analysis: !!options,
    reasoning:!!reasoning,
    context:  !!localContext,
    tracker:  !!trackerResult,
    export:   !!options,
  };

  // ── Handlers ────────────────────────────────────────────────────────────────
  const handleExtract = async () => {
    if (!brief.trim()) return;
    setLoading(l => ({ ...l, extract: true }));
    setError("");
    try {
      const res = await axios.post(`${API}/extract`, { brief });
      const p   = res.data.params;
      setEditedParams({ ...p, material: "concrete" });
      setConstraints({ max_budget: p.budget, max_duration: p.duration, min_sustainability: 60 });
      axios.post(`${API}/local-context`, { location: p.location, climate_zone: p.climate_zone, building_type: p.building_type })
        .then(r => setLocalContext(r.data)).catch(() => {});
      setActiveNav("params");
    } catch { setError("Extraction failed. Check backend connection."); }
    setLoading(l => ({ ...l, extract: false }));
  };

  const handleNegotiate = async () => {
    setLoading(l => ({ ...l, negotiate: true }));
    setError("");
    try {
      const res = await axios.post(`${API}/negotiate`, {
        params: editedParams,
        max_budget: Number(constraints.max_budget),
        max_duration: Number(constraints.max_duration),
        min_sustainability: Number(constraints.min_sustainability),
      });
      setOptions(res.data.options);
      setBestOption(res.data.best_option);
      setTrackerBefore(res.data.options.find(o => o.material === res.data.best_option) || res.data.options[0]);
      setLoading(l => ({ ...l, reasoning: true }));
      setActiveNav("analysis");
      axios.post(`${API}/reasoning`, { params: editedParams, options: res.data.options, best_option: res.data.best_option })
        .then(r => setReasoning(r.data.reasoning)).catch(() => {})
        .finally(() => setLoading(l => ({ ...l, reasoning: false })));
    } catch { setError("Analysis failed. Check backend."); }
    setLoading(l => ({ ...l, negotiate: false }));
  };

  const handleTracker = async () => {
    setLoadingTracker(true);
    try {
      const res = await axios.post(`${API}/tracker`, {
        params: { ...editedParams, material: trackerMat },
        max_budget: Number(constraints.max_budget),
        max_duration: Number(constraints.max_duration),
        min_sustainability: Number(constraints.min_sustainability),
      });
      setTrackerResult(res.data);
    } catch {}
    setLoadingTracker(false);
  };

  const updateParam = (key, val) => setEditedParams(p => ({ ...p, [key]: isNaN(val) ? val : (val === "" ? "" : Number(val)) }));

  // ── PDF Exports ──────────────────────────────────────────────────────────────
  const exportTechnical = () => {
    const doc = new jsPDF();
    doc.setFontSize(16); doc.text("GreenBuild AI — Technical Report", 14, 20);
    doc.setFontSize(10);
    doc.text(`Building: ${editedParams.building_type} | Area: ${editedParams.area}m² | Floors: ${editedParams.floors}`, 14, 32);
    doc.text(`Budget: Rs ${Number(editedParams.budget).toLocaleString()} | Location: ${editedParams.location} | Climate: ${editedParams.climate_zone}`, 14, 39);
    if (options) {
      doc.setFontSize(13); doc.text("Tradeoff Analysis", 14, 58);
      doc.setFontSize(8); let y = 66;
      options.forEach(o => {
        doc.text(`${o.material.toUpperCase()} | Rs ${Math.round(o.cost).toLocaleString()} | ${Math.round(o.embodied_carbon).toLocaleString()} kg CO2 | Score: ${o.sustainability_score.toFixed(1)} (${o.grade}) | ${o.feasibility_label}`, 14, y);
        y += 7;
      });
    }
    doc.save("greenbuild-technical-report.pdf");
  };

  const exportExecutive = () => {
    const doc = new jsPDF();
    doc.setFontSize(16); doc.text("GreenBuild AI — Executive Summary", 14, 20);
    doc.setFontSize(10);
    doc.text(`${editedParams.building_type} | ${editedParams.area}m² | ${editedParams.floors} floors`, 14, 32);
    if (bestOption && options) {
      const best = options.find(o => o.material === bestOption);
      if (best) {
        doc.setFontSize(12); doc.text("Recommended Material", 14, 52);
        doc.setFontSize(10);
        doc.text(`${bestOption.toUpperCase()} — Grade ${best.grade} (${best.sustainability_score.toFixed(1)}/100)`, 14, 60);
        doc.text(`Cost: Rs ${Math.round(best.cost).toLocaleString()} | Carbon: ${Math.round(best.embodied_carbon).toLocaleString()} kg CO2`, 14, 67);
      }
    }
    doc.save("greenbuild-executive-summary.pdf");
  };

  // ── Panel renderer ────────────────────────────────────────────────────────
  const renderPanel = () => {
    switch (activeNav) {
      case "brief":    return <BriefPanel />;
      case "params":   return <ParamsPanel />;
      case "analysis": return <AnalysisPanel />;
      case "reasoning":return <ReasoningPanel />;
      case "context":  return <ContextPanel />;
      case "tracker":  return <TrackerPanel />;
      case "export":   return <ExportPanel />;
      default:         return <BriefPanel />;
    }
  };

  // ── PANEL: Brief ──────────────────────────────────────────────────────────
  const BriefPanel = () => (
    <div>
      <SectionTitle sub="Paste your raw project brief. The AI will extract all structured parameters automatically.">
        Project Brief
      </SectionTitle>
      <Card>
        <Label>Project Description</Label>
        <textarea
          rows={8}
          placeholder="e.g. The proposed development is a 5-storey commercial office building in Kochi with a total floor area of 6,000 m², estimated budget of Rs 4.5 crore, targeting completion within 18 months..."
          value={brief}
          onChange={e => setBrief(e.target.value)}
          style={{
            width: "100%", boxSizing: "border-box", resize: "vertical",
            borderRadius: 8, border: `1px solid ${C.border}`, padding: "12px 14px",
            fontSize: 14, color: C.text, lineHeight: 1.7, outline: "none",
            fontFamily: "inherit", background: C.bg,
          }}
        />
        <div style={{ marginTop: 16, display: "flex", alignItems: "center", gap: 12 }}>
          <Btn onClick={handleExtract} disabled={loading.extract || !brief.trim()}>
            {loading.extract ? "⏳ Extracting..." : "Extract Parameters →"}
          </Btn>
          {error && <span style={{ fontSize: 13, color: C.red }}>{error}</span>}
        </div>
      </Card>

      <div style={{ marginTop: 24, display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 16 }}>
        {[
          { icon: "🤖", title: "AI Extraction", desc: "LLM reads your brief and outputs structured project parameters automatically" },
          { icon: "📊", title: "ML Prediction", desc: "Random Forest model scores 6 materials across cost, carbon, and sustainability" },
          { icon: "⚖️", title: "Smart Negotiation", desc: "Constraint-aware ranking finds the best feasible option for your budget and timeline" },
        ].map(({ icon, title, desc }) => (
          <Card key={title} style={{ padding: 18 }}>
            <div style={{ fontSize: 26, marginBottom: 8 }}>{icon}</div>
            <div style={{ fontWeight: 700, fontSize: 14, color: C.text, marginBottom: 4 }}>{title}</div>
            <div style={{ fontSize: 12, color: C.textDim, lineHeight: 1.6 }}>{desc}</div>
          </Card>
        ))}
      </div>
    </div>
  );

  // ── PANEL: Params ─────────────────────────────────────────────────────────
  const ParamsPanel = () => {
    if (!editedParams) return (
      <div style={{ textAlign: "center", padding: 80, color: C.textDim }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>📋</div>
        <div style={{ fontSize: 15 }}>Extract a project brief first to populate parameters.</div>
        <Btn onClick={() => setActiveNav("brief")} style={{ marginTop: 20 }} variant="ghost">Go to Brief →</Btn>
      </div>
    );
    return (
      <div>
        <SectionTitle sub="Review and adjust extracted parameters before running the analysis.">Project Parameters</SectionTitle>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
          <Card>
            <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 13, color: C.textMid }}>BUILDING SPECS</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <Input label="Floor Area (m²)" value={editedParams.area} onChange={v => updateParam("area", v)} type="number" />
              <Input label="Floors" value={editedParams.floors} onChange={v => updateParam("floors", v)} type="number" />
              <Input label="Workers" value={editedParams.workers} onChange={v => updateParam("workers", v)} type="number" />
              <Input label="Duration (days)" value={editedParams.duration} onChange={v => updateParam("duration", v)} type="number" />
              <Input label="Building Type" value={editedParams.building_type} onChange={v => updateParam("building_type", v)}
                options={["residential","commercial","industrial","institutional"]} style={{ gridColumn: "span 2" }} />
            </div>
          </Card>
          <Card>
            <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 13, color: C.textMid }}>SITE & ENVIRONMENT</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <Input label="Location" value={editedParams.location} onChange={v => updateParam("location", v)} options={["urban","suburban","rural"]} />
              <Input label="Climate Zone" value={editedParams.climate_zone} onChange={v => updateParam("climate_zone", v)} options={["hot_humid","hot_dry","temperate","cold","composite"]} />
              <Input label="Soil Type" value={editedParams.soil_type} onChange={v => updateParam("soil_type", v)} options={["clay","sandy","rocky","loamy"]} />
              <Input label="Structural System" value={editedParams.structural_system} onChange={v => updateParam("structural_system", v)} options={["frame","load_bearing","hybrid"]} />
              <Input label="Budget (Rs)" value={editedParams.budget} onChange={v => updateParam("budget", v)} type="number" style={{ gridColumn: "span 2" }} />
            </div>
          </Card>
        </div>

        <Card style={{ marginTop: 20 }}>
          <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 13, color: C.textMid }}>ANALYSIS CONSTRAINTS</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 16 }}>
            <Input label="Max Budget (Rs)" value={constraints.max_budget} onChange={v => setConstraints(c => ({ ...c, max_budget: v }))} type="number" />
            <Input label="Max Duration (days)" value={constraints.max_duration} onChange={v => setConstraints(c => ({ ...c, max_duration: v }))} type="number" />
            <Input label="Min Sustainability Score" value={constraints.min_sustainability} onChange={v => setConstraints(c => ({ ...c, min_sustainability: v }))} type="number" />
          </div>
          <div style={{ marginTop: 18 }}>
            <Btn onClick={handleNegotiate} disabled={loading.negotiate}>
              {loading.negotiate ? "⏳ Running Analysis..." : "Run Material Analysis →"}
            </Btn>
          </div>
        </Card>
      </div>
    );
  };

  // ── PANEL: Analysis ───────────────────────────────────────────────────────
  const AnalysisPanel = () => {
    if (!options) return (
      <div style={{ textAlign: "center", padding: 80, color: C.textDim }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>📊</div>
        <div>No analysis yet. Set parameters and run the analysis first.</div>
        <Btn onClick={() => setActiveNav("params")} style={{ marginTop: 20 }} variant="ghost">Go to Parameters →</Btn>
      </div>
    );
    const best = options.find(o => o.material === bestOption);
    const radarData = options.map(o => ({
      material: o.material.toUpperCase().replace("_"," "),
      Sustainability: o.sustainability_score,
      Feasibility: o.feasibility_score * 33,
    }));

    return (
      <div>
        <SectionTitle sub="ML model predictions across all 6 materials ranked by sustainability and feasibility.">
          Material Analysis
        </SectionTitle>

        {/* KPI row */}
        {best && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16, marginBottom: 20 }}>
            <StatCard label="Recommended Material" value={bestOption.toUpperCase()} color={C.primary} icon="⭐" />
            <StatCard label="Sustainability Grade" value={`Grade ${best.grade}`} sub={`${best.sustainability_score.toFixed(1)} / 100`} color={GRADE_COLOR[best.grade]} icon="🌿" />
            <StatCard label="Estimated Cost" value={`₹${(best.cost/1e6).toFixed(2)}M`} color={C.text} icon="💰" />
            <StatCard label="Embodied Carbon" value={`${(best.embodied_carbon/1000).toFixed(1)}t CO₂`} color={C.accent} icon="🏭" />
          </div>
        )}

        {/* Table */}
        <Card style={{ marginBottom: 20 }}>
          <SectionTitle sub="All materials sorted by sustainability score">Tradeoff Comparison</SectionTitle>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: `2px solid ${C.border}` }}>
                  {["Material","Cost (Rs)","Carbon (kg CO₂)","Score","Grade","Budget","Timeline","Feasibility"].map(h => (
                    <th key={h} style={{ padding: "10px 12px", textAlign: h === "Material" ? "left" : "center", fontSize: 11, fontWeight: 600, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.5 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {options.map((o, i) => (
                  <tr key={o.material} style={{
                    borderBottom: `1px solid ${C.border}`,
                    background: o.material === bestOption ? `${C.primary}08` : i % 2 === 0 ? C.bg : C.white,
                  }}>
                    <td style={{ padding: "12px 12px", fontWeight: 700, color: o.material === bestOption ? C.primary : C.text }}>
                      {o.material === bestOption && <span style={{ marginRight: 6, color: C.primary }}>●</span>}
                      {o.material.replace("_"," ").toUpperCase()}
                    </td>
                    <td style={{ textAlign: "center", padding: "12px", fontSize: 12 }}>₹{Math.round(o.cost).toLocaleString()}</td>
                    <td style={{ textAlign: "center", padding: "12px", fontSize: 12 }}>{Math.round(o.embodied_carbon).toLocaleString()}</td>
                    <td style={{ textAlign: "center", padding: "12px" }}>
                      <div style={{ display: "inline-block", background: `${GRADE_COLOR[o.grade]}15`, borderRadius: 6, padding: "3px 10px", fontWeight: 700, color: GRADE_COLOR[o.grade] }}>
                        {o.sustainability_score.toFixed(1)}
                      </div>
                    </td>
                    <td style={{ textAlign: "center", padding: "12px" }}>
                      <span style={{ fontWeight: 800, fontSize: 15, color: GRADE_COLOR[o.grade] }}>{o.grade}</span>
                    </td>
                    <td style={{ textAlign: "center", padding: "12px" }}>
                      <Pill color={o.within_budget ? C.primary : C.red}>{o.within_budget ? "✓ Pass" : "✗ Over"}</Pill>
                    </td>
                    <td style={{ textAlign: "center", padding: "12px" }}>
                      <Pill color={o.within_timeline ? C.primary : C.red}>{o.within_timeline ? "✓ Pass" : "✗ Over"}</Pill>
                    </td>
                    <td style={{ textAlign: "center", padding: "12px" }}>
                      <FeasibilityDot label={o.feasibility_label} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Charts */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
          <Card>
            <SectionTitle sub="Embodied carbon by material">Carbon Footprint</SectionTitle>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={options.map((o,i) => ({ name: o.material.toUpperCase().replace("_"," "), value: Math.round(o.embodied_carbon), fill: MAT_COLORS[i] }))} margin={{ top: 0, right: 10, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 9, fill: C.textDim }} angle={-20} textAnchor="end" />
                <YAxis tick={{ fontSize: 10, fill: C.textDim }} />
                <Tooltip contentStyle={{ background: C.white, border: `1px solid ${C.border}`, fontSize: 12 }} />
                <Bar dataKey="value" radius={[4,4,0,0]}>
                  {options.map((o,i) => <Cell key={o.material} fill={MAT_COLORS[i]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
          <Card>
            <SectionTitle sub="Estimated construction cost by material">Cost Comparison</SectionTitle>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={options.map((o,i) => ({ name: o.material.toUpperCase().replace("_"," "), value: Math.round(o.cost / 1000), fill: MAT_COLORS[i] }))} margin={{ top: 0, right: 10, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 9, fill: C.textDim }} angle={-20} textAnchor="end" />
                <YAxis tick={{ fontSize: 10, fill: C.textDim }} />
                <Tooltip contentStyle={{ background: C.white, border: `1px solid ${C.border}`, fontSize: 12 }} formatter={v => [`₹${v}K`, "Cost"]} />
                <Bar dataKey="value" radius={[4,4,0,0]}>
                  {options.map((o,i) => <Cell key={o.material} fill={MAT_COLORS[i]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>
      </div>
    );
  };

  // ── PANEL: Reasoning ──────────────────────────────────────────────────────
  const ReasoningPanel = () => (
    <div>
      <SectionTitle sub="AI-generated engineering justification for each material option.">
        Engineering Reasoning
        {loading.reasoning && <span style={{ fontSize: 12, color: C.textDim, marginLeft: 10, fontWeight: 400 }}>⏳ Generating...</span>}
      </SectionTitle>
      {!reasoning ? (
        <Card style={{ textAlign: "center", padding: 60, color: C.textDim }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>🧠</div>
          {loading.reasoning ? "AI is generating engineering justifications..." : "Run the analysis first to see reasoning."}
        </Card>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {Object.entries(reasoning).map(([mat, data]) => (
            <Card key={mat} style={{ padding: 0, overflow: "hidden", border: mat === bestOption ? `2px solid ${C.primary}` : `1px solid ${C.border}` }}>
              <div
                onClick={() => setExpandedR(e => ({ ...e, [mat]: !e[mat] }))}
                style={{
                  padding: "14px 20px", cursor: "pointer", display: "flex",
                  justifyContent: "space-between", alignItems: "center",
                  background: mat === bestOption ? `${C.primary}08` : C.white,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  {mat === bestOption && <span style={{ background: C.primary, color: "#fff", fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 20 }}>RECOMMENDED</span>}
                  <span style={{ fontWeight: 700, color: mat === bestOption ? C.primary : C.text, fontSize: 13 }}>
                    {mat.toUpperCase().replace("_"," ")}
                  </span>
                  <span style={{ fontSize: 12, color: C.textDim }}>{data.headline}</span>
                </div>
                <span style={{ color: C.textDim, fontSize: 13 }}>{expandedR[mat] ? "▲" : "▼"}</span>
              </div>
              {expandedR[mat] && (
                <div style={{ padding: "16px 20px", borderTop: `1px solid ${C.border}`, background: C.bg }}>
                  <ul style={{ margin: "0 0 12px", paddingLeft: 20, color: C.textMid, fontSize: 13, lineHeight: 2 }}>
                    {data.reasons.map((r, i) => <li key={i}>{r}</li>)}
                  </ul>
                  {data.risk && (
                    <div style={{ background: `${C.amber}12`, border: `1px solid ${C.amber}40`, borderRadius: 8, padding: "10px 14px", fontSize: 12, color: C.amber }}>
                      ⚠ Risk: {data.risk}
                    </div>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );

  // ── PANEL: Local Context ──────────────────────────────────────────────────
  const ContextPanel = () => (
    <div>
      <SectionTitle sub="Climate and regional adjustments for your project location.">Local Context</SectionTitle>
      {!localContext ? (
        <Card style={{ textAlign: "center", padding: 60, color: C.textDim }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>🌍</div>
          Extract a brief first to load local context.
        </Card>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 20 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <Card>
              <Label>Advisory Narrative</Label>
              <p style={{ margin: 0, fontSize: 14, color: C.textMid, lineHeight: 1.8, background: C.bg, borderRadius: 8, padding: 14 }}>
                {localContext.narrative}
              </p>
            </Card>
            <Card>
              <Label>Climate Rules — {localContext.climate_zone}</Label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 10 }}>
                {[
                  ["Insulation Priority", localContext.climate_rules.insulation_priority],
                  ["Cooling Load", localContext.climate_rules.cooling_load],
                  ["Glazing", localContext.climate_rules.glazing],
                  ["Cost Premium", localContext.location_rules.cost_premium],
                ].map(([k,v]) => (
                  <div key={k} style={{ background: C.bg, borderRadius: 8, padding: 12, border: `1px solid ${C.border}` }}>
                    <Label>{k}</Label>
                    <Value size={13}>{v}</Value>
                  </div>
                ))}
              </div>
            </Card>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <Card>
              <Label>Recommended Materials</Label>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
                {localContext.climate_rules.recommended_materials.map(m => (
                  <div key={m} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", background: `${C.primary}08`, border: `1px solid ${C.primary}30`, borderRadius: 8 }}>
                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: C.primary, flexShrink: 0 }} />
                    <span style={{ fontSize: 13, fontWeight: 600, color: C.primary }}>{m.replace("_"," ").toUpperCase()}</span>
                  </div>
                ))}
              </div>
            </Card>
            {localContext.climate_rules.avoid_materials?.length > 0 && (
              <Card>
                <Label>Materials to Avoid</Label>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
                  {localContext.climate_rules.avoid_materials.map(m => (
                    <div key={m} style={{ padding: "8px 12px", background: `${C.red}08`, border: `1px solid ${C.red}30`, borderRadius: 8, fontSize: 12, color: C.red }}>
                      ✗ {m}
                    </div>
                  ))}
                </div>
              </Card>
            )}
            <Card>
              <Label>Location Logistics</Label>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
                {[
                  ["Transport Emissions", localContext.location_rules.transport_emissions],
                  ["Material Availability", localContext.location_rules.material_availability],
                ].map(([k,v]) => (
                  <div key={k}>
                    <Label>{k}</Label>
                    <Value size={13} color={v === "high" ? C.red : v === "low" ? C.primary : C.amber}>{v.toUpperCase()}</Value>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );

  // ── PANEL: Tracker ────────────────────────────────────────────────────────
  const TrackerPanel = () => (
    <div>
      <SectionTitle sub="Simulate a material substitution and see real-time impact on sustainability, carbon and cost.">
        Live Impact Tracker
      </SectionTitle>
      <Card style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 16, alignItems: "flex-end" }}>
          <Input
            label="Substitute Material"
            value={trackerMat}
            onChange={setTrackerMat}
            options={MATERIALS}
            style={{ minWidth: 200 }}
          />
          <Btn onClick={handleTracker} disabled={loadingTracker || !editedParams} variant="accent">
            {loadingTracker ? "⏳ Recalculating..." : "Recalculate Impact →"}
          </Btn>
        </div>
      </Card>

      {trackerResult && trackerBefore && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {[
                { label: "Before (Best Option)", d: trackerBefore },
                { label: "After (Substitution)", d: trackerResult },
              ].map(({ label, d }) => (
                <Card key={label} style={{ padding: 16 }}>
                  <Label>{label}</Label>
                  <div style={{ fontWeight: 700, color: C.primary, marginBottom: 8, fontSize: 12 }}>{d.material?.toUpperCase().replace("_"," ")}</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {[
                      ["Score", `${d.sustainability_score?.toFixed(1)}`, GRADE_COLOR[d.grade]],
                      ["Grade", d.grade, GRADE_COLOR[d.grade]],
                      ["Carbon", `${Math.round(d.embodied_carbon).toLocaleString()} kg`, C.textMid],
                      ["Cost", `₹${Math.round(d.cost).toLocaleString()}`, C.textMid],
                    ].map(([k,v,c]) => (
                      <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                        <span style={{ color: C.textDim }}>{k}</span>
                        <span style={{ fontWeight: 700, color: c }}>{v}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
            <Card style={{ padding: 16 }}>
              <Label>Delta Summary</Label>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10, marginTop: 8 }}>
                {[
                  { label: "Score Δ", val: (trackerResult.sustainability_score - trackerBefore.sustainability_score).toFixed(1), better: trackerResult.sustainability_score >= trackerBefore.sustainability_score },
                  { label: "Carbon Δ", val: `${Math.round(trackerResult.embodied_carbon - trackerBefore.embodied_carbon).toLocaleString()} kg`, better: trackerResult.embodied_carbon <= trackerBefore.embodied_carbon },
                  { label: "Cost Δ", val: `₹${Math.round(trackerResult.cost - trackerBefore.cost).toLocaleString()}`, better: trackerResult.cost <= trackerBefore.cost },
                ].map(({ label, val, better }) => (
                  <div key={label} style={{ textAlign: "center", padding: "12px 8px", borderRadius: 8, background: better ? `${C.primary}10` : `${C.red}10`, border: `1px solid ${better ? C.primary : C.red}30` }}>
                    <Label>{label}</Label>
                    <Value size={14} color={better ? C.primary : C.red}>{better ? "▲" : "▼"} {val}</Value>
                  </div>
                ))}
              </div>
              {trackerResult.suggestion && (
                <div style={{ marginTop: 12, padding: "10px 14px", background: `${C.amber}10`, border: `1px solid ${C.amber}40`, borderRadius: 8, fontSize: 12, color: C.amber }}>
                  💡 {trackerResult.suggestion}
                </div>
              )}
            </Card>
          </div>
          <Card>
            <SectionTitle sub="Before vs After">Sustainability Score</SectionTitle>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={[
                { metric: "Sustainability Score", before: trackerBefore.sustainability_score, after: trackerResult.sustainability_score },
              ]} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                <XAxis dataKey="metric" tick={{ fontSize: 11, fill: C.textDim }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: C.textDim }} />
                <Tooltip contentStyle={{ background: C.white, border: `1px solid ${C.border}`, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="before" name="Before" fill={C.accent} radius={[4,4,0,0]} />
                <Bar dataKey="after" name="After" fill={C.primary} radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
            <div style={{ marginTop: 10, textAlign: "center" }}>
              <Pill color={trackerResult.meets_target ? C.primary : C.red}>
                {trackerResult.meets_target ? "✓ Meets Sustainability Target" : "✗ Below Sustainability Target"}
              </Pill>
            </div>
          </Card>
        </div>
      )}
    </div>
  );

  // ── PANEL: Export ─────────────────────────────────────────────────────────
  const ExportPanel = () => (
    <div>
      <SectionTitle sub="Download PDF reports for your team and stakeholders.">Export Reports</SectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        {[
          { title: "Technical Report", desc: "Full ML analysis, all material predictions, engineering justification, and constraint evaluation. For structural engineers and project managers.", icon: "📄", action: exportTechnical, variant: "accent" },
          { title: "Executive Summary", desc: "High-level recommendation, sustainability grade, cost estimate, and local context narrative. For stakeholders and decision makers.", icon: "📊", action: exportExecutive, variant: "primary" },
        ].map(({ title, desc, icon, action, variant }) => (
          <Card key={title} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ fontSize: 36 }}>{icon}</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 6 }}>{title}</div>
              <div style={{ fontSize: 13, color: C.textDim, lineHeight: 1.7 }}>{desc}</div>
            </div>
            <Btn onClick={action} disabled={!options} variant={variant}>Download PDF →</Btn>
          </Card>
        ))}
      </div>
    </div>
  );

  // ── RENDER ────────────────────────────────────────────────────────────────
  return (
    <div style={{ display: "flex", minHeight: "100vh", fontFamily: "'DM Sans', 'Segoe UI', sans-serif", background: C.bg, color: C.text }}>

      {/* Sidebar */}
      <aside style={{ width: 240, background: C.sidebar, display: "flex", flexDirection: "column", position: "fixed", top: 0, left: 0, bottom: 0, zIndex: 50 }}>
        {/* Logo */}
        <div style={{ padding: "24px 20px 20px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 34, height: 34, background: C.primary, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17 }}>🏗</div>
            <div>
              <div style={{ fontWeight: 800, fontSize: 15, color: "#fff", letterSpacing: -0.3 }}>GreenBuild</div>
              <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", letterSpacing: 1 }}>AI PLATFORM</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: "16px 12px", display: "flex", flexDirection: "column", gap: 2 }}>
          {NAV.map(item => {
            const done = completedSteps[item.id];
            const active = activeNav === item.id;
            return (
              <button key={item.id} onClick={() => setActiveNav(item.id)} style={{
                display: "flex", alignItems: "center", gap: 10,
                padding: "10px 12px", borderRadius: 8, border: "none", cursor: "pointer",
                background: active ? C.sidebarAct : "transparent",
                color: active ? "#fff" : "rgba(255,255,255,0.55)",
                textAlign: "left", width: "100%", transition: "all 0.15s",
              }}>
                <span style={{ fontSize: 14 }}>{item.icon}</span>
                <span style={{ fontSize: 13, fontWeight: active ? 600 : 400, flex: 1 }}>{item.label}</span>
                {done && <span style={{ width: 7, height: 7, borderRadius: "50%", background: C.primary, flexShrink: 0 }} />}
              </button>
            );
          })}
        </nav>

        {/* Status */}
        <div style={{ padding: "16px 20px", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
          {options ? (
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: C.primary }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: C.primary }} />
              Analysis Ready
            </div>
          ) : (
            <div style={{ fontSize: 12, color: "rgba(255,255,255,0.3)" }}>No analysis yet</div>
          )}
        </div>
      </aside>

      {/* Main content */}
      <main style={{ marginLeft: 240, flex: 1, padding: "32px 36px", maxWidth: "calc(100vw - 240px)" }}>
        {/* Top bar */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 28 }}>
          <div>
            <div style={{ fontSize: 11, color: C.textDim, textTransform: "uppercase", letterSpacing: 1, marginBottom: 2 }}>
              Step {NAV.find(n => n.id === activeNav)?.step} of {NAV.length}
            </div>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, letterSpacing: -0.5 }}>
              {NAV.find(n => n.id === activeNav)?.label}
            </h1>
          </div>
          {editedParams && (
            <div style={{ display: "flex", gap: 8 }}>
              <Pill>{editedParams.building_type}</Pill>
              <Pill>{editedParams.location}</Pill>
              <Pill>{editedParams.climate_zone}</Pill>
            </div>
          )}
        </div>

        {error && (
          <div style={{ background: `${C.red}10`, border: `1px solid ${C.red}40`, borderRadius: 8, padding: "12px 16px", marginBottom: 20, fontSize: 13, color: C.red }}>
            {error}
          </div>
        )}

        {renderPanel()}
      </main>
    </div>
  );
}
