const parseNumber = (value) => {
    if (value === undefined || value === null || String(value).trim() === "") return null;
    const match = String(value).replace(/,/g, "").trim().match(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i);
    if (!match) return null;
    const parsed = Number(match[0]);
    return Number.isFinite(parsed) ? parsed : null;
};

const firstValue = (...values) => values.find(
    (value) => value !== undefined && value !== null && String(value).trim() !== ""
);

const getVitalTimestamp = (log) => {
    const timestamp = Date.parse(log?.recordedAt || log?.createdAt || log?.loggedAt || "");
    return Number.isNaN(timestamp) ? 0 : timestamp;
};

export const getLatestPatientVitalLogsById = (logs) => {
    const latestByPatient = new Map();
    (Array.isArray(logs) ? logs : []).forEach((log) => {
        if (log?.patientId === undefined || log?.patientId === null) return;
        const patientId = String(log.patientId);
        const current = latestByPatient.get(patientId);
        if (!current || getVitalTimestamp(log) > getVitalTimestamp(current)) {
            latestByPatient.set(patientId, log);
        }
    });
    return latestByPatient;
};

export const getLatestPatientVitalLog = (patientId, logs) => {
    if (patientId === undefined || patientId === null) return null;
    return getLatestPatientVitalLogsById(logs).get(String(patientId)) || null;
};

const getSummaryReading = (vitals, labels) => {
    const text = String(vitals?.vitals || vitals?.vitalsNotes || "");
    const labelPattern = labels.join("|");
    const match = text.match(new RegExp(`(?:^|\\|)\\s*(?:${labelPattern})\\s*:\\s*([^|]+)`, "i"));
    return match?.[1]?.trim() || null;
};

const ruleForMetric = (metric, patient, rules) => {
    const patientId = patient?.id ?? patient?.patientId ?? null;
    const ageValue = patient?.age;
    const patientAge = ageValue === undefined || ageValue === null || ageValue === ""
        ? 35
        : Number(ageValue);
    const age = Number.isFinite(patientAge) ? patientAge : 35;
    const matches = rules.filter((rule) => {
        if (!rule.isApproved || !rule.isActive || rule.metric !== metric) return false;
        const isPatientSpecific = patientId != null
            && rule.patientId != null
            && String(rule.patientId) === String(patientId);
        const matchesAge = age >= Number(rule.ageMin ?? 0) && age <= Number(rule.ageMax ?? 150);
        return isPatientSpecific || (!rule.patientId && matchesAge);
    });

    return matches.find((rule) => patientId != null && rule.patientId != null
        && String(rule.patientId) === String(patientId))
        || matches[0]
        || rules.find((rule) => rule.isApproved && rule.isActive && !rule.patientId && rule.metric === metric)
        || null;
};

const crossesThreshold = (metric, thresholdType, value, threshold) => {
    if (threshold === null || threshold === undefined || !Number.isFinite(Number(threshold))) return false;
    const limit = Number(threshold);
    if (metric === "respiratoryRate" || metric === "spO2") {
        return thresholdType.endsWith("Low") ? value < limit : value > limit;
    }
    if (metric === "temperature") {
        if (thresholdType === "criticalHigh") return value >= limit;
        return thresholdType.endsWith("Low") ? value < limit : value > limit;
    }
    return thresholdType.endsWith("Low") ? value <= limit : value >= limit;
};

const classifyValue = (metric, value, rule) => {
    if (crossesThreshold(metric, "criticalLow", value, rule.criticalLow)
        || crossesThreshold(metric, "criticalHigh", value, rule.criticalHigh)) {
        return "Critical";
    }
    if (crossesThreshold(metric, "highLow", value, rule.highLow)
        || crossesThreshold(metric, "highHigh", value, rule.highHigh)) {
        return "Warning";
    }
    return "Normal";
};

const asApprovedRules = (rules) => Array.isArray(rules)
    ? rules.filter((rule) => rule.isApproved && rule.isActive)
    : [];

const getSeverity = (metric, value, patient, rules) => {
    const parsed = parseNumber(value);
    if (parsed === null) return null;
    const rule = ruleForMetric(metric, patient, rules);
    return rule ? classifyValue(metric, parsed, rule) : null;
};

const severityRank = (severity) => severity === "Critical" ? 0
    : severity === "Warning" ? 1
        : severity === "Normal" ? 2 : 3;

const readingDefinitions = [
    { key: "bloodPressure", label: "Blood Pressure", unit: "mmHg" },
    { key: "heartRate", label: "Heart Rate", unit: "bpm" },
    { key: "respiratoryRate", label: "Respiratory Rate", unit: "breaths/min" },
    { key: "spO2", label: "SpO₂", unit: "%" },
    { key: "temperature", label: "Temperature", unit: "°F" },
];

