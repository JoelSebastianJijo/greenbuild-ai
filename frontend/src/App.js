import { useState } from "react";
import axios from "axios";
import jsPDF from "jspdf";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from "recharts";

const API = "http://localhost:8000";

const C = {
  bg: "#F8F9FC", sidebar: "#0F1923", sidebarAct: "#1A2D42",
  white: "#FFFFFF", border: "#E4E9F0", text: "#0F1923",
  textMid: "#4A5568", textDim: "#94A3B8",
  primary: "#0EA371", accent: "#1565C0", amber: "#D97706", red: "#DC2626",
};

const GRADE_COLOR = { A: "#0EA371", B: "#10B981", C: "#D97706", D: "#F97316", F: "#DC2626" };
const MAT_COLORS  = ["#0EA371","#1565C0","#7C3AED","#D97706","#DC2626","#0891B2","#0F766E","#9333EA"];

const CDISC_MATERIALS = [
  { key: "pen_foundation",  label: "PEN Foundation",   component: "foundation" },
  { key: "lsg_frames",      label: "LSG Frames",       component: "framing" },
  { key: "pcb_walls",       label: "PCB Walls",        component: "walls" },
  { key: "aac_blocks",      label: "AAC Blocks",       component: "walls" },
  { key: "fly_ash_bricks",  label: "Fly Ash Bricks",   component: "walls" },
  { key: "cseb_blocks",     label: "CSEB Blocks",      component: "walls" },
  { key: "hempcrete",       label: "Hempcrete",        component: "walls" },
  { key: "ferrocement",     label: "Ferrocement",      component: "roofing" },
  { key: "conventional_rcc",   label: "Conventional RCC (Baseline)",   component: "foundation" },
  { key: "conventional_frame", label: "Conventional Frame (Baseline)", component: "framing" },
  { key: "conventional_roof",  label: "Conventional Roof (Baseline)",  component: "roofing" },
];

const TRACKER_POOLS = {
  foundation: ["pen_foundation", "conventional_rcc"],
  framing:    ["lsg_frames", "conventional_frame"],
  walls:      ["pcb_walls", "aac_blocks", "fly_ash_bricks", "cseb_blocks", "hempcrete"],
  roofing:    ["ferrocement", "pcb_walls", "conventional_roof"],
};

const COMPONENT_LABELS = { foundation: "Foundation", framing: "Framing", walls: "Walls", roofing: "Roofing" };
const COMPONENT_ICONS  = { foundation: "🏗", framing: "🔩", walls: "🧱", roofing: "🏠" };

const NAV = [
  { id: "brief",      label: "Project Brief",    icon: "📋", step: 1 },
  { id: "params",     label: "Parameters",       icon: "⚙️",  step: 2 },
  { id: "analysis",   label: "Analysis",         icon: "📊", step: 3 },
  { id: "components", label: "Components",       icon: "🧩", step: 4 },
  { id: "reasoning",  label: "AI Reasoning",     icon: "🧠", step: 5 },
  { id: "context",    label: "Local Context",    icon: "🌍", step: 6 },
  { id: "tracker",    label: "Impact Tracker",   icon: "🔄", step: 7 },
  { id: "export",     label: "Export",           icon: "📤", step: 8 },
];

// ── Reusable UI ───────────────────────────────────────────────────────────────
const Card = ({ children, style = {} }) => (
  <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, padding: 24, boxShadow: "0 1px 3px rgba(0,0,0,0.06)", ...style }}>
    {children}
  </div>
);

const SectionTitle = ({ children, sub }) => (
  <div style={{ marginBottom: 20 }}>
    <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: C.text }}>{children}</h2>
    {sub && <p style={{ margin: "4px 0 0", fontSize: 13, color: C.textDim }}>{sub}</p>}
  </div>
);

const Label = ({ children }) => (
  <div style={{ fontSize: 11, fontWeight: 600, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 6 }}>{children}</div>
);

const Pill = ({ children, color = C.primary }) => (
  <span style={{ display: "inline-flex", alignItems: "center", padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600, background: `${color}18`, color, border: `1px solid ${color}40` }}>{children}</span>
);

const Btn = ({ onClick, disabled, variant = "primary", children, style = {} }) => {
  const s = {
    primary:   { background: C.primary, color: "#fff", border: "none" },
    secondary: { background: C.white,   color: C.text, border: `1px solid ${C.border}` },
    accent:    { background: C.accent,  color: "#fff", border: "none" },
    ghost:     { background: "transparent", color: C.primary, border: `1px solid ${C.primary}` },
  };
  return (
    <button onClick={onClick} disabled={disabled} style={{ ...s[variant], borderRadius: 8, padding: "9px 20px", fontSize: 13, fontWeight: 600, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1, display: "inline-flex", alignItems: "center", gap: 6, ...style }}>
      {children}
    </button>
  );
};

const StatCard = ({ label, value, sub, color, icon }) => (
  <Card style={{ padding: 18 }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
      <div>
        <Label>{label}</Label>
        <div style={{ fontSize: 20, fontWeight: 700, color: color || C.text }}>{value}</div>
        {sub && <div style={{ fontSize: 12, color: C.textDim, marginTop: 3 }}>{sub}</div>}
      </div>
      {icon && <div style={{ fontSize: 22, opacity: 0.7 }}>{icon}</div>}
    </div>
  </Card>
);

const FeasDot = ({ label }) => {
  const color = label === "High" ? C.primary : label === "Medium" ? C.amber : C.red;
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 600, color }}><span style={{ width: 7, height: 7, borderRadius: "50%", background: color, display: "inline-block" }} />{label}</span>;
};

const InputField = ({ label, value, onChange, type = "text", options, style = {} }) => (
  <div style={style}>
    <Label>{label}</Label>
    {options ? (
      <select value={value} onChange={e => onChange(e.target.value)} style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${C.border}`, fontSize: 13, color: C.text, background: C.white, outline: "none" }}>
        {options.map(o => <option key={typeof o === "string" ? o : o.key} value={typeof o === "string" ? o : o.key}>{typeof o === "string" ? o : o.label}</option>)}
      </select>
    ) : (
      <input type={type} value={value} onChange={e => onChange(e.target.value)} style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${C.border}`, fontSize: 13, color: C.text, background: C.white, outline: "none", boxSizing: "border-box" }} />
    )}
  </div>
);

