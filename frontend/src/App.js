import { useState } from "react";
import axios from "axios";
import jsPDF from "jspdf";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  RadialBarChart, RadialBar, ResponsiveContainer, Cell
} from "recharts";

const API = "http://localhost:8000";

// ── Theme ─────────────────────────────────────────────────────────────────────
const T = {
  bg:       "#1a1a2e",
  surface:  "#16213e",
  card:     "#0f3460",
  border:   "#2a4a7f",
  amber:    "#f5a623",
  amberDim: "#c4831a",
  text:     "#e8e8e8",
  textDim:  "#8899aa",
  green:    "#4ade80",
  red:      "#f87171",
  blue:     "#60a5fa",
};

const GRADE_COLOR = { A: "#4ade80", B: "#86efac", C: "#f5a623", D: "#f97316", F: "#f87171" };
const MAT_COLORS  = ["#f5a623","#60a5fa","#4ade80","#a78bfa","#f87171","#34d399"];

// ── Blueprint background ───────────────────────────────────────────────────────
const blueprintBg = {
  background: "#0d1b2a",
  backgroundImage: `
    linear-gradient(rgba(90,160,255,0.07) 1px, transparent 1px),
    linear-gradient(90deg, rgba(90,160,255,0.07) 1px, transparent 1px),
    linear-gradient(rgba(90,160,255,0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgba(90,160,255,0.04) 1px, transparent 1px)
  `,
  backgroundSize: "80px 80px, 80px 80px, 20px 20px, 20px 20px",
  backgroundPosition: "-1px -1px, -1px -1px, -1px -1px, -1px -1px",
};

// ── Reusable components ───────────────────────────────────────────────────────
const Card = ({ children, style = {} }) => (
  <div style={{
    background: T.surface, border: `1px solid ${T.border}`,
    borderRadius: 12, padding: 20, ...style
  }}>
    {children}
  </div>
);

const Label = ({ children }) => (
  <div style={{ fontSize: 10, color: T.textDim, textTransform: "uppercase", letterSpacing: 1.2, marginBottom: 4 }}>
    {children}
  </div>
);

const Btn = ({ onClick, disabled, color = T.amber, children, style = {} }) => (
  <button onClick={onClick} disabled={disabled} style={{
    background: disabled ? "#2a3a4a" : color, color: disabled ? T.textDim : "#0d1b2a",
    border: "none", borderRadius: 8, padding: "10px 22px",
    fontSize: 13, fontWeight: 700, cursor: disabled ? "not-allowed" : "pointer",
    transition: "opacity 0.2s", ...style
  }}>
    {children}
  </button>
);

const StatusBadge = ({ ok, yes = "Pass", no = "Fail" }) => (
  <span style={{
    display: "inline-block", padding: "2px 10px", borderRadius: 20,
    fontSize: 11, fontWeight: 700,
    background: ok ? "rgba(74,222,128,0.15)" : "rgba(248,113,113,0.15)",
    color: ok ? T.green : T.red,
    border: `1px solid ${ok ? T.green : T.red}`,
  }}>
    {ok ? yes : no}
  </span>
);