export const getLatestVitalClassifications = (vitals, rules, patient = {}) => {
    const source = vitals || {};
    const snapshot = source.vitalsSnapshot || {};
    const configuredRules = asApprovedRules(rules);
    const patientContext = {
        id: patient.id ?? source.patientId ?? null,
        age: patient.age ?? source.Patient?.age ?? source.patientAge,
    };
    const bloodPressure = firstValue(
        source.bloodPressure,
        snapshot.bloodPressure,
        getSummaryReading(source, ["BP", "Blood Pressure"])
    );
    const bpMatch = String(bloodPressure || "").replace(/,/g, "").match(
        /([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*\/\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)/i
    );
    const systolic = bpMatch ? Number(bpMatch[1]) : null;
    const diastolic = bpMatch ? Number(bpMatch[2]) : null;
    const values = {
        bloodPressure,
        heartRate: firstValue(source.heartRate, source.pulseRate, snapshot.heartRate, snapshot.pulseRate,
            getSummaryReading(source, ["HR", "Pulse(?: Rate)?"])),
        respiratoryRate: firstValue(source.respiratoryRate, snapshot.respiratoryRate,
            getSummaryReading(source, ["RR", "Respiratory Rate"])),
        spO2: firstValue(source.spO2, source.spo2, snapshot.spO2, snapshot.spo2,
            getSummaryReading(source, ["SpO2", "SpO₂", "O2", "Oxygen"])),
        temperature: firstValue(source.temperature, snapshot.temperature,
            getSummaryReading(source, ["Temp", "Temperature"])),
    };
    const classifications = {
        bloodPressure: bpMatch
            ? [
                getSeverity("systolicBp", systolic, patientContext, configuredRules),
                getSeverity("diastolicBp", diastolic, patientContext, configuredRules),
            ]
            : [],
        heartRate: [getSeverity("heartRate", values.heartRate, patientContext, configuredRules)],
        respiratoryRate: [getSeverity("respiratoryRate", values.respiratoryRate, patientContext, configuredRules)],
        spO2: [getSeverity("spO2", values.spO2, patientContext, configuredRules)],
        temperature: [getSeverity("temperature", values.temperature, patientContext, configuredRules)],
    };
    const timestamp = firstValue(source.recordedAt, source.createdAt, source.loggedAt, snapshot.recordedAt) || null;

    return readingDefinitions.map(({ key, label, unit }) => {
        const componentSeverities = classifications[key];
        const severity = componentSeverities.includes("Critical") ? "Critical"
            : componentSeverities.includes("Warning") ? "Warning"
                : componentSeverities.length > 0 && componentSeverities.every((item) => item === "Normal")
                    ? "Normal"
                    : componentSeverities.length === 1 ? componentSeverities[0] : null;
        const value = values[key];
        const displayValue = value === undefined || value === null || String(value).trim() === ""
            ? "—"
            : String(value).trim().replace(/\s*(?:mmHg|bpm|breaths\/min|\/min|°F|%)$/i, "");
        return {
            key,
            label,
            value: value ?? null,
            displayValue,
            unit,
            severity,
            componentSeverities,
            timestamp,
        };
    });
};

export const getAlertMeasurementSeverity = (alert, nurseLog, rules) => {
    const alertType = String(alert?.alertType || "");
    const snapshot = alert?.vitalsSnapshot || {};
    const source = nurseLog || snapshot;
    const patient = {
        id: alert?.patientId ?? source.patientId,
        age: alert?.Patient?.age ?? source.Patient?.age,
    };
    const configuredRules = asApprovedRules(rules);
    if (configuredRules.length === 0) return null;

    if (/\bbp\b|blood.?pressure/i.test(alertType)) {
        const pressure = firstValue(source.bloodPressure, snapshot.bloodPressure, alert?.recordedValue);
        const match = String(pressure || "").replace(/,/g, "").match(
            /([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*\/\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)/i
        );
        if (!match) return null;
        const systolic = getSeverity("systolicBp", Number(match[1]), patient, configuredRules);
        const diastolic = getSeverity("diastolicBp", Number(match[2]), patient, configuredRules);
        if (systolic === null || diastolic === null) return null;
        if (systolic === "Critical" || diastolic === "Critical") return "Critical";
        if (systolic === "Warning" || diastolic === "Warning") return "Warning";
        return "Normal";
    }

    const metric = /heart|pulse|\bhr\b/i.test(alertType) ? "heartRate"
        : /respiratory|breath|\brr\b/i.test(alertType) ? "respiratoryRate"
            : /temp|fever/i.test(alertType) ? "temperature"
                : /spo2|spo[₂2]|oxygen|\bo2\b/i.test(alertType) ? "spO2"
                    : null;
    if (!metric) return null;

    const value = metric === "heartRate"
        ? firstValue(source.heartRate, source.pulseRate, snapshot.heartRate, alert?.recordedValue)
        : metric === "respiratoryRate"
            ? firstValue(source.respiratoryRate, snapshot.respiratoryRate, alert?.recordedValue)
            : metric === "temperature"
                ? firstValue(source.temperature, snapshot.temperature, alert?.recordedValue)
                : firstValue(source.spO2, source.spo2, snapshot.spO2, snapshot.spo2, alert?.recordedValue);
    return getSeverity(metric, value, patient, configuredRules);
};

export const getAlertDisplayTitle = (alertType, severity) => {
    const title = String(alertType || "Vital measurement");
    if (severity !== "Normal") return title;

    if (/\bbp\b|blood.?pressure/i.test(title)) return "Blood Pressure";
    if (/heart|pulse|\bhr\b/i.test(title)) return "Heart Rate";
    if (/respiratory|breath|\brr\b/i.test(title)) return "Respiratory Rate";
    if (/temp|fever/i.test(title)) return "Temperature";
    if (/spo2|spo[₂2]|oxygen|\bo2\b/i.test(title)) return "SpO₂";
    return title.replace(/^Abnormal\s+/i, "");
};

export const sortVitalClassificationsBySeverity = (readings) => (Array.isArray(readings) ? readings : [])
    .slice()
    .sort((left, right) => severityRank(left.severity) - severityRank(right.severity));
