import { getLatestVitalClassifications, sortVitalClassificationsBySeverity } from "../utils/alertMeasurementSeverity";

const severityStyles = {
    Critical: { background: "#fee2e2", color: "#b91c1c", border: "#fecaca" },
    Warning: { background: "#fef3c7", color: "#92400e", border: "#fcd34d" },
    Normal: { background: "#dcfce7", color: "#047857", border: "#a7f3d0" },
};

const formatTimestamp = (value) => {
    if (!value) return "Time unavailable";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
};

export default function LatestVitalReadings({ vitals, rules, patient, title = "Latest Vitals" }) {
    const readings = sortVitalClassificationsBySeverity(
        getLatestVitalClassifications(vitals, rules, patient)
    );

    return (
        <section
            aria-label={title}
            style={{
                padding: "10px 12px",
                borderRadius: "12px",
                border: "1px solid #dcebe4",
                background: "#f8fbf9",
            }}
        >
            <div style={{ marginBottom: "8px", fontSize: "12px", fontWeight: 800, color: "#334155" }}>
                {title}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 125px), 1fr))", gap: "7px" }}>
                {readings.map((reading) => {
                    const style = severityStyles[reading.severity] || {
                        background: "#f1f5f9",
                        color: "#475569",
                        border: "#cbd5e1",
                    };
                    return (
                        <div
                            key={reading.key}
                            style={{
                                minWidth: 0,
                                padding: "8px",
                                border: `1px solid ${style.border}`,
                                borderRadius: "9px",
                                background: "#ffffff",
                            }}
                        >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "5px" }}>
                                <span style={{ fontSize: "10.5px", fontWeight: 700, color: "#475569" }}>{reading.label}</span>
                                <span
                                    style={{
                                        flexShrink: 0,
                                        padding: "2px 6px",
                                        borderRadius: "999px",
                                        background: style.background,
                                        color: style.color,
                                        fontSize: "9px",
                                        lineHeight: 1.3,
                                        fontWeight: 800,
                                        textTransform: "uppercase",
                                    }}
                                >
                                    {reading.severity || "—"}
                                </span>
                            </div>
                            <div style={{ marginTop: "3px", color: "#0f172a", fontSize: "14px", fontWeight: 800, overflowWrap: "anywhere" }}>
                                {reading.displayValue}
                                {reading.value !== null && reading.value !== undefined && String(reading.value).trim() !== ""
                                    ? <span style={{ marginLeft: "3px", fontSize: "10px", fontWeight: 600, color: "#64748b" }}>{reading.unit}</span>
                                    : null}
                            </div>
                            <div style={{ marginTop: "3px", fontSize: "9.5px", lineHeight: 1.3, color: "#64748b" }}>
                                {formatTimestamp(reading.timestamp)}
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
