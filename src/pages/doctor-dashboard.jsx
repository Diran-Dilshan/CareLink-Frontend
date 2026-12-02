import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import {
    createRealtimeSocket,
    playCriticalAlertTone,
    showBrowserAlertNotification,
    enableBrowserPushAlerts,
} from "../services/realtime";
import {
    Activity,
    Users,
    Stethoscope,
    CalendarClock,
    ShieldAlert,
    LogOut,
    HeartPulse,
    Clock,
    FileText,
    RefreshCw,
    X,
    Search,
    Menu,
    PanelLeftClose,
    PanelLeft,
    Bell,
    Sparkles,
    Check,
    Edit3,
    ChevronRight,
    UserRound,
    Plus,
    Eye,
    Pill,
    UploadCloud,
    BrainCircuit,
    ClipboardList,
    ExternalLink,
    LayoutDashboard,
    Send,
    MessageSquare,
    ShieldCheck,
    ChevronDown,
    ChevronUp,
    AlertCircle,
    CheckCircle2,
    Paperclip
} from "lucide-react";
import {
    getAlertDisplayTitle,
    getAlertMeasurementSeverity,
    getLatestPatientVitalLogsById,
    getLatestVitalClassifications,
    sortVitalClassificationsBySeverity,
} from "../utils/alertMeasurementSeverity";
import LatestVitalReadings from "../components/LatestVitalReadings";
import {
    loadSeenBadges,
    saveSeenBadges,
    markTabItemsSeen,
    countUnseenItems,
    countUnseenAlertGroups,
} from "../utils/seenSidebarBadges";

const getAlertPatientKey = (alert) => alert.patientId ? String(alert.patientId) : `unlinked:${alert.id}`;
const hasAlertInterimOrders = (alert) => Boolean(
    alert.interimOrders &&
    ((Array.isArray(alert.interimOrders.medications) && alert.interimOrders.medications.length > 0) ||
        (Array.isArray(alert.interimOrders.checklist) && alert.interimOrders.checklist.length > 0) ||
        alert.interimOrders.etaNote)
);

const getHighestNurseAlert = (alerts) => alerts
    .slice()
    .sort((a, b) => {
        const severityDiff = (b.severity === "Critical" ? 2 : b.severity === "Warning" ? 1 : 0)
            - (a.severity === "Critical" ? 2 : a.severity === "Warning" ? 1 : 0);
        if (severityDiff !== 0) return severityDiff;
        return new Date(b.createdAt || b.updatedAt || 0) - new Date(a.createdAt || a.updatedAt || 0);
    })[0] || null;

const parseNurseVitalsText = (text) => {
    if (!text) return [];
    const metricPattern = /^\s*(BP|Blood Pressure|HR|Pulse(?: Rate)?|RR|Respiratory Rate|SpO2|SpO₂|O2|Oxygen|Temp|Temperature)\s*:\s*(.+?)\s*$/i;
    const keyByLabel = {
        bp: "bloodPressure",
        "blood pressure": "bloodPressure",
        hr: "heartRate",
        pulse: "heartRate",
        "pulse rate": "heartRate",
        rr: "respiratoryRate",
        "respiratory rate": "respiratoryRate",
        spo2: "spO2",
        "spo₂": "spO2",
        o2: "spO2",
        oxygen: "spO2",
        temp: "temperature",
        temperature: "temperature",
    };
    return String(text)
        .split(/\s*\|\s*|\s+(?=(?:BP|Blood Pressure|HR|Pulse(?: Rate)?|RR|Respiratory Rate|SpO2|SpO₂|O2|Oxygen|Temp|Temperature)\s*:)/i)
        .map((segment) => {
            const match = segment.match(metricPattern);
            if (!match) return { key: null, text: segment.trim() };
            return { key: keyByLabel[match[1].toLowerCase()], text: segment.trim() };
        })
        .filter((segment) => segment.text);
};

const getLatestNurseLogReading = (alertType, log) => {
    if (!log) return null;
    const metric = [
        { key: "bloodPressure", pattern: /\bbp\b|blood.?pressure/i, value: log.bloodPressure, unit: "mmHg" },
        { key: "heartRate", pattern: /heart|pulse|\bhr\b/i, value: log.heartRate ?? log.pulseRate, unit: "bpm" },
        { key: "respiratoryRate", pattern: /respiratory|breath|\brr\b/i, value: log.respiratoryRate, unit: "breaths/min" },
        { key: "temperature", pattern: /temp|fever/i, value: log.temperature, unit: "°F" },
        { key: "spO2", pattern: /spo2|spo₂|oxygen|o2/i, value: log.spO2 ?? log.spo2, unit: "%" },
    ].find((vital) => vital.pattern.test(String(alertType || "")));
    if (!metric) return null;

    const parsedValue = parseNurseVitalsText(log.vitals || log.vitalsNotes)
        .find((vital) => vital.key === metric.key)
        ?.text.replace(/^[^:]+:\s*/, "");
    const hasStructuredValue = metric.value !== undefined
        && metric.value !== null
        && String(metric.value).trim() !== "";
    const value = hasStructuredValue ? metric.value : parsedValue;
    if (value === undefined || value === null || String(value).trim() === "") return null;

    const reading = String(value).trim();
    return reading.toLowerCase().endsWith(metric.unit.toLowerCase())
        ? reading
        : `${reading} ${metric.unit}`;
};

const groupCriticalAlertsByPatient = (alerts) => {
    const groups = new Map();
    alerts.forEach((alert) => {
        const patientKey = getAlertPatientKey(alert);
        const groupKey = patientKey;
        if (!groups.has(groupKey)) groups.set(groupKey, { groupKey, patientKey, alerts: [] });
        groups.get(groupKey).alerts.push(alert);
    });
    return Array.from(groups.values()).map((group) => {
        const newestFirst = group.alerts.slice().sort(
            (a, b) => new Date(b.createdAt || b.updatedAt || 0) - new Date(a.createdAt || a.updatedAt || 0)
        );
        const latestByFinding = new Map();
        newestFirst.forEach((alert) => {
            const findingKey = String(alert.alertType || alert.id).trim().toLowerCase();
            if (!latestByFinding.has(findingKey)) latestByFinding.set(findingKey, alert);
        });
        const currentFindings = Array.from(latestByFinding.values());
        return {
            ...group,
            alerts: currentFindings,
            primaryAlert: currentFindings.find((alert) => alert.status === "Active" && hasAlertInterimOrders(alert))
                || currentFindings.find((alert) => alert.status === "Active")
                || currentFindings.find((alert) => alert.status !== "Resolved" && hasAlertInterimOrders(alert))
                || currentFindings.find((alert) => alert.status !== "Resolved")
                || currentFindings[0],
        };
    });
};