const EmptyState = ({ icon, message, action, actionLabel }) => (
  <div style={{ textAlign: "center", padding: 80, color: C.textDim }}>
    <div style={{ fontSize: 40, marginBottom: 12 }}>{icon}</div>
    <div style={{ fontSize: 15, marginBottom: 20 }}>{message}</div>
    {action && <Btn onClick={action} variant="ghost">{actionLabel}</Btn>}
  </div>
);

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [activeNav,      setActiveNav]      = useState("brief");
  const [brief,          setBrief]          = useState("");
  const [editedParams,   setEditedParams]   = useState(null);
  const [constraints,    setConstraints]    = useState({ max_budget: "", max_duration: "", min_sustainability: "" });
  const [options,        setOptions]        = useState(null);
  const [bestOption,     setBestOption]     = useState(null);
  const [reasoning,      setReasoning]      = useState(null);
  const [localContext,   setLocalContext]   = useState(null);
  const [components,     setComponents]     = useState(null);
  const [loadingComp,    setLoadingComp]    = useState(false);
  const [expandedComp,   setExpandedComp]   = useState({});
  const [trackerSubs,    setTrackerSubs]    = useState({ foundation: "pen_foundation", framing: "lsg_frames", walls: "aac_blocks", roofing: "ferrocement" });
  const [trackerResult,  setTrackerResult]  = useState(null);
  const [loadingTracker, setLoadingTracker] = useState(false);
  const [loading,        setLoading]        = useState({ extract: false, negotiate: false, reasoning: false });
  const [error,          setError]          = useState("");

  const completedSteps = {
    brief: !!brief.trim(), params: !!editedParams, analysis: !!options,
    components: !!components, reasoning: !!reasoning, context: !!localContext,
    tracker: !!trackerResult, export: !!options,
  };

  const updateParam = (key, val) =>
    setEditedParams(p => ({ ...p, [key]: isNaN(val) || val === "" ? val : Number(val) }));

  // ── API Handlers ──────────────────────────────────────────────────────────
  const handleExtract = async () => {
    if (!brief.trim()) return;
    setLoading(l => ({ ...l, extract: true })); setError("");
    try {
      const res = await axios.post(`${API}/extract`, { brief });
      const p   = res.data.params;
      setEditedParams({ ...p, material: "aac_blocks" });
      setConstraints({ max_budget: p.budget, max_duration: p.duration, min_sustainability: 60 });
      axios.post(`${API}/local-context`, { location: p.location, climate_zone: p.climate_zone, building_type: p.building_type })
        .then(r => setLocalContext(r.data)).catch(() => {});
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

  const handleTracker = async () => {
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
    } catch {}
    setLoadingTracker(false);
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

    // Header
    doc.setFillColor(15, 25, 35);
    doc.rect(0, 0, 210, 30, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16); doc.setFont("helvetica", "bold");
    doc.text("GreenBuild AI — Technical Report", 14, 13);
    doc.setFontSize(9); doc.setFont("helvetica", "normal");
    doc.text("CDISC Sustainable Construction Analysis", 14, 21);
    doc.setTextColor(0, 0, 0);

    let y = 38;
    // Project info box
    doc.setFillColor(248, 249, 252);
    doc.rect(14, y - 5, 182, 28, "F");
    doc.setDrawColor(228, 233, 240);
    doc.rect(14, y - 5, 182, 28);
    doc.setFontSize(9); doc.setFont("helvetica", "bold"); doc.setTextColor(14, 163, 113);
    doc.text("PROJECT OVERVIEW", 18, y + 2);
    doc.setFont("helvetica", "normal"); doc.setTextColor(0, 0, 0);
    y = addLine(`Building Type: ${editedParams.building_type} | Floor Area: ${editedParams.area}m² | Floors: ${editedParams.floors}`, 18, y + 8, 9);
    y = addLine(`Budget: Rs ${Number(editedParams.budget).toLocaleString()} | Location: ${editedParams.location} | Climate: ${editedParams.climate_zone}`, 18, y + 2, 9);
    y = addLine(`Soil Type: ${editedParams.soil_type} | Structural System: ${editedParams.structural_system} | Workers: ${editedParams.workers}`, 18, y + 2, 9);
    y += 10;

    const cleanStr = s => (s || "").replace(/[~]/g, "").replace(/×/g, "x").replace(/m³/g, "m3").replace(/m²/g, "m2").replace(/[^\x00-\x7F]/g, "");

    if (options) {
      doc.setFontSize(12); doc.setFont("helvetica", "bold"); doc.setTextColor(14, 163, 113);
      doc.text("CDISC MATERIAL TRADEOFF ANALYSIS", 14, y);
      doc.setDrawColor(14, 163, 113); doc.setLineWidth(0.5);
      doc.line(14, y + 2, 196, y + 2);
      y += 10;

      // Group by component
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
          doc.setFontSize(8);
          const shortName = (o.full_name || o.material).split("—")[0].trim().substring(0, 32);
          const cleanCarbon = (o.carbon_saving_pct || "").replace(/[~]/g, "").replace(/×/g, "x").replace(/m³/g, "m3").replace(/m²/g, "m2").replace(/[^\x00-\x7F]/g, "");
          const line = `${isBest ? "* " : "  "}${shortName} | Score: ${o.sustainability_score.toFixed(1)} (${o.grade}) | Carbon saving: ${cleanCarbon} | Cost: Rs${Math.round(o.cost).toLocaleString()} | ${o.feasibility_label}`;
          y = addLine(line, 16, y, 8);
          y += 1;
        });
        y += 4;
      });
    }

    // Component section — use components data if available, otherwise derive from options
    const compSectionData = components
      ? Object.entries(components.components).map(([comp, data]) => ({
          comp, name: (data.full_name || "").split("—")[0].trim(),
          score: data.sustainability_score, grade: data.grade,
          saving: data.carbon_saving_pct, speed: data.speed_benefit, cost: data.cost,
          narrative: components.narrative,
        }))
      : options
        ? ["foundation","framing","walls","roofing"].map(comp => {
            const compOpts = options.filter(o => o.component === comp);
            if (!compOpts.length) return null;
            compOpts.sort((a, b) => b.sustainability_score - a.sustainability_score);
            const best = compOpts[0];
            return { comp, name: (best.full_name || "").split("—")[0].trim(), score: best.sustainability_score, grade: best.grade, saving: best.carbon_saving_pct, speed: best.speed_benefit, cost: best.cost, narrative: null };
          }).filter(Boolean)
        : [];

    if (compSectionData.length > 0) {
      if (y > 220) { doc.addPage(); y = 20; }
      doc.setFontSize(12); doc.setFont("helvetica", "bold"); doc.setTextColor(14, 163, 113);
      doc.text("COMPONENT-LEVEL RECOMMENDATIONS", 14, y);
      doc.setDrawColor(14, 163, 113); doc.line(14, y + 2, 196, y + 2);
      y += 10;

      compSectionData.forEach(({ comp, name, score, grade, saving, speed, cost }) => {
        if (y > 260) { doc.addPage(); y = 20; }
        const compLabel = comp.charAt(0).toUpperCase() + comp.slice(1);
        doc.setFontSize(10); doc.setFont("helvetica", "bold"); doc.setTextColor(21, 101, 192);
        const headerLines = doc.splitTextToSize(`${compLabel.toUpperCase()}: ${name}`, 178);
        doc.text(headerLines, 14, y); y += headerLines.length * 5 + 2;
        doc.setFont("helvetica", "normal"); doc.setTextColor(0, 0, 0); doc.setFontSize(8);
        y = addLine(`Sustainability: ${score.toFixed(1)}/100 (Grade ${grade}) | Carbon saving: ${cleanStr(saving)} | Speed: ${cleanStr(speed)} | Cost: Rs${Math.round(cost).toLocaleString()}`, 18, y, 8);
        y += 4;
      });

      const narrative = components?.narrative;
      if (narrative) {
        if (y > 240) { doc.addPage(); y = 20; }
        doc.setFontSize(9); doc.setFont("helvetica", "italic"); doc.setTextColor(74, 85, 104);
        y = addLine(cleanStr(narrative), 14, y + 4, 9);
      }
    }

    // Footer
    doc.setFontSize(8); doc.setFont("helvetica", "normal"); doc.setTextColor(148, 163, 184);
    doc.text(`Generated by GreenBuild AI | CDISC Technologies Integration | ${new Date().toLocaleDateString()}`, 14, 287);
    doc.save("greenbuild-technical-report.pdf");
  };

  const exportExecutive = () => {
    const doc = new jsPDF();

    // Header
    doc.setFillColor(14, 163, 113);
    doc.rect(0, 0, 210, 35, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18); doc.setFont("helvetica", "bold");
    doc.text("GreenBuild AI", 14, 14);
    doc.setFontSize(11); doc.setFont("helvetica", "normal");
    doc.text("Executive Summary — Sustainable Construction Recommendation", 14, 23);
    doc.setFontSize(9);
    doc.text(`${editedParams.building_type.toUpperCase()} | ${editedParams.location.toUpperCase()} | ${editedParams.climate_zone.toUpperCase()}`, 14, 31);
    doc.setTextColor(0, 0, 0);

    let y = 45;

    if (bestOption && options) {
      const best = options.find(o => o.material === bestOption);
      if (best) {
        doc.setFillColor(240, 253, 244);
        doc.rect(14, y, 182, 42, "F");
        doc.setDrawColor(14, 163, 113); doc.setLineWidth(0.8);
        doc.rect(14, y, 182, 42);
        doc.setFontSize(9); doc.setFont("helvetica", "bold"); doc.setTextColor(14, 163, 113);
        doc.text("PRIMARY RECOMMENDATION", 18, y + 8);
        doc.setFontSize(13); doc.setTextColor(15, 25, 35);
        doc.text((best.full_name || bestOption).split("—")[0].trim(), 18, y + 17);
        doc.setFontSize(9); doc.setFont("helvetica", "normal"); doc.setTextColor(74, 85, 104);
        doc.text(`Sustainability Grade: ${best.grade} (${best.sustainability_score.toFixed(1)}/100)  |  Carbon Saving: ${(best.carbon_saving_pct||"").replace(/[~³]/g,"").replace(/m²|m³/g,"m3")} vs conventional`, 18, y + 25);
        doc.text(`Estimated Cost: Rs ${Math.round(best.cost).toLocaleString()}  |  Embodied Carbon: ${Math.round(best.embodied_carbon).toLocaleString()} kg CO₂`, 18, y + 32);
        doc.text(`Construction Speed: ${best.speed_benefit}`, 18, y + 39);
        y += 50;
      }
    }

    if (components) {
      y += 5;
      doc.setFontSize(11); doc.setFont("helvetica", "bold"); doc.setTextColor(21, 101, 192);
      doc.text("COMPONENT-LEVEL CDISC SYSTEM", 14, y);
      doc.setDrawColor(21, 101, 192); doc.setLineWidth(0.4);
      doc.line(14, y + 2, 196, y + 2);
      y += 10;

      Object.entries(components.components).forEach(([comp, data]) => {
        doc.setFillColor(248, 249, 252);
        doc.rect(14, y - 3, 182, 14, "F");
        doc.setFontSize(9); doc.setFont("helvetica", "bold"); doc.setTextColor(15, 25, 35);
        doc.text(`${comp.charAt(0).toUpperCase() + comp.slice(1)}: ${(data.full_name || "").split("—")[0].trim()}`, 18, y + 4);
        doc.setFont("helvetica", "normal"); doc.setTextColor(74, 85, 104); doc.setFontSize(8);
        doc.text(`Grade ${data.grade} | ${(data.carbon_saving_pct||"").replace(/[~³]/g,"").replace(/m²|m³/g,"m3")} carbon saving | ${(data.speed_benefit||"").replace(/×/g,"x")}`, 18, y + 10);
        y += 18;
      });

      if (components.narrative) {
        y += 4;
        doc.setFontSize(9); doc.setFont("helvetica", "italic"); doc.setTextColor(74, 85, 104);
        const lines = doc.splitTextToSize(components.narrative, 180);
        doc.text(lines, 14, y);
        y += lines.length * 5 + 8;
      }
    }

    if (localContext) {
      doc.setFontSize(11); doc.setFont("helvetica", "bold"); doc.setTextColor(14, 163, 113);
      doc.text("LOCAL CONTEXT", 14, y);
      doc.setDrawColor(14, 163, 113); doc.line(14, y + 2, 196, y + 2);
      y += 8;
      doc.setFontSize(9); doc.setFont("helvetica", "normal"); doc.setTextColor(74, 85, 104);
      const lines = doc.splitTextToSize(localContext.narrative, 180);
      doc.text(lines, 14, y);
    }

    doc.setFontSize(8); doc.setFont("helvetica", "normal"); doc.setTextColor(148, 163, 184);
    doc.text(`Generated by GreenBuild AI | ${new Date().toLocaleDateString()}`, 14, 287);
    doc.save("greenbuild-executive-summary.pdf");
  };

  // ── Panel renderer ────────────────────────────────────────────────────────
  const renderPanel = () => {
    switch (activeNav) {
      case "brief":      return <BriefPanel />;
      case "params":     return <ParamsPanel />;
      case "analysis":   return <AnalysisPanel />;
      case "components": return <ComponentsPanel />;
      case "reasoning":  return <ReasoningPanel />;
      case "context":    return <ContextPanel />;
      case "tracker":    return <TrackerPanel />;
      case "export":     return <ExportPanel />;
      default:           return <BriefPanel />;
    }
  };

  // ── PANEL: Brief ──────────────────────────────────────────────────────────
  const BriefPanel = () => (
    <div>
      <SectionTitle sub="Paste your raw project brief. The AI will extract all structured parameters automatically.">Project Brief</SectionTitle>
      <Card>
        <Label>Project Description</Label>
        <textarea rows={8}
          placeholder="e.g. Hi team, following up on our discussion — the client wants a commercial office space in Kochi, around 6000 sqm, 5 floors, budget around 18 crores, clay soil, urban site near the metro, hot humid climate..."
          value={brief} onChange={e => setBrief(e.target.value)}
          style={{ width: "100%", boxSizing: "border-box", resize: "vertical", borderRadius: 8, border: `1px solid ${C.border}`, padding: "12px 14px", fontSize: 14, color: C.text, lineHeight: 1.7, outline: "none", fontFamily: "inherit", background: C.bg }}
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
          { icon: "🤖", title: "AI Brief Extraction", desc: "LLM reads raw project text and outputs structured parameters — building type, area, soil, climate, budget." },
          { icon: "📊", title: "CDISC ML Analysis", desc: "Random Forest model evaluates all 8 CDISC validated technologies against your project constraints." },
          { icon: "🧩", title: "Component Intelligence", desc: "Separate recommendations for foundation, framing, walls and roofing — PEN, LSG, PCB, AAC and more." },
        ].map(({ icon, title, desc }) => (
          <Card key={title} style={{ padding: 18 }}>
            <div style={{ fontSize: 26, marginBottom: 8 }}>{icon}</div>
            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{title}</div>
            <div style={{ fontSize: 12, color: C.textDim, lineHeight: 1.6 }}>{desc}</div>
          </Card>
        ))}
      </div>
    </div>
  );

  // ── PANEL: Params ─────────────────────────────────────────────────────────
  const ParamsPanel = () => {
    if (!editedParams) return <EmptyState icon="📋" message="Extract a project brief first to populate parameters." action={() => setActiveNav("brief")} actionLabel="Go to Brief →" />;
    return (
      <div>
        <SectionTitle sub="Review and adjust extracted parameters before running the analysis.">Project Parameters</SectionTitle>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
          <Card>
            <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 13, color: C.textMid }}>BUILDING SPECS</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <InputField label="Floor Area (m²)" value={editedParams.area} onChange={v => updateParam("area", v)} type="number" />
              <InputField label="Floors" value={editedParams.floors} onChange={v => updateParam("floors", v)} type="number" />
              <InputField label="Workers" value={editedParams.workers} onChange={v => updateParam("workers", v)} type="number" />
              <InputField label="Duration (days)" value={editedParams.duration} onChange={v => updateParam("duration", v)} type="number" />
              <InputField label="Building Type" value={editedParams.building_type} onChange={v => updateParam("building_type", v)} options={["residential","commercial","industrial","institutional"]} style={{ gridColumn: "span 2" }} />
            </div>
          </Card>
          <Card>
            <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 13, color: C.textMid }}>SITE & ENVIRONMENT</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <InputField label="Location" value={editedParams.location} onChange={v => updateParam("location", v)} options={["urban","suburban","rural"]} />
              <InputField label="Climate Zone" value={editedParams.climate_zone} onChange={v => updateParam("climate_zone", v)} options={["hot_humid","hot_dry","temperate","cold","composite"]} />
              <InputField label="Soil Type" value={editedParams.soil_type} onChange={v => updateParam("soil_type", v)} options={["clay","sandy","rocky","loamy"]} />
              <InputField label="Structural System" value={editedParams.structural_system} onChange={v => updateParam("structural_system", v)} options={["frame","load_bearing","hybrid"]} />
              <InputField label="Budget (Rs)" value={editedParams.budget} onChange={v => updateParam("budget", v)} type="number" style={{ gridColumn: "span 2" }} />
            </div>
          </Card>
        </div>
        <Card style={{ marginTop: 20 }}>
          <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 13, color: C.textMid }}>ANALYSIS CONSTRAINTS</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 16 }}>
            <InputField label="Max Budget (Rs)" value={constraints.max_budget} onChange={v => setConstraints(c => ({ ...c, max_budget: v }))} type="number" />
            <InputField label="Max Duration (days)" value={constraints.max_duration} onChange={v => setConstraints(c => ({ ...c, max_duration: v }))} type="number" />
            <InputField label="Min Sustainability Score" value={constraints.min_sustainability} onChange={v => setConstraints(c => ({ ...c, min_sustainability: v }))} type="number" />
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
    if (!options) return <EmptyState icon="📊" message="No analysis yet. Set parameters and run the analysis first." action={() => setActiveNav("params")} actionLabel="Go to Parameters →" />;

    const best = options.find(o => o.material === bestOption);

    // Group by component
    const byComp = {};
    options.forEach(o => {
      const c = o.component || "general";
      byComp[c] = byComp[c] || [];
      byComp[c].push(o);
    });

    return (
      <div>
        <SectionTitle sub="ML model predictions across all 8 CDISC technologies, grouped by building component.">Material Analysis</SectionTitle>

        {best && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16, marginBottom: 20 }}>
            <StatCard label="Recommended Technology" value={best.full_name?.split("—")[0]?.trim() || bestOption} color={C.primary} icon="⭐" />
            <StatCard label="Sustainability Grade" value={`Grade ${best.grade}`} sub={`${best.sustainability_score.toFixed(1)} / 100`} color={GRADE_COLOR[best.grade]} icon="🌿" />
            <StatCard label="Estimated Cost" value={`₹${(best.cost/1e6).toFixed(2)}M`} color={C.text} icon="💰" />
            <StatCard label="Carbon Saving" value={best.carbon_saving_pct} sub="vs conventional" color={C.accent} icon="🏭" />
          </div>
        )}

        {/* Tables grouped by component */}
        {Object.entries(byComp).map(([comp, mats]) => (
          <Card key={comp} style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <span style={{ fontSize: 18 }}>{COMPONENT_ICONS[comp] || "🔧"}</span>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14, color: C.text }}>{COMPONENT_LABELS[comp] || comp.toUpperCase()}</div>
                <div style={{ fontSize: 11, color: C.textDim }}>{mats.length} option{mats.length > 1 ? "s" : ""} evaluated</div>
              </div>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr style={{ borderBottom: `2px solid ${C.border}` }}>
                  {["Technology","Cost (Rs)","Carbon (kg CO₂)","Score","Grade","Carbon Saving","Speed","Budget","Feasibility"].map(h => (
                    <th key={h} style={{ padding: "8px 10px", textAlign: h === "Technology" ? "left" : "center", fontSize: 10, fontWeight: 600, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.5, whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {mats.map((o, i) => (
                  <tr key={o.material} style={{ borderBottom: `1px solid ${C.border}`, background: o.material === bestOption ? `${C.primary}08` : i % 2 === 0 ? C.bg : C.white }}>
                    <td style={{ padding: "10px", fontWeight: 700, color: o.material === bestOption ? C.primary : C.text, minWidth: 160 }}>
                      {o.material === bestOption && <span style={{ marginRight: 6 }}>●</span>}
                      <div style={{ fontSize: 12 }}>{o.full_name?.split("—")[0]?.trim() || o.material}</div>
                      {!o.is_cdisc && <div style={{ fontSize: 10, color: C.amber, fontWeight: 400 }}>Conventional baseline</div>}
                    </td>
                    <td style={{ textAlign: "center", padding: "10px", fontSize: 11 }}>₹{Math.round(o.cost).toLocaleString()}</td>
                    <td style={{ textAlign: "center", padding: "10px", fontSize: 11 }}>{Math.round(o.embodied_carbon).toLocaleString()}</td>
                    <td style={{ textAlign: "center", padding: "10px" }}>
                      <div style={{ display: "inline-block", background: `${GRADE_COLOR[o.grade]}15`, borderRadius: 6, padding: "2px 8px", fontWeight: 700, color: GRADE_COLOR[o.grade] }}>
                        {o.sustainability_score.toFixed(1)}
                      </div>
                    </td>
                    <td style={{ textAlign: "center", padding: "10px" }}><span style={{ fontWeight: 800, fontSize: 14, color: GRADE_COLOR[o.grade] }}>{o.grade}</span></td>
                    <td style={{ textAlign: "center", padding: "10px" }}><span style={{ fontSize: 11, fontWeight: 600, color: o.is_cdisc ? C.primary : C.amber }}>{o.carbon_saving_pct}</span></td>
                    <td style={{ textAlign: "center", padding: "10px", fontSize: 10, color: C.textMid, maxWidth: 110 }}>{o.speed_benefit}</td>
                    <td style={{ textAlign: "center", padding: "10px" }}><Pill color={o.within_budget ? C.primary : C.red}>{o.within_budget ? "✓ Pass" : "✗ Over"}</Pill></td>
                    <td style={{ textAlign: "center", padding: "10px" }}><FeasDot label={o.feasibility_label} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        ))}

        {/* Charts */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginTop: 4 }}>
          <Card>
            <SectionTitle sub="Embodied carbon by CDISC technology">Carbon Footprint</SectionTitle>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={options.map((o,i) => ({ name: o.full_name?.split("—")[0]?.trim().split(" ").slice(0,2).join(" ") || o.material, value: Math.round(o.embodied_carbon) }))} margin={{ top: 0, right: 10, left: 0, bottom: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 8, fill: C.textDim }} angle={-20} textAnchor="end" interval={0} />
                <YAxis tick={{ fontSize: 10, fill: C.textDim }} />
                <Tooltip contentStyle={{ background: C.white, border: `1px solid ${C.border}`, fontSize: 12 }} />
                <Bar dataKey="value" radius={[4,4,0,0]}>{options.map((o,i) => <Cell key={o.material} fill={MAT_COLORS[i % MAT_COLORS.length]} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
          <Card>
            <SectionTitle sub="Estimated construction cost by technology">Cost Comparison</SectionTitle>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={options.map((o,i) => ({ name: o.full_name?.split("—")[0]?.trim().split(" ").slice(0,2).join(" ") || o.material, value: Math.round(o.cost / 1000) }))} margin={{ top: 0, right: 10, left: 0, bottom: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 8, fill: C.textDim }} angle={-20} textAnchor="end" interval={0} />
                <YAxis tick={{ fontSize: 10, fill: C.textDim }} />
                <Tooltip contentStyle={{ background: C.white, border: `1px solid ${C.border}`, fontSize: 12 }} formatter={v => [`₹${v}K`, "Cost"]} />
                <Bar dataKey="value" radius={[4,4,0,0]}>{options.map((o,i) => <Cell key={o.material} fill={MAT_COLORS[i % MAT_COLORS.length]} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>
      </div>
    );
  };

  // ── PANEL: Components ─────────────────────────────────────────────────────
  const ComponentsPanel = () => {
    if (!options) return <EmptyState icon="🧩" message="Run the material analysis first." action={() => setActiveNav("params")} actionLabel="Go to Parameters →" />;
    return (
      <div>
        <SectionTitle sub="Component-level CDISC technology recommendations for each part of the building.">Component Analysis</SectionTitle>
        {!components ? (
          <Card style={{ textAlign: "center", padding: 48 }}>
            <div style={{ fontSize: 36, marginBottom: 12 }}>🧩</div>
            <div style={{ fontSize: 14, color: C.textDim, marginBottom: 20 }}>Analyse each structural component separately — foundation, framing, walls, and roofing — with CDISC alternatives and conventional baselines for comparison.</div>
            <Btn onClick={handleComponents} disabled={loadingComp}>{loadingComp ? "⏳ Analysing..." : "Run Component Analysis →"}</Btn>
          </Card>
        ) : (
          <div>
            <Card style={{ marginBottom: 20, background: `${C.primary}06`, border: `1px solid ${C.primary}30` }}>
              <Label>System Integration Summary</Label>
              <p style={{ margin: "6px 0 10px", fontSize: 14, color: C.textMid, lineHeight: 1.8 }}>{components.narrative}</p>
              <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                <span style={{ fontSize: 12, color: C.textDim }}>Total Estimated System Cost: <strong style={{ color: C.text }}>₹{Math.round(components.total_estimated_cost).toLocaleString()}</strong></span>
              </div>
            </Card>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 16 }}>
              {Object.entries(components.components).map(([comp, data]) => (
                <Card key={comp} style={{ padding: 0, overflow: "hidden" }}>
                  {/* Header */}
                  <div style={{ background: `${C.primary}10`, padding: "14px 18px", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span style={{ fontSize: 20 }}>{COMPONENT_ICONS[comp]}</span>
                      <div>
                        <div style={{ fontSize: 10, fontWeight: 600, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.8 }}>{COMPONENT_LABELS[comp]}</div>
                        <div style={{ fontWeight: 700, fontSize: 13, color: C.text }}>{data.full_name?.split("—")[0]?.trim()}</div>
                      </div>
                    </div>
                    <span style={{ fontWeight: 800, fontSize: 22, color: GRADE_COLOR[data.grade] }}>{data.grade}</span>
                  </div>

                  {/* Stats */}
                  <div style={{ padding: "14px 18px" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                      {[
                        ["Sustainability Score", `${data.sustainability_score.toFixed(1)} / 100`, GRADE_COLOR[data.grade]],
                        ["Carbon Saving", data.carbon_saving_pct, C.primary],
                        ["Construction Speed", data.speed_benefit, C.accent],
                        ["Estimated Cost", `₹${Math.round(data.cost).toLocaleString()}`, C.text],
                      ].map(([k,v,c]) => (
                        <div key={k} style={{ background: C.bg, borderRadius: 8, padding: "8px 10px", border: `1px solid ${C.border}` }}>
                          <Label>{k}</Label>
                          <div style={{ fontSize: 12, fontWeight: 700, color: c }}>{v}</div>
                        </div>
                      ))}
                    </div>

                    {/* Suitable alternatives */}
                    {data.suitable_options?.length > 1 && (
                      <div style={{ marginBottom: 10 }}>
                        <button onClick={() => setExpandedComp(e => ({ ...e, [`${comp}_alt`]: !e[`${comp}_alt`] }))}
                          style={{ background: "none", border: "none", fontSize: 12, color: C.primary, cursor: "pointer", padding: 0, fontWeight: 600 }}>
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

                    {/* Unsuitable options */}
                    {data.unsuitable_options?.length > 0 && (
                      <div>
                        <button onClick={() => setExpandedComp(e => ({ ...e, [`${comp}_unsuit`]: !e[`${comp}_unsuit`] }))}
                          style={{ background: "none", border: "none", fontSize: 12, color: C.red, cursor: "pointer", padding: 0, fontWeight: 600 }}>
                          {expandedComp[`${comp}_unsuit`] ? "▲ Hide" : "▼ Show"} {data.unsuitable_options.length} not recommended
                        </button>
                        {expandedComp[`${comp}_unsuit`] && (
                          <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
                            {data.unsuitable_options.map(u => (
                              <div key={u.material} style={{ padding: "8px 10px", background: `${C.red}06`, border: `1px solid ${C.red}20`, borderRadius: 6, fontSize: 12 }}>
                                <div style={{ fontWeight: 600, color: C.red }}>{u.full_name?.split("—")[0]?.trim()}</div>
                                <div style={{ color: C.textDim, fontSize: 11, marginTop: 2 }}>⚠ {u.limitation}</div>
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
              <Btn onClick={handleComponents} disabled={loadingComp} variant="ghost">{loadingComp ? "⏳ Re-analysing..." : "↻ Re-run Component Analysis"}</Btn>
            </div>
          </div>
        )}
      </div>
    );
  };

  // ── PANEL: Reasoning ──────────────────────────────────────────────────────
  const ReasoningPanel = () => (
    <div>
      <SectionTitle sub="Component-wise engineering justification — recommended, alternatives, and materials to avoid.">
        Engineering Reasoning
        {loading.reasoning && <span style={{ fontSize: 12, color: C.textDim, marginLeft: 10, fontWeight: 400 }}>⏳ Generating...</span>}
      </SectionTitle>
      {!reasoning ? (
        <Card style={{ textAlign: "center", padding: 60, color: C.textDim }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>🧠</div>
          {loading.reasoning ? "AI is generating engineering justifications..." : "Run the analysis first to see reasoning."}
        </Card>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {Object.entries(reasoning).map(([comp, data]) => (
            <Card key={comp} style={{ padding: 0, overflow: "hidden" }}>
              {/* Component header */}
              <div style={{ background: `${C.accent}08`, padding: "12px 20px", borderBottom: `1px solid ${C.border}`, display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 18 }}>{COMPONENT_ICONS[comp] || "🔧"}</span>
                <div style={{ fontWeight: 700, fontSize: 14, color: C.accent }}>{COMPONENT_LABELS[comp] || comp.toUpperCase()}</div>
              </div>

              <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 12 }}>
                {/* Recommended */}
                {data.recommended && (
                  <div style={{ background: `${C.primary}06`, border: `1px solid ${C.primary}30`, borderRadius: 10, padding: "14px 16px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <span style={{ background: C.primary, color: "#fff", fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 20 }}>RECOMMENDED</span>
                      <span style={{ fontWeight: 700, color: C.primary, fontSize: 13 }}>
                        {CDISC_MATERIALS.find(m => m.key === data.recommended.material)?.label || data.recommended.material?.replace("_"," ").toUpperCase()}
                      </span>
                    </div>
                    <div style={{ fontSize: 13, color: C.textMid, fontStyle: "italic", marginBottom: 8 }}>{data.recommended.headline}</div>
                    <ul style={{ margin: "0 0 8px", paddingLeft: 20, color: C.textMid, fontSize: 13, lineHeight: 2 }}>
                      {(data.recommended.reasons || []).map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                    {data.recommended.risk ? (
                      <div style={{ background: `${C.amber}12`, border: `1px solid ${C.amber}40`, borderRadius: 8, padding: "8px 12px", fontSize: 12, color: C.amber }}>⚠ Risk: {data.recommended.risk}</div>
                    ) : (
                      <div style={{ background: `${C.primary}10`, border: `1px solid ${C.primary}30`, borderRadius: 8, padding: "8px 12px", fontSize: 12, color: C.primary }}>✓ No significant risks identified for this project context</div>
                    )}
                  </div>
                )}

                {/* Alternatives */}
                {data.alternatives?.length > 0 && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 8 }}>Alternatives</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {data.alternatives.map((alt, i) => (
                        <div key={i} style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: 8, padding: "12px 14px" }}>
                          <div style={{ fontWeight: 700, fontSize: 12, color: C.text, marginBottom: 4 }}>
                            {CDISC_MATERIALS.find(m => m.key === alt.material)?.label || alt.material?.replace("_"," ").toUpperCase()}
                          </div>
                          <div style={{ fontSize: 12, color: C.textMid, marginBottom: 4 }}>{alt.headline}</div>
                          {alt.tradeoff && <div style={{ fontSize: 11, color: C.textDim, fontStyle: "italic" }}>Tradeoff: {alt.tradeoff}</div>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Avoid */}
                {data.avoid?.length > 0 && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: C.red, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 8 }}>Not Recommended</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {data.avoid.map((av, i) => (
                        <div key={i} style={{ background: `${C.red}06`, border: `1px solid ${C.red}20`, borderRadius: 8, padding: "10px 14px" }}>
                          <div style={{ fontWeight: 700, fontSize: 12, color: C.red, marginBottom: 3 }}>
                            ✗ {CDISC_MATERIALS.find(m => m.key === av.material)?.label || av.material?.replace("_"," ").toUpperCase()}
                          </div>
                          <div style={{ fontSize: 12, color: C.textMid }}>{av.reason}</div>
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

  // ── PANEL: Local Context ──────────────────────────────────────────────────
  const ContextPanel = () => (
    <div>
      <SectionTitle sub="Climate and regional adjustments for your project location.">Local Context</SectionTitle>
      {!localContext ? (
        <EmptyState icon="🌍" message="Extract a brief first to load local context." />
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 20 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <Card>
              <Label>Advisory Narrative</Label>
              <p style={{ margin: 0, fontSize: 14, color: C.textMid, lineHeight: 1.8, background: C.bg, borderRadius: 8, padding: 14 }}>{localContext.narrative}</p>
            </Card>
            <Card>
              <Label>Climate Rules — {localContext.climate_zone}</Label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 10 }}>
                {[
                  ["Insulation Priority", localContext.climate_rules.insulation_priority, null],
                  ["Cooling Load", localContext.climate_rules.cooling_load, null],
                  ["Glazing", localContext.climate_rules.glazing, null],
                  ["Cost Premium", localContext.location_rules.cost_premium, null],
                ].map(([k,v]) => (
                  <div key={k} style={{ background: C.bg, borderRadius: 8, padding: 12, border: `1px solid ${C.border}` }}>
                    <Label>{k}</Label>
                    <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{v}</div>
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
                    <span style={{ fontSize: 12, fontWeight: 600, color: C.primary }}>
                      {CDISC_MATERIALS.find(mat => mat.key === m)?.label || m.replace("_"," ").toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
            {localContext.climate_rules.avoid_materials?.length > 0 && (
              <Card>
                <Label>Caution</Label>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
                  {localContext.climate_rules.avoid_materials.map(m => (
                    <div key={m} style={{ padding: "8px 12px", background: `${C.amber}08`, border: `1px solid ${C.amber}30`, borderRadius: 8, fontSize: 12, color: C.amber }}>⚠ {m}</div>
                  ))}
                </div>
              </Card>
            )}
            <Card>
              <Label>Location Logistics</Label>
              <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 8 }}>
                {[
                  ["Transport Emissions", localContext.location_rules.transport_emissions, { low: C.primary, medium: C.amber, high: C.red }],
                  ["Material Availability", localContext.location_rules.material_availability, { high: C.primary, medium: C.amber, low: C.red }],
                ].map(([k, v, colorMap]) => (
                  <div key={k}>
                    <Label>{k}</Label>
                    <div style={{ fontSize: 13, fontWeight: 700, color: colorMap[v] || C.text }}>{v?.toUpperCase()}</div>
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
      <SectionTitle sub="Simulate material substitutions per component and see real-time impact across the full building system.">
        Live Impact Tracker
      </SectionTitle>

      {!editedParams ? (
        <EmptyState icon="🔄" message="Run the analysis first." action={() => setActiveNav("params")} actionLabel="Go to Parameters →" />
      ) : (
        <>
          {/* Per-component selectors */}
          <Card style={{ marginBottom: 20 }}>
            <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 13, color: C.textMid }}>SELECT SUBSTITUTE MATERIAL PER COMPONENT</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 14, marginBottom: 16 }}>
              {Object.entries(TRACKER_POOLS).map(([comp, pool]) => (
                <div key={comp}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                    <span style={{ fontSize: 14 }}>{COMPONENT_ICONS[comp]}</span>
                    <Label>{COMPONENT_LABELS[comp]}</Label>
                  </div>
                  <select value={trackerSubs[comp]} onChange={e => setTrackerSubs(s => ({ ...s, [comp]: e.target.value }))}
                    style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${C.border}`, fontSize: 12, color: C.text, background: C.white, outline: "none" }}>
                    {pool.map(k => {
                      const m = CDISC_MATERIALS.find(x => x.key === k);
                      return <option key={k} value={k}>{m?.label || k}</option>;
                    })}
                  </select>
                </div>
              ))}
            </div>
            <Btn onClick={handleTracker} disabled={loadingTracker} variant="accent">
              {loadingTracker ? "⏳ Recalculating..." : "Recalculate Full System Impact →"}
            </Btn>
          </Card>

          {/* Results per component */}
          {trackerResult && (
            <>
              {/* Summary row */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 16, marginBottom: 20 }}>
                <StatCard label="System Avg Score" value={trackerResult.avg_score?.toFixed(1)} sub={`Grade ${trackerResult.avg_grade}`} color={GRADE_COLOR[trackerResult.avg_grade]} icon="📊" />
                <StatCard label="Total System Cost" value={`₹${(trackerResult.total_cost/1e6).toFixed(2)}M`} color={C.text} icon="💰" />
                <StatCard label="Total Carbon" value={`${(trackerResult.total_carbon/1000).toFixed(1)}t CO₂`} color={C.accent} icon="🏭" />
              </div>

              {/* Per-component results */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 16 }}>
                {Object.entries(trackerResult.components).map(([comp, data]) => (
                  <Card key={comp} style={{ padding: 0, overflow: "hidden" }}>
                    <div style={{ background: data.is_cdisc ? `${C.primary}10` : `${C.amber}10`, padding: "12px 16px", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 16 }}>{COMPONENT_ICONS[comp]}</span>
                        <div>
                          <div style={{ fontSize: 10, fontWeight: 600, color: C.textDim, textTransform: "uppercase" }}>{COMPONENT_LABELS[comp]}</div>
                          <div style={{ fontWeight: 700, fontSize: 13, color: C.text }}>{data.full_name?.split("—")[0]?.trim()}</div>
                          {!data.is_cdisc && <div style={{ fontSize: 10, color: C.amber }}>Conventional baseline</div>}
                        </div>
                      </div>
                      <span style={{ fontWeight: 800, fontSize: 20, color: GRADE_COLOR[data.grade] }}>{data.grade}</span>
                    </div>
                    <div style={{ padding: "12px 16px" }}>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 8, marginBottom: 10 }}>
                        {[
                          ["Score", `${data.sustainability_score?.toFixed(1)} / 100`, GRADE_COLOR[data.grade]],
                          ["Carbon Saving", data.carbon_saving_pct, data.is_cdisc ? C.primary : C.amber],
                          ["Carbon", `${Math.round(data.embodied_carbon).toLocaleString()} kg`, C.textMid],
                          ["Cost", `₹${Math.round(data.cost).toLocaleString()}`, C.textMid],
                        ].map(([k,v,c]) => (
                          <div key={k} style={{ background: C.bg, borderRadius: 6, padding: "6px 8px", border: `1px solid ${C.border}` }}>
                            <Label>{k}</Label>
                            <div style={{ fontSize: 12, fontWeight: 700, color: c }}>{v}</div>
                          </div>
                        ))}
                      </div>
                      <Pill color={data.meets_target ? C.primary : C.red}>
                        {data.meets_target ? "✓ Meets Target" : "✗ Below Target"}
                      </Pill>
                      {data.speed_benefit && <div style={{ fontSize: 11, color: C.textDim, marginTop: 6 }}>⚡ {data.speed_benefit}</div>}
                    </div>
                  </Card>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );

  // ── PANEL: Export ─────────────────────────────────────────────────────────
  const ExportPanel = () => (
    <div>
      <SectionTitle sub="Download PDF reports for your team and stakeholders.">Export Reports</SectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        {[
          { title: "Technical Report", desc: "Full ML analysis, all 8 CDISC technology predictions grouped by component, engineering justification, component-level breakdown, and constraint evaluation. For structural engineers and project managers.", icon: "📄", action: exportTechnical, variant: "accent" },
          { title: "Executive Summary", desc: "High-level CDISC recommendation, sustainability grade, carbon savings vs conventional, component system overview, and local context advisory. For stakeholders and decision makers.", icon: "📊", action: exportExecutive, variant: "primary" },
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
      <aside style={{ width: 240, background: C.sidebar, display: "flex", flexDirection: "column", position: "fixed", top: 0, left: 0, bottom: 0, zIndex: 50 }}>
        <div style={{ padding: "24px 20px 20px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 34, height: 34, background: C.primary, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17 }}>🏗</div>
            <div>
              <div style={{ fontWeight: 800, fontSize: 15, color: "#fff" }}>GreenBuild</div>
              <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", letterSpacing: 1 }}>AI PLATFORM</div>
            </div>
          </div>
        </div>
        <nav style={{ flex: 1, padding: "16px 12px", display: "flex", flexDirection: "column", gap: 2 }}>
          {NAV.map(item => {
            const done = completedSteps[item.id];
            const active = activeNav === item.id;
            return (
              <button key={item.id} onClick={() => setActiveNav(item.id)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 8, border: "none", cursor: "pointer", background: active ? C.sidebarAct : "transparent", color: active ? "#fff" : "rgba(255,255,255,0.55)", textAlign: "left", width: "100%", transition: "all 0.15s" }}>
                <span style={{ fontSize: 14 }}>{item.icon}</span>
                <span style={{ fontSize: 13, fontWeight: active ? 600 : 400, flex: 1 }}>{item.label}</span>
                {done && <span style={{ width: 7, height: 7, borderRadius: "50%", background: C.primary, flexShrink: 0 }} />}
              </button>
            );
          })}
        </nav>
        <div style={{ padding: "16px 20px", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
          {options
            ? <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: C.primary }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: C.primary }} />Analysis Ready</div>
            : <div style={{ fontSize: 12, color: "rgba(255,255,255,0.3)" }}>No analysis yet</div>}
        </div>
      </aside>

      <main style={{ marginLeft: 240, flex: 1, padding: "32px 36px", maxWidth: "calc(100vw - 240px)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 28 }}>
          <div>
            <div style={{ fontSize: 11, color: C.textDim, textTransform: "uppercase", letterSpacing: 1, marginBottom: 2 }}>Step {NAV.find(n => n.id === activeNav)?.step} of {NAV.length}</div>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, letterSpacing: -0.5 }}>{NAV.find(n => n.id === activeNav)?.label}</h1>
          </div>
          {editedParams && (
            <div style={{ display: "flex", gap: 8 }}>
              <Pill>{editedParams.building_type}</Pill>
              <Pill>{editedParams.location}</Pill>
              <Pill>{editedParams.climate_zone}</Pill>
            </div>
          )}
        </div>
        {error && <div style={{ background: `${C.red}10`, border: `1px solid ${C.red}40`, borderRadius: 8, padding: "12px 16px", marginBottom: 20, fontSize: 13, color: C.red }}>{error}</div>}
        {renderPanel()}
      </main>
    </div>
  );
}