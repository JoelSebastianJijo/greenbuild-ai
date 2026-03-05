import { useState } from "react";
import axios from "axios";
import jsPDF from "jspdf";

const API = "http://localhost:8000";

const GRADE_COLOR = {
  A: "#10b981",
  B: "#34d399",
  C: "#f59e0b",
  D: "#f97316",
  F: "#ef4444",
};

const FEASIBILITY_COLOR = {
  High: "#10b981",
  Medium: "#f59e0b",
  Low: "#ef4444",
};

export default function App() {
  const [brief, setBrief] = useState("");
  const [params, setParams] = useState(null);
  const [editedParams, setEditedParams] = useState(null);
  const [constraints, setConstraints] = useState({
    max_budget: "",
    max_duration: "",
    min_sustainability: "",
  });
  const [options, setOptions] = useState(null);
  const [bestOption, setBestOption] = useState(null);
  const [reasoning, setReasoning] = useState(null);
  const [localContext, setLocalContext] = useState(null);
  const [expandedReasoning, setExpandedReasoning] = useState({});
  const [trackerMaterial, setTrackerMaterial] = useState("concrete");
  const [trackerResult, setTrackerResult] = useState(null);
  const [loadingTracker, setLoadingTracker] = useState(false);
  const [loading, setLoading] = useState({
    extract: false,
    negotiate: false,
    reasoning: false,
    local: false,
  });
  const [error, setError] = useState("");

  // ── Step 1: Extract ────────────────────────────────────────────────────────
  const handleExtract = async () => {
    if (!brief.trim()) return;
    setLoading((l) => ({ ...l, extract: true }));
    setError("");
    try {
      const res = await axios.post(`${API}/extract`, { brief });
      const p = res.data.params;
      setParams(p);
      setEditedParams({ ...p, material: "concrete" });
      setConstraints({
        max_budget: p.budget,
        max_duration: p.duration,
        min_sustainability: 60,
      });
      fetchLocalContext(p.location, p.climate_zone, p.building_type);
    } catch (e) {
      setError("Extraction failed. Check your backend.");
    }
    setLoading((l) => ({ ...l, extract: false }));
  };

  const fetchLocalContext = async (location, climate_zone, building_type) => {
    setLoading((l) => ({ ...l, local: true }));
    try {
      const res = await axios.post(`${API}/local-context`, {
        location,
        climate_zone,
        building_type,
      });
      setLocalContext(res.data);
    } catch (e) {}
    setLoading((l) => ({ ...l, local: false }));
  };

  // ── Step 2: Negotiate ──────────────────────────────────────────────────────
  const handleNegotiate = async () => {
    setLoading((l) => ({ ...l, negotiate: true }));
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
      fetchReasoning(editedParams, res.data.options, res.data.best_option);
    } catch (e) {
      setError("Negotiation failed. Check your backend.");
    }
    setLoading((l) => ({ ...l, negotiate: false }));
  };

  // ── Step 3: Reasoning ──────────────────────────────────────────────────────
  const fetchReasoning = async (p, opts, best) => {
    setLoading((l) => ({ ...l, reasoning: true }));
    try {
      const res = await axios.post(`${API}/reasoning`, {
        params: p,
        options: opts,
        best_option: best,
      });
      setReasoning(res.data.reasoning);
    } catch (e) {}
    setLoading((l) => ({ ...l, reasoning: false }));
  };

  // ── Tracker ────────────────────────────────────────────────────────────────
  const handleTracker = async () => {
    setLoadingTracker(true);
    try {
      const res = await axios.post(`${API}/tracker`, {
        params: { ...editedParams, material: trackerMaterial },
        max_budget: Number(constraints.max_budget),
        max_duration: Number(constraints.max_duration),
        min_sustainability: Number(constraints.min_sustainability),
      });
      setTrackerResult(res.data);
    } catch (e) {}
    setLoadingTracker(false);
  };

  // ── PDF Export ─────────────────────────────────────────────────────────────
  const exportTechnical = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("GreenBuild AI — Technical Report", 14, 20);
    doc.setFontSize(11);
    doc.text(`Building Type: ${editedParams.building_type}`, 14, 35);
    doc.text(`Area: ${editedParams.area} m²`, 14, 42);
    doc.text(`Floors: ${editedParams.floors}`, 14, 49);
    doc.text(`Budget: Rs ${Number(editedParams.budget).toLocaleString()}`, 14, 56);
    doc.text(`Location: ${editedParams.location} | Climate: ${editedParams.climate_zone}`, 14, 63);
    doc.text(`Soil: ${editedParams.soil_type} | Structure: ${editedParams.structural_system}`, 14, 70);

    if (options) {
      doc.setFontSize(13);
      doc.text("Tradeoff Analysis", 14, 85);
      doc.setFontSize(9);
      let y = 93;
      options.forEach((o) => {
        doc.text(
          `${o.material.toUpperCase()} | Cost: Rs ${Math.round(o.cost).toLocaleString()} | Carbon: ${Math.round(o.embodied_carbon).toLocaleString()} kg CO2 | Score: ${o.sustainability_score.toFixed(1)} (${o.grade}) | ${o.feasibility_label}`,
          14,
          y
        );
        y += 8;
      });
    }

    if (reasoning && bestOption) {
      const r = reasoning[bestOption];
      if (r) {
        doc.setFontSize(13);
        doc.text(`Recommended: ${bestOption.toUpperCase()}`, 14, 155);
        doc.setFontSize(10);
        doc.text(r.headline, 14, 163);
        let y = 171;
        r.reasons.forEach((reason) => {
          const lines = doc.splitTextToSize(`• ${reason}`, 180);
          doc.text(lines, 14, y);
          y += lines.length * 6;
        });
      }
    }

    doc.save("greenbuild-technical-report.pdf");
  };

  const exportExecutive = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("GreenBuild AI — Executive Summary", 14, 20);
    doc.setFontSize(12);
    doc.text("Project Overview", 14, 35);
    doc.setFontSize(10);
    doc.text(`A ${editedParams.building_type} project of ${editedParams.area} m² across ${editedParams.floors} floors.`, 14, 43);
    doc.text(`Total budget: Rs ${Number(editedParams.budget).toLocaleString()}`, 14, 51);
    doc.text(`Location: ${editedParams.location} (${editedParams.climate_zone} climate)`, 14, 59);

    if (bestOption && options) {
      const best = options.find((o) => o.material === bestOption);
      if (best) {
        doc.setFontSize(12);
        doc.text("Recommended Option", 14, 75);
        doc.setFontSize(10);
        doc.text(`Material: ${bestOption.toUpperCase()}`, 14, 83);
        doc.text(`Estimated Cost: Rs ${Math.round(best.cost).toLocaleString()}`, 14, 91);
        doc.text(`Carbon Footprint: ${Math.round(best.embodied_carbon).toLocaleString()} kg CO2`, 14, 99);
        doc.text(`Sustainability Grade: ${best.grade} (${best.sustainability_score.toFixed(1)}/100)`, 14, 107);
        doc.text(`Feasibility: ${best.feasibility_label}`, 14, 115);

        const budgetDiff = best.cost - Number(constraints.max_budget);
        if (budgetDiff > 0) {
          doc.text(`Note: This option exceeds budget by Rs ${Math.round(budgetDiff).toLocaleString()} (${best.budget_delta}%)`, 14, 123);
        } else {
          doc.text(`This option is within budget with Rs ${Math.round(Math.abs(budgetDiff)).toLocaleString()} to spare.`, 14, 123);
        }
      }
    }

    if (localContext) {
      doc.setFontSize(12);
      doc.text("Local Context Advisory", 14, 140);
      doc.setFontSize(10);
      const lines = doc.splitTextToSize(localContext.narrative, 180);
      doc.text(lines, 14, 148);
    }

    doc.save("greenbuild-executive-summary.pdf");
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={{ fontFamily: "Inter, sans-serif", background: "#0f172a", minHeight: "100vh", color: "#e2e8f0" }}>

      {/* Navbar */}
      <nav style={{ background: "#1e293b", padding: "16px 32px", borderBottom: "1px solid #334155", display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ width: 32, height: 32, background: "#10b981", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "bold", fontSize: 16 }}>G</div>
        <span style={{ fontSize: 20, fontWeight: 700, color: "#f1f5f9" }}>GreenBuild AI</span>
        <span style={{ marginLeft: "auto", fontSize: 13, color: "#64748b" }}>Intelligent Sustainable Construction Workflow</span>
      </nav>

      {/* Hero */}
      <div style={{ textAlign: "center", padding: "48px 32px 32px" }}>
        <h1 style={{ fontSize: 36, fontWeight: 800, color: "#f1f5f9", margin: 0 }}>
          From Brief to Decision —{" "}
          <span style={{ color: "#10b981" }}>Automatically</span>
        </h1>
        <p style={{ color: "#94a3b8", marginTop: 12, fontSize: 16 }}>
          Paste your project brief. Get ranked sustainable recommendations with full engineering justification.
        </p>
      </div>

      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px 80px" }}>

        {/* Error */}
        {error && (
          <div style={{ background: "#7f1d1d", border: "1px solid #ef4444", borderRadius: 8, padding: "12px 16px", marginBottom: 24, color: "#fca5a5" }}>
            {error}
          </div>
        )}

        {/* Section 1 — Brief Input */}
        <section style={{ background: "#1e293b", borderRadius: 12, padding: 24, marginBottom: 24, border: "1px solid #334155" }}>
          <h2 style={{ margin: "0 0 8px", fontSize: 18, color: "#f1f5f9" }}>Step 1 — Paste Project Brief</h2>
          <p style={{ color: "#64748b", fontSize: 13, margin: "0 0 16px" }}>Raw text, no formatting needed. AI will extract all parameters automatically.</p>
          <textarea
            rows={6}
            placeholder="The proposed development is a 5-storey commercial office building in Kochi with a total floor area of 6,000 m²..."
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: 12, color: "#e2e8f0", fontSize: 14, resize: "vertical", boxSizing: "border-box" }}
          />
          <button
            onClick={handleExtract}
            disabled={loading.extract || !brief.trim()}
            style={{ marginTop: 12, background: loading.extract ? "#334155" : "#10b981", color: "#fff", border: "none", borderRadius: 8, padding: "10px 24px", fontSize: 14, fontWeight: 600, cursor: "pointer" }}
          >
            {loading.extract ? "Extracting..." : "Extract Parameters →"}
          </button>
        </section>

        {/* Section 2 — Extracted Parameters */}
        {editedParams && (
          <section style={{ background: "#1e293b", borderRadius: 12, padding: 24, marginBottom: 24, border: "1px solid #334155" }}>
            <h2 style={{ margin: "0 0 16px", fontSize: 18, color: "#f1f5f9" }}>Step 2 — Review Extracted Parameters</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12, marginBottom: 20 }}>
              {[
                { label: "Building Type", key: "building_type", options: ["residential", "commercial", "industrial", "institutional"] },
                { label: "Area (m²)", key: "area", type: "number" },
                { label: "Floors", key: "floors", type: "number" },
                { label: "Budget (Rs)", key: "budget", type: "number" },
                { label: "Duration (days)", key: "duration", type: "number" },
                { label: "Location", key: "location", options: ["urban", "suburban", "rural"] },
                { label: "Climate Zone", key: "climate_zone", options: ["hot_humid", "hot_dry", "temperate", "cold", "composite"] },
                { label: "Soil Type", key: "soil_type", options: ["clay", "sandy", "rocky", "loamy"] },
                { label: "Structural System", key: "structural_system", options: ["frame", "load_bearing", "hybrid"] },
                { label: "Material", key: "material", options: ["concrete", "steel", "wood", "clt", "composite", "recycled_aggregate"] },
              ].map(({ label, key, type, options: opts }) => (
                <div key={key} style={{ background: "#0f172a", borderRadius: 8, padding: 12, border: "1px solid #334155" }}>
                  <div style={{ fontSize: 11, color: "#64748b", marginBottom: 4, textTransform: "uppercase", letterSpacing: 1 }}>{label}</div>
                  {opts ? (
                    <select
                      value={editedParams[key]}
                      onChange={(e) => setEditedParams({ ...editedParams, [key]: e.target.value })}
                      style={{ width: "100%", background: "#1e293b", border: "none", color: "#e2e8f0", fontSize: 13, padding: "4px 0" }}
                    >
                      {opts.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  ) : (
                    <input
                      type={type}
                      value={editedParams[key]}
                      onChange={(e) => setEditedParams({ ...editedParams, [key]: e.target.value })}
                      style={{ width: "100%", background: "transparent", border: "none", color: "#10b981", fontSize: 14, fontWeight: 600 }}
                    />
                  )}
                </div>
              ))}
            </div>

            {/* Constraints */}
            <div style={{ borderTop: "1px solid #334155", paddingTop: 16, marginBottom: 16 }}>
              <h3 style={{ margin: "0 0 12px", fontSize: 15, color: "#94a3b8" }}>Project Constraints</h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
                {[
                  { label: "Max Budget (Rs)", key: "max_budget" },
                  { label: "Max Duration (days)", key: "max_duration" },
                  { label: "Min Sustainability Score", key: "min_sustainability" },
                ].map(({ label, key }) => (
                  <div key={key} style={{ background: "#0f172a", borderRadius: 8, padding: 12, border: "1px solid #334155" }}>
                    <div style={{ fontSize: 11, color: "#64748b", marginBottom: 4, textTransform: "uppercase", letterSpacing: 1 }}>{label}</div>
                    <input
                      type="number"
                      value={constraints[key]}
                      onChange={(e) => setConstraints({ ...constraints, [key]: e.target.value })}
                      style={{ width: "100%", background: "transparent", border: "none", color: "#f59e0b", fontSize: 14, fontWeight: 600 }}
                    />
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={handleNegotiate}
              disabled={loading.negotiate}
              style={{ background: loading.negotiate ? "#334155" : "#6366f1", color: "#fff", border: "none", borderRadius: 8, padding: "10px 24px", fontSize: 14, fontWeight: 600, cursor: "pointer" }}
            >
              {loading.negotiate ? "Analysing..." : "Run Sustainability Analysis →"}
            </button>
          </section>
        )}

        {/* Section 3 — Tradeoff Table */}
        {options && (
          <section style={{ background: "#1e293b", borderRadius: 12, padding: 24, marginBottom: 24, border: "1px solid #334155" }}>
            <h2 style={{ margin: "0 0 16px", fontSize: 18, color: "#f1f5f9" }}>Step 3 — Tradeoff Comparison</h2>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #334155" }}>
                    <th style={{ textAlign: "left", padding: "8px 12px", color: "#64748b", fontWeight: 600 }}>Metric</th>
                    {options.map((o) => (
                      <th key={o.material} style={{
                        textAlign: "center", padding: "8px 12px", color: o.material === bestOption ? "#10b981" : "#94a3b8", fontWeight: 700,
                        background: o.material === bestOption ? "#052e16" : "transparent",
                        borderRadius: o.material === bestOption ? "8px 8px 0 0" : 0
                      }}>
                        {o.material === bestOption ? "⭐ " : ""}{o.material.toUpperCase()}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    { label: "💰 Cost (Rs)", render: (o) => Math.round(o.cost).toLocaleString() },
                    { label: "🌱 Carbon (kg CO2)", render: (o) => Math.round(o.embodied_carbon).toLocaleString() },
                    { label: "⚡ Energy (kWh/yr)", render: (o) => Math.round(o.operational_energy).toLocaleString() },
                    { label: "♻ Sustainability", render: (o) => `${o.sustainability_score.toFixed(1)}/100` },
                    { label: "🏅 Grade", render: (o) => o.grade, color: (o) => GRADE_COLOR[o.grade] },
                    { label: "✅ Feasibility", render: (o) => o.feasibility_label, color: (o) => FEASIBILITY_COLOR[o.feasibility_label] },
                    { label: "📅 Within Timeline", render: (o) => o.within_timeline ? "✓" : "✗", color: (o) => o.within_timeline ? "#10b981" : "#ef4444" },
                    { label: "💵 Within Budget", render: (o) => o.within_budget ? "✓" : "✗", color: (o) => o.within_budget ? "#10b981" : "#ef4444" },
                  ].map(({ label, render, color }) => (
                    <tr key={label} style={{ borderBottom: "1px solid #1e293b" }}>
                      <td style={{ padding: "8px 12px", color: "#64748b" }}>{label}</td>
                      {options.map((o) => (
                        <td key={o.material} style={{
                          textAlign: "center", padding: "8px 12px",
                          color: color ? color(o) : "#e2e8f0",
                          fontWeight: color ? 700 : 400,
                          background: o.material === bestOption ? "#052e16" : "transparent",
                        }}>
                          {render(o)}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <td style={{ padding: "12px", color: "#64748b", fontWeight: 700 }}>VERDICT</td>
                    {options.map((o) => (
                      <td key={o.material} style={{
                        textAlign: "center", padding: "12px",
                        background: o.material === bestOption ? "#052e16" : "transparent",
                        color: o.material === bestOption ? "#10b981" : "#475569",
                        fontWeight: 700, fontSize: 12
                      }}>
                        {o.material === bestOption ? "⭐ BEST OPTION" : o.feasibility_score >= 2 ? "Viable" : "Not Advised"}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
            {bestOption && options && (
              <div style={{ marginTop: 16, padding: "12px 16px", background: "#052e16", borderRadius: 8, border: "1px solid #10b981", fontSize: 13, color: "#34d399" }}>
                {(() => {
                  const best = options.find((o) => o.material === bestOption);
                  if (!best) return null;
                  return best.within_budget
                    ? `✓ ${bestOption.toUpperCase()} is the best balanced option — within budget and achieves a ${best.grade} sustainability grade.`
                    : `${bestOption.toUpperCase()} is the best balanced option. It exceeds budget by ${best.budget_delta}% but achieves the highest sustainability score of ${best.sustainability_score.toFixed(1)}/100.`;
                })()}
              </div>
            )}
          </section>
        )}

        {/* Section 4 — Reasoning Chain */}
        {reasoning && (
          <section style={{ background: "#1e293b", borderRadius: 12, padding: 24, marginBottom: 24, border: "1px solid #334155" }}>
            <h2 style={{ margin: "0 0 16px", fontSize: 18, color: "#f1f5f9" }}>Step 4 — Engineering Reasoning</h2>
            {loading.reasoning && <p style={{ color: "#64748b" }}>Generating reasoning chains...</p>}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {Object.entries(reasoning).map(([material, data]) => (
                <div key={material} style={{
                  background: "#0f172a", borderRadius: 8, border: `1px solid ${material === bestOption ? "#10b981" : "#334155"}`,
                  overflow: "hidden"
                }}>
                  <div
                    onClick={() => setExpandedReasoning((e) => ({ ...e, [material]: !e[material] }))}
                    style={{ padding: "12px 16px", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}
                  >
                    <div>
                      <span style={{ fontWeight: 700, color: material === bestOption ? "#10b981" : "#94a3b8", marginRight: 8 }}>
                        {material === bestOption ? "⭐ " : ""}{material.toUpperCase()}
                      </span>
                      <span style={{ fontSize: 13, color: "#64748b" }}>{data.headline}</span>
                    </div>
                    <span style={{ color: "#64748b" }}>{expandedReasoning[material] ? "▲" : "▼"}</span>
                  </div>
                  {expandedReasoning[material] && (
                    <div style={{ padding: "0 16px 16px", borderTop: "1px solid #1e293b" }}>
                      <ul style={{ margin: "12px 0 8px", paddingLeft: 20, color: "#cbd5e1", fontSize: 13, lineHeight: 1.7 }}>
                        {data.reasons.map((r, i) => <li key={i}>{r}</li>)}
                      </ul>
                      {data.risk && (
                        <div style={{ background: "#1c1917", border: "1px solid #78350f", borderRadius: 6, padding: "8px 12px", fontSize: 12, color: "#fbbf24" }}>
                          ⚠ Risk: {data.risk}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Section 5 — Local Context */}
        {localContext && (
          <section style={{ background: "#1e293b", borderRadius: 12, padding: 24, marginBottom: 24, border: "1px solid #334155" }}>
            <h2 style={{ margin: "0 0 16px", fontSize: 18, color: "#f1f5f9" }}>Step 5 — Local Context</h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <div style={{ background: "#0f172a", borderRadius: 8, padding: 16, border: "1px solid #334155" }}>
                <div style={{ fontSize: 11, color: "#64748b", marginBottom: 8, textTransform: "uppercase", letterSpacing: 1 }}>Climate Advisory</div>
                <p style={{ margin: 0, fontSize: 13, color: "#cbd5e1", lineHeight: 1.7 }}>{localContext.narrative}</p>
              </div>
              <div style={{ background: "#0f172a", borderRadius: 8, padding: 16, border: "1px solid #334155" }}>
                <div style={{ fontSize: 11, color: "#64748b", marginBottom: 8, textTransform: "uppercase", letterSpacing: 1 }}>Regional Data</div>
                <div style={{ fontSize: 13, color: "#cbd5e1", lineHeight: 2 }}>
                  <div>🌡 Insulation: <span style={{ color: "#10b981" }}>{localContext.climate_rules.insulation_priority}</span></div>
                  <div>🪟 Glazing: <span style={{ color: "#10b981" }}>{localContext.climate_rules.glazing}</span></div>
                  <div>🚚 Transport: <span style={{ color: "#f59e0b" }}>{localContext.location_rules.transport_emissions}</span></div>
                  <div>✅ Recommended: <span style={{ color: "#10b981" }}>{localContext.climate_rules.recommended_materials.join(", ")}</span></div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Section 6 — Live Tracker */}
        {options && (
          <section style={{ background: "#1e293b", borderRadius: 12, padding: 24, marginBottom: 24, border: "1px solid #334155" }}>
            <h2 style={{ margin: "0 0 8px", fontSize: 18, color: "#f1f5f9" }}>Step 6 — Live Sustainability Tracker</h2>
            <p style={{ color: "#64748b", fontSize: 13, margin: "0 0 16px" }}>Simulate a material substitution during construction and see the impact instantly.</p>
            <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 16 }}>
              <div style={{ background: "#0f172a", borderRadius: 8, padding: 12, border: "1px solid #334155" }}>
                <div style={{ fontSize: 11, color: "#64748b", marginBottom: 4, textTransform: "uppercase", letterSpacing: 1 }}>Substitute Material</div>
                <select
                  value={trackerMaterial}
                  onChange={(e) => setTrackerMaterial(e.target.value)}
                  style={{ background: "#1e293b", border: "none", color: "#e2e8f0", fontSize: 14, padding: "4px 0" }}
                >
                  {["concrete", "steel", "wood", "clt", "composite", "recycled_aggregate"].map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <button
                onClick={handleTracker}
                disabled={loadingTracker}
                style={{ background: loadingTracker ? "#334155" : "#0891b2", color: "#fff", border: "none", borderRadius: 8, padding: "10px 24px", fontSize: 14, fontWeight: 600, cursor: "pointer" }}
              >
                {loadingTracker ? "Recalculating..." : "Recalculate Impact →"}
              </button>
            </div>
            {trackerResult && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12 }}>
                {[
                  { label: "Material", value: trackerResult.material.toUpperCase(), color: "#e2e8f0" },
                  { label: "Cost (Rs)", value: Math.round(trackerResult.cost).toLocaleString(), color: "#e2e8f0" },
                  { label: "Carbon (kg CO2)", value: Math.round(trackerResult.embodied_carbon).toLocaleString(), color: "#e2e8f0" },
                  { label: "Sustainability Score", value: `${trackerResult.sustainability_score.toFixed(1)}/100`, color: GRADE_COLOR[trackerResult.grade] },
                  { label: "Grade", value: trackerResult.grade, color: GRADE_COLOR[trackerResult.grade] },
                  { label: "Meets Target", value: trackerResult.meets_target ? "✓ Yes" : "✗ No", color: trackerResult.meets_target ? "#10b981" : "#ef4444" },
                ].map(({ label, value, color }) => (
                  <div key={label} style={{ background: "#0f172a", borderRadius: 8, padding: 12, border: "1px solid #334155" }}>
                    <div style={{ fontSize: 11, color: "#64748b", marginBottom: 4, textTransform: "uppercase", letterSpacing: 1 }}>{label}</div>
                    <div style={{ fontSize: 15, fontWeight: 700, color }}>{value}</div>
                  </div>
                ))}
                {trackerResult.suggestion && (
                  <div style={{ gridColumn: "1 / -1", background: "#1c1917", border: "1px solid #f59e0b", borderRadius: 8, padding: "12px 16px", fontSize: 13, color: "#fbbf24" }}>
                    💡 {trackerResult.suggestion}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* Section 7 — Export */}
        {options && reasoning && (
          <section style={{ background: "#1e293b", borderRadius: 12, padding: 24, border: "1px solid #334155" }}>
            <h2 style={{ margin: "0 0 8px", fontSize: 18, color: "#f1f5f9" }}>Step 7 — Export Reports</h2>
            <p style={{ color: "#64748b", fontSize: 13, margin: "0 0 16px" }}>Two versions of the same analysis — one for engineers, one for stakeholders.</p>
            <div style={{ display: "flex", gap: 12 }}>
              <button
                onClick={exportTechnical}
                style={{ background: "#1d4ed8", color: "#fff", border: "none", borderRadius: 8, padding: "12px 24px", fontSize: 14, fontWeight: 600, cursor: "pointer" }}
              >
                📄 Download Technical Report
              </button>
              <button
                onClick={exportExecutive}
                style={{ background: "#7c3aed", color: "#fff", border: "none", borderRadius: 8, padding: "12px 24px", fontSize: 14, fontWeight: 600, cursor: "pointer" }}
              >
                📊 Download Executive Summary
              </button>
            </div>
          </section>
        )}

      </div>
    </div>
  );
}