export default function DoctorDashboard() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState("overview");
    const [bellMenuOpen, setBellMenuOpen] = useState(false);
    const [seenSidebarBadges, setSeenSidebarBadges] = useState(() => loadSeenBadges("carelink_seen_badges_doctor"));
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedPatient, setSelectedPatient] = useState(null);
    const [showRegisterModal, setShowRegisterModal] = useState(false);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    // Modern layout state
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [currentTime, setCurrentTime] = useState(new Date());

    // Logged-in doctor profile
    const [doctorProfile, setDoctorProfile] = useState({ name: "", specialization: "", initials: "", profileImageUrl: "" });
    const [profileForm, setProfileForm] = useState({ name: "", specialization: "", licenseNumber: "", phone: "", availability: "", profileImageUrl: "" });
    const [profileImageFile, setProfileImageFile] = useState(null);
    const [profileImagePreview, setProfileImagePreview] = useState("");
    const [removeProfileImage, setRemoveProfileImage] = useState(false);
    const [savingDoctorProfile, setSavingDoctorProfile] = useState(false);

    // Modal state for register patient
    const [newPatient, setNewPatient] = useState({
        name: "", age: "", gender: "Male", room: "", diagnosis: "", allergies: "", warnings: "None", history: ""
    });

    // Report upload form state
    const [uploadForm, setUploadForm] = useState({
        patientId: "", name: "", type: "Lab Report", fileSize: "1.5 MB"
    });
    const [uploadFile, setUploadFile] = useState(null);

    // Data lists
    const [patients, setPatients] = useState([]);
    const [reports, setReports] = useState([]);
    const [aiAnalysis, setAiAnalysis] = useState({});
    const [nurseLogs, setNurseLogs] = useState([]);
    const [doctorAppointments, setDoctorAppointments] = useState([]);
    const [availableNurses, setAvailableNurses] = useState([]);
    const [criticalPatientAlerts, setCriticalPatientAlerts] = useState([]);
    const [alertRules, setAlertRules] = useState([]);
    const [realtimeConnected, setRealtimeConnected] = useState(false);
    const [pushEnabled, setPushEnabled] = useState(() => typeof Notification !== "undefined" && Notification.permission === "granted");
    const [alertStatusFilter, setAlertStatusFilter] = useState("all");
    const [alertActionBusy, setAlertActionBusy] = useState(null);
    const userCollapsedAlertRef = useRef(false);
    const [selectedAlertModal, setSelectedAlertModal] = useState(null);
    const [alertVitalsHistory, setAlertVitalsHistory] = useState([]);
    const [loadingAlertHistory, setLoadingAlertHistory] = useState(false);
    const [alertClinicalNoteInput, setAlertClinicalNoteInput] = useState("");
    const [selectedAlertGroupIds, setSelectedAlertGroupIds] = useState([]);
    // Doctor Interim Bedside Orders (Medications + Care Checklist while Doctor is en route)
    const [interimMedName, setInterimMedName] = useState("");
    const [interimMedDosage, setInterimMedDosage] = useState("");
    const [interimMedRoute, setInterimMedRoute] = useState("Oral");
    const [interimMedsList, setInterimMedsList] = useState([]);
    const [interimTaskInput, setInterimTaskInput] = useState("");
    const [interimTasksList, setInterimTasksList] = useState([]);
    const [interimEtaNote, setInterimEtaNote] = useState("");
    const [savingInterimOrders, setSavingInterimOrders] = useState(false);
    const [docCareTeamMessages, setDocCareTeamMessages] = useState([]);
    const [docChatInput, setDocChatInput] = useState("");
    const [docChatRequiresAction, setDocChatRequiresAction] = useState(false);
    const [sendingDocChat, setSendingDocChat] = useState(false);
    const [loadingDocChat, setLoadingDocChat] = useState(false);
    const [alertSortBy, setAlertSortBy] = useState("newest");
    const [expandedAlertId, setExpandedAlertId] = useState(null);
    const [sidePanelAlertId, setSidePanelAlertId] = useState(null);
    const [sidePanelOpen, setSidePanelOpen] = useState(false);
    const [sidePanelTab, setSidePanelTab] = useState("chat");
    const [statusMenuAlertId, setStatusMenuAlertId] = useState(null);
    const [quickTodoInput, setQuickTodoInput] = useState("");
    const [addingQuickTodo, setAddingQuickTodo] = useState(false);
    const [selectedAptId, setSelectedAptId] = useState(null);
    const [aptSubTab, setAptSubTab] = useState("overview");
    const [aptListFilter, setAptListFilter] = useState("all");
    const [isPatientAppointmentsExpanded, setIsPatientAppointmentsExpanded] = useState(true);
    const [inlineNurseId, setInlineNurseId] = useState("");
    const [assigningInlineNurse, setAssigningInlineNurse] = useState(false);
    const [aptSideMessages, setAptSideMessages] = useState([]);
    const [aptSideChatInput, setAptSideChatInput] = useState("");
    const [sendingAptSideChat, setSendingAptSideChat] = useState(false);
    const [vitalEditHr, setVitalEditHr] = useState("");
    const [vitalEditSpo2, setVitalEditSpo2] = useState("");
    const [vitalEditBp, setVitalEditBp] = useState("");
    const [scanningVitals, setScanningVitals] = useState(false);
    const [scanBreaches, setScanBreaches] = useState([]);

    // Admission Modal state
    const [showAdmissionModal, setShowAdmissionModal] = useState(false);
    const [orderingAdmission, setOrderingAdmission] = useState(false);
    const [admissionForm, setAdmissionForm] = useState({
        patientId: "",
        patientName: "",
        ward: "",
        assignedNurseId: "",
        assignedNurseName: "",
        admissionReason: ""
    });

    // Prescription Modal state
    const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);
    const [overrideTarget, setOverrideTarget] = useState(null);
    const [overrideForm, setOverrideForm] = useState({ predictedDisease: "", doctorNotes: "" });
    const [overrideSubmitting, setOverrideSubmitting] = useState(false);
    const [prescTargetApt, setPrescTargetApt] = useState(null);
    const [prescPatientPhone, setPrescPatientPhone] = useState("");
    const [prescMedicines, setPrescMedicines] = useState("");
    const [prescDosage, setPrescDosage] = useState("");
    const [prescFrequency, setPrescFrequency] = useState("Twice daily");
    const [prescReminderTimes, setPrescReminderTimes] = useState(["08:00", "20:00"]);
    const [prescStartDate, setPrescStartDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [prescEndDate, setPrescEndDate] = useState(() => {
        const d = new Date();
        d.setDate(d.getDate() + 4); // 5 inclusive calendar days
        return d.toISOString().slice(0, 10);
    });
    const [prescStatus, setPrescStatus] = useState("Issued");
    const [prescDosageInstructions, setPrescDosageInstructions] = useState("");
    const [prescSubmitting, setPrescSubmitting] = useState(false);
    const [prescShowValidation, setPrescShowValidation] = useState(false);
    const [prescServerError, setPrescServerError] = useState("");

    const FREQUENCY_TIME_PRESETS = {
        "Once daily": ["08:00"],
        "Twice daily": ["08:00", "20:00"],
        "Three times daily": ["08:00", "14:00", "20:00"],
        "Four times daily": ["06:00", "12:00", "18:00", "22:00"],
        "At bedtime": ["21:00"],
    };

    const FREQUENCY_REQUIRED_COUNT = {
        "Once daily": 1,
        "At bedtime": 1,
        "Twice daily": 2,
        "Three times daily": 3,
        "Four times daily": 4,
    };

    const VALID_MEDICAL_UNITS = new Set([
        "mg", "mcg", "ug", "µg", "g", "gm", "gram", "grams", "kg", "ml", "l",
        "iu", "u", "unit", "units", "meq", "mmol", "tablet", "tablets", "tab", "tabs",
        "capsule", "capsules", "cap", "caps", "drop", "drops", "puff", "puffs",
        "spray", "sprays", "patch", "patches", "sachet", "sachets", "suppository",
        "suppositories", "vial", "vials", "ampoule", "ampoules", "tsp", "tbsp", "%"
    ]);

    const sortTimesChronologically = (times) =>
        [...times]
            .map((t) => String(t || "").trim())
            .filter(Boolean)
            .sort((a, b) => a.localeCompare(b));

    const prescValidation = useMemo(() => {
        const errors = [];
        let suggestedEndDate = null;
        const isDeactivating = prescStatus === "Cancelled" || prescStatus === "Completed";

        const findInvalidUnits = (text) => {
            if (!text) return [];
            const bad = [];
            const regex = /(\d+(?:\.\d+)?)\s*([a-zA-Zµ%]+(?:\/\d*[a-zA-Zµ]+)?)/g;
            let m;
            while ((m = regex.exec(String(text))) !== null) {
                const base = m[2].split("/")[0].toLowerCase();
                if (/^(day|days|week|weeks|month|months|hour|hours|hr|hrs|min|mins|time|times|st|nd|rd|th|x)$/i.test(base)) continue;
                if (!VALID_MEDICAL_UNITS.has(base)) bad.push(m[0]);
            }
            return bad;
        };

        const badMedUnits = findInvalidUnits(prescMedicines);
        if (badMedUnits.length > 0) {
            errors.push(`Invalid unit in medication name (${badMedUnits.join(", ")}). Use valid medical units like mg, mcg, g, mL, IU, tablets, or capsules.`);
        }

        // Duplicate medicine type check (within same prescription AND against patient's other active prescriptions)
        const normalizeMedType = (label = "") =>
            String(label || "")
                .toLowerCase()
                .replace(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|ug|µg|g|gm|grams?|kg|ml|l|iu|u|units?|meq|mmol|tablets?|tabs?|capsules?|caps?|drops?|puffs?|sprays?|patches?|sachets?|tsp|tbsp|%)(?:\/\d*[a-zA-Zµ]+)?\b/gi, "")
                .replace(/[^a-z0-9\s]/g, " ")
                .replace(/\s+/g, " ")
                .trim() || String(label || "").toLowerCase().trim();

        const medItems = String(prescMedicines || "")
            .split(/[,;\n]+/)
            .map((s) => s.trim())
            .filter(Boolean);
        const seenMedTypes = new Set();
        for (const item of medItems) {
            const base = normalizeMedType(item);
            if (seenMedTypes.has(base)) {
                errors.push(`Duplicate medication: "${item}" is already listed for this appointment. Each medicine type can only be prescribed once per scheduled appointment.`);
            } else {
                seenMedTypes.add(base);
            }
        }

        const badDosageUnits = findInvalidUnits(prescDosage);
        if (badDosageUnits.length > 0) {
            errors.push(`Invalid dosage format (${badDosageUnits.join(", ")}). Use valid medical units like mg, mcg, g, mL, IU, tablets, or capsules.`);
        }

        const badInstrUnits = findInvalidUnits(prescDosageInstructions);
        if (badInstrUnits.length > 0) {
            errors.push(`Invalid unit in care instructions (${badInstrUnits.join(", ")}). Please verify the dosage unit.`);
        }

        const nowLocal = new Date();
        const todayLocalStr = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, "0")}-${String(nowLocal.getDate()).padStart(2, "0")}`;

        let inclusiveDays = null;
        if (prescStartDate && prescEndDate) {
            const [sy, sm, sd] = prescStartDate.split("-").map(Number);
            const [ey, em, ed] = prescEndDate.split("-").map(Number);
            if (![sy, sm, sd, ey, em, ed].some(Number.isNaN)) {
                inclusiveDays = Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / 86400000) + 1;
            }
        }
        if (!isDeactivating && prescStartDate && prescStartDate < todayLocalStr) {
            errors.push(`Start Date cannot be in the past. Please select ${todayLocalStr} or a future date.`);
        }

        const requiredCount = FREQUENCY_REQUIRED_COUNT[prescFrequency] ?? null;

        if (!isDeactivating) {
            const uniqueTimes = [...new Set(prescReminderTimes.filter((t) => Boolean(t && t.trim())))];
            if (uniqueTimes.length === 0) {
                errors.push("At least one reminder time is required.");
            } else if (uniqueTimes.length !== prescReminderTimes.length) {
                errors.push("Duplicate reminder times detected. Please select distinct times.");
            } else if (requiredCount !== null && uniqueTimes.length !== requiredCount) {
                errors.push(`Frequency "${prescFrequency}" requires exactly ${requiredCount} reminder time${requiredCount > 1 ? "s" : ""} (currently ${uniqueTimes.length}).`);
            }

            // Detect frequency conflict in care instructions
            const instrLower = (prescDosageInstructions || "").toLowerCase();
            let instrFreq = null;
            if (/\b(four\s+times|4\s*times|qid)\b/i.test(instrLower)) instrFreq = { count: 4, label: "4 times daily" };
            else if (/\b(three\s+times|3\s*times|thrice|tid)\b/i.test(instrLower)) instrFreq = { count: 3, label: "3 times daily" };
            else if (/\b(twice|two\s+times|2\s*times|bid)\b/i.test(instrLower)) instrFreq = { count: 2, label: "twice daily" };
            else if (/\b(once\s+daily|one\s+time\s+daily|1\s*time\s+daily|at\s+bedtime)\b/i.test(instrLower)) instrFreq = { count: 1, label: "once daily" };

            if (requiredCount !== null && instrFreq && instrFreq.count !== requiredCount) {
                errors.push(`Frequency mismatch: Selected "${prescFrequency}" (${requiredCount}x/day), but care instructions state "${instrFreq.label}" (${instrFreq.count}x/day).`);
            }

            // Detect treatment duration mismatch
            if (inclusiveDays !== null) {
                if (inclusiveDays < 1) {
                    errors.push("End Date must be on or after the Start Date.");
                } else {
                    const durMatch = (prescDosageInstructions || "").match(/\b(\d+)\s*[-\s]?\s*days?\b/i);
                    if (durMatch) {
                        const targetDays = parseInt(durMatch[1], 10);
                        if (targetDays > 0 && targetDays !== inclusiveDays) {
                            const [sy, sm, sd] = prescStartDate.split("-").map(Number);
                            suggestedEndDate = new Date(Date.UTC(sy, sm - 1, sd + targetDays - 1)).toISOString().slice(0, 10);
                            errors.push(`Duration mismatch: ${prescStartDate} to ${prescEndDate} is ${inclusiveDays} days, but instructions mention "${durMatch[0]}". Expected End Date: ${suggestedEndDate}.`);
                        }
                    }
                }
            }
        }

        return {
            valid: errors.length === 0,
            errors,
            inclusiveDays,
            requiredCount,
            suggestedEndDate,
        };
    }, [prescMedicines, prescDosage, prescFrequency, prescReminderTimes, prescStartDate, prescEndDate, prescDosageInstructions, prescStatus, prescTargetApt, doctorAppointments]);

    // Edit Patient Bio state
    const [editPatient, setEditPatient] = useState({
        room: "", diagnosis: "", allergies: "", warnings: "", history: "", wellbeingStatus: "Stable", healthSummary: ""
    });
    const [modalSubTab, setModalSubTab] = useState("history"); // "history" or "edit"

    // Toast state
    const [toast, setToast] = useState(null);
    const showToast = (message, type = "info") => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 5000);
    };

    // Live clock timer
    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    // Real-Time Socket.IO listener for Critical Patient Alerts (no page refresh required)
    useEffect(() => {
        const socket = createRealtimeSocket();
        if (!socket) return;

        socket.on("connect", () => setRealtimeConnected(true));
        socket.on("disconnect", () => setRealtimeConnected(false));

        socket.on("critical_alert:new", (incoming) => {
            playCriticalAlertTone();
            showBrowserAlertNotification(
                `CareLink ${incoming.severity || "CRITICAL"} Alert: ${incoming.alertType}`,
                `${incoming.patientName} (${incoming.ward || "Ward"}): ${incoming.recordedValue || incoming.message}`
            );
            showToast(
                `🚨 ${incoming.severity || "CRITICAL"} ALERT: ${incoming.patientName} — ${incoming.alertType} (${incoming.recordedValue || ""})`,
                "error"
            );
            api.get("/critical-alerts").then((res) => {
                if (res.data?.success) setCriticalPatientAlerts(res.data.data || []);
            }).catch(() => { });
            api.get("/patients/nurse-logs").then((res) => {
                if (res.data?.success) setNurseLogs(res.data.data || []);
            }).catch(() => { });
        });

        socket.on("nurse_log:created", () => {
            api.get("/patients/nurse-logs").then((res) => {
                if (res.data?.success) setNurseLogs(res.data.data || []);
            }).catch(() => { });
            api.get("/critical-alerts").then((res) => {
                if (res.data?.success) setCriticalPatientAlerts(res.data.data || []);
            }).catch(() => { });
        });

        socket.on("critical_alert:updated", (updated) => {
            if (updated?.discharged && updated.patientId) {
                const dischargedPatientId = String(updated.patientId);
                setCriticalPatientAlerts((alerts) =>
                    alerts.filter((alert) => String(alert.patientId) !== dischargedPatientId)
                );
                setSelectedAlertModal((alert) =>
                    alert && String(alert.patientId) === dischargedPatientId ? null : alert
                );
                setExpandedAlertId(null);
                setSidePanelAlertId(null);
                setSidePanelOpen(false);
                return;
            }
            api.get("/patients/nurse-logs").then((res) => {
                if (res.data?.success) setNurseLogs(res.data.data || []);
            }).catch(() => { });
            api.get("/critical-alerts").then((res) => {
                if (res.data?.success) {
                    const list = res.data.data || [];
                    setCriticalPatientAlerts(list);
                    setSelectedAlertModal((prev) => {
                        if (!prev) return null;
                        const fresh = list.find((a) => a.id === prev.id);
                        if (fresh?.interimOrders) {
                            setInterimMedsList(fresh.interimOrders.medications || []);
                            setInterimTasksList(fresh.interimOrders.checklist || []);
                            setInterimEtaNote(fresh.interimOrders.etaNote || "");
                        }
                        return fresh || prev;
                    });
                }
            }).catch(() => { });
        });

        socket.on("critical_alert:escalated", (esc) => {
            playCriticalAlertTone();
            showToast(`⚠️ Escalated Alert: ${esc.patientName} — ${esc.alertType}`, "error");
            api.get("/critical-alerts").then((res) => {
                if (res.data?.success) setCriticalPatientAlerts(res.data.data || []);
            }).catch(() => { });
        });

        socket.on("care_team:message", (payload) => {
            if (!payload?.message) return;
            setSidePanelAlertId((currentSideId) => {
                setSelectedAlertModal((currentModal) => {
                    if ((currentModal && currentModal.id === payload.alertId) || currentSideId === payload.alertId) {
                        setDocCareTeamMessages((prev) =>
                            prev.some((m) => m.id === payload.message.id) ? prev : [...prev, payload.message]
                        );
                    } else if (payload.message.senderRole === "nurse") {
                        showToast(`💬 ${payload.message.senderName}: ${payload.message.message}`, "info");
                    }
                    return currentModal;
                });
                return currentSideId;
            });
        });

        socket.on("care_team:task_verified", (payload) => {
            if (!payload?.message) return;
            setDocCareTeamMessages((prev) =>
                prev.map((m) => (m.id === payload.message.id ? payload.message : m))
            );
            if (payload.message.taskStatus === "Verified") {
                showToast(`✅ ${payload.message.verifiedBy || "Nurse"} verified task: "${payload.message.taskText || payload.message.message}"`, "success");
            }
        });

        return () => {
            socket.disconnect();
        };
    }, []);

    const handleEnableDoctorPush = async () => {
        const res = await enableBrowserPushAlerts();
        if (res.enabled) {
            setPushEnabled(true);
            showToast("Browser push alerts enabled for Critical Patient Alerts!", "success");
        } else {
            showToast(res.reason || "Could not enable browser alerts.", "error");
        }
    };

    const handleOpenAlertModal = async (alertObj, relatedAlertIds = [alertObj?.id].filter(Boolean)) => {
        setSelectedAlertModal(alertObj);
        setSelectedAlertGroupIds(relatedAlertIds);
        setAlertClinicalNoteInput("");
        const existingOrders = alertObj?.interimOrders || {};
        setInterimMedsList(Array.isArray(existingOrders.medications) ? existingOrders.medications : []);
        setInterimTasksList(Array.isArray(existingOrders.checklist) ? existingOrders.checklist : []);
        setInterimEtaNote(existingOrders.etaNote || "");
        setInterimMedName("");
        setInterimMedDosage("");
        setInterimMedRoute("Oral");
        setInterimTaskInput("");
        setDocChatInput("");
        setLoadingAlertHistory(true);
        setLoadingDocChat(true);
        try {
            const [res, chatRes] = await Promise.all([
                api.get(`/critical-alerts/${alertObj.id}/vitals-history`),
                api.get(`/critical-alerts/${alertObj.id}/chat`),
            ]);
            if (res.data?.success) setAlertVitalsHistory(res.data.data || []);
            if (chatRes.data?.success) setDocCareTeamMessages(chatRes.data.data?.messages || []);
        } catch (err) {
            setAlertVitalsHistory([]);
            setDocCareTeamMessages([]);
        } finally {
            setLoadingAlertHistory(false);
            setLoadingDocChat(false);
        }
    };

    useEffect(() => {
        if (activeTab !== "critical-alerts") {
            userCollapsedAlertRef.current = false;
            return;
        }
        if (criticalPatientAlerts.length === 0) {
            userCollapsedAlertRef.current = false;
            setExpandedAlertId(null);
            setSidePanelAlertId(null);
            setSidePanelOpen(false);
            setDocCareTeamMessages([]);
            return;
        }
        const patientGroups = groupCriticalAlertsByPatient(criticalPatientAlerts);
        if (!expandedAlertId || !patientGroups.some((group) => group.primaryAlert.id === expandedAlertId)) {
            if (userCollapsedAlertRef.current) return;
            const firstActive = patientGroups.find((group) =>
                group.alerts.some((alert) => alert.status !== "Resolved")
            ) || patientGroups[0];
            if (firstActive) setExpandedAlertId(firstActive.primaryAlert.id);
        }
    }, [activeTab, criticalPatientAlerts, expandedAlertId]);

    useEffect(() => {
        if (activeTab !== "critical-alerts") return undefined;

        let isMounted = true;
        const refreshCriticalAlerts = async () => {
            try {
                const res = await api.get("/critical-alerts");
                if (isMounted && res.data?.success && Array.isArray(res.data.data)) {
                    setCriticalPatientAlerts(res.data.data);
                }
            } catch (err) {
                console.error("Failed to refresh critical patient alerts:", err);
            }
        };

        void refreshCriticalAlerts();
        const timer = setInterval(() => void refreshCriticalAlerts(), 15_000);
        return () => {
            isMounted = false;
            clearInterval(timer);
        };
    }, [activeTab]);

    useEffect(() => {
        if (activeTab !== "critical-alerts" || !sidePanelOpen || !sidePanelAlertId) return;
        let cancelled = false;
        setLoadingDocChat(true);
        api.get(`/critical-alerts/${sidePanelAlertId}/chat`)
            .then((chatRes) => {
                if (!cancelled && chatRes.data?.success) {
                    setDocCareTeamMessages(chatRes.data.data?.messages || []);
                }
            })
            .catch(() => {
                if (!cancelled) setDocCareTeamMessages([]);
            })
            .finally(() => {
                if (!cancelled) setLoadingDocChat(false);
            });
        return () => { cancelled = true; };
    }, [activeTab, sidePanelOpen, sidePanelAlertId]);

    const handleSendDocCareTeamMessage = async (e, explicitAlertId = null) => {
        e.preventDefault();
        const targetId = explicitAlertId || selectedAlertModal?.id || sidePanelAlertId;
        if (!targetId || !docChatInput.trim() || sendingDocChat) return;
        setSendingDocChat(true);
        try {
            const res = await api.post(`/critical-alerts/${targetId}/chat`, {
                message: docChatInput.trim(),
                requiresAction: docChatRequiresAction,
                taskText: docChatRequiresAction ? docChatInput.trim() : undefined,
            });
            if (res.data?.success && res.data.data) {
                setDocCareTeamMessages((prev) =>
                    prev.some((m) => m.id === res.data.data.id) ? prev : [...prev, res.data.data]
                );
                setDocChatInput("");
                setDocChatRequiresAction(false);
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to send message.", "error");
        } finally {
            setSendingDocChat(false);
        }
    };

    const handleAddQuickTodoTask = async (e, targetAlert) => {
        e.preventDefault();
        if (!targetAlert || !quickTodoInput.trim() || addingQuickTodo) return;
        setAddingQuickTodo(true);
        try {
            const existingOrders = targetAlert.interimOrders || {};
            const existingMeds = Array.isArray(existingOrders.medications) ? existingOrders.medications : [];
            const existingChecklist = Array.isArray(existingOrders.checklist) ? existingOrders.checklist : [];
            const updatedChecklist = [
                ...existingChecklist,
                { id: `chk-${Date.now()}`, task: quickTodoInput.trim(), completed: false }
            ];
            const res = await api.post(`/critical-alerts/${targetAlert.id}/interim-orders`, {
                medications: existingMeds,
                checklist: updatedChecklist,
                etaNote: existingOrders.etaNote || "",
            });
            if (res.data?.success) {
                setQuickTodoInput("");
                showToast("Bedside task added to Nursing To-Do Checklist!", "success");
                const updatedRes = await api.get("/critical-alerts");
                if (updatedRes.data?.success) {
                    setCriticalPatientAlerts(updatedRes.data.data || []);
                }
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to add bedside task.", "error");
        } finally {
            setAddingQuickTodo(false);
        }
    };

    const handleDoctorComingToBedside = async (targetAlert) => {
        if (!targetAlert || alertActionBusy) return;
        setAlertActionBusy(`coming:${targetAlert.id}`);
        try {
            const existingOrders = targetAlert.interimOrders || {};
            const existingMeds = Array.isArray(existingOrders.medications) ? existingOrders.medications : [];
            const existingChecklist = Array.isArray(existingOrders.checklist) ? existingOrders.checklist : [];
            await api.post(`/critical-alerts/${targetAlert.id}/interim-orders`, {
                medications: existingMeds,
                checklist: existingChecklist,
                etaNote: "Doctor is on the way to bedside",
            });
            if (targetAlert.status !== "Under Review") {
                await api.put(`/critical-alerts/${targetAlert.id}/status`, {
                    status: "Under Review",
                    clinicalNotes: "Doctor is coming to bedside — Under Monitoring.",
                });
            }
            const updatedRes = await api.get("/critical-alerts");
            if (updatedRes.data?.success) setCriticalPatientAlerts(updatedRes.data.data || []);
            showToast("Nurse notified: Doctor is on the way to bedside!", "success");
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to notify nurse.", "error");
        } finally {
            setAlertActionBusy(null);
        }
    };

    const handleSaveInterimOrders = async (alertId) => {
        if (savingInterimOrders) return;
        // Include any typed-but-not-yet-added medication or task so doctor never loses text on submit
        const finalMeds = [...interimMedsList];
        if (interimMedName.trim()) {
            finalMeds.push({
                id: `med-${Date.now()}`,
                name: interimMedName.trim(),
                dosage: interimMedDosage.trim(),
                route: interimMedRoute.trim(),
                given: false,
            });
        }
        const finalTasks = [...interimTasksList];
        if (interimTaskInput.trim()) {
            finalTasks.push({
                id: `chk-${Date.now()}`,
                task: interimTaskInput.trim(),
                completed: false,
            });
        }
        if (finalMeds.length === 0 && finalTasks.length === 0 && !interimEtaNote.trim()) {
            showToast("Please add at least one medication, bedside task, or ETA note for the nurse.", "error");
            return;
        }
        setSavingInterimOrders(true);
        try {
            const res = await api.post(`/critical-alerts/${alertId}/interim-orders`, {
                medications: finalMeds,
                checklist: finalTasks,
                etaNote: interimEtaNote.trim(),
            });
            if (res.data?.success) {
                showToast("Interim medications & bedside checklist sent to nurse in real time!", "success");
                setInterimMedName("");
                setInterimMedDosage("");
                setInterimTaskInput("");
                const [updatedRes, logsRes] = await Promise.all([
                    api.get("/critical-alerts"),
                    api.get("/patients/nurse-logs"),
                ]);
                if (updatedRes.data?.success) {
                    const list = updatedRes.data.data || [];
                    setCriticalPatientAlerts(list);
                    const fresh = list.find((a) => a.id === alertId);
                    if (fresh) {
                        setSelectedAlertModal(fresh);
                        setInterimMedsList(fresh.interimOrders?.medications || []);
                        setInterimTasksList(fresh.interimOrders?.checklist || []);
                        setInterimEtaNote(fresh.interimOrders?.etaNote || "");
                    }
                }
                if (logsRes.data?.success) setNurseLogs(logsRes.data.data || []);
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to send interim orders to nurse.", "error");
        } finally {
            setSavingInterimOrders(false);
        }
    };

    const handleAcknowledgeCriticalAlert = async (alertId) => {
        if (alertActionBusy) return;
        const alertIds = Array.isArray(alertId)
            ? alertId.filter((id) => criticalPatientAlerts.some((alert) => alert.id === id && alert.status === "Active"))
            : [alertId];
        if (alertIds.length === 0) return;
        setAlertActionBusy(`ack:${alertIds[0]}`);
        try {
            const responses = await Promise.all(alertIds.map((id) => api.put(`/critical-alerts/${id}/acknowledge`, {
                clinicalNotes: alertClinicalNoteInput.trim() || undefined,
            })));
            if (responses.some((res) => !res.data?.success)) throw new Error("One or more symptoms could not be acknowledged.");
            if (responses.length > 0) {
                showToast("Critical alert acknowledged! Document clinical action before resolving.", "success");
                setAlertClinicalNoteInput("");
                const [updatedRes, logsRes] = await Promise.all([
                    api.get("/critical-alerts"),
                    api.get("/patients/nurse-logs"),
                ]);
                if (updatedRes.data?.success) {
                    setCriticalPatientAlerts(updatedRes.data.data || []);
                    if (selectedAlertModal?.id === alertId) {
                        const fresh = (updatedRes.data.data || []).find((a) => a.id === alertId);
                        if (fresh) setSelectedAlertModal(fresh);
                    }
                }
                if (logsRes.data?.success) setNurseLogs(logsRes.data.data || []);
            }
        } catch (err) {
            showToast(err.response?.data?.message || err.message || "Failed to acknowledge alert.", "error");
        } finally {
            setAlertActionBusy(null);
        }
    };

    const handleUpdateCriticalAlertStatus = async (alertId, status) => {
        if (alertActionBusy) return;
        const alertIds = status === "Active" && Array.isArray(alertId)
            ? [alertId[0]]
            : status === "Resolved" && Array.isArray(alertId)
                ? alertId.filter((id) => criticalPatientAlerts.some((alert) => alert.id === id && alert.status !== "Resolved"))
                : Array.isArray(alertId) ? alertId : [alertId];
        if (alertIds.length === 0) return;
        setAlertActionBusy(`status:${alertIds[0]}`);
        try {
            const responses = await Promise.all(alertIds.map((id) => {
                const endpoint = status === "Resolved"
                    ? `/critical-alerts/${id}/resolve`
                    : `/critical-alerts/${id}/status`;
                return api.put(endpoint, {
                    status,
                    clinicalNotes: alertClinicalNoteInput.trim() || undefined,
                });
            }));
            if (responses.some((res) => !res.data?.success)) throw new Error("One or more symptoms could not be updated.");
            if (responses.length > 0) {
                showToast(`Alert marked as ${status}.`, "success");
                setAlertClinicalNoteInput("");
                const [updatedRes, logsRes] = await Promise.all([
                    api.get("/critical-alerts"),
                    api.get("/patients/nurse-logs"),
                ]);
                if (updatedRes.data?.success) {
                    setCriticalPatientAlerts(updatedRes.data.data || []);
                    if (selectedAlertModal?.id === alertId) {
                        const fresh = (updatedRes.data.data || []).find((a) => a.id === alertId);
                        if (fresh) setSelectedAlertModal(fresh);
                    }
                }
                if (logsRes.data?.success) setNurseLogs(logsRes.data.data || []);
            }
        } catch (err) {
            showToast(err.response?.data?.message || err.message || "Failed to update alert status.", "error");
        } finally {
            setAlertActionBusy(null);
        }
    };

    const handleAddDoctorAlertNote = async (alertId) => {
        if (!alertClinicalNoteInput.trim() || alertActionBusy) {
            showToast("Please enter clinical notes before saving.", "error");
            return;
        }
        setAlertActionBusy(`note:${alertId}`);
        try {
            const res = await api.post(`/critical-alerts/${alertId}/notes`, { notes: alertClinicalNoteInput.trim() });
            if (res.data?.success) {
                showToast("Clinical action note added to alert.", "success");
                setAlertClinicalNoteInput("");
                const [updatedRes, logsRes] = await Promise.all([
                    api.get("/critical-alerts"),
                    api.get("/patients/nurse-logs"),
                ]);
                if (updatedRes.data?.success) {
                    setCriticalPatientAlerts(updatedRes.data.data || []);
                    const fresh = (updatedRes.data.data || []).find((a) => a.id === alertId);
                    if (fresh) setSelectedAlertModal(fresh);
                }
                if (logsRes.data?.success) setNurseLogs(logsRes.data.data || []);
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to save clinical note.", "error");
        } finally {
            setAlertActionBusy(null);
        }
    };

    useEffect(() => {
        if (selectedPatient) {
            setEditPatient({
                room: selectedPatient.room || "",
                diagnosis: selectedPatient.diagnosis || "",
                allergies: selectedPatient.allergies || "",
                warnings: selectedPatient.warnings || "",
                history: selectedPatient.history || "",
                wellbeingStatus: selectedPatient.wellbeingStatus || "Stable",
                healthSummary: selectedPatient.healthSummary || ""
            });
        }
    }, [selectedPatient]);

    const handleLogout = () => {
        sessionStorage.removeItem("token");
        sessionStorage.removeItem("user");
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
    };

    const fetchDoctorData = async () => {
        try {
            const aptRes = await api.get("/appointments");
            if (aptRes.data?.success) setDoctorAppointments(aptRes.data.data || []);
        } catch (err) { console.error("Failed to fetch doctor appointments:", err); }

        try {
            const patientRes = await api.get("/patients");
            if (patientRes.data?.success) {
                setPatients((patientRes.data.data || []).map(p => ({
                    id: p.id, userId: p.userId,
                    name: p.User?.name || "Unknown",
                    email: p.User?.email || "",
                    age: p.age, gender: p.gender, room: p.room,
                    diagnosis: p.diagnosis, allergies: p.allergies, warnings: p.warnings,
                    history: p.medicalHistory, status: p.status,
                    wellbeingStatus: p.wellbeingStatus, healthSummary: p.healthSummary,
                    medicationAdherence: p.medicationAdherence,
                    activeAlertsCount: p.activeAlertsCount, alertDetail: p.alertDetail
                })));
            }
        } catch (err) { console.error("Failed to fetch patients:", err); }

        try {
            const nurseRes = await api.get("/patients/nurse-logs");
            if (nurseRes.data?.success) setNurseLogs(nurseRes.data.data || []);
        } catch (err) { console.error("Failed to fetch nurse logs:", err); }

        try {
            const nurseListRes = await api.get("/patients/nurses");
            if (nurseListRes.data?.success) setAvailableNurses(nurseListRes.data.data || []);
        } catch (err) { console.error("Failed to fetch available nurses:", err); }

        try {
            const alertRes = await api.get("/critical-alerts");
            if (alertRes.data?.success) setCriticalPatientAlerts(alertRes.data.data || []);
        } catch (err) { console.error("Failed to fetch critical patient alerts:", err); }

        try {
            const rulesRes = await api.get("/critical-alerts/rules");
            if (rulesRes.data?.success) setAlertRules(rulesRes.data.data || []);
        } catch (err) { console.error("Failed to fetch approved vital alert rules:", err); }

        try {
            const triageRes = await api.get("/triage/history/all");
            if (triageRes.data?.success) {
                const historyAll = triageRes.data.data || [];
                setReports(historyAll.filter(item => item.documentUrl).map(item => {
                    const urlParts = item.documentUrl.split('/');
                    const filename = urlParts[urlParts.length - 1]
                        .replace(/^[a-fA-F0-9-]{36}_\d+_/g, '')
                        .replace(/^[a-fA-F0-9-]{36}_/g, '');
                    return {
                        id: item.id, patientId: item.patientId,
                        patientName: item.Patient?.User?.name || "Unknown",
                        name: filename || "Medical Document", type: "Lab Report",
                        uploadedAt: new Date(item.createdAt).toISOString().replace('T', ' ').substring(0, 16),
                        status: item.status === "Pending" ? "Processing" : "Completed",
                        aiStatus: item.status === "Pending" ? "Pending Approval" : item.status,
                        fileSize: "1.5 MB", documentUrl: item.documentUrl
                    };
                }));
                const analysisMap = {};
                historyAll.forEach(item => {
                    analysisMap[item.id] = {
                        id: item.id, patientName: item.Patient?.User?.name || "Unknown",
                        summary: item.aiRecommendation || "AI review completed.",
                        anomalies: [{ name: "Severity Score", value: item.severityScore || "Normal", standard: "0 - 10", status: item.severityScore > 6 ? "High" : "Normal", percent: (item.severityScore || 5) * 10 }],
                        drugWarnings: "Check active prescriptions for potential drug interactions.",
                        suggestions: [{ id: 1, type: "Priority", text: `Triage priority marked as ${item.triagePriority || "Routine"}` }],
                        sideEffects: "Monitor standard patient vitals during recovery.",
                        recoveryTime: "Varies based on clinician assessment.",
                        status: item.status === "Pending" ? "Pending Approval" : item.status,
                        doctorNotes: ""
                    };
                });
                setAiAnalysis(analysisMap);
            }
        } catch (err) { console.error("Failed to fetch triage history:", err); }
        finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        const verifySession = async () => {
            try {
                const res = await api.get("/auth/profile");
                if (!res.data?.success || res.data.user.role !== "doctor") {
                    handleLogout();
                } else {
                    const u = res.data.user;
                    const name = u.name || "Doctor";
                    const specialization = u.Doctor?.specialization || "Attending Physician";
                    const licenseNumber = u.Doctor?.licenseNumber || "";
                    const phone = u.Doctor?.phone || "";
                    const availability = u.Doctor?.availability || "Mon - Fri (09:00 - 17:00)";
                    const profileImageUrl = u.Doctor?.profileImageUrl || "";
                    const initials = name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);

                    setDoctorProfile({ name: name.startsWith("Dr.") ? name : `Dr. ${name}`, specialization, initials, licenseNumber, phone, availability, profileImageUrl });
                    setProfileForm({ name: name.replace(/^Dr\.\s*/i, ''), specialization, licenseNumber, phone, availability, profileImageUrl });
                    setProfileImagePreview(profileImageUrl);
                }
            } catch (err) {
                console.error("Session verification failed:", err);
                handleLogout();
            }
        };
        verifySession();
        fetchDoctorData();
    }, [navigate]);

    const handleRefresh = () => {
        setRefreshing(true);
        fetchDoctorData();
    };

    const handleMarkAppointmentStatus = async (aptId, status) => {
        try {
            const res = await api.put(`/appointments/${aptId}/status`, { status });
            if (res.data?.success) {
                showToast(`Appointment status updated to ${status}`, "success");
                fetchDoctorData();
            }
        } catch (err) {
            showToast("Failed to update status: " + (err.response?.data?.message || err.message), "error");
        }
    };

    useEffect(() => {
        let isMounted = true;
        const refreshAppointments = async () => {
            try {
                const res = await api.get("/appointments");
                if (isMounted && res.data?.success) {
                    setDoctorAppointments(res.data.data || []);
                }
            } catch (err) {
                console.error("Failed to refresh doctor appointments:", err);
            }
        };

        const timer = setInterval(() => void refreshAppointments(), 15_000);
        return () => {
            isMounted = false;
            clearInterval(timer);
        };
    }, []);

    const getAllergyConflicts = (allergiesRaw, medicinesRaw) => {
        const allergyTokens = String(allergiesRaw || "")
            .split(/[,;/\n]+/)
            .map((t) => t.trim().toLowerCase())
            .filter((t) => t && !["none", "nil", "n/a", "na", "no known allergies", "no"].includes(t));
        if (allergyTokens.length === 0) return [];
        const medTokens = String(medicinesRaw || "")
            .split(/[,;/\n]+/)
            .map((m) => m.trim())
            .filter(Boolean);
        const conflicts = [];
        for (const med of medTokens) {
            const medLower = med.toLowerCase();
            for (const alg of allergyTokens) {
                if (medLower.includes(alg) || alg.includes(medLower)) {
                    conflicts.push({ medicine: med, allergy: alg });
                }
            }
        }
        return conflicts;
    };

    const handleWritePrescription = async (e) => {
        e.preventDefault();
        if (!prescTargetApt || !prescMedicines.trim()) {
            showToast("Please enter prescribed medication names.", "error");
            return;
        }
        const matchedPat = patients.find((p) => p.id === prescTargetApt.patientId);
        const patientAllergies = matchedPat?.allergies || prescTargetApt.Patient?.allergies || "";
        const allergyConflicts = getAllergyConflicts(patientAllergies, prescMedicines);
        if (allergyConflicts.length > 0) {
            const conflictMsg = `ALLERGY BLOCKED: Patient is allergic to ${allergyConflicts.map((c) => c.allergy).join(", ")}. Cannot prescribe ${allergyConflicts.map((c) => c.medicine).join(", ")}.`;
            setPrescServerError(conflictMsg);
            setPrescShowValidation(true);
            showToast(conflictMsg, "error");
            return;
        }
        if (!prescValidation.valid) {
            setPrescShowValidation(true);
            showToast(prescValidation.errors[0], "error");
            return;
        }
        setPrescShowValidation(false);
        setPrescServerError("");
        setPrescSubmitting(true);
        try {
            const validTimes = sortTimesChronologically(prescReminderTimes);
            const res = await api.post("/appointments/prescription", {
                appointmentId: prescTargetApt.id,
                medicines: prescMedicines,
                dosage: prescDosage,
                frequency: prescFrequency,
                reminderTimes: validTimes.length > 0 ? validTimes : ["08:00"],
                startDate: prescStartDate,
                endDate: prescEndDate,
                timezone: "Asia/Colombo",
                status: prescStatus,
                dosageInstructions: prescDosageInstructions,
                patientPhone: prescPatientPhone.trim() || undefined,
            });
            if (res.data?.success) {
                const smsInfo = res.data.sms;
                const remCount = Array.isArray(res.data.reminders) ? res.data.reminders.length : 0;
                const remNote = prescStatus === "Cancelled"
                    ? " & reminders deactivated"
                    : remCount > 0
                        ? ` (${remCount} automated reminder${remCount > 1 ? "s" : ""} scheduled)`
                        : "";
                if (smsInfo?.sent) {
                    const smsCountLabel =
                        smsInfo.sentCount && smsInfo.sentCount > 1
                            ? `${smsInfo.sentCount} SMS alerts (all prescribed medicines)`
                            : "SMS alert";
                    showToast(`Digital prescription issued${remNote} & ${smsCountLabel} sent to ${smsInfo.contact}!`, "success");
                } else if (smsInfo?.simulated && smsInfo?.contact) {
                    showToast(`Prescription issued${remNote}, but SMS was NOT delivered to ${smsInfo.contact}: SMS gateway credentials are not configured on the server.`, "error");
                } else if (!smsInfo?.contact) {
                    showToast(`Prescription issued${remNote}, but NO SMS was sent: this patient has no mobile number saved. The patient has been notified in-app to add their number and will receive the SMS once they do.`, "error");
                } else {
                    showToast(`Prescription issued${remNote}, but SMS to ${smsInfo.contact} failed${smsInfo.reason ? ` (${smsInfo.reason})` : ""}.`, "error");
                }
                setShowPrescriptionModal(false);
                setPrescTargetApt(null);
                setPrescMedicines("");
                setPrescDosage("");
                setPrescFrequency("Twice daily");
                setPrescReminderTimes(["08:00", "20:00"]);
                setPrescStatus("Issued");
                setPrescDosageInstructions("");
                fetchDoctorData();
            } else {
                showToast(res.data?.message || "Failed to issue prescription.", "error");
            }
        } catch (err) {
            console.error("Failed to write prescription:", err);
            const serverMsg = err.response?.data?.message || err.message;
            setPrescServerError(serverMsg);
            setPrescShowValidation(true);
            showToast(serverMsg, "error");
        } finally {
            setPrescSubmitting(false);
        }
    };

    const handleUpdatePatientBio = async (e) => {
        e.preventDefault();
        try {
            const res = await api.put(`/patients/${selectedPatient.id}`, {
                room: editPatient.room,
                diagnosis: editPatient.diagnosis,
                allergies: editPatient.allergies,
                warnings: editPatient.warnings,
                medicalHistory: editPatient.history,
                wellbeingStatus: editPatient.wellbeingStatus,
                healthSummary: editPatient.healthSummary
            });
            if (res.data?.success) {
                showToast("Patient chart updated successfully!", "success");
                setSelectedPatient(null);
                fetchDoctorData();
            }
        } catch (err) {
            console.error("Failed to update patient bio:", err);
            showToast("Error updating chart: " + err.message, "error");
        }
    };

    const openPrescriptionModalForApt = (apt) => {
        const rxData = apt.Prescription || (apt.Prescriptions && apt.Prescriptions[0]);
        const today = new Date().toISOString().slice(0, 10);
        const plus4 = new Date();
        plus4.setDate(plus4.getDate() + 4);
        const dirPatient = (patients || []).find((p) => p.id === apt.patientId);
        const knownPhone = dirPatient?.phone || apt.Patient?.phone || "";
        setPrescTargetApt(apt);
        setPrescPatientPhone(knownPhone);
        setPrescMedicines(rxData?.medicines || "");
        setPrescDosage(rxData?.dosage || "");
        setPrescFrequency(rxData?.frequency || "Twice daily");
        setPrescReminderTimes(
            Array.isArray(rxData?.reminderTimes) && rxData.reminderTimes.length > 0
                ? sortTimesChronologically(rxData.reminderTimes.map((t) => String(t).slice(0, 5)))
                : ["08:00", "20:00"]
        );
        const savedStart = rxData?.startDate ? String(rxData.startDate).slice(0, 10) : today;
        const effectiveStart = savedStart < today ? today : savedStart;
        const savedEnd = rxData?.endDate ? String(rxData.endDate).slice(0, 10) : plus4.toISOString().slice(0, 10);
        const effectiveEnd = savedEnd < effectiveStart ? plus4.toISOString().slice(0, 10) : savedEnd;
        setPrescStartDate(effectiveStart);
        setPrescEndDate(effectiveEnd);
        setPrescStatus(rxData?.status || "Issued");
        setPrescDosageInstructions(rxData?.dosageInstructions || "");
        setPrescShowValidation(false);
        setPrescServerError("");
        setShowPrescriptionModal(true);
    };

    const handleAssignInlineNurse = async (apt, patientObj, latestVital) => {
        if (!inlineNurseId || assigningInlineNurse) {
            showToast("Please select a nurse first.", "error");
            return;
        }
        setAssigningInlineNurse(true);
        try {
            const selectedNurse = availableNurses.find((n) => n.id === inlineNurseId);
            const res = await api.post("/patients/admissions/order", {
                patientId: apt.patientId,
                patientName: apt.Patient?.User?.name || patientObj?.name || "Patient",
                ward: "TBD",
                assignedNurseId: inlineNurseId,
                assignedNurseName: selectedNurse?.name || "Assigned Nurse",
                admissionReason: latestVital
                    ? `Abnormal vitals monitoring — HR: ${latestVital.heartRate || "N/A"} bpm, SpO₂: ${latestVital.spo2 || "N/A"}%, BP: ${latestVital.bloodPressure || "N/A"}. Nurse manages ward allocation.`
                    : "Assigned by doctor for bedside monitoring. Nurse manages ward allocation.",
            });
            if (res.data?.success) {
                showToast(`Assigned to ${selectedNurse?.name || "Nurse"} (ward will be managed by nurse).`, "success");
                fetchDoctorData();
            } else {
                showToast(res.data?.message || "Failed to assign nurse.", "error");
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Error assigning nurse.", "error");
        } finally {
            setAssigningInlineNurse(false);
        }
    };

    const handleSendAptSideChat = async (e, alertId) => {
        e.preventDefault();
        if (!alertId || !aptSideChatInput.trim() || sendingAptSideChat) return;
        setSendingAptSideChat(true);
        try {
            const res = await api.post(`/critical-alerts/${alertId}/chat`, {
                message: aptSideChatInput.trim(),
            });
            if (res.data?.success && res.data.data) {
                setAptSideMessages((prev) =>
                    prev.some((m) => m.id === res.data.data.id) ? prev : [...prev, res.data.data]
                );
                setAptSideChatInput("");
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to send message.", "error");
        } finally {
            setSendingAptSideChat(false);
        }
    };

    useEffect(() => {
        if (activeTab !== "today-schedule") return;
        const selectedApt =
            filteredDoctorAppointments.find((a) => a.id === selectedAptId) ||
            filteredDoctorAppointments[0] ||
            null;
        if (!selectedApt) {
            setAptSideMessages([]);
            return;
        }
        const patAlerts = criticalPatientAlerts
            .filter((al) => al.patientId === selectedApt.patientId)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        const targetAlert = patAlerts.find((al) => al.status !== "Resolved") || patAlerts[0] || null;
        if (!targetAlert) {
            setAptSideMessages([]);
            return;
        }
        let cancelled = false;
        api.get(`/critical-alerts/${targetAlert.id}/chat`)
            .then((res) => {
                if (!cancelled && res.data?.success) {
                    setAptSideMessages(res.data.data?.messages || []);
                }
            })
            .catch(() => {
                if (!cancelled) setAptSideMessages([]);
            });
        return () => { cancelled = true; };
    }, [activeTab, selectedAptId, doctorAppointments, criticalPatientAlerts]);

    useEffect(() => {
        if (activeTab !== "today-schedule") return;
        setVitalEditHr("");
        setVitalEditSpo2("");
        setVitalEditBp("");
        setScanBreaches([]);
    }, [activeTab, selectedAptId]);

    const handleScanPatientVitals = async (patientId) => {
        if (!patientId || scanningVitals) return;
        setScanningVitals(true);
        try {
            const res = await api.post(`/patients/${patientId}/vitals/scan`, {
                heartRate: vitalEditHr,
                spo2: vitalEditSpo2,
                bloodPressure: vitalEditBp,
            });
            if (res.data?.success) {
                const breaches = res.data.data?.breaches || [];
                setScanBreaches(breaches);
                showToast(
                    res.data.message || (breaches.length > 0 ? "Abnormal vitals detected!" : "Vitals scanned — normal range."),
                    breaches.length > 0 ? "error" : "success"
                );
                fetchDoctorData();
            } else {
                showToast(res.data?.message || "Failed to scan vitals.", "error");
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Error scanning vitals.", "error");
        } finally {
            setScanningVitals(false);
        }
    };

    const handleOrderAdmission = async (e) => {
        e.preventDefault();
        if (orderingAdmission) return;
        setOrderingAdmission(true);
        try {
            const selectedNurse = availableNurses.find(n => n.id === admissionForm.assignedNurseId);
            const res = await api.post("/patients/admissions/order", {
                patientId: admissionForm.patientId,
                patientName: admissionForm.patientName,
                ward: admissionForm.ward?.trim() || "TBD",
                assignedNurseId: admissionForm.assignedNurseId,
                assignedNurseName: selectedNurse?.name || admissionForm.assignedNurseName || "Assigned Nurse",
                admissionReason: admissionForm.admissionReason
            });
            if (res.data?.success) {
                showToast("Hospital admission order sent to Nurse Console!", "success");
                setShowAdmissionModal(false);
                fetchDoctorData();
            } else {
                showToast(res.data?.message || "Failed to order admission.", "error");
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Error ordering admission: " + err.message, "error");
        } finally {
            setOrderingAdmission(false);
        }
    };

    const handleUpdateDoctorProfile = async (e) => {
        e.preventDefault();
        if (savingDoctorProfile) return;
        setSavingDoctorProfile(true);
        try {
            const formData = new FormData();
            formData.append("name", profileForm.name);
            formData.append("specialization", profileForm.specialization);
            formData.append("licenseNumber", profileForm.licenseNumber || "");
            formData.append("phone", profileForm.phone || "");
            formData.append("availability", profileForm.availability || "");
            if (profileImageFile) {
                formData.append("profileImage", profileImageFile);
            } else if (removeProfileImage) {
                formData.append("removeProfileImage", "true");
            } else if (profileForm.profileImageUrl !== undefined) {
                formData.append("profileImageUrl", profileForm.profileImageUrl || "");
            }

            const res = await api.put("/auth/doctor-profile", formData, {
                headers: { "Content-Type": "multipart/form-data" },
            });
            if (res.data?.success) {
                const u = res.data.user;
                const name = u?.name || profileForm.name || "Doctor";
                const specialization = u?.Doctor?.specialization || profileForm.specialization || "General Physician";
                const savedImageUrl = u?.Doctor?.profileImageUrl ?? (removeProfileImage ? "" : profileImagePreview);
                const initials = name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);
                setDoctorProfile({
                    name: name.startsWith("Dr.") ? name : `Dr. ${name}`,
                    specialization,
                    initials,
                    licenseNumber: u?.Doctor?.licenseNumber || profileForm.licenseNumber || "",
                    phone: u?.Doctor?.phone || profileForm.phone || "",
                    availability: u?.Doctor?.availability || profileForm.availability || "Mon - Fri (09:00 - 17:00)",
                    profileImageUrl: savedImageUrl || "",
                });
                setProfileForm((prev) => ({
                    ...prev,
                    profileImageUrl: savedImageUrl || "",
                }));
                setProfileImagePreview(savedImageUrl || "");
                setProfileImageFile(null);
                setRemoveProfileImage(false);
                showToast("Doctor profile & picture updated! Patients can now see your photo when booking.", "success");
            }
        } catch (err) {
            console.error("Failed to update doctor profile:", err);
            showToast("Error updating profile: " + (err.response?.data?.message || err.message), "error");
        } finally {
            setSavingDoctorProfile(false);
        }
    };

    const handleRegisterPatient = async (e) => {
        e.preventDefault();
        try {
            const generatedEmail = `${newPatient.name.toLowerCase().replace(/\s+/g, '')}@carelink.com`;
            const res = await api.post("/auth/register", {
                name: newPatient.name, email: generatedEmail, password: "Patient2026!", role: "patient",
                additionalInfo: {
                    age: parseInt(newPatient.age) || 42, gender: newPatient.gender,
                    room: newPatient.room, diagnosis: newPatient.diagnosis,
                    allergies: newPatient.allergies, warnings: newPatient.warnings,
                    medicalHistory: newPatient.history
                }
            });
            if (res.data?.success) {
                setShowRegisterModal(false);
                setNewPatient({ name: "", age: "", gender: "Male", room: "", diagnosis: "", allergies: "", warnings: "None", history: "" });
                showToast(`Patient registered! Email: ${generatedEmail}`, "success");
                fetchDoctorData();
            }
        } catch (err) {
            console.error("Failed to register patient:", err);
            showToast("Error registering patient: " + (err.response?.data?.message || err.message), "error");
        }
    };

    const handleUploadReport = async (e) => {
        e.preventDefault();
        if (!uploadFile) { showToast("Please select a file to upload.", "info"); return; }
        try {
            const formData = new FormData();
            formData.append("document", uploadFile);
            formData.append("patientId", uploadForm.patientId);
            formData.append("symptomsText", uploadForm.name);
            const res = await api.post("/triage/assess-document", formData, { headers: { "Content-Type": "multipart/form-data" } });
            if (res.data?.success) {
                setUploadFile(null);
                setUploadForm({ patientId: "", name: "", type: "Lab Report", fileSize: "1.5 MB" });
                const fileInput = document.getElementById("doctor-report-file-input");
                if (fileInput) fileInput.value = "";
                showToast("Report uploaded & AI triage assessment completed!", "success");
                fetchDoctorData();
            }
        } catch (err) {
            console.error("Failed to upload report:", err);
            showToast("Error uploading report: " + (err.response?.data?.message || err.message), "error");
        }
    };

    const handleApproveAI = async (reportId, notes) => {
        try {
            const res = await api.put(`/triage/history/${reportId}/approve`, { doctorNotes: notes });
            if (res.data?.success) {
                showToast("AI clinical summary approved and verified for patient!", "success");
                fetchDoctorData();
            }
        } catch (err) {
            console.error("Failed to approve AI:", err);
            showToast("Failed to approve AI summary.", "error");
        }
    };

    const handleOverrideAI = async (e) => {
        e.preventDefault();
        if (!overrideTarget || !overrideForm.doctorNotes.trim()) {
            showToast("Please enter your clinical override notes.", "error");
            return;
        }
        setOverrideSubmitting(true);
        try {
            const res = await api.put(`/triage/history/${overrideTarget.id}/override`, {
                predictedDisease: overrideForm.predictedDisease,
                doctorNotes: overrideForm.doctorNotes
            });
            if (res.data?.success) {
                showToast("AI assessment overridden & synced to patient chart!", "success");
                setOverrideTarget(null);
                setOverrideForm({ predictedDisease: "", doctorNotes: "" });
                fetchDoctorData();
            } else {
                showToast(res.data?.message || "Failed to override AI summary.", "error");
            }
        } catch (err) {
            console.error("Failed to override AI:", err);
            showToast("Failed to override AI summary: " + (err.response?.data?.message || err.message), "error");
        } finally {
            setOverrideSubmitting(false);
        }
    };

    const handleAcknowledgeEscalation = async (logId) => {
        try {
            const res = await api.put(`/patients/nurse-logs/${logId}/acknowledge`);
            if (res.data?.success) fetchDoctorData();
        } catch (err) { console.error("Failed to acknowledge nurse log:", err); }
    };

    const filteredPatients = useMemo(() => {
        return patients.filter(p =>
            p.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            String(p.id).toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.diagnosis?.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }, [patients, searchQuery]);

    const totalPatients = useMemo(() => patients.filter(p => p.status === "Active").length, [patients]);
    const pendingAI = useMemo(() => reports.filter(r => r.aiStatus === "Pending Approval").length, [reports]);
    const criticalAlerts = useMemo(() => nurseLogs.filter(n => n.escalated).length, [nurseLogs]);
    const processingReports = useMemo(() => reports.filter(r => r.status === "Processing").length, [reports]);

    // Appointment History filter state
    const [aptFilter, setAptFilter] = useState("all"); // "all", "today", "attended", "scheduled"

    const todayStr = new Date().toISOString().slice(0, 10);
    const todaysAppointments = useMemo(() => {
        return doctorAppointments.filter(apt => {
            if (!apt.appointmentDate) return false;
            const aptDateStr = new Date(apt.appointmentDate).toISOString().slice(0, 10);
            return aptDateStr === todayStr;
        });
    }, [doctorAppointments, todayStr]);

    const attendedAppointments = useMemo(() => {
        return doctorAppointments.filter(apt => apt.status === 'Attended' || apt.status === 'Completed');
    }, [doctorAppointments]);

    const scheduledAppointments = useMemo(() => {
        return doctorAppointments.filter(apt => apt.status === 'Scheduled' || apt.status === 'Pending');
    }, [doctorAppointments]);

    const notAttendedAppointments = useMemo(() => {
        return doctorAppointments.filter(apt => apt.status === 'Not Attended' || apt.status === 'Missed' || apt.status === 'No-Show');
    }, [doctorAppointments]);

    const filteredDoctorAppointments = useMemo(() => {
        return doctorAppointments.filter(apt => {
            const pName = apt.Patient?.User?.name || "";
            const reasonText = apt.reason || apt.notes || apt.predictedDisease || "";
            const matchesSearch = pName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                reasonText.toLowerCase().includes(searchQuery.toLowerCase());
            if (!matchesSearch) return false;

            if (aptFilter === "today") {
                if (!apt.appointmentDate) return false;
                return new Date(apt.appointmentDate).toISOString().slice(0, 10) === todayStr;
            }
            if (aptFilter === "attended") {
                return apt.status === "Attended" || apt.status === "Completed";
            }
            if (aptFilter === "not_attended") {
                return apt.status === "Not Attended" || apt.status === "Missed" || apt.status === "No-Show";
            }
            if (aptFilter === "scheduled") {
                return apt.status === "Scheduled" || apt.status === "Pending";
            }
            return true;
        });
    }, [doctorAppointments, aptFilter, searchQuery, todayStr]);

    const selectedPatientAppointments = useMemo(() => {
        if (!selectedPatient) return [];
        return doctorAppointments.filter(apt => String(apt.patientId) === String(selectedPatient.id));
    }, [selectedPatient, doctorAppointments]);

    const activePatientAlerts = useMemo(
        () => criticalPatientAlerts.filter((alert) => {
            const patient = patients.find((item) => String(item.id) === String(alert.patientId));
            const room = String(patient?.room || alert.Patient?.room || alert.ward || "").trim().toLowerCase();
            const isDischarged = String(patient?.status || "").toLowerCase() === "discharged";
            return !isDischarged && !/^(outpatient|discharged)(\b|$)/i.test(room);
        }),
        [criticalPatientAlerts, patients]
    );
    const criticalPatientGroups = useMemo(
        () => groupCriticalAlertsByPatient(activePatientAlerts),
        [activePatientAlerts]
    );
    const latestNurseLogsByPatient = useMemo(() => {
        return getLatestPatientVitalLogsById(nurseLogs);
    }, [nurseLogs]);
    const getCurrentAlertSeverity = (alert) => {
        const latestLog = alert?.patientId == null
            ? null
            : latestNurseLogsByPatient.get(String(alert.patientId));
        return getAlertMeasurementSeverity(alert, latestLog, alertRules) || alert?.severity || "Normal";
    };
    const activeCriticalAlertsCount = useMemo(
        () => criticalPatientGroups.filter((group) => group.alerts.some((alert) => alert.status === "Active")).length,
        [criticalPatientGroups]
    );

    const activeCriticalAlertIds = useMemo(
        () => criticalPatientGroups
            .flatMap((group) => group.alerts || [])
            .filter((alert) => alert.status === "Active")
            .map((alert) => String(alert.id)),
        [criticalPatientGroups]
    );
    const doctorAppointmentIds = useMemo(
        () => doctorAppointments.map((a) => String(a.id)),
        [doctorAppointments]
    );
    const processingReportIds = useMemo(
        () => reports.filter((r) => r.status === "Processing").map((r) => String(r.id)),
        [reports]
    );
    const pendingAiReportIds = useMemo(
        () => reports.filter((r) => r.aiStatus === "Pending Approval").map((r) => String(r.id)),
        [reports]
    );
    const escalatedNurseLogIds = useMemo(
        () => nurseLogs.filter((n) => n.escalated).map((n) => String(n.id)),
        [nurseLogs]
    );

    useEffect(() => {
        if (loading) return;
        const tabIdsMap = {
            "critical-alerts": activeCriticalAlertIds,
            "today-schedule": doctorAppointmentIds,
            uploads: processingReportIds,
            "ai-diagnostics": pendingAiReportIds,
            "nurse-logs": escalatedNurseLogIds,
        };
        const currentIds = tabIdsMap[activeTab];
        if (!currentIds || currentIds.length === 0) return;
        setSeenSidebarBadges((prev) => {
            const next = markTabItemsSeen(prev, activeTab, currentIds);
            if (next !== prev) saveSeenBadges("carelink_seen_badges_doctor", next);
            return next;
        });
    }, [
        activeTab,
        loading,
        activeCriticalAlertIds,
        doctorAppointmentIds,
        processingReportIds,
        pendingAiReportIds,
        escalatedNurseLogIds,
    ]);

    const unseenCriticalAlertsCount = useMemo(
        () => countUnseenAlertGroups(seenSidebarBadges, "critical-alerts", criticalPatientGroups, (alert) => alert.status === "Active"),
        [seenSidebarBadges, criticalPatientGroups]
    );
    const unseenAppointmentsCount = useMemo(
        () => countUnseenItems(seenSidebarBadges, "today-schedule", doctorAppointmentIds),
        [seenSidebarBadges, doctorAppointmentIds]
    );
    const unseenProcessingReportsCount = useMemo(
        () => countUnseenItems(seenSidebarBadges, "uploads", processingReportIds),
        [seenSidebarBadges, processingReportIds]
    );
    const unseenPendingAiCount = useMemo(
        () => countUnseenItems(seenSidebarBadges, "ai-diagnostics", pendingAiReportIds),
        [seenSidebarBadges, pendingAiReportIds]
    );
    const unseenNurseObservationsCount = useMemo(
        () => countUnseenItems(seenSidebarBadges, "nurse-logs", escalatedNurseLogIds),
        [seenSidebarBadges, escalatedNurseLogIds]
    );

    const navItems = [
        { id: "overview", label: "Clinical Overview", icon: LayoutDashboard },
        { id: "critical-alerts", label: "Critical Alerts", icon: ShieldAlert, badge: unseenCriticalAlertsCount > 0 ? `${unseenCriticalAlertsCount} Active` : null, badgeColor: "#dc2626" },
        { id: "today-schedule", label: "Appointment History", icon: CalendarClock, badge: unseenAppointmentsCount > 0 ? `${unseenAppointmentsCount}` : null, badgeColor: "#10b981" },
        { id: "patients", label: "Patient Directory", icon: Users },
        { id: "uploads", label: "Report Desk", icon: UploadCloud, badge: unseenProcessingReportsCount > 0 ? `${unseenProcessingReportsCount}` : null, badgeColor: "#0284c7" },
        { id: "ai-diagnostics", label: "AI Diagnostics Desk", icon: BrainCircuit, badge: unseenPendingAiCount > 0 ? `${unseenPendingAiCount} Pending` : null, badgeColor: "#8b5cf6" },
        { id: "nurse-logs", label: "Nurse Observations", icon: ClipboardList, badge: unseenNurseObservationsCount > 0 ? `${unseenNurseObservationsCount} Alerts` : null, badgeColor: "#ef4444" },
        { id: "profile", label: "My Profile & Hours", icon: UserRound }
    ];

    if (loading) {
        return (
            <div className="loading-screen">
                <div className="loading-spinner" />
                <p style={{ fontWeight: 600, letterSpacing: "-0.01em" }}>Loading CareLink Clinician Console...</p>
                <style>{`
                    .loading-screen {
                        display: flex; flex-direction: column; align-items: center; justify-content: center;
                        min-height: 100vh; font-family: 'Inter', sans-serif; background-color: #f4fbf7; color: #065f46;
                    }
                    .loading-spinner {
                        width: 44px; height: 44px; border: 4px solid rgba(16,185,129,0.2); border-top-color: #10b981;
                        border-radius: 50%; animation: spin 0.8s cubic-bezier(0.6, 0.2, 0.4, 0.8) infinite; margin-bottom: 18px;
                    }
                    @keyframes spin { to { transform: rotate(360deg); } }
                `}</style>
            </div>
        );
    }

    return (
        <div className="doctor-root">
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Inter:wght@300;400;500;600;700&display=swap');

                * { box-sizing: border-box; margin: 0; padding: 0; }

                .doctor-root {
                    min-height: 100vh;
                    display: flex;
                    font-family: 'Plus Jakarta Sans', 'Inter', sans-serif;
                    background-color: #f1f8f5;
                    color: #0f172a;
                }

                /* Sidebar */
                .sidebar {
                    width: ${sidebarCollapsed ? "84px" : "280px"};
                    transition: width 0.3s cubic-bezier(0.16, 1, 0.3, 1);
                    background: linear-gradient(180deg, #042f2e 0%, #064e3b 50%, #022c22 100%);
                    color: #ffffff;
                    display: flex;
                    flex-direction: column;
                    padding: 24px 16px;
                    flex-shrink: 0;
                    position: relative;
                    z-index: 40;
                    box-shadow: 4px 0 24px rgba(2, 44, 34, 0.12);
                }

                .brand-section {
                    display: flex;
                    align-items: center;
                    justify-content: ${sidebarCollapsed ? "center" : "space-between"};
                    margin-bottom: 32px;
                    padding: 0 4px;
                }

                .brand-logo-area {
                    display: flex;
                    align-items: center;
                    gap: 14px;
                }

                .brand-icon {
                    width: 44px;
                    height: 44px;
                    border-radius: 14px;
                    background: linear-gradient(135deg, #10b981 0%, #059669 100%);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: #ffffff;
                    box-shadow: 0 4px 16px rgba(16, 185, 129, 0.4);
                }

                .brand-text {
                    display: ${sidebarCollapsed ? "none" : "block"};
                }

                .brand-name {
                    font-size: 20px;
                    font-weight: 800;
                    letter-spacing: -0.5px;
                    background: linear-gradient(135deg, #ffffff 0%, #a7f3d0 100%);
                    -webkit-background-clip: text;
                    -webkit-text-fill-color: transparent;
                }

                .brand-tag {
                    font-size: 10px;
                    text-transform: uppercase;
                    letter-spacing: 0.14em;
                    color: #34d399;
                    font-weight: 700;
                }

                .toggle-btn {
                    background: rgba(255, 255, 255, 0.1);
                    border: 1px solid rgba(255, 255, 255, 0.15);
                    color: #a7f3d0;
                    width: 32px;
                    height: 32px;
                    border-radius: 10px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    transition: all 0.2s;
                }

                .toggle-btn:hover {
                    background: rgba(255, 255, 255, 0.2);
                    color: #ffffff;
                }

                .nav-menu {
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                    flex-grow: 1;
                }

                .nav-category {
                    font-size: 10.5px;
                    text-transform: uppercase;
                    letter-spacing: 0.12em;
                    color: #6ee7b7;
                    font-weight: 700;
                    margin: 16px 12px 6px;
                    display: ${sidebarCollapsed ? "none" : "block"};
                }

                .nav-item {
                    display: flex;
                    align-items: center;
                    gap: 14px;
                    padding: 12px 14px;
                    border-radius: 14px;
                    color: #cbd5e1;
                    font-size: 14px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: all 0.2s ease;
                    position: relative;
                    justify-content: ${sidebarCollapsed ? "center" : "flex-start"};
                }

                .nav-item:hover {
                    background: rgba(255, 255, 255, 0.08);
                    color: #ffffff;
                    transform: translateX(2px);
                }

                .nav-item.active {
                    background: linear-gradient(135deg, rgba(16, 185, 129, 0.25) 0%, rgba(5, 150, 105, 0.15) 100%);
                    color: #ffffff;
                    border: 1px solid rgba(16, 185, 129, 0.35);
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
                }

                .nav-item.active::before {
                    content: '';
                    position: absolute;
                    left: 0;
                    top: 15%;
                    height: 70%;
                    width: 4px;
                    background: #10b981;
                    border-radius: 0 4px 4px 0;
                }

                .nav-badge {
                    margin-left: auto;
                    font-size: 11px;
                    font-weight: 700;
                    padding: 2px 8px;
                    border-radius: 999px;
                    display: ${sidebarCollapsed ? "none" : "inline-flex"};
                    align-items: center;
                }

                .user-section {
                    margin-top: auto;
                    padding-top: 16px;
                    border-top: 1px solid rgba(255, 255, 255, 0.1);
                    display: flex;
                    flex-direction: column;
                    gap: 12px;
                }

                .user-card {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    padding: 8px;
                    border-radius: 12px;
                    background: rgba(255, 255, 255, 0.05);
                    justify-content: ${sidebarCollapsed ? "center" : "flex-start"};
                }

                .user-avatar {
                    width: 38px;
                    height: 38px;
                    border-radius: 12px;
                    background: linear-gradient(135deg, #10b981 0%, #047857 100%);
                    color: white;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-weight: 800;
                    font-size: 15px;
                    box-shadow: 0 2px 8px rgba(16, 185, 129, 0.3);
                }

                .user-details {
                    display: ${sidebarCollapsed ? "none" : "flex"};
                    flex-direction: column;
                    overflow: hidden;
                }

                .user-name {
                    font-size: 13.5px;
                    font-weight: 700;
                    color: #f8fafc;
                    white-space: nowrap;
                    text-overflow: ellipsis;
                    overflow: hidden;
                }

                .user-role {
                    font-size: 11px;
                    color: #a7f3d0;
                    font-weight: 500;
                }

                .btn-logout {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 10px;
                    background: rgba(239, 68, 68, 0.12);
                    border: 1px solid rgba(239, 68, 68, 0.25);
                    padding: 10px;
                    border-radius: 12px;
                    color: #fca5a5;
                    font-size: 13.5px;
                    font-weight: 700;
                    cursor: pointer;
                    transition: all 0.2s;
                }

                .btn-logout:hover {
                    background: rgba(239, 68, 68, 0.25);
                    color: #ffffff;
                }

                /* Main Layout */
                .main-layout {
                    flex-grow: 1;
                    display: flex;
                    flex-direction: column;
                    min-width: 0;
                    height: 100vh;
                    overflow-y: auto;
                }

                /* Top Header */
                .top-header {
                    background: rgba(255, 255, 255, 0.85);
                    backdrop-filter: blur(12px);
                    -webkit-backdrop-filter: blur(12px);
                    border-bottom: 1px solid rgba(226, 232, 240, 0.8);
                    padding: 16px 32px;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    position: sticky;
                    top: 0;
                    z-index: 30;
                    gap: 16px;
                }

                .header-left {
                    display: flex;
                    align-items: center;
                    gap: 16px;
                }

                .mobile-toggle {
                    display: none;
                    background: #f1f5f9;
                    border: 1px solid #cbd5e1;
                    padding: 8px;
                    border-radius: 10px;
                    cursor: pointer;
                }

                .header-title-wrap h1 {
                    font-size: 22px;
                    font-weight: 800;
                    color: #064e3b;
                    letter-spacing: -0.02em;
                }

                .header-title-wrap p {
                    font-size: 13px;
                    color: #64748b;
                    font-weight: 500;
                }

                .header-search {
                    position: relative;
                    width: 320px;
                    max-width: 100%;
                }

                .header-search input {
                    width: 100%;
                    padding: 10px 16px 10px 42px;
                    background: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 14px;
                    font-size: 13.5px;
                    font-family: inherit;
                    color: #1e293b;
                    outline: none;
                    transition: all 0.2s;
                }

                .header-search input:focus {
                    background: #ffffff;
                    border-color: #10b981;
                    box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.15);
                }

                .search-icon {
                    position: absolute;
                    left: 14px;
                    top: 50%;
                    transform: translateY(-50%);
                    color: #94a3b8;
                }

                .header-actions {
                    display: flex;
                    align-items: center;
                    gap: 14px;
                }

                .system-status-chip {
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    background: #ecfdf5;
                    border: 1px solid #a7f3d0;
                    padding: 6px 12px;
                    border-radius: 999px;
                    font-size: 12px;
                    font-weight: 700;
                    color: #047857;
                }

                .status-pulse {
                    width: 8px;
                    height: 8px;
                    border-radius: 50%;
                    background: #10b981;
                    box-shadow: 0 0 8px #10b981;
                    animation: pulseGlow 2s infinite;
                }

                @keyframes pulseGlow {
                    0%, 100% { opacity: 1; transform: scale(1); }
                    50% { opacity: 0.5; transform: scale(1.2); }
                }

                .clock-badge {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    font-size: 12.5px;
                    font-weight: 600;
                    color: #475569;
                    background: #f8fafc;
                    padding: 6px 12px;
                    border-radius: 10px;
                    border: 1px solid #e2e8f0;
                }

                .btn-action-icon {
                    background: #ffffff;
                    border: 1px solid #e2e8f0;
                    width: 40px;
                    height: 40px;
                    border-radius: 12px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: #047857;
                    cursor: pointer;
                    position: relative;
                    transition: all 0.2s;
                    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.02);
                }

                .btn-action-icon:hover {
                    background: #f0fdf4;
                    border-color: #a7f3d0;
                    transform: translateY(-1px);
                }

                .notification-badge {
                    position: absolute;
                    top: -4px;
                    right: -4px;
                    background: #ef4444;
                    color: white;
                    font-size: 10px;
                    font-weight: 800;
                    width: 18px;
                    height: 18px;
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border: 2px solid #ffffff;
                }

                /* Content Area */
                .content-container {
                    padding: 32px;
                    flex-grow: 1;
                    max-width: 1600px;
                    width: 100%;
                    margin: 0 auto;
                }

                /* Hero Header */
                .welcome-hero {
                    background: linear-gradient(135deg, #064e3b 0%, #047857 60%, #0d9488 100%);
                    border-radius: 24px;
                    padding: 32px;
                    color: #ffffff;
                    margin-bottom: 28px;
                    position: relative;
                    overflow: hidden;
                    box-shadow: 0 10px 30px rgba(6, 78, 59, 0.15);
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 20px;
                    flex-wrap: wrap;
                }

                .welcome-hero::after {
                    content: '';
                    position: absolute;
                    right: -40px;
                    bottom: -40px;
                    width: 260px;
                    height: 260px;
                    background: rgba(255, 255, 255, 0.06);
                    border-radius: 50%;
                    pointer-events: none;
                }

                .hero-tag {
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    background: rgba(255, 255, 255, 0.15);
                    backdrop-filter: blur(8px);
                    padding: 4px 12px;
                    border-radius: 999px;
                    font-size: 11.5px;
                    font-weight: 700;
                    letter-spacing: 0.05em;
                    text-transform: uppercase;
                    margin-bottom: 12px;
                    border: 1px solid rgba(255, 255, 255, 0.2);
                }

                .welcome-hero h2 {
                    font-size: 26px;
                    font-weight: 800;
                    margin-bottom: 6px;
                    letter-spacing: -0.02em;
                }

                .welcome-hero p {
                    font-size: 14.5px;
                    color: #d1fae5;
                    max-width: 600px;
                    line-height: 1.5;
                }

                .hero-action-btns {
                    display: flex;
                    gap: 12px;
                    position: relative;
                    z-index: 10;
                }

                .btn-hero-primary {
                    background: #ffffff;
                    color: #064e3b;
                    border: none;
                    padding: 12px 20px;
                    border-radius: 14px;
                    font-weight: 700;
                    font-size: 14px;
                    cursor: pointer;
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.1);
                    transition: all 0.2s;
                }

                .btn-hero-primary:hover {
                    background: #f0fdf4;
                    transform: translateY(-2px);
                }

                .btn-hero-secondary {
                    background: rgba(255, 255, 255, 0.15);
                    color: #ffffff;
                    border: 1px solid rgba(255, 255, 255, 0.3);
                    padding: 12px 20px;
                    border-radius: 14px;
                    font-weight: 700;
                    font-size: 14px;
                    cursor: pointer;
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    transition: all 0.2s;
                }

                .btn-hero-secondary:hover {
                    background: rgba(255, 255, 255, 0.25);
                }

                /* Stat Cards Grid */
                .stats-grid {
                    display: grid;
                    grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
                    gap: 20px;
                    margin-bottom: 32px;
                }

                .stat-card {
                    background: #ffffff;
                    border: 1px solid rgba(226, 232, 240, 0.9);
                    border-radius: 20px;
                    padding: 24px;
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.02);
                    transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
                }

                .stat-card:hover {
                    transform: translateY(-4px);
                    box-shadow: 0 12px 28px rgba(16, 185, 129, 0.08);
                    border-color: rgba(16, 185, 129, 0.3);
                }

                .stat-card-top {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    margin-bottom: 16px;
                }

                .stat-label {
                    font-size: 12.5px;
                    text-transform: uppercase;
                    letter-spacing: 0.06em;
                    color: #64748b;
                    font-weight: 700;
                }

                .stat-value {
                    font-size: 32px;
                    font-weight: 800;
                    color: #0f172a;
                    letter-spacing: -0.03em;
                }

                .stat-icon-wrap {
                    width: 48px;
                    height: 48px;
                    border-radius: 14px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }

                /* Panel Box */
                .panel-box {
                    background: #ffffff;
                    border: 1px solid rgba(226, 232, 240, 0.9);
                    border-radius: 24px;
                    padding: 28px;
                    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.02);
                    margin-bottom: 24px;
                }

                .panel-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 24px;
                    gap: 16px;
                    flex-wrap: wrap;
                }

                .panel-title-area {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                }

                .panel-icon-badge {
                    width: 36px;
                    height: 36px;
                    border-radius: 10px;
                    background: #ecfdf5;
                    color: #059669;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }

                .panel-title {
                    font-size: 18px;
                    font-weight: 800;
                    color: #0f172a;
                    letter-spacing: -0.01em;
                }

                /* Table Styling */
                .table-responsive {
                    overflow-x: auto;
                    border-radius: 16px;
                    border: 1px solid #f1f5f9;
                }

                .custom-table {
                    width: 100%;
                    border-collapse: separate;
                    border-spacing: 0;
                    text-align: left;
                }

                .custom-table th {
                    padding: 16px 20px;
                    background: #f8fafc;
                    color: #475569;
                    font-size: 12px;
                    text-transform: uppercase;
                    letter-spacing: 0.08em;
                    font-weight: 700;
                    border-bottom: 1.5px solid #e2e8f0;
                }

                .custom-table td {
                    padding: 18px 20px;
                    border-bottom: 1px solid #f1f5f9;
                    font-size: 14px;
                    color: #334155;
                    vertical-align: middle;
                }

                .custom-table tr:last-child td {
                    border-bottom: none;
                }

                .custom-table tr:hover td {
                    background: #f8fbf9;
                }

                /* Badge Pills */
                .badge-pill {
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    padding: 4px 12px;
                    border-radius: 999px;
                    font-size: 12px;
                    font-weight: 700;
                    text-transform: capitalize;
                }

                .badge-approved { background: #dcfce7; color: #166534; border: 1px solid #bbf7d0; }
                .badge-pending { background: #fef3c7; color: #92400e; border: 1px solid #fde68a; }
                .badge-rejected { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }
                .badge-stable { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
                .badge-risk { background: #fee2e2; color: #b91c1c; border: 1px solid #fca5a5; }

                /* Buttons */
                .btn-sm-action {
                    padding: 8px 14px;
                    border-radius: 10px;
                    font-size: 12.5px;
                    font-weight: 700;
                    cursor: pointer;
                    border: none;
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    transition: all 0.2s;
                }

                .btn-approve { background: #10b981; color: white; box-shadow: 0 2px 6px rgba(16, 185, 129, 0.3); }
                .btn-approve:hover { background: #059669; transform: translateY(-1px); }

                .btn-secondary { background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; }
                .btn-secondary:hover { background: #e2e8f0; color: #0f172a; }

                /* Mobile media query */
                @media (max-width: 768px) {
                    .sidebar {
                        position: fixed;
                        left: ${mobileMenuOpen ? "0" : "-300px"};
                        top: 0;
                        bottom: 0;
                        width: 260px !important;
                    }
                    .mobile-toggle { display: flex; }
                    .header-search { display: none; }
                    .content-container { padding: 16px; }
                }
            `}</style>

            {/* Sidebar Navigation */}
            <div className="sidebar">
                <div className="brand-section">
                    <div className="brand-logo-area">
                        <div className="brand-icon">
                            <Activity size={24} />
                        </div>
                        <div className="brand-text">
                            <div className="brand-name">CareLink</div>
                            <div className="brand-tag">Clinician Desk</div>
                        </div>
                    </div>
                    <button
                        className="toggle-btn"
                        onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                        title={sidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
                    >
                        {sidebarCollapsed ? <PanelLeft size={18} /> : <PanelLeftClose size={18} />}
                    </button>
                </div>

                <div className="nav-menu">
                    <div className="nav-category">Clinical Workspaces</div>
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeTab === item.id;
                        return (
                            <div
                                key={item.id}
                                className={`nav-item ${isActive ? "active" : ""}`}
                                onClick={() => {
                                    setActiveTab(item.id);
                                    setMobileMenuOpen(false);
                                    setSearchQuery("");
                                }}
                            >
                                <Icon size={20} />
                                {!sidebarCollapsed && <span>{item.label}</span>}
                                {item.badge && (
                                    <span
                                        className="nav-badge"
                                        style={{
                                            backgroundColor: item.badgeColor || "rgba(16,185,129,0.2)",
                                            color: item.badgeColor ? "#ffffff" : "#a7f3d0"
                                        }}
                                    >
                                        {item.badge}
                                    </span>
                                )}
                            </div>
                        );
                    })}
                </div>

                <div className="user-section">
                    <div className="user-card">
                        <div className="user-avatar" style={{ overflow: "hidden" }}>
                            {doctorProfile.profileImageUrl ? (
                                <img
                                    src={doctorProfile.profileImageUrl}
                                    alt={doctorProfile.name || "Doctor"}
                                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                                />
                            ) : (
                                doctorProfile.initials || "DR"
                            )}
                        </div>
                        <div className="user-details">
                            <div className="user-name">{doctorProfile.name || "Doctor"}</div>
                            <div className="user-role">{doctorProfile.specialization || "Physician"}</div>
                        </div>
                    </div>

                    <button className="btn-logout" onClick={handleLogout}>
                        <LogOut size={16} />
                        {!sidebarCollapsed && <span>Disconnect Console</span>}
                    </button>
                </div>
            </div>

            {/* Main Content Layout */}
            <div className="main-layout">
                {/* Top Glass Header */}
                <div className="top-header">
                    <div className="header-left">
                        <button
                            className="mobile-toggle"
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        >
                            <Menu size={20} />
                        </button>
                        <div className="header-title-wrap">
                            <h1>
                                {activeTab === "overview" && "Clinical Telemetry Feed"}
                                {activeTab === "critical-alerts" && "Real-Time Critical Patient Alerts"}
                                {activeTab === "today-schedule" && "Today's Consultation Schedule"}
                                {activeTab === "patients" && "Patient Records Directory"}
                                {activeTab === "uploads" && "Lab Report Processing Desk"}
                                {activeTab === "ai-diagnostics" && "AI Diagnostics & Decision Support"}
                                {activeTab === "nurse-logs" && "Nurse Observations & Escalations"}
                                {activeTab === "profile" && "Clinician Profile & Settings"}
                            </h1>
                            <p>CareLink medical telemetry & clinical operations desk</p>
                        </div>
                    </div>

                    <div className="header-search">
                        <Search size={16} className="search-icon" />
                        <input
                            type="text"
                            placeholder="Search patient, diagnosis, report..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>

                    <div className="header-actions">
                        <div className="system-status-chip">
                            <div className="status-pulse" />
                            <span>CARELINK AI ACTIVE</span>
                        </div>

                        <div className="clock-badge">
                            <Clock size={15} />
                            <span>{currentTime.toLocaleTimeString()}</span>
                        </div>

                        <button
                            className="btn-action-icon"
                            onClick={handleRefresh}
                            disabled={refreshing}
                            title="Refresh Data"
                        >
                            <RefreshCw size={18} className={refreshing ? "animate-spin" : ""} />
                        </button>

                        <div style={{ position: "relative" }}>
                            <button
                                type="button"
                                className="btn-action-icon"
                                title="Urgent Alerts"
                                aria-expanded={bellMenuOpen}
                                onClick={() => setBellMenuOpen((prev) => !prev)}
                                style={{ cursor: "pointer" }}
                            >
                                <Bell size={18} />
                                {(activeCriticalAlertsCount + pendingAI + criticalAlerts) > 0 && (
                                    <span className="notification-badge">{activeCriticalAlertsCount + pendingAI + criticalAlerts}</span>
                                )}
                            </button>

                            {bellMenuOpen && (
                                <>
                                    <div
                                        onClick={() => setBellMenuOpen(false)}
                                        style={{ position: "fixed", inset: 0, zIndex: 1190 }}
                                    />
                                    <div
                                        role="dialog"
                                        aria-label="Urgent Alerts"
                                        style={{
                                            position: "absolute",
                                            top: "calc(100% + 10px)",
                                            right: 0,
                                            width: "360px",
                                            maxWidth: "calc(100vw - 32px)",
                                            maxHeight: "440px",
                                            overflowY: "auto",
                                            background: "#ffffff",
                                            border: "1px solid #d5e8e1",
                                            borderRadius: "16px",
                                            boxShadow: "0 18px 40px rgba(15, 23, 42, 0.16)",
                                            zIndex: 1200,
                                            padding: "14px",
                                            display: "flex",
                                            flexDirection: "column",
                                            gap: "10px",
                                        }}
                                    >
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: "8px", borderBottom: "1px solid #eef2f0" }}>
                                            <strong style={{ fontSize: "14px", color: "#0f172a" }}>Urgent Clinical Alerts</strong>
                                            <button
                                                type="button"
                                                onClick={() => setBellMenuOpen(false)}
                                                style={{ background: "transparent", border: "none", cursor: "pointer", color: "#64748b", display: "flex", padding: "2px" }}
                                            >
                                                <X size={16} />
                                            </button>
                                        </div>

                                        {criticalPatientGroups.filter((g) => g.alerts.some((a) => a.status !== "Resolved")).length === 0 &&
                                        pendingAI === 0 &&
                                        criticalAlerts === 0 ? (
                                            <div style={{ padding: "18px 10px", textAlign: "center", fontSize: "12.5px", color: "#64748b" }}>
                                                No urgent alerts right now.
                                            </div>
                                        ) : (
                                            <>
                                                {criticalPatientGroups
                                                    .filter((g) => g.alerts.some((a) => a.status !== "Resolved"))
                                                    .slice(0, 5)
                                                    .map((g) => {
                                                        const pAlert = g.primaryAlert;
                                                        const pName = pAlert.Patient?.User?.name || "Patient";
                                                        return (
                                                            <button
                                                                key={g.groupKey}
                                                                type="button"
                                                                onClick={() => {
                                                                    setActiveTab("critical-alerts");
                                                                    setExpandedAlertId(pAlert.id);
                                                                    setBellMenuOpen(false);
                                                                }}
                                                                style={{
                                                                    width: "100%",
                                                                    textAlign: "left",
                                                                    padding: "10px 12px",
                                                                    borderRadius: "12px",
                                                                    border: "1px solid #fecaca",
                                                                    background: "#fff5f5",
                                                                    cursor: "pointer",
                                                                    display: "flex",
                                                                    justifyContent: "space-between",
                                                                    alignItems: "center",
                                                                    gap: "8px",
                                                                }}
                                                            >
                                                                <div style={{ minWidth: 0 }}>
                                                                    <div style={{ fontSize: "12.5px", fontWeight: 800, color: "#991b1b" }}>
                                                                        {pName} · {pAlert.alertType}
                                                                    </div>
                                                                    <div style={{ fontSize: "11.5px", color: "#475569", marginTop: "2px" }}>
                                                                        {pAlert.ward || "Ward"} · {pAlert.recordedValue || pAlert.severity}
                                                                    </div>
                                                                </div>
                                                                <ChevronRight size={15} color="#dc2626" />
                                                            </button>
                                                        );
                                                    })}

                                                {pendingAI > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setActiveTab("ai-diagnostics");
                                                            setBellMenuOpen(false);
                                                        }}
                                                        style={{
                                                            width: "100%",
                                                            textAlign: "left",
                                                            padding: "10px 12px",
                                                            borderRadius: "12px",
                                                            border: "1px solid #ddd6fe",
                                                            background: "#f5f3ff",
                                                            cursor: "pointer",
                                                            display: "flex",
                                                            justifyContent: "space-between",
                                                            alignItems: "center",
                                                        }}
                                                    >
                                                        <div>
                                                            <div style={{ fontSize: "12.5px", fontWeight: 800, color: "#5b21b6" }}>
                                                                AI Diagnostics Pending ({pendingAI})
                                                            </div>
                                                            <div style={{ fontSize: "11.5px", color: "#64748b" }}>Review &amp; approve AI triage reports</div>
                                                        </div>
                                                        <ChevronRight size={15} color="#7c3aed" />
                                                    </button>
                                                )}

                                                {criticalAlerts > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setActiveTab("nurse-logs");
                                                            setBellMenuOpen(false);
                                                        }}
                                                        style={{
                                                            width: "100%",
                                                            textAlign: "left",
                                                            padding: "10px 12px",
                                                            borderRadius: "12px",
                                                            border: "1px solid #fde68a",
                                                            background: "#fffbeb",
                                                            cursor: "pointer",
                                                            display: "flex",
                                                            justifyContent: "space-between",
                                                            alignItems: "center",
                                                        }}
                                                    >
                                                        <div>
                                                            <div style={{ fontSize: "12.5px", fontWeight: 800, color: "#92400e" }}>
                                                                Escalated Nurse Observations ({criticalAlerts})
                                                            </div>
                                                            <div style={{ fontSize: "11.5px", color: "#64748b" }}>View escalated patient vitals logs</div>
                                                        </div>
                                                        <ChevronRight size={15} color="#d97706" />
                                                    </button>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {/* Content Container */}
                <div className="content-container">
                    {/* Hero Header & Stat Cards ONLY in Clinical Overview */}
                    {activeTab === "overview" && (
                        <>
                            {/* Top Hero Banner */}
                            <div
                                style={{
                                    width: "100%",
                                    borderRadius: "22px",
                                    marginBottom: "18px",
                                    overflow: "hidden",
                                    border: "1px solid #d5e8e1",
                                    boxShadow: "0 10px 28px rgba(22, 121, 86, 0.12)",
                                    lineHeight: 0,
                                }}
                            >
                                <img
                                    src="/doctor.png"
                                    alt="CareLink Clinical Command Center"
                                    style={{
                                        width: "100%",
                                        height: "auto",
                                        display: "block",
                                        borderRadius: "22px",
                                    }}
                                />
                            </div>

                            {/* Welcome Strip */}
                            <div
                                style={{
                                    background: "linear-gradient(135deg, #f3fbf7 0%, #e4f4ec 100%)",
                                    border: "1px solid #cce7db",
                                    borderRadius: "18px",
                                    padding: "16px 22px",
                                    marginBottom: "18px",
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    gap: "16px",
                                    flexWrap: "wrap",
                                    boxShadow: "0 4px 14px rgba(11, 110, 91, 0.05)",
                                }}
                            >
                                <div style={{ display: "flex", alignItems: "center", gap: "14px", minWidth: 0 }}>
                                    <div style={{ width: "44px", height: "44px", borderRadius: "50%", background: "#dcfce7", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, border: "1px solid #bbf7d0" }}>
                                        <Users size={21} />
                                    </div>
                                    <div style={{ minWidth: 0 }}>
                                        <h2 style={{ fontSize: "19px", fontWeight: 800, color: "#0f172a", margin: 0, letterSpacing: "-0.02em" }}>
                                            Welcome back, {doctorProfile.name || "Doctor"}
                                        </h2>
                                        <p style={{ fontSize: "13px", color: "#334155", margin: "3px 0 0", fontWeight: 500 }}>
                                            Specialization: <strong>{doctorProfile.specialization || "General Medicine"}</strong> · You have <strong>{todaysAppointments.length}</strong> patient consultation(s) scheduled for today.
                                        </p>
                                    </div>
                                </div>

                                <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                                    <button
                                        type="button"
                                        onClick={() => setShowAdmissionModal(true)}
                                        style={{
                                            display: "inline-flex", alignItems: "center", gap: "7px",
                                            padding: "10px 18px", borderRadius: "999px",
                                            border: "1px solid #cce7db", background: "#ffffff",
                                            color: "#0f172a", fontSize: "13px", fontWeight: 700, cursor: "pointer",
                                            boxShadow: "0 2px 6px rgba(15, 23, 42, 0.04)"
                                        }}
                                    >
                                        <Activity size={15} color="#0b6e5b" />
                                        <span>Order Admission</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setShowRegisterModal(true)}
                                        style={{
                                            display: "inline-flex", alignItems: "center", gap: "7px",
                                            padding: "10px 20px", borderRadius: "999px",
                                            border: "none", background: "linear-gradient(135deg, #15803d, #166534)",
                                            color: "#ffffff", fontSize: "13px", fontWeight: 700, cursor: "pointer",
                                            boxShadow: "0 4px 12px rgba(21, 128, 61, 0.28)"
                                        }}
                                    >
                                        <Plus size={15} />
                                        <span>Register Patient</span>
                                    </button>
                                </div>
                            </div>

                            {/* 4-Card Horizontal Stats Row */}
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "16px", marginBottom: "22px" }}>
                                {[
                                    {
                                        label: "ACTIVE PATIENTS",
                                        value: totalPatients,
                                        icon: Users,
                                        iconBg: "#dcfce7",
                                        iconColor: "#15803d",
                                        cardBg: "linear-gradient(135deg, #ffffff 0%, #f4fbf8 100%)",
                                        border: "#e1eeea",
                                        tab: "patients",
                                    },
                                    {
                                        label: "PENDING AI APPROVALS",
                                        value: pendingAI,
                                        icon: BrainCircuit,
                                        iconBg: "#ede9fe",
                                        iconColor: "#7c3aed",
                                        cardBg: "linear-gradient(135deg, #ffffff 0%, #f7f5ff 100%)",
                                        border: "#e9e3fb",
                                        tab: "ai-diagnostics",
                                    },
                                    {
                                        label: "CRITICAL PATIENT ALERTS",
                                        value: activeCriticalAlertsCount,
                                        icon: ShieldAlert,
                                        iconBg: "#fee2e2",
                                        iconColor: "#dc2626",
                                        cardBg: "linear-gradient(135deg, #ffffff 0%, #fff6f6 100%)",
                                        border: "#f5dede",
                                        valColor: (activeCriticalAlertsCount + criticalAlerts) > 0 ? "#dc2626" : "#0f172a",
                                        tab: "critical-alerts",
                                    },
                                    {
                                        label: "PROCESSING REPORTS",
                                        value: processingReports,
                                        icon: UploadCloud,
                                        iconBg: "#dcfce7",
                                        iconColor: "#059669",
                                        cardBg: "linear-gradient(135deg, #ffffff 0%, #f4fbf8 100%)",
                                        border: "#e1eeea",
                                        tab: "reports",
                                    },
                                ].map((c) => {
                                    const CIcon = c.icon;
                                    return (
                                        <div
                                            key={c.label}
                                            onClick={() => setActiveTab(c.tab)}
                                            style={{
                                                cursor: "pointer",
                                                borderRadius: "18px",
                                                padding: "16px 18px",
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "space-between",
                                                gap: "12px",
                                                background: c.cardBg,
                                                border: `1px solid ${c.border}`,
                                                boxShadow: "0 4px 12px rgba(15, 23, 42, 0.03)",
                                            }}
                                        >
                                            <div style={{ width: "44px", height: "44px", borderRadius: "50%", background: c.iconBg, color: c.iconColor, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                <CIcon size={20} />
                                            </div>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ fontSize: "11px", fontWeight: 700, color: "#475569", letterSpacing: "0.04em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                                    {c.label}
                                                </div>
                                                <div style={{ fontSize: "24px", fontWeight: 800, color: c.valColor || "#0f172a", lineHeight: 1.15, marginTop: "2px" }}>
                                                    {c.value}
                                                </div>
                                            </div>
                                            <span style={{ width: "26px", height: "26px", borderRadius: "50%", background: "#ffffff", border: `1px solid ${c.border}`, color: c.iconColor, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                <ChevronRight size={14} />
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Real-Time Critical Patient Alerts Section on Overview */}
                            <div className="panel-box" style={{ marginBottom: "22px", borderRadius: "22px", padding: "22px 24px", border: activeCriticalAlertsCount > 0 ? "1.5px solid #fecaca" : "1px solid #e2ece9" }}>
                                <div className="panel-header" style={{ flexWrap: "wrap", gap: "10px", marginBottom: "16px" }}>
                                    <div className="panel-title-area">
                                        <div className="panel-icon-badge" style={{ background: "#fef2f2", color: "#dc2626" }}>
                                            <ShieldAlert size={20} />
                                        </div>
                                        <div className="panel-title" style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                                            <span>Critical Patient Alerts</span>
                                            <span style={{ fontSize: "12px", fontWeight: 800, padding: "3px 10px", borderRadius: "999px", background: activeCriticalAlertsCount > 0 ? "#fee2e2" : "#dcfce7", color: activeCriticalAlertsCount > 0 ? "#b91c1c" : "#047857" }}>
                                                {activeCriticalAlertsCount} Active
                                            </span>
                                            <span style={{ fontSize: "11px", fontWeight: 700, padding: "3px 10px", borderRadius: "999px", background: realtimeConnected ? "#ecfdf5" : "#f1f5f9", color: realtimeConnected ? "#059669" : "#64748b" }}>
                                                {realtimeConnected ? "● Live Socket Connected" : "○ Reconnecting"}
                                            </span>
                                        </div>
                                    </div>
                                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                                        {!pushEnabled && (
                                            <button className="btn-sm-action btn-secondary" onClick={handleEnableDoctorPush}>
                                                <Bell size={13} /> Enable Push Alerts
                                            </button>
                                        )}
                                        <button
                                            className="btn-sm-action btn-secondary"
                                            onClick={() => setActiveTab("critical-alerts")}
                                            style={{ borderRadius: "999px", background: "#ffffff", border: "1px solid #d5e0dc", color: "#0f172a" }}
                                        >
                                            Manage All Alerts <ChevronRight size={14} />
                                        </button>
                                    </div>
                                </div>

                                {criticalPatientGroups.filter((group) => group.alerts.some((alert) => alert.status !== "Resolved")).length === 0 ? (
                                    <div style={{ padding: "22px 24px", background: "linear-gradient(135deg, #f3fbf7 0%, #e9f6ef 100%)", borderRadius: "16px", border: "1px solid #d5e8e1", display: "flex", alignItems: "center", justifyContent: "center", gap: "14px", flexWrap: "wrap" }}>
                                        <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "#10b981", color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                            <Check size={18} />
                                        </div>
                                        <div>
                                            <div style={{ fontSize: "14px", fontWeight: 800, color: "#0f172a" }}>
                                                No unresolved patient vital alerts.
                                            </div>
                                            <div style={{ fontSize: "12.5px", color: "#047857", fontWeight: 500, marginTop: "1px" }}>
                                                Real-time vital signs monitoring is active.
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                                        {criticalPatientGroups
                                            .filter((group) => group.alerts.some((alert) => alert.status !== "Resolved"))
                                            .slice(0, 4)
                                            .map((group) => {
                                            const al = group.primaryAlert;
                                            const pName = al.Patient?.User?.name || "Patient";
                                            const shortId = al.patientId ? `CL-${String(al.patientId).slice(0, 6).toUpperCase()}` : "CL-PAT";
                                            const matchedPatientObj = patients.find((pt) => pt.id === al.patientId);
                                            const currentFindings = group.alerts.filter((alert) => alert.status !== "Resolved");
                                            const currentSeverities = group.alerts.map(getCurrentAlertSeverity);
                                            const isCrit = currentSeverities.includes("Critical");
                                            const groupSeverity = isCrit
                                                ? "Critical"
                                                : currentSeverities.includes("Warning") ? "Warning" : "Normal";
                                            const severityColor = isCrit ? "#dc2626" : groupSeverity === "Warning" ? "#d97706" : "#15803d";
                                            const latestGroupLog = al.patientId == null
                                                ? null
                                                : latestNurseLogsByPatient.get(String(al.patientId));
                                            const currentFindingValue = (alert) => {
                                                const latestLog = alert.patientId == null
                                                    ? null
                                                    : latestNurseLogsByPatient.get(String(alert.patientId));
                                                return getLatestNurseLogReading(alert.alertType, latestLog)
                                                    || alert.recordedValue
                                                    || alert.message
                                                    || "Value unavailable";
                                            };
                                            return (
                                                <div key={group.groupKey} style={{ padding: "16px 18px", borderRadius: "16px", background: isCrit ? "#fff5f5" : groupSeverity === "Warning" ? "#fffbeb" : "#f0fdf4", border: isCrit ? "1.5px solid #fecaca" : groupSeverity === "Warning" ? "1.5px solid #fde68a" : "1.5px solid #bbf7d0", display: "flex", flexDirection: "column", gap: "10px" }}>
                                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px", flexWrap: "wrap" }}>
                                                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                                            <span style={{ fontSize: "11px", fontWeight: 800, textTransform: "uppercase", padding: "3px 9px", borderRadius: "999px", background: severityColor, color: "#ffffff" }}>
                                                                {groupSeverity}
                                                            </span>
                                                            <strong style={{ fontSize: "15px", color: "#0f172a" }}>{pName}</strong>
                                                            <span style={{ fontSize: "12px", color: "#475569", fontFamily: "monospace" }}>
                                                                {shortId} · Ward: {al.ward || "Outpatient"}
                                                            </span>
                                                        </div>
                                                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                                            <span style={{ fontSize: "11.5px", fontWeight: 700, padding: "3px 10px", borderRadius: "999px", background: al.status === "Active" ? "#fee2e2" : "#dbeafe", color: al.status === "Active" ? "#991b1b" : "#1e40af" }}>
                                                                {al.status === "Active" ? "Awaiting acknowledgement" : al.status}
                                                            </span>
                                                            <span style={{ fontSize: "11.5px", color: "#64748b" }}>{new Date(al.createdAt).toLocaleTimeString()}</span>
                                                        </div>
                                                    </div>

                                                    <div style={{ fontSize: "13px", color: "#1e293b", lineHeight: 1.5 }}>
                                                        <strong>Current vital findings ({currentFindings.length}):</strong>{" "}
                                                        {currentFindings.map((alert) => `${getAlertDisplayTitle(alert.alertType, getCurrentAlertSeverity(alert))}: ${currentFindingValue(alert)}`).join(" · ")}<br />
                                                        <span style={{ color: "#475569", fontSize: "12px" }}>Reported by: <strong>{al.reportedByName || "Assigned Nurse"}</strong>{al.acknowledgedBy ? ` · Acknowledged by ${al.acknowledgedBy}` : ""}</span>
                                                    </div>

                                                    <LatestVitalReadings
                                                        vitals={latestGroupLog || al.vitalsSnapshot || al.NurseLog}
                                                        rules={alertRules}
                                                        patient={{ id: al.patientId, age: al.Patient?.age }}
                                                        title="Latest patient readings"
                                                    />

                                                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                                                        {matchedPatientObj && (
                                                            <button className="btn-sm-action btn-secondary" onClick={() => setSelectedPatient(matchedPatientObj)}>
                                                                <Eye size={13} /> View Patient
                                                            </button>
                                                        )}
                                                        <button className="btn-sm-action btn-secondary" onClick={() => handleOpenAlertModal(al, group.alerts.map((alert) => alert.id))}>
                                                            <Activity size={13} /> Vital History &amp; Notes
                                                        </button>
                                                        {al.status === "Active" && (
                                                            <button
                                                                className="btn-sm-action btn-approve"
                                                                disabled={Boolean(alertActionBusy)}
                                                                onClick={() => handleAcknowledgeCriticalAlert(group.alerts.map((alert) => alert.id))}
                                                            >
                                                                <Check size={13} /> {alertActionBusy === `ack:${al.id}` ? "Acknowledging..." : "Acknowledge"}
                                                            </button>
                                                        )}
                                                        <button
                                                            className="btn-sm-action btn-secondary"
                                                            disabled={Boolean(alertActionBusy)}
                                                            onClick={() => handleOpenAlertModal(al, group.alerts.map((alert) => alert.id))}
                                                            style={{ color: "#047857", borderColor: "#86efac" }}
                                                        >
                                                            Review &amp; Resolve
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <div className="panel-box">
                                <div className="panel-header">
                                    <div className="panel-title-area">
                                        <div className="panel-icon-badge">
                                            <Stethoscope size={20} />
                                        </div>
                                        <div className="panel-title">Active Telemetry & Patient Feed</div>
                                    </div>
                                    <button className="btn-sm-action btn-secondary" onClick={() => setActiveTab("patients")}>
                                        View All Patients <ChevronRight size={14} />
                                    </button>
                                </div>

                                <div className="table-responsive">
                                    <table className="custom-table">
                                        <thead>
                                            <tr>
                                                <th>Patient Name</th>
                                                <th>Room/Ward</th>
                                                <th>Diagnosis</th>
                                                <th>Health Flag</th>
                                                <th style={{ textAlign: "right" }}>Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {filteredPatients.length > 0 ? (
                                                filteredPatients.map(p => (
                                                    <tr key={p.id}>
                                                        <td style={{ fontWeight: 800, color: "#0f172a" }}>{p.name}</td>
                                                        <td style={{ fontFamily: "monospace", fontSize: "13px" }}>{p.room || "Outpatient"}</td>
                                                        <td style={{ color: "#475569", fontSize: "13.5px" }}>{p.diagnosis || "General Consultation"}</td>
                                                        <td>
                                                            {p.warnings && p.warnings !== "None" ? (
                                                                <span className="badge-pill badge-risk">Critical Warning</span>
                                                            ) : (
                                                                <span className="badge-pill badge-stable">Stable Condition</span>
                                                            )}
                                                        </td>
                                                        <td style={{ textAlign: "right" }}>
                                                            <button
                                                                className="btn-sm-action btn-secondary"
                                                                onClick={() => { setSelectedPatient(p); setActiveTab("patients"); }}
                                                            >
                                                                <Eye size={14} /> View Chart
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td colSpan={5} style={{ textAlign: "center", color: "#94a3b8", padding: "32px" }}>
                                                        No patients match your search criteria
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    )}

                    {/* TAB: CRITICAL PATIENT ALERTS */}
                    {activeTab === "critical-alerts" && (() => {
                        const allCount = criticalPatientGroups.length;
                        const criticalOnlyCount = criticalPatientGroups.filter((group) =>
                            group.alerts.some((alert) => getCurrentAlertSeverity(alert) === "Critical" && alert.status !== "Resolved")
                        ).length;
                        const activeOnlyCount = criticalPatientGroups.filter((group) =>
                            group.alerts.some((alert) => alert.status === "Active")
                        ).length;
                        const underReviewCount = criticalPatientGroups.filter((group) =>
                            group.alerts.some((alert) => alert.status === "Under Review" || alert.status === "Acknowledged")
                        ).length;
                        const resolvedOnlyCount = criticalPatientGroups.filter((group) =>
                            group.alerts.every((alert) => alert.status === "Resolved")
                        ).length;

                        const filteredAlerts = criticalPatientGroups
                            .filter((group) => {
                                if (alertStatusFilter === "all") return true;
                                if (alertStatusFilter === "Critical") {
                                    return group.alerts.some((alert) => getCurrentAlertSeverity(alert) === "Critical" && alert.status !== "Resolved");
                                }
                                if (alertStatusFilter === "Under Review") {
                                    return group.alerts.some((alert) => alert.status === "Under Review" || alert.status === "Acknowledged");
                                }
                                if (alertStatusFilter === "Resolved") {
                                    return group.alerts.every((alert) => alert.status === "Resolved");
                                }
                                return group.alerts.some((alert) => alert.status === alertStatusFilter);
                            })
                            .slice()
                            .sort((a, b) => {
                                const alertA = a.primaryAlert;
                                const alertB = b.primaryAlert;
                                if (alertSortBy === "oldest") return new Date(alertA.createdAt) - new Date(alertB.createdAt);
                                if (alertSortBy === "critical") {
                                    const sevDiff = (Number(b.alerts.some((alert) => getCurrentAlertSeverity(alert) === "Critical")) - Number(a.alerts.some((alert) => getCurrentAlertSeverity(alert) === "Critical")));
                                    if (sevDiff !== 0) return sevDiff;
                                }
                                return new Date(alertB.createdAt) - new Date(alertA.createdAt);
                            });

                        const activeSideAlertGroup = criticalPatientGroups.find((group) =>
                            group.alerts.some((alert) => alert.id === sidePanelAlertId)
                        ) || filteredAlerts[0] || null;
                        const activeSideAlert = activeSideAlertGroup?.primaryAlert || null;
                        const sideChecklist = Array.isArray(activeSideAlert?.interimOrders?.checklist)
                            ? activeSideAlert.interimOrders.checklist
                            : [];
                        const sideChatTasks = docCareTeamMessages.filter((m) => m.requiresAction);
                        const sideTodoTotal = sideChecklist.length + sideChatTasks.length;

                        const getStatusPillStyle = (status) => {
                            if (status === "Active") return { bg: "#fee2e2", color: "#dc2626", dot: "#ef4444", label: "Active" };
                            if (status === "Acknowledged" || status === "Under Review") {
                                return { bg: "#fef08a", color: "#854d0e", dot: "#f59e0b", label: "Under Monitoring" };
                            }
                            return { bg: "#dcfce7", color: "#15803d", dot: "#16a34a", label: "Resolved" };
                        };

                        return (
                            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                                {/* Clinical Alerts Hero Banner */}
                                <div
                                    style={{
                                        position: "relative",
                                        borderRadius: "20px",
                                        background: "linear-gradient(120deg, #effaf4 0%, #ddf3e7 52%, #c9ecda 100%)",
                                        border: "1px solid #cce7db",
                                        padding: "24px 28px",
                                        overflow: "hidden",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        gap: "20px",
                                        minHeight: "148px",
                                        boxShadow: "0 8px 24px rgba(16, 185, 129, 0.08)",
                                    }}
                                >
                                    <div style={{ display: "flex", alignItems: "center", gap: "18px", zIndex: 2, maxWidth: "62%" }}>
                                        <div
                                            style={{
                                                width: "66px",
                                                height: "66px",
                                                borderRadius: "50%",
                                                background: "rgba(255, 255, 255, 0.85)",
                                                border: "1px solid #bbf7d0",
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                flexShrink: 0,
                                                boxShadow: "0 6px 18px rgba(21, 128, 61, 0.12)",
                                            }}
                                        >
                                            <div
                                                style={{
                                                    width: "44px",
                                                    height: "44px",
                                                    borderRadius: "14px",
                                                    background: "linear-gradient(135deg, #22c55e, #15803d)",
                                                    color: "#ffffff",
                                                    display: "flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                }}
                                            >
                                                <ShieldAlert size={22} />
                                            </div>
                                        </div>
                                        <div>
                                            <h2 style={{ fontSize: "26px", fontWeight: 800, color: "#064e3b", margin: 0, letterSpacing: "-0.02em" }}>
                                                Clinical Alerts
                                            </h2>
                                            <p style={{ fontSize: "14px", color: "#334155", margin: "4px 0 0", fontWeight: 500 }}>
                                                Timely action for better care outcomes.
                                            </p>
                                            {!pushEnabled && (
                                                <button
                                                    type="button"
                                                    onClick={handleEnableDoctorPush}
                                                    style={{
                                                        marginTop: "10px",
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "6px",
                                                        padding: "6px 12px",
                                                        borderRadius: "999px",
                                                        border: "1px solid #86efac",
                                                        background: "#ffffff",
                                                        color: "#15803d",
                                                        fontSize: "12px",
                                                        fontWeight: 700,
                                                        cursor: "pointer",
                                                    }}
                                                >
                                                    <Bell size={13} /> Enable Browser Push Alerts
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Right-side decorative doctor graphic */}
                                    <div
                                        style={{
                                            position: "absolute",
                                            right: 0,
                                            top: 0,
                                            bottom: 0,
                                            width: "42%",
                                            pointerEvents: "none",
                                            overflow: "hidden",
                                        }}
                                    >
                                        <img
                                            src="/doctor.png"
                                            alt="Clinical Alerts"
                                            style={{
                                                width: "100%",
                                                height: "100%",
                                                objectFit: "cover",
                                                objectPosition: "right 20%",
                                                opacity: 0.9,
                                                maskImage: "linear-gradient(to left, rgba(0,0,0,1) 55%, rgba(0,0,0,0) 100%)",
                                                WebkitMaskImage: "linear-gradient(to left, rgba(0,0,0,1) 55%, rgba(0,0,0,0) 100%)",
                                            }}
                                        />
                                    </div>
                                </div>

                                {/* Filter Pills & Sort Controls */}
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                                        {[
                                            { id: "all", label: `All (${allCount})`, dot: null },
                                            { id: "Critical", label: `Critical (${criticalOnlyCount})`, dot: "#ef4444" },
                                            { id: "Active", label: `Active (${activeOnlyCount})`, dot: "#f59e0b" },
                                            { id: "Under Review", label: `Under Monitoring (${underReviewCount})`, dot: "#eab308" },
                                            { id: "Resolved", label: `Resolved (${resolvedOnlyCount})`, dot: "#16a34a" },
                                        ].map((f) => {
                                            const active = alertStatusFilter === f.id;
                                            return (
                                                <button
                                                    key={f.id}
                                                    type="button"
                                                    onClick={() => setAlertStatusFilter(f.id)}
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "7px",
                                                        padding: "7px 14px",
                                                        borderRadius: "999px",
                                                        fontSize: "12.5px",
                                                        fontWeight: 700,
                                                        cursor: "pointer",
                                                        border: active ? "1px solid #15803d" : "1px solid #e2e8f0",
                                                        background: active ? "#15803d" : "#ffffff",
                                                        color: active ? "#ffffff" : "#334155",
                                                        boxShadow: active ? "0 3px 10px rgba(21, 128, 61, 0.22)" : "0 1px 3px rgba(15, 23, 42, 0.04)",
                                                    }}
                                                >
                                                    {f.dot && (
                                                        <span
                                                            style={{
                                                                width: "8px",
                                                                height: "8px",
                                                                borderRadius: "50%",
                                                                background: active ? "#ffffff" : f.dot,
                                                                display: "inline-block",
                                                            }}
                                                        />
                                                    )}
                                                    {f.label}
                                                </button>
                                            );
                                        })}
                                    </div>

                                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                        <span style={{ fontSize: "12.5px", fontWeight: 600, color: "#64748b" }}>Sort by:</span>
                                        <select
                                            value={alertSortBy}
                                            onChange={(e) => setAlertSortBy(e.target.value)}
                                            style={{
                                                padding: "7px 12px",
                                                borderRadius: "10px",
                                                border: "1px solid #cbd5e1",
                                                background: "#ffffff",
                                                fontSize: "12.5px",
                                                fontWeight: 600,
                                                color: "#0f172a",
                                                cursor: "pointer",
                                            }}
                                        >
                                            <option value="newest">Newest First</option>
                                            <option value="oldest">Oldest First</option>
                                            <option value="critical">Critical First</option>
                                        </select>
                                    </div>
                                </div>

                                {/* Two-Column Main Alerts + Conditional Docked Chat/To-Do Panel */}
                                <div style={{ display: "grid", gridTemplateColumns: sidePanelOpen ? "minmax(0, 1.85fr) minmax(320px, 1fr)" : "minmax(0, 1fr)", gap: "18px", alignItems: "start" }}>
                                    {/* LEFT COLUMN: Patient Alert Records */}
                                    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                                        {filteredAlerts.length === 0 ? (
                                            <div style={{ background: "#ffffff", borderRadius: "20px", border: "1px solid #e2e8f0", padding: "44px 24px", textAlign: "center", color: "#64748b", fontSize: "14px" }}>
                                                No critical patient alerts matching this filter.
                                            </div>
                                        ) : (
                                            filteredAlerts.map((alertGroup) => {
                                                const al = alertGroup.primaryAlert;
                                                const groupAlertIds = alertGroup.alerts.map((alert) => alert.id);
                                                const pName = al.Patient?.User?.name || "Patient";
                                                const shortId = al.patientId ? `CL-${String(al.patientId).slice(0, 6).toUpperCase()}` : "CL-PAT";
                                                const matchedPatientObj = patients.find((pt) => pt.id === al.patientId);
                                                const currentLocation = matchedPatientObj?.room || al.ward || "Outpatient";
                                                const currentSeverities = alertGroup.alerts.map(getCurrentAlertSeverity);
                                                const isCrit = currentSeverities.includes("Critical");
                                                const groupSeverity = isCrit
                                                    ? "Critical"
                                                    : currentSeverities.includes("Warning") ? "Warning" : "Normal";
                                                const isWarning = groupSeverity === "Warning";
                                                const isExpanded = expandedAlertId === al.id;
                                                const statusStyle = getStatusPillStyle(al.status);
                                                const checklistItems = Array.isArray(al.interimOrders?.checklist) ? al.interimOrders.checklist : [];
                                                const completedCount = checklistItems.filter((c) => c.completed).length;
                                                const interimMeds = Array.isArray(al.interimOrders?.medications) ? al.interimOrders.medications : [];
                                                const isSideSelected = activeSideAlert?.id === al.id;
                                                const latestSideMsg = isSideSelected && docCareTeamMessages.length > 0
                                                    ? docCareTeamMessages[docCareTeamMessages.length - 1]
                                                    : null;
                                                const latestNurseLog = al.patientId == null
                                                    ? null
                                                    : latestNurseLogsByPatient.get(String(al.patientId));
                                                const latestVitals = latestNurseLog || al.vitalsSnapshot || al.NurseLog || {};
                                                const getFindingValue = (finding) =>
                                                    getLatestNurseLogReading(finding.alertType, latestNurseLog)
                                                    || finding.recordedValue
                                                    || finding.message
                                                    || "Value unavailable";
                                                if (!isExpanded) {
                                                    return (
                                                        <div
                                                            key={alertGroup.groupKey}
                                                            onClick={() => {
                                                                userCollapsedAlertRef.current = false;
                                                                setExpandedAlertId(al.id);
                                                                if (sidePanelOpen) setSidePanelAlertId(al.id);
                                                            }}
                                                            style={{
                                                                background: "#ffffff",
                                                                borderRadius: "18px",
                                                                border: isSideSelected ? "1.5px solid #86efac" : "1px solid #e2e8f0",
                                                                padding: "14px 18px",
                                                                display: "flex",
                                                                flexDirection: "column",
                                                                alignItems: "stretch",
                                                                justifyContent: "space-between",
                                                                gap: "12px",
                                                                cursor: "pointer",
                                                                boxShadow: "0 2px 10px rgba(15, 23, 42, 0.03)",
                                                            }}
                                                        >
                                                            <div style={{ display: "flex", alignItems: "flex-start", gap: "12px", minWidth: 0, flexWrap: "wrap" }}>
                                                                <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: isCrit ? "#fee2e2" : isWarning ? "#fef3c7" : "#dcfce7", color: isCrit ? "#dc2626" : isWarning ? "#d97706" : "#15803d", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                                    <HeartPulse size={18} />
                                                                </div>
                                                                <div style={{ fontSize: "14px", fontWeight: 700, color: "#0f172a" }}>
                                                                    Patient: {pName}
                                                                    <span style={{ fontWeight: 500, color: "#64748b", fontSize: "12.5px", marginLeft: "8px" }}>
                                                                        • {shortId} • {currentLocation}
                                                                    </span>
                                                                    <div style={{ fontSize: "12px", color: "#475569", fontWeight: 500, marginTop: "5px", lineHeight: 1.5 }}>
                                                                        <strong>Latest findings ({alertGroup.alerts.length}):</strong>{" "}
                                                                        {alertGroup.alerts.map((alert) => `${getAlertDisplayTitle(alert.alertType, getCurrentAlertSeverity(alert))}: ${getFindingValue(alert)}`).join(" · ")}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <LatestVitalReadings
                                                                vitals={latestVitals}
                                                                rules={alertRules}
                                                                patient={{ id: al.patientId, age: al.Patient?.age }}
                                                                title="Latest patient readings"
                                                            />
                                                            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexShrink: 0 }}>
                                                                <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "11.5px", fontWeight: 700, padding: "4px 10px", borderRadius: "999px", background: statusStyle.bg, color: statusStyle.color }}>
                                                                    <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: statusStyle.dot }} />
                                                                    {statusStyle.label}
                                                                </span>
                                                                <span style={{ fontSize: "12px", color: "#64748b" }}>
                                                                    {new Date(al.createdAt).toLocaleString()}
                                                                </span>
                                                                <ChevronDown size={18} color="#64748b" />
                                                            </div>
                                                        </div>
                                                    );
                                                }

                                                return (
                                                    <div
                                                        key={alertGroup.groupKey}
                                                        style={{
                                                            background: al.status === "Resolved"
                                                                ? "linear-gradient(180deg, #f0fdf4 0%, #ffffff 110px)"
                                                                : (al.status === "Under Review" || al.status === "Acknowledged")
                                                                    ? "linear-gradient(180deg, #fefce8 0%, #ffffff 120px)"
                                                                    : isCrit
                                                                        ? "linear-gradient(180deg, #fff1f2 0%, #ffffff 120px)"
                                                                        : isWarning
                                                                            ? "linear-gradient(180deg, #fffbeb 0%, #ffffff 120px)"
                                                                            : "linear-gradient(180deg, #f0fdf4 0%, #ffffff 120px)",
                                                            borderRadius: "20px",
                                                            border: al.status === "Resolved"
                                                                ? "1.5px solid #bbf7d0"
                                                                : (al.status === "Under Review" || al.status === "Acknowledged")
                                                                    ? "1.5px solid #fde047"
                                                                    : isCrit
                                                                        ? "1.5px solid #fecaca"
                                                                        : isWarning
                                                                            ? "1.5px solid #fde68a"
                                                                            : "1.5px solid #bbf7d0",
                                                            padding: "18px 20px",
                                                            boxShadow: "0 8px 24px rgba(15, 23, 42, 0.05)",
                                                            display: "flex",
                                                            flexDirection: "column",
                                                            gap: "14px",
                                                        }}
                                                    >
                                                        {/* Card Header */}
                                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
                                                            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                                                <div style={{ width: "44px", height: "44px", borderRadius: "50%", background: isCrit ? "#fee2e2" : isWarning ? "#fef3c7" : "#dcfce7", color: isCrit ? "#dc2626" : isWarning ? "#d97706" : "#15803d", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, border: isCrit ? "1px solid rgba(220,38,38,0.15)" : isWarning ? "1px solid #fde68a" : "1px solid #bbf7d0" }}>
                                                                    <HeartPulse size={22} />
                                                                </div>
                                                                <div>
                                                                    <span style={{ display: "inline-block", fontSize: "10.5px", fontWeight: 800, textTransform: "uppercase", padding: "2px 9px", borderRadius: "999px", background: isCrit ? "#dc2626" : isWarning ? "#d97706" : "#15803d", color: "#ffffff", letterSpacing: "0.04em" }}>
                                                                        {groupSeverity}
                                                                    </span>
                                                                    <div style={{ display: "flex", alignItems: "baseline", gap: "10px", flexWrap: "wrap", marginTop: "3px" }}>
                                                                        <h3 style={{ fontSize: "19px", fontWeight: 800, color: "#0f172a", margin: 0 }}>{pName}</h3>
                                                                        <span style={{ fontSize: "12px", color: "#475569", fontWeight: 500 }}>
                                                                            {shortId} • Current location: {currentLocation}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                                                                {al.status !== "Resolved" && al.interimOrders?.etaNote && (
                                                                    <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "11.5px", fontWeight: 800, padding: "4px 10px", borderRadius: "999px", background: "#fef9c3", color: "#854d0e", border: "1px solid #facc15" }}>
                                                                        <Stethoscope size={12} />
                                                                        <span>{al.interimOrders.etaNote}</span>
                                                                    </span>
                                                                )}
                                                                <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12px", fontWeight: 700, padding: "4px 11px", borderRadius: "999px", background: statusStyle.bg, color: statusStyle.color }}>
                                                                    <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: statusStyle.dot }} />
                                                                    {statusStyle.label}
                                                                </span>
                                                                <span style={{ fontSize: "12px", color: "#64748b", fontWeight: 500 }}>
                                                                    {new Date(al.createdAt).toLocaleString()}
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        userCollapsedAlertRef.current = true;
                                                                        setExpandedAlertId(null);
                                                                    }}
                                                                    aria-label={`Collapse alert for ${pName}`}
                                                                    title="Collapse"
                                                                    style={{ background: "transparent", border: "none", cursor: "pointer", color: "#64748b", padding: "4px", display: "flex" }}
                                                                >
                                                                    <ChevronUp size={18} />
                                                                </button>
                                                            </div>
                                                        </div>

                                                        <LatestVitalReadings
                                                            vitals={latestVitals}
                                                            rules={alertRules}
                                                            patient={{ id: al.patientId, age: al.Patient?.age }}
                                                            title="Latest patient vitals"
                                                        />

                                                        {(() => {
                                                            const sortedMeasurements = sortVitalClassificationsBySeverity(
                                                                getLatestVitalClassifications(latestVitals, alertRules, { id: al.patientId, age: al.Patient?.age })
                                                            );
                                                            const isAbnormalReading = (reading) => reading.severity === "Critical" || reading.severity === "Warning";
                                                            const getMeasurementValueText = (reading) => (
                                                                reading.value !== null && reading.value !== undefined && String(reading.value).trim() !== ""
                                                                    ? `${reading.displayValue}${reading.unit ? ` ${reading.unit}` : ""}`
                                                                    : "—"
                                                            );
                                                            const getMeasurementValueColor = (reading) => (
                                                                isAbnormalReading(reading) ? "#dc2626" : reading.severity === "Normal" ? "#15803d" : "#475569"
                                                            );

                                                            return (
                                                                <>
                                                                    <div style={{ background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: "14px", padding: "12px 14px" }}>
                                                                        <div style={{ fontSize: "12px", fontWeight: 800, color: "#9a3412", marginBottom: "7px" }}>
                                                                            Latest readings per finding ({sortedMeasurements.length})
                                                                        </div>
                                                                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                                                            {sortedMeasurements.map((reading) => (
                                                                                <div key={reading.key} style={{ display: "flex", justifyContent: "space-between", gap: "10px", fontSize: "12.5px", color: "#334155", borderTop: "1px solid #ffedd5", paddingTop: "6px" }}>
                                                                                    <strong>{reading.label}</strong>
                                                                                    <strong style={{ textAlign: "right", color: getMeasurementValueColor(reading) }}>{getMeasurementValueText(reading)}</strong>
                                                                                </div>
                                                                            ))}
                                                                        </div>
                                                                        <div style={{ fontSize: "11.5px", color: "#64748b", marginTop: "8px" }}>
                                                                            Latest reading per finding · one patient record · one nurse chat
                                                                        </div>
                                                                    </div>

                                                                    {/* 4 Info Cards Row */}
                                                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: "10px" }}>
                                                                        <div style={{ background: "rgba(255,255,255,0.85)", border: "1px solid #f1f5f9", borderRadius: "14px", padding: "10px 12px", display: "flex", alignItems: "flex-start", gap: "10px" }}>
                                                                            <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: "#fee2e2", color: "#dc2626", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                                                <HeartPulse size={15} />
                                                                            </div>
                                                                            <div style={{ minWidth: 0, width: "100%" }}>
                                                                                <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600, marginBottom: "5px" }}>Alert Type</div>
                                                                                <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                                                                                    {sortedMeasurements.map((reading) => (
                                                                                        <div key={reading.key} style={{ display: "flex", flexDirection: "column", gap: "1px", minWidth: 0, lineHeight: 1.25 }}>
                                                                                            <strong style={{ fontSize: "12.5px", color: "#0f172a", overflowWrap: "anywhere" }}>{reading.label}</strong>
                                                                                            <span style={{ fontSize: "11px", fontWeight: 700, color: getMeasurementValueColor(reading), overflowWrap: "anywhere" }}>{getMeasurementValueText(reading)}</span>
                                                                                        </div>
                                                                                    ))}
                                                                                </div>
                                                                            </div>
                                                                        </div>

                                                                        <div style={{ background: "rgba(255,255,255,0.85)", border: "1px solid #f1f5f9", borderRadius: "14px", padding: "10px 12px", display: "flex", alignItems: "flex-start", gap: "10px" }}>
                                                                            <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: "#fee2e2", color: "#dc2626", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                                                <Activity size={15} />
                                                                            </div>
                                                                            <div style={{ minWidth: 0, width: "100%" }}>
                                                                                <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600, marginBottom: "5px" }}>Recorded Value</div>
                                                                                <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                                                                                    {sortedMeasurements.map((reading) => (
                                                                                        <div key={reading.key} style={{ display: "flex", flexDirection: "column", gap: "1px", minWidth: 0, lineHeight: 1.25 }}>
                                                                                            <strong style={{ fontSize: "13px", color: getMeasurementValueColor(reading), overflowWrap: "anywhere" }}>{getMeasurementValueText(reading)}</strong>
                                                                                            <span style={{ fontSize: "11px", color: "#64748b", overflowWrap: "anywhere" }}>{reading.label}</span>
                                                                                        </div>
                                                                                    ))}
                                                                                </div>
                                                                            </div>
                                                                        </div>

                                                            <div style={{ background: "rgba(255,255,255,0.85)", border: "1px solid #f1f5f9", borderRadius: "14px", padding: "10px 12px", display: "flex", alignItems: "center", gap: "10px" }}>
                                                                <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: "#dcfce7", color: "#15803d", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                                    <Clock size={15} />
                                                                </div>
                                                                <div style={{ minWidth: 0 }}>
                                                                    <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>Detected At</div>
                                                                    <div style={{ fontSize: "12px", fontWeight: 700, color: "#0f172a", lineHeight: 1.25 }}>{new Date(al.createdAt).toLocaleString()}</div>
                                                                </div>
                                                            </div>

                                                            <div style={{ background: "rgba(255,255,255,0.85)", border: al.status === "Resolved" ? "1px solid #bbf7d0" : "1px solid #fecaca", borderRadius: "14px", padding: "10px 12px", display: "flex", alignItems: "center", gap: "10px" }}>
                                                                <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: al.status === "Resolved" ? "#16a34a" : "#dc2626", color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                                    {al.status === "Resolved" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                                                                </div>
                                                                <div style={{ minWidth: 0 }}>
                                                                    <div style={{ fontSize: "12px", fontWeight: 800, color: al.status === "Resolved" ? "#15803d" : "#b91c1c" }}>
                                                                        {al.status === "Resolved" ? "Alert Resolved" : "Requires Action"}
                                                                    </div>
                                                                    <div style={{ fontSize: "11px", color: "#64748b", lineHeight: 1.25 }}>
                                                                        {al.status === "Resolved" ? "Monitoring continues" : "Follow doctor's instructions"}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                                    </div>
                                                                </>
                                                            );
                                                        })()}

                                                        {/* 3-Column Clinical Notes / Doctor's Instructions / Nursing To-Do Checklist */}
                                                        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "12px" }}>
                                                            {/* Col 1: Clinical Notes (Nurse) */}
                                                            <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "14px", padding: "12px 14px", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "10px" }}>
                                                                <div>
                                                                    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px", fontWeight: 800, color: "#0f172a", marginBottom: "6px" }}>
                                                                        <FileText size={14} color="#15803d" />
                                                                        <span>Clinical Notes (Nurse)</span>
                                                                    </div>
                                                                    <div style={{ fontSize: "12.5px", color: "#334155", lineHeight: 1.45 }}>
                                                                        {al.message || "Patient vitals triggered critical threshold alert."}
                                                                    </div>
                                                                    <div style={{ fontSize: "11px", color: "#64748b", marginTop: "8px" }}>
                                                                        Added by: <strong>{al.reportedByName || "Assigned Nurse"}</strong> · {new Date(al.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                                                    </div>
                                                                </div>
                                                                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                                                                    {matchedPatientObj && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setSelectedPatient(matchedPatientObj)}
                                                                            style={{
                                                                                display: "inline-flex", alignItems: "center", gap: "5px",
                                                                                padding: "6px 10px", borderRadius: "999px",
                                                                                border: "1px solid #cbd5e1", background: "#ffffff",
                                                                                color: "#0f172a", fontSize: "11.5px", fontWeight: 700, cursor: "pointer",
                                                                            }}
                                                                        >
                                                                            <Eye size={12} /> View Patient
                                                                        </button>
                                                                    )}
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleOpenAlertModal(al, groupAlertIds)}
                                                                        style={{
                                                                            display: "inline-flex", alignItems: "center", gap: "5px",
                                                                            padding: "6px 10px", borderRadius: "999px",
                                                                            border: "1px solid #cbd5e1", background: "#ffffff",
                                                                            color: "#0f172a", fontSize: "11.5px", fontWeight: 700, cursor: "pointer",
                                                                        }}
                                                                    >
                                                                        <Activity size={12} color="#15803d" /> View Vitals &amp; Chat
                                                                    </button>
                                                                </div>
                                                            </div>

                                                            {/* Col 2: Doctor's Instructions */}
                                                            <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "14px", padding: "12px 14px", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "8px" }}>
                                                                <div>
                                                                    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px", fontWeight: 800, color: "#0f172a", marginBottom: "6px" }}>
                                                                        <Stethoscope size={14} color="#15803d" />
                                                                        <span>Doctor&apos;s Instructions</span>
                                                                    </div>
                                                                    {al.clinicalNotes || interimMeds.length > 0 || al.interimOrders?.etaNote ? (
                                                                        <div style={{ fontSize: "12.5px", color: "#334155", lineHeight: 1.45, display: "flex", flexDirection: "column", gap: "4px" }}>
                                                                            {al.clinicalNotes && <div style={{ whiteSpace: "pre-line" }}>{al.clinicalNotes}</div>}
                                                                            {interimMeds.length > 0 && (
                                                                                <div style={{ fontSize: "11.5px", color: "#065f46", background: "#ecfdf5", padding: "5px 8px", borderRadius: "8px", border: "1px solid #bbf7d0" }}>
                                                                                    <strong>Interim Meds:</strong> {interimMeds.map((m) => `${m.name}${m.dosage ? ` ${m.dosage}` : ""}`).join(", ")}
                                                                                </div>
                                                                            )}
                                                                            {al.interimOrders?.etaNote && (
                                                                                <div style={{ fontSize: "11.5px", color: "#1e40af" }}>
                                                                                    <strong>ETA:</strong> {al.interimOrders.etaNote}
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    ) : (
                                                                        <div style={{ fontSize: "12px", color: "#64748b", fontStyle: "italic" }}>
                                                                            No interim instructions sent yet. Click &quot;Add Observation&quot; to send orders.
                                                                        </div>
                                                                    )}
                                                                </div>
                                                                <div style={{ fontSize: "11.5px", color: "#64748b", fontWeight: 600 }}>
                                                                    — {doctorProfile.name || "Attending Doctor"}
                                                                </div>
                                                            </div>

                                                            {/* Col 3: Nursing To-Do Checklist */}
                                                            <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "14px", padding: "12px 14px", display: "flex", flexDirection: "column", gap: "8px" }}>
                                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px" }}>
                                                                    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px", fontWeight: 800, color: "#0f172a" }}>
                                                                        <ClipboardList size={14} color="#15803d" />
                                                                        <span>Nursing To-Do Checklist</span>
                                                                    </div>
                                                                    <span style={{ fontSize: "11px", fontWeight: 700, padding: "2px 8px", borderRadius: "999px", background: "#dcfce7", color: "#15803d" }}>
                                                                        {completedCount}/{checklistItems.length} Completed
                                                                    </span>
                                                                </div>
                                                                {checklistItems.length === 0 ? (
                                                                    <div style={{ fontSize: "12px", color: "#64748b", fontStyle: "italic", paddingTop: "4px" }}>
                                                                        No bedside tasks assigned yet.
                                                                    </div>
                                                                ) : (
                                                                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                                                        {checklistItems.map((item, idx) => (
                                                                            <div key={item.id || idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", fontSize: "12px" }}>
                                                                                <div style={{ display: "flex", alignItems: "center", gap: "7px", minWidth: 0 }}>
                                                                                    {item.completed ? (
                                                                                        <CheckCircle2 size={15} color="#16a34a" style={{ flexShrink: 0 }} />
                                                                                    ) : (
                                                                                        <span style={{ width: "14px", height: "14px", borderRadius: "4px", border: "1.5px solid #cbd5e1", background: "#ffffff", flexShrink: 0, display: "inline-block" }} />
                                                                                    )}
                                                                                    <span style={{ color: item.completed ? "#0f172a" : "#475569", fontWeight: item.completed ? 600 : 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                                                        {item.task}
                                                                                    </span>
                                                                                </div>
                                                                                {item.completedAt && (
                                                                                    <span style={{ fontSize: "10.5px", color: "#64748b", flexShrink: 0 }}>
                                                                                        {new Date(item.completedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Card Footer Action Bar */}
                                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", paddingTop: "2px" }}>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setSidePanelAlertId(al.id);
                                                                    setSidePanelTab("chat");
                                                                    setSidePanelOpen(true);
                                                                }}
                                                                style={{
                                                                    flex: 1,
                                                                    minWidth: "220px",
                                                                    display: "flex",
                                                                    alignItems: "center",
                                                                    justifyContent: "space-between",
                                                                    gap: "10px",
                                                                    padding: "9px 14px",
                                                                    borderRadius: "12px",
                                                                    border: isSideSelected ? "1.5px solid #86efac" : "1px solid #e2e8f0",
                                                                    background: "#f8fafc",
                                                                    cursor: "pointer",
                                                                    textAlign: "left",
                                                                }}
                                                            >
                                                                <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                                                                    <MessageSquare size={16} color="#15803d" style={{ flexShrink: 0 }} />
                                                                    <div style={{ minWidth: 0 }}>
                                                                        <div style={{ fontSize: "12px", fontWeight: 700, color: "#0f172a" }}>Chat with Nurse</div>
                                                                        <div style={{ fontSize: "11.5px", color: "#475569", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                                            {latestSideMsg
                                                                                ? `${latestSideMsg.senderName}: ${latestSideMsg.message}`
                                                                                : `${al.reportedByName || "Nurse"}: Open live care team chat`}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <span style={{ width: "22px", height: "22px", borderRadius: "50%", background: "#16a34a", color: "#ffffff", fontSize: "11px", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                                    {isSideSelected ? docCareTeamMessages.length : "•"}
                                                                </span>
                                                            </button>

                                                            <div style={{ display: "flex", alignItems: "center", gap: "10px", position: "relative", flexWrap: "wrap" }}>
                                                                <button
                                                                    type="button"
                                                                    disabled={Boolean(alertActionBusy)}
                                                                    onClick={() => handleDoctorComingToBedside(al)}
                                                                    style={{
                                                                        display: "inline-flex", alignItems: "center", gap: "6px",
                                                                        padding: "9px 14px", borderRadius: "12px",
                                                                        border: "1px solid #facc15",
                                                                        background: "#fef9c3",
                                                                        color: "#854d0e", fontSize: "12.5px", fontWeight: 700, cursor: alertActionBusy ? "not-allowed" : "pointer",
                                                                    }}
                                                                >
                                                                    <Stethoscope size={14} />
                                                                    <span>{alertActionBusy === `coming:${al.id}` ? "Notifying..." : "I'm Coming"}</span>
                                                                </button>
                                                                {/* Update Status Dropdown */}
                                                                <div style={{ position: "relative" }}>
                                                                    <button
                                                                        type="button"
                                                                        disabled={Boolean(alertActionBusy)}
                                                                        onClick={() => setStatusMenuAlertId(statusMenuAlertId === al.id ? null : al.id)}
                                                                        style={{
                                                                            display: "inline-flex", alignItems: "center", gap: "7px",
                                                                            padding: "9px 16px", borderRadius: "12px",
                                                                            border: "none",
                                                                            background: "linear-gradient(135deg, #16a34a, #15803d)",
                                                                            color: "#ffffff", fontSize: "12.5px", fontWeight: 700, cursor: "pointer",
                                                                            boxShadow: "0 4px 12px rgba(21, 128, 61, 0.24)",
                                                                        }}
                                                                    >
                                                                        <Check size={14} />
                                                                        <span>Update Status</span>
                                                                        <ChevronDown size={14} />
                                                                    </button>
                                                                    {statusMenuAlertId === al.id && (
                                                                        <div
                                                                            style={{
                                                                                position: "absolute",
                                                                                right: 0,
                                                                                bottom: "44px",
                                                                                minWidth: "180px",
                                                                                background: "#ffffff",
                                                                                border: "1px solid #e2e8f0",
                                                                                borderRadius: "12px",
                                                                                boxShadow: "0 12px 28px rgba(15, 23, 42, 0.14)",
                                                                                padding: "6px",
                                                                                zIndex: 40,
                                                                                display: "flex",
                                                                                flexDirection: "column",
                                                                                gap: "2px",
                                                                            }}
                                                                        >
                                                                            {[
                                                                                { value: "Active", label: "Active" },
                                                                                { value: "Acknowledged", label: "Acknowledged" },
                                                                                { value: "Under Review", label: "Under Monitoring" },
                                                                                { value: "Resolved", label: "Resolved" },
                                                                            ].map((stOpt) => (
                                                                                <button
                                                                                    key={stOpt.value}
                                                                                    type="button"
                                                                                    onClick={() => {
                                                                                        setStatusMenuAlertId(null);
                                                                                        if (stOpt.value === "Acknowledged") {
                                                                                            handleAcknowledgeCriticalAlert(groupAlertIds);
                                                                                                                } else if (stOpt.value === "Resolved") {
                                                                                                                    handleOpenAlertModal(al, groupAlertIds);
                                                                                        } else {
                                                                                            handleUpdateCriticalAlertStatus(groupAlertIds, stOpt.value);
                                                                                        }
                                                                                    }}
                                                                                    style={{
                                                                                        textAlign: "left",
                                                                                        padding: "8px 10px",
                                                                                        borderRadius: "8px",
                                                                                        border: "none",
                                                                                        background: al.status === stOpt.value ? "#fef9c3" : "transparent",
                                                                                        color: al.status === stOpt.value ? "#854d0e" : "#1e293b",
                                                                                        fontSize: "12.5px",
                                                                                        fontWeight: 700,
                                                                                        cursor: "pointer",
                                                                                    }}
                                                                                >
                                                                                    {stOpt.label}
                                                                                </button>
                                                                            ))}
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleOpenAlertModal(al)}
                                                                    style={{
                                                                        display: "inline-flex", alignItems: "center", gap: "7px",
                                                                        padding: "9px 15px", borderRadius: "12px",
                                                                        border: "1px solid #cbd5e1", background: "#ffffff",
                                                                        color: "#0f172a", fontSize: "12.5px", fontWeight: 700, cursor: "pointer",
                                                                    }}
                                                                >
                                                                    <FileText size={14} color="#475569" />
                                                                    <span>Add Observation</span>
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>

                                    {/* RIGHT COLUMN: Dedicated Nurse Chat & To-Do Panel (visible only when Chat with Nurse is clicked) */}
                                    {sidePanelOpen && (
                                        <div
                                            style={{
                                                background: "#ffffff",
                                                borderRadius: "20px",
                                                border: "1px solid #e2e8f0",
                                                boxShadow: "0 8px 24px rgba(15, 23, 42, 0.05)",
                                                display: "flex",
                                                flexDirection: "column",
                                                minHeight: "520px",
                                                maxHeight: "640px",
                                                overflow: "hidden",
                                                position: "sticky",
                                                top: "18px",
                                            }}
                                        >
                                            {/* Top Tab Switcher: Chat | To-Do (N) + Close Button */}
                                            <div style={{ display: "flex", alignItems: "center", gap: "6px", padding: "12px", borderBottom: "1px solid #f1f5f9", background: "#f8fafc" }}>
                                                <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
                                                    <button
                                                        type="button"
                                                        onClick={() => setSidePanelTab("chat")}
                                                        style={{
                                                            display: "flex", alignItems: "center", justifyContent: "center", gap: "7px",
                                                            padding: "9px 12px", borderRadius: "12px",
                                                            border: sidePanelTab === "chat" ? "1px solid #bbf7d0" : "1px solid transparent",
                                                            background: sidePanelTab === "chat" ? "#ecfdf5" : "transparent",
                                                            color: sidePanelTab === "chat" ? "#15803d" : "#475569",
                                                            fontSize: "13px", fontWeight: 700, cursor: "pointer",
                                                        }}
                                                    >
                                                        <MessageSquare size={15} />
                                                        <span>Chat</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setSidePanelTab("todo")}
                                                        style={{
                                                            display: "flex", alignItems: "center", justifyContent: "center", gap: "7px",
                                                            padding: "9px 12px", borderRadius: "12px",
                                                            border: sidePanelTab === "todo" ? "1px solid #bbf7d0" : "1px solid transparent",
                                                            background: sidePanelTab === "todo" ? "#ecfdf5" : "transparent",
                                                            color: sidePanelTab === "todo" ? "#15803d" : "#475569",
                                                            fontSize: "13px", fontWeight: 700, cursor: "pointer",
                                                        }}
                                                    >
                                                        <CheckCircle2 size={15} />
                                                        <span>To-Do ({sideTodoTotal})</span>
                                                    </button>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setSidePanelOpen(false)}
                                                    title="Close Nurse Chat"
                                                    style={{
                                                        width: "32px", height: "32px", borderRadius: "10px",
                                                        border: "1px solid #e2e8f0", background: "#ffffff",
                                                        color: "#64748b", display: "flex", alignItems: "center", justifyContent: "center",
                                                        cursor: "pointer", flexShrink: 0,
                                                    }}
                                                >
                                                    <X size={16} />
                                                </button>
                                            </div>

                                            {!activeSideAlert ? (
                                                <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px", textAlign: "center", color: "#64748b", fontSize: "13px" }}>
                                                    Select an alert record on the left to chat with the assigned nurse or track bedside tasks.
                                                </div>
                                            ) : sidePanelTab === "chat" ? (
                                                <>
                                                    {/* Nurse Info Header */}
                                                    <div style={{ padding: "12px 16px", borderBottom: "1px solid #f1f5f9", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                                                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                                            <div style={{ width: "38px", height: "38px", borderRadius: "50%", background: "#dcfce7", color: "#15803d", fontWeight: 800, fontSize: "14px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                                {(activeSideAlert.reportedByName || "N").charAt(0).toUpperCase()}
                                                            </div>
                                                            <div>
                                                                <div style={{ fontSize: "13.5px", fontWeight: 800, color: "#0f172a" }}>
                                                                    {activeSideAlert.reportedByName || "Assigned Nurse"}
                                                                </div>
                                                                <div style={{ fontSize: "11.5px", color: "#64748b" }}>
                                                                    Staff Nurse · {activeSideAlert.Patient?.User?.name || "Patient"}
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "11.5px", fontWeight: 700, color: "#16a34a" }}>
                                                            <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#22c55e" }} />
                                                            Online
                                                        </span>
                                                    </div>

                                                    {/* Chat Feed */}
                                                    <div style={{ flex: 1, overflowY: "auto", padding: "14px 16px", display: "flex", flexDirection: "column", gap: "10px", background: "#fbfdfc" }}>
                                                        {loadingDocChat ? (
                                                            <div style={{ textAlign: "center", color: "#64748b", fontSize: "12.5px", padding: "24px 0" }}>
                                                                Loading care team chat...
                                                            </div>
                                                        ) : docCareTeamMessages.length === 0 ? (
                                                            <div style={{ textAlign: "center", color: "#64748b", fontSize: "12.5px", padding: "24px 12px" }}>
                                                                No messages yet. Send an instruction or update to the nurse.
                                                            </div>
                                                        ) : (
                                                            docCareTeamMessages.map((msg) => {
                                                                const isDoc = msg.senderRole === "doctor";
                                                                return (
                                                                    <div key={msg.id} style={{ display: "flex", flexDirection: "column", alignItems: isDoc ? "flex-end" : "flex-start" }}>
                                                                        <div
                                                                            style={{
                                                                                maxWidth: "85%",
                                                                                padding: "10px 13px",
                                                                                borderRadius: isDoc ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                                                                                background: isDoc ? "#dcfce7" : "#f1f5f9",
                                                                                color: "#0f172a",
                                                                                fontSize: "12.5px",
                                                                                lineHeight: 1.45,
                                                                                border: isDoc ? "1px solid #bbf7d0" : "1px solid #e2e8f0",
                                                                            }}
                                                                        >
                                                                            <div>{msg.message}</div>
                                                                            {msg.requiresAction && (
                                                                                <div style={{ marginTop: "6px", paddingTop: "5px", borderTop: "1px dashed rgba(15,23,42,0.12)", fontSize: "11px", fontWeight: 700, color: msg.taskStatus === "Verified" ? "#15803d" : "#b45309" }}>
                                                                                    {msg.taskStatus === "Verified"
                                                                                        ? `✓ Verified by ${msg.verifiedBy || "Nurse"}`
                                                                                        : "⏳ Nurse Task Pending"}
                                                                                </div>
                                                                            )}
                                                                            <div style={{ fontSize: "10.5px", color: "#64748b", marginTop: "4px", textAlign: isDoc ? "right" : "left" }}>
                                                                                {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                                                                {isDoc && " ✓✓"}
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })
                                                        )}
                                                    </div>

                                                    {/* Bottom Chat Input */}
                                                    <form
                                                        onSubmit={(e) => handleSendDocCareTeamMessage(e, activeSideAlert.id)}
                                                        style={{ padding: "12px 14px", borderTop: "1px solid #f1f5f9", background: "#ffffff", display: "flex", flexDirection: "column", gap: "8px" }}
                                                    >
                                                        {docChatRequiresAction && (
                                                            <div style={{ fontSize: "11px", fontWeight: 700, color: "#b45309", background: "#fef3c7", padding: "4px 10px", borderRadius: "8px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                                                <span>Sending as verifiable Nurse Task</span>
                                                                <button type="button" onClick={() => setDocChatRequiresAction(false)} style={{ background: "none", border: "none", color: "#b45309", cursor: "pointer", fontWeight: 800 }}>×</button>
                                                            </div>
                                                        )}
                                                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                                            <button
                                                                type="button"
                                                                onClick={() => setDocChatRequiresAction((v) => !v)}
                                                                title="Mark as Nurse Task requiring verification"
                                                                style={{
                                                                    width: "34px", height: "34px", borderRadius: "10px",
                                                                    border: docChatRequiresAction ? "1px solid #f59e0b" : "1px solid #e2e8f0",
                                                                    background: docChatRequiresAction ? "#fef3c7" : "#f8fafc",
                                                                    color: docChatRequiresAction ? "#b45309" : "#64748b",
                                                                    display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0,
                                                                }}
                                                            >
                                                                <Paperclip size={15} />
                                                            </button>
                                                            <input
                                                                type="text"
                                                                value={docChatInput}
                                                                onChange={(e) => setDocChatInput(e.target.value)}
                                                                placeholder="Type a message..."
                                                                style={{
                                                                    flex: 1,
                                                                    padding: "9px 12px",
                                                                    borderRadius: "12px",
                                                                    border: "1px solid #e2e8f0",
                                                                    background: "#f8fafc",
                                                                    fontSize: "12.5px",
                                                                    outline: "none",
                                                                }}
                                                            />
                                                            <button
                                                                type="submit"
                                                                disabled={sendingDocChat || !docChatInput.trim()}
                                                                style={{
                                                                    width: "36px", height: "36px", borderRadius: "12px",
                                                                    border: "none",
                                                                    background: sendingDocChat || !docChatInput.trim() ? "#cbd5e1" : "#16a34a",
                                                                    color: "#ffffff",
                                                                    display: "flex", alignItems: "center", justifyContent: "center",
                                                                    cursor: sendingDocChat || !docChatInput.trim() ? "not-allowed" : "pointer",
                                                                    flexShrink: 0,
                                                                }}
                                                            >
                                                                <Send size={15} />
                                                            </button>
                                                        </div>
                                                    </form>
                                                </>
                                            ) : (
                                                /* To-Do Tab */
                                                <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
                                                    <div style={{ flex: 1, overflowY: "auto", padding: "14px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                                                        <div style={{ fontSize: "12px", fontWeight: 800, color: "#064e3b" }}>
                                                            Bedside Tasks — {activeSideAlert.Patient?.User?.name || "Patient"}
                                                        </div>
                                                        {sideChecklist.length === 0 && sideChatTasks.length === 0 ? (
                                                            <div style={{ fontSize: "12.5px", color: "#64748b", padding: "16px 0", textAlign: "center" }}>
                                                                No bedside tasks assigned for this alert yet.
                                                            </div>
                                                        ) : (
                                                            <>
                                                                {sideChecklist.map((item, idx) => (
                                                                    <div key={item.id || idx} style={{ padding: "10px 12px", borderRadius: "12px", background: item.completed ? "#f0fdf4" : "#f8fafc", border: item.completed ? "1px solid #bbf7d0" : "1px solid #e2e8f0", display: "flex", alignItems: "flex-start", gap: "9px" }}>
                                                                        {item.completed ? (
                                                                            <CheckCircle2 size={16} color="#16a34a" style={{ marginTop: "1px", flexShrink: 0 }} />
                                                                        ) : (
                                                                            <span style={{ width: "15px", height: "15px", borderRadius: "4px", border: "1.5px solid #cbd5e1", background: "#ffffff", marginTop: "2px", flexShrink: 0 }} />
                                                                        )}
                                                                        <div style={{ flex: 1, minWidth: 0 }}>
                                                                            <div style={{ fontSize: "12.5px", fontWeight: 600, color: "#0f172a" }}>{item.task}</div>
                                                                            <div style={{ fontSize: "11px", color: item.completed ? "#15803d" : "#64748b", marginTop: "2px" }}>
                                                                                {item.completed ? `Completed${item.completedAt ? ` · ${new Date(item.completedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}` : "Pending nurse action"}
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                                {sideChatTasks.map((t) => (
                                                                    <div key={t.id} style={{ padding: "10px 12px", borderRadius: "12px", background: t.taskStatus === "Verified" ? "#f0fdf4" : "#fffbeb", border: t.taskStatus === "Verified" ? "1px solid #bbf7d0" : "1px solid #fde68a", display: "flex", alignItems: "flex-start", gap: "9px" }}>
                                                                        {t.taskStatus === "Verified" ? (
                                                                            <CheckCircle2 size={16} color="#16a34a" style={{ marginTop: "1px", flexShrink: 0 }} />
                                                                        ) : (
                                                                            <Clock size={15} color="#d97706" style={{ marginTop: "2px", flexShrink: 0 }} />
                                                                        )}
                                                                        <div style={{ flex: 1, minWidth: 0 }}>
                                                                            <div style={{ fontSize: "12.5px", fontWeight: 600, color: "#0f172a" }}>{t.taskText || t.message}</div>
                                                                            <div style={{ fontSize: "11px", color: t.taskStatus === "Verified" ? "#15803d" : "#b45309", marginTop: "2px" }}>
                                                                                {t.taskStatus === "Verified" ? `Verified by ${t.verifiedBy || "Nurse"}` : "Pending verification"}
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </>
                                                        )}
                                                    </div>

                                                    <form
                                                        onSubmit={(e) => handleAddQuickTodoTask(e, activeSideAlert)}
                                                        style={{ padding: "12px 14px", borderTop: "1px solid #f1f5f9", background: "#ffffff", display: "flex", gap: "8px" }}
                                                    >
                                                        <input
                                                            type="text"
                                                            value={quickTodoInput}
                                                            onChange={(e) => setQuickTodoInput(e.target.value)}
                                                            placeholder="Add bedside task for nurse..."
                                                            style={{ flex: 1, padding: "8px 11px", borderRadius: "10px", border: "1px solid #e2e8f0", background: "#f8fafc", fontSize: "12px" }}
                                                        />
                                                        <button
                                                            type="submit"
                                                            disabled={addingQuickTodo || !quickTodoInput.trim()}
                                                            style={{
                                                                padding: "8px 14px", borderRadius: "10px", border: "none",
                                                                background: addingQuickTodo || !quickTodoInput.trim() ? "#cbd5e1" : "#15803d",
                                                                color: "#ffffff", fontSize: "12px", fontWeight: 700,
                                                                cursor: addingQuickTodo || !quickTodoInput.trim() ? "not-allowed" : "pointer",
                                                            }}
                                                        >
                                                            Add
                                                        </button>
                                                    </form>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Bottom-right View All Alerts button */}
                                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setAlertStatusFilter("all");
                                            setAlertSortBy("newest");
                                        }}
                                        style={{
                                            display: "inline-flex", alignItems: "center", gap: "6px",
                                            padding: "9px 16px", borderRadius: "999px",
                                            border: "1px solid #cbd5e1", background: "#ffffff",
                                            color: "#0f172a", fontSize: "12.5px", fontWeight: 700, cursor: "pointer",
                                            boxShadow: "0 2px 8px rgba(15, 23, 42, 0.04)",
                                        }}
                                    >
                                        <span>View All Alerts</span>
                                        <ChevronRight size={15} />
                                    </button>
                                </div>
                            </div>
                        );
                    })()}

                    {/* TAB: APPOINTMENT HISTORY */}
                    {activeTab === "today-schedule" && (() => {
                        const selectedApt =
                            filteredDoctorAppointments.find((a) => a.id === selectedAptId) ||
                            filteredDoctorAppointments[0] ||
                            null;
                        const patientObj = selectedApt ? patients.find((p) => p.id === selectedApt.patientId) : null;
                        const rxData = selectedApt ? (selectedApt.Prescription || (selectedApt.Prescriptions && selectedApt.Prescriptions[0])) : null;
                        const isAttended = selectedApt ? (selectedApt.status === "Attended" || selectedApt.status === "Completed") : false;
                        const patientAllergies = patientObj?.allergies || selectedApt?.Patient?.allergies || "";
                        const hasRealAllergies = Boolean(
                            patientAllergies &&
                            !["none", "nil", "n/a", "na", "no known allergies", "no"].includes(patientAllergies.trim().toLowerCase())
                        );

                        const patientAllApts = selectedApt
                            ? doctorAppointments
                                .filter((a) => a.patientId === selectedApt.patientId)
                                .sort((a, b) => new Date(b.appointmentDate || 0) - new Date(a.appointmentDate || 0))
                            : [];
                        const lastAttendedApt = patientAllApts.find(
                            (a) => (a.status === "Attended" || a.status === "Completed") && a.appointmentDate
                        );
                        const patientVitalsLogs = selectedApt
                            ? nurseLogs
                                .filter((l) => l.patientId === selectedApt.patientId)
                                .sort((a, b) => new Date(b.createdAt || b.recordedAt || 0) - new Date(a.createdAt || a.recordedAt || 0))
                            : [];
                        const latestVital = patientVitalsLogs[0] || null;
                        const patientAlerts = selectedApt
                            ? activePatientAlerts
                                .filter((al) => al.patientId === selectedApt.patientId)
                                .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
                            : [];
                        const latestPatientAlert = patientAlerts.find((al) => al.status !== "Resolved") || patientAlerts[0] || null;

                        const hasAbnormalHr = scanBreaches.some((breach) =>
                            breach.metric === "heartRate" || /heart|pulse/i.test(String(breach.alertType || ""))
                        );
                        const hasAbnormalSpo2 = scanBreaches.some((breach) =>
                            breach.metric === "spO2" || /spo2|oxygen/i.test(String(breach.alertType || ""))
                        );
                        const hasAbnormalBp = scanBreaches.some((breach) =>
                            ["systolicBp", "diastolicBp"].includes(breach.metric)
                            || /\bbp\b|blood.?pressure/i.test(String(breach.alertType || ""))
                        );
                        const hasAbnormalVitals = scanBreaches.length > 0;
                        const abnormalReasons = scanBreaches.map(
                            (breach) => `${breach.alertType}: ${breach.recordedValue}`
                        );

                        const pName = selectedApt?.Patient?.User?.name || patientObj?.name || "Patient";
                        const shortPatId = selectedApt?.patientId ? `CL-${String(selectedApt.patientId).slice(0, 6).toUpperCase()}` : "CL-PAT";
                        const medList = rxData?.medicines
                            ? String(rxData.medicines).split(",").map((m) => m.trim()).filter(Boolean)
                            : [];
                        const patChecklist = Array.isArray(latestPatientAlert?.interimOrders?.checklist)
                            ? latestPatientAlert.interimOrders.checklist
                            : [];

                        return (
                            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                                {/* Top Filter & Patient Selector Strip */}
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", background: "#ffffff", padding: "12px 16px", borderRadius: "16px", border: "1px solid #e2e8f0" }}>
                                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                                        {[
                                            { id: "all", label: `All (${doctorAppointments.length})` },
                                            { id: "today", label: `Today (${todaysAppointments.length})` },
                                            { id: "attended", label: `Attended (${attendedAppointments.length})` },
                                            { id: "not_attended", label: `Not Attended (${notAttendedAppointments.length})` },
                                            { id: "scheduled", label: `Scheduled (${scheduledAppointments.length})` }
                                        ].map((f) => (
                                            <button
                                                key={f.id}
                                                type="button"
                                                onClick={() => setAptFilter(f.id)}
                                                style={{
                                                    padding: "6px 12px",
                                                    borderRadius: "999px",
                                                    fontSize: "12px",
                                                    fontWeight: 700,
                                                    border: aptFilter === f.id ? "1px solid #15803d" : "1px solid #e2e8f0",
                                                    cursor: "pointer",
                                                    background: aptFilter === f.id ? "#15803d" : "#f8fafc",
                                                    color: aptFilter === f.id ? "#ffffff" : "#475569",
                                                }}
                                            >
                                                {f.label}
                                            </button>
                                        ))}
                                    </div>

                                    {filteredDoctorAppointments.length > 0 && (() => {
                                        const _uCount = new Set(filteredDoctorAppointments.map((a) => a.patientId)).size;
                                        return (
                                            <span style={{ fontSize: "12px", fontWeight: 700, color: "#15803d", background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "5px 12px", borderRadius: "999px" }}>
                                                Showing {_uCount} Patient Record{_uCount > 1 ? "s" : ""}
                                            </span>
                                        );
                                    })()}
                                </div>

                                {/* All Patient Records Grid (Click any record to view/manage below) */}
                                {filteredDoctorAppointments.length > 0 && (() => {
                                    // Deduplicate: one card per unique patient — prefer Scheduled, then most recent by date
                                    const _patMap = new Map();
                                    for (const a of filteredDoctorAppointments) {
                                        const pid = a.patientId;
                                        if (!_patMap.has(pid)) {
                                            _patMap.set(pid, a);
                                        } else {
                                            const ex = _patMap.get(pid);
                                            const aIsSched = a.status === "Scheduled";
                                            const exIsSched = ex.status === "Scheduled";
                                            if (aIsSched && !exIsSched) {
                                                _patMap.set(pid, a);
                                            } else if (aIsSched === exIsSched) {
                                                if (new Date(a.appointmentDate || 0) > new Date(ex.appointmentDate || 0)) {
                                                    _patMap.set(pid, a);
                                                }
                                            }
                                        }
                                    }
                                    const _uniqueApts = Array.from(_patMap.values());
                                    return (
                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(275px, 1fr))", gap: "14px" }}>
                                        {_uniqueApts.map((a) => {
                                            const isSel = selectedApt?.id === a.id;
                                            const pObj = patients.find((p) => p.id === a.patientId);
                                            const aName = a.Patient?.User?.name || pObj?.name || "Patient";
                                            const aRx = a.Prescription || (a.Prescriptions && a.Prescriptions[0]);
                                            const aLatestVital = nurseLogs
                                                .filter((l) => l.patientId === a.patientId)
                                                .sort((x, y) => new Date(y.createdAt || y.recordedAt || 0) - new Date(x.createdAt || x.recordedAt || 0))[0];
                                            const aHr = aLatestVital?.heartRate ? Number(aLatestVital.heartRate) : null;
                                            const aSpo2Val = aLatestVital?.spO2 ?? aLatestVital?.spo2;
                                            const aSpo2 = aSpo2Val ? Number(aSpo2Val) : null;
                                            const aBpMatch = String(aLatestVital?.bloodPressure || "").match(/(\d+)\s*\/\s*(\d+)/);
                                            const aBpSys = aBpMatch ? Number(aBpMatch[1]) : null;
                                            const aBpDia = aBpMatch ? Number(aBpMatch[2]) : null;
                                            const aAbnormal = Boolean(
                                                activePatientAlerts.some((al) => al.patientId === a.patientId && al.status !== "Resolved") ||
                                                (aHr !== null && (aHr < 60 || aHr > 100)) ||
                                                (aSpo2 !== null && aSpo2 < 95) ||
                                                (aBpSys !== null && (aBpSys > 140 || aBpSys < 90)) ||
                                                (aBpDia !== null && (aBpDia > 90 || aBpDia < 60))
                                            );
                                            const aAttended = a.status === "Attended" || a.status === "Completed";

                                            return (
                                                <button
                                                    key={a.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedAptId(a.id);
                                                        setAptSubTab("overview");
                                                        setAptSideMessages([]);
                                                    }}
                                                    style={{
                                                        textAlign: "left",
                                                        padding: "16px 18px",
                                                        borderRadius: "18px",
                                                        cursor: "pointer",
                                                        background: isSel ? "linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)" : "#ffffff",
                                                        border: isSel ? "2px solid #16a34a" : aAbnormal ? "1.5px solid #fecaca" : "1px solid #e2e8f0",
                                                        boxShadow: isSel ? "0 6px 18px rgba(21, 128, 61, 0.14)" : "0 2px 8px rgba(15, 23, 42, 0.03)",
                                                        display: "flex",
                                                        flexDirection: "column",
                                                        gap: "8px",
                                                        transition: "all 0.15s ease",
                                                    }}
                                                >
                                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                                                        <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                                                            <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: isSel ? "#15803d" : "#e2e8f0", color: isSel ? "#ffffff" : "#334155", fontSize: "13px", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                                {aName.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
                                                            </div>
                                                            <span style={{ fontSize: "15.5px", fontWeight: 800, color: "#0f172a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                                {aName}
                                                            </span>
                                                        </div>
                                                        <span style={{ fontSize: "12px", fontWeight: 700, padding: "3px 10px", borderRadius: "999px", background: aAttended ? "#dcfce7" : "#fef3c7", color: aAttended ? "#15803d" : "#b45309", flexShrink: 0 }}>
                                                            {a.status || "Scheduled"}
                                                        </span>
                                                    </div>

                                                    <div style={{ fontSize: "13px", color: "#475569", fontWeight: 600 }}>
                                                        📅 {a.appointmentDate ? new Date(a.appointmentDate).toLocaleDateString() : "Today"} · {a.timeSlot || "09:00 AM"}
                                                    </div>

                                                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                                                        {aAbnormal && (
                                                            <span style={{ fontSize: "11.5px", fontWeight: 800, padding: "3px 9px", borderRadius: "999px", background: "#fee2e2", color: "#dc2626" }}>
                                                                🚨 Abnormal Vitals
                                                            </span>
                                                        )}
                                                        {aRx && (
                                                            <span style={{ fontSize: "11.5px", fontWeight: 700, padding: "3px 9px", borderRadius: "999px", background: "#ecfdf5", color: "#047857", border: "1px solid #bbf7d0" }}>
                                                                💊 Rx Issued
                                                            </span>
                                                        )}
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                    );
                                })()}

                                {!selectedApt ? (
                                    <div style={{ background: "#ffffff", borderRadius: "20px", border: "1px solid #e2e8f0", padding: "48px 24px", textAlign: "center", color: "#64748b", fontSize: "14px" }}>
                                        No appointments found in this view.
                                    </div>
                                ) : (
                                    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.9fr) minmax(300px, 0.95fr)", gap: "18px", alignItems: "start" }}>
                                        {/* LEFT COLUMN: Patient Hero, Sub-tabs & Details */}
                                        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                                            {/* Patient Hero Card */}
                                            <div
                                                style={{
                                                    borderRadius: "20px",
                                                    background: "linear-gradient(125deg, #f3fbf7 0%, #e4f5ec 55%, #d6efe2 100%)",
                                                    border: "1px solid #cce7db",
                                                    padding: "20px 22px",
                                                    boxShadow: "0 8px 24px rgba(16, 185, 129, 0.08)",
                                                    display: "flex",
                                                    justifyContent: "space-between",
                                                    alignItems: "center",
                                                    gap: "16px",
                                                    flexWrap: "wrap",
                                                }}
                                            >
                                                {/* Left: Avatar + Identity */}
                                                <div style={{ display: "flex", alignItems: "center", gap: "18px", minWidth: "260px" }}>
                                                    <div style={{ position: "relative", flexShrink: 0 }}>
                                                        <div style={{ width: "76px", height: "76px", borderRadius: "50%", background: "linear-gradient(135deg, #065f46, #10b981)", color: "#ffffff", fontSize: "26px", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", border: "3px solid #ffffff", boxShadow: "0 6px 16px rgba(6, 95, 70, 0.2)" }}>
                                                            {pName.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
                                                        </div>
                                                        <span style={{ position: "absolute", right: "2px", bottom: "2px", width: "16px", height: "16px", borderRadius: "50%", background: "#22c55e", border: "2px solid #ffffff" }} />
                                                    </div>

                                                    <div>
                                                        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                                                            <h2 style={{ fontSize: "24px", fontWeight: 800, color: "#0f172a", margin: 0 }}>{pName}</h2>
                                                            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12.5px", fontWeight: 700, padding: "4px 12px", borderRadius: "999px", background: isAttended ? "#dcfce7" : "#fef3c7", color: isAttended ? "#15803d" : "#b45309" }}>
                                                                <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: isAttended ? "#16a34a" : "#f59e0b" }} />
                                                                {selectedApt.status || "Active"}
                                                            </span>
                                                        </div>
                                                        <div style={{ fontSize: "14px", color: "#475569", fontWeight: 600, marginTop: "4px" }}>
                                                            Patient ID: {shortPatId} | Age: {patientObj?.age || "—"} • {patientObj?.gender || "—"}
                                                        </div>
                                                        <div style={{ display: "flex", alignItems: "center", gap: "18px", flexWrap: "wrap", marginTop: "12px", fontSize: "13.5px", color: "#334155" }}>
                                                            <div>
                                                                <span style={{ color: "#64748b", display: "block", fontSize: "12px" }}>Last Visit</span>
                                                                <strong>{lastAttendedApt?.appointmentDate ? new Date(lastAttendedApt.appointmentDate).toLocaleDateString() : "No attended visit"}</strong>
                                                            </div>
                                                            <div>
                                                                <span style={{ color: "#64748b", display: "block", fontSize: "12px" }}>Ward &amp; Bed</span>
                                                                <strong>{patientObj?.room || "Outpatient"}</strong>
                                                            </div>
                                                            <div>
                                                                <span style={{ color: "#64748b", display: "block", fontSize: "12px" }}>Consultant</span>
                                                                <strong>{doctorProfile.name || "Attending Doctor"}</strong>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Right: View Full Record + Editable HR / SpO2 / BP + Scan Button + Vitals Alert */}
                                                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "12px", flex: 1, minWidth: "320px" }}>
                                                    {patientObj && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setSelectedPatient(patientObj)}
                                                            style={{
                                                                display: "inline-flex", alignItems: "center", gap: "6px",
                                                                padding: "8px 14px", borderRadius: "999px",
                                                                border: "1px solid #cce7db", background: "#ffffff",
                                                                color: "#0f172a", fontSize: "13px", fontWeight: 700, cursor: "pointer",
                                                            }}
                                                        >
                                                            <Eye size={14} /> View Full Record
                                                        </button>
                                                    )}

                                                    <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", justifyContent: "flex-end" }}>
                                                        <div style={{ display: "flex", alignItems: "center", gap: "8px", background: "rgba(255,255,255,0.92)", padding: "8px 12px", borderRadius: "14px", border: hasAbnormalHr ? "1.5px solid #fca5a5" : "1px solid #d1fae5" }}>
                                                            <HeartPulse size={18} color={hasAbnormalHr ? "#dc2626" : "#15803d"} />
                                                            <div>
                                                                <div style={{ fontSize: "11.5px", color: "#64748b", fontWeight: 700 }}>HR (bpm)</div>
                                                                <input
                                                                    type="number"
                                                                    value={vitalEditHr}
                                                                    onChange={(e) => {
                                                                        setVitalEditHr(e.target.value);
                                                                        setScanBreaches([]);
                                                                    }}
                                                                    placeholder="bpm"
                                                                    style={{ width: "74px", padding: "3px 6px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "15px", fontWeight: 800, color: hasAbnormalHr ? "#dc2626" : "#0f172a", background: "#ffffff" }}
                                                                />
                                                            </div>
                                                        </div>

                                                        <div style={{ display: "flex", alignItems: "center", gap: "8px", background: "rgba(255,255,255,0.92)", padding: "8px 12px", borderRadius: "14px", border: hasAbnormalSpo2 ? "1.5px solid #fca5a5" : "1px solid #dbeafe" }}>
                                                            <Activity size={18} color={hasAbnormalSpo2 ? "#dc2626" : "#2563eb"} />
                                                            <div>
                                                                <div style={{ fontSize: "11.5px", color: "#64748b", fontWeight: 700 }}>SpO₂ (%)</div>
                                                                <input
                                                                    type="number"
                                                                    value={vitalEditSpo2}
                                                                    onChange={(e) => {
                                                                        setVitalEditSpo2(e.target.value);
                                                                        setScanBreaches([]);
                                                                    }}
                                                                    placeholder="%"
                                                                    style={{ width: "68px", padding: "3px 6px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "15px", fontWeight: 800, color: hasAbnormalSpo2 ? "#dc2626" : "#0f172a", background: "#ffffff" }}
                                                                />
                                                            </div>
                                                        </div>

                                                        <div style={{ display: "flex", alignItems: "center", gap: "8px", background: "rgba(255,255,255,0.92)", padding: "8px 12px", borderRadius: "14px", border: hasAbnormalBp ? "1.5px solid #fca5a5" : "1px solid #e2e8f0" }}>
                                                            <Activity size={18} color={hasAbnormalBp ? "#dc2626" : "#475569"} />
                                                            <div>
                                                                <div style={{ fontSize: "11.5px", color: "#64748b", fontWeight: 700 }}>BP (mmHg)</div>
                                                                <input
                                                                    type="text"
                                                                    value={vitalEditBp}
                                                                    onChange={(e) => {
                                                                        setVitalEditBp(e.target.value);
                                                                        setScanBreaches([]);
                                                                    }}
                                                                    placeholder="120/80"
                                                                    style={{ width: "86px", padding: "3px 6px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "15px", fontWeight: 800, color: hasAbnormalBp ? "#dc2626" : "#0f172a", background: "#ffffff" }}
                                                                />
                                                            </div>
                                                        </div>

                                                        <button
                                                            type="button"
                                                            disabled={scanningVitals}
                                                            onClick={() => handleScanPatientVitals(selectedApt.patientId)}
                                                            style={{
                                                                display: "inline-flex", alignItems: "center", gap: "7px",
                                                                padding: "12px 18px", borderRadius: "14px", border: "none",
                                                                background: scanningVitals ? "#94a3b8" : "linear-gradient(135deg, #16a34a, #15803d)",
                                                                color: "#ffffff", fontSize: "14px", fontWeight: 800,
                                                                cursor: scanningVitals ? "not-allowed" : "pointer",
                                                                boxShadow: "0 4px 12px rgba(21, 128, 61, 0.25)",
                                                            }}
                                                        >
                                                            <Sparkles size={16} />
                                                            <span>{scanningVitals ? "Scanning..." : "Scan"}</span>
                                                        </button>
                                                    </div>

                                                    {hasAbnormalVitals && (
                                                        <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 16px", borderRadius: "14px", background: "#fee2e2", border: "1px solid #fecaca", color: "#991b1b", fontSize: "13.5px", fontWeight: 700 }}>
                                                            <AlertCircle size={17} color="#dc2626" />
                                                            <div>
                                                                <strong style={{ color: "#dc2626" }}>Vitals Alert:</strong> {abnormalReasons.join(" · ")}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Sub-Navigation Pills */}
                                            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                                                {[
                                                    { id: "overview", label: "Overview" },
                                                    { id: "vitals", label: "Vitals Trend" },
                                                    { id: "consultations", label: "Consultations" },
                                                    { id: "medications", label: "Medications" },
                                                    { id: "notes", label: "Notes & History" },
                                                ].map((tabItem) => (
                                                    <button
                                                        key={tabItem.id}
                                                        type="button"
                                                        onClick={() => setAptSubTab(tabItem.id)}
                                                        style={{
                                                            padding: "8px 18px",
                                                            borderRadius: "999px",
                                                            fontSize: "12.5px",
                                                            fontWeight: 700,
                                                            cursor: "pointer",
                                                            border: aptSubTab === tabItem.id ? "1px solid #15803d" : "1px solid #e2e8f0",
                                                            background: aptSubTab === tabItem.id ? "#15803d" : "#ffffff",
                                                            color: aptSubTab === tabItem.id ? "#ffffff" : "#334155",
                                                        }}
                                                    >
                                                        {tabItem.label}
                                                    </button>
                                                ))}
                                            </div>

                                            {aptSubTab === "overview" && (
                                                <>
                                                    {/* Appointment Details Card (All Appointments for Selected Patient + Attend / Not Attended near Notes) */}
                                                    <div style={{ background: "#ffffff", borderRadius: "20px", border: "1px solid #e2e8f0", padding: "22px 24px", boxShadow: "0 4px 16px rgba(15, 23, 42, 0.03)" }}>
                                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", gap: "10px", flexWrap: "wrap" }}>
                                                            <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "17px", fontWeight: 800, color: "#0f172a" }}>
                                                                <CalendarClock size={20} color="#15803d" />
                                                                <span>Appointment Details ({patientAllApts.length} Total for {pName})</span>
                                                            </div>
                                                            {patientObj && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setSelectedPatient(patientObj)}
                                                                    style={{ padding: "8px 14px", borderRadius: "999px", border: "1px solid #cbd5e1", background: "#ffffff", color: "#0f172a", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
                                                                >
                                                                    View Patient Record →
                                                                </button>
                                                            )}
                                                        </div>

                                                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "16px", paddingBottom: "16px", borderBottom: "1px solid #f1f5f9" }}>
                                                            <div>
                                                                <div style={{ fontSize: "12.5px", color: "#64748b", fontWeight: 600 }}>Appointment Date</div>
                                                                <div style={{ fontSize: "16px", fontWeight: 800, color: "#0f172a", marginTop: "4px" }}>
                                                                    {selectedApt.appointmentDate ? new Date(selectedApt.appointmentDate).toLocaleDateString() : "Today"}
                                                                </div>
                                                                <div style={{ fontSize: "12.5px", color: "#64748b", marginTop: "8px" }}>Time</div>
                                                                <div style={{ fontSize: "14.5px", fontWeight: 700, color: "#0f172a" }}>{selectedApt.timeSlot || "09:00 AM"}</div>
                                                            </div>

                                                            <div>
                                                                <div style={{ fontSize: "12.5px", color: "#64748b", fontWeight: 600 }}>Attended Status</div>
                                                                <div style={{ marginTop: "6px" }}>
                                                                    <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "5px 12px", borderRadius: "999px", background: isAttended ? "#dcfce7" : selectedApt.status === "Not Attended" ? "#fee2e2" : "#fef3c7", color: isAttended ? "#15803d" : selectedApt.status === "Not Attended" ? "#b91c1c" : "#b45309", fontSize: "13px", fontWeight: 800 }}>
                                                                        {isAttended ? <CheckCircle2 size={14} /> : <Clock size={14} />}
                                                                        {selectedApt.status || "Scheduled"}
                                                                    </span>
                                                                </div>
                                                                <div style={{ fontSize: "12px", color: "#64748b", marginTop: "8px" }}>
                                                                    {doctorProfile.name || "Attending Doctor"}
                                                                </div>
                                                            </div>

                                                            <div>
                                                                <div style={{ fontSize: "12.5px", color: "#64748b", fontWeight: 600 }}>Ward &amp; Bed</div>
                                                                <div style={{ fontSize: "15px", fontWeight: 800, color: "#0f172a", marginTop: "4px" }}>
                                                                    {patientObj?.room || "Outpatient"}
                                                                </div>
                                                                <div style={{ fontSize: "12.5px", color: "#64748b", marginTop: "8px" }}>Reason</div>
                                                                <div style={{ fontSize: "14px", fontWeight: 600, color: "#334155" }}>
                                                                    {selectedApt.reason || selectedApt.predictedDisease || "General Consultation"}
                                                                </div>
                                                            </div>

                                                            <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "10px" }}>
                                                                <div>
                                                                    <div style={{ fontSize: "12.5px", color: "#64748b", fontWeight: 600 }}>Notes</div>
                                                                    <div style={{ fontSize: "14px", color: "#0f172a", fontWeight: 600, marginTop: "4px", lineHeight: 1.45 }}>
                                                                        {selectedApt.notes || patientObj?.healthSummary || "No clinical notes recorded for this visit."}
                                                                    </div>
                                                                </div>
                                                                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                                                                    {!isAttended ? (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleMarkAppointmentStatus(selectedApt.id, "Attended")}
                                                                            style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "8px 16px", borderRadius: "10px", border: "none", background: "#16a34a", color: "#ffffff", fontSize: "13px", fontWeight: 800, cursor: "pointer" }}
                                                                        >
                                                                            <CheckCircle2 size={15} /> Attend
                                                                        </button>
                                                                    ) : (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleMarkAppointmentStatus(selectedApt.id, "Not Attended")}
                                                                            style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "8px 16px", borderRadius: "10px", border: "1px solid #fecaca", background: "#fef2f2", color: "#dc2626", fontSize: "13px", fontWeight: 800, cursor: "pointer" }}
                                                                        >
                                                                            <X size={15} /> Not Attended
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* All Appointments — Unified Schedule */}
                                                        {(() => {
                                                            const upcoming = patientAllApts.filter((a) => a.status === "Scheduled" || a.status === "Pending");
                                                            const past = patientAllApts.filter((a) => a.status !== "Scheduled" && a.status !== "Pending");
                                                            const totalCount = patientAllApts.length;
                                                            const upCount = upcoming.length;
                                                            const pastCount = past.length;

                                                            const listToShow = aptListFilter === "upcoming" ? upcoming : aptListFilter === "past" ? past : patientAllApts;

                                                            const isAiTriage = (pa) => !!(pa.predictedDisease || (pa.reason && pa.reason.toLowerCase().includes("triage")));

                                                            const aptIdx = (pa) => {
                                                                const all = [...patientAllApts].sort((a, b) => new Date(a.createdAt || a.appointmentDate || 0) - new Date(b.createdAt || b.appointmentDate || 0));
                                                                return all.findIndex((x) => x.id === pa.id);
                                                            };

                                                            const renderAptCard = (pa, groupUpcoming) => {
                                                                const paAttended = pa.status === "Attended" || pa.status === "Completed";
                                                                const paScheduled = pa.status === "Scheduled" || pa.status === "Pending";
                                                                const isAi = isAiTriage(pa);
                                                                const isSelected = pa.id === selectedApt.id;
                                                                const idx = aptIdx(pa);
                                                                const aptCode = `#APT-${String(pa.id || idx + 300).slice(-3).toUpperCase()}${pastCount > 1 && !groupUpcoming ? (past.indexOf(pa) === 0 ? "-A" : "-B") : ""}`;

                                                                let typeLabel = null;
                                                                if (isAi) {
                                                                    const session = past.indexOf(pa) + 1;
                                                                    const sessionLabel = session === 1 ? "Initial Triage" : "Duplicate/Follow-up S…";
                                                                    typeLabel = (
                                                                        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                                                                            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "3px 9px", borderRadius: "6px", background: "#fee2e2", color: "#dc2626", fontSize: "11px", fontWeight: 800, border: "1px solid #fecaca" }}>
                                                                                ⚠ AI TRIAGE
                                                                            </span>
                                                                            <span style={{ fontSize: "12px", color: "#64748b", fontWeight: 500 }}>Session {session} • {sessionLabel}</span>
                                                                        </div>
                                                                    );
                                                                } else if (paScheduled) {
                                                                    const label = upcoming.indexOf(pa) === 0 ? "Next Scheduled Visit" : "Routine Health Check";
                                                                    typeLabel = (
                                                                        <div style={{ marginBottom: "4px" }}>
                                                                            <span style={{ padding: "2px 10px", borderRadius: "6px", background: upcoming.indexOf(pa) === 0 ? "#f0fdf4" : "#f8fafc", color: upcoming.indexOf(pa) === 0 ? "#15803d" : "#64748b", fontSize: "11.5px", fontWeight: 600, border: upcoming.indexOf(pa) === 0 ? "1px solid #bbf7d0" : "1px solid #e2e8f0" }}>
                                                                                {label}
                                                                            </span>
                                                                        </div>
                                                                    );
                                                                }

                                                                const statusBadge = paAttended ? (
                                                                    <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "5px 14px", borderRadius: "999px", background: "#f0fdf4", color: "#15803d", border: "1px solid #bbf7d0", fontSize: "13px", fontWeight: 700, flexShrink: 0 }}>
                                                                        <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#16a34a", display: "inline-block" }} />
                                                                        Attended
                                                                    </span>
                                                                ) : (
                                                                    <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "5px 14px", borderRadius: "999px", background: "#fffbeb", color: "#b45309", border: "1px solid #fde68a", fontSize: "13px", fontWeight: 700, flexShrink: 0 }}>
                                                                        🕐 Scheduled
                                                                    </span>
                                                                );

                                                                const doctorName = pa.Doctor?.User?.name || selectedApt?.Doctor?.User?.name || "Dr. Mohammed Shiras";
                                                                const ward = pa.wardBed || patientObj?.room || "Outpatient";
                                                                const specialty = isAi ? "Cardiology" : ward;
                                                                const reason = pa.reason || pa.predictedDisease || "General Consultation";
                                                                const notes = pa.notes || "";

                                                                return (
                                                                    <div
                                                                        key={pa.id}
                                                                        onClick={() => setSelectedAptId(pa.id)}
                                                                        style={{
                                                                            background: isSelected ? "#f8fffe" : "#ffffff",
                                                                            borderRadius: "14px",
                                                                            border: isSelected ? "1.5px solid #86efac" : "1px solid #e9eff5",
                                                                            padding: "18px 20px",
                                                                            cursor: "pointer",
                                                                            borderLeft: `4px solid ${groupUpcoming ? "#16a34a" : isAi ? "#f97316" : "#64748b"}`,
                                                                            boxShadow: isSelected ? "0 2px 12px rgba(21,128,61,0.08)" : "0 1px 4px rgba(15,23,42,0.03)",
                                                                        }}
                                                                    >
                                                                        {/* Row 1: Date + code + status */}
                                                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "10px" }}>
                                                                            <div>
                                                                                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                                                                    <span style={{ fontSize: "15px", fontWeight: 800, color: "#0f172a" }}>
                                                                                        {pa.appointmentDate ? new Date(pa.appointmentDate).toLocaleDateString("en-US", { month: "numeric", day: "numeric", year: "numeric" }) : "Today"}
                                                                                    </span>
                                                                                    <span style={{ fontSize: "12px", color: "#94a3b8", fontWeight: 600, fontFamily: "monospace" }}>{aptCode}</span>
                                                                                </div>
                                                                                <div style={{ fontSize: "13px", color: "#64748b", marginTop: "2px" }}>{pa.timeSlot || "09:00 AM"}</div>
                                                                            </div>
                                                                            <div onClick={(e) => e.stopPropagation()}>{statusBadge}</div>
                                                                        </div>

                                                                        {/* Row 2: Type tag */}
                                                                        {typeLabel}

                                                                        {/* Row 3: Reason */}
                                                                        <div style={{ fontSize: "15px", fontWeight: 800, color: "#0f172a", marginBottom: "4px" }}>{reason}</div>

                                                                        {/* Row 4: Notes */}
                                                                        {notes && (
                                                                            <div style={{ fontSize: "13px", color: "#475569", marginBottom: "8px" }}>
                                                                                <span style={{ fontWeight: 600 }}>Notes:</span> {notes}
                                                                            </div>
                                                                        )}

                                                                        {/* Row 5: Doctor + ward */}
                                                                        <div style={{ marginBottom: "12px" }}>
                                                                            <div style={{ fontSize: "13.5px", fontWeight: 700, color: "#1e293b" }}>{doctorName}</div>
                                                                            <div style={{ fontSize: "12px", color: "#64748b" }}>{specialty}</div>
                                                                        </div>

                                                                        {/* Row 6: Action buttons */}
                                                                        <div style={{ display: "flex", gap: "8px" }} onClick={(e) => e.stopPropagation()}>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleMarkAppointmentStatus(pa.id, "Attended")}
                                                                                style={{ padding: "6px 16px", borderRadius: "8px", border: "1px solid #cbd5e1", background: paAttended ? "#16a34a" : "#ffffff", color: paAttended ? "#ffffff" : "#334155", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
                                                                            >
                                                                                Attended
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleMarkAppointmentStatus(pa.id, "Not Attended")}
                                                                                style={{ padding: "6px 16px", borderRadius: "8px", border: "1px solid #e2e8f0", background: "#ffffff", color: "#64748b", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}
                                                                            >
                                                                                Not Attended
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            };

                                                            return (
                                                                <div style={{ marginTop: "20px" }}>
                                                                    {/* Header */}
                                                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: isPatientAppointmentsExpanded ? "12px" : 0, flexWrap: "wrap", gap: "8px" }}>
                                                                        <div>
                                                                            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                                                                                <span style={{ fontSize: "16px", fontWeight: 800, color: "#0f172a" }}>
                                                                                    All Appointments for {pName} ({totalCount})
                                                                                </span>
                                                                                <span style={{ padding: "3px 11px", borderRadius: "999px", background: "#f0fdf4", color: "#15803d", border: "1px solid #bbf7d0", fontSize: "12px", fontWeight: 700 }}>
                                                                                    Unified Schedule
                                                                                </span>
                                                                            </div>
                                                                            <div style={{ fontSize: "12px", color: "#94a3b8", marginTop: "4px" }}>
                                                                                Separated by upcoming visits and past AI triage sessions • Select a row to view full details above
                                                                            </div>
                                                                        </div>
                                                                        <button
                                                                            type="button"
                                                                            aria-expanded={isPatientAppointmentsExpanded}
                                                                            aria-controls="patient-appointments-list"
                                                                            onClick={() => setIsPatientAppointmentsExpanded((expanded) => !expanded)}
                                                                            style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "7px 11px", borderRadius: "999px", border: "1px solid #bbf7d0", background: "#f0fdf4", color: "#15803d", fontSize: "12px", fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}
                                                                        >
                                                                            {isPatientAppointmentsExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                                                                            {isPatientAppointmentsExpanded ? "Hide appointments" : "View all appointments"}
                                                                        </button>
                                                                    </div>

                                                                    <div id="patient-appointments-list" hidden={!isPatientAppointmentsExpanded}>
                                                                    {/* Filter tabs */}
                                                                    <div style={{ display: "flex", gap: "6px", marginBottom: "16px", flexWrap: "wrap" }}>
                                                                        {[
                                                                            { id: "all", label: `All (${totalCount})` },
                                                                            { id: "upcoming", label: `Upcoming (${upCount})` },
                                                                            { id: "past", label: `Past & Triage (${pastCount})` },
                                                                        ].map((tab) => (
                                                                            <button
                                                                                key={tab.id}
                                                                                type="button"
                                                                                onClick={(e) => { e.stopPropagation(); setAptListFilter(tab.id); }}
                                                                                style={{
                                                                                    padding: "6px 16px",
                                                                                    borderRadius: "999px",
                                                                                    border: aptListFilter === tab.id ? "1.5px solid #0f172a" : "1px solid #e2e8f0",
                                                                                    background: aptListFilter === tab.id ? "#0f172a" : "#ffffff",
                                                                                    color: aptListFilter === tab.id ? "#ffffff" : "#475569",
                                                                                    fontSize: "13px",
                                                                                    fontWeight: 700,
                                                                                    cursor: "pointer",
                                                                                }}
                                                                            >
                                                                                {tab.label}
                                                                            </button>
                                                                        ))}
                                                                    </div>

                                                                    {/* Upcoming section */}
                                                                    {(aptListFilter === "all" || aptListFilter === "upcoming") && upcoming.length > 0 && (
                                                                        <div style={{ marginBottom: "18px" }}>
                                                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                                                                                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                                                                    <span style={{ fontSize: "11.5px", fontWeight: 800, letterSpacing: "0.08em", color: "#15803d", textTransform: "uppercase" }}>
                                                                                        📅 Upcoming Appointments ({upCount})
                                                                                    </span>
                                                                                </div>
                                                                                <span style={{ fontSize: "12px", color: "#94a3b8", fontWeight: 500 }}>Scheduled Outpatient Visits</span>
                                                                            </div>
                                                                            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                                                                                {upcoming.map((pa) => renderAptCard(pa, true))}
                                                                            </div>
                                                                        </div>
                                                                    )}

                                                                    {/* Past & Triage section */}
                                                                    {(aptListFilter === "all" || aptListFilter === "past") && past.length > 0 && (
                                                                        <div>
                                                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                                                                                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                                                                    <span style={{ fontSize: "11.5px", fontWeight: 800, letterSpacing: "0.08em", color: "#b45309", textTransform: "uppercase" }}>
                                                                                        🔄 Past & AI Triage Follow-ups ({pastCount})
                                                                                    </span>
                                                                                </div>
                                                                                <span style={{ fontSize: "12px", color: "#94a3b8", fontWeight: 500 }}>Cardiology Triage History</span>
                                                                            </div>
                                                                            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                                                                                {past.map((pa) => renderAptCard(pa, false))}
                                                                            </div>
                                                                        </div>
                                                                    )}

                                                                    {listToShow.length === 0 && (
                                                                        <div style={{ padding: "20px", textAlign: "center", color: "#94a3b8", fontSize: "13px", background: "#f8fafc", borderRadius: "12px" }}>
                                                                            No appointments in this category.
                                                                        </div>
                                                                    )}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })()}
                                                    </div>

                                                    {/* Prescription / Medication Card */}
                                                    <div style={{ background: "#ffffff", borderRadius: "18px", border: "1px solid #e2e8f0", padding: "18px 20px", boxShadow: "0 4px 16px rgba(15, 23, 42, 0.03)" }}>
                                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "14px" }}>
                                                            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                                                                <div style={{ display: "flex", alignItems: "center", gap: "7px", fontSize: "15.5px", fontWeight: 800, color: "#0f172a" }}>
                                                                    <Pill size={18} color="#15803d" />
                                                                    <span>Prescription / Medication</span>
                                                                </div>
                                                                {hasRealAllergies && (
                                                                    <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "4px 11px", borderRadius: "999px", background: "#fee2e2", color: "#b91c1c", border: "1px solid #fecaca", fontSize: "11.5px", fontWeight: 800 }}>
                                                                        <AlertCircle size={13} color="#dc2626" />
                                                                        Allergy Alert: {patientAllergies} (Please avoid related medications)
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => openPrescriptionModalForApt(selectedApt)}
                                                                style={{ padding: "7px 14px", borderRadius: "999px", border: "1px solid #bbf7d0", background: "#f0fdf4", color: "#15803d", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}
                                                            >
                                                                + {rxData ? "Edit / Add Medicine" : "Add Medicine"}
                                                            </button>
                                                        </div>

                                                        {medList.length === 0 ? (
                                                            <div style={{ padding: "18px", borderRadius: "12px", background: "#f8fafc", border: "1px dashed #cbd5e1", textAlign: "center", color: "#64748b", fontSize: "13px" }}>
                                                                No prescription issued for this appointment yet. Click <strong>+ Add Medicine</strong> to prescribe.
                                                            </div>
                                                        ) : (
                                                            <div style={{ overflowX: "auto" }}>
                                                                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                                                                    <thead>
                                                                        <tr style={{ borderBottom: "1px solid #e2e8f0", color: "#64748b", textAlign: "left", fontSize: "11.5px" }}>
                                                                            <th style={{ padding: "8px 10px" }}>Medicine</th>
                                                                            <th style={{ padding: "8px 10px" }}>Dosage</th>
                                                                            <th style={{ padding: "8px 10px" }}>Frequency</th>
                                                                            <th style={{ padding: "8px 10px" }}>Duration</th>
                                                                            <th style={{ padding: "8px 10px" }}>Notes</th>
                                                                            <th style={{ padding: "8px 10px", textAlign: "right" }}>Actions</th>
                                                                        </tr>
                                                                    </thead>
                                                                    <tbody>
                                                                        {medList.map((med, mIdx) => {
                                                                            const medConflict = getAllergyConflicts(patientAllergies, med).length > 0;
                                                                            return (
                                                                                <tr key={mIdx} style={{ borderBottom: "1px solid #f1f5f9", background: medConflict ? "#fef2f2" : "transparent" }}>
                                                                                    <td style={{ padding: "10px", fontWeight: 700, color: medConflict ? "#dc2626" : "#0f172a" }}>
                                                                                        <div style={{ display: "inline-flex", alignItems: "center", gap: "7px" }}>
                                                                                            {medConflict && <AlertCircle size={14} color="#dc2626" />}
                                                                                            <span>{med}</span>
                                                                                            {medConflict && (
                                                                                                <span style={{ fontSize: "10.5px", fontWeight: 800, padding: "2px 7px", borderRadius: "999px", background: "#fee2e2", color: "#b91c1c" }}>Allergy</span>
                                                                                            )}
                                                                                        </div>
                                                                                    </td>
                                                                                    <td style={{ padding: "10px", color: "#334155" }}>{rxData?.dosage || "As directed"}</td>
                                                                                    <td style={{ padding: "10px", color: "#334155" }}>{rxData?.frequency || "Twice daily"}</td>
                                                                                    <td style={{ padding: "10px", color: "#334155" }}>
                                                                                        {rxData?.startDate && rxData?.endDate
                                                                                            ? `${Math.max(1, Math.round((new Date(rxData.endDate) - new Date(rxData.startDate)) / 86400000) + 1)} days`
                                                                                            : "5 days"}
                                                                                    </td>
                                                                                    <td style={{ padding: "10px", color: "#475569" }}>{rxData?.dosageInstructions || "—"}</td>
                                                                                    <td style={{ padding: "10px", textAlign: "right" }}>
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => openPrescriptionModalForApt(selectedApt)}
                                                                                            style={{ background: "none", border: "none", cursor: "pointer", color: "#475569" }}
                                                                                            title="Edit Prescription"
                                                                                        >
                                                                                            <Edit3 size={14} />
                                                                                        </button>
                                                                                    </td>
                                                                                </tr>
                                                                            );
                                                                        })}
                                                                    </tbody>
                                                                </table>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Nurse Assignment (Only displayed when a Vital Alert is triggered; Ward Managed by Nurse) */}
                                                    {hasAbnormalVitals && (
                                                    <div style={{ background: "#ffffff", borderRadius: "18px", border: "1.5px solid #fecaca", padding: "20px 22px", boxShadow: "0 4px 16px rgba(15, 23, 42, 0.03)" }}>
                                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}>
                                                            <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 800, color: "#0f172a" }}>
                                                                <Users size={18} color="#dc2626" />
                                                                <span>Nurse Assignment (Vital Alert Triggered)</span>
                                                            </div>
                                                            <span style={{ fontSize: "12px", fontWeight: 600, color: "#047857", background: "#f0fdf4", padding: "4px 10px", borderRadius: "999px", border: "1px solid #bbf7d0" }}>
                                                                Ward &amp; Bed will be managed by the assigned nurse
                                                            </span>
                                                        </div>

                                                        <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                                                            <span style={{ fontSize: "13.5px", fontWeight: 600, color: "#475569" }}>
                                                                Assign to Nurse for monitoring:
                                                            </span>
                                                            <select
                                                                value={inlineNurseId}
                                                                onChange={(e) => setInlineNurseId(e.target.value)}
                                                                style={{ flex: 1, minWidth: "220px", padding: "10px 12px", borderRadius: "12px", border: "1px solid #cbd5e1", background: "#ffffff", fontSize: "14px", fontWeight: 600, color: "#0f172a" }}
                                                            >
                                                                <option value="">-- Choose Available Nurse --</option>
                                                                {availableNurses.map((n) => (
                                                                    <option key={n.id} value={n.id}>
                                                                        {n.capacityLabel || `Nurse ${n.name} (${n.department})`}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                            <button
                                                                type="button"
                                                                disabled={assigningInlineNurse || !inlineNurseId}
                                                                onClick={() => handleAssignInlineNurse(selectedApt, patientObj, latestVital)}
                                                                style={{
                                                                    display: "inline-flex", alignItems: "center", gap: "7px",
                                                                    padding: "11px 20px", borderRadius: "999px", border: "none",
                                                                    background: assigningInlineNurse || !inlineNurseId ? "#94a3b8" : "linear-gradient(135deg, #16a34a, #15803d)",
                                                                    color: "#ffffff", fontSize: "13.5px", fontWeight: 700,
                                                                    cursor: assigningInlineNurse || !inlineNurseId ? "not-allowed" : "pointer",
                                                                    boxShadow: "0 4px 12px rgba(21, 128, 61, 0.24)",
                                                                }}
                                                            >
                                                                <Send size={14} />
                                                                <span>{assigningInlineNurse ? "Assigning..." : "Assign Nurse"}</span>
                                                            </button>
                                                        </div>
                                                    </div>
                                                    )}
                                                </>
                                            )}

                                            {aptSubTab === "vitals" && (
                                                <div style={{ background: "#ffffff", borderRadius: "18px", border: "1px solid #e2e8f0", padding: "18px 20px" }}>
                                                    <h3 style={{ fontSize: "15.5px", fontWeight: 800, color: "#0f172a", marginBottom: "12px" }}>Recorded Vitals Trend ({patientVitalsLogs.length})</h3>
                                                    {patientVitalsLogs.length === 0 ? (
                                                        <div style={{ color: "#64748b", fontSize: "13px", padding: "20px 0" }}>No nurse vital logs recorded for this patient yet.</div>
                                                    ) : (
                                                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                                            {patientVitalsLogs.map((v, idx) => (
                                                                <div key={v.id || idx} style={{ padding: "12px 16px", borderRadius: "12px", background: "#f8fafc", border: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "10px", fontSize: "14px" }}>
                                                                    <div style={{ fontWeight: 700, color: "#0f172a" }}>
                                                                        BP: {v.bloodPressure || "—"} · HR: {v.heartRate || "—"} bpm · SpO₂: {(v.spO2 ?? v.spo2) || "—"}% · Temp: {v.temperature || "—"}°F
                                                                    </div>
                                                                    <div style={{ color: "#64748b" }}>{new Date(v.createdAt || v.recordedAt).toLocaleString()}</div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            {aptSubTab === "consultations" && (
                                                <div style={{ background: "#ffffff", borderRadius: "18px", border: "1px solid #e2e8f0", padding: "18px 20px" }}>
                                                    <h3 style={{ fontSize: "15.5px", fontWeight: 800, color: "#0f172a", marginBottom: "12px" }}>All Consultations for {pName} ({patientAllApts.length})</h3>
                                                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                                        {patientAllApts.map((ca) => (
                                                            <div key={ca.id} style={{ padding: "10px 14px", borderRadius: "12px", background: ca.id === selectedApt.id ? "#f0fdf4" : "#f8fafc", border: ca.id === selectedApt.id ? "1px solid #86efac" : "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", fontSize: "12.5px" }}>
                                                                <div>
                                                                    <strong>{ca.appointmentDate ? new Date(ca.appointmentDate).toLocaleDateString() : "Today"}</strong> · {ca.timeSlot || "09:00 AM"} — {ca.reason || ca.predictedDisease || "Consultation"}
                                                                </div>
                                                                <span style={{ fontWeight: 700, color: ca.status === "Attended" ? "#15803d" : "#475569" }}>{ca.status || "Scheduled"}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            {aptSubTab === "medications" && (
                                                <div style={{ background: "#ffffff", borderRadius: "18px", border: "1px solid #e2e8f0", padding: "18px 20px" }}>
                                                    <h3 style={{ fontSize: "15.5px", fontWeight: 800, color: "#0f172a", marginBottom: "12px" }}>Medication History</h3>
                                                    {patientAllApts.filter((a) => a.Prescription || (a.Prescriptions && a.Prescriptions[0])).length === 0 ? (
                                                        <div style={{ color: "#64748b", fontSize: "13px" }}>No prescriptions recorded for this patient.</div>
                                                    ) : (
                                                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                                            {patientAllApts.map((a) => {
                                                                const rx = a.Prescription || (a.Prescriptions && a.Prescriptions[0]);
                                                                if (!rx) return null;
                                                                return (
                                                                    <div key={a.id} style={{ padding: "10px 14px", borderRadius: "12px", background: "#f0fdf4", border: "1px solid #bbf7d0", fontSize: "12.5px" }}>
                                                                        <strong>{rx.medicines}</strong> ({rx.dosage || "As directed"}, {rx.frequency || "Daily"}) — {a.appointmentDate ? new Date(a.appointmentDate).toLocaleDateString() : ""}
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            {aptSubTab === "notes" && (
                                                <div style={{ background: "#ffffff", borderRadius: "18px", border: "1px solid #e2e8f0", padding: "18px 20px", fontSize: "13px", color: "#334155", display: "flex", flexDirection: "column", gap: "8px" }}>
                                                    <h3 style={{ fontSize: "15.5px", fontWeight: 800, color: "#0f172a", margin: 0 }}>Clinical Notes &amp; Medical History</h3>
                                                    <div><strong>Diagnosis:</strong> {patientObj?.diagnosis || "N/A"}</div>
                                                    <div><strong>Allergies:</strong> {patientAllergies || "None"}</div>
                                                    <div><strong>Medical History:</strong> {patientObj?.history || "No history recorded."}</div>
                                                    <div><strong>Health Summary:</strong> {patientObj?.healthSummary || "—"}</div>
                                                </div>
                                            )}
                                        </div>

                                        {/* RIGHT COLUMN: Quick Actions, Chat with Nurse, Patient Alerts & Tasks */}
                                        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                                            {/* Quick Actions */}
                                            <div style={{ background: "#ffffff", borderRadius: "18px", border: "1px solid #e2e8f0", padding: "16px", boxShadow: "0 4px 16px rgba(15, 23, 42, 0.03)" }}>
                                                <div style={{ display: "flex", alignItems: "center", gap: "7px", fontSize: "14.5px", fontWeight: 800, color: "#0f172a", marginBottom: "12px" }}>
                                                    <ClipboardList size={16} color="#15803d" />
                                                    <span>Quick Actions</span>
                                                </div>
                                                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "8px" }}>
                                                    <button
                                                        type="button"
                                                        disabled={isAttended}
                                                        onClick={() => handleMarkAppointmentStatus(selectedApt.id, "Attended")}
                                                        style={{
                                                            padding: "10px 6px", borderRadius: "12px", border: "1px solid #e2e8f0",
                                                            background: isAttended ? "#f1f5f9" : "#ffffff", color: "#0f172a",
                                                            display: "flex", flexDirection: "column", alignItems: "center", gap: "5px",
                                                            fontSize: "11px", fontWeight: 700, cursor: isAttended ? "not-allowed" : "pointer", textAlign: "center",
                                                        }}
                                                    >
                                                        <CheckCircle2 size={16} color="#15803d" />
                                                        <span>{isAttended ? "Attended" : "Mark Attended"}</span>
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => openPrescriptionModalForApt(selectedApt)}
                                                        style={{
                                                            padding: "10px 6px", borderRadius: "12px", border: "1px solid #bbf7d0",
                                                            background: "#ecfdf5", color: "#065f46",
                                                            display: "flex", flexDirection: "column", alignItems: "center", gap: "5px",
                                                            fontSize: "11px", fontWeight: 700, cursor: "pointer", textAlign: "center",
                                                        }}
                                                    >
                                                        <Pill size={16} color="#15803d" />
                                                        <span>Send Prescription</span>
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            if (latestPatientAlert) {
                                                                handleOpenAlertModal(latestPatientAlert);
                                                            } else if (patientObj) {
                                                                setSelectedPatient(patientObj);
                                                            }
                                                        }}
                                                        style={{
                                                            padding: "10px 6px", borderRadius: "12px", border: "1px solid #e2e8f0",
                                                            background: "#ffffff", color: "#0f172a",
                                                            display: "flex", flexDirection: "column", alignItems: "center", gap: "5px",
                                                            fontSize: "11px", fontWeight: 700, cursor: "pointer", textAlign: "center",
                                                        }}
                                                    >
                                                        <Edit3 size={16} color="#15803d" />
                                                        <span>Add Notes</span>
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => setAptSubTab("vitals")}
                                                        style={{
                                                            padding: "10px 6px", borderRadius: "12px", border: "1px solid #e2e8f0",
                                                            background: "#ffffff", color: "#0f172a",
                                                            display: "flex", flexDirection: "column", alignItems: "center", gap: "5px",
                                                            fontSize: "11px", fontWeight: 700, cursor: "pointer", textAlign: "center",
                                                        }}
                                                    >
                                                        <Activity size={16} color="#15803d" />
                                                        <span>View Vitals</span>
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Chat with Nurse Widget */}
                                            <div style={{ background: "#ffffff", borderRadius: "18px", border: "1px solid #e2e8f0", padding: "16px", boxShadow: "0 4px 16px rgba(15, 23, 42, 0.03)", display: "flex", flexDirection: "column", gap: "10px" }}>
                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                                    <div style={{ display: "flex", alignItems: "center", gap: "7px", fontSize: "14.5px", fontWeight: 800, color: "#0f172a" }}>
                                                        <MessageSquare size={16} color="#15803d" />
                                                        <span>Chat with Nurse</span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setActiveTab("critical-alerts");
                                                            if (latestPatientAlert) {
                                                                setExpandedAlertId(latestPatientAlert.id);
                                                                setSidePanelAlertId(latestPatientAlert.id);
                                                                setSidePanelOpen(true);
                                                            }
                                                        }}
                                                        style={{ fontSize: "11.5px", fontWeight: 700, color: "#15803d", background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "4px 10px", borderRadius: "999px", cursor: "pointer" }}
                                                    >
                                                        View Chat →
                                                    </button>
                                                </div>

                                                {!latestPatientAlert ? (
                                                    <div style={{ padding: "14px", borderRadius: "12px", background: "#f8fafc", color: "#64748b", fontSize: "12px", textAlign: "center" }}>
                                                        No active nurse alert thread for this patient yet. Assign a nurse below to start monitoring.
                                                    </div>
                                                ) : (
                                                    <>
                                                        <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "180px", overflowY: "auto" }}>
                                                            {aptSideMessages.length === 0 ? (
                                                                <div style={{ fontSize: "12px", color: "#64748b", padding: "8px 0" }}>
                                                                    Assigned Nurse: <strong>{latestPatientAlert.reportedByName || "Nurse"}</strong>. Click <strong>View Chat →</strong> or send a message below.
                                                                </div>
                                                            ) : (
                                                                aptSideMessages.slice(-4).map((m) => (
                                                                    <div key={m.id} style={{ padding: "8px 10px", borderRadius: "10px", background: m.senderRole === "doctor" ? "#ecfdf5" : "#f1f5f9", fontSize: "12px", color: "#0f172a" }}>
                                                                        <div style={{ fontWeight: 700, fontSize: "11px", color: "#475569" }}>{m.senderName}</div>
                                                                        <div>{m.message}</div>
                                                                    </div>
                                                                ))
                                                            )}
                                                        </div>
                                                        <form onSubmit={(e) => handleSendAptSideChat(e, latestPatientAlert.id)} style={{ display: "flex", gap: "6px" }}>
                                                            <input
                                                                type="text"
                                                                value={aptSideChatInput}
                                                                onChange={(e) => setAptSideChatInput(e.target.value)}
                                                                placeholder="Type a message..."
                                                                style={{ flex: 1, padding: "8px 10px", borderRadius: "10px", border: "1px solid #e2e8f0", background: "#f8fafc", fontSize: "12px" }}
                                                            />
                                                            <button
                                                                type="submit"
                                                                disabled={sendingAptSideChat || !aptSideChatInput.trim()}
                                                                style={{ width: "34px", height: "34px", borderRadius: "10px", border: "none", background: "#16a34a", color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
                                                            >
                                                                <Send size={14} />
                                                            </button>
                                                        </form>
                                                    </>
                                                )}
                                            </div>

                                            {/* Patient Alerts & Tasks */}
                                            <div style={{ background: "#ffffff", borderRadius: "18px", border: "1px solid #e2e8f0", padding: "16px", boxShadow: "0 4px 16px rgba(15, 23, 42, 0.03)", display: "flex", flexDirection: "column", gap: "10px" }}>
                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                                    <div style={{ display: "flex", alignItems: "center", gap: "7px", fontSize: "14.5px", fontWeight: 800, color: "#0f172a" }}>
                                                        <ShieldAlert size={16} color="#15803d" />
                                                        <span>Patient Alerts &amp; Tasks</span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => setActiveTab("critical-alerts")}
                                                        style={{ fontSize: "11.5px", fontWeight: 700, color: "#15803d", background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "4px 10px", borderRadius: "999px", cursor: "pointer" }}
                                                    >
                                                        View All →
                                                    </button>
                                                </div>

                                                {scanBreaches.length > 0 && (
                                                    <div style={{ padding: "10px 12px", borderRadius: "12px", background: "#fef2f2", border: "1px solid #fecaca", fontSize: "12px" }}>
                                                        <div style={{ fontWeight: 800, color: "#b91c1c" }}>
                                                            {scanBreaches[0].alertType || "Abnormal Vitals Alert"}
                                                        </div>
                                                        <div style={{ color: "#991b1b", marginTop: "2px" }}>
                                                            {abnormalReasons[0]}
                                                        </div>
                                                    </div>
                                                )}

                                                {patChecklist.length === 0 ? (
                                                    <div style={{ fontSize: "12px", color: "#64748b", padding: "6px 0" }}>
                                                        No active bedside tasks for this patient.
                                                    </div>
                                                ) : (
                                                    patChecklist.slice(0, 3).map((t, idx) => (
                                                        <div key={t.id || idx} style={{ padding: "8px 10px", borderRadius: "10px", background: "#f8fafc", border: "1px solid #e2e8f0", display: "flex", alignItems: "center", gap: "8px", fontSize: "12px" }}>
                                                            {t.completed ? <CheckCircle2 size={14} color="#16a34a" /> : <Clock size={14} color="#f59e0b" />}
                                                            <span style={{ fontWeight: 600, color: "#0f172a" }}>{t.task}</span>
                                                        </div>
                                                    ))
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })()}

                    {/* TAB: PATIENTS DIRECTORY */}
                    {activeTab === "patients" && (
                        <div className="panel-box">
                            <div className="panel-header">
                                <div className="panel-title-area">
                                    <div className="panel-icon-badge">
                                        <Users size={20} />
                                    </div>
                                    <div className="panel-title">Patient Records Directory ({filteredPatients.length})</div>
                                </div>
                            </div>

                            <div className="table-responsive">
                                <table className="custom-table">
                                    <thead>
                                        <tr>
                                            <th>Patient Name</th>
                                            <th>Age / Gender</th>
                                            <th>Room/Ward</th>
                                            <th>Clinical Diagnosis</th>
                                            <th>Health Flag</th>
                                            <th style={{ textAlign: "right" }}>Chart Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredPatients.map(p => (
                                            <tr key={p.id}>
                                                <td style={{ fontWeight: 800, color: "#0f172a" }}>{p.name}</td>
                                                <td>{p.age}y / {p.gender}</td>
                                                <td style={{ fontFamily: "monospace", fontSize: "13px" }}>{p.room || "Outpatient"}</td>
                                                <td style={{ color: "#475569" }}>{p.diagnosis || "N/A"}</td>
                                                <td>
                                                    {p.warnings && p.warnings !== "None" ? (
                                                        <span className="badge-pill badge-risk">Critical Warning</span>
                                                    ) : (
                                                        <span className="badge-pill badge-stable">Stable</span>
                                                    )}
                                                </td>
                                                <td style={{ textAlign: "right" }}>
                                                    <button
                                                        className="btn-sm-action btn-secondary"
                                                        onClick={() => setSelectedPatient(p)}
                                                    >
                                                        <Edit3 size={14} /> Edit Chart
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* TAB: REPORT DESK */}
                    {activeTab === "uploads" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                            <div className="panel-box">
                                <div className="panel-header">
                                    <div className="panel-title-area">
                                        <div className="panel-icon-badge" style={{ background: "#e0f2fe", color: "#0284c7" }}>
                                            <UploadCloud size={20} />
                                        </div>
                                        <div className="panel-title">Upload Patient Lab Report / Diagnostic Document</div>
                                    </div>
                                </div>

                                <form onSubmit={handleUploadReport} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                            <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Target Patient</label>
                                            <select
                                                required
                                                value={uploadForm.patientId}
                                                onChange={e => setUploadForm({ ...uploadForm, patientId: e.target.value })}
                                                style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                            >
                                                <option value="">-- Choose Patient --</option>
                                                {patients.map(p => (
                                                    <option key={p.id} value={p.id}>{p.name} ({p.diagnosis || "General"})</option>
                                                ))}
                                            </select>
                                        </div>

                                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                            <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Document Title / Symptoms</label>
                                            <input
                                                type="text"
                                                required
                                                value={uploadForm.name}
                                                onChange={e => setUploadForm({ ...uploadForm, name: e.target.value })}
                                                placeholder="e.g. Chest X-Ray / Routine Blood Panel"
                                                style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                            />
                                        </div>
                                    </div>

                                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                        <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Select PDF / Image File</label>
                                        <input
                                            id="doctor-report-file-input"
                                            type="file"
                                            required
                                            accept=".pdf,.png,.jpg,.jpeg"
                                            onChange={e => setUploadFile(e.target.files[0])}
                                            style={{ padding: "12px", border: "1px dashed #10b981", borderRadius: "12px", background: "#f0fdf4", outline: "none" }}
                                        />
                                    </div>

                                    <button
                                        type="submit"
                                        style={{ padding: "14px", background: "linear-gradient(135deg, #10b981, #059669)", border: "none", borderRadius: "12px", color: "#fff", fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 12px rgba(16,185,129,0.3)" }}
                                    >
                                        Upload Report & Run Triage Assessment
                                    </button>
                                </form>
                            </div>

                            <div className="panel-box">
                                <div className="panel-header">
                                    <div className="panel-title-area">
                                        <div className="panel-icon-badge" style={{ background: "#ecfdf5", color: "#059669" }}>
                                            <FileText size={20} />
                                        </div>
                                        <div className="panel-title">Uploaded Diagnostic Reports ({reports.length})</div>
                                    </div>
                                </div>

                                <div className="table-responsive">
                                    <table className="custom-table">
                                        <thead>
                                            <tr>
                                                <th>Document Title</th>
                                                <th>Patient Name</th>
                                                <th>Uploaded At</th>
                                                <th>Status</th>
                                                <th style={{ textAlign: "right" }}>Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {reports.length > 0 ? (
                                                reports.map(r => (
                                                    <tr key={r.id}>
                                                        <td style={{ fontWeight: 800, color: "#0f172a" }}>{r.name}</td>
                                                        <td>{r.patientName}</td>
                                                        <td style={{ fontSize: "13px", color: "#64748b" }}>{r.uploadedAt}</td>
                                                        <td>
                                                            <span className={`badge-pill badge-${r.status === 'Completed' ? 'approved' : 'pending'}`}>
                                                                {r.status}
                                                            </span>
                                                        </td>
                                                        <td style={{ textAlign: "right" }}>
                                                            <div style={{ display: "inline-flex", gap: "8px", alignItems: "center" }}>
                                                                <button
                                                                    type="button"
                                                                    className="btn-sm-action btn-approve"
                                                                    onClick={() => setActiveTab("ai-diagnostics")}
                                                                >
                                                                    <BrainCircuit size={14} /> AI Analysis
                                                                </button>
                                                                {r.documentUrl && (
                                                                    <a
                                                                        href={r.documentUrl.startsWith('http') ? r.documentUrl : `http://localhost:5000${r.documentUrl}`}
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                        className="btn-sm-action btn-secondary"
                                                                    >
                                                                        <ExternalLink size={14} /> View File
                                                                    </a>
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td colSpan={5} style={{ textAlign: "center", color: "#94a3b8", padding: "32px" }}>
                                                        No lab reports uploaded yet.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* TAB: AI DIAGNOSTICS DESK */}
                    {activeTab === "ai-diagnostics" && (
                        <div className="panel-box">
                            <div className="panel-header">
                                <div className="panel-title-area">
                                    <div className="panel-icon-badge" style={{ background: "#f3e8ff", color: "#8b5cf6" }}>
                                        <BrainCircuit size={20} />
                                    </div>
                                    <div className="panel-title">AI Diagnostics & Triage Decision Desk ({reports.length})</div>
                                </div>
                            </div>

                            <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                                {reports.length > 0 ? (
                                    reports.map(r => {
                                        const analysis = aiAnalysis[r.id] || {};
                                        return (
                                            <div key={r.id} style={{ padding: "24px", borderRadius: "18px", background: "#f8fafc", border: "1px solid #e2e8f0", display: "flex", flexDirection: "column", gap: "16px" }}>
                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                                                    <div>
                                                        <span style={{ fontSize: "12px", fontWeight: 700, color: "#8b5cf6", textTransform: "uppercase", letterSpacing: "0.06em" }}>Triage Assessment</span>
                                                        <h4 style={{ fontSize: "18px", fontWeight: 800, color: "#0f172a", marginTop: "2px" }}>{r.patientName} — {r.name}</h4>
                                                    </div>
                                                    <span className={`badge-pill badge-${analysis.status === 'Approved' ? 'approved' : analysis.status === 'Overridden' ? 'rejected' : 'pending'}`}>
                                                        {analysis.status || "Pending Approval"}
                                                    </span>
                                                </div>

                                                <div style={{ fontSize: "14px", color: "#334155", lineHeight: "1.6", background: "#ffffff", padding: "16px", borderRadius: "12px", border: "1px solid #f1f5f9" }}>
                                                    <strong>AI Summary & Recommendation:</strong> {analysis.summary || "AI analysis completed. Please review findings."}
                                                </div>

                                                <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
                                                    <button
                                                        className="btn-sm-action btn-approve"
                                                        onClick={() => handleApproveAI(r.id, "Doctor approved AI recommendation")}
                                                    >
                                                        <Check size={14} /> Approve AI Findings
                                                    </button>
                                                    <button
                                                        className="btn-sm-action btn-secondary"
                                                        onClick={() => {
                                                            setOverrideTarget(r);
                                                            setOverrideForm({
                                                                predictedDisease: analysis.predictedDisease || "",
                                                                doctorNotes: ""
                                                            });
                                                        }}
                                                    >
                                                        <X size={14} /> Override Assessment
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })
                                ) : (
                                    <div style={{ textAlign: "center", color: "#94a3b8", padding: "40px 0" }}>
                                        No AI diagnostic assessments available yet.
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* TAB: NURSE OBSERVATIONS */}
                    {activeTab === "nurse-logs" && (
                        <div className="panel-box">
                            <div className="panel-header" style={{ flexWrap: "wrap", gap: "10px" }}>
                                <div className="panel-title-area">
                                    <div className="panel-icon-badge" style={{ background: "#fee2e2", color: "#ef4444" }}>
                                        <ClipboardList size={20} />
                                    </div>
                                    <div className="panel-title">Nurse Observations &amp; Clinical Vitals Telemetry ({nurseLogs.length})</div>
                                </div>
                                <button className="btn-sm-action btn-secondary" onClick={() => setActiveTab("critical-alerts")}>
                                    <ShieldAlert size={13} /> Open Critical Alerts ({activeCriticalAlertsCount} Active)
                                </button>
                            </div>

                            <div style={{ marginBottom: "16px", padding: "10px 14px", borderRadius: "12px", background: "#fffbeb", border: "1px solid #fde68a", fontSize: "12px", color: "#92400e", lineHeight: 1.5 }}>
                                <strong>Clinical Escalation Protocol:</strong> Abnormal vitals are flagged as <strong>Warning</strong> or <strong>Critical</strong>. Acknowledging confirms clinician receipt—record your clinical action and close as <strong>Resolved</strong> only once intervention is complete. Always follow hospital emergency procedures alongside software alerts.
                            </div>

                            <div className="table-responsive">
                                <table className="custom-table">
                                    <thead>
                                        <tr>
                                            <th>Patient Name</th>
                                            <th>Assigned Doctor</th>
                                            <th>Vitals Recorded</th>
                                            <th>Clinical Notes</th>
                                            <th>Logged By</th>
                                            <th>Date &amp; Time</th>
                                            <th>Escalation</th>
                                            <th style={{ textAlign: "right" }}>Doctor Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {nurseLogs.length > 0 ? (
                                            nurseLogs.map(log => {
                                                const linkedAlerts = [
                                                    ...(Array.isArray(log.linkedAlerts) ? log.linkedAlerts : []),
                                                    ...criticalPatientAlerts.filter((a) => a.vitalLogId != null && String(a.vitalLogId) === String(log.id)),
                                                    ...(log.linkedAlert ? [log.linkedAlert] : []),
                                                ].filter((alert, index, alerts) => alert?.id
                                                    && (alert.vitalLogId == null || String(alert.vitalLogId) === String(log.id))
                                                    && alerts.findIndex((item) => String(item.id) === String(alert.id)) === index);
                                                const activeLinkedAlerts = linkedAlerts.filter((alert) => alert.status !== "Resolved");
                                                const linkedAlert = getHighestNurseAlert(activeLinkedAlerts.length > 0 ? activeLinkedAlerts : linkedAlerts);
                                                const activeCriticalAlerts = activeLinkedAlerts.filter((alert) => alert.severity === "Critical");
                                                const activeWarningAlerts = activeLinkedAlerts.filter((alert) => alert.severity === "Warning");
                                                const logVitalClassifications = getLatestVitalClassifications(
                                                    log,
                                                    alertRules,
                                                    { id: log.patientId, age: linkedAlert?.Patient?.age }
                                                );
                                                const logMeasurementSeverity = logVitalClassifications.some((reading) => reading.severity === "Critical")
                                                    ? "Critical"
                                                    : logVitalClassifications.some((reading) => reading.severity === "Warning")
                                                        ? "Warning"
                                                        : logVitalClassifications.some((reading) => reading.severity === "Normal")
                                                            ? "Normal"
                                                            : null;
                                                const hasUnacknowledgedAlert = activeLinkedAlerts.some((alert) => alert.status === "Active");
                                                const hasAcknowledgedAlert = activeLinkedAlerts.some((alert) => alert.status === "Acknowledged" || alert.status === "Under Review");
                                                const rawAssignedDoctor =
                                                    log.assignedDoctorName ||
                                                    linkedAlert?.Doctor?.User?.name ||
                                                    null;
                                                const assignedDoctorDisplay = rawAssignedDoctor
                                                    ? `Dr. ${String(rawAssignedDoctor).replace(/^(Dr\.?\s*)+/i, "").trim()}`
                                                    : "Unassigned";
                                                const explicitWarning = String(log.escalationLevel || "").trim().toLowerCase() === "warning";
                                                const alertStatus = activeLinkedAlerts.some((alert) => alert.status === "Active")
                                                    ? "Active"
                                                    : hasAcknowledgedAlert ? "Acknowledged" : linkedAlert?.status || null;
                                                const isResolved = activeLinkedAlerts.length === 0
                                                    && (log.escalationStatus === "Resolved" || linkedAlerts.length > 0);
                                                const isAcknowledged = (!hasUnacknowledgedAlert && hasAcknowledgedAlert)
                                                    || (!activeLinkedAlerts.length && !isResolved && (
                                                        log.escalationStatus === "Acknowledged"
                                                        || log.escalationStatus === "Under Review"
                                                        || Boolean(log.reviewedAt)
                                                        || log.escalationStatus === "Reviewed"
                                                    ));
                                                const isReviewedNormal = !activeLinkedAlerts.length
                                                    && !isResolved
                                                    && isAcknowledged
                                                    && (Boolean(log.reviewedAt) || log.escalationStatus === "Reviewed");
                                                const level = logMeasurementSeverity || (
                                                    activeCriticalAlerts.length > 0
                                                        ? "Critical"
                                                        : activeWarningAlerts.length > 0 || explicitWarning ? "Warning" : "Normal"
                                                );
                                                const escBadgeStyle = level === "Critical"
                                                    ? { bg: "#fee2e2", color: "#b91c1c", border: "#fecaca" }
                                                    : level === "Warning"
                                                        ? { bg: "#fef3c7", color: "#92400e", border: "#fcd34d" }
                                                        : { bg: "#dcfce7", color: "#047857", border: "#a7f3d0" };
                                                const severityTextColor = level === "Critical"
                                                    ? "#b91c1c"
                                                    : level === "Warning" ? "#b45309" : "#047857";

                                                const structuredVitalValues = [
                                                    { key: "bloodPressure", label: "BP", value: log.bloodPressure, unit: "mmHg" },
                                                    { key: "heartRate", label: "HR", value: log.heartRate ?? log.pulseRate, unit: "bpm" },
                                                    { key: "respiratoryRate", label: "RR", value: log.respiratoryRate, unit: "/min" },
                                                    { key: "spO2", label: "SpO₂", value: log.spO2 ?? log.spo2, unit: "%" },
                                                    { key: "temperature", label: "Temp", value: log.temperature, unit: "°F" },
                                                ].filter((vital) => vital.value !== undefined && vital.value !== null && vital.value !== "");
                                                const vitalsText = log.vitals || log.vitalsNotes;
                                                const structuredVitalKeys = new Set(structuredVitalValues.map((vital) => vital.key));
                                                const parsedVitalValues = parseNurseVitalsText(vitalsText)
                                                    .filter((vital) => !vital.key || !structuredVitalKeys.has(vital.key))
                                                    .map((vital, index) => ({
                                                        ...vital,
                                                        key: vital.key || `text-${index}`,
                                                    }));
                                                const vitalValues = [...structuredVitalValues, ...parsedVitalValues];

                                                return (
                                                    <tr key={log.id} style={{ background: !isResolved && level === "Critical" ? "#fff5f5" : !isResolved && level === "Warning" ? "#fffbeb" : undefined }}>
                                                        <td style={{ fontWeight: 800, color: "#0f172a" }}>{log.patientName}</td>
                                                        <td style={{ fontSize: "13px", fontWeight: 700, color: rawAssignedDoctor ? "#065f46" : "#94a3b8" }}>
                                                            {assignedDoctorDisplay}
                                                        </td>
                                                        <td style={{ fontFamily: "monospace", fontSize: "13px", fontWeight: 700 }}>
                                                            {vitalValues.length > 0 ? (
                                                                <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 10px" }}>
                                                                    {vitalValues.map((vital) => {
                                                                        const severity = logVitalClassifications.find((reading) => reading.key === vital.key)?.severity;
                                                                        const color = severity === "Critical" ? "#b91c1c"
                                                                            : severity === "Warning" ? "#b45309"
                                                                                : severity === "Normal" ? "#047857" : "#334155";
                                                                        return (
                                                                            <span key={vital.key} style={{ color, whiteSpace: "nowrap" }}>
                                                                                {vital.text || `${vital.label}: ${vital.value} ${vital.unit}`}
                                                                            </span>
                                                                        );
                                                                    })}
                                                                </div>
                                                            ) : (
                                                                <span style={{ color: severityTextColor }}>{vitalsText || "Value unavailable"}</span>
                                                            )}
                                                        </td>
                                                        <td style={{ fontSize: "12.5px", color: "#475569", maxWidth: "240px" }}>
                                                            <div>{log.notes || "Routine ward round observation"}</div>
                                                            {(linkedAlert?.clinicalNotes || log.clinicalAction) && (
                                                                <div style={{ marginTop: "4px", fontSize: "11.5px", color: "#065f46", fontWeight: 600 }}>
                                                                    Action: {log.clinicalAction || linkedAlert.clinicalNotes}
                                                                </div>
                                                            )}
                                                        </td>
                                                        <td style={{ fontSize: "13px" }}>{log.loggedBy || "Staff Nurse"}</td>
                                                        <td style={{ fontSize: "12px", color: "#64748b" }}>{log.loggedAt || new Date(log.createdAt).toLocaleString()}</td>
                                                        <td>
                                                            <div style={{ display: "flex", flexDirection: "column", gap: "4px", alignItems: "flex-start" }}>
                                                                <span style={{ fontSize: "11.5px", fontWeight: 800, padding: "3px 10px", borderRadius: "999px", background: escBadgeStyle.bg, color: escBadgeStyle.color, border: `1px solid ${escBadgeStyle.border}` }}>
                                                                    {level}
                                                                </span>
                                                                {isResolved && <span style={{ fontSize: "11px", color: "#047857", fontWeight: 600 }}>Resolved alert</span>}
                                                                {!isResolved && isAcknowledged && (
                                                                    <span style={{ fontSize: "11px", fontWeight: 700, color: "#1d4ed8" }}>● {alertStatus || "Acknowledged"}</span>
                                                                )}
                                                                {isReviewedNormal && (
                                                                    <span style={{ fontSize: "11px", fontWeight: 600, color: "#047857" }}>
                                                                        Reviewed {log.reviewedAt ? `· ${new Date(log.reviewedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td style={{ textAlign: "right" }}>
                                                            {isResolved ? (
                                                                <div style={{ display: "inline-flex", gap: "6px", flexWrap: "wrap", justifyContent: "flex-end", alignItems: "center" }}>
                                                                    {linkedAlert && (
                                                                        <button
                                                                            className="btn-sm-action btn-secondary"
                                                                            onClick={() => handleOpenAlertModal(linkedAlert)}
                                                                            style={{ color: "#1d4ed8", borderColor: "#bfdbfe" }}
                                                                            title="Open clinical action, abnormal reading & vital history"
                                                                        >
                                                                            <Edit3 size={13} /> Clinical Action
                                                                        </button>
                                                                    )}
                                                                    <span style={{ fontSize: "12px", color: "#047857", fontWeight: 600 }}>Resolved</span>
                                                                </div>
                                                            ) : (
                                                                <div style={{ display: "inline-flex", gap: "6px", flexWrap: "wrap", justifyContent: "flex-end" }}>
                                                                    {activeCriticalAlerts.length > 0 && linkedAlert && (
                                                                        <button
                                                                            className="btn-sm-action btn-secondary"
                                                                            onClick={() => handleOpenAlertModal(linkedAlert)}
                                                                            style={{ color: "#1d4ed8", borderColor: "#bfdbfe" }}
                                                                            title="Open clinical action, abnormal reading & vital history"
                                                                        >
                                                                            <Edit3 size={13} /> Clinical Action
                                                                        </button>
                                                                    )}
                                                                    {!isAcknowledged && hasUnacknowledgedAlert && (
                                                                        <button
                                                                            className="btn-sm-action btn-approve"
                                                                            disabled={Boolean(alertActionBusy)}
                                                                            onClick={() => handleAcknowledgeCriticalAlert(activeLinkedAlerts.filter((alert) => alert.status === "Active").map((alert) => alert.id))}
                                                                        >
                                                                            <Check size={13} /> Acknowledge
                                                                        </button>
                                                                    )}
                                                                    {!activeCriticalAlerts.length && !hasUnacknowledgedAlert && isAcknowledged && (
                                                                        <span style={{ fontSize: "12px", color: "#047857", fontWeight: 600 }}>
                                                                            {isReviewedNormal ? "Reviewed" : "Acknowledged"}
                                                                        </span>
                                                                    )}
                                                                    {!activeLinkedAlerts.length && !isAcknowledged && !isReviewedNormal && (
                                                                        <button
                                                                            className="btn-sm-action btn-secondary"
                                                                            onClick={() => handleAcknowledgeEscalation(log.id)}
                                                                        >
                                                                            <Check size={13} /> Acknowledge
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        ) : (
                                            <tr>
                                                <td colSpan={8} style={{ textAlign: "center", color: "#94a3b8", padding: "32px" }}>
                                                    No nurse logs or vital observations recorded yet.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* TAB: PROFILE & SETTINGS */}
                    {activeTab === "profile" && (
                        <div className="panel-box">
                            <div className="panel-header">
                                <div className="panel-title-area">
                                    <div className="panel-icon-badge">
                                        <UserRound size={20} />
                                    </div>
                                    <div className="panel-title">Clinician Profile & Office Hours</div>
                                </div>
                            </div>

                            <form onSubmit={handleUpdateDoctorProfile} style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "600px" }}>
                                {/* Doctor Profile Picture Picker (Visible to Patients when Booking Appointments) */}
                                <div style={{ display: "flex", alignItems: "center", gap: "18px", flexWrap: "wrap", padding: "16px 18px", borderRadius: "16px", background: "#f0fdf4", border: "1.5px solid #a7f3d0" }}>
                                    <div style={{ width: "78px", height: "78px", borderRadius: "20px", background: "linear-gradient(135deg, #10b981, #059669)", color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: "24px", overflow: "hidden", flexShrink: 0, boxShadow: "0 8px 20px rgba(16,185,129,0.25)", border: "2px solid #ffffff" }}>
                                        {profileImagePreview ? (
                                            <img
                                                src={profileImagePreview}
                                                alt={profileForm.name || "Doctor"}
                                                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                                            />
                                        ) : (
                                            doctorProfile.initials || "DR"
                                        )}
                                    </div>

                                    <div style={{ flex: 1, minWidth: "220px", display: "flex", flexDirection: "column", gap: "8px" }}>
                                        <div>
                                            <div style={{ fontSize: "13.5px", fontWeight: 800, color: "#064e3b" }}>Doctor Profile Picture</div>
                                            <div style={{ fontSize: "12px", color: "#047857", marginTop: "2px" }}>
                                                Displayed to patients on Care Team cards &amp; the Appointment Booking window so they can easily recognize and book you.
                                            </div>
                                        </div>

                                        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                                            <label
                                                htmlFor="doctor-profile-image-input"
                                                style={{
                                                    display: "inline-flex",
                                                    alignItems: "center",
                                                    gap: "7px",
                                                    padding: "8px 14px",
                                                    borderRadius: "10px",
                                                    background: "linear-gradient(135deg, #10b981, #059669)",
                                                    color: "#ffffff",
                                                    fontSize: "12.5px",
                                                    fontWeight: 700,
                                                    cursor: "pointer",
                                                    boxShadow: "0 4px 10px rgba(16,185,129,0.22)",
                                                }}
                                            >
                                                <UploadCloud size={15} />
                                                <span>Select Picture from Computer</span>
                                                <input
                                                    id="doctor-profile-image-input"
                                                    type="file"
                                                    accept="image/*"
                                                    style={{ display: "none" }}
                                                    onChange={(e) => {
                                                        const file = e.target.files?.[0];
                                                        if (!file) return;
                                                        setProfileImageFile(file);
                                                        setRemoveProfileImage(false);
                                                        setProfileImagePreview(URL.createObjectURL(file));
                                                    }}
                                                />
                                            </label>

                                            {profileImagePreview && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setProfileImageFile(null);
                                                        setProfileImagePreview("");
                                                        setRemoveProfileImage(true);
                                                        setProfileForm((prev) => ({ ...prev, profileImageUrl: "" }));
                                                    }}
                                                    style={{
                                                        padding: "8px 12px",
                                                        borderRadius: "10px",
                                                        border: "1px solid #fca5a5",
                                                        background: "#fef2f2",
                                                        color: "#dc2626",
                                                        fontSize: "12px",
                                                        fontWeight: 700,
                                                        cursor: "pointer",
                                                    }}
                                                >
                                                    Remove Picture
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Doctor Name</label>
                                    <input
                                        type="text"
                                        required
                                        value={profileForm.name}
                                        onChange={e => setProfileForm({ ...profileForm, name: e.target.value })}
                                        style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                    />
                                </div>

                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Clinical Specialization</label>
                                    <input
                                        type="text"
                                        required
                                        value={profileForm.specialization}
                                        onChange={e => setProfileForm({ ...profileForm, specialization: e.target.value })}
                                        style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                    />
                                </div>

                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Medical License Number</label>
                                    <input
                                        type="text"
                                        required
                                        value={profileForm.licenseNumber}
                                        onChange={e => setProfileForm({ ...profileForm, licenseNumber: e.target.value })}
                                        style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px", fontFamily: "monospace" }}
                                    />
                                </div>

                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Consultation Hours & Days</label>
                                    <textarea
                                        rows={3}
                                        value={profileForm.availability}
                                        onChange={e => setProfileForm({ ...profileForm, availability: e.target.value })}
                                        style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                    />
                                </div>

                                <button
                                    type="submit"
                                    disabled={savingDoctorProfile}
                                    style={{ padding: "14px", background: "linear-gradient(135deg, #10b981, #059669)", border: "none", borderRadius: "12px", color: "#fff", fontWeight: 700, cursor: savingDoctorProfile ? "not-allowed" : "pointer", marginTop: "10px", boxShadow: "0 4px 12px rgba(16,185,129,0.3)" }}
                                >
                                    {savingDoctorProfile ? "Saving Profile..." : "Save Profile Changes"}
                                </button>
                            </form>
                        </div>
                    )}
                </div>
            </div>

            {/* Order Hospital Admission Modal */}
            {showAdmissionModal && (
                <div style={{
                    position: "fixed",
                    top: 0, left: 0, right: 0, bottom: 0,
                    background: "rgba(15, 23, 42, 0.6)",
                    backdropFilter: "blur(8px)",
                    display: "flex", justifyContent: "center", alignItems: "center",
                    zIndex: 1000
                }}>
                    <div style={{
                        background: "#ffffff",
                        borderRadius: "24px",
                        padding: "32px",
                        maxWidth: "520px",
                        width: "100%",
                        margin: "20px",
                        boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
                        border: "1px solid #e2e8f0"
                    }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                            <h3 style={{ fontSize: "20px", fontWeight: 800, color: "#064e3b" }}>Assign Patient to Nurse</h3>
                            <button onClick={() => setShowAdmissionModal(false)} style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer" }}><X size={20} /></button>
                        </div>
                        <form onSubmit={handleOrderAdmission} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Select Patient (From Database)</label>
                                {patients && patients.length > 0 ? (
                                    <select
                                        required
                                        value={admissionForm.patientId}
                                        onChange={e => {
                                            const selId = e.target.value;
                                            const selP = patients.find(p => String(p.id) === String(selId));
                                            setAdmissionForm({
                                                ...admissionForm,
                                                patientId: selId,
                                                patientName: selP?.name || ""
                                            });
                                        }}
                                        style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                    >
                                        <option value="">-- Choose Registered Patient --</option>
                                        {patients.map(p => (
                                            <option key={p.id} value={p.id}>
                                                {p.name} ({p.age}y - {p.gender} | Diagnosis: {p.diagnosis || "General"})
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <input
                                        type="text"
                                        required
                                        value={admissionForm.patientName}
                                        onChange={e => setAdmissionForm({ ...admissionForm, patientName: e.target.value })}
                                        placeholder="e.g. John Doe"
                                        style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                    />
                                )}
                            </div>

                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Select Assigned Nurse (From Database)</label>
                                <select
                                    required
                                    value={admissionForm.assignedNurseId}
                                    onChange={e => {
                                        const selected = availableNurses.find(n => n.id === e.target.value);
                                        setAdmissionForm({
                                            ...admissionForm,
                                            assignedNurseId: e.target.value,
                                            assignedNurseName: selected?.name || ""
                                        });
                                    }}
                                    style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                >
                                    <option value="">-- Choose Available Nurse (Max 2 Patients) --</option>
                                    {availableNurses.map(n => (
                                        <option key={n.id} value={n.id}>
                                            {n.capacityLabel || `Nurse ${n.name} (${n.department})`}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div style={{ padding: "10px 14px", borderRadius: "12px", background: "#f0fdf4", border: "1px solid #bbf7d0", fontSize: "12px", fontWeight: 600, color: "#065f46" }}>
                                Assigning the nurse is enough — the assigned nurse will manage Ward &amp; Bed allocation on the Ward Admissions desk.
                            </div>

                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Admission Reason & Directives</label>
                                <textarea
                                    rows={3}
                                    required
                                    value={admissionForm.admissionReason}
                                    onChange={e => setAdmissionForm({ ...admissionForm, admissionReason: e.target.value })}
                                    placeholder="Detail clinical rationale and instructions for the assigned nurse..."
                                    style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                />
                            </div>

                            <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "12px" }}>
                                <button type="button" onClick={() => setShowAdmissionModal(false)} disabled={orderingAdmission} style={{ padding: "10px 18px", background: "#f1f5f9", border: "none", borderRadius: "12px", fontWeight: 600, color: "#475569", cursor: orderingAdmission ? "not-allowed" : "pointer" }}>
                                    Cancel
                                </button>
                                <button type="submit" disabled={orderingAdmission} style={{ padding: "10px 20px", background: orderingAdmission ? "#94a3b8" : "#059669", border: "none", borderRadius: "12px", fontWeight: 700, color: "#ffffff", cursor: orderingAdmission ? "not-allowed" : "pointer", opacity: orderingAdmission ? 0.7 : 1, boxShadow: "0 4px 12px rgba(16,185,129,0.3)" }}>
                                    {orderingAdmission ? "Sending Order..." : "Send Order to Nurse"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Override AI Assessment Modal */}
            {overrideTarget && (
                <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(15, 23, 42, 0.6)", backdropFilter: "blur(8px)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000 }}>
                    <div style={{ background: "#ffffff", borderRadius: "24px", padding: "32px", maxWidth: "540px", width: "100%", margin: "20px", boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)", border: "1px solid #e2e8f0" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                            <div>
                                <h3 style={{ fontSize: "20px", fontWeight: 800, color: "#991b1b" }}>Override AI Assessment</h3>
                                <p style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                                    Patient: <strong>{overrideTarget.patientName}</strong> · Report: {overrideTarget.name}
                                </p>
                            </div>
                            <button onClick={() => setOverrideTarget(null)} style={{ background: "#f1f5f9", border: "none", width: "32px", height: "32px", borderRadius: "10px", color: "#64748b", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={18} /></button>
                        </div>

                        <form onSubmit={handleOverrideAI} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Revised Clinical Diagnosis (Optional)</label>
                                <input
                                    type="text"
                                    value={overrideForm.predictedDisease}
                                    onChange={(e) => setOverrideForm({ ...overrideForm, predictedDisease: e.target.value })}
                                    placeholder="e.g. Bronchial Asthma — Mild Persistent / Normal Exam"
                                    style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                />
                            </div>

                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Clinician Override Notes &amp; Revised Recommendation *</label>
                                <textarea
                                    required
                                    rows={4}
                                    value={overrideForm.doctorNotes}
                                    onChange={(e) => setOverrideForm({ ...overrideForm, doctorNotes: e.target.value })}
                                    placeholder="Enter your clinical assessment, reason for overriding AI findings, and updated care instructions..."
                                    style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                />
                            </div>

                            <div style={{ display: "flex", gap: "10px", marginTop: "6px" }}>
                                <button
                                    type="button"
                                    onClick={() => setOverrideTarget(null)}
                                    style={{ flex: 1, padding: "12px", background: "#f1f5f9", border: "none", borderRadius: "12px", color: "#475569", fontWeight: 700, cursor: "pointer" }}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={overrideSubmitting}
                                    style={{
                                        flex: 2,
                                        padding: "12px",
                                        background: overrideSubmitting ? "#94a3b8" : "linear-gradient(135deg, #ef4444, #dc2626)",
                                        border: "none",
                                        borderRadius: "12px",
                                        color: "#fff",
                                        fontWeight: 700,
                                        cursor: overrideSubmitting ? "not-allowed" : "pointer",
                                        boxShadow: "0 4px 12px rgba(239,68,68,0.28)"
                                    }}
                                >
                                    {overrideSubmitting ? "Saving Override..." : "Confirm Clinician Override"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Alert Vital History & Clinical Notes Modal */}
            {selectedAlertModal && (
                <div style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.6)", backdropFilter: "blur(8px)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1100, padding: "16px" }}>
                    <div style={{ background: "#ffffff", borderRadius: "24px", padding: "26px 30px", maxWidth: "660px", width: "100%", maxHeight: "90vh", overflowY: "auto", boxShadow: "0 25px 50px -12px rgba(0,0,0,0.25)", border: "1px solid #e2e8f0" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px" }}>
                            <div>
                                {(() => {
                                    const currentSeverity = getCurrentAlertSeverity(selectedAlertModal);
                                    const latestLog = selectedAlertModal.patientId == null
                                        ? null
                                        : latestNurseLogsByPatient.get(String(selectedAlertModal.patientId));
                                    const currentValue = getLatestNurseLogReading(selectedAlertModal.alertType, latestLog)
                                        || selectedAlertModal.recordedValue
                                        || "Value unavailable";
                                    return (
                                        <>
                                <div style={{ fontSize: "11.5px", fontWeight: 800, color: currentSeverity === "Critical" ? "#dc2626" : currentSeverity === "Warning" ? "#d97706" : "#15803d", textTransform: "uppercase" }}>
                                    {currentSeverity} Clinical Alert · {selectedAlertModal.status}
                                </div>
                                <h3 style={{ fontSize: "20px", fontWeight: 800, color: "#064e3b", marginTop: "2px" }}>
                                    {selectedAlertModal.Patient?.User?.name || "Patient"} — {getAlertDisplayTitle(selectedAlertModal.alertType, currentSeverity)}
                                </h3>
                                <p style={{ fontSize: "12.5px", color: "#475569", marginTop: "2px" }}>
                                    Ward: <strong>{selectedAlertModal.ward || "Outpatient"}</strong> · Latest Value: <strong>{currentValue}</strong>
                                </p>
                                {selectedAlertGroupIds.length > 1 && (
                                    <div style={{ fontSize: "12px", color: "#475569", marginTop: "8px", lineHeight: 1.5 }}>
                                        <strong>Findings from this observation:</strong>{" "}
                                        {criticalPatientAlerts
                                            .filter((alert) => selectedAlertGroupIds.includes(alert.id))
                                            .map((alert) => {
                                                const severity = getCurrentAlertSeverity(alert);
                                                const latest = alert.patientId == null
                                                    ? null
                                                    : latestNurseLogsByPatient.get(String(alert.patientId));
                                                return `${getAlertDisplayTitle(alert.alertType, severity)}: ${getLatestNurseLogReading(alert.alertType, latest) || alert.recordedValue || alert.message}`;
                                            })
                                            .join(" · ")}
                                    </div>
                                )}
                                        </>
                                    );
                                })()}
                            </div>
                            <button onClick={() => setSelectedAlertModal(null)} style={{ background: "#f1f5f9", border: "none", width: "32px", height: "32px", borderRadius: "10px", color: "#64748b", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                <X size={18} />
                            </button>
                        </div>

                        {/* Interim Bedside Medications & Care Checklist for Nurse (Until Doctor Arrives) */}
                        <div style={{ background: "#f0fdf4", border: "1.5px solid #a7f3d0", borderRadius: "16px", padding: "16px", marginBottom: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
                            <div>
                                <div style={{ fontSize: "12.5px", fontWeight: 800, color: "#065f46", display: "flex", alignItems: "center", gap: "6px" }}>
                                    <Pill size={15} /> Interim Medications &amp; Bedside Instructions for Nurse (Until Doctor Arrives)
                                </div>
                                <div style={{ fontSize: "11.5px", color: "#047857", marginTop: "2px" }}>
                                    Sent immediately to the assigned nurse&apos;s Critical Alerts desk with live check-off tracking.
                                </div>
                            </div>

                            {/* Add Interim Medication Row */}
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "11.5px", fontWeight: 700, color: "#064e3b" }}>1. Medications to Administer Immediately</label>
                                <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 0.9fr auto", gap: "8px" }}>
                                    <input
                                        type="text"
                                        value={interimMedName}
                                        onChange={(e) => setInterimMedName(e.target.value)}
                                        placeholder="Medicine (e.g. Aspirin, Oxygen)"
                                        style={{ padding: "8px 10px", borderRadius: "10px", border: "1px solid #86efac", fontSize: "12.5px", background: "#ffffff" }}
                                    />
                                    <input
                                        type="text"
                                        value={interimMedDosage}
                                        onChange={(e) => setInterimMedDosage(e.target.value)}
                                        placeholder="Dose (e.g. 300mg)"
                                        style={{ padding: "8px 10px", borderRadius: "10px", border: "1px solid #86efac", fontSize: "12.5px", background: "#ffffff" }}
                                    />
                                    <select
                                        value={interimMedRoute}
                                        onChange={(e) => setInterimMedRoute(e.target.value)}
                                        style={{ padding: "8px 8px", borderRadius: "10px", border: "1px solid #86efac", fontSize: "12px", background: "#ffffff" }}
                                    >
                                        <option value="Oral">Oral</option>
                                        <option value="IV">IV</option>
                                        <option value="IM">IM</option>
                                        <option value="Sublingual">Sublingual</option>
                                        <option value="Inhalation / O2">Inhalation / O2</option>
                                        <option value="Topical">Topical</option>
                                    </select>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (!interimMedName.trim()) return;
                                            setInterimMedsList((prev) => [
                                                ...prev,
                                                {
                                                    id: `med-${Date.now()}-${prev.length}`,
                                                    name: interimMedName.trim(),
                                                    dosage: interimMedDosage.trim(),
                                                    route: interimMedRoute,
                                                    given: false,
                                                },
                                            ]);
                                            setInterimMedName("");
                                            setInterimMedDosage("");
                                        }}
                                        style={{ padding: "8px 12px", borderRadius: "10px", border: "none", background: "#059669", color: "#ffffff", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}
                                    >
                                        + Add
                                    </button>
                                </div>

                                {interimMedsList.length > 0 && (
                                    <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "4px" }}>
                                        {interimMedsList.map((m) => (
                                            <div key={m.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", padding: "8px 10px", borderRadius: "10px", background: "#ffffff", border: m.given ? "1px solid #34d399" : "1px solid #cbd5e1", fontSize: "12.5px" }}>
                                                <div>
                                                    <strong style={{ color: "#0f172a" }}>{m.name}</strong>
                                                    {m.dosage ? ` · ${m.dosage}` : ""}
                                                    {m.route ? ` (${m.route})` : ""}
                                                    {m.given && (
                                                        <span style={{ marginLeft: "8px", fontSize: "11px", fontWeight: 700, color: "#047857", background: "#dcfce7", padding: "2px 8px", borderRadius: "999px" }}>
                                                            ✓ Given by {m.givenBy} ({m.givenAt ? new Date(m.givenAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""})
                                                        </span>
                                                    )}
                                                </div>
                                                {!m.given && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setInterimMedsList((prev) => prev.filter((item) => item.id !== m.id))}
                                                        style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", padding: "2px" }}
                                                        title="Remove medication"
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Bedside Checks & Care Tasks Checklist */}
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "11.5px", fontWeight: 700, color: "#064e3b" }}>2. Things to Do &amp; Check While Doctor Is Coming</label>
                                <div style={{ display: "flex", gap: "8px" }}>
                                    <input
                                        type="text"
                                        value={interimTaskInput}
                                        onChange={(e) => setInterimTaskInput(e.target.value)}
                                        placeholder="e.g. Check pulse rate & SpO2 every 5 minutes, keep patient calm..."
                                        style={{ flex: 1, padding: "8px 10px", borderRadius: "10px", border: "1px solid #86efac", fontSize: "12.5px", background: "#ffffff" }}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (!interimTaskInput.trim()) return;
                                            setInterimTasksList((prev) => [
                                                ...prev,
                                                { id: `chk-${Date.now()}-${prev.length}`, task: interimTaskInput.trim(), completed: false },
                                            ]);
                                            setInterimTaskInput("");
                                        }}
                                        style={{ padding: "8px 12px", borderRadius: "10px", border: "none", background: "#059669", color: "#ffffff", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}
                                    >
                                        + Add Task
                                    </button>
                                </div>

                                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "2px" }}>
                                    {[
                                        "Monitor pulse & SpO2 every 5 mins",
                                        "Recheck BP in 10 mins",
                                        "Prepare 12-lead ECG",
                                        "Establish IV access line",
                                        "Keep patient calm & semi-upright",
                                        "Give supplemental O2 if SpO2 < 94%",
                                    ].map((preset) => {
                                        const isAdded = interimTasksList.some((t) => t.task.toLowerCase() === preset.toLowerCase());
                                        return (
                                            <button
                                                key={preset}
                                                type="button"
                                                onClick={() => {
                                                    if (isAdded) {
                                                        setInterimTasksList((prev) => prev.filter((t) => t.task.toLowerCase() !== preset.toLowerCase()));
                                                    } else {
                                                        setInterimTasksList((prev) => [...prev, { id: `chk-${Date.now()}-${prev.length}`, task: preset, completed: false }]);
                                                    }
                                                }}
                                                style={{
                                                    padding: "4px 9px",
                                                    borderRadius: "999px",
                                                    fontSize: "11px",
                                                    fontWeight: 700,
                                                    background: isAdded ? "#dcfce7" : "#ffffff",
                                                    color: "#065f46",
                                                    border: isAdded ? "1px solid #34d399" : "1px solid #bbf7d0",
                                                    cursor: "pointer",
                                                }}
                                            >
                                                {isAdded ? "×" : "+"} {preset}
                                            </button>
                                        );
                                    })}
                                </div>

                                {interimTasksList.length > 0 && (
                                    <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "4px" }}>
                                        {interimTasksList.map((c) => (
                                            <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", padding: "8px 10px", borderRadius: "10px", background: "#ffffff", border: c.completed ? "1px solid #34d399" : "1px solid #cbd5e1", fontSize: "12.5px" }}>
                                                <div style={{ color: c.completed ? "#065f46" : "#0f172a" }}>
                                                    <span>{c.completed ? "☑ " : "☐ "}{c.task}</span>
                                                    {c.completed && (
                                                        <span style={{ marginLeft: "8px", fontSize: "11px", fontWeight: 700, color: "#047857", background: "#dcfce7", padding: "2px 8px", borderRadius: "999px" }}>
                                                            ✓ Done by {c.completedBy} ({c.completedAt ? new Date(c.completedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""})
                                                        </span>
                                                    )}
                                                </div>
                                                {!c.completed && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setInterimTasksList((prev) => prev.filter((item) => item.id !== c.id))}
                                                        style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", padding: "2px" }}
                                                        title="Remove task"
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Doctor ETA / Interim Guidance Note */}
                            <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                                <label style={{ fontSize: "11.5px", fontWeight: 700, color: "#064e3b" }}>3. Doctor ETA / Bedside Guidance Note</label>
                                <input
                                    type="text"
                                    value={interimEtaNote}
                                    onChange={(e) => setInterimEtaNote(e.target.value)}
                                    placeholder="e.g. Arriving at Ward B in 10 minutes — keep ECG & crash cart nearby."
                                    style={{ padding: "8px 10px", borderRadius: "10px", border: "1px solid #86efac", fontSize: "12.5px", background: "#ffffff" }}
                                />
                            </div>

                            <button
                                type="button"
                                disabled={savingInterimOrders}
                                onClick={() => handleSaveInterimOrders(selectedAlertModal.id)}
                                style={{
                                    padding: "10px 16px",
                                    borderRadius: "10px",
                                    border: "none",
                                    background: savingInterimOrders ? "#94a3b8" : "linear-gradient(135deg, #10b981, #059669)",
                                    color: "#ffffff",
                                    fontWeight: 700,
                                    fontSize: "13px",
                                    cursor: savingInterimOrders ? "not-allowed" : "pointer",
                                    alignSelf: "flex-start",
                                }}
                            >
                                {savingInterimOrders ? "Sending Orders..." : "Send Interim Medications & Checklist to Nurse"}
                            </button>
                            {selectedAlertModal.interimOrders?.verifiedBy && (
                                <div style={{ fontSize: "12px", fontWeight: 700, color: "#15803d", background: "#dcfce7", border: "1px solid #86efac", borderRadius: "10px", padding: "8px 12px" }}>
                                    ✓ Completed tasks verified by {selectedAlertModal.interimOrders.verifiedBy}
                                    {selectedAlertModal.interimOrders.verifiedAt ? ` at ${new Date(selectedAlertModal.interimOrders.verifiedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}
                                </div>
                            )}
                        </div>

                        {/* Add Clinical Note + Lifecycle Actions */}
                        <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "14px", padding: "14px", marginBottom: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                            <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>Add Clinical Notes / Action Taken</label>
                            <textarea
                                rows={2}
                                value={alertClinicalNoteInput}
                                onChange={(e) => setAlertClinicalNoteInput(e.target.value)}
                                placeholder="Enter clinical evaluation, intervention, or follow-up plan..."
                                style={{ padding: "10px 12px", borderRadius: "10px", border: "1px solid #cbd5e1", fontSize: "13px", outline: "none" }}
                            />
                            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                                <button className="btn-sm-action btn-secondary" disabled={Boolean(alertActionBusy)} onClick={() => handleAddDoctorAlertNote(selectedAlertModal.id)}>
                                    Save Clinical Note
                                </button>
                                {selectedAlertModal.status === "Active" && (
                                    <button className="btn-sm-action btn-approve" disabled={Boolean(alertActionBusy)} onClick={() => handleAcknowledgeCriticalAlert(selectedAlertGroupIds.length ? selectedAlertGroupIds : [selectedAlertModal.id])}>
                                        <Check size={13} /> Acknowledge Alert
                                    </button>
                                )}
                                {selectedAlertModal.status !== "Resolved" && (
                                    <button className="btn-sm-action btn-approve" disabled={Boolean(alertActionBusy)} onClick={() => handleUpdateCriticalAlertStatus(selectedAlertGroupIds.length ? selectedAlertGroupIds : [selectedAlertModal.id], "Resolved")}>
                                        Mark as Resolved
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Care Team Chat with Bedside Nurse */}
                        <div style={{ background: "#ffffff", border: "1px solid #d5e8e1", borderRadius: "16px", padding: "16px", marginBottom: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                    <MessageSquare size={16} color="#059669" />
                                    <strong style={{ fontSize: "13.5px", color: "#064e3b" }}>Care Team Chat (Bedside Nurse)</strong>
                                </div>
                                <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "3px 10px", borderRadius: "999px", background: "#e8f5e9", color: "#15803d", fontSize: "11px", fontWeight: 700 }}>
                                    <ShieldCheck size={12} />
                                    <span>Secure Chat</span>
                                </span>
                            </div>

                            <div style={{ maxHeight: "170px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "8px", padding: "4px 2px" }}>
                                {loadingDocChat ? (
                                    <div style={{ fontSize: "12.5px", color: "#64748b", textAlign: "center", padding: "12px" }}>Loading messages...</div>
                                ) : docCareTeamMessages.length === 0 ? (
                                    <div style={{ fontSize: "12.5px", color: "#64748b", textAlign: "center", padding: "12px", background: "#f8fafc", borderRadius: "10px" }}>
                                        No messages from the bedside nurse yet.
                                    </div>
                                ) : (
                                    docCareTeamMessages.map((msg) => {
                                        const isDocMsg = msg.senderRole === "doctor";
                                        return (
                                            <div key={msg.id} style={{ display: "flex", justifyContent: isDocMsg ? "flex-end" : "flex-start" }}>
                                                <div style={{ maxWidth: "80%", padding: "8px 12px", borderRadius: "12px", background: isDocMsg ? "#dcfce7" : "#f1f5f9", color: "#0f172a", fontSize: "12.5px" }}>
                                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "2px" }}>
                                                        <span style={{ fontSize: "10.5px", fontWeight: 700, color: "#065f46" }}>{msg.senderName}</span>
                                                        {msg.requiresAction && (
                                                            <span style={{
                                                                fontSize: "10px",
                                                                fontWeight: 800,
                                                                padding: "2px 7px",
                                                                borderRadius: "999px",
                                                                background: msg.taskStatus === "Verified" ? "#bbf7d0" : "#fef3c7",
                                                                color: msg.taskStatus === "Verified" ? "#15803d" : "#b45309",
                                                            }}>
                                                                {msg.taskStatus === "Verified"
                                                                    ? `✓ Verified by ${msg.verifiedBy || "Nurse"}`
                                                                    : "⏳ Pending Nurse Verification"}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div>{msg.message}</div>
                                                    <div style={{ fontSize: "10px", color: "#64748b", marginTop: "3px", textAlign: isDocMsg ? "right" : "left" }}>
                                                        {msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>

                            <form onSubmit={handleSendDocCareTeamMessage} style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "11.5px", fontWeight: 700, color: "#065f46", cursor: "pointer" }}>
                                    <input
                                        type="checkbox"
                                        checked={docChatRequiresAction}
                                        onChange={(e) => setDocChatRequiresAction(e.target.checked)}
                                    />
                                    <span>Send as Nurse Task (requires nurse verification when completed)</span>
                                </label>
                                <div style={{ display: "flex", gap: "8px" }}>
                                    <input
                                        type="text"
                                        value={docChatInput}
                                        onChange={(e) => setDocChatInput(e.target.value)}
                                        placeholder={docChatRequiresAction ? "Enter nurse task instruction (e.g. Notify doctor if HR > 210 bpm)..." : "Reply to bedside nurse..."}
                                        style={{ flex: 1, padding: "9px 12px", borderRadius: "10px", border: "1px solid #cbd5e1", fontSize: "13px", outline: "none" }}
                                    />
                                    <button
                                        type="submit"
                                        disabled={sendingDocChat || !docChatInput.trim()}
                                        style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "9px 16px", borderRadius: "10px", border: "none", background: sendingDocChat || !docChatInput.trim() ? "#94a3b8" : "#059669", color: "#ffffff", fontWeight: 700, fontSize: "12.5px", cursor: sendingDocChat || !docChatInput.trim() ? "not-allowed" : "pointer" }}
                                    >
                                        <Send size={13} />
                                        <span>{sendingDocChat ? "..." : "Send"}</span>
                                    </button>
                                </div>
                            </form>
                        </div>

                        {/* Recent Patient Vitals History */}
                        <div style={{ marginBottom: "16px" }}>
                            <div style={{ fontSize: "12.5px", fontWeight: 800, color: "#064e3b", marginBottom: "8px" }}>Recent Patient Vital Signs History</div>
                            {loadingAlertHistory ? (
                                <div style={{ fontSize: "13px", color: "#64748b", padding: "12px" }}>Loading vital history...</div>
                            ) : alertVitalsHistory.length === 0 ? (
                                <div style={{ fontSize: "13px", color: "#64748b", padding: "12px", background: "#f8fafc", borderRadius: "10px" }}>No prior vitals logs available.</div>
                            ) : (
                                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                    {alertVitalsHistory.slice(0, 6).map((vl) => (
                                        <div key={vl.id} style={{ padding: "10px 12px", borderRadius: "10px", background: vl.escalated ? "#fff5f5" : "#f8fafc", border: vl.escalated ? "1px solid #fecaca" : "1px solid #e2e8f0", fontSize: "12.5px" }}>
                                            <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                                                <strong style={{ color: "#0f172a" }}>{vl.vitals}</strong>
                                                <span style={{ color: "#64748b", fontSize: "11.5px" }}>{vl.loggedAt || new Date(vl.createdAt).toLocaleString()}</span>
                                            </div>
                                            <div style={{ color: "#475569", marginTop: "3px" }}>Logged by {vl.loggedBy} · {vl.notes}</div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Audit Trail History */}
                        {Array.isArray(selectedAlertModal.statusHistory) && selectedAlertModal.statusHistory.length > 0 && (
                            <div>
                                <div style={{ fontSize: "12.5px", fontWeight: 800, color: "#064e3b", marginBottom: "8px" }}>Alert Lifecycle Audit Trail</div>
                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    {selectedAlertModal.statusHistory.map((h, i) => (
                                        <div key={i} style={{ padding: "8px 12px", borderRadius: "10px", background: "#f8fafc", border: "1px solid #e2e8f0", fontSize: "12px", display: "flex", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                                            <div>
                                                <strong>{h.action || h.status}</strong> by {h.userName || "System"}{h.notes ? ` — "${h.notes}"` : ""}
                                            </div>
                                            <span style={{ color: "#64748b" }}>{h.timestamp ? new Date(h.timestamp).toLocaleString() : ""}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Write Prescription Modal */}
            {showPrescriptionModal && prescTargetApt && (
                <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(15, 23, 42, 0.6)", backdropFilter: "blur(8px)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000, padding: "16px" }}>
                    <div style={{ background: "#ffffff", borderRadius: "24px", padding: "28px 32px", maxWidth: "600px", width: "100%", maxHeight: "92vh", overflowY: "auto", boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)", border: "1px solid #e2e8f0" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
                            <div>
                                <h3 style={{ fontSize: "20px", fontWeight: 800, color: "#064e3b" }}>Digital Prescription</h3>
                                <p style={{ fontSize: "12px", color: "#059669", marginTop: "2px" }}>
                                    Issuing for: <strong>{prescTargetApt.Patient?.User?.name || "Patient"}</strong>
                                    {prescPatientPhone ? ` (${prescPatientPhone})` : ""} · Automated SMS &amp; Reminders (Asia/Colombo)
                                </p>
                            </div>
                            <button onClick={() => setShowPrescriptionModal(false)} style={{ background: "#f1f5f9", border: "none", width: "32px", height: "32px", borderRadius: "10px", color: "#64748b", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={18} /></button>
                        </div>

                        <form onSubmit={handleWritePrescription} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px", background: "#f0fdf4", border: "1px solid #a7f3d0", borderRadius: "12px", padding: "10px 12px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 700, color: "#065f46", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "6px" }}>
                                    <span>📱 Patient Mobile Number (SMS Alert Recipient)</span>
                                    <span style={{ fontSize: "11px", fontWeight: 600, color: "#047857" }}>
                                        Sends medicine, dosage, date range &amp; times via SMS
                                    </span>
                                </label>
                                <input
                                    type="tel"
                                    value={prescPatientPhone}
                                    onChange={(e) => setPrescPatientPhone(e.target.value)}
                                    placeholder="e.g. 0776290796 or +94776290796"
                                    style={{ padding: "9px 12px", border: "1.5px solid #86efac", borderRadius: "10px", outline: "none", fontSize: "13.5px", background: "#ffffff", color: "#022c22", fontWeight: 600 }}
                                />
                            </div>

                            <div style={{ display: "grid", gridTemplateColumns: "1.6fr 1fr", gap: "12px" }}>
                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Medication Name(s) (Comma-separated)</label>
                                    <input
                                        required
                                        value={prescMedicines}
                                        onChange={(e) => setPrescMedicines(e.target.value)}
                                        placeholder="e.g. Amoxicillin, Paracetamol"
                                        style={{ padding: "11px 12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "13.5px" }}
                                    />
                                </div>

                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Dosage</label>
                                    <input
                                        value={prescDosage}
                                        onChange={(e) => setPrescDosage(e.target.value)}
                                        placeholder="e.g. 500mg / 1 tablet"
                                        style={{ padding: "11px 12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "13.5px" }}
                                    />
                                </div>
                            </div>

                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px" }}>
                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Frequency</label>
                                    <select
                                        value={prescFrequency}
                                        onChange={(e) => {
                                            const freq = e.target.value;
                                            setPrescFrequency(freq);
                                            if (FREQUENCY_TIME_PRESETS[freq]) {
                                                setPrescReminderTimes(FREQUENCY_TIME_PRESETS[freq]);
                                            }
                                        }}
                                        style={{ padding: "11px 10px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "13px", background: "#ffffff" }}
                                    >
                                        <option value="Once daily">Once daily</option>
                                        <option value="Twice daily">Twice daily</option>
                                        <option value="Three times daily">Three times daily</option>
                                        <option value="Four times daily">Four times daily</option>
                                        <option value="At bedtime">At bedtime</option>
                                        <option value="Custom">Custom</option>
                                    </select>
                                </div>

                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Start Date</label>
                                    <input
                                        type="date"
                                        required
                                        min={(() => {
                                            const d = new Date();
                                            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
                                        })()}
                                        value={prescStartDate}
                                        onChange={(e) => {
                                            const nextStart = e.target.value;
                                            setPrescStartDate(nextStart);
                                            if (prescEndDate && nextStart && prescEndDate < nextStart) {
                                                setPrescEndDate(nextStart);
                                            }
                                        }}
                                        style={{ padding: "10px 10px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "13px" }}
                                    />
                                </div>

                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                        <span>End Date</span>
                                        {prescValidation.inclusiveDays > 0 && (
                                            <span style={{ fontSize: "11px", fontWeight: 700, color: "#047857" }}>
                                                {prescValidation.inclusiveDays}-day course
                                            </span>
                                        )}
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        min={prescStartDate}
                                        value={prescEndDate}
                                        onChange={(e) => setPrescEndDate(e.target.value)}
                                        style={{ padding: "10px 10px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "13px" }}
                                    />
                                </div>
                            </div>

                            {/* Automated Reminder Times Builder */}
                            <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "14px", padding: "12px 14px", display: "flex", flexDirection: "column", gap: "8px" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#065f46", display: "flex", alignItems: "center", gap: "6px" }}>
                                        <Bell size={14} /> Automated Reminder Times
                                        <span style={{ fontSize: "11px", fontWeight: 600, color: "#047857", background: "#dcfce7", padding: "2px 8px", borderRadius: "999px" }}>
                                            {prescValidation.requiredCount !== null
                                                ? `${prescReminderTimes.length} of ${prescValidation.requiredCount} required · Chronological`
                                                : `${prescReminderTimes.length} custom · Chronological`}
                                        </span>
                                    </label>
                                    {prescFrequency === "Custom" && (
                                        <button
                                            type="button"
                                            onClick={() => setPrescReminderTimes((prev) => sortTimesChronologically([...prev, "12:00"]))}
                                            style={{ padding: "4px 10px", borderRadius: "8px", border: "1px solid #86efac", background: "#ffffff", color: "#047857", fontSize: "11.5px", fontWeight: 700, cursor: "pointer" }}
                                        >
                                            + Add Time
                                        </button>
                                    )}
                                </div>
                                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                                    {prescReminderTimes.map((t, idx) => (
                                        <div key={idx} style={{ display: "inline-flex", alignItems: "center", gap: "4px", background: "#ffffff", border: "1px solid #a7f3d0", borderRadius: "10px", padding: "4px 8px" }}>
                                            <input
                                                type="time"
                                                value={t}
                                                onChange={(e) => {
                                                    const next = [...prescReminderTimes];
                                                    next[idx] = e.target.value;
                                                    setPrescReminderTimes(sortTimesChronologically(next));
                                                }}
                                                style={{ border: "none", outline: "none", fontSize: "13px", fontWeight: 600, color: "#064e3b" }}
                                            />
                                            {prescFrequency === "Custom" && prescReminderTimes.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setPrescReminderTimes((prev) => prev.filter((_, i) => i !== idx))}
                                                    style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", padding: "2px", display: "flex" }}
                                                    title="Remove reminder time"
                                                >
                                                    <X size={13} />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {prescTargetApt.Prescription && (
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "10px 14px" }}>
                                    <span style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Prescription Status (Deactivates reminders if Cancelled/Completed)</span>
                                    <select
                                        value={prescStatus}
                                        onChange={(e) => setPrescStatus(e.target.value)}
                                        style={{ padding: "6px 10px", border: "1px solid #cbd5e1", borderRadius: "8px", fontSize: "12.5px", fontWeight: 700, color: prescStatus === "Cancelled" ? "#dc2626" : "#047857", background: "#ffffff" }}
                                    >
                                        <option value="Issued">Active (Issued)</option>
                                        <option value="Completed">Completed</option>
                                        <option value="Cancelled">Cancelled</option>
                                    </select>
                                </div>
                            )}

                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Dosage &amp; Care Instructions (What the patient needs to follow)</label>
                                <textarea
                                    rows={3}
                                    value={prescDosageInstructions}
                                    onChange={(e) => setPrescDosageInstructions(e.target.value)}
                                    placeholder="e.g. Take 1 tablet 3 times daily after meals for 5 days. Drink plenty of water and get adequate rest."
                                    style={{ padding: "11px 12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "13.5px" }}
                                />
                                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "4px" }}>
                                    {[
                                        "3 times daily after meals",
                                        "Twice daily (morning & night)",
                                        "Complete full 5-day course",
                                        "Drink plenty of water & rest",
                                        "Avoid cold/oily foods"
                                    ].map((chip) => {
                                        const isSelected = prescDosageInstructions.toLowerCase().includes(chip.toLowerCase());
                                        const handleToggleChip = () => {
                                            setPrescDosageInstructions((prev) => {
                                                const parts = prev
                                                    .split(";")
                                                    .map((p) => p.trim())
                                                    .filter(Boolean);
                                                if (isSelected) {
                                                    const remaining = parts.filter(
                                                        (p) => p.toLowerCase() !== chip.toLowerCase()
                                                    );
                                                    // Also strip inline substring if user didn't use semicolons
                                                    if (remaining.length === parts.length) {
                                                        const escaped = chip.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
                                                        return prev
                                                            .replace(new RegExp(`\\s*;?\\s*${escaped}\\s*;?`, "gi"), "; ")
                                                            .replace(/^[\s;]+|[\s;]+$/g, "")
                                                            .replace(/;\s*;/g, ";");
                                                    }
                                                    return remaining.join("; ");
                                                }
                                                return [...parts, chip].join("; ");
                                            });
                                        };

                                        return (
                                            <button
                                                key={chip}
                                                type="button"
                                                onClick={handleToggleChip}
                                                title={isSelected ? `Remove "${chip}"` : `Add "${chip}"`}
                                                style={{
                                                    padding: "4px 10px",
                                                    borderRadius: "999px",
                                                    fontSize: "11.5px",
                                                    fontWeight: isSelected ? 700 : 600,
                                                    background: isSelected ? "#dcfce7" : "#f0fdf4",
                                                    color: isSelected ? "#065f46" : "#047857",
                                                    border: isSelected ? "1px solid #34d399" : "1px solid #bbf7d0",
                                                    cursor: "pointer",
                                                    display: "inline-flex",
                                                    alignItems: "center",
                                                    gap: "4px"
                                                }}
                                            >
                                                <span>{isSelected ? "×" : "+"}</span>
                                                <span>{chip}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Clinical Validation Feedback — shown only when wrong values or duplicate medicine are submitted */}
                            {prescShowValidation && (!prescValidation.valid || prescServerError) && (
                                <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "12px", padding: "12px 14px", display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <div style={{ fontSize: "12px", fontWeight: 800, color: "#991b1b" }}>
                                        Please fix the following issues before issuing:
                                    </div>
                                    {prescServerError && (
                                        <div style={{ fontSize: "12px", color: "#b91c1c", lineHeight: 1.4, fontWeight: 600 }}>
                                            • {prescServerError}
                                        </div>
                                    )}
                                    {prescValidation.errors.map((errMsg, i) => (
                                        <div key={i} style={{ fontSize: "12px", color: "#b91c1c", lineHeight: 1.4 }}>
                                            • {errMsg}
                                        </div>
                                    ))}
                                    {prescValidation.suggestedEndDate && (
                                        <button
                                            type="button"
                                            onClick={() => setPrescEndDate(prescValidation.suggestedEndDate)}
                                            style={{ alignSelf: "flex-start", marginTop: "4px", padding: "5px 10px", borderRadius: "8px", border: "1px solid #fca5a5", background: "#ffffff", color: "#991b1b", fontSize: "11.5px", fontWeight: 700, cursor: "pointer" }}
                                        >
                                            Fix End Date → {prescValidation.suggestedEndDate}
                                        </button>
                                    )}
                                </div>
                            )}

                            {(() => {
                                const matchedPat = patients.find((p) => p.id === prescTargetApt.patientId);
                                const patAllergies = matchedPat?.allergies || prescTargetApt.Patient?.allergies || "";
                                const allergyConflicts = getAllergyConflicts(patAllergies, prescMedicines);
                                return (
                                    <>
                                        {allergyConflicts.length > 0 && (
                                            <div style={{ background: "#fef2f2", border: "2px solid #dc2626", borderRadius: "12px", padding: "12px 14px", color: "#991b1b", fontSize: "12.5px", fontWeight: 700, display: "flex", alignItems: "flex-start", gap: "8px" }}>
                                                <ShieldAlert size={18} color="#dc2626" style={{ flexShrink: 0, marginTop: "1px" }} />
                                                <div>
                                                    <div style={{ fontWeight: 800, color: "#dc2626" }}>ALLERGY WARNING — PRESCRIPTION BLOCKED</div>
                                                    <div>
                                                        Patient is allergic to <strong>{allergyConflicts.map((c) => c.allergy).join(", ")}</strong>. Remove{" "}
                                                        <strong>{allergyConflicts.map((c) => c.medicine).join(", ")}</strong> to issue this prescription.
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                        <button
                                            type="submit"
                                            disabled={prescSubmitting || allergyConflicts.length > 0}
                                            style={{
                                                padding: "14px",
                                                background: allergyConflicts.length > 0
                                                    ? "#dc2626"
                                                    : prescSubmitting
                                                        ? "#94a3b8"
                                                        : "linear-gradient(135deg, #10b981, #059669)",
                                                border: "none",
                                                borderRadius: "12px",
                                                color: "#fff",
                                                fontWeight: 700,
                                                cursor: prescSubmitting || allergyConflicts.length > 0 ? "not-allowed" : "pointer",
                                                opacity: allergyConflicts.length > 0 ? 0.7 : 1,
                                                marginTop: "6px",
                                                boxShadow: allergyConflicts.length > 0 ? "none" : "0 4px 12px rgba(16,185,129,0.3)"
                                            }}
                                        >
                                            {allergyConflicts.length > 0
                                                ? "Blocked: Medicine Matches Patient Allergy"
                                                : prescSubmitting
                                                    ? "Issuing Prescription..."
                                                    : "Issue Prescription & Mark Attended"}
                                        </button>
                                    </>
                                );
                            })()}
                        </form>
                    </div>
                </div>
            )}

            {/* Patient Chart & History Modal (Edit Chart) */}
            {selectedPatient && (
                <div style={{
                    position: "fixed",
                    top: 0, left: 0, right: 0, bottom: 0,
                    background: "rgba(15, 23, 42, 0.6)",
                    backdropFilter: "blur(8px)",
                    display: "flex", justifyContent: "center", alignItems: "center",
                    zIndex: 1000
                }}>
                    <div style={{
                        background: "#ffffff",
                        borderRadius: "24px",
                        padding: "32px",
                        maxWidth: "840px",
                        width: "100%",
                        maxHeight: "90vh",
                        overflowY: "auto",
                        margin: "20px",
                        boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
                        border: "1px solid #e2e8f0",
                        display: "flex",
                        flexDirection: "column",
                        gap: "20px"
                    }}>
                        {/* Modal Header */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                            <div>
                                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                    <h3 style={{ fontSize: "22px", fontWeight: 800, color: "#064e3b" }}>
                                        {selectedPatient.name}
                                    </h3>
                                    <span className="badge-pill badge-stable" style={{ fontSize: "11.5px" }}>
                                        {selectedPatient.gender} · {selectedPatient.age}y
                                    </span>
                                </div>
                                <p style={{ fontSize: "13px", color: "#64748b", marginTop: "4px" }}>
                                    Room/Ward: <strong>{selectedPatient.room || "Outpatient"}</strong> · Diagnosis: <strong>{selectedPatient.diagnosis || "General Consult"}</strong>
                                </p>
                            </div>
                            <button
                                onClick={() => setSelectedPatient(null)}
                                style={{ background: "#f1f5f9", border: "none", width: "36px", height: "36px", borderRadius: "12px", color: "#64748b", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Privacy Scoped Banner */}
                        <div style={{
                            background: "linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)",
                            border: "1px solid #a7f3d0",
                            borderRadius: "14px",
                            padding: "12px 16px",
                            fontSize: "12.5px",
                            color: "#047857",
                            fontWeight: 700,
                            display: "flex",
                            alignItems: "center",
                            gap: "10px"
                        }}>
                            <ShieldAlert size={18} style={{ color: "#059669", flexShrink: 0 }} />
                            <span>Clinician Privacy Scoped: Showing old consultation dates & prescribed medications for <strong>{doctorProfile.name || "Attending Doctor"}</strong> only.</span>
                        </div>

                        {/* Modal Sub-Tabs */}
                        <div style={{ display: "flex", gap: "10px", borderBottom: "2px solid #f1f5f9", paddingBottom: "10px" }}>
                            <button
                                type="button"
                                onClick={() => setModalSubTab("history")}
                                style={{
                                    padding: "8px 18px",
                                    borderRadius: "12px",
                                    fontSize: "13.5px",
                                    fontWeight: 700,
                                    border: "none",
                                    cursor: "pointer",
                                    background: modalSubTab === "history" ? "#10b981" : "#f1f5f9",
                                    color: modalSubTab === "history" ? "#ffffff" : "#64748b",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    transition: "all 0.2s"
                                }}
                            >
                                <CalendarClock size={16} /> Past Consultations & Medications ({selectedPatientAppointments.length})
                            </button>

                            <button
                                type="button"
                                onClick={() => setModalSubTab("edit")}
                                style={{
                                    padding: "8px 18px",
                                    borderRadius: "12px",
                                    fontSize: "13.5px",
                                    fontWeight: 700,
                                    border: "none",
                                    cursor: "pointer",
                                    background: modalSubTab === "edit" ? "#10b981" : "#f1f5f9",
                                    color: modalSubTab === "edit" ? "#ffffff" : "#64748b",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    transition: "all 0.2s"
                                }}
                            >
                                <Edit3 size={16} /> Edit Chart Details
                            </button>
                        </div>

                        {/* SUB-TAB 1: PAST APPOINTMENTS & MEDICATIONS */}
                        {modalSubTab === "history" && (
                            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                                {selectedPatientAppointments.length > 0 ? (
                                    selectedPatientAppointments.map(apt => {
                                        const isAttended = apt.status === "Attended" || apt.status === "Completed";
                                        const rxData = apt.Prescription || (apt.Prescriptions && apt.Prescriptions[0]);
                                        const medItems = rxData?.Medications || [];

                                        return (
                                            <div
                                                key={apt.id}
                                                style={{
                                                    background: "#f8fafc",
                                                    border: "1px solid #e2e8f0",
                                                    borderRadius: "16px",
                                                    padding: "20px",
                                                    display: "flex",
                                                    flexDirection: "column",
                                                    gap: "12px"
                                                }}
                                            >
                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                                                    <div>
                                                        <div style={{ fontSize: "15px", fontWeight: 800, color: "#0f172a", display: "flex", alignItems: "center", gap: "8px" }}>
                                                            <CalendarClock size={16} style={{ color: "#10b981" }} />
                                                            Appointment Date: {apt.appointmentDate ? new Date(apt.appointmentDate).toLocaleDateString("en-US", { year: 'numeric', month: 'long', day: 'numeric' }) : "Consultation Date"}
                                                        </div>
                                                        <div style={{ fontSize: "12.5px", color: "#64748b", marginTop: "2px" }}>
                                                            Time Slot: <strong>{apt.timeSlot || "09:00 AM"}</strong> · Reason: <strong>{apt.reason || apt.notes || "General Consultation"}</strong>
                                                        </div>
                                                    </div>

                                                    <span className={`badge-pill badge-${isAttended ? 'approved' : apt.status === 'Scheduled' ? 'pending' : 'secondary'}`}>
                                                        {apt.status || "Scheduled"}
                                                    </span>
                                                </div>

                                                {/* Medications given on this appointment date */}
                                                <div style={{
                                                    background: rxData ? "#f0fdf4" : "#ffffff",
                                                    border: `1.5px dashed ${rxData ? "#a7f3d0" : "#cbd5e1"}`,
                                                    borderRadius: "12px",
                                                    padding: "14px",
                                                    display: "flex",
                                                    flexDirection: "column",
                                                    gap: "8px"
                                                }}>
                                                    <div style={{ fontSize: "12px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: rxData ? "#047857" : "#64748b", display: "flex", alignItems: "center", gap: "6px" }}>
                                                        <Pill size={15} /> Prescribed Medications on {apt.appointmentDate ? new Date(apt.appointmentDate).toLocaleDateString() : 'this Date'}
                                                    </div>

                                                    {rxData ? (
                                                        <>
                                                            <div style={{ fontSize: "14px", fontWeight: 700, color: "#064e3b" }}>
                                                                💊 {rxData.medicines}
                                                            </div>
                                                            {rxData.dosageInstructions && (
                                                                <div style={{ fontSize: "12.5px", color: "#047857", fontWeight: 600 }}>
                                                                    <strong>Dosage Instructions:</strong> {rxData.dosageInstructions}
                                                                </div>
                                                            )}
                                                            {medItems.length > 0 && (
                                                                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "4px" }}>
                                                                    {medItems.map(m => (
                                                                        <span key={m.id} style={{ background: "#dcfce7", color: "#166534", padding: "3px 8px", borderRadius: "6px", fontSize: "11.5px", fontWeight: 700 }}>
                                                                            {m.name} ({m.dosage || m.frequency || "Prescribed"})
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </>
                                                    ) : (
                                                        <div style={{ fontSize: "12.5px", color: "#94a3b8", fontStyle: "italic" }}>
                                                            No medications prescribed for this appointment date.
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })
                                ) : (
                                    <div style={{ textAlign: "center", color: "#94a3b8", padding: "36px", background: "#f8fafc", borderRadius: "16px", border: "1px dashed #cbd5e1" }}>
                                        No previous appointments recorded with {doctorProfile.name || "you"} for this patient.
                                    </div>
                                )}
                            </div>
                        )}

                        {/* SUB-TAB 2: EDIT PATIENT BIO / CHART */}
                        {modalSubTab === "edit" && (
                            <form onSubmit={handleUpdatePatientBio} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                        <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Hospital Room / Ward</label>
                                        <input
                                            type="text"
                                            value={editPatient.room}
                                            onChange={e => setEditPatient({ ...editPatient, room: e.target.value })}
                                            placeholder="e.g. Ward 3A - Bed 4"
                                            style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                        />
                                    </div>

                                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                        <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Wellbeing Status Flag</label>
                                        <select
                                            value={editPatient.wellbeingStatus}
                                            onChange={e => setEditPatient({ ...editPatient, wellbeingStatus: e.target.value })}
                                            style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                        >
                                            <option value="Stable">Stable Condition</option>
                                            <option value="Under Monitoring">Under Active Monitoring</option>
                                            <option value="Critical Warning">Critical Warning</option>
                                            <option value="Recovering">Recovering</option>
                                        </select>
                                    </div>
                                </div>

                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Primary Clinical Diagnosis</label>
                                    <input
                                        type="text"
                                        value={editPatient.diagnosis}
                                        onChange={e => setEditPatient({ ...editPatient, diagnosis: e.target.value })}
                                        placeholder="e.g. Chronic Hypertension & CKD Stage 3"
                                        style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                    />
                                </div>

                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                        <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Known Allergies</label>
                                        <input
                                            type="text"
                                            value={editPatient.allergies}
                                            onChange={e => setEditPatient({ ...editPatient, allergies: e.target.value })}
                                            placeholder="e.g. Penicillin, Peanuts"
                                            style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                        />
                                    </div>

                                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                        <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Critical Warnings / Alerts</label>
                                        <input
                                            type="text"
                                            value={editPatient.warnings}
                                            onChange={e => setEditPatient({ ...editPatient, warnings: e.target.value })}
                                            placeholder="e.g. High Risk of Fall, Cardiac Monitor Required"
                                            style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                        />
                                    </div>
                                </div>

                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Health Summary & Prognosis</label>
                                    <textarea
                                        rows={3}
                                        value={editPatient.healthSummary}
                                        onChange={e => setEditPatient({ ...editPatient, healthSummary: e.target.value })}
                                        placeholder="Enter clinical assessment summary..."
                                        style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                    />
                                </div>

                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Past Medical History</label>
                                    <textarea
                                        rows={3}
                                        value={editPatient.history}
                                        onChange={e => setEditPatient({ ...editPatient, history: e.target.value })}
                                        placeholder="Enter past surgical/medical history..."
                                        style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                    />
                                </div>

                                <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "10px" }}>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedPatient(null)}
                                        style={{ padding: "12px 20px", background: "#f1f5f9", border: "none", borderRadius: "12px", fontWeight: 700, color: "#475569", cursor: "pointer" }}
                                    >
                                        Close
                                    </button>
                                    <button
                                        type="submit"
                                        style={{ padding: "12px 24px", background: "linear-gradient(135deg, #10b981, #059669)", border: "none", borderRadius: "12px", fontWeight: 700, color: "#ffffff", cursor: "pointer", boxShadow: "0 4px 12px rgba(16,185,129,0.3)" }}
                                    >
                                        Save Patient Chart
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            )}

            {/* Register Patient Modal */}
            {showRegisterModal && (
                <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(15, 23, 42, 0.6)", backdropFilter: "blur(8px)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000 }}>
                    <div style={{ background: "#ffffff", borderRadius: "24px", padding: "32px", maxWidth: "520px", width: "100%", margin: "20px", boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)", border: "1px solid #e2e8f0" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                            <h3 style={{ fontSize: "20px", fontWeight: 800, color: "#064e3b" }}>Register New Patient</h3>
                            <button onClick={() => setShowRegisterModal(false)} style={{ background: "#f1f5f9", border: "none", width: 32, height: 32, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", color: "#64748b", cursor: "pointer" }}><X size={18} /></button>
                        </div>
                        <form onSubmit={handleRegisterPatient} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Patient Full Name</label>
                                <input
                                    type="text"
                                    required
                                    value={newPatient.name}
                                    onChange={e => setNewPatient({ ...newPatient, name: e.target.value })}
                                    placeholder="John Doe"
                                    style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                />
                            </div>
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Age</label>
                                    <input
                                        type="number"
                                        required
                                        value={newPatient.age}
                                        onChange={e => setNewPatient({ ...newPatient, age: e.target.value })}
                                        placeholder="42"
                                        style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                    />
                                </div>
                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Gender</label>
                                    <select
                                        value={newPatient.gender}
                                        onChange={e => setNewPatient({ ...newPatient, gender: e.target.value })}
                                        style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                    >
                                        <option value="Male">Male</option>
                                        <option value="Female">Female</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Initial Diagnosis</label>
                                <input
                                    type="text"
                                    value={newPatient.diagnosis}
                                    onChange={e => setNewPatient({ ...newPatient, diagnosis: e.target.value })}
                                    placeholder="Hypertension / Routine Care"
                                    style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                />
                            </div>
                            <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "10px" }}>
                                <button type="button" onClick={() => setShowRegisterModal(false)} style={{ padding: "12px 20px", background: "#f1f5f9", border: "none", borderRadius: "12px", fontWeight: 700, color: "#475569", cursor: "pointer" }}>
                                    Cancel
                                </button>
                                <button type="submit" style={{ padding: "12px 20px", background: "linear-gradient(135deg, #10b981, #059669)", border: "none", borderRadius: "12px", fontWeight: 700, color: "#ffffff", cursor: "pointer", boxShadow: "0 4px 12px rgba(16,185,129,0.3)" }}>
                                    Register Patient
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Toast Notification */}
            {toast && (
                <div style={{
                    position: "fixed",
                    bottom: "24px",
                    right: "24px",
                    background: toast.type === "error" ? "#fee2e2" : toast.type === "success" ? "#d1fae5" : "#e0f2fe",
                    color: toast.type === "error" ? "#991b1b" : toast.type === "success" ? "#065f46" : "#0369a1",
                    border: `1px solid ${toast.type === "error" ? "#fca5a5" : toast.type === "success" ? "#a7f3d0" : "#7dd3fc"}`,
                    padding: "16px 24px",
                    borderRadius: "18px",
                    boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1)",
                    zIndex: 9999,
                    fontWeight: "700",
                    fontSize: "14px",
                    display: "flex",
                    alignItems: "center",
                    gap: "12px"
                }}>
                    <span>{toast.message}</span>
                    <button
                        onClick={() => setToast(null)}
                        style={{
                            background: "none",
                            border: "none",
                            color: "inherit",
                            cursor: "pointer",
                            fontWeight: "800",
                            fontSize: "16px",
                            marginLeft: "8px"
                        }}
                    >
                        ✕
                    </button>
                </div>
            )}
        </div>
    );
}
