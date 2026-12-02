import assert from "node:assert/strict";
import test from "node:test";
import {
    getAlertDisplayTitle,
    getAlertMeasurementSeverity,
    getLatestPatientVitalLog,
    getLatestPatientVitalLogsById,
    getLatestVitalClassifications,
    sortVitalClassificationsBySeverity,
} from "../src/utils/alertMeasurementSeverity.js";

const rules = [
    { metric: "heartRate", ageMin: 13, ageMax: 150, criticalLow: 45, criticalHigh: 130, highLow: 50, highHigh: 120, isApproved: true, isActive: true },
    { metric: "systolicBp", ageMin: 13, ageMax: 150, criticalLow: 85, criticalHigh: 180, highLow: 90, highHigh: 140, isApproved: true, isActive: true },
    { metric: "diastolicBp", ageMin: 13, ageMax: 150, criticalLow: 50, criticalHigh: 120, highLow: 60, highHigh: 90, isApproved: true, isActive: true },
    { metric: "respiratoryRate", ageMin: 13, ageMax: 150, criticalLow: 8, criticalHigh: 30, highLow: 12, highHigh: 20, isApproved: true, isActive: true },
    { metric: "spO2", ageMin: 0, ageMax: 150, criticalLow: 90, criticalHigh: 100, highLow: 95, isApproved: true, isActive: true },
    { metric: "temperature", ageMin: 0, ageMax: 150, criticalLow: 95, criticalHigh: 103, highLow: 97, highHigh: 99.5, isApproved: true, isActive: true },
];

const alert = (alertType, overrides = {}) => ({
    patientId: "patient-1",
    Patient: { age: 35 },
    severity: "Critical",
    status: "Resolved",
    alertType,
    ...overrides,
});

test("classifies the current measurement independently of resolved or monitoring status", () => {
    assert.equal(
        getAlertMeasurementSeverity(alert("Abnormal Heart Rate"), { heartRate: 75 }, rules),
        "Normal"
    );
    assert.equal(
        getAlertMeasurementSeverity(alert("Abnormal Heart Rate", { status: "Under Review" }), { heartRate: 130 }, rules),
        "Critical"
    );
});

test("classifies blood pressure from both systolic and diastolic thresholds", () => {
    assert.equal(getAlertMeasurementSeverity(alert("Abnormal BP"), { bloodPressure: "129/80" }, rules), "Normal");
    assert.equal(getAlertMeasurementSeverity(alert("Abnormal BP"), { bloodPressure: "165/80" }, rules), "Warning");
    assert.equal(getAlertMeasurementSeverity(alert("Abnormal BP"), { bloodPressure: "190/80" }, rules), "Critical");
});

test("classifies temperature and respiratory measurements against approved rules", () => {
    assert.equal(getAlertMeasurementSeverity(alert("Abnormal Body Temperature"), { temperature: 98.6 }, rules), "Normal");
    assert.equal(getAlertMeasurementSeverity(alert("Abnormal Body Temperature"), { temperature: 103 }, rules), "Critical");
    assert.equal(getAlertMeasurementSeverity(alert("Abnormal Respiratory Rate"), { respiratoryRate: 25 }, rules), "Warning");
});

test("does not classify against unapproved or inactive rules", () => {
    const unavailableRules = rules.map((rule) => ({ ...rule, isApproved: false }));
    assert.equal(
        getAlertMeasurementSeverity(alert("Abnormal Heart Rate"), { heartRate: 130 }, unavailableRules),
        null
    );
});

test("uses neutral vital titles when the latest measurement is normal", () => {
    assert.equal(getAlertDisplayTitle("Abnormal Heart Rate", "Normal"), "Heart Rate");
    assert.equal(getAlertDisplayTitle("Abnormal BP", "Normal"), "Blood Pressure");
    assert.equal(getAlertDisplayTitle("Abnormal Heart Rate", "Critical"), "Abnormal Heart Rate");
});

const classifyLog = (log) => getLatestVitalClassifications(
    { patientId: "patient-1", ...log },
    rules,
    { id: "patient-1", age: 35 }
);
const severity = (readings, key) => readings.find((reading) => reading.key === key)?.severity;

test("classifies all five latest vital readings as normal, warning, or critical", () => {
    const normal = classifyLog({
        bloodPressure: "120/80",
        heartRate: 75,
        respiratoryRate: 16,
        spO2: 98,
        temperature: 98.6,
    });
    assert.deepEqual(normal.map((reading) => reading.severity), ["Normal", "Normal", "Normal", "Normal", "Normal"]);

    for (const [key, log] of [
        ["bloodPressure", { bloodPressure: "90/80" }],
        ["heartRate", { heartRate: 120 }],
        ["respiratoryRate", { respiratoryRate: 11 }],
        ["spO2", { spO2: 94 }],
        ["temperature", { temperature: 96.9 }],
    ]) {
        assert.equal(severity(classifyLog(log), key), "Warning");
    }

    for (const [key, log] of [
        ["bloodPressure", { bloodPressure: "85/80" }],
        ["heartRate", { heartRate: 130 }],
        ["respiratoryRate", { respiratoryRate: 7 }],
        ["spO2", { spO2: 89 }],
        ["temperature", { temperature: 94.9 }],
        ["temperature", { temperature: 103 }],
    ]) {
        assert.equal(severity(classifyLog(log), key), "Critical");
    }
});

