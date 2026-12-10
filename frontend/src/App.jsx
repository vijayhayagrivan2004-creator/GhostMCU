import { useEffect, useState } from "react";

const API_BASE = "http://localhost:8000";

const PRESETS = [
  { label: "Normal", scenario: "NORMAL", faultTick: 5, adcRaw: 1400 },
  { label: "Sensor Fail", scenario: "SENSOR_FAIL", faultTick: 3, adcRaw: 9999 },
  { label: "Comm Loss", scenario: "COMM_LOSS", faultTick: 3, adcRaw: 1400 },
];

export default function App() {
  const [scenario, setScenario] = useState("SENSOR_FAIL");
  const [faultTick, setFaultTick] = useState(3);
  const [adcRaw, setAdcRaw] = useState(9999);
  const [stateData, setStateData] = useState(null);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function fetchHealth() {
    try {
      const res = await fetch(`${API_BASE}/health`);
      if (res.ok) {
        setHealth(await res.json());
      }
    } catch {
      setHealth({ status: "offline" });
    }
  }

  async function fetchLatestState() {
    try {
      const res = await fetch(`${API_BASE}/state`);
      if (res.ok) {
        const json = await res.json();
        if (!json.message) setStateData(json);
      }
    } catch {
      // ignore initial empty state
    }
  }

  useEffect(() => {
    fetchHealth();
    fetchLatestState();
  }, []);

  function applyPreset(preset) {
    setScenario(preset.scenario);
    setFaultTick(preset.faultTick);
    setAdcRaw(preset.adcRaw);
  }

  async function handleSimulate(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenario,
          fault_tick: Number(faultTick),
          adc_raw: Number(adcRaw),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Simulation request failed");
      }
      setStateData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const isFaultSafe = stateData?.final_state === "FAULT_SAFE";
  const diagnostics = Array.isArray(stateData?.diagnostics) ? stateData.diagnostics : [];
  const backendOk = health?.status === "ok";
  const binReady = Boolean(health?.binary_exists);

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        {/* Header */}
        <header style={styles.header}>
          <div style={styles.headerLeft}>
            <div style={styles.eyebrow}>VIRTUAL HARDWARE TELEMETRY</div>
            <h1 style={styles.title}>GhostMCU Control & Fault Console</h1>
            <p style={styles.subtitle}>
              React UI &rarr; FastAPI Bridge &rarr; C++ Simulator &rarr; Diagnostic Stream
            </p>
          </div>

          <div style={styles.statusGroup}>
            <div
              style={{
                ...styles.pill,
                background: backendOk ? "#ecfdf5" : "#fef2f2",
                color: backendOk ? "#065f46" : "#991b1b",
                borderColor: backendOk ? "#a7f3d0" : "#fecaca",
              }}
            >
              <span
                style={{
                  ...styles.dot,
                  background: backendOk ? "#10b981" : "#ef4444",
                }}
              />
              API: {health?.status || "checking"}
            </div>

            <div
              style={{
                ...styles.pill,
                background: binReady ? "#eff6ff" : "#fffbeb",
                color: binReady ? "#1e40af" : "#92400e",
                borderColor: binReady ? "#bfdbfe" : "#fde68a",
              }}
            >
              <span
                style={{
                  ...styles.dot,
                  background: binReady ? "#3b82f6" : "#f59e0b",
                }}
              />
              Sim Binary: {binReady ? "Ready" : "Missing"}
            </div>
          </div>
        </header>

        {/* Control Panel */}
        <section style={styles.panel}>
          <div style={styles.panelTopRow}>
            <span style={styles.sectionLabel}>Simulation Parameters</span>
            <div style={styles.presetRow}>
              {PRESETS.map((p) => {
                const active = scenario === p.scenario;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => applyPreset(p)}
                    style={{
                      ...styles.presetBtn,
                      ...(active ? styles.presetBtnActive : {}),
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSimulate} style={styles.formGrid}>
            <div style={styles.field}>
              <label htmlFor="scenario-select" style={styles.label}>
                Scenario Mode
              </label>
              <select
                id="scenario-select"
                value={scenario}
                onChange={(e) => setScenario(e.target.value)}
                style={styles.input}
              >
                <option value="NORMAL">NORMAL</option>
                <option value="SENSOR_FAIL">SENSOR_FAIL</option>
                <option value="COMM_LOSS">COMM_LOSS</option>
              </select>
            </div>

            <div style={styles.field}>
              <label htmlFor="fault-tick-input" style={styles.label}>
                Fault Tick (1–6)
              </label>
              <input
                id="fault-tick-input"
                type="number"
                min={1}
                max={6}
                value={faultTick}
                onChange={(e) => setFaultTick(e.target.value)}
                style={{ ...styles.input, fontVariantNumeric: "tabular-nums" }}
              />
            </div>

            <div style={styles.field}>
              <label htmlFor="adc-raw-input" style={styles.label}>
                ADC Raw Value
              </label>
              <input
                id="adc-raw-input"
                type="number"
                min={0}
                max={65535}
                value={adcRaw}
                onChange={(e) => setAdcRaw(e.target.value)}
                style={{ ...styles.input, fontVariantNumeric: "tabular-nums" }}
              />
            </div>

            <div style={styles.actionField}>
              <button
                type="submit"
                disabled={loading}
                style={{
                  ...styles.submitBtn,
                  opacity: loading ? 0.7 : 1,
                  cursor: loading ? "not-allowed" : "pointer",
                }}
              >
                {loading ? "Simulating..." : "Run Simulation"}
              </button>
            </div>
          </form>
        </section>

        {/* Error Banner */}
        {error && (
          <div style={styles.errorBox} role="alert">
            <strong>Simulation Error:</strong> {error}
          </div>
        )}

        {/* Telemetry Output */}
        {stateData && (
          <>
            <section style={styles.kpiGrid}>
              <div
                style={{
                  ...styles.kpiCard,
                  borderColor: isFaultSafe ? "#fecaca" : "#bbf7d0",
                  background: isFaultSafe ? "#fffbfb" : "#fafffc",
                }}
              >
                <div style={styles.kpiLabel}>MCU STATE</div>
                <div
                  style={{
                    ...styles.kpiValue,
                    color: isFaultSafe ? "#dc2626" : "#15803d",
                  }}
                >
                  {stateData.final_state || "UNKNOWN"}
                </div>
                <div style={styles.kpiMeta}>
                  {isFaultSafe ? "Fail-safe containment active" : "Nominal execution"}
                </div>
              </div>

              <div style={styles.kpiCard}>
                <div style={styles.kpiLabel}>ACTIVE FAULT</div>
                <div style={styles.kpiValue}>{stateData.active_fault || "NONE"}</div>
                <div style={styles.kpiMeta}>
                  Target tick: {stateData.fault_tick ?? faultTick}
                </div>
              </div>

              <div style={styles.kpiCard}>
                <div style={styles.kpiLabel}>GPIO PORT</div>
                <div style={{ ...styles.kpiValue, fontVariantNumeric: "tabular-nums" }}>
                  {stateData.gpio_port ?? "-"}
                </div>
                <div style={styles.kpiMeta}>Digital bus register</div>
              </div>

              <div style={styles.kpiCard}>
                <div style={styles.kpiLabel}>ADC RAW / UART</div>
                <div style={{ ...styles.kpiValue, fontVariantNumeric: "tabular-nums" }}>
                  {stateData.adc_raw ?? "-"}{" "}
                  <span style={styles.uartBadge(Boolean(stateData.uart_link_up))}>
                    {stateData.uart_link_up ? "UART UP" : "UART DOWN"}
                  </span>
                </div>
                <div style={styles.kpiMeta}>Sensor & serial link telemetry</div>
              </div>
            </section>

            {/* Diagnostics Table */}
            <section style={styles.tableCard}>
              <div style={styles.tableHeaderBar}>
                <div>
                  <h2 style={styles.tableTitle}>Per-Tick Diagnostic Logs</h2>
                  <p style={styles.tableSubtitle}>
                    Chronological state transitions and fault events from simulator
                  </p>
                </div>
                <span style={styles.countBadge}>{diagnostics.length} ticks</span>
              </div>

              <div style={styles.tableWrap}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={{ ...styles.th, width: "110px" }}>Tick (ms)</th>
                      <th style={{ ...styles.th, width: "170px" }}>Peripheral</th>
                      <th style={{ ...styles.th, width: "150px" }}>Fault Code</th>
                      <th style={{ ...styles.th, width: "140px" }}>State</th>
                      <th style={styles.th}>Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diagnostics.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={styles.emptyCell}>
                          No diagnostic entries returned for this run.
                        </td>
                      </tr>
                    ) : (
                      diagnostics.map((d, idx) => {
                        const rowFault = d.state === "FAULT_SAFE";
                        return (
                          <tr
                            key={idx}
                            style={{
                              background: rowFault
                                ? "#fff5f5"
                                : idx % 2 === 1
                                ? "#f9fafb"
                                : "#ffffff",
                            }}
                          >
                            <td style={{ ...styles.td, ...styles.monoCell }}>
                              {d.tick_ms}
                            </td>
                            <td style={styles.td}>{d.peripheral}</td>
                            <td style={{ ...styles.td, ...styles.monoCell }}>
                              {d.fault_code}
                            </td>
                            <td style={styles.td}>
                              <span style={styles.stateChip(rowFault)}>{d.state}</span>
                            </td>
                            <td style={styles.td}>{d.message}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#f1f5f9",
    color: "#0f172a",
    padding: "28px 16px",
    fontFamily: "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    boxSizing: "border-box",
  },
  container: {
    maxWidth: "1060px",
    margin: "0 auto",
    display: "flex",
    flexDirection: "column",
    gap: "18px",
  },
  header: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "14px",
    padding: "20px 24px",
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "16px",
    boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
  },
  headerLeft: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },
  eyebrow: {
    fontSize: "11px",
    fontWeight: 700,
    letterSpacing: "0.08em",
    color: "#2563eb",
  },
  title: {
    margin: 0,
    fontSize: "24px",
    fontWeight: 700,
    lineHeight: 1.2,
    color: "#0f172a",
  },
  subtitle: {
    margin: 0,
    fontSize: "13px",
    color: "#64748b",
  },
  statusGroup: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "10px",
  },
  pill: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    padding: "7px 12px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: 600,
    border: "1px solid",
  },
  dot: {
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    display: "inline-block",
  },
  panel: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "14px",
    padding: "18px 24px",
    boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
    display: "flex",
    flexDirection: "column",
    gap: "14px",
  },
  panelTopRow: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "10px",
  },
  sectionLabel: {
    fontSize: "13px",
    fontWeight: 600,
    color: "#334155",
  },
  presetRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
  },
  presetBtn: {
    padding: "5px 11px",
    fontSize: "12px",
    fontWeight: 600,
    borderRadius: "8px",
    border: "1px solid #cbd5e1",
    background: "#f8fafc",
    color: "#334155",
    cursor: "pointer",
  },
  presetBtnActive: {
    background: "#eff6ff",
    borderColor: "#3b82f6",
    color: "#1d4ed8",
  },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "14px",
    alignItems: "end",
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
  },
  label: {
    fontSize: "12px",
    fontWeight: 600,
    color: "#475569",
  },
  input: {
    height: "40px",
    padding: "0 12px",
    borderRadius: "8px",
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#0f172a",
    fontSize: "14px",
    boxSizing: "border-box",
    width: "100%",
  },
  actionField: {
    display: "flex",
    alignItems: "flex-end",
  },
  submitBtn: {
    height: "40px",
    width: "100%",
    padding: "0 16px",
    borderRadius: "8px",
    border: "none",
    background: "#0f172a",
    color: "#ffffff",
    fontSize: "14px",
    fontWeight: 600,
  },
  errorBox: {
    padding: "12px 16px",
    borderRadius: "10px",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#991b1b",
    fontSize: "13px",
  },
  kpiGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
    gap: "14px",
  },
  kpiCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "14px",
    padding: "16px 18px",
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
  },
  kpiLabel: {
    fontSize: "11px",
    fontWeight: 700,
    letterSpacing: "0.06em",
    color: "#64748b",
  },
  kpiValue: {
    fontSize: "20px",
    fontWeight: 700,
    color: "#0f172a",
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "8px",
  },
  kpiMeta: {
    fontSize: "12px",
    color: "#64748b",
  },
  uartBadge: (up) => ({
    fontSize: "11px",
    fontWeight: 700,
    padding: "2px 8px",
    borderRadius: "999px",
    background: up ? "#dcfce7" : "#fee2e2",
    color: up ? "#166534" : "#991b1b",
  }),
  tableCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "14px",
    overflow: "hidden",
    boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
  },
  tableHeaderBar: {
    padding: "16px 20px",
    borderBottom: "1px solid #e2e8f0",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
  },
  tableTitle: {
    margin: 0,
    fontSize: "16px",
    fontWeight: 700,
    color: "#0f172a",
  },
  tableSubtitle: {
    margin: "2px 0 0",
    fontSize: "12px",
    color: "#64748b",
  },
  countBadge: {
    fontSize: "12px",
    fontWeight: 600,
    padding: "4px 10px",
    borderRadius: "999px",
    background: "#f1f5f9",
    color: "#334155",
    fontVariantNumeric: "tabular-nums",
  },
  tableWrap: {
    overflowX: "auto",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: "13px",
  },
  th: {
    padding: "11px 16px",
    textAlign: "left",
    fontSize: "11px",
    fontWeight: 700,
    letterSpacing: "0.05em",
    textTransform: "uppercase",
    color: "#475569",
    background: "#f8fafc",
    borderBottom: "1px solid #e2e8f0",
  },
  td: {
    padding: "11px 16px",
    borderBottom: "1px solid #f1f5f9",
    color: "#1e293b",
    verticalAlign: "middle",
  },
  monoCell: {
    fontVariantNumeric: "tabular-nums",
    fontWeight: 600,
  },
  stateChip: (isFault) => ({
    display: "inline-block",
    padding: "3px 9px",
    borderRadius: "6px",
    fontSize: "11px",
    fontWeight: 700,
    background: isFault ? "#fee2e2" : "#dcfce7",
    color: isFault ? "#991b1b" : "#166534",
  }),
  emptyCell: {
    padding: "24px 16px",
    textAlign: "center",
    color: "#64748b",
  },
};