// ── Gauge component ───────────────────────────────────────────────────────────
const ScoreGauge = ({ score, grade, material }) => {
  const color = GRADE_COLOR[grade] || T.amber;
  const data  = [{ name: material, value: score, fill: color }];
  return (
    <div style={{ textAlign: "center", width: 110 }}>
      <ResponsiveContainer width={110} height={80}>
        <RadialBarChart cx="50%" cy="90%" innerRadius="60%" outerRadius="100%"
          startAngle={180} endAngle={0} data={data}>
          <RadialBar dataKey="value" cornerRadius={4} background={{ fill: "#1a2a3a" }} />
        </RadialBarChart>
      </ResponsiveContainer>
      <div style={{ marginTop: -12, fontSize: 18, fontWeight: 800, color }}>{score.toFixed(0)}</div>
      <div style={{ fontSize: 11, color: T.textDim }}>{material.toUpperCase()}</div>
      <div style={{ fontSize: 12, fontWeight: 700, color, marginTop: 2 }}>Grade {grade}</div>
    </div>
  );
};

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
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
    } catch { setError("Extraction failed. Check backend."); }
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

  // ── PDF Export ───────────────────────────────────────────────────────────────
  const exportTechnical = () => {
    const doc = new jsPDF();
    doc.setFontSize(16); doc.text("GreenBuild AI — Technical Report", 14, 20);
    doc.setFontSize(10);
    doc.text(`Building: ${editedParams.building_type} | Area: ${editedParams.area}m² | Floors: ${editedParams.floors}`, 14, 32);
    doc.text(`Budget: Rs ${Number(editedParams.budget).toLocaleString()} | Location: ${editedParams.location} | Climate: ${editedParams.climate_zone}`, 14, 39);
    doc.text(`Soil: ${editedParams.soil_type} | Structure: ${editedParams.structural_system}`, 14, 46);
    if (options) {
      doc.setFontSize(13); doc.text("Tradeoff Analysis", 14, 58);
      doc.setFontSize(8);
      let y = 66;
      options.forEach(o => {
        doc.text(`${o.material.toUpperCase()} | Rs ${Math.round(o.cost).toLocaleString()} | ${Math.round(o.embodied_carbon).toLocaleString()} kg CO2 | Score: ${o.sustainability_score.toFixed(1)} (${o.grade}) | ${o.feasibility_label}`, 14, y);
        y += 7;
      });
    }
    if (reasoning && bestOption && reasoning[bestOption]) {
      const r = reasoning[bestOption];
      doc.setFontSize(12); doc.text(`Recommendation: ${bestOption.toUpperCase()}`, 14, 130);
      doc.setFontSize(9); doc.text(r.headline, 14, 138);
      let y = 146;
      r.reasons.forEach(reason => {
        const lines = doc.splitTextToSize(`• ${reason}`, 180);
        doc.text(lines, 14, y); y += lines.length * 5.5;
      });
    }
    doc.save("greenbuild-technical-report.pdf");
  };

  const exportExecutive = () => {
    const doc = new jsPDF();
    doc.setFontSize(16); doc.text("GreenBuild AI — Executive Summary", 14, 20);
    doc.setFontSize(10);
    doc.text(`${editedParams.building_type} | ${editedParams.area}m² | ${editedParams.floors} floors | ${editedParams.location}`, 14, 32);
    doc.text(`Total Budget: Rs ${Number(editedParams.budget).toLocaleString()}`, 14, 39);
    if (bestOption && options) {
      const best = options.find(o => o.material === bestOption);
      if (best) {
        doc.setFontSize(12); doc.text("Recommended Option", 14, 52);
        doc.setFontSize(10);
        doc.text(`Material: ${bestOption.toUpperCase()}`, 14, 60);
        doc.text(`Cost: Rs ${Math.round(best.cost).toLocaleString()}`, 14, 67);
        doc.text(`Carbon: ${Math.round(best.embodied_carbon).toLocaleString()} kg CO2`, 14, 74);
        doc.text(`Sustainability: ${best.grade} (${best.sustainability_score.toFixed(1)}/100)`, 14, 81);
        const diff = best.cost - Number(constraints.max_budget);
        doc.text(diff > 0 ? `Exceeds budget by Rs ${Math.round(diff).toLocaleString()}` : `Within budget — Rs ${Math.round(Math.abs(diff)).toLocaleString()} to spare`, 14, 88);
      }
    }
    if (localContext) {
      doc.setFontSize(12); doc.text("Local Context", 14, 102);
      doc.setFontSize(9);
      const lines = doc.splitTextToSize(localContext.narrative, 180);
      doc.text(lines, 14, 110);
    }
    doc.save("greenbuild-executive-summary.pdf");
  };

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <div style={{ ...blueprintBg, minHeight: "100vh", fontFamily: "'Inter', sans-serif", color: T.text }}>

      {/* Navbar */}
      <nav style={{ background: "rgba(13,27,42,0.95)", borderBottom: `1px solid ${T.border}`, padding: "0 32px", height: 60, display: "flex", alignItems: "center", gap: 14, backdropFilter: "blur(8px)", position: "sticky", top: 0, zIndex: 100 }}>
        <div style={{ width: 34, height: 34, background: T.amber, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>🏗</div>
        <span style={{ fontSize: 18, fontWeight: 800, color: T.amber, letterSpacing: 0.5 }}>GreenBuild AI</span>
        <span style={{ fontSize: 12, color: T.textDim, borderLeft: `1px solid ${T.border}`, paddingLeft: 14, marginLeft: 4 }}>Intelligent Sustainable Construction Workflow</span>
        {options && <span style={{ marginLeft: "auto", fontSize: 12, color: T.green, background: "rgba(74,222,128,0.1)", border: `1px solid ${T.green}`, borderRadius: 20, padding: "3px 12px" }}>● Analysis Ready</span>}
      </nav>

      {/* Hero */}
      <div style={{ textAlign: "center", padding: "40px 32px 24px" }}>
        <h1 style={{ fontSize: 38, fontWeight: 900, margin: 0, letterSpacing: -0.5 }}>
          From Brief to Decision —{" "}
          <span style={{ color: T.amber }}>Automatically</span>
        </h1>
        <p style={{ color: T.textDim, marginTop: 10, fontSize: 15 }}>
          Paste your project brief. Get ranked sustainable recommendations with full engineering justification.
        </p>
      </div>

      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 24px 80px" }}>

        {error && <div style={{ background: "rgba(248,113,113,0.1)", border: `1px solid ${T.red}`, borderRadius: 8, padding: "12px 16px", marginBottom: 20, color: T.red }}>{error}</div>}

        {/* ── Step 1 ── */}
        <Card style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <div style={{ background: T.amber, color: "#0d1b2a", width: 26, height: 26, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 13 }}>1</div>
            <h2 style={{ margin: 0, fontSize: 17, color: T.text }}>Paste Project Brief</h2>
            <span style={{ fontSize: 12, color: T.textDim }}>— Raw text, no formatting needed</span>
          </div>
          <textarea rows={5} placeholder="The proposed development is a 5-storey commercial office building in Kochi with a total floor area of 6,000 m²..."
            value={brief} onChange={e => setBrief(e.target.value)}
            style={{ width: "100%", background: "#0d1b2a", border: `1px solid ${T.border}`, borderRadius: 8, padding: 12, color: T.text, fontSize: 14, resize: "vertical", boxSizing: "border-box", outline: "none" }} />
          <Btn onClick={handleExtract} disabled={loading.extract || !brief.trim()} style={{ marginTop: 12 }}>
            {loading.extract ? "⏳ Extracting..." : "Extract Parameters →"}
          </Btn>
        </Card>

        {/* ── Step 2 ── */}
        {editedParams && (
          <Card style={{ marginBottom: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <div style={{ background: T.amber, color: "#0d1b2a", width: 26, height: 26, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 13 }}>2</div>
              <h2 style={{ margin: 0, fontSize: 17 }}>Review Extracted Parameters</h2>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 10, marginBottom: 16 }}>
              {[
                { label: "Building Type", key: "building_type", opts: ["residential","commercial","industrial","institutional"] },
                { label: "Area (m²)",      key: "area",          type: "number" },
                { label: "Floors",         key: "floors",        type: "number" },
                { label: "Budget (Rs)",    key: "budget",        type: "number" },
                { label: "Duration (days)",key: "duration",      type: "number" },
                { label: "Location",       key: "location",      opts: ["urban","suburban","rural"] },
                { label: "Climate Zone",   key: "climate_zone",  opts: ["hot_humid","hot_dry","temperate","cold","composite"] },
                { label: "Soil Type",      key: "soil_type",     opts: ["clay","sandy","rocky","loamy"] },
                { label: "Structural Sys", key: "structural_system", opts: ["frame","load_bearing","hybrid"] },
                { label: "Base Material",  key: "material",      opts: ["concrete","steel","wood","clt","composite","recycled_aggregate"] },
              ].map(({ label, key, type, opts }) => (
                <div key={key} style={{ background: "#0d1b2a", borderRadius: 8, padding: 10, border: `1px solid ${T.border}` }}>
                  <Label>{label}</Label>
                  {opts ? (
                    <select value={editedParams[key]} onChange={e => setEditedParams({ ...editedParams, [key]: e.target.value })}
                      style={{ width: "100%", background: T.surface, border: "none", color: T.text, fontSize: 13 }}>
                      {opts.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  ) : (
                    <input type={type} value={editedParams[key]} onChange={e => setEditedParams({ ...editedParams, [key]: e.target.value })}
                      style={{ width: "100%", background: "transparent", border: "none", color: T.amber, fontSize: 14, fontWeight: 700, outline: "none" }} />
                  )}
                </div>
              ))}
            </div>

            <div style={{ borderTop: `1px solid ${T.border}`, paddingTop: 14, marginBottom: 14 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: T.textDim, marginBottom: 10 }}>Project Constraints</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
                {[
                  { label: "Max Budget (Rs)",         key: "max_budget" },
                  { label: "Max Duration (days)",     key: "max_duration" },
                  { label: "Min Sustainability Score",key: "min_sustainability" },
                ].map(({ label, key }) => (
                  <div key={key} style={{ background: "#0d1b2a", borderRadius: 8, padding: 10, border: `1px solid ${T.border}` }}>
                    <Label>{label}</Label>
                    <input type="number" value={constraints[key]} onChange={e => setConstraints({ ...constraints, [key]: e.target.value })}
                      style={{ width: "100%", background: "transparent", border: "none", color: T.amber, fontSize: 14, fontWeight: 700, outline: "none" }} />
                  </div>
                ))}
              </div>
            </div>

            <Btn onClick={handleNegotiate} disabled={loading.negotiate} color="#6366f1" style={{ color: "#fff" }}>
              {loading.negotiate ? "⏳ Analysing..." : "Run Sustainability Analysis →"}
            </Btn>
          </Card>
        )}

        {/* ── Steps 3–5: Dashboard grid ── */}
        {options && (
          <>
            {/* Score Gauges */}
            <Card style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                <div style={{ background: T.amber, color: "#0d1b2a", width: 26, height: 26, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 13 }}>3</div>
                <h2 style={{ margin: 0, fontSize: 17 }}>Sustainability Scores</h2>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 16, justifyContent: "space-around" }}>
                {options.map(o => <ScoreGauge key={o.material} score={o.sustainability_score} grade={o.grade} material={o.material} />)}
              </div>
            </Card>

            {/* Tradeoff Table + Carbon Chart side by side */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 20 }}>

              {/* Tradeoff Table */}
              <Card>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
                  <div style={{ background: T.amber, color: "#0d1b2a", width: 26, height: 26, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 13 }}>4</div>
                  <h2 style={{ margin: 0, fontSize: 17 }}>Tradeoff Analysis</h2>
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr style={{ borderBottom: `1px solid ${T.border}` }}>
                        <th style={{ textAlign: "left", padding: "6px 8px", color: T.textDim }}>Material</th>
                        <th style={{ textAlign: "right", padding: "6px 8px", color: T.textDim }}>Cost (Rs)</th>
                        <th style={{ textAlign: "right", padding: "6px 8px", color: T.textDim }}>Carbon</th>
                        <th style={{ textAlign: "center", padding: "6px 8px", color: T.textDim }}>Grade</th>
                        <th style={{ textAlign: "center", padding: "6px 8px", color: T.textDim }}>Budget</th>
                        <th style={{ textAlign: "center", padding: "6px 8px", color: T.textDim }}>Feasibility</th>
                      </tr>
                    </thead>
                    <tbody>
                      {options.map(o => (
                        <tr key={o.material} style={{ borderBottom: `1px solid ${T.border}`, background: o.material === bestOption ? "rgba(245,166,35,0.08)" : "transparent" }}>
                          <td style={{ padding: "8px", fontWeight: o.material === bestOption ? 800 : 400, color: o.material === bestOption ? T.amber : T.text }}>
                            {o.material === bestOption ? "⭐ " : ""}{o.material.toUpperCase()}
                          </td>
                          <td style={{ textAlign: "right", padding: "8px", color: T.text, fontSize: 11 }}>{Math.round(o.cost).toLocaleString()}</td>
                          <td style={{ textAlign: "right", padding: "8px", color: T.text, fontSize: 11 }}>{Math.round(o.embodied_carbon).toLocaleString()}</td>
                          <td style={{ textAlign: "center", padding: "8px" }}>
                            <span style={{ fontWeight: 800, color: GRADE_COLOR[o.grade] }}>{o.grade}</span>
                          </td>
                          <td style={{ textAlign: "center", padding: "8px" }}>
                            <StatusBadge ok={o.within_budget} yes="✓" no="✗" />
                          </td>
                          <td style={{ textAlign: "center", padding: "8px" }}>
                            <span style={{ fontSize: 11, fontWeight: 700, color: o.feasibility_label === "High" ? T.green : o.feasibility_label === "Medium" ? T.amber : T.red }}>
                              {o.feasibility_label}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {bestOption && (
                  <div style={{ marginTop: 12, padding: "10px 14px", background: "rgba(245,166,35,0.08)", borderRadius: 8, border: `1px solid ${T.amber}`, fontSize: 12, color: T.amber }}>
                    ⭐ Best option: <strong>{bestOption.toUpperCase()}</strong> — {options.find(o => o.material === bestOption)?.within_budget ? "within budget" : `${options.find(o => o.material === bestOption)?.budget_delta}% over budget`}, Grade {options.find(o => o.material === bestOption)?.grade}
                  </div>
                )}
              </Card>

              {/* Carbon + Cost Charts */}
              <Card>
                <h2 style={{ margin: "0 0 14px", fontSize: 17 }}>Carbon & Cost Comparison</h2>
                <div style={{ fontSize: 11, color: T.textDim, marginBottom: 6 }}>Embodied Carbon (kg CO2)</div>
                <ResponsiveContainer width="100%" height={130}>
                  <BarChart data={options.map((o, i) => ({ name: o.material.toUpperCase(), carbon: Math.round(o.embodied_carbon), fill: MAT_COLORS[i] }))} margin={{ top: 0, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
                    <XAxis dataKey="name" tick={{ fontSize: 9, fill: T.textDim }} />
                    <YAxis tick={{ fontSize: 9, fill: T.textDim }} />
                    <Tooltip contentStyle={{ background: T.surface, border: `1px solid ${T.border}`, fontSize: 11 }} />
                    <Bar dataKey="carbon" radius={[4,4,0,0]}>
                      {options.map((o, i) => <Cell key={o.material} fill={MAT_COLORS[i]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                <div style={{ fontSize: 11, color: T.textDim, margin: "14px 0 6px" }}>Construction Cost (Rs)</div>
                <ResponsiveContainer width="100%" height={130}>
                  <BarChart data={options.map((o, i) => ({ name: o.material.toUpperCase(), cost: Math.round(o.cost), fill: MAT_COLORS[i] }))} margin={{ top: 0, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
                    <XAxis dataKey="name" tick={{ fontSize: 9, fill: T.textDim }} />
                    <YAxis tick={{ fontSize: 9, fill: T.textDim }} />
                    <Tooltip contentStyle={{ background: T.surface, border: `1px solid ${T.border}`, fontSize: 11 }} />
                    <Bar dataKey="cost" radius={[4,4,0,0]}>
                      {options.map((o, i) => <Cell key={o.material} fill={MAT_COLORS[i]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Card>
            </div>

            {/* Reasoning + Local Context side by side */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 20 }}>

              {/* Reasoning */}
              <Card>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
                  <div style={{ background: T.amber, color: "#0d1b2a", width: 26, height: 26, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 13 }}>5</div>
                  <h2 style={{ margin: 0, fontSize: 17 }}>Engineering Reasoning</h2>
                  {loading.reasoning && <span style={{ fontSize: 11, color: T.textDim }}>⏳ generating...</span>}
                </div>
                {reasoning ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {Object.entries(reasoning).map(([mat, data]) => (
                      <div key={mat} style={{ background: "#0d1b2a", borderRadius: 8, border: `1px solid ${mat === bestOption ? T.amber : T.border}`, overflow: "hidden" }}>
                        <div onClick={() => setExpandedR(e => ({ ...e, [mat]: !e[mat] }))}
                          style={{ padding: "10px 14px", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <div>
                            <span style={{ fontWeight: 700, color: mat === bestOption ? T.amber : T.textDim, marginRight: 8, fontSize: 12 }}>
                              {mat === bestOption ? "⭐ " : ""}{mat.toUpperCase()}
                            </span>
                            <span style={{ fontSize: 11, color: T.textDim }}>{data.headline}</span>
                          </div>
                          <span style={{ color: T.textDim, fontSize: 11 }}>{expandedR[mat] ? "▲" : "▼"}</span>
                        </div>
                        {expandedR[mat] && (
                          <div style={{ padding: "0 14px 12px", borderTop: `1px solid ${T.border}` }}>
                            <ul style={{ margin: "10px 0 6px", paddingLeft: 16, color: T.text, fontSize: 12, lineHeight: 1.7 }}>
                              {data.reasons.map((r, i) => <li key={i}>{r}</li>)}
                            </ul>
                            {data.risk && (
                              <div style={{ background: "rgba(245,166,35,0.08)", border: `1px solid ${T.amberDim}`, borderRadius: 6, padding: "6px 10px", fontSize: 11, color: T.amber }}>
                                ⚠ Risk: {data.risk}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : <p style={{ color: T.textDim, fontSize: 13 }}>Reasoning will appear after analysis runs.</p>}
              </Card>

              {/* Local Context */}
              <Card>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
                  <div style={{ background: T.amber, color: "#0d1b2a", width: 26, height: 26, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 13 }}>6</div>
                  <h2 style={{ margin: 0, fontSize: 17 }}>Local Context</h2>
                </div>
                {localContext ? (
                  <>
                    <p style={{ margin: "0 0 14px", fontSize: 13, color: T.text, lineHeight: 1.7, background: "#0d1b2a", borderRadius: 8, padding: 12, border: `1px solid ${T.border}` }}>
                      {localContext.narrative}
                    </p>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                      {[
                        { label: "Insulation Priority", value: localContext.climate_rules.insulation_priority },
                        { label: "Transport Emissions", value: localContext.location_rules.transport_emissions },
                        { label: "Material Availability", value: localContext.location_rules.material_availability },
                        { label: "Cost Premium", value: localContext.location_rules.cost_premium },
                      ].map(({ label, value }) => (
                        <div key={label} style={{ background: "#0d1b2a", borderRadius: 8, padding: 10, border: `1px solid ${T.border}` }}>
                          <Label>{label}</Label>
                          <div style={{ fontSize: 13, fontWeight: 700, color: T.amber }}>{value}</div>
                        </div>
                      ))}
                    </div>
                    <div style={{ marginTop: 10, background: "#0d1b2a", borderRadius: 8, padding: 10, border: `1px solid ${T.border}` }}>
                      <Label>Recommended Materials</Label>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
                        {localContext.climate_rules.recommended_materials.map(m => (
                          <span key={m} style={{ background: "rgba(74,222,128,0.1)", border: `1px solid ${T.green}`, color: T.green, borderRadius: 20, padding: "2px 10px", fontSize: 11, fontWeight: 600 }}>{m}</span>
                        ))}
                      </div>
                    </div>
                  </>
                ) : <p style={{ color: T.textDim, fontSize: 13 }}>Local context loads after extraction.</p>}
              </Card>
            </div>

            {/* Live Tracker */}
            <Card style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
                <div style={{ background: T.amber, color: "#0d1b2a", width: 26, height: 26, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 13 }}>7</div>
                <h2 style={{ margin: 0, fontSize: 17 }}>Live Sustainability Tracker</h2>
                <span style={{ fontSize: 12, color: T.textDim }}>— Simulate a material substitution</span>
              </div>
              <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 16 }}>
                <div style={{ background: "#0d1b2a", borderRadius: 8, padding: 10, border: `1px solid ${T.border}` }}>
                  <Label>Substitute Material</Label>
                  <select value={trackerMat} onChange={e => setTrackerMat(e.target.value)}
                    style={{ background: T.surface, border: "none", color: T.text, fontSize: 13, marginTop: 2 }}>
                    {["concrete","steel","wood","clt","composite","recycled_aggregate"].map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
                <Btn onClick={handleTracker} disabled={loadingTracker} color="#0891b2" style={{ color: "#fff" }}>
                  {loadingTracker ? "⏳ Recalculating..." : "Recalculate Impact →"}
                </Btn>
              </div>

              {trackerResult && trackerBefore && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
                  {/* Before/After Cards */}
                  <div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                      {[
                        { label: "Before (Best Option)", mat: trackerBefore.material, score: trackerBefore.sustainability_score, grade: trackerBefore.grade, carbon: trackerBefore.embodied_carbon, cost: trackerBefore.cost },
                        { label: "After (Substitution)", mat: trackerResult.material, score: trackerResult.sustainability_score, grade: trackerResult.grade, carbon: trackerResult.embodied_carbon, cost: trackerResult.cost },
                      ].map(({ label, mat, score, grade, carbon, cost }) => (
                        <div key={label} style={{ background: "#0d1b2a", borderRadius: 8, padding: 12, border: `1px solid ${T.border}` }}>
                          <Label>{label}</Label>
                          <div style={{ fontSize: 12, fontWeight: 700, color: T.amber, marginBottom: 6 }}>{mat.toUpperCase()}</div>
                          <div style={{ fontSize: 11, color: T.textDim, lineHeight: 2 }}>
                            <div>Score: <span style={{ color: GRADE_COLOR[grade], fontWeight: 700 }}>{score.toFixed(1)}</span></div>
                            <div>Grade: <span style={{ color: GRADE_COLOR[grade], fontWeight: 700 }}>{grade}</span></div>
                            <div>Carbon: <span style={{ color: T.text }}>{Math.round(carbon).toLocaleString()} kg</span></div>
                            <div>Cost: <span style={{ color: T.text }}>Rs {Math.round(cost).toLocaleString()}</span></div>
                          </div>
                        </div>
                      ))}
                    </div>
                    {/* Delta row */}
                    <div style={{ marginTop: 10, display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
                      {[
                        { label: "Score Δ", val: (trackerResult.sustainability_score - trackerBefore.sustainability_score).toFixed(1), better: trackerResult.sustainability_score >= trackerBefore.sustainability_score },
                        { label: "Carbon Δ", val: `${Math.round(trackerResult.embodied_carbon - trackerBefore.embodied_carbon).toLocaleString()} kg`, better: trackerResult.embodied_carbon <= trackerBefore.embodied_carbon },
                        { label: "Cost Δ", val: `Rs ${Math.round(trackerResult.cost - trackerBefore.cost).toLocaleString()}`, better: trackerResult.cost <= trackerBefore.cost },
                      ].map(({ label, val, better }) => (
                        <div key={label} style={{ background: better ? "rgba(74,222,128,0.08)" : "rgba(248,113,113,0.08)", border: `1px solid ${better ? T.green : T.red}`, borderRadius: 8, padding: 10, textAlign: "center" }}>
                          <Label>{label}</Label>
                          <div style={{ fontSize: 14, fontWeight: 800, color: better ? T.green : T.red }}>{better ? "▲ " : "▼ "}{val}</div>
                        </div>
                      ))}
                    </div>
                    {trackerResult.suggestion && (
                      <div style={{ marginTop: 10, background: "rgba(245,166,35,0.08)", border: `1px solid ${T.amber}`, borderRadius: 8, padding: "10px 14px", fontSize: 12, color: T.amber }}>
                        💡 {trackerResult.suggestion}
                      </div>
                    )}
                  </div>

                  {/* Before/After Chart */}
                  <div>
                    <div style={{ fontSize: 11, color: T.textDim, marginBottom: 8 }}>Before vs After Comparison</div>
                    <ResponsiveContainer width="100%" height={200}>
                      <BarChart
                        data={[
                          { metric: "Score", before: trackerBefore.sustainability_score, after: trackerResult.sustainability_score },
                        ]}
                        margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
                        <XAxis dataKey="metric" tick={{ fontSize: 11, fill: T.textDim }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: T.textDim }} />
                        <Tooltip contentStyle={{ background: T.surface, border: `1px solid ${T.border}`, fontSize: 11 }} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="before" name="Before" fill={T.blue} radius={[4,4,0,0]} />
                        <Bar dataKey="after" name="After" fill={T.amber} radius={[4,4,0,0]} />
                      </BarChart>
                    </ResponsiveContainer>
                    <StatusBadge ok={trackerResult.meets_target} yes="Meets Sustainability Target" no="Below Sustainability Target" />
                  </div>
                </div>
              )}
            </Card>

            {/* Export */}
            <Card>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                <div style={{ background: T.amber, color: "#0d1b2a", width: 26, height: 26, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 13 }}>8</div>
                <h2 style={{ margin: 0, fontSize: 17 }}>Export Reports</h2>
                <span style={{ fontSize: 12, color: T.textDim }}>— One for engineers, one for stakeholders</span>
              </div>
              <div style={{ display: "flex", gap: 12 }}>
                <Btn onClick={exportTechnical} color="#1d4ed8" style={{ color: "#fff" }}>📄 Technical Report</Btn>
                <Btn onClick={exportExecutive} color="#7c3aed" style={{ color: "#fff" }}>📊 Executive Summary</Btn>
              </div>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