test("preserves extreme BP, RR, SpO2, and heart-rate measurements for classification", () => {
    for (const bloodPressure of ["1000/67", "200000/80", "120/200"]) {
        assert.equal(severity(classifyLog({ bloodPressure }), "bloodPressure"), "Critical");
    }
    assert.equal(severity(classifyLog({ respiratoryRate: 2000 }), "respiratoryRate"), "Critical");
    assert.equal(severity(classifyLog({ spO2: 29 }), "spO2"), "Critical");
    assert.equal(severity(classifyLog({ spO2: 2000 }), "spO2"), "Critical");
    assert.equal(severity(classifyLog({ heartRate: 2000 }), "heartRate"), "Critical");
    assert.equal(severity(classifyLog({ heartRate: -2000 }), "heartRate"), "Critical");
});

test("keeps the supplied exclusive and inclusive boundary behavior", () => {
    assert.equal(severity(classifyLog({ bloodPressure: "90/60" }), "bloodPressure"), "Warning");
    assert.equal(severity(classifyLog({ bloodPressure: "140/90" }), "bloodPressure"), "Warning");
    assert.equal(severity(classifyLog({ respiratoryRate: 12 }), "respiratoryRate"), "Normal");
    assert.equal(severity(classifyLog({ respiratoryRate: 20 }), "respiratoryRate"), "Normal");
    assert.equal(severity(classifyLog({ respiratoryRate: 30 }), "respiratoryRate"), "Warning");
    assert.equal(severity(classifyLog({ spO2: 95 }), "spO2"), "Normal");
    assert.equal(severity(classifyLog({ spO2: 100 }), "spO2"), "Normal");
    assert.equal(severity(classifyLog({ temperature: 97 }), "temperature"), "Normal");
    assert.equal(severity(classifyLog({ temperature: 99.5 }), "temperature"), "Normal");
    assert.equal(severity(classifyLog({ temperature: 103 }), "temperature"), "Critical");
});

test("sorts abnormal measurements ahead of normal context and uses latest-log timestamps", () => {
    const readings = classifyLog({
        bloodPressure: "120/80",
        heartRate: 134,
        respiratoryRate: 16,
        spO2: 98,
        temperature: 98.6,
        recordedAt: "2026-12-02T03:00:00.000Z",
    });
    const sorted = sortVitalClassificationsBySeverity(readings);
    assert.equal(sorted[0].key, "heartRate");
    assert.equal(sorted[0].severity, "Critical");
    assert.ok(sorted.slice(1).every((reading) => reading.severity === "Normal"));
    assert.ok(readings.every((reading) => reading.timestamp === "2026-12-02T03:00:00.000Z"));
});

test("uses approved patient-specific rules over general rules for the latest-log card", () => {
    const customizedRules = [
        ...rules,
        { metric: "heartRate", patientId: "patient-1", ageMin: 0, ageMax: 150, criticalLow: 30, criticalHigh: 180, highLow: 40, highHigh: 130, isApproved: true, isActive: true },
    ];
    const readings = getLatestVitalClassifications(
        { patientId: "patient-1", heartRate: 134 },
        customizedRules,
        { id: "patient-1", age: 35 }
    );
    assert.equal(severity(readings, "heartRate"), "Warning");
});

test("selects the latest full vitals log by matching patient ID without cross-patient leakage", () => {
    const logs = [
        { patientId: 7, createdAt: "2026-12-01T10:00:00Z", bloodPressure: "120/80", heartRate: 80, respiratoryRate: 16, spO2: 98, temperature: 98.6 },
        { patientId: "7", createdAt: "2026-12-02T10:00:00Z", bloodPressure: "200000/80", heartRate: 134, respiratoryRate: 2000, spO2: 2000, temperature: 103 },
        { patientId: 8, createdAt: "2026-12-03T10:00:00Z", bloodPressure: "120/80", heartRate: 80, respiratoryRate: 16, spO2: 98, temperature: 98.6 },
    ];
    const latestByPatient = getLatestPatientVitalLogsById(logs);
    const selectedLog = getLatestPatientVitalLog("7", logs);
    assert.equal(latestByPatient.get("7"), selectedLog);
    assert.equal(selectedLog.heartRate, 134);
    assert.equal(latestByPatient.get("8").heartRate, 80);

    const cardReadings = getLatestVitalClassifications(selectedLog, rules, { id: "7", age: 35 });
    assert.deepEqual(cardReadings.map((reading) => reading.severity), [
        "Critical", "Critical", "Critical", "Critical", "Critical",
    ]);
});
