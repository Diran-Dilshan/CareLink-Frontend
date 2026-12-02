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
    HeartPulse,
    ClipboardList,
    LogOut,
    CheckCircle2,
    Clock,
    Plus,
    Check,
    X,
    AlertCircle,
    UserCheck,
    Thermometer,
    Heart,
    FileText,
    BedDouble,
    Search,
    Menu,
    PanelLeftClose,
    PanelLeft,
    Filter,
    Bell,
    Sparkles,
    ShieldCheck,
    AlertTriangle,
    RefreshCw,
    ExternalLink,
    ChevronRight,
    UserRound,
    Eye,
    Building2,
    ChevronLeft,
    ChevronDown,
    LayoutGrid,
    Send,
    MessageSquare,
    Save,
    Paperclip,
    Wind,
    Droplets,
    Stethoscope
} from "lucide-react";
import {
    getAlertDisplayTitle,
    getAlertMeasurementSeverity,
    getLatestPatientVitalLog,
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
const STANDARD_CLINICAL_VITAL_RULES = [
    { metric: "systolicBp", ageMin: 0, ageMax: 150, criticalLow: 85, criticalHigh: 180, highLow: 90, highHigh: 140, isApproved: true, isActive: true },
    { metric: "diastolicBp", ageMin: 0, ageMax: 150, criticalLow: 50, criticalHigh: 120, highLow: 60, highHigh: 90, isApproved: true, isActive: true },
    { metric: "heartRate", ageMin: 0, ageMax: 150, criticalLow: 45, criticalHigh: 130, highLow: 60, highHigh: 100, isApproved: true, isActive: true },
    { metric: "respiratoryRate", ageMin: 0, ageMax: 150, criticalLow: 8, criticalHigh: 30, highLow: 12, highHigh: 20, isApproved: true, isActive: true },
    { metric: "spO2", ageMin: 0, ageMax: 150, criticalLow: 90, criticalHigh: 100, highLow: 95, isApproved: true, isActive: true },
    { metric: "temperature", ageMin: 0, ageMax: 150, criticalLow: 95.0, criticalHigh: 103.0, highLow: 97.0, highHigh: 99.5, isApproved: true, isActive: true },
];
const SEVERITY_RANK = { Critical: 0, Warning: 1, Normal: 2 };
const getNurseDisplayVitalClassifications = (vitals, rules, patient) => {
    const standardReadings = getLatestVitalClassifications(vitals, STANDARD_CLINICAL_VITAL_RULES, patient);
    const configuredReadings = Array.isArray(rules) && rules.length > 0
        ? getLatestVitalClassifications(vitals, rules, patient)
        : [];
    const configuredByKey = new Map(configuredReadings.map((r) => [r.key, r]));
    const patientId = patient?.id ?? patient?.patientId ?? null;
    const hasPatientSpecificMetricRule = (key) => {
        if (!patientId || !Array.isArray(rules)) return false;
        const metricKeys = key === "bloodPressure" ? ["systolicBp", "diastolicBp"] : [key];
        return rules.some((rule) =>
            rule.isApproved && rule.isActive && rule.patientId != null
            && String(rule.patientId) === String(patientId)
            && metricKeys.includes(rule.metric)
        );
    };

    const merged = standardReadings.map((stdReading) => {
        const cfgReading = configuredByKey.get(stdReading.key);
        if (!cfgReading || !cfgReading.severity) return stdReading;
        if (hasPatientSpecificMetricRule(stdReading.key)) return cfgReading;
        const stdRank = SEVERITY_RANK[stdReading.severity] ?? 3;
        const cfgRank = SEVERITY_RANK[cfgReading.severity] ?? 3;
        return stdRank <= cfgRank ? stdReading : cfgReading;
    });
    return sortVitalClassificationsBySeverity(merged);
};
const hasAlertInterimOrders = (alert) => Boolean(
    alert.interimOrders &&
    ((Array.isArray(alert.interimOrders.medications) && alert.interimOrders.medications.length > 0) ||
        (Array.isArray(alert.interimOrders.checklist) && alert.interimOrders.checklist.length > 0) ||
        alert.interimOrders.etaNote)
);
const getLatestNurseReading = (alert, log) => {
    if (!log) return null;
    const alertType = String(alert?.alertType || "");
    const reading = [
        { pattern: /\bbp\b|blood.?pressure/i, value: log.bloodPressure, unit: "mmHg" },
        { pattern: /heart|pulse|\bhr\b/i, value: log.heartRate ?? log.pulseRate, unit: "bpm" },
        { pattern: /respiratory|breath|\brr\b/i, value: log.respiratoryRate, unit: "breaths/min" },
        { pattern: /temp|fever/i, value: log.temperature, unit: "°F" },
        { pattern: /spo2|oxygen|o2/i, value: log.spO2 ?? log.spo2, unit: "%" },
    ].find((metric) => metric.pattern.test(alertType));

    if (!reading || reading.value === undefined || reading.value === null || reading.value === "") return null;
    return `${reading.value} ${reading.unit}`;
};
const getNurseLogTimestamp = (log) => {
    const timestamp = Date.parse(log?.recordedAt || log?.createdAt || log?.loggedAt || "");
    return Number.isNaN(timestamp) ? 0 : timestamp;
};
const getNewestNurseLog = (...logs) => logs
    .filter(Boolean)
    .reduce((latest, candidate) => (
        !latest || getNurseLogTimestamp(candidate) > getNurseLogTimestamp(latest) ? candidate : latest
    ), null);
const getNewestPatientNurseLog = getLatestPatientVitalLog;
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

export default function NurseDashboard() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState("admissions");
    const [seenSidebarBadges, setSeenSidebarBadges] = useState(() => loadSeenBadges("carelink_seen_badges_nurse"));
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [admissions, setAdmissions] = useState([]);
    const [nurseProfile, setNurseProfile] = useState({ name: "Staff Nurse", department: "General Ward", licenseNumber: "NUR-100" });
    const [toast, setToast] = useState(null);

    // Modern layout state
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [currentTime, setCurrentTime] = useState(new Date());

    // Ward & Bed layout for visual bed assignment modal
    const WARD_LAYOUT = [
        { id: "Ward A", label: "Ward A", totalBeds: 12 },
        { id: "Ward B", label: "Ward B", totalBeds: 12 },
        { id: "Ward C", label: "Ward C", totalBeds: 12 },
        { id: "Ward D", label: "Ward D", totalBeds: 12 },
    ];

    // Selected admission for Bed assignment modal
    const [selectedAdmission, setSelectedAdmission] = useState(null);
    const [viewingAdmission, setViewingAdmission] = useState(null);
    const [admissionStatusFilter, setAdmissionStatusFilter] = useState("all");
    const [showFilterDropdown, setShowFilterDropdown] = useState(false);
    const [admPage, setAdmPage] = useState(1);
    const [admPageSize, setAdmPageSize] = useState(10);
    const [activeWardTab, setActiveWardTab] = useState("Ward A");
    const [occupiedBeds, setOccupiedBeds] = useState([]);
    const [confirmWardForm, setConfirmWardForm] = useState({ ward: "", bedNumber: "", nurseNotes: "" });
    const [submittingConfirm, setSubmittingConfirm] = useState(false);

    // Vitals logger state
    const [vitalsForm, setVitalsForm] = useState({
        patientId: "",
        admissionId: "",
        patientName: "",
        bloodPressure: "120/80",
        pulseRate: "75",
        respiratoryRate: "16",
        temperature: "98.6",
        spO2: "98",
        notes: "",
        isEscalation: false
    });
    const [vitalsLogs, setVitalsLogs] = useState([]);
    const [submittingVitals, setSubmittingVitals] = useState(false);

    // Critical Alerts real-time state for Nurse Dashboard
    const [nurseCriticalAlerts, setNurseCriticalAlerts] = useState([]);
    const [nurseAlertRules, setNurseAlertRules] = useState([]);
    const [alertStatusFilter, setAlertStatusFilter] = useState("all");
    const [expandedAlertIds, setExpandedAlertIds] = useState({});
    const [collapsedNurseAlertGroups, setCollapsedNurseAlertGroups] = useState({});
    const carePlanDialogRef = useRef(null);
    const carePlanCloseButtonRef = useRef(null);
    const carePlanTriggerRef = useRef(null);
    const [realtimeConnected, setRealtimeConnected] = useState(false);
    const [pushEnabled, setPushEnabled] = useState(() => typeof Notification !== "undefined" && Notification.permission === "granted");
    const [nurseAlertModal, setNurseAlertModal] = useState(null);
    const [nurseAlertVitalsHistory, setNurseAlertVitalsHistory] = useState([]);
    const [nurseObservationInput, setNurseObservationInput] = useState("");
    const [nurseAlertBusy, setNurseAlertBusy] = useState(null);
    const [showModalVitalsHistory, setShowModalVitalsHistory] = useState(false);

    // Care Team Chat state (restricted to prescribing/admitting doctor unless unavailable)
    const [careTeamMessages, setCareTeamMessages] = useState([]);
    const [careTeamContext, setCareTeamContext] = useState({
        primaryDoctor: null,
        primaryDoctorAvailable: true,
        activeDoctor: null,
        coveringDoctors: [],
    });
    const [selectedChatDoctorId, setSelectedChatDoctorId] = useState("");
    const [chatMessageInput, setChatMessageInput] = useState("");
    const [sendingChatMsg, setSendingChatMsg] = useState(false);
    const [loadingChat, setLoadingChat] = useState(false);

    const openCarePlanAlertId = Object.keys(expandedAlertIds).find((id) => expandedAlertIds[id]);
    useEffect(() => {
        if (!openCarePlanAlertId) return undefined;

        carePlanCloseButtonRef.current?.focus();
        const handleCarePlanKeyDown = (event) => {
            if (event.key === "Escape") {
                setExpandedAlertIds({});
                return;
            }
            if (event.key !== "Tab" || !carePlanDialogRef.current) return;

            const focusableElements = carePlanDialogRef.current.querySelectorAll(
                'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
            );
            const firstElement = focusableElements[0];
            const lastElement = focusableElements[focusableElements.length - 1];
            if (!firstElement || !lastElement) {
                event.preventDefault();
                carePlanDialogRef.current.focus();
            } else if (event.shiftKey && (document.activeElement === firstElement || document.activeElement === carePlanCloseButtonRef.current)) {
                event.preventDefault();
                lastElement.focus();
            } else if (!event.shiftKey && document.activeElement === lastElement) {
                event.preventDefault();
                firstElement.focus();
            }
        };

        document.addEventListener("keydown", handleCarePlanKeyDown);
        return () => {
            document.removeEventListener("keydown", handleCarePlanKeyDown);
            carePlanTriggerRef.current?.focus();
        };
    }, [openCarePlanAlertId]);

    // Live clock timer
    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    // Real-Time Socket.IO listener for Nurse Critical Alerts & Doctor Acknowledgements
    useEffect(() => {
        const socket = createRealtimeSocket();
        if (!socket) return;

        socket.on("connect", () => setRealtimeConnected(true));
        socket.on("disconnect", () => setRealtimeConnected(false));

        socket.on("critical_alert:new", (incoming) => {
            playCriticalAlertTone();
            showBrowserAlertNotification(
                `CareLink ${incoming.severity} Alert: ${incoming.alertType}`,
                `${incoming.patientName} (${incoming.ward || "Ward"}): ${incoming.recordedValue || incoming.message}`
            );
            showToast(`🚨 ${incoming.severity} Alert triggered for ${incoming.patientName}: ${incoming.alertType}`, "error");
            api.get("/critical-alerts").then((res) => {
                if (res.data?.success) setNurseCriticalAlerts(res.data.data || []);
            }).catch(() => { });
        });

        socket.on("nurse_log:created", () => {
            api.get("/nurse/vitals").then((res) => {
                if (res.data?.success && Array.isArray(res.data.data)) {
                    setVitalsLogs(res.data.data);
                }
            }).catch((err) => {
                console.warn("Could not refresh nurse vitals:", err);
            });
            api.get("/critical-alerts").then((res) => {
                if (res.data?.success) setNurseCriticalAlerts(res.data.data || []);
            }).catch(() => { });
        });

        socket.on("critical_alert:updated", (updated) => {
            if (updated?.discharged && updated.patientId) {
                const dischargedPatientId = String(updated.patientId);
                setNurseCriticalAlerts((alerts) =>
                    alerts.filter((alert) => String(alert.patientId) !== dischargedPatientId)
                );
                setNurseAlertModal((alert) =>
                    alert && String(alert.patientId) === dischargedPatientId ? null : alert
                );
                setExpandedAlertIds({});
                return;
            }
            if (updated?.acknowledgedBy && updated.status === "Acknowledged") {
                showToast(`✅ ${updated.acknowledgedBy} acknowledged alert for ${updated.patientName}`, "success");
            }
            api.get("/critical-alerts").then((res) => {
                if (res.data?.success) {
                    const list = res.data.data || [];
                    setNurseCriticalAlerts(list);
                    setNurseAlertModal((prev) => (prev ? list.find((a) => a.id === prev.id) || prev : null));
                }
            }).catch(() => { });
        });

        socket.on("critical_alert:orders_issued", (payload) => {
            playCriticalAlertTone();
            showBrowserAlertNotification(
                `Doctor Interim Orders — ${payload.patientName}`,
                `${payload.interimOrders?.issuedBy || "Doctor"} sent bedside medications & care instructions.`
            );
            showToast(
                `🩺 ${payload.interimOrders?.issuedBy || "Doctor"} sent interim medications & bedside checklist for ${payload.patientName}!`,
                "success"
            );
            api.get("/critical-alerts").then((res) => {
                if (res.data?.success) {
                    const list = res.data.data || [];
                    setNurseCriticalAlerts(list);
                    setNurseAlertModal((prev) => (prev ? list.find((a) => a.id === prev.id) || prev : null));
                }
            }).catch(() => { });
        });

        socket.on("care_team:message", (payload) => {
            if (!payload?.message) return;
            setNurseAlertModal((currentModal) => {
                if (currentModal && currentModal.id === payload.alertId) {
                    setCareTeamMessages((prev) =>
                        prev.some((m) => m.id === payload.message.id) ? prev : [...prev, payload.message]
                    );
                } else if (payload.message.senderRole === "doctor") {
                    showToast(`💬 ${payload.message.senderName}: ${payload.message.message}`, "info");
                }
                return currentModal;
            });
        });

        socket.on("care_team:task_verified", (payload) => {
            if (!payload?.message) return;
            setCareTeamMessages((prev) =>
                prev.map((m) => (m.id === payload.message.id ? payload.message : m))
            );
        });

        socket.on("admission:ordered", (adm) => {
            if (adm?.patientName) {
                showToast(`🛏️ New Ward Admission Order for ${adm.patientName}`, "info");
            }
            api.get("/nurse/admissions").then((res) => {
                if (res.data?.success) setAdmissions(res.data.data || []);
            }).catch(() => { });
        });

        return () => {
            socket.disconnect();
        };
    }, []);

    const handleEnableNursePush = async () => {
        const res = await enableBrowserPushAlerts();
        if (res.enabled) {
            setPushEnabled(true);
            showToast("Browser push alerts enabled for Nurse Console!", "success");
        } else {
            showToast(res.reason || "Could not enable browser alerts.", "error");
        }
    };

    const loadCareTeamChat = async (alertId, doctorId = "") => {
        setLoadingChat(true);
        try {
            const url = doctorId
                ? `/critical-alerts/${alertId}/chat?doctorId=${encodeURIComponent(doctorId)}`
                : `/critical-alerts/${alertId}/chat`;
            const chatRes = await api.get(url);
            if (chatRes.data?.success && chatRes.data.data) {
                const d = chatRes.data.data;
                setCareTeamMessages(d.messages || []);
                setCareTeamContext({
                    primaryDoctor: d.primaryDoctor || null,
                    primaryDoctorAvailable: Boolean(d.primaryDoctorAvailable),
                    activeDoctor: d.activeDoctor || d.primaryDoctor || null,
                    coveringDoctors: d.coveringDoctors || [],
                });
                setSelectedChatDoctorId(d.activeDoctor?.id || d.primaryDoctor?.id || "");
            }
        } catch {
            setCareTeamMessages([]);
        } finally {
            setLoadingChat(false);
        }
    };

    const handleOpenNurseAlertModal = async (al) => {
        setNurseAlertModal(al);
        setNurseObservationInput("");
        setChatMessageInput("");
        setShowModalVitalsHistory(false);
        setNurseAlertVitalsHistory([]);
        try {
            const res = await api.get(`/critical-alerts/${al.id}/vitals-history`);
            if (res.data?.success) setNurseAlertVitalsHistory(res.data.data || []);
        } catch (err) {
            setNurseAlertVitalsHistory([]);
            showToast(err.response?.data?.message || "Could not load the patient's latest vitals.", "error");
        }
        await loadCareTeamChat(al.id);
    };

    const handleSelectChatDoctor = async (doctorId) => {
        if (!nurseAlertModal || !doctorId) return;
        setSelectedChatDoctorId(doctorId);
        await loadCareTeamChat(nurseAlertModal.id, doctorId);
    };

    const handleSendCareTeamMessage = async (e) => {
        e.preventDefault();
        if (!nurseAlertModal || !chatMessageInput.trim() || sendingChatMsg) return;
        setSendingChatMsg(true);
        try {
            const res = await api.post(`/critical-alerts/${nurseAlertModal.id}/chat`, {
                message: chatMessageInput.trim(),
                doctorId: selectedChatDoctorId || careTeamContext.activeDoctor?.id || undefined,
            });
            if (res.data?.success && res.data.data) {
                setCareTeamMessages((prev) =>
                    prev.some((m) => m.id === res.data.data.id) ? prev : [...prev, res.data.data]
                );
                setChatMessageInput("");
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to send message.", "error");
        } finally {
            setSendingChatMsg(false);
        }
    };

    const handleVerifyCareTeamTask = async (messageId) => {
        if (!nurseAlertModal || nurseAlertBusy) return;
        setNurseAlertBusy(`verify:${messageId}`);
        try {
            const res = await api.put(`/critical-alerts/${nurseAlertModal.id}/chat/${messageId}/verify`);
            if (res.data?.success && res.data.data) {
                setCareTeamMessages((prev) =>
                    prev.map((m) => (m.id === messageId ? res.data.data : m))
                );
                showToast(res.data.message || "Task verified and doctor notified!", "success");
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to verify task.", "error");
        } finally {
            setNurseAlertBusy(null);
        }
    };

    const handleNurseAddObservation = async (alertId) => {
        if (!nurseObservationInput.trim() || nurseAlertBusy) return;
        setNurseAlertBusy(`obs:${alertId}`);
        try {
            const res = await api.post(`/critical-alerts/${alertId}/notes`, { notes: nurseObservationInput.trim() });
            if (res.data?.success) {
                showToast("Nursing observation added to critical alert.", "success");
                setNurseObservationInput("");
                const listRes = await api.get("/critical-alerts");
                if (listRes.data?.success) {
                    setNurseCriticalAlerts(listRes.data.data || []);
                    const fresh = (listRes.data.data || []).find((a) => a.id === alertId);
                    if (fresh) setNurseAlertModal(fresh);
                }
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to add observation.", "error");
        } finally {
            setNurseAlertBusy(null);
        }
    };

    const handleNurseEscalateAlert = async (alertId) => {
        if (nurseAlertBusy) return;
        setNurseAlertBusy(`esc:${alertId}`);
        try {
            const res = await api.post(`/critical-alerts/${alertId}/escalate`, {
                reason: nurseObservationInput.trim() || "Escalated by bedside nurse for urgent physician review.",
            });
            if (res.data?.success) {
                showToast(res.data.message || "Alert escalated to responsible doctor!", "success");
                const listRes = await api.get("/critical-alerts");
                if (listRes.data?.success) setNurseCriticalAlerts(listRes.data.data || []);
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to escalate alert.", "error");
        } finally {
            setNurseAlertBusy(null);
        }
    };

    const handleNurseReopenAlert = async (alertId) => {
        if (nurseAlertBusy) return;
        setNurseAlertBusy(`reopen:${alertId}`);
        try {
            const res = await api.put(`/critical-alerts/${alertId}/status`, {
                status: "Active",
                clinicalNotes: "New abnormal vital reading confirmed by bedside nurse.",
            });
            if (res.data?.success) {
                showToast(res.data.message || "Critical alert sent to the responsible doctor.", "success");
                const listRes = await api.get("/critical-alerts");
                if (listRes.data?.success) setNurseCriticalAlerts(listRes.data.data || []);
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to send critical alert to the doctor.", "error");
        } finally {
            setNurseAlertBusy(null);
        }
    };

    const handleToggleInterimOrderItem = async (alertId, itemId, itemType) => {
        if (nurseAlertBusy) return;
        setNurseAlertBusy(`toggle:${itemId}`);
        try {
            const res = await api.put(`/critical-alerts/${alertId}/interim-orders/${itemId}/toggle`, { itemType });
            if (res.data?.success) {
                showToast(res.data.message || "Bedside order status updated.", "success");
                const listRes = await api.get("/critical-alerts");
                if (listRes.data?.success) {
                    const list = listRes.data.data || [];
                    setNurseCriticalAlerts(list);
                    setNurseAlertModal((prev) => (prev && prev.id === alertId ? list.find((a) => a.id === alertId) || prev : prev));
                }
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to update bedside order item.", "error");
        } finally {
            setNurseAlertBusy(null);
        }
    };

    const handleVerifyInterimOrders = async (alertId) => {
        if (nurseAlertBusy) return;
        setNurseAlertBusy(`verifyOrders:${alertId}`);
        try {
            const res = await api.put(`/critical-alerts/${alertId}/interim-orders/verify`);
            if (res.data?.success) {
                showToast(res.data.message || "Completed tasks verified and sent to doctor!", "success");
                const listRes = await api.get("/critical-alerts");
                if (listRes.data?.success) {
                    const list = listRes.data.data || [];
                    setNurseCriticalAlerts(list);
                    setNurseAlertModal((prev) => (prev && prev.id === alertId ? list.find((a) => a.id === alertId) || prev : prev));
                }
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to verify completed tasks.", "error");
        } finally {
            setNurseAlertBusy(null);
        }
    };

    const showToast = (message, type = "info") => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 5000);
    };

    const fetchNurseData = async () => {
        try {
            const res = await api.get("/nurse/admissions");
            if (res.data?.success) {
                setAdmissions(res.data.data || []);
                setOccupiedBeds(res.data.occupiedBeds || []);
                if (res.data.nurseProfile) {
                    setNurseProfile(res.data.nurseProfile);
                }
            }
            try {
                const vitalsRes = await api.get("/nurse/vitals");
                if (vitalsRes.data?.success && Array.isArray(vitalsRes.data.data)) {
                    setVitalsLogs(vitalsRes.data.data);
                }
            } catch (vitalsErr) {
                console.warn("Could not load vitals history:", vitalsErr);
            }
            try {
                const alertRes = await api.get("/critical-alerts");
                if (alertRes.data?.success && Array.isArray(alertRes.data.data)) {
                    setNurseCriticalAlerts(alertRes.data.data);
                }
            } catch (alertErr) {
                console.warn("Could not load nurse critical alerts:", alertErr);
            }
            try {
                const rulesRes = await api.get("/critical-alerts/rules");
                if (rulesRes.data?.success && Array.isArray(rulesRes.data.data)) {
                    setNurseAlertRules(rulesRes.data.data);
                }
            } catch (rulesErr) {
                console.warn("Could not load approved vital alert rules:", rulesErr);
            }
        } catch (err) {
            console.error("Failed to fetch nurse data:", err);
            showToast("Failed to load nurse data from server.", "error");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        const storedUser = sessionStorage.getItem("user") || localStorage.getItem("user");
        const storedToken = sessionStorage.getItem("token") || localStorage.getItem("token");
        if (storedUser) {
            try {
                const u = JSON.parse(storedUser);
                if (u.role !== "nurse") {
                    navigate("/login", { replace: true });
                    return;
                }
                if (!sessionStorage.getItem("user")) sessionStorage.setItem("user", storedUser);
                if (!sessionStorage.getItem("token") && storedToken) sessionStorage.setItem("token", storedToken);
            } catch (e) {
                navigate("/login", { replace: true });
                return;
            }
        } else {
            navigate("/login", { replace: true });
            return;
        }

        fetchNurseData();
    }, [navigate]);

    useEffect(() => {
        if (activeTab !== "alerts") return undefined;

        let isMounted = true;
        const refreshLatestVitals = async () => {
            try {
                const res = await api.get("/nurse/vitals");
                if (isMounted && res.data?.success && Array.isArray(res.data.data)) {
                    setVitalsLogs(res.data.data);
                }
            } catch (err) {
                console.warn("Could not refresh latest patient vitals:", err);
            }
        };
        const refreshCriticalAlerts = async () => {
            try {
                const res = await api.get("/critical-alerts");
                if (isMounted && res.data?.success && Array.isArray(res.data.data)) {
                    setNurseCriticalAlerts(res.data.data);
                }
            } catch (err) {
                console.warn("Could not refresh nurse critical alerts:", err);
            }
        };

        void refreshLatestVitals();
        void refreshCriticalAlerts();
        const timer = setInterval(() => {
            void refreshLatestVitals();
            void refreshCriticalAlerts();
        }, 15_000);
        return () => {
            isMounted = false;
            clearInterval(timer);
        };
    }, [activeTab]);

    const handleRefresh = () => {
        setRefreshing(true);
        fetchNurseData();
    };

    const handleLogout = async () => {
        try {
            await api.post("/auth/logout");
        } catch (err) {
            console.error("Logout error:", err);
        } finally {
            sessionStorage.removeItem("token");
            sessionStorage.removeItem("user");
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            navigate("/login", { replace: true });
        }
    };

    const handleConfirmAdmission = async (e) => {
        e.preventDefault();
        if (submittingConfirm) return;
        if (!confirmWardForm.ward) {
            showToast("Please select an available green bed from a ward first.", "error");
            return;
        }
        setSubmittingConfirm(true);
        try {
            const res = await api.put(`/nurse/admissions/${selectedAdmission.id}/confirm`, confirmWardForm);
            if (res.data?.success) {
                showToast(`Bed ${confirmWardForm.ward} confirmed and assigned!`, "success");
                setSelectedAdmission(null);
                setConfirmWardForm({ ward: "", bedNumber: "", nurseNotes: "" });
                fetchNurseData();
            } else {
                showToast(res.data?.message || "Failed to confirm admission.", "error");
            }
        } catch (err) {
            showToast("Error confirming admission: " + (err.response?.data?.message || err.message), "error");
        } finally {
            setSubmittingConfirm(false);
        }
    };

    // Build lookup map of currently occupied beds across Ward A–D
    const occupiedBedMap = useMemo(() => {
        const map = {};
        const registerBed = (wardStr, patientName) => {
            if (!wardStr || typeof wardStr !== "string") return;
            const m = wardStr.trim().match(/^(Ward\s+[A-D])\s*-\s*Bed\s*0*(\d+)$/i);
            if (m) {
                const wName = m[1].replace(/\s+/g, " ").replace(/^ward/i, "Ward").replace(/([a-d])$/i, c => c.toUpperCase());
                const bNum = String(parseInt(m[2], 10)).padStart(2, "0");
                map[`${wName} - Bed ${bNum}`] = patientName || "Admitted Patient";
            }
        };
        occupiedBeds.forEach(ob => {
            if (ob?.key) map[ob.key] = ob.patientName || "Admitted Patient";
        });
        admissions.forEach(adm => {
            if (adm.status === "Admitted") registerBed(adm.ward, adm.patientName);
        });
        return map;
    }, [occupiedBeds, admissions]);

    const handleRecordVitals = async (e) => {
        e.preventDefault();
        if (submittingVitals) return;
        setSubmittingVitals(true);
        try {
            const res = await api.post("/nurse/vitals", vitalsForm);
            if (res.data?.success) {
                const triggeredCount = Array.isArray(res.data.criticalAlerts) ? res.data.criticalAlerts.length : 0;
                showToast(
                    triggeredCount > 0
                        ? `Vitals recorded — ${triggeredCount} critical alert(s) dispatched to responsible doctor!`
                        : "Patient vitals and clinical log recorded!",
                    triggeredCount > 0 ? "error" : "success"
                );
                setVitalsLogs((prev) => [res.data.data, ...prev]);
                setVitalsForm({
                    patientId: "",
                    admissionId: "",
                    patientName: "",
                    bloodPressure: "120/80",
                    pulseRate: "75",
                    respiratoryRate: "16",
                    temperature: "98.6",
                    spO2: "98",
                    notes: "",
                    isEscalation: false
                });
                Promise.allSettled([
                    api.get("/nurse/vitals"),
                    api.get("/critical-alerts"),
                ]).then(([vResult, aResult]) => {
                    if (vResult.status === "fulfilled" && vResult.value?.data?.success && Array.isArray(vResult.value.data.data)) {
                        setVitalsLogs(vResult.value.data.data);
                    }
                    if (aResult.status === "fulfilled" && aResult.value?.data?.success) {
                        setNurseCriticalAlerts(aResult.value.data.data || []);
                    }
                });
            } else {
                showToast(res.data?.message || "Failed to log vitals.", "error");
            }
        } catch (err) {
            showToast("Error recording vitals: " + (err.response?.data?.message || err.message), "error");
        } finally {
            setSubmittingVitals(false);
        }
    };

    const handleDischarge = async (admissionId) => {
        if (!window.confirm("Are you sure you want to complete patient hospital discharge?")) return;
        try {
            const res = await api.put(`/nurse/admissions/${admissionId}/discharge`);
            if (res.data?.success) {
                // Immediately sync the bed grid from the fresh list returned by the server
                // so the released bed turns green without waiting for a full re-fetch
                if (Array.isArray(res.data.occupiedBeds)) {
                    setOccupiedBeds(res.data.occupiedBeds);
                }
                showToast(res.data.message || "Patient hospital discharge completed.", "info");
                fetchNurseData();
            }
        } catch (err) {
            showToast("Error executing discharge: " + err.message, "error");
        }
    };

    const assignedCount = useMemo(() => admissions.filter(a => a.status === 'Admission Ordered').length, [admissions]);
    const activeBedCount = useMemo(() => admissions.filter(a => a.status === 'Admitted').length, [admissions]);
    const dischargedCount = useMemo(() => admissions.filter(a => a.status === 'Discharged').length, [admissions]);

    const formatDoctorLabel = (raw) => {
        if (!raw) return "Dr. Attending Physician";
        const cleaned = String(raw).replace(/^(Dr\.?\s*)+/i, "").trim();
        return cleaned ? `Dr. ${cleaned}` : "Dr. Attending Physician";
    };

    const openAssignBedModal = (adm) => {
        setSelectedAdmission(adm);
        const matchedWard = WARD_LAYOUT.find(w => (adm.ward || "").toLowerCase().includes(w.id.toLowerCase()));
        setActiveWardTab(matchedWard ? matchedWard.id : "Ward A");
        setConfirmWardForm({ ward: "", bedNumber: "", nurseNotes: "Bed assigned by nurse. Patient admitted." });
    };

    // Search + status filter for admissions
    const filteredAdmissions = useMemo(() => {
        return admissions.filter(adm => {
            if (admissionStatusFilter === "pending" && adm.status !== "Admission Ordered") return false;
            if (admissionStatusFilter === "admitted" && adm.status !== "Admitted") return false;
            if (admissionStatusFilter === "discharged" && adm.status !== "Discharged") return false;

            const q = searchQuery.trim().toLowerCase();
            if (!q) return true;
            const pName = adm.patientName || "";
            const docName = adm.doctorName || "";
            const ward = adm.ward || "";
            return pName.toLowerCase().includes(q) ||
                docName.toLowerCase().includes(q) ||
                ward.toLowerCase().includes(q);
        });
    }, [admissions, searchQuery, admissionStatusFilter]);

    useEffect(() => {
        setAdmPage(1);
    }, [admissionStatusFilter, searchQuery, admPageSize]);

    const totalAdmPages = Math.max(1, Math.ceil(filteredAdmissions.length / admPageSize));
    const safeAdmPage = Math.min(admPage, totalAdmPages);
    const paginatedAdmissions = useMemo(() => {
        const startIdx = (safeAdmPage - 1) * admPageSize;
        return filteredAdmissions.slice(startIdx, startIdx + admPageSize);
    }, [filteredAdmissions, safeAdmPage, admPageSize]);

    const admittedNurseAlerts = useMemo(
        () => nurseCriticalAlerts.filter((alert) => {
            const patientAdmissions = alert.patientId
                ? admissions.filter((admission) => String(admission.patientId) === String(alert.patientId))
                : [];
            if (patientAdmissions.length > 0) {
                return patientAdmissions.some((admission) => admission.status === "Admitted");
            }
            const room = String(alert.Patient?.room || alert.ward || "").trim();
            return !/^(outpatient|tbd|discharged|unassigned)(\b|$)/i.test(room);
        }),
        [nurseCriticalAlerts, admissions]
    );
    const nursePatientGroups = useMemo(
        () => groupCriticalAlertsByPatient(admittedNurseAlerts),
        [admittedNurseAlerts]
    );
    const activeNurseAlertsCount = useMemo(
        () => nursePatientGroups.filter((group) => group.alerts.some((alert) => alert.status !== "Resolved")).length,
        [nursePatientGroups]
    );
    const resolvedNurseAlertsCount = useMemo(
        () => nursePatientGroups.filter((group) => group.alerts.every((alert) => alert.status === "Resolved")).length,
        [nursePatientGroups]
    );
    const awaitingAckAlertsCount = useMemo(
        () => nursePatientGroups.filter((group) =>
            group.alerts.some((alert) => alert.status !== "Resolved" && !alert.acknowledgedBy)
        ).length,
        [nursePatientGroups]
    );
    const allNurseAlertPatientsCount = nursePatientGroups.length;
    const groupedNurseAlerts = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return nursePatientGroups
            .filter((group) => {
                const isResolved = group.alerts.every((alert) => alert.status === "Resolved");
                if (alertStatusFilter === "active" && isResolved) return false;
                if (alertStatusFilter === "resolved" && !isResolved) return false;
                if (!q) return true;
                return group.alerts.some((alert) => {
                    const pName = alert.Patient?.User?.name || "";
                    const ward = alert.ward || "";
                    const aType = alert.alertType || "";
                    const dName = alert.Doctor?.User?.name || alert.escalatedTo || alert.interimOrders?.issuedBy || "";
                    return [pName, ward, aType, dName].some((value) => value.toLowerCase().includes(q));
                });
            })
            .map((group) => {
                const alert = group.primaryAlert;
                const activeAdmission = admissions.find(
                    (admission) => admission.status === "Admitted" &&
                        String(admission.patientId) === String(alert.patientId)
                );
                const ward = activeAdmission?.ward || alert.ward || "Outpatient";
                const bedNumber = activeAdmission?.bedNumber;
                const normalizedBedNumber = String(bedNumber || "").replace(/^bed\s*/i, "");
                const currentLocation = activeAdmission
                    ? (/\bbed\b/i.test(String(ward))
                        ? ward
                        : `${ward}${normalizedBedNumber ? ` - Bed ${normalizedBedNumber}` : ""}`)
                    : ward;
                return {
                    ...group,
                    patientId: alert.patientId || null,
                    patientName: alert.Patient?.User?.name || "Patient",
                    ward: currentLocation,
                    assignedDoctor: activeAdmission?.doctorName || alert.Doctor?.User?.name || alert.interimOrders?.issuedBy || alert.escalatedTo || null,
                };
            });
    }, [nursePatientGroups, admissions, alertStatusFilter, searchQuery]);
    const filteredNurseAlerts = useMemo(
        () => groupedNurseAlerts.flatMap((group) => group.alerts),
        [groupedNurseAlerts]
    );

    const getNurseAlertMeasurementSeverity = (alert) => {
        const latestLog = getNewestPatientNurseLog(alert.patientId, vitalsLogs);
        const measuredSeverity = getAlertMeasurementSeverity(alert, latestLog, nurseAlertRules);
        return measuredSeverity || (alert.severity === "Critical" ? "Critical" : "Warning");
    };

    const formatObservationDateTime = (dateInput) => {
        if (!dateInput) return "—";
        const date = new Date(dateInput);
        return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
    };

    const orderedAdmissionIds = useMemo(
        () => admissions.filter((a) => a.status === "Admission Ordered").map((a) => String(a.id)),
        [admissions]
    );
    const activeNurseAlertIds = useMemo(
        () => nursePatientGroups
            .flatMap((group) => group.alerts || [])
            .filter((alert) => alert.status !== "Resolved")
            .map((alert) => String(alert.id)),
        [nursePatientGroups]
    );

    useEffect(() => {
        if (loading) return;
        const tabIdsMap = {
            admissions: orderedAdmissionIds,
            alerts: activeNurseAlertIds,
        };
        const currentIds = tabIdsMap[activeTab];
        if (!currentIds || currentIds.length === 0) return;
        setSeenSidebarBadges((prev) => {
            const next = markTabItemsSeen(prev, activeTab, currentIds);
            if (next !== prev) saveSeenBadges("carelink_seen_badges_nurse", next);
            return next;
        });
    }, [activeTab, loading, orderedAdmissionIds, activeNurseAlertIds]);

    const unseenAdmissionsCount = useMemo(
        () => countUnseenItems(seenSidebarBadges, "admissions", orderedAdmissionIds),
        [seenSidebarBadges, orderedAdmissionIds]
    );
    const unseenAlertsCount = useMemo(
        () => countUnseenAlertGroups(seenSidebarBadges, "alerts", nursePatientGroups, (alert) => alert.status !== "Resolved"),
        [seenSidebarBadges, nursePatientGroups]
    );

    const navItems = [
        { id: "admissions", label: "Ward Admissions", icon: BedDouble, badge: unseenAdmissionsCount > 0 ? `${unseenAdmissionsCount} New` : null, badgeColor: "#f59e0b" },
        { id: "vitals", label: "Log Patient Vitals", icon: HeartPulse },
        { id: "alerts", label: "Critical Alerts", icon: AlertTriangle, badge: unseenAlertsCount > 0 ? `${unseenAlertsCount} Active` : null, badgeColor: "#dc2626" }
    ];

    if (loading) {
        return (
            <div className="loading-screen">
                <div className="loading-spinner" />
                <p style={{ fontWeight: 600, letterSpacing: "-0.01em" }}>Loading Nurse Clinical Console...</p>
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
        <div className="nurse-root">
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Inter:wght@300;400;500;600;700&display=swap');

                * { box-sizing: border-box; margin: 0; padding: 0; }

                .nurse-root {
                    min-height: 100vh;
                    display: flex;
                    font-family: 'Plus Jakarta Sans', 'Inter', sans-serif;
                    background-color: #f1f8f5;
                    color: #0f172a;
                }

                /* Sidebar */
                .sidebar {
                    width: ${sidebarCollapsed ? "84px" : "270px"};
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
                    width: 300px;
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
                    background: #f59e0b;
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

                .badge-ordered { background: #fef3c7; color: #92400e; border: 1px solid #fde68a; }
                .badge-admitted { background: #dcfce7; color: #166534; border: 1px solid #bbf7d0; }
                .badge-discharged { background: #f1f5f9; color: #64748b; border: 1px solid #cbd5e1; }
                .badge-ward { background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd; }

                /* Buttons */
                .btn-sm-action {
                    padding: 8px 16px;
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
                            <div className="brand-tag">Nurse Console</div>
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
                    <div className="nav-category">Ward Desks</div>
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
                        <div className="user-avatar">
                            {nurseProfile.name ? nurseProfile.name.charAt(0) : "N"}
                        </div>
                        <div className="user-details">
                            <div className="user-name">{nurseProfile.name}</div>
                            <div className="user-role">{nurseProfile.department || "Nurse Staff"}</div>
                        </div>
                    </div>

                    <button className="btn-logout" onClick={handleLogout}>
                        <LogOut size={16} />
                        {!sidebarCollapsed && <span>Sign Out Console</span>}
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
                                {activeTab === "admissions" && "Doctor Ward Admission Orders"}
                                {activeTab === "vitals" && "Patient Vitals & Clinical Logging"}
                                {activeTab === "alerts" && "Assigned Patient Critical Alerts"}
                            </h1>
                            <p>
                                {activeTab === "vitals"
                                    ? "Monitor patient vitals and record clinical observations"
                                    : "Clinical ward bed management & nursing telemetry"}
                            </p>
                        </div>
                    </div>

                    <div className="header-search">
                        <Search size={16} className="search-icon" />
                        <input
                            type="text"
                            placeholder="Search patient, doctor, ward..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>

                    <div className="header-actions">
                        <div className="system-status-chip">
                            <div className="status-pulse" />
                            <span>CONSOLE ACTIVE</span>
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

                        <div className="btn-action-icon" title="Pending Admission Orders">
                            <Bell size={18} />
                            {assignedCount > 0 && (
                                <span className="notification-badge">{assignedCount}</span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Content Container */}
                <div className="content-container">
                    {/* Hero Header Banner */}
                    <div
                        style={{
                            width: "100%",
                            height: "290px",
                            borderRadius: "22px",
                            marginBottom: "20px",
                            overflow: "hidden",
                            border: "1px solid #d5e8e1",
                            boxShadow: "0 10px 28px rgba(22, 121, 86, 0.12)",
                            backgroundColor: "#ffffff",
                        }}
                    >
                        <img
                            src="/nursing.png"
                            alt="Clinical Nursing Command Center"
                            style={{
                                width: "100%",
                                height: "100%",
                                objectFit: "cover",
                                objectPosition: "center 25%",
                                display: "block",
                            }}
                        />
                    </div>

                    {/* Stats Grid (Ward Admissions only — Vitals & Alerts have their own dedicated stats rows) */}
                    {activeTab === "admissions" && (
                        <div className="stats-grid" style={{ gap: "18px", marginBottom: "22px" }}>
                            <div
                                className="stat-card"
                                onClick={() => {
                                    setActiveTab("admissions");
                                    setAdmissionStatusFilter("pending");
                                }}
                                style={{ cursor: "pointer", borderRadius: "20px", padding: "18px 20px", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: "16px", background: "linear-gradient(135deg, #ffffff 0%, #f4fbf8 100%)", border: "1px solid #e1eeea" }}
                            >
                                <div style={{ width: "52px", height: "52px", borderRadius: "50%", background: "#e5f6ef", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                    <ClipboardList size={24} />
                                </div>
                                <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#334155" }}>Pending Admission Orders</div>
                                    <div style={{ fontSize: "26px", fontWeight: 800, color: "#0f172a", lineHeight: 1.2, marginTop: "2px" }}>{assignedCount}</div>
                                </div>
                                <span style={{ width: "30px", height: "30px", borderRadius: "50%", background: "#e9f7f2", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                    <ChevronRight size={16} />
                                </span>
                            </div>

                            <div
                                className="stat-card"
                                onClick={() => {
                                    setActiveTab("admissions");
                                    setAdmissionStatusFilter("admitted");
                                }}
                                style={{ cursor: "pointer", borderRadius: "20px", padding: "18px 20px", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: "16px", background: "linear-gradient(135deg, #ffffff 0%, #f4fbf8 100%)", border: "1px solid #e1eeea" }}
                            >
                                <div style={{ width: "52px", height: "52px", borderRadius: "50%", background: "#e5f6ef", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                    <BedDouble size={24} />
                                </div>
                                <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#334155" }}>Admitted Ward Beds</div>
                                    <div style={{ fontSize: "26px", fontWeight: 800, color: "#0f172a", lineHeight: 1.2, marginTop: "2px" }}>{activeBedCount}</div>
                                </div>
                                <span style={{ width: "30px", height: "30px", borderRadius: "50%", background: "#e9f7f2", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                    <ChevronRight size={16} />
                                </span>
                            </div>

                            <div
                                className="stat-card"
                                style={{ borderRadius: "20px", padding: "18px 20px", display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: "16px", background: "linear-gradient(135deg, #ffffff 0%, #f4fbf8 100%)", border: "1px solid #e1eeea" }}
                            >
                                <div style={{ width: "52px", height: "52px", borderRadius: "50%", background: "#e5f6ef", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                    <Building2 size={24} />
                                </div>
                                <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#334155" }}>Assigned Department</div>
                                    <div style={{ fontSize: "20px", fontWeight: 800, color: "#0f172a", lineHeight: 1.25, marginTop: "4px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                        {nurseProfile.department}
                                    </div>
                                </div>
                                <span style={{ width: "30px", height: "30px", borderRadius: "50%", background: "#e9f7f2", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                    <ChevronRight size={16} />
                                </span>
                            </div>
                        </div>
                    )}

                    {/* TAB 1: ADMISSIONS */}
                    {activeTab === "admissions" && (
                        <div className="panel-box" style={{ borderRadius: "22px", padding: "24px 26px", border: "1px solid #e2ece9" }}>
                            {/* Panel Header Row */}
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "14px", flexWrap: "wrap", marginBottom: "16px" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                    <div style={{ width: "38px", height: "38px", borderRadius: "12px", background: "#e5f6ef", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                        <BedDouble size={20} />
                                    </div>
                                    <div style={{ fontSize: "18.5px", fontWeight: 800, color: "#0f172a", letterSpacing: "-0.3px" }}>
                                        Doctor Admission Orders &amp; Ward Care ({filteredAdmissions.length})
                                    </div>
                                </div>

                                <div style={{ display: "flex", alignItems: "center", gap: "10px", position: "relative" }}>
                                    <button
                                        type="button"
                                        onClick={() => setShowFilterDropdown((prev) => !prev)}
                                        style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "8px 15px", borderRadius: "999px", border: "1px solid #d5e8e1", background: "#f2faf6", color: "#0a4a3f", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
                                    >
                                        <Filter size={14} />
                                        <span>Filter</span>
                                        <ChevronDown size={14} />
                                    </button>

                                    {showFilterDropdown && (
                                        <div style={{ position: "absolute", top: "42px", right: "105px", width: "175px", background: "#ffffff", borderRadius: "14px", border: "1px solid #e2ece9", boxShadow: "0 14px 34px rgba(15,23,42,0.14)", padding: "6px", zIndex: 40 }}>
                                            {[
                                                { id: "all", label: `All (${admissions.length})` },
                                                { id: "pending", label: `Pending (${assignedCount})` },
                                                { id: "admitted", label: `Admitted (${activeBedCount})` },
                                                { id: "discharged", label: `Discharged (${dischargedCount})` },
                                            ].map((opt) => (
                                                <button
                                                    key={opt.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setAdmissionStatusFilter(opt.id);
                                                        setShowFilterDropdown(false);
                                                    }}
                                                    style={{ width: "100%", padding: "8px 11px", borderRadius: "9px", border: "none", background: admissionStatusFilter === opt.id ? "#e5f6ef" : "transparent", color: admissionStatusFilter === opt.id ? "#065f46" : "#334155", fontSize: "12.5px", fontWeight: 700, cursor: "pointer", textAlign: "left" }}
                                                >
                                                    {opt.label}
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                    <button
                                        type="button"
                                        disabled={refreshing}
                                        onClick={handleRefresh}
                                        style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "8px 16px", borderRadius: "999px", border: "1px solid #d5e8e1", background: "#f2faf6", color: "#0a4a3f", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
                                    >
                                        <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
                                        <span>Refresh</span>
                                    </button>
                                </div>
                            </div>

                            {/* Status Filter Pills Row */}
                            <div style={{ display: "flex", gap: "10px", marginBottom: "18px", flexWrap: "wrap" }}>
                                {[
                                    { id: "all", label: `All (${admissions.length})`, icon: LayoutGrid },
                                    { id: "pending", label: `Pending (${assignedCount})`, icon: Clock },
                                    { id: "admitted", label: `Admitted (${activeBedCount})`, icon: Check },
                                    ...(dischargedCount > 0 ? [{ id: "discharged", label: `Discharged (${dischargedCount})`, icon: CheckCircle2 }] : []),
                                ].map((pill) => {
                                    const PIcon = pill.icon;
                                    const active = admissionStatusFilter === pill.id;
                                    return (
                                        <button
                                            key={pill.id}
                                            type="button"
                                            onClick={() => setAdmissionStatusFilter(pill.id)}
                                            style={{
                                                display: "inline-flex",
                                                alignItems: "center",
                                                gap: "7px",
                                                padding: "8px 18px",
                                                borderRadius: "999px",
                                                fontSize: "13px",
                                                fontWeight: 700,
                                                cursor: "pointer",
                                                border: active ? "1px solid #0d5c45" : "1px solid #e2ece9",
                                                background: active ? "linear-gradient(135deg, #136e53, #0b523d)" : "#f3f9f6",
                                                color: active ? "#ffffff" : "#334155",
                                                boxShadow: active ? "0 5px 14px rgba(13, 92, 69, 0.25)" : "none",
                                                transition: "all 0.15s ease",
                                            }}
                                        >
                                            <PIcon size={14} />
                                            <span>{pill.label}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Modern Admissions Table */}
                            <div className="table-responsive" style={{ borderRadius: "16px", border: "1px solid #e6f0ed", overflow: "hidden" }}>
                                <table className="custom-table" style={{ margin: 0 }}>
                                    <thead>
                                        <tr style={{ background: "#edf6f2" }}>
                                            <th style={{ padding: "13px 16px", fontSize: "11.5px", fontWeight: 800, color: "#3b655c", letterSpacing: "0.06em" }}>PATIENT NAME</th>
                                            <th style={{ padding: "13px 14px", fontSize: "11.5px", fontWeight: 800, color: "#3b655c", letterSpacing: "0.06em" }}>ATTENDING DOCTOR</th>
                                            <th style={{ padding: "13px 14px", fontSize: "11.5px", fontWeight: 800, color: "#3b655c", letterSpacing: "0.06em" }}>TARGET WARD</th>
                                            <th style={{ padding: "13px 14px", fontSize: "11.5px", fontWeight: 800, color: "#3b655c", letterSpacing: "0.06em" }}>ADMISSION REASON &amp; DIRECTIVES</th>
                                            <th style={{ padding: "13px 14px", fontSize: "11.5px", fontWeight: 800, color: "#3b655c", letterSpacing: "0.06em" }}>STATUS</th>
                                            <th style={{ padding: "13px 16px", fontSize: "11.5px", fontWeight: 800, color: "#3b655c", letterSpacing: "0.06em", textAlign: "right" }}>NURSE ACTIONS</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paginatedAdmissions.length > 0 ? (
                                            paginatedAdmissions.map((adm) => {
                                                const isAdmitted = adm.status === "Admitted";
                                                const isOrdered = adm.status === "Admission Ordered";
                                                const isDischarged = adm.status === "Discharged";
                                                const hasRealWard = adm.ward && adm.ward !== "TBD" && adm.ward !== "Discharged";

                                                return (
                                                    <tr key={adm.id} style={{ borderTop: "1px solid #edf3f1" }}>
                                                        <td style={{ padding: "14px 16px" }}>
                                                            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                                                <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: "#e2e8f0", color: "#64748b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                                    <UserRound size={16} />
                                                                </div>
                                                                <span style={{ fontWeight: 800, color: "#0f172a", fontSize: "13.5px" }}>{adm.patientName}</span>
                                                            </div>
                                                        </td>
                                                        <td style={{ padding: "14px", fontWeight: 600, color: "#334155", fontSize: "13px" }}>
                                                            {formatDoctorLabel(adm.doctorName)}
                                                        </td>
                                                        <td style={{ padding: "14px" }}>
                                                            <span
                                                                style={{
                                                                    display: "inline-flex",
                                                                    padding: "4px 12px",
                                                                    borderRadius: "999px",
                                                                    fontSize: "12px",
                                                                    fontWeight: 700,
                                                                    background: hasRealWard ? "#e8f2fe" : "#f1f5f9",
                                                                    color: hasRealWard ? "#1d4ed8" : "#64748b",
                                                                    border: hasRealWard ? "1px solid #bfdbfe" : "1px solid #e2e8f0",
                                                                }}
                                                            >
                                                                {adm.ward || "TBD"}
                                                            </span>
                                                        </td>
                                                        <td style={{ padding: "14px", fontSize: "13px", color: "#475569", maxWidth: "280px" }}>
                                                            {adm.admissionReason || adm.nurseNotes || "Doctor ordered hospital admission"}
                                                        </td>
                                                        <td style={{ padding: "14px" }}>
                                                            <span
                                                                style={{
                                                                    display: "inline-flex",
                                                                    alignItems: "center",
                                                                    gap: "6px",
                                                                    padding: "5px 12px",
                                                                    borderRadius: "999px",
                                                                    fontSize: "12px",
                                                                    fontWeight: 700,
                                                                    background: isAdmitted ? "#dcfce7" : isDischarged ? "#f1f5f9" : "#fef3c7",
                                                                    color: isAdmitted ? "#15803d" : isDischarged ? "#475569" : "#b45309",
                                                                    border: `1px solid ${isAdmitted ? "#bbf7d0" : isDischarged ? "#cbd5e1" : "#fde68a"}`,
                                                                    whiteSpace: "nowrap",
                                                                }}
                                                            >
                                                                <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: isAdmitted ? "#16a34a" : isDischarged ? "#64748b" : "#f59e0b" }} />
                                                                <span>{adm.status}</span>
                                                            </span>
                                                        </td>
                                                        <td style={{ padding: "14px 16px", textAlign: "right" }}>
                                                            <div style={{ display: "inline-flex", gap: "8px", justifyContent: "flex-end", alignItems: "center" }}>
                                                                {/* View button on every row */}
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setViewingAdmission(adm)}
                                                                    style={{
                                                                        display: "inline-flex",
                                                                        alignItems: "center",
                                                                        gap: "5px",
                                                                        padding: "7px 14px",
                                                                        borderRadius: "999px",
                                                                        border: "1px solid #d5e5df",
                                                                        background: "#ffffff",
                                                                        color: "#0f172a",
                                                                        fontSize: "12.5px",
                                                                        fontWeight: 700,
                                                                        cursor: "pointer",
                                                                    }}
                                                                >
                                                                    <Eye size={14} />
                                                                    <span>View</span>
                                                                </button>

                                                                {/* Pending -> Admit button */}
                                                                {isOrdered && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => openAssignBedModal(adm)}
                                                                        style={{
                                                                            display: "inline-flex",
                                                                            alignItems: "center",
                                                                            gap: "5px",
                                                                            padding: "7px 16px",
                                                                            borderRadius: "999px",
                                                                            border: "none",
                                                                            background: "linear-gradient(135deg, #136e53, #0b523d)",
                                                                            color: "#ffffff",
                                                                            fontSize: "12.5px",
                                                                            fontWeight: 700,
                                                                            cursor: "pointer",
                                                                            boxShadow: "0 4px 12px rgba(13, 110, 83, 0.24)",
                                                                        }}
                                                                    >
                                                                        <Check size={14} />
                                                                        <span>Admit</span>
                                                                    </button>
                                                                )}

                                                                {/* Admitted -> Discharge button ONLY (never Admit again!) */}
                                                                {isAdmitted && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleDischarge(adm.id)}
                                                                        style={{
                                                                            display: "inline-flex",
                                                                            alignItems: "center",
                                                                            gap: "5px",
                                                                            padding: "7px 15px",
                                                                            borderRadius: "999px",
                                                                            border: "1px solid #fecaca",
                                                                            background: "#fef2f2",
                                                                            color: "#dc2626",
                                                                            fontSize: "12.5px",
                                                                            fontWeight: 700,
                                                                            cursor: "pointer",
                                                                        }}
                                                                    >
                                                                        <LogOut size={13} />
                                                                        <span>Discharge</span>
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        ) : (
                                            <tr>
                                                <td colSpan={6} style={{ textAlign: "center", color: "#94a3b8", padding: "32px" }}>
                                                    No hospital admission orders match your current filter.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Pagination Footer Row */}
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", marginTop: "16px", flexWrap: "wrap", fontSize: "12.5px", color: "#64748b" }}>
                                <div>
                                    {filteredAdmissions.length > 0
                                        ? `Showing ${(safeAdmPage - 1) * admPageSize + 1} – ${Math.min(safeAdmPage * admPageSize, filteredAdmissions.length)} of ${filteredAdmissions.length} entries`
                                        : "Showing 0 entries"}
                                </div>

                                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                    <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                                        <button
                                            type="button"
                                            disabled={safeAdmPage <= 1}
                                            onClick={() => setAdmPage((p) => Math.max(1, p - 1))}
                                            style={{ width: "30px", height: "30px", borderRadius: "50%", border: "1px solid #e2ece9", background: "#ffffff", color: "#334155", display: "flex", alignItems: "center", justifyContent: "center", cursor: safeAdmPage <= 1 ? "not-allowed" : "pointer", opacity: safeAdmPage <= 1 ? 0.45 : 1 }}
                                        >
                                            <ChevronLeft size={15} />
                                        </button>
                                        <span style={{ width: "30px", height: "30px", borderRadius: "50%", background: "#0b523d", color: "#ffffff", fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                                            {safeAdmPage}
                                        </span>
                                        <button
                                            type="button"
                                            disabled={safeAdmPage >= totalAdmPages}
                                            onClick={() => setAdmPage((p) => Math.min(totalAdmPages, p + 1))}
                                            style={{ width: "30px", height: "30px", borderRadius: "50%", border: "1px solid #e2ece9", background: "#ffffff", color: "#334155", display: "flex", alignItems: "center", justifyContent: "center", cursor: safeAdmPage >= totalAdmPages ? "not-allowed" : "pointer", opacity: safeAdmPage >= totalAdmPages ? 0.45 : 1 }}
                                        >
                                            <ChevronRight size={15} />
                                        </button>
                                    </div>

                                    <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                                        <span>Items per page:</span>
                                        <select
                                            value={admPageSize}
                                            onChange={(e) => setAdmPageSize(Number(e.target.value))}
                                            style={{ padding: "5px 10px", borderRadius: "8px", border: "1px solid #dce7e4", background: "#ffffff", color: "#0f172a", fontSize: "12.5px", fontWeight: 700, cursor: "pointer" }}
                                        >
                                            <option value={5}>5</option>
                                            <option value={10}>10</option>
                                            <option value={20}>20</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* View Admission Details Modal */}
                            {viewingAdmission && (
                                <div
                                    style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.56)", backdropFilter: "blur(6px)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 2000, padding: "16px" }}
                                    onClick={(e) => { if (e.target === e.currentTarget) setViewingAdmission(null); }}
                                >
                                    <div style={{ background: "#ffffff", borderRadius: "22px", padding: "24px 26px", maxWidth: "500px", width: "100%", boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)", border: "1px solid #e2ece9" }}>
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "16px" }}>
                                            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                                <div style={{ width: "42px", height: "42px", borderRadius: "14px", background: "#e5f6ef", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                    <BedDouble size={22} />
                                                </div>
                                                <div>
                                                    <div style={{ fontSize: "11px", fontWeight: 700, color: "#0b6e5b", textTransform: "uppercase", letterSpacing: "0.06em" }}>Ward Admission Record</div>
                                                    <h3 style={{ fontSize: "18.5px", fontWeight: 800, color: "#0f172a", margin: "2px 0 0" }}>{viewingAdmission.patientName}</h3>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setViewingAdmission(null)}
                                                style={{ background: "#f1f5f9", border: "none", width: "32px", height: "32px", borderRadius: "50%", color: "#64748b", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                                            >
                                                <X size={16} />
                                            </button>
                                        </div>

                                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", background: "#f4fbf8", border: "1px solid #d5ece4", borderRadius: "14px", padding: "14px", marginBottom: "14px", fontSize: "13px" }}>
                                            <div>
                                                <span style={{ color: "#64748b", fontSize: "11.5px" }}>Attending Doctor</span>
                                                <div style={{ fontWeight: 700, color: "#0f172a", marginTop: "2px" }}>{formatDoctorLabel(viewingAdmission.doctorName)}</div>
                                            </div>
                                            <div>
                                                <span style={{ color: "#64748b", fontSize: "11.5px" }}>Status</span>
                                                <div style={{ fontWeight: 700, color: viewingAdmission.status === "Admitted" ? "#15803d" : viewingAdmission.status === "Discharged" ? "#475569" : "#b45309", marginTop: "2px" }}>
                                                    {viewingAdmission.status}
                                                </div>
                                            </div>
                                            <div>
                                                <span style={{ color: "#64748b", fontSize: "11.5px" }}>Ward / Bed</span>
                                                <div style={{ fontWeight: 700, color: "#1d4ed8", marginTop: "2px" }}>{viewingAdmission.ward || "TBD"}</div>
                                            </div>
                                            <div>
                                                <span style={{ color: "#64748b", fontSize: "11.5px" }}>Order Date</span>
                                                <div style={{ fontWeight: 700, color: "#0f172a", marginTop: "2px" }}>
                                                    {viewingAdmission.admittedAt ? new Date(viewingAdmission.admittedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Today"}
                                                </div>
                                            </div>
                                        </div>

                                        <div style={{ marginBottom: "18px" }}>
                                            <div style={{ fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>Admission Reason &amp; Clinical Directives</div>
                                            <div style={{ padding: "12px 14px", borderRadius: "12px", background: "#f8fafc", border: "1px solid #e2e8f0", fontSize: "13px", color: "#334155", lineHeight: 1.55 }}>
                                                {viewingAdmission.admissionReason || viewingAdmission.nurseNotes || "Doctor ordered hospital admission"}
                                            </div>
                                        </div>

                                        <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", flexWrap: "wrap" }}>
                                            {viewingAdmission.status === "Admission Ordered" && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const target = viewingAdmission;
                                                        setViewingAdmission(null);
                                                        openAssignBedModal(target);
                                                    }}
                                                    style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "10px 18px", borderRadius: "999px", border: "none", background: "linear-gradient(135deg, #136e53, #0b523d)", color: "#ffffff", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
                                                >
                                                    <Check size={14} />
                                                    <span>Assign Bed &amp; Admit</span>
                                                </button>
                                            )}

                                            {viewingAdmission.status === "Admitted" && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setVitalsForm((prev) => ({
                                                                ...prev,
                                                                patientId: viewingAdmission.patientId || "",
                                                                admissionId: viewingAdmission.id || "",
                                                                patientName: viewingAdmission.patientName || "",
                                                            }));
                                                            setViewingAdmission(null);
                                                            setActiveTab("vitals");
                                                        }}
                                                        style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "10px 16px", borderRadius: "999px", border: "1px solid #ccebe0", background: "#edf8f3", color: "#0b6e5b", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
                                                    >
                                                        <HeartPulse size={14} />
                                                        <span>Log Vitals</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const targetId = viewingAdmission.id;
                                                            setViewingAdmission(null);
                                                            handleDischarge(targetId);
                                                        }}
                                                        style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "10px 18px", borderRadius: "999px", border: "1px solid #fecaca", background: "#fef2f2", color: "#dc2626", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
                                                    >
                                                        <LogOut size={14} />
                                                        <span>Discharge Patient</span>
                                                    </button>
                                                </>
                                            )}

                                            <button
                                                type="button"
                                                onClick={() => setViewingAdmission(null)}
                                                style={{ padding: "10px 18px", borderRadius: "999px", border: "1px solid #cbd5e1", background: "#ffffff", color: "#475569", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
                                            >
                                                Close
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* TAB 2: VITALS */}
                    {activeTab === "vitals" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>

                            {/* Stats Row */}
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "14px" }}>
                                {/* Pending Admitted Patients */}
                                <div
                                    onClick={() => {
                                        setActiveTab("admissions");
                                        setAdmissionStatusFilter("pending");
                                    }}
                                    style={{
                                        background: "linear-gradient(135deg, #ffffff 0%, #f4fbf8 100%)",
                                        border: "1px solid #e1eeea", borderRadius: "18px",
                                        padding: "16px 18px", display: "flex", alignItems: "center", gap: "14px",
                                        cursor: "pointer"
                                    }}>
                                    <div style={{ width: "46px", height: "46px", borderRadius: "50%", background: "#e5f6ef", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                        <ClipboardList size={22} />
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontSize: "12px", fontWeight: 700, color: "#64748b" }}>Pending Admitted Patients</div>
                                        <div style={{ fontSize: "26px", fontWeight: 800, color: "#0f172a", lineHeight: 1.1, marginTop: "2px" }}>{assignedCount}</div>
                                    </div>
                                    <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "#e9f7f2", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                        <ChevronRight size={15} />
                                    </span>
                                </div>
                                {/* Admitted Patients */}
                                <div
                                    onClick={() => {
                                        setActiveTab("admissions");
                                        setAdmissionStatusFilter("admitted");
                                    }}
                                    style={{
                                        background: "linear-gradient(135deg, #ffffff 0%, #f4fbf8 100%)",
                                        border: "1px solid #e1eeea", borderRadius: "18px",
                                        padding: "16px 18px", display: "flex", alignItems: "center", gap: "14px",
                                        cursor: "pointer"
                                    }}>
                                    <div style={{ width: "46px", height: "46px", borderRadius: "50%", background: "#e5f6ef", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                        <BedDouble size={22} />
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontSize: "12px", fontWeight: 700, color: "#64748b" }}>Admitted Patients</div>
                                        <div style={{ fontSize: "26px", fontWeight: 800, color: "#0f172a", lineHeight: 1.1, marginTop: "2px" }}>{activeBedCount}</div>
                                    </div>
                                    <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "#e9f7f2", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                        <ChevronRight size={15} />
                                    </span>
                                </div>
                                {/* Critical Alerts */}
                                <div
                                    onClick={() => setActiveTab("alerts")}
                                    style={{
                                        background: activeNurseAlertsCount > 0 ? "linear-gradient(135deg, #fff5f5 0%, #fee2e2 100%)" : "linear-gradient(135deg, #ffffff 0%, #f4fbf8 100%)",
                                        border: activeNurseAlertsCount > 0 ? "1px solid #fecaca" : "1px solid #e1eeea",
                                        borderRadius: "18px", padding: "16px 18px",
                                        display: "flex", alignItems: "center", gap: "14px", cursor: "pointer"
                                    }}>
                                    <div style={{ width: "46px", height: "46px", borderRadius: "50%", background: activeNurseAlertsCount > 0 ? "#fee2e2" : "#e5f6ef", color: activeNurseAlertsCount > 0 ? "#dc2626" : "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                        <AlertTriangle size={22} />
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontSize: "12px", fontWeight: 700, color: "#64748b" }}>Critical Alerts</div>
                                        <div style={{ fontSize: "26px", fontWeight: 800, color: activeNurseAlertsCount > 0 ? "#dc2626" : "#0f172a", lineHeight: 1.1, marginTop: "2px" }}>{activeNurseAlertsCount}</div>
                                    </div>
                                    <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "#fef2f2", color: "#dc2626", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                        <ChevronRight size={15} />
                                    </span>
                                </div>
                                {/* Assigned Department */}
                                <div style={{
                                    background: "linear-gradient(135deg, #ffffff 0%, #f4fbf8 100%)",
                                    border: "1px solid #e1eeea", borderRadius: "18px",
                                    padding: "16px 18px", display: "flex", alignItems: "center", gap: "14px"
                                }}>
                                    <div style={{ width: "46px", height: "46px", borderRadius: "50%", background: "#e5f6ef", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                        <Building2 size={22} />
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontSize: "12px", fontWeight: 700, color: "#64748b" }}>Assigned Department</div>
                                        <div style={{ fontSize: "18px", fontWeight: 800, color: "#0f172a", lineHeight: 1.25, marginTop: "4px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                            {nurseProfile.department}
                                        </div>
                                    </div>
                                    <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "#e9f7f2", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                        <ChevronRight size={15} />
                                    </span>
                                </div>
                            </div>

                            {/* Record Vitals Card */}
                            <div style={{ background: "#ffffff", borderRadius: "20px", border: "1px solid #e2ece9", padding: "24px 26px" }}>
                                {/* Section Header */}
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                        <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "#e5f6ef", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                            <Activity size={18} />
                                        </div>
                                        <span style={{ fontSize: "17px", fontWeight: 800, color: "#0f172a" }}>Record Patient Vitals &amp; Clinical Observations</span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => document.getElementById("session-vitals-feed")?.scrollIntoView({ behavior: "smooth" })}
                                        style={{ display: "inline-flex", alignItems: "center", gap: "7px", padding: "8px 16px", borderRadius: "999px", border: "1px solid #d5e8e1", background: "#f2faf6", color: "#0a4a3f", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
                                    >
                                        <ClipboardList size={15} />
                                        View Logs
                                    </button>
                                </div>

                                <form onSubmit={handleRecordVitals} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                                    {/* Patient Selector + Info Card row */}
                                    <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "14px", alignItems: "start" }}>
                                        <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
                                            <label style={{ fontSize: "13px", fontWeight: 700, color: "#334155" }}>Select Admitted Patient</label>
                                            <div style={{ position: "relative" }}>
                                                <div style={{ position: "absolute", left: "14px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8", pointerEvents: "none" }}>
                                                    <UserRound size={16} />
                                                </div>
                                                <select
                                                    required
                                                    value={vitalsForm.patientName}
                                                    onChange={e => {
                                                        const sel = admissions.find(a => a.status === "Admitted" && a.patientName === e.target.value)
                                                            || admissions.find(a => a.patientName === e.target.value);
                                                        setVitalsForm({
                                                            ...vitalsForm,
                                                            patientId: sel?.patientId || "",
                                                            admissionId: sel?.id || "",
                                                            patientName: e.target.value
                                                        });
                                                    }}
                                                    style={{ width: "100%", padding: "12px 14px 12px 40px", border: "1px solid #d5e0dc", borderRadius: "12px", outline: "none", fontSize: "14px", fontFamily: "inherit", background: "#fafcfb", color: "#1e293b", appearance: "none", cursor: "pointer" }}
                                                >
                                                    <option value="">-- Choose Patient --</option>
                                                    {admissions.filter(a => a.status === "Admitted").map(a => (
                                                        <option key={a.id} value={a.patientName}>
                                                            {a.patientName} ({a.ward})
                                                        </option>
                                                    ))}
                                                </select>
                                                <div style={{ position: "absolute", right: "14px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8", pointerEvents: "none" }}>
                                                    <ChevronDown size={16} />
                                                </div>
                                            </div>
                                        </div>
                                        {/* Info tip card */}
                                        <div style={{ display: "flex", alignItems: "center", gap: "12px", background: "#e8f5e9", border: "1px solid #c8e6c9", borderRadius: "14px", padding: "14px 16px", minWidth: "240px", maxWidth: "280px" }}>
                                            <div style={{ width: "34px", height: "34px", borderRadius: "50%", background: "#15803d", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                <AlertCircle size={18} color="#ffffff" />
                                            </div>
                                            <div style={{ fontSize: "12.5px", color: "#166534", fontWeight: 600, lineHeight: 1.4 }}>
                                                Ensure all vitals are recorded accurately for better patient care.
                                            </div>
                                        </div>
                                    </div>

                                    {/* 5 Vital Spinner Cards in one row */}
                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "12px" }}>
                                        {/* Blood Pressure */}
                                        {[
                                            { key: "bloodPressure", label: "Blood Pressure", unit: "mmHg", emoji: "🩸", color: "#ef4444", bg: "#fef2f2", step: null, isText: true },
                                            { key: "pulseRate", label: "Pulse Rate", unit: "BPM", emoji: "💚", color: "#10b981", bg: "#ecfdf5", step: 1, isText: false },
                                            { key: "temperature", label: "Temperature", unit: "°F", emoji: "🌡️", color: "#f97316", bg: "#fff7ed", step: 0.1, isText: false },
                                            { key: "spO2", label: "SpO2 Oxygen", unit: "%", emoji: "💧", color: "#3b82f6", bg: "#eff6ff", step: 1, isText: false },
                                            { key: "respiratoryRate", label: "Respiratory Rate", unit: "/min", emoji: "🫁", color: "#8b5cf6", bg: "#f5f3ff", step: 1, isText: false },
                                        ].map(({ key, label, unit, emoji, color, bg, step, isText }) => (
                                            <div key={key} style={{ background: "#ffffff", border: "1px solid #e8edf0", borderRadius: "14px", padding: "14px 12px", display: "flex", flexDirection: "column", gap: "6px", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
                                                <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                                                    <span style={{ fontSize: "18px", lineHeight: 1 }}>{emoji}</span>
                                                    <span style={{ fontSize: "11.5px", fontWeight: 700, color: "#64748b" }}>{label}</span>
                                                </div>
                                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px", marginTop: "4px" }}>
                                                    <div style={{ flex: 1 }}>
                                                        {isText ? (
                                                            <input
                                                                type="text"
                                                                required
                                                                value={vitalsForm[key]}
                                                                onChange={e => setVitalsForm(prev => ({ ...prev, [key]: e.target.value }))}
                                                                style={{ width: "100%", border: "none", outline: "none", fontSize: "20px", fontWeight: 800, color: "#0f172a", background: "transparent", fontFamily: "inherit" }}
                                                            />
                                                        ) : (
                                                            <input
                                                                type="number"
                                                                required
                                                                step={step}
                                                                value={vitalsForm[key]}
                                                                onChange={e => setVitalsForm(prev => ({ ...prev, [key]: e.target.value }))}
                                                                style={{ width: "100%", border: "none", outline: "none", fontSize: "20px", fontWeight: 800, color: "#0f172a", background: "transparent", fontFamily: "inherit", MozAppearance: "textfield" }}
                                                            />
                                                        )}
                                                        <div style={{ fontSize: "11px", color: "#94a3b8", fontWeight: 600, marginTop: "1px" }}>{unit}</div>
                                                    </div>
                                                    {/* Spinner buttons */}
                                                    {!isText && (
                                                        <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    const val = parseFloat(vitalsForm[key]) || 0;
                                                                    setVitalsForm(prev => ({ ...prev, [key]: String(Math.round((val + (step || 1)) * 100) / 100) }));
                                                                }}
                                                                style={{ width: "26px", height: "22px", borderRadius: "6px", border: "1px solid #e2e8f0", background: "#f8fafc", color: "#475569", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: 800, lineHeight: 1 }}
                                                            >▲</button>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    const val = parseFloat(vitalsForm[key]) || 0;
                                                                    setVitalsForm(prev => ({ ...prev, [key]: String(Math.round((val - (step || 1)) * 100) / 100) }));
                                                                }}
                                                                style={{ width: "26px", height: "22px", borderRadius: "6px", border: "1px solid #e2e8f0", background: "#f8fafc", color: "#475569", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: 800, lineHeight: 1 }}
                                                            >▼</button>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Notes */}
                                    <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                            <FileText size={15} color="#64748b" />
                                            <label style={{ fontSize: "13px", fontWeight: 700, color: "#334155" }}>Nursing Clinical Notes &amp; Observations</label>
                                        </div>
                                        <textarea
                                            rows={3}
                                            required
                                            value={vitalsForm.notes}
                                            onChange={e => setVitalsForm({ ...vitalsForm, notes: e.target.value })}
                                            placeholder="Enter notes, observations, or any special remarks..."
                                            style={{ padding: "13px 14px", border: "1px solid #d5e0dc", borderRadius: "12px", outline: "none", fontSize: "13.5px", fontFamily: "inherit", resize: "vertical", background: "#fafcfb", color: "#334155", lineHeight: 1.5 }}
                                        />
                                    </div>

                                    {/* Action Buttons */}
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", paddingTop: "4px" }}>
                                        <button
                                            type="button"
                                            onClick={() => setVitalsForm({
                                                patientId: "", admissionId: "", patientName: "",
                                                bloodPressure: "120/80", pulseRate: "75", respiratoryRate: "16",
                                                temperature: "98.6", spO2: "98", notes: "", isEscalation: false
                                            })}
                                            style={{ display: "inline-flex", alignItems: "center", gap: "8px", padding: "11px 22px", borderRadius: "10px", border: "1px solid #d5e0dc", background: "#ffffff", color: "#475569", fontSize: "13.5px", fontWeight: 700, cursor: "pointer" }}
                                        >
                                            <RefreshCw size={15} />
                                            Reset
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={submittingVitals}
                                            style={{
                                                display: "inline-flex", alignItems: "center", gap: "10px",
                                                padding: "11px 28px", borderRadius: "10px", border: "none",
                                                background: submittingVitals ? "#94a3b8" : "linear-gradient(135deg, #15803d, #166534)",
                                                color: "#ffffff", fontSize: "14px", fontWeight: 800,
                                                cursor: submittingVitals ? "not-allowed" : "pointer",
                                                opacity: submittingVitals ? 0.75 : 1,
                                                boxShadow: submittingVitals ? "none" : "0 4px 14px rgba(21,128,61,0.35)",
                                                letterSpacing: "0.01em"
                                            }}
                                        >
                                            <ClipboardList size={16} />
                                            {submittingVitals ? "Saving Vitals..." : "Save Vitals Log Entry →"}
                                        </button>
                                    </div>
                                </form>
                            </div>

                            {/* Session Vitals Feed */}
                            {vitalsLogs.length > 0 && (
                                <div id="session-vitals-feed" style={{ background: "#ffffff", borderRadius: "20px", border: "1px solid #e2ece9", padding: "20px 24px" }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px" }}>
                                        <div style={{ width: "34px", height: "34px", borderRadius: "10px", background: "#eff6ff", color: "#3b82f6", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                            <FileText size={17} />
                                        </div>
                                        <span style={{ fontSize: "15px", fontWeight: 800, color: "#0f172a" }}>Session Vitals Feed</span>
                                    </div>
                                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                                        {vitalsLogs.map((vl, idx) => (
                                            <div key={idx} style={{ padding: "14px 16px", borderRadius: "12px", background: "#f8fafc", border: "1px solid #e2e8f0" }}>
                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "3px" }}>
                                                    <span style={{ fontWeight: 800, color: "#0f172a", fontSize: "13.5px" }}>{vl.patientName || "Patient"}</span>
                                                    <span style={{ fontSize: "12px", color: "#64748b" }}>{vl.loggedAt || (vl.recordedAt ? new Date(vl.recordedAt).toLocaleTimeString() : new Date().toLocaleTimeString())}</span>
                                                </div>
                                                <div style={{ fontSize: "13px", color: "#334155" }}>{vl.vitalsNotes || vl.vitals}</div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* TAB: NURSE CRITICAL ALERTS */}
                    {activeTab === "alerts" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                            {/* Top 3 Summary Cards */}
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "18px" }}>
                                {/* Active Critical Alerts */}
                                <div
                                    onClick={() => setAlertStatusFilter("active")}
                                    style={{
                                        cursor: "pointer",
                                        borderRadius: "20px",
                                        padding: "18px 20px",
                                        display: "flex",
                                        flexDirection: "row",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        gap: "16px",
                                        background: "linear-gradient(135deg, #ffffff 0%, #fff8f8 100%)",
                                        border: "1px solid #f3e1e1",
                                        boxShadow: "0 4px 14px rgba(15, 23, 42, 0.04)",
                                    }}
                                >
                                    <div style={{ width: "52px", height: "52px", borderRadius: "50%", background: "#fee2e2", color: "#dc2626", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                        <AlertTriangle size={24} />
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                                        <div style={{ fontSize: "13px", fontWeight: 700, color: "#475569" }}>Patients with Active Alerts</div>
                                        <div style={{ fontSize: "26px", fontWeight: 800, color: "#0f172a", lineHeight: 1.2, marginTop: "2px" }}>{activeNurseAlertsCount}</div>
                                    </div>
                                    <span style={{ width: "30px", height: "30px", borderRadius: "50%", background: "#f8fafc", color: "#475569", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, border: "1px solid #e2e8f0" }}>
                                        <ChevronRight size={16} />
                                    </span>
                                </div>

                                {/* Awaiting Acknowledgement */}
                                <div
                                    onClick={() => setAlertStatusFilter("active")}
                                    style={{
                                        cursor: "pointer",
                                        borderRadius: "20px",
                                        padding: "18px 20px",
                                        display: "flex",
                                        flexDirection: "row",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        gap: "16px",
                                        background: "linear-gradient(135deg, #ffffff 0%, #fffdf5 100%)",
                                        border: "1px solid #f3ebd5",
                                        boxShadow: "0 4px 14px rgba(15, 23, 42, 0.04)",
                                    }}
                                >
                                    <div style={{ width: "52px", height: "52px", borderRadius: "50%", background: "#fef3c7", color: "#d97706", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                        <Clock size={24} />
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                                        <div style={{ fontSize: "13px", fontWeight: 700, color: "#475569" }}>Awaiting Acknowledgement</div>
                                        <div style={{ fontSize: "26px", fontWeight: 800, color: "#0f172a", lineHeight: 1.2, marginTop: "2px" }}>{awaitingAckAlertsCount}</div>
                                    </div>
                                    <span style={{ width: "30px", height: "30px", borderRadius: "50%", background: "#f8fafc", color: "#475569", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, border: "1px solid #e2e8f0" }}>
                                        <ChevronRight size={16} />
                                    </span>
                                </div>

                                {/* Assigned Department */}
                                <div
                                    style={{
                                        borderRadius: "20px",
                                        padding: "18px 20px",
                                        display: "flex",
                                        flexDirection: "row",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        gap: "16px",
                                        background: "linear-gradient(135deg, #ffffff 0%, #f4fbf8 100%)",
                                        border: "1px solid #e1eeea",
                                        boxShadow: "0 4px 14px rgba(15, 23, 42, 0.04)",
                                    }}
                                >
                                    <div style={{ width: "52px", height: "52px", borderRadius: "50%", background: "#e5f6ef", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                        <Building2 size={24} />
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                                        <div style={{ fontSize: "13px", fontWeight: 700, color: "#475569" }}>Assigned Department</div>
                                        <div style={{ fontSize: "20px", fontWeight: 800, color: "#0f172a", lineHeight: 1.25, marginTop: "4px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                            {nurseProfile.department}
                                        </div>
                                    </div>
                                    <span style={{ width: "30px", height: "30px", borderRadius: "50%", background: "#e9f7f2", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                        <ChevronRight size={16} />
                                    </span>
                                </div>
                            </div>

                            {/* Main Critical Alerts Panel */}
                            <div className="panel-box" style={{ borderRadius: "22px", padding: "24px 26px", border: "1px solid #e2ece9" }}>
                                {/* Panel Header Row */}
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                                        <div style={{ width: "38px", height: "38px", borderRadius: "12px", background: "#f1f5f9", color: "#334155", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                            <Bell size={19} />
                                        </div>
                                        <span style={{ fontSize: "18.5px", fontWeight: 800, color: "#0f172a", letterSpacing: "-0.3px" }}>
                                            Assigned Patient Critical Alerts
                                        </span>
                                        <span style={{ fontSize: "12px", fontWeight: 700, padding: "4px 12px", borderRadius: "999px", background: realtimeConnected ? "#dcfce7" : "#f1f5f9", color: realtimeConnected ? "#047857" : "#64748b", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                                            <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: realtimeConnected ? "#10b981" : "#94a3b8" }} />
                                            <span>{realtimeConnected ? "Live Connected" : "Offline"}</span>
                                        </span>
                                    </div>

                                    <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                                        {!pushEnabled && (
                                            <button
                                                type="button"
                                                onClick={handleEnableNursePush}
                                                style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "8px 14px", borderRadius: "999px", border: "1px solid #a7f3d0", background: "#f0fdf4", color: "#047857", fontSize: "12.5px", fontWeight: 700, cursor: "pointer" }}
                                            >
                                                <Bell size={14} />
                                                <span>Enable Push Alerts</span>
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => setAlertStatusFilter("all")}
                                            style={{ display: "inline-flex", alignItems: "center", gap: "7px", padding: "8px 16px", borderRadius: "999px", border: "1px solid #d5e8e1", background: "#f2faf6", color: "#0a4a3f", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
                                        >
                                            <Eye size={15} />
                                            <span>View All Alerts</span>
                                        </button>
                                    </div>
                                </div>

                                {/* Filter Pills Row */}
                                <div style={{ display: "flex", gap: "10px", marginBottom: "18px", flexWrap: "wrap" }}>
                                    {[
                                        { id: "all", label: `All (${allNurseAlertPatientsCount})`, dotColor: null },
                                        { id: "active", label: `Active (${activeNurseAlertsCount})`, dotColor: "#ef4444" },
                                        { id: "resolved", label: `Resolved (${resolvedNurseAlertsCount})`, dotColor: "#10b981" },
                                    ].map((pill) => {
                                        const active = alertStatusFilter === pill.id;
                                        return (
                                            <button
                                                key={pill.id}
                                                type="button"
                                                onClick={() => setAlertStatusFilter(pill.id)}
                                                style={{
                                                    display: "inline-flex",
                                                    alignItems: "center",
                                                    gap: "7px",
                                                    padding: "8px 18px",
                                                    borderRadius: "999px",
                                                    fontSize: "13px",
                                                    fontWeight: 700,
                                                    cursor: "pointer",
                                                    border: active ? "1px solid #0d5c45" : "1px solid #e2ece9",
                                                    background: active ? "linear-gradient(135deg, #136e53, #0b523d)" : "#f8fafc",
                                                    color: active ? "#ffffff" : "#334155",
                                                    boxShadow: active ? "0 5px 14px rgba(13, 92, 69, 0.22)" : "none",
                                                    transition: "all 0.15s ease",
                                                }}
                                            >
                                                {pill.dotColor ? (
                                                    <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: active ? "#ffffff" : pill.dotColor }} />
                                                ) : (
                                                    <LayoutGrid size={14} />
                                                )}
                                                <span>{pill.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>

                                {/* Alerts List */}
                                {filteredNurseAlerts.length === 0 ? (
                                    <div style={{ padding: "36px", textAlign: "center", color: "#047857", background: "#f0fdf4", borderRadius: "16px", fontWeight: 600, border: "1px solid #d1fae5" }}>
                                        {admittedNurseAlerts.length === 0
                                            ? "No critical alerts for currently admitted patients."
                                            : "No alerts match the selected filter."}
                                    </div>
                                ) : (
                                    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                                        {groupedNurseAlerts.map((patientGroup) => {
                                            const primaryAl = patientGroup.primaryAlert;
                                            const latestById = getNewestPatientNurseLog(patientGroup.patientId, vitalsLogs);
                                            const latestByName = !latestById && patientGroup.patientName
                                                ? getNewestNurseLog(...vitalsLogs.filter((log) =>
                                                    String(log?.patientName || "").trim().toLowerCase() === String(patientGroup.patientName).trim().toLowerCase()
                                                ))
                                                : null;
                                            const groupLatestVitals = getNewestNurseLog(
                                                latestById || latestByName,
                                                primaryAl.vitalsSnapshot,
                                                primaryAl.NurseLog
                                            );
                                            const groupMeasurements = getNurseDisplayVitalClassifications(
                                                groupLatestVitals,
                                                nurseAlertRules,
                                                { id: patientGroup.patientId, age: primaryAl.Patient?.age }
                                            );
                                            const groupAbnormalCount = groupMeasurements.filter(
                                                (reading) => reading.severity === "Critical" || reading.severity === "Warning"
                                            ).length;
                                            const hasGroupCritical = groupMeasurements.some((reading) => reading.severity === "Critical")
                                                || patientGroup.alerts.some((alert) => getNurseAlertMeasurementSeverity(alert) === "Critical");
                                            const hasGroupWarning = groupMeasurements.some((reading) => reading.severity === "Warning")
                                                || patientGroup.alerts.some((alert) => getNurseAlertMeasurementSeverity(alert) === "Warning");

                                            const matchAlertForMetric = (metricKey) => {
                                                const patterns = {
                                                    bloodPressure: /\bbp\b|blood.?pressure/i,
                                                    heartRate: /heart|pulse|\bhr\b/i,
                                                    respiratoryRate: /respiratory|breath|\brr\b/i,
                                                    temperature: /temp|fever/i,
                                                    spO2: /spo2|spo[₂2]|oxygen|\bo2\b/i,
                                                };
                                                const pattern = patterns[metricKey];
                                                return (pattern && patientGroup.alerts.find((a) => pattern.test(String(a.alertType || "")))) || primaryAl;
                                            };

                                            const abnormalTitleForMetric = {
                                                bloodPressure: "Abnormal BP",
                                                heartRate: "Abnormal Heart Rate",
                                                respiratoryRate: "Abnormal Respiratory Rate",
                                                temperature: "Abnormal Body Temperature",
                                                spO2: "Abnormal SpO₂",
                                            };

                                            return (
                                            <div
                                                key={patientGroup.groupKey}
                                                style={{
                                                    overflow: "hidden",
                                                    borderRadius: "16px",
                                                    background: "#ffffff",
                                                    border: "1px solid #e5ece8",
                                                    borderLeft: `5px solid ${hasGroupCritical ? "#dc2626" : hasGroupWarning ? "#d97706" : "#10b981"}`,
                                                    boxShadow: "0 2px 10px rgba(15, 23, 42, 0.04)",
                                                }}
                                            >
                                                <button
                                                    type="button"
                                                    aria-expanded={!collapsedNurseAlertGroups[patientGroup.groupKey]}
                                                    aria-controls={`nurse-alert-records-${patientGroup.groupKey}`}
                                                    aria-label={`${collapsedNurseAlertGroups[patientGroup.groupKey] ? "Show" : "Hide"} abnormal alerts for ${patientGroup.patientName}`}
                                                    onClick={() => setCollapsedNurseAlertGroups((groups) => ({
                                                        ...groups,
                                                        [patientGroup.groupKey]: !groups[patientGroup.groupKey],
                                                    }))}
                                                    style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", padding: "15px 20px", background: "#f8fbf9", border: "none", borderBottom: "1px solid #e5ece8", font: "inherit", textAlign: "left", cursor: "pointer" }}
                                                >
                                                    <div style={{ display: "flex", flexDirection: "column", gap: "6px", minWidth: 0 }}>
                                                        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                                                            <UserRound size={18} color="#0b6e5b" />
                                                            <strong style={{ color: "#0f172a", fontSize: "15px" }}>{patientGroup.patientName}</strong>
                                                            <span style={{ color: "#64748b", fontSize: "12px" }}>Patient ID: {patientGroup.patientId || "Unavailable"}</span>
                                                        </div>
                                                        <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap", color: "#475569", fontSize: "12px" }}>
                                                            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}><BedDouble size={13} />{patientGroup.ward}</span>
                                                            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}><UserCheck size={13} />{patientGroup.assignedDoctor ? formatDoctorLabel(patientGroup.assignedDoctor) : "Unassigned Doctor"}</span>
                                                        </div>
                                                    </div>
                                                    <span style={{ color: "#475569", fontWeight: 700, fontSize: "12px", whiteSpace: "nowrap" }}>
                                                        {groupAbnormalCount} abnormal {groupAbnormalCount === 1 ? "finding" : "findings"} · latest readings
                                                    </span>
                                                    <ChevronDown
                                                        size={18}
                                                        aria-hidden="true"
                                                        style={{ flexShrink: 0, color: "#475569", transform: collapsedNurseAlertGroups[patientGroup.groupKey] ? "rotate(0deg)" : "rotate(180deg)", transition: "transform 0.18s ease" }}
                                                    />
                                                </button>
                                                <div id={`nurse-alert-records-${patientGroup.groupKey}`} hidden={Boolean(collapsedNurseAlertGroups[patientGroup.groupKey])}>
                                                    {groupMeasurements.map((reading, readingIdx) => {
                                                        const al = matchAlertForMetric(reading.key);
                                                        const isPrimaryAlert = readingIdx === 0;
                                                        const isResolved = al.status === "Resolved";
                                                        const isUnderMonitoring = !isResolved && (
                                                            al.status === "Under Review" ||
                                                            al.status === "Acknowledged" ||
                                                            Boolean(al.acknowledgedBy)
                                                        );
                                                        const measurementSeverity = reading.severity || "Normal";
                                                        const isCrit = measurementSeverity === "Critical";
                                                        const isNormal = measurementSeverity === "Normal";
                                                        const severityLabel = measurementSeverity;
                                                        const latestVitalTimestamp = reading.timestamp
                                                            || groupLatestVitals?.recordedAt
                                                            || groupLatestVitals?.createdAt;
                                                        const observationDateTime = formatObservationDateTime(
                                                            latestVitalTimestamp || al.vitalsSnapshot?.recordedAt || al.createdAt || al.NurseLog?.createdAt || al.NurseLog?.loggedAt
                                                        );
                                                        const hasOrdersContent = (orders) => Boolean(
                                                            orders && (
                                                                (Array.isArray(orders.medications) && orders.medications.length > 0) ||
                                                                (Array.isArray(orders.checklist) && orders.checklist.length > 0) ||
                                                                orders.etaNote
                                                            )
                                                        );
                                                        const orderSourceAlert = hasOrdersContent(primaryAl.interimOrders)
                                                            ? primaryAl
                                                            : [...patientGroup.alerts]
                                                                .filter((a) => hasOrdersContent(a.interimOrders))
                                                                .sort((a, b) => new Date(b.interimOrders?.issuedAt || 0) - new Date(a.interimOrders?.issuedAt || 0))[0] || primaryAl;
                                                        const resolvedOrders = orderSourceAlert.interimOrders || null;
                                                        const nurseVerifiedBy = resolvedOrders?.verifiedBy || al.NurseLog?.reviewedBy;
                                                        const nurseVerifiedAt = resolvedOrders?.verifiedAt || al.NurseLog?.reviewedAt;
                                                        const hasInterim = hasOrdersContent(resolvedOrders);
                                                        const checklistDoneCount = Array.isArray(resolvedOrders?.checklist)
                                                            ? resolvedOrders.checklist.filter((c) => c.completed).length
                                                            : 0;
                                                        const totalChecklistCount = Array.isArray(resolvedOrders?.checklist)
                                                            ? resolvedOrders.checklist.length
                                                            : 0;
                                                        const isExpanded = Boolean(expandedAlertIds[primaryAl.id]);
                                                        const matchedAdm = admissions.find(
                                                            (adm) => adm.status === "Admitted" && al.patientId && String(adm.patientId) === String(al.patientId)
                                                        ) || admissions.find(
                                                            (adm) => (al.admissionId && adm.id === al.admissionId) || (al.patientId && String(adm.patientId) === String(al.patientId))
                                                        );
                                                        const latestPatientVitals = groupLatestVitals;
                                                        const latestAlertReading = reading.value !== null && reading.value !== undefined && String(reading.value).trim() !== ""
                                                            ? `${reading.displayValue}${reading.unit ? ` ${reading.unit}` : ""}`
                                                            : null;
                                                        const latestVitalClassifications = groupMeasurements;
                                                        const abnormalVitalFindings = latestVitalClassifications.filter(
                                                            (item) => item.severity === "Critical" || item.severity === "Warning"
                                                        );
                                                        const rawAssignedDoc =
                                                            al.Doctor?.User?.name ||
                                                            matchedAdm?.doctorName ||
                                                            al.interimOrders?.issuedBy ||
                                                            al.escalatedTo ||
                                                            al.acknowledgedBy ||
                                                            al.resolvedBy ||
                                                            "";
                                                        const assignedDoctorLabel = rawAssignedDoc
                                                            ? formatDoctorLabel(rawAssignedDoc)
                                                            : "Unassigned Doctor";
                                                        const rowTitle = isNormal
                                                            ? reading.label
                                                            : (al !== primaryAl && al.alertType
                                                                ? getAlertDisplayTitle(al.alertType, severityLabel)
                                                                : abnormalTitleForMetric[reading.key] || reading.label);

                                                        return (
                                                            <div
                                                                key={`${patientGroup.groupKey}-${reading.key}`}
                                                                style={{
                                                                    background: "#ffffff",
                                                                    borderBottom: readingIdx === groupMeasurements.length - 1 ? "none" : "1px solid #e5ece8",
                                                                    padding: "12px 20px",
                                                                    display: "flex",
                                                                    flexDirection: "column",
                                                                    gap: "8px",
                                                                }}
                                                            >
                                                                {/* Main 4-Column Row */}
                                                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "14px", alignItems: "center" }}>
                                                                    {/* Col 1: Status Icon + Patient Name & Ward */}
                                                                    <div style={{ display: "flex", alignItems: "center", gap: "14px", minWidth: 0 }}>
                                                                        <div
                                                                            style={{
                                                                                width: "34px",
                                                                                height: "34px",
                                                                                borderRadius: "50%",
                                                                                background: isNormal ? "#dcfce7" : isCrit ? "#fee2e2" : "#fef3c7",
                                                                                color: isNormal ? "#15803d" : isCrit ? "#dc2626" : "#d97706",
                                                                                display: "flex",
                                                                                alignItems: "center",
                                                                                justifyContent: "center",
                                                                                flexShrink: 0,
                                                                            }}
                                                                        >
                                                                            {isNormal ? <Check size={17} /> : <Activity size={17} />}
                                                                        </div>
                                                                        <div style={{ minWidth: 0 }}>
                                                                            <span
                                                                                style={{
                                                                                    display: "inline-block",
                                                                                    fontSize: "10px",
                                                                                    fontWeight: 800,
                                                                                    textTransform: "uppercase",
                                                                                    letterSpacing: "0.04em",
                                                                                    padding: "2px 8px",
                                                                                    borderRadius: "999px",
                                                                                    background: isNormal ? "#dcfce7" : isCrit ? "#dc2626" : "#d97706",
                                                                                    color: isNormal ? "#15803d" : "#ffffff",
                                                                                    marginBottom: "4px",
                                                                                }}
                                                                            >
                                                                                {severityLabel}
                                                                            </span>
                                                                            <div style={{ fontSize: "13.5px", fontWeight: 800, color: "#0f172a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                                                                {rowTitle}
                                                                            </div>
                                                                        </div>
                                                                    </div>

                                                                    <div style={{ minWidth: 0 }}>
                                                                        <div style={{ fontSize: "15px", fontWeight: 800, color: isNormal ? "#047857" : isCrit ? "#dc2626" : "#d97706", lineHeight: 1.2 }}>
                                                                            {latestAlertReading || "Value unavailable"}
                                                                        </div>
                                                                        {(latestAlertReading || al.message) && (
                                                                            <div style={{ fontSize: "11px", color: "#64748b", marginTop: "3px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={al.message}>
                                                                                {latestAlertReading
                                                                                    ? `Latest saved reading${latestVitalTimestamp ? ` · ${formatObservationDateTime(latestVitalTimestamp)}` : ""}`
                                                                                    : al.message}
                                                                            </div>
                                                                        )}
                                                                    </div>

                                                                    <div style={{ display: "flex", flexDirection: "column", gap: "4px", alignItems: "flex-start", fontSize: "11px", color: "#475569" }}>
                                                                        <div style={{ display: "flex", alignItems: "center", gap: "5px", flexWrap: "wrap" }}>
                                                                            <Clock size={12} color="#64748b" />
                                                                            <strong>Observed:</strong>
                                                                            <span>{observationDateTime}</span>
                                                                            <span style={{ color: "#475569", fontWeight: 700 }}>
                                                                                · {isResolved ? "Resolved" : isUnderMonitoring ? "Under monitoring" : "Active"}
                                                                            </span>
                                                                        </div>
                                                                        <div>
                                                                            <strong>Nurse verification: </strong>
                                                                            {nurseVerifiedBy
                                                                                ? `Verified by ${nurseVerifiedBy}${nurseVerifiedAt ? ` · ${formatObservationDateTime(nurseVerifiedAt)}` : ""}`
                                                                                : "Pending"}
                                                                        </div>
                                                                        <div>
                                                                            <strong>Doctor acknowledgement: </strong>
                                                                            {al.acknowledgedBy
                                                                                ? `Acknowledged by ${al.acknowledgedBy}${al.acknowledgedAt ? ` · ${formatObservationDateTime(al.acknowledgedAt)}` : ""}`
                                                                                : "Awaiting"}
                                                                        </div>
                                                                        {!isResolved && al.interimOrders?.etaNote && (
                                                                            <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", color: "#854d0e" }}>
                                                                                <Stethoscope size={12} />
                                                                                Doctor ETA: {al.interimOrders.etaNote}
                                                                            </span>
                                                                        )}
                                                                    </div>

                                                                </div>

                                                                {/* Expanded Doctor Interim Orders & Nursing Task Checklist Card */}
                                                                {isPrimaryAlert && isExpanded && (() => {
                                                                    const io = resolvedOrders || {};
                                                                    const medsList = Array.isArray(io.medications) ? io.medications : [];
                                                                    const checkList = Array.isArray(io.checklist) ? io.checklist : [];
                                                                    const progressPct = totalChecklistCount > 0 ? Math.round((checklistDoneCount / totalChecklistCount) * 100) : 0;
                                                                    const formatDateTimeShort = (dt) => {
                                                                        if (!dt) return "—";
                                                                        const d = new Date(dt);
                                                                        return `${d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} • ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
                                                                    };
                                                                    const formatTimeOnly = (dt) => (dt ? new Date(dt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "");

                                                                    return (
                                                                        <div
                                                                            role="presentation"
                                                                            onClick={(event) => {
                                                                                if (event.target === event.currentTarget) setExpandedAlertIds({});
                                                                            }}
                                                                            style={{ position: "fixed", inset: 0, zIndex: 1300, background: "rgba(15, 23, 42, 0.48)", backdropFilter: "blur(3px)", display: "flex", justifyContent: "center", alignItems: "center", padding: "16px" }}
                                                                        >
                                                                            <div
                                                                                ref={carePlanDialogRef}
                                                                                id={`nurse-care-plan-dialog-${al.id}`}
                                                                                role="dialog"
                                                                                aria-modal="true"
                                                                                aria-labelledby={`nurse-care-plan-title-${al.id}`}
                                                                                tabIndex={-1}
                                                                                style={{ width: "100%", maxWidth: "1040px", maxHeight: "90vh", overflowY: "auto", borderRadius: "18px", outline: "none", boxShadow: "0 28px 60px -12px rgba(15, 23, 42, 0.3)" }}
                                                                            >
                                                                                <div style={{ background: "#ffffff", border: "1.5px solid #cde7db", borderRadius: "18px", overflow: "hidden", boxShadow: "0 4px 16px rgba(11, 110, 91, 0.06)" }}>
                                                                                    {/* Top Header Bar */}
                                                                                    <div style={{ background: "linear-gradient(135deg, #f3fbf7 0%, #e7f6ee 100%)", padding: "12px 18px", borderBottom: "1px solid #d5e8e1", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                                                                                        <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                                                                                            <div style={{ width: "32px", height: "32px", borderRadius: "10px", background: "#dcfce7", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                                                                <UserRound size={17} />
                                                                                            </div>
                                                                                            <h3 id={`nurse-care-plan-title-${al.id}`} style={{ fontSize: "16px", fontWeight: 800, color: "#0f172a", margin: 0 }}>
                                                                                                Patient’s Health Care Plan
                                                                                            </h3>
                                                                                            <span style={{ color: "#cbd5e1" }}>|</span>
                                                                                            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "4px 11px", borderRadius: "999px", background: isResolved ? "#dcfce7" : "#fef3c7", color: isResolved ? "#15803d" : "#b45309", fontSize: "12px", fontWeight: 700 }}>
                                                                                                {isResolved ? <Check size={13} /> : <Clock size={13} />}
                                                                                                <span>{isResolved ? `Resolved by ${al.resolvedBy || assignedDoctorLabel}` : `${al.status} · ${assignedDoctorLabel}`}</span>
                                                                                            </span>
                                                                                        </div>

                                                                                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={() => {
                                                                                                    setExpandedAlertIds({});
                                                                                                    handleOpenNurseAlertModal(al);
                                                                                                }}
                                                                                                style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "6px 13px", borderRadius: "10px", border: "1px solid #d5e0dc", background: "#ffffff", color: "#0f172a", fontSize: "12.5px", fontWeight: 700, cursor: "pointer" }}
                                                                                            >
                                                                                                <Activity size={13} color="#0b6e5b" />
                                                                                                <span>View Vitals History</span>
                                                                                            </button>
                                                                                            <button
                                                                                                ref={carePlanCloseButtonRef}
                                                                                                type="button"
                                                                                                onClick={() => setExpandedAlertIds({})}
                                                                                                aria-label="Close Patient’s Health Care Plan"
                                                                                                title="Close care plan"
                                                                                                style={{ width: "34px", height: "34px", borderRadius: "9px", border: "1px solid #d5e0dc", background: "#ffffff", color: "#475569", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
                                                                                            >
                                                                                                <X size={16} />
                                                                                            </button>
                                                                                        </div>
                                                                                    </div>

                                                                                    <div aria-label="Patient and abnormal findings" style={{ padding: "12px 18px", background: "#fff7ed", borderBottom: "1px solid #fed7aa" }}>
                                                                                        <div style={{ fontSize: "13px", fontWeight: 800, color: "#7c2d12", marginBottom: "8px" }}>
                                                                                            {al.Patient?.User?.name || al.patientName || "Patient"} · Abnormal findings ({abnormalVitalFindings.length})
                                                                                        </div>
                                                                                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: "7px 14px" }}>
                                                                                            {abnormalVitalFindings.length === 0 ? (
                                                                                                <div style={{ color: "#475569", fontSize: "12px" }}>No abnormal measurements in the latest complete vitals log.</div>
                                                                                            ) : abnormalVitalFindings.map((reading) => (
                                                                                                <div key={reading.key} style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "4px 10px", borderTop: "1px solid #ffedd5", paddingTop: "6px", fontSize: "12px" }}>
                                                                                                    <strong style={{ color: "#334155", overflowWrap: "anywhere" }}>{reading.label}</strong>
                                                                                                    <span style={{ color: reading.severity === "Critical" ? "#b91c1c" : "#b45309", fontWeight: 700, textAlign: "right", overflowWrap: "anywhere" }}>{reading.displayValue} {reading.unit} · {reading.severity}</span>
                                                                                                </div>
                                                                                            ))}
                                                                                        </div>
                                                                                    </div>

                                                                                    {/* 2-Column Body */}
                                                                                    <div style={{ padding: "16px 18px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 380px), 1fr))", gap: "16px", alignItems: "start" }}>
                                                                                        {/* LEFT COLUMN: Doctor's Interim Orders + Verification Cards */}
                                                                                        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                                                                                            <div style={{ borderRadius: "14px", border: "1px solid #dcebe4", overflow: "hidden", background: "#ffffff" }}>
                                                                                                <div style={{ background: "#eef7f2", padding: "10px 14px", borderBottom: "1px solid #dcebe4", display: "flex", alignItems: "center", gap: "8px" }}>
                                                                                                    <HeartPulse size={16} color="#0b6e5b" />
                                                                                                    <strong style={{ fontSize: "14px", color: "#0f172a" }}>Doctor&apos;s Interim Orders</strong>
                                                                                                </div>

                                                                                                <div style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: "12px" }}>
                                                                                                    {/* Prescriber Row */}
                                                                                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px", paddingBottom: "10px", borderBottom: "1px solid #f1f5f9" }}>
                                                                                                        <div>
                                                                                                            <div style={{ fontSize: "11.5px", color: "#64748b", fontWeight: 600 }}>Prescriber</div>
                                                                                                            <div style={{ fontSize: "13.5px", fontWeight: 800, color: "#0f172a", marginTop: "2px" }}>
                                                                                                                {formatDoctorLabel(io.issuedBy || rawAssignedDoc)}
                                                                                                            </div>
                                                                                                            <div style={{ fontSize: "11.5px", color: "#64748b" }}>
                                                                                                                {al.Doctor?.specialization || "Attending Physician"}
                                                                                                            </div>
                                                                                                        </div>
                                                                                                        <div style={{ textAlign: "right" }}>
                                                                                                            <div style={{ fontSize: "11.5px", color: "#64748b", fontWeight: 600 }}>Issued on</div>
                                                                                                            <div style={{ fontSize: "12px", fontWeight: 700, color: "#0f172a", marginTop: "2px" }}>
                                                                                                                {formatDateTimeShort(io.issuedAt)}
                                                                                                            </div>
                                                                                                        </div>
                                                                                                    </div>

                                                                                                    {/* Medications Rows */}
                                                                                                    {medsList.length === 0 ? (
                                                                                                        <div style={{ fontSize: "12px", color: "#475569", lineHeight: 1.5 }}>No interim medications ordered. If an order is expected, contact the attending doctor for guidance.</div>
                                                                                                    ) : (
                                                                                                        medsList.map((med) => (
                                                                                                            <div key={med.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
                                                                                                                <div style={{ display: "flex", alignItems: "flex-start", gap: "10px", minWidth: 0 }}>
                                                                                                                    <div style={{ width: "28px", height: "28px", borderRadius: "50%", background: med.given ? "#dcfce7" : "#f1f5f9", color: med.given ? "#15803d" : "#64748b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: "2px" }}>
                                                                                                                        <HeartPulse size={14} />
                                                                                                                    </div>
                                                                                                                    <div style={{ minWidth: 0 }}>
                                                                                                                        <div style={{ fontSize: "11.5px", color: "#64748b", fontWeight: 600 }}>Medication</div>
                                                                                                                        <div style={{ fontSize: "13px", fontWeight: 800, color: "#0f172a" }}>
                                                                                                                            {med.name}{med.dosage ? ` – ${med.dosage}` : ""}{med.route ? ` (${med.route})` : ""}
                                                                                                                        </div>
                                                                                                                        {med.given && (
                                                                                                                            <div style={{ fontSize: "11.5px", color: "#047857", fontWeight: 600 }}>
                                                                                                                                Given by {med.givenBy}
                                                                                                                            </div>
                                                                                                                        )}
                                                                                                                    </div>
                                                                                                                </div>
                                                                                                                <div style={{ textAlign: "right", flexShrink: 0 }}>
                                                                                                                    {med.given ? (
                                                                                                                        <>
                                                                                                                            <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>Given on</div>
                                                                                                                            <div style={{ fontSize: "12px", fontWeight: 700, color: "#0f172a" }}>{formatDateTimeShort(med.givenAt)}</div>
                                                                                                                        </>
                                                                                                                    ) : (
                                                                                                                        <button
                                                                                                                            type="button"
                                                                                                                            disabled={nurseAlertBusy === `toggle:${med.id}`}
                                                                                                                            onClick={() => handleToggleInterimOrderItem(orderSourceAlert.id, med.id, "medication")}
                                                                                                                            style={{ padding: "6px 12px", borderRadius: "8px", border: "none", background: "#059669", color: "#ffffff", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}
                                                                                                                        >
                                                                                                                            Mark Given
                                                                                                                        </button>
                                                                                                                    )}
                                                                                                                </div>
                                                                                                            </div>
                                                                                                        ))
                                                                                                    )}

                                                                                                    {io.etaNote && (
                                                                                                        <div style={{ fontSize: "12px", color: "#064e3b", background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "7px 10px", borderRadius: "8px", fontWeight: 600 }}>
                                                                                                            Doctor ETA / Guidance: {io.etaNote}
                                                                                                        </div>
                                                                                                    )}
                                                                                                </div>
                                                                                            </div>

                                                                                            {/* Nurse Verification & Doctor Acknowledgement mini cards */}
                                                                                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))", gap: "10px" }}>
                                                                                                <div style={{ background: io.verifiedBy ? "#e9f7ef" : "#fffbeb", border: `1px solid ${io.verifiedBy ? "#bbf7d0" : "#fde68a"}`, borderRadius: "12px", padding: "10px 12px", display: "flex", alignItems: "center", gap: "10px" }}>
                                                                                                    <div style={{ width: "32px", height: "32px", borderRadius: "10px", background: io.verifiedBy ? "#15803d" : "#d97706", color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                                                                        <ShieldCheck size={16} />
                                                                                                    </div>
                                                                                                    <div style={{ minWidth: 0 }}>
                                                                                                        <div style={{ fontSize: "12px", fontWeight: 800, color: "#0f172a" }}>Nurse Verification</div>
                                                                                                        <div style={{ fontSize: "11px", color: io.verifiedBy ? "#166534" : "#92400e", fontWeight: 600 }}>
                                                                                                            {io.verifiedBy
                                                                                                                ? `Completed by ${io.verifiedBy} at ${formatTimeOnly(io.verifiedAt)}`
                                                                                                                : "Pending task verification"}
                                                                                                        </div>
                                                                                                    </div>
                                                                                                </div>

                                                                                                <div style={{ background: al.acknowledgedBy ? "#eff6ff" : "#fff5f5", border: `1px solid ${al.acknowledgedBy ? "#bfdbfe" : "#fecaca"}`, borderRadius: "12px", padding: "10px 12px", display: "flex", alignItems: "center", gap: "10px" }}>
                                                                                                    <div style={{ width: "32px", height: "32px", borderRadius: "10px", background: al.acknowledgedBy ? "#2563eb" : "#dc2626", color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                                                                        <UserCheck size={16} />
                                                                                                    </div>
                                                                                                    <div style={{ minWidth: 0 }}>
                                                                                                        <div style={{ fontSize: "12px", fontWeight: 800, color: "#0f172a" }}>Doctor Acknowledgement</div>
                                                                                                        <div style={{ fontSize: "11px", color: al.acknowledgedBy ? "#1e40af" : "#991b1b", fontWeight: 600 }}>
                                                                                                            {al.acknowledgedBy
                                                                                                                ? `Received by ${al.acknowledgedBy} at ${formatTimeOnly(al.acknowledgedAt)}`
                                                                                                                : "Awaiting acknowledgement"}
                                                                                                        </div>
                                                                                                    </div>
                                                                                                </div>
                                                                                            </div>
                                                                                        </div>

                                                                                        {/* RIGHT COLUMN: Nursing Task Checklist + Latest Vitals Strip */}
                                                                                        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                                                                                            <div style={{ borderRadius: "14px", border: "1px solid #dcebe4", overflow: "hidden", background: "#ffffff" }}>
                                                                                                <div style={{ background: "#eef7f2", padding: "10px 14px", borderBottom: "1px solid #dcebe4", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                                                                                                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                                                                                        <ClipboardList size={16} color="#0b6e5b" />
                                                                                                        <strong style={{ fontSize: "14px", color: "#0f172a" }}>Nursing Task Checklist</strong>
                                                                                                    </div>
                                                                                                    <span style={{ padding: "3px 10px", borderRadius: "999px", background: "#dcfce7", color: "#15803d", fontSize: "11.5px", fontWeight: 800 }}>
                                                                                                        {checklistDoneCount} / {totalChecklistCount} Completed
                                                                                                    </span>
                                                                                                </div>

                                                                                                <div style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: "8px" }}>
                                                                                                    {/* Progress Bar */}
                                                                                                    {totalChecklistCount > 0 && (
                                                                                                        <div style={{ width: "100%", height: "6px", borderRadius: "999px", background: "#e2e8f0", overflow: "hidden", marginBottom: "4px" }}>
                                                                                                            <div style={{ width: `${progressPct}%`, height: "100%", background: "linear-gradient(90deg, #10b981, #15803d)", borderRadius: "999px", transition: "width 0.25s ease" }} />
                                                                                                        </div>
                                                                                                    )}

                                                                                                    {checkList.length === 0 ? (
                                                                                                        <div style={{ fontSize: "12px", color: "#475569", lineHeight: 1.5 }}>No bedside tasks assigned yet. Follow the latest care plan and contact the attending doctor if tasks are needed.</div>
                                                                                                    ) : (
                                                                                                        checkList.map((item) => (
                                                                                                            <button
                                                                                                                type="button"
                                                                                                                key={item.id}
                                                                                                                aria-pressed={Boolean(item.completed)}
                                                                                                                disabled={nurseAlertBusy === `toggle:${item.id}`}
                                                                                                                onClick={() => handleToggleInterimOrderItem(orderSourceAlert.id, item.id, "checklist")}
                                                                                                                style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", padding: "9px 10px", borderRadius: "10px", border: "none", borderBottom: "1px solid #f1f5f9", textAlign: "left", cursor: nurseAlertBusy === `toggle:${item.id}` ? "wait" : "pointer", background: item.completed ? "#fafdfb" : "#ffffff", font: "inherit" }}
                                                                                                            >
                                                                                                                <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                                                                                                                    <span style={{
                                                                                                                        width: "22px", height: "22px", borderRadius: "50%",
                                                                                                                        background: item.completed ? "#16a34a" : "#ffffff",
                                                                                                                        border: item.completed ? "none" : "2px solid #cbd5e1",
                                                                                                                        color: "#ffffff",
                                                                                                                        display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                                                                                                                    }}>
                                                                                                                        {item.completed && <Check size={13} />}
                                                                                                                    </span>
                                                                                                                    <span style={{ fontSize: "13px", fontWeight: 600, color: "#0f172a" }}>{item.task}</span>
                                                                                                                </div>
                                                                                                                {item.completed ? (
                                                                                                                    <span style={{ fontSize: "12px", fontWeight: 700, color: "#15803d", whiteSpace: "nowrap" }}>
                                                                                                                        Completed • {formatTimeOnly(item.completedAt)}
                                                                                                                    </span>
                                                                                                                ) : (
                                                                                                                    <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "3px 10px", borderRadius: "999px", background: "#fef3c7", color: "#b45309", fontSize: "11.5px", fontWeight: 700, whiteSpace: "nowrap" }}>
                                                                                                                        <Clock size={11} />
                                                                                                                        <span>Pending</span>
                                                                                                                    </span>
                                                                                                                )}
                                                                                                            </button>
                                                                                                        ))
                                                                                                    )}
                                                                                                </div>
                                                                                            </div>

                                                                                            <LatestVitalReadings
                                                                                                vitals={latestPatientVitals || al.vitalsSnapshot || al.NurseLog}
                                                                                                rules={nurseAlertRules}
                                                                                                patient={{ id: al.patientId, age: al.Patient?.age }}
                                                                                            />
                                                                                        </div>
                                                                                    </div>

                                                                                    {/* Interim order actions */}
                                                                                    <div style={{ padding: "12px 18px 16px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "12px", borderTop: "1px solid #edf2f0", background: "#fafcfb" }}>
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => {
                                                                                                setExpandedAlertIds({});
                                                                                                handleOpenNurseAlertModal(al);
                                                                                            }}
                                                                                            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", padding: "10px 14px", borderRadius: "10px", border: "none", background: "linear-gradient(135deg, #15803d, #166534)", color: "#ffffff", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
                                                                                        >
                                                                                            <FileText size={15} />
                                                                                            <span>Add Observation</span>
                                                                                        </button>
                                                                                        <button
                                                                                            type="button"
                                                                                            disabled={!hasInterim || nurseAlertBusy === `verifyOrders:${orderSourceAlert.id}`}
                                                                                            onClick={() => handleVerifyInterimOrders(orderSourceAlert.id)}
                                                                                            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", padding: "10px 14px", borderRadius: "10px", border: "none", background: io.verifiedBy ? "#059669" : "linear-gradient(135deg, #166534, #14532d)", color: "#ffffff", fontSize: "13px", fontWeight: 700, cursor: !hasInterim || nurseAlertBusy === `verifyOrders:${orderSourceAlert.id}` ? "not-allowed" : "pointer", opacity: hasInterim ? 1 : 0.6 }}
                                                                                        >
                                                                                            <CheckCircle2 size={15} />
                                                                                            <span>
                                                                                                {nurseAlertBusy === `verifyOrders:${al.id}`
                                                                                                    ? "Verifying..."
                                                                                                    : io.verifiedBy
                                                                                                        ? "Tasks Verified ✓"
                                                                                                        : "Verify Completed Tasks"}
                                                                                            </span>
                                                                                        </button>
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                })()}
                                                            </div>
                                                        );
                                                    })}
                                                    <div style={{ padding: "14px 20px 16px", background: "#f0fdf4", borderTop: "1px solid #d5e8e1", display: "flex", flexDirection: "column", gap: "10px" }}>
                                                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                                            <ClipboardList size={16} color="#0b6e5b" />
                                                            <strong style={{ color: "#134e4a", fontSize: "13px" }}>Observation care</strong>
                                                            <span style={{ color: "#47776b", fontSize: "12px" }}>Shared tools for this observation</span>
                                                        </div>
                                                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "9px" }}>
                                                            <button
                                                                type="button"
                                                                aria-haspopup="dialog"
                                                                aria-controls={`nurse-care-plan-dialog-${patientGroup.primaryAlert.id}`}
                                                                aria-expanded={Boolean(expandedAlertIds[patientGroup.primaryAlert.id])}
                                                                onClick={(event) => {
                                                                    carePlanTriggerRef.current = event.currentTarget;
                                                                    setExpandedAlertIds({ [patientGroup.primaryAlert.id]: true });
                                                                }}
                                                                style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "7px", minHeight: "40px", padding: "9px 14px", borderRadius: "10px", border: "1px solid #b7dfd0", background: "#ffffff", color: "#166534", fontWeight: 700, fontSize: "13px", cursor: "pointer" }}
                                                            >
                                                                <ClipboardList size={15} />
                                                                Orders &amp; Tasks
                                                            </button>
                                                            {patientGroup.alerts.some((alert) => alert.status !== "Resolved") ? (
                                                                <button
                                                                    type="button"
                                                                    disabled={Boolean(nurseAlertBusy)}
                                                                    onClick={() => handleNurseEscalateAlert(patientGroup.primaryAlert.id)}
                                                                    style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "7px", minHeight: "40px", padding: "9px 14px", borderRadius: "10px", border: "none", background: "#dc2626", color: "#ffffff", fontWeight: 700, fontSize: "13px", cursor: nurseAlertBusy ? "not-allowed" : "pointer", boxShadow: "0 3px 8px rgba(220, 38, 38, 0.18)" }}
                                                                >
                                                                    <UserCheck size={15} />
                                                                    {nurseAlertBusy === `esc:${patientGroup.primaryAlert.id}` ? "Escalating..." : "Escalate to Doctor"}
                                                                </button>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    disabled={Boolean(nurseAlertBusy)}
                                                                    onClick={() => handleNurseReopenAlert(patientGroup.primaryAlert.id)}
                                                                    style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "7px", minHeight: "40px", padding: "9px 14px", borderRadius: "10px", border: "none", background: "#dc2626", color: "#ffffff", fontWeight: 700, fontSize: "13px", cursor: nurseAlertBusy ? "not-allowed" : "pointer", boxShadow: "0 3px 8px rgba(220, 38, 38, 0.18)" }}
                                                                >
                                                                    <AlertCircle size={15} />
                                                                    {nurseAlertBusy === `reopen:${patientGroup.primaryAlert.id}` ? "Sending..." : "Send Critical Alert to Doctor"}
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={() => handleOpenNurseAlertModal(patientGroup.primaryAlert)}
                                                                style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "7px", minHeight: "40px", padding: "9px 14px", borderRadius: "10px", border: "1px solid #b7dfd0", background: "#ffffff", color: "#134e4a", fontWeight: 700, fontSize: "13px", cursor: "pointer" }}
                                                            >
                                                                <MessageSquare size={15} />
                                                                View Vitals &amp; Chat
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* Patient Vitals & Care Team Modal */}
                            {nurseAlertModal && (() => {
                                const latestPatientVitals = getNewestPatientNurseLog(nurseAlertModal.patientId, vitalsLogs);
                                const latestLog = getNewestNurseLog(
                                    latestPatientVitals,
                                    nurseAlertVitalsHistory[0],
                                    nurseAlertModal.NurseLog
                                ) || {};
                                const snap = nurseAlertModal.vitalsSnapshot || {};
                                const modalMeasurementSeverity = getAlertMeasurementSeverity(
                                    nurseAlertModal,
                                    latestLog,
                                    nurseAlertRules
                                ) || (nurseAlertModal.severity === "Critical" ? "Critical" : "Warning");
                                const modalSeverityColor = modalMeasurementSeverity === "Critical" ? "#b91c1c"
                                    : modalMeasurementSeverity === "Warning" ? "#b45309" : "#15803d";
                                const modalSeverityBackground = modalMeasurementSeverity === "Critical" ? "#fee2e2"
                                    : modalMeasurementSeverity === "Warning" ? "#fef3c7" : "#dcfce7";
                                const bpVal = latestLog.bloodPressure || snap.bloodPressure || "—";
                                const hrVal = latestLog.heartRate ?? latestLog.pulseRate ?? snap.heartRate ?? (String(nurseAlertModal.alertType || "").toLowerCase().includes("heart") ? String(nurseAlertModal.recordedValue || "").replace(/[^\d.]/g, "") || "—" : "—");
                                const rrVal = latestLog.respiratoryRate ?? snap.respiratoryRate ?? "—";
                                const spo2Val = latestLog.spO2 ?? snap.spO2 ?? (String(nurseAlertModal.alertType || "").toLowerCase().includes("spo2") ? String(nurseAlertModal.recordedValue || "").replace(/[^\d.]/g, "") || "—" : "—");
                                const tempVal = latestLog.temperature ?? snap.temperature ?? "—";
                                const getModalVitalSeverity = (alertType, field, value) => getAlertMeasurementSeverity(
                                    { ...nurseAlertModal, alertType, recordedValue: null, vitalsSnapshot: {} },
                                    { [field]: value },
                                    nurseAlertRules
                                );
                                const modalVitals = [
                                    { label: "BP", value: bpVal, unit: "mmHg", field: "bloodPressure", alertType: "Abnormal BP", icon: HeartPulse, iconBg: "#dcfce7", iconColor: "#15803d" },
                                    { label: "HR", value: hrVal, unit: "bpm", field: "heartRate", alertType: "Abnormal Heart Rate", icon: Heart, iconBg: "#dcfce7", iconColor: "#15803d" },
                                    { label: "RR", value: rrVal, unit: "/min", field: "respiratoryRate", alertType: "Abnormal Respiratory Rate", icon: Wind, iconBg: "#dcfce7", iconColor: "#15803d" },
                                    { label: "SpO₂", value: spo2Val, unit: "%", field: "spO2", alertType: "Low SpO2", icon: Droplets, iconBg: "#dcfce7", iconColor: "#059669" },
                                    { label: "Temp", value: tempVal, unit: "°F", field: "temperature", alertType: "Abnormal Body Temperature", icon: Thermometer, iconBg: "#dcfce7", iconColor: "#059669" },
                                ].map((vital) => ({
                                    ...vital,
                                    severity: getModalVitalSeverity(vital.alertType, vital.field, vital.value),
                                }));
                                const recordedTimeStr = latestLog.loggedAt
                                    || (latestLog.createdAt ? new Date(latestLog.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : null)
                                    || (nurseAlertModal.createdAt ? new Date(nurseAlertModal.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Just now");

                                const activeChatDoc = careTeamContext.activeDoctor || careTeamContext.primaryDoctor;
                                const docName = activeChatDoc?.name || (nurseAlertModal.Doctor?.User?.name ? formatDoctorLabel(nurseAlertModal.Doctor.User.name) : "Attending Physician");
                                const docInitial = docName.replace(/^Dr\.?\s*/i, "").trim().charAt(0).toUpperCase() || "D";
                                const nurseInitial = (nurseProfile.name || "N").trim().charAt(0).toUpperCase() || "N";

                                return (
                                    <div
                                        style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.58)", backdropFilter: "blur(6px)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1100, padding: "16px" }}
                                        onClick={(e) => { if (e.target === e.currentTarget) setNurseAlertModal(null); }}
                                    >
                                        <div style={{ background: "#ffffff", borderRadius: "24px", maxWidth: "1040px", width: "100%", maxHeight: "90vh", overflow: "hidden", boxShadow: "0 28px 60px -12px rgba(15, 23, 42, 0.3)", border: "1px solid #d5e8e1", display: "flex", flexDirection: "column" }}>
                                            {/* Modal Gradient Header */}
                                            <div style={{ background: "linear-gradient(135deg, #f3fbf7 0%, #e4f4ec 100%)", padding: "16px 24px", borderBottom: "1px solid #d5e8e1", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "14px", flexShrink: 0 }}>
                                                <div style={{ display: "flex", alignItems: "center", gap: "14px", minWidth: 0 }}>
                                                    <div style={{ width: "44px", height: "44px", borderRadius: "14px", background: "#ffffff", border: "1px solid #cce7db", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxShadow: "0 4px 10px rgba(11,110,91,0.08)" }}>
                                                        <HeartPulse size={22} />
                                                    </div>
                                                    <div style={{ minWidth: 0 }}>
                                                        <h3 style={{ fontSize: "19px", fontWeight: 800, color: "#0f172a", margin: 0, letterSpacing: "-0.02em" }}>
                                                            Patient Vitals &amp; Care Team
                                                        </h3>
                                                        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", marginTop: "4px" }}>
                                                            <span style={{ fontSize: "14.5px", fontWeight: 700, color: "#1e293b" }}>
                                                                {nurseAlertModal.Patient?.User?.name || "Patient"}
                                                            </span>
                                                            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "3px 10px", borderRadius: "999px", background: modalSeverityBackground, color: modalSeverityColor, fontSize: "12px", fontWeight: 700 }}>
                                                                {modalMeasurementSeverity === "Normal" ? <Check size={12} /> : <AlertTriangle size={12} />}
                                                                <span>{modalMeasurementSeverity} current reading · {getAlertDisplayTitle(nurseAlertModal.alertType, modalMeasurementSeverity)} alert</span>
                                                            </span>
                                                            <span style={{ color: "#94a3b8" }}>|</span>
                                                            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "13px", fontWeight: 600, color: "#334155" }}>
                                                                <BedDouble size={14} color="#475569" />
                                                                <span>{nurseAlertModal.ward || "Outpatient"}</span>
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setNurseAlertModal(null)}
                                                    style={{ background: "#ffffff", border: "1px solid #d5e0dc", width: "34px", height: "34px", borderRadius: "50%", color: "#475569", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
                                                >
                                                    <X size={17} />
                                                </button>
                                            </div>

                                            {/* Scrollable Modal Body */}
                                            <div style={{ padding: "18px 24px", display: "flex", flexDirection: "column", gap: "16px", overflowY: "auto", flex: 1 }}>
                                                {/* 5 Vital Metric Cards */}
                                                <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: "12px" }}>
                                                    {modalVitals.map((m) => {
                                                        const MIcon = m.icon;
                                                        const isCritical = m.severity === "Critical";
                                                        const isWarning = m.severity === "Warning";
                                                        const statusColor = isCritical ? "#dc2626"
                                                            : isWarning ? "#b45309"
                                                                : m.severity === "Normal" ? "#15803d" : "#64748b";
                                                        const statusBackground = isCritical ? "#fee2e2"
                                                            : isWarning ? "#fef3c7"
                                                                : m.severity === "Normal" ? "#dcfce7" : "#f1f5f9";
                                                        return (
                                                            <div
                                                                key={m.label}
                                                                style={{
                                                                    position: "relative",
                                                                    borderRadius: "16px",
                                                                    padding: "12px 14px",
                                                                    background: isCritical ? "linear-gradient(135deg, #fff5f5 0%, #fee2e2 100%)"
                                                                        : isWarning ? "linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)" : "#f6faf8",
                                                                    border: isCritical ? "1.5px solid #fca5a5"
                                                                        : isWarning ? "1.5px solid #fcd34d" : "1px solid #e2ece9",
                                                                    display: "flex",
                                                                    flexDirection: "column",
                                                                    gap: "6px",
                                                                }}
                                                            >
                                                                {isCritical && (
                                                                    <span style={{ position: "absolute", top: "9px", right: "9px", width: "19px", height: "19px", borderRadius: "50%", background: "#dc2626", color: "#ffffff", fontSize: "11.5px", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                                        !
                                                                    </span>
                                                                )}
                                                                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                                                    <div style={{ width: "34px", height: "34px", borderRadius: "50%", background: isCritical ? "#fecaca" : isWarning ? "#fde68a" : m.iconBg, color: isCritical || isWarning ? statusColor : m.iconColor, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                                        <MIcon size={17} />
                                                                    </div>
                                                                    <div>
                                                                        <div style={{ display: "flex", alignItems: "center", gap: "4px", flexWrap: "wrap" }}>
                                                                            <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#475569" }}>{m.label}</div>
                                                                            <span style={{ padding: "1px 5px", borderRadius: "999px", background: statusBackground, color: statusColor, fontSize: "8px", fontWeight: 800, textTransform: "uppercase" }}>
                                                                                {m.severity || "Unclassified"}
                                                                            </span>
                                                                        </div>
                                                                        <div style={{ display: "flex", alignItems: "baseline", gap: "3px" }}>
                                                                            <span style={{ fontSize: "20px", fontWeight: 800, color: isCritical ? "#dc2626" : isWarning ? "#b45309" : "#0f172a", lineHeight: 1.1 }}>{m.value}</span>
                                                                            <span style={{ fontSize: "11.5px", fontWeight: 600, color: isCritical ? "#dc2626" : isWarning ? "#b45309" : "#64748b" }}>{m.unit}</span>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "11px", color: "#64748b", fontWeight: 500 }}>
                                                                    <Clock size={11} />
                                                                    <span>Last: {recordedTimeStr}</span>
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>

                                                {/* 2-Column Main Area: Nursing Observation (Left) & Care Team Chat & Instructions (Right) */}
                                                <div style={{ display: "grid", gridTemplateColumns: "0.95fr 1.15fr", gap: "16px", alignItems: "stretch" }}>
                                                    {/* LEFT: Nursing Observation */}
                                                    <div style={{ background: "#ffffff", borderRadius: "18px", border: "1px solid #e2ece9", padding: "16px 18px", display: "flex", flexDirection: "column", gap: "10px" }}>
                                                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                                            <div style={{ width: "32px", height: "32px", borderRadius: "10px", background: "#e5f6ef", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                                <ClipboardList size={17} />
                                                            </div>
                                                            <span style={{ fontSize: "16px", fontWeight: 800, color: "#0f172a" }}>Nursing Observation</span>
                                                        </div>

                                                        <div style={{ fontSize: "13px", fontWeight: 700, color: "#1e293b" }}>Latest Observation</div>
                                                        <div style={{ background: "#eef7f2", border: "1px solid #d5e8e1", borderRadius: "12px", padding: "12px 14px", fontSize: "12.5px", color: "#0f172a" }}>
                                                            <div style={{ fontWeight: 600, lineHeight: 1.45, color: "#1e293b" }}>
                                                                {latestLog.notes || nurseAlertModal.clinicalNotes || `BP: ${bpVal} mmHg | HR: ${hrVal} bpm | RR: ${rrVal} /min | SpO₂: ${spo2Val}% | Temp: ${tempVal} °F`}
                                                            </div>
                                                            <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#475569", marginTop: "8px", fontSize: "11.5px", fontWeight: 600 }}>
                                                                <Clock size={12} />
                                                                <span>{recordedTimeStr}</span>
                                                                <span style={{ color: "#94a3b8" }}>|</span>
                                                                <span>Nurse: {latestLog.loggedBy || nurseProfile.name || "Staff Nurse"}</span>
                                                            </div>
                                                        </div>

                                                        <div style={{ fontSize: "13px", fontWeight: 700, color: "#1e293b", marginTop: "2px" }}>Add Observation</div>
                                                        <textarea
                                                            rows={3}
                                                            value={nurseObservationInput}
                                                            onChange={(e) => setNurseObservationInput(e.target.value)}
                                                            placeholder="Enter your nursing observation notes..."
                                                            style={{ width: "100%", padding: "11px 13px", borderRadius: "12px", border: "1px solid #d5e0dc", fontSize: "13px", fontFamily: "inherit", resize: "vertical", outline: "none", background: "#fafcfb", color: "#0f172a", flex: 1 }}
                                                        />

                                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", marginTop: "4px" }}>
                                                            <button
                                                                type="button"
                                                                onClick={() => setNurseObservationInput("")}
                                                                style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "9px 18px", borderRadius: "10px", border: "1px solid #d5e0dc", background: "#ffffff", color: "#334155", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
                                                            >
                                                                <RefreshCw size={14} />
                                                                <span>Clear</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={Boolean(nurseAlertBusy) || !nurseObservationInput.trim()}
                                                                onClick={() => handleNurseAddObservation(nurseAlertModal.id)}
                                                                style={{
                                                                    display: "inline-flex",
                                                                    alignItems: "center",
                                                                    gap: "7px",
                                                                    padding: "9px 20px",
                                                                    borderRadius: "10px",
                                                                    border: "none",
                                                                    background: nurseAlertBusy || !nurseObservationInput.trim() ? "#94a3b8" : "linear-gradient(135deg, #15803d, #166534)",
                                                                    color: "#ffffff",
                                                                    fontSize: "13px",
                                                                    fontWeight: 700,
                                                                    cursor: nurseAlertBusy || !nurseObservationInput.trim() ? "not-allowed" : "pointer",
                                                                    boxShadow: "0 4px 12px rgba(21,128,61,0.25)",
                                                                }}
                                                            >
                                                                <Save size={14} />
                                                                <span>{nurseAlertBusy === `obs:${nurseAlertModal.id}` ? "Saving..." : "Save Observation"}</span>
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {/* RIGHT: Care Team Chat & Instructions */}
                                                    <div style={{ background: "#ffffff", borderRadius: "18px", border: "1px solid #e2ece9", padding: "16px 18px", display: "flex", flexDirection: "column", gap: "10px" }}>
                                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                                                            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                                                <div style={{ width: "32px", height: "32px", borderRadius: "10px", background: "#e5f6ef", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                                    <MessageSquare size={17} />
                                                                </div>
                                                                <span style={{ fontSize: "16px", fontWeight: 800, color: "#0f172a" }}>Care Team Chat &amp; Instructions</span>
                                                            </div>
                                                            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "4px 10px", borderRadius: "999px", background: "#e8f5e9", color: "#15803d", fontSize: "11px", fontWeight: 700 }}>
                                                                <ShieldCheck size={12} />
                                                                <span>{activeChatDoc?.isAvailable ? "Doctor Online" : "Secure Chat"}</span>
                                                            </span>
                                                        </div>

                                                        {/* Compact Doctor / Covering Doctor Bar */}
                                                        <div style={{ display: "flex", flexDirection: "column", gap: "6px", paddingBottom: "8px", borderBottom: "1px solid #edf2f0" }}>
                                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                                                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                                                    <div style={{ width: "30px", height: "30px", borderRadius: "50%", background: "#e0e7ff", color: "#3730a3", fontWeight: 800, fontSize: "12.5px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                                        {docInitial}
                                                                    </div>
                                                                    <div>
                                                                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                                                            <span style={{ fontSize: "13px", fontWeight: 800, color: "#0f172a" }}>{docName}</span>
                                                                            <span style={{ fontSize: "11px", fontWeight: 700, color: activeChatDoc?.isAvailable ? "#059669" : "#d97706" }}>
                                                                                ● {activeChatDoc?.isAvailable ? "Online" : "Unavailable"}
                                                                            </span>
                                                                        </div>
                                                                        <div style={{ fontSize: "11px", color: "#64748b" }}>
                                                                            {activeChatDoc?.specialization || "Attending Physician"} · {activeChatDoc?.isPrimary ? "Prescribing & Admitting Doctor" : "Covering Available Doctor"}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {!careTeamContext.primaryDoctorAvailable && careTeamContext.coveringDoctors.length > 0 && (
                                                                <div style={{ background: "#fffbeb", border: "1px solid #fde68a", borderRadius: "10px", padding: "7px 10px", display: "flex", flexDirection: "column", gap: "5px" }}>
                                                                    <div style={{ fontSize: "11px", fontWeight: 700, color: "#92400e" }}>
                                                                        {careTeamContext.primaryDoctor
                                                                            ? `${careTeamContext.primaryDoctor.name} is currently unavailable. Select an available covering doctor:`
                                                                            : "Select an available doctor for care team consultation:"}
                                                                    </div>
                                                                    <select
                                                                        value={selectedChatDoctorId}
                                                                        onChange={(e) => handleSelectChatDoctor(e.target.value)}
                                                                        style={{ width: "100%", padding: "6px 9px", borderRadius: "8px", border: "1px solid #fcd34d", background: "#ffffff", fontSize: "12px", fontWeight: 600, color: "#0f172a", outline: "none" }}
                                                                    >
                                                                        {careTeamContext.primaryDoctor && (
                                                                            <option value={careTeamContext.primaryDoctor.id}>
                                                                                {careTeamContext.primaryDoctor.name} (Primary — Offline)
                                                                            </option>
                                                                        )}
                                                                        {careTeamContext.coveringDoctors.map((cd) => (
                                                                            <option key={cd.id} value={cd.id}>
                                                                                {cd.name} ({cd.specialization}) — {cd.isAvailable ? "● Available Now" : "Offline"}
                                                                            </option>
                                                                        ))}
                                                                    </select>
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* Messages & Instructions Feed */}
                                                        <div style={{ flex: 1, minHeight: "170px", maxHeight: "235px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "10px", paddingRight: "4px" }}>
                                                            {loadingChat ? (
                                                                <div style={{ textAlign: "center", color: "#64748b", fontSize: "12.5px", padding: "24px 0" }}>
                                                                    Loading secure care team chat...
                                                                </div>
                                                            ) : careTeamMessages.length === 0 ? (
                                                                <div style={{ textAlign: "center", color: "#64748b", fontSize: "12.5px", padding: "24px 12px", background: "#f8fafc", borderRadius: "12px", border: "1px dashed #cbd5e1" }}>
                                                                    No messages or instructions yet. Start a secure consultation with {docName}.
                                                                </div>
                                                            ) : (
                                                                careTeamMessages.map((msg) => {
                                                                    const isNurseMsg = msg.senderRole === "nurse";
                                                                    const timeLabel = msg.createdAt
                                                                        ? new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                                                                        : "";
                                                                    const isTask = Boolean(msg.requiresAction);
                                                                    const isVerified = msg.taskStatus === "Verified";

                                                                    if (isNurseMsg) {
                                                                        return (
                                                                            <div key={msg.id} style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
                                                                                <div style={{ width: "30px", height: "30px", borderRadius: "50%", background: "#166534", color: "#ffffff", fontSize: "12px", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: "2px" }}>
                                                                                    {nurseInitial}
                                                                                </div>
                                                                                <div style={{ flex: 1, padding: "11px 14px", borderRadius: "14px", background: "#e8f3ec", color: "#0f172a", fontSize: "13px", lineHeight: 1.45 }}>
                                                                                    <div>{msg.message}</div>
                                                                                    <div style={{ fontSize: "10.5px", color: "#475569", marginTop: "4px", textAlign: "right", fontWeight: 600 }}>
                                                                                        {timeLabel} ✓✓
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                        );
                                                                    }

                                                                    return (
                                                                        <div key={msg.id} style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
                                                                            <div style={{ width: "30px", height: "30px", borderRadius: "50%", background: "#dbeafe", color: "#1e40af", fontSize: "12px", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: "2px" }}>
                                                                                {docInitial}
                                                                            </div>
                                                                            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "6px" }}>
                                                                                {/* Doctor Instruction Bubble */}
                                                                                <div style={{ padding: "11px 14px", borderRadius: "14px", background: "#eef2f9", border: "1px solid #dbe4f3", color: "#0f172a" }}>
                                                                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "5px", flexWrap: "wrap" }}>
                                                                                        <div style={{ fontSize: "12px", fontWeight: 700, color: "#1e293b", display: "flex", alignItems: "center", gap: "6px" }}>
                                                                                            <span>{msg.senderName || docName}</span>
                                                                                            <span style={{ color: "#10b981", fontSize: "11px" }}>●</span>
                                                                                            <span style={{ color: "#64748b", fontWeight: 600 }}>{timeLabel}</span>
                                                                                        </div>
                                                                                        {isTask && (
                                                                                            <span style={{
                                                                                                display: "inline-flex", alignItems: "center", gap: "4px",
                                                                                                padding: "2px 9px", borderRadius: "999px",
                                                                                                background: isVerified ? "#dcfce7" : "#fee2e2",
                                                                                                color: isVerified ? "#15803d" : "#dc2626",
                                                                                                fontSize: "11px", fontWeight: 700
                                                                                            }}>
                                                                                                {isVerified ? <Check size={11} /> : <AlertTriangle size={11} />}
                                                                                                <span>{isVerified ? "Verified" : "Action Required"}</span>
                                                                                            </span>
                                                                                        )}
                                                                                    </div>
                                                                                    <div style={{ fontSize: "13px", lineHeight: 1.45, color: "#0f172a" }}>{msg.message}</div>
                                                                                </div>

                                                                                {/* Nested Nurse Task Verification Card */}
                                                                                {isTask && (
                                                                                    <div
                                                                                        style={{
                                                                                            display: "flex",
                                                                                            justifyContent: "space-between",
                                                                                            alignItems: "center",
                                                                                            gap: "10px",
                                                                                            padding: "10px 12px",
                                                                                            borderRadius: "12px",
                                                                                            background: isVerified ? "#ecfdf5" : "#fef3c7",
                                                                                            border: `1px solid ${isVerified ? "#86efac" : "#fde68a"}`,
                                                                                        }}
                                                                                    >
                                                                                        <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                                                                                            <button
                                                                                                type="button"
                                                                                                disabled={nurseAlertBusy === `verify:${msg.id}`}
                                                                                                onClick={() => handleVerifyCareTeamTask(msg.id)}
                                                                                                title={isVerified ? "Task Verified" : "Click to verify task completed"}
                                                                                                style={{
                                                                                                    width: "26px", height: "26px", borderRadius: "50%",
                                                                                                    border: "none",
                                                                                                    background: isVerified ? "#15803d" : "#475569",
                                                                                                    color: "#ffffff",
                                                                                                    display: "flex", alignItems: "center", justifyContent: "center",
                                                                                                    cursor: "pointer", flexShrink: 0,
                                                                                                }}
                                                                                            >
                                                                                                <Check size={14} />
                                                                                            </button>
                                                                                            <div style={{ minWidth: 0 }}>
                                                                                                <div style={{ fontSize: "12.5px", fontWeight: 800, color: "#0f172a" }}>Nurse Task</div>
                                                                                                <div style={{ fontSize: "12px", color: "#334155", fontWeight: 500 }}>
                                                                                                    {msg.taskText || msg.message}
                                                                                                </div>
                                                                                            </div>
                                                                                        </div>

                                                                                        <button
                                                                                            type="button"
                                                                                            disabled={nurseAlertBusy === `verify:${msg.id}`}
                                                                                            onClick={() => handleVerifyCareTeamTask(msg.id)}
                                                                                            style={{
                                                                                                display: "inline-flex", alignItems: "center", gap: "5px",
                                                                                                padding: "5px 11px", borderRadius: "999px",
                                                                                                border: `1px solid ${isVerified ? "#86efac" : "#fcd34d"}`,
                                                                                                background: isVerified ? "#dcfce7" : "#fffbeb",
                                                                                                color: isVerified ? "#15803d" : "#b45309",
                                                                                                fontSize: "11.5px", fontWeight: 700,
                                                                                                cursor: "pointer", flexShrink: 0,
                                                                                            }}
                                                                                        >
                                                                                            {isVerified ? <Check size={12} /> : <Clock size={12} />}
                                                                                            <span>
                                                                                                {nurseAlertBusy === `verify:${msg.id}`
                                                                                                    ? "Verifying..."
                                                                                                    : isVerified
                                                                                                        ? "Verified ✓"
                                                                                                        : "Pending · Verify"}
                                                                                            </span>
                                                                                        </button>
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                })
                                                            )}
                                                        </div>

                                                        {/* Chat Input Form */}
                                                        <form onSubmit={handleSendCareTeamMessage} style={{ display: "flex", alignItems: "center", gap: "8px", paddingTop: "8px", borderTop: "1px solid #edf2f0" }}>
                                                            <div style={{ flex: 1, display: "flex", alignItems: "center", gap: "8px", padding: "8px 12px", borderRadius: "12px", border: "1px solid #d5e0dc", background: "#fafcfb" }}>
                                                                <Paperclip size={16} color="#94a3b8" />
                                                                <input
                                                                    type="text"
                                                                    value={chatMessageInput}
                                                                    onChange={(e) => setChatMessageInput(e.target.value)}
                                                                    placeholder="Type a message..."
                                                                    style={{ flex: 1, border: "none", outline: "none", background: "transparent", fontSize: "13px", color: "#0f172a", fontFamily: "inherit" }}
                                                                />
                                                            </div>
                                                            <button
                                                                type="submit"
                                                                disabled={sendingChatMsg || !chatMessageInput.trim()}
                                                                style={{
                                                                    display: "inline-flex",
                                                                    alignItems: "center",
                                                                    gap: "6px",
                                                                    padding: "10px 18px",
                                                                    borderRadius: "10px",
                                                                    border: "none",
                                                                    background: sendingChatMsg || !chatMessageInput.trim() ? "#94a3b8" : "linear-gradient(135deg, #15803d, #166534)",
                                                                    color: "#ffffff",
                                                                    fontSize: "13px",
                                                                    fontWeight: 700,
                                                                    cursor: sendingChatMsg || !chatMessageInput.trim() ? "not-allowed" : "pointer",
                                                                }}
                                                            >
                                                                <Send size={14} />
                                                                <span>{sendingChatMsg ? "..." : "Send"}</span>
                                                            </button>
                                                        </form>
                                                    </div>
                                                </div>

                                                {/* Collapsible Vitals History Section */}
                                                {showModalVitalsHistory && (
                                                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "16px", padding: "14px 16px" }}>
                                                        <div style={{ fontSize: "13px", fontWeight: 800, color: "#064e3b", marginBottom: "8px" }}>
                                                            Patient Vitals History ({nurseAlertVitalsHistory.length})
                                                        </div>
                                                        <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "180px", overflowY: "auto" }}>
                                                            {nurseAlertVitalsHistory.slice(0, 10).map((vl) => (
                                                                <div key={vl.id} style={{ padding: "9px 12px", borderRadius: "10px", background: "#ffffff", border: "1px solid #e2e8f0", fontSize: "12.5px" }}>
                                                                    <strong>{vl.vitals}</strong>
                                                                    <div style={{ color: "#64748b", fontSize: "11.5px", marginTop: "2px" }}>
                                                                        {vl.loggedAt || new Date(vl.createdAt).toLocaleString()} · {vl.notes}
                                                                    </div>
                                                                </div>
                                                            ))}
                                                            {nurseAlertVitalsHistory.length === 0 && (
                                                                <div style={{ fontSize: "12.5px", color: "#64748b" }}>No prior vitals history available.</div>
                                                            )}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Sticky Modal Footer */}
                                            <div style={{ padding: "12px 24px", borderTop: "1px solid #e2ece9", background: "#fafcfb", flexShrink: 0, display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                                                <button
                                                    type="button"
                                                    onClick={() => setShowModalVitalsHistory((prev) => !prev)}
                                                    style={{ display: "inline-flex", alignItems: "center", gap: "7px", padding: "9px 16px", borderRadius: "10px", border: "1px solid #d5e0dc", background: "#ffffff", color: "#0f172a", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
                                                >
                                                    <Clock size={15} />
                                                    <span>{showModalVitalsHistory ? "Hide Vitals History" : "View Vitals History"}</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setNurseAlertModal(null)}
                                                    style={{ padding: "9px 22px", borderRadius: "10px", border: "1px solid #d5e0dc", background: "#ffffff", color: "#0f172a", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
                                                >
                                                    Close
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}
                        </div>
                    )}
                </div>
            </div>

            {/* Visual Ward & Bed Selection Modal */}
            {selectedAdmission && (
                <div
                    style={{
                        position: "fixed",
                        inset: 0,
                        background: "rgba(15, 23, 42, 0.58)",
                        backdropFilter: "blur(8px)",
                        display: "flex",
                        justifyContent: "center",
                        alignItems: "center",
                        zIndex: 2050,
                        padding: "16px",
                    }}
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !submittingConfirm) {
                            setSelectedAdmission(null);
                        }
                    }}
                >
                    <div
                        style={{
                            background: "#ffffff",
                            borderRadius: "24px",
                            padding: "26px 28px",
                            maxWidth: "740px",
                            width: "100%",
                            maxHeight: "92vh",
                            overflowY: "auto",
                            boxShadow: "0 28px 60px -12px rgba(15, 23, 42, 0.3)",
                            border: "1px solid #d5e8e1",
                        }}
                    >
                        {/* Modal Header */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "20px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                                <div
                                    style={{
                                        width: "46px",
                                        height: "46px",
                                        borderRadius: "14px",
                                        background: "linear-gradient(135deg, #e5f6ef, #d1f3e2)",
                                        color: "#0b6e5b",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        flexShrink: 0,
                                        border: "1px solid #bae6d5",
                                    }}
                                >
                                    <BedDouble size={24} />
                                </div>
                                <div>
                                    <h3 style={{ fontSize: "20px", fontWeight: 800, color: "#0f172a", margin: 0, letterSpacing: "-0.3px" }}>
                                        Select Bed
                                    </h3>
                                    <p style={{ fontSize: "13px", color: "#64748b", marginTop: "3px", marginBottom: 0 }}>
                                        Assigning ward bed for <strong style={{ color: "#0a2e28" }}>{selectedAdmission.patientName}</strong>
                                        {selectedAdmission.doctorName ? ` • ${formatDoctorLabel(selectedAdmission.doctorName)}` : ""}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={submittingConfirm}
                                onClick={() => setSelectedAdmission(null)}
                                style={{
                                    background: "#f1f5f9",
                                    border: "none",
                                    color: "#475569",
                                    cursor: "pointer",
                                    borderRadius: "50%",
                                    width: "34px",
                                    height: "34px",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                }}
                                aria-label="Close bed selector"
                            >
                                <X size={17} />
                            </button>
                        </div>

                        <form onSubmit={handleConfirmAdmission} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                            {/* Ward Tabs with Occupancy Color Rules */}
                            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", paddingBottom: "14px", borderBottom: "1px solid #e6f0ed" }}>
                                {WARD_LAYOUT.map((ward) => {
                                    let occupiedCount = 0;
                                    for (let i = 1; i <= ward.totalBeds; i++) {
                                        const key = `${ward.id} - Bed ${String(i).padStart(2, "0")}`;
                                        if (occupiedBedMap[key] || confirmWardForm.ward === key) {
                                            occupiedCount += 1;
                                        }
                                    }
                                    const isFull = occupiedCount >= ward.totalBeds;
                                    const isFillingFast = !isFull && occupiedCount >= Math.ceil(ward.totalBeds * 0.5);
                                    const isActive = activeWardTab === ward.id;

                                    let bg = isActive ? "linear-gradient(135deg, #136e53, #0b523d)" : "#f4faf7";
                                    let borderColor = isActive ? "#0b523d" : "#dcebe5";
                                    let textColor = isActive ? "#ffffff" : "#334155";
                                    let badgeBg = isActive ? "rgba(255,255,255,0.22)" : "#e5f0ec";
                                    let badgeText = isActive ? "#ffffff" : "#475569";

                                    if (isFull) {
                                        bg = "#dcfce7";
                                        borderColor = "#16a34a";
                                        textColor = "#166534";
                                        badgeBg = "#16a34a";
                                        badgeText = "#ffffff";
                                    } else if (isFillingFast) {
                                        bg = "#fef9c3";
                                        borderColor = "#eab308";
                                        textColor = "#854d0e";
                                        badgeBg = "#eab308";
                                        badgeText = "#ffffff";
                                    }

                                    return (
                                        <button
                                            key={ward.id}
                                            type="button"
                                            onClick={() => setActiveWardTab(ward.id)}
                                            style={{
                                                display: "inline-flex",
                                                alignItems: "center",
                                                gap: "8px",
                                                padding: "9px 16px",
                                                borderRadius: "999px",
                                                background: bg,
                                                color: textColor,
                                                border: `1.5px solid ${borderColor}`,
                                                fontWeight: 700,
                                                fontSize: "13px",
                                                cursor: "pointer",
                                                boxShadow: isActive ? "0 5px 14px rgba(11, 82, 61, 0.24)" : "none",
                                                transition: "all 0.15s ease",
                                            }}
                                        >
                                            <span>{ward.label}</span>
                                            <span
                                                style={{
                                                    fontSize: "11px",
                                                    fontWeight: 800,
                                                    padding: "2px 8px",
                                                    borderRadius: "999px",
                                                    background: badgeBg,
                                                    color: badgeText,
                                                }}
                                            >
                                                {occupiedCount}/{ward.totalBeds}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Bed Grid for Active Ward */}
                            {(() => {
                                const currentWard = WARD_LAYOUT.find(w => w.id === activeWardTab) || WARD_LAYOUT[0];
                                const beds = Array.from({ length: currentWard.totalBeds }, (_, idx) => idx + 1);
                                return (
                                    <div
                                        style={{
                                            display: "grid",
                                            gridTemplateColumns: "repeat(auto-fill, minmax(98px, 1fr))",
                                            gap: "12px",
                                            padding: "4px 2px",
                                        }}
                                    >
                                        {beds.map((num) => {
                                            const bedCode = String(num).padStart(2, "0");
                                            const bedKey = `${currentWard.id} - Bed ${bedCode}`;
                                            const occupiedBy = occupiedBedMap[bedKey];
                                            const isSelected = confirmWardForm.ward === bedKey;
                                            const isOccupied = Boolean(occupiedBy);

                                            return (
                                                <button
                                                    key={bedKey}
                                                    type="button"
                                                    disabled={isOccupied}
                                                    title={
                                                        occupiedBy
                                                            ? `Assigned to ${occupiedBy} (Unavailable)`
                                                            : isSelected
                                                                ? `${bedKey} selected (click to unselect)`
                                                                : `Click to assign ${bedKey}`
                                                    }
                                                    onClick={() => {
                                                        if (isOccupied) return;
                                                        if (isSelected) {
                                                            setConfirmWardForm({ ...confirmWardForm, ward: "", bedNumber: "" });
                                                        } else {
                                                            setConfirmWardForm({ ...confirmWardForm, ward: bedKey, bedNumber: bedCode });
                                                        }
                                                    }}
                                                    style={{
                                                        display: "flex",
                                                        alignItems: "center",
                                                        gap: "10px",
                                                        padding: "11px 12px",
                                                        borderRadius: "14px",
                                                        background: isOccupied
                                                            ? "#fef2f2"
                                                            : isSelected
                                                                ? "#fdf0f1"
                                                                : "#ffffff",
                                                        border: isSelected
                                                            ? "2px solid #dc2626"
                                                            : isOccupied
                                                                ? "1.5px solid #fecaca"
                                                                : "1.5px solid #bce8d4",
                                                        boxShadow: isSelected
                                                            ? "0 0 0 3px rgba(220, 38, 38, 0.16), 0 6px 14px rgba(220, 38, 38, 0.12)"
                                                            : "0 2px 6px rgba(15, 23, 42, 0.03)",
                                                        cursor: isOccupied ? "not-allowed" : "pointer",
                                                        opacity: isOccupied ? 0.85 : 1,
                                                        transition: "all 0.15s ease",
                                                    }}
                                                >
                                                    {/* Bed Pillow / Headboard Bar */}
                                                    <span
                                                        style={{
                                                            width: "12px",
                                                            height: "32px",
                                                            borderRadius: "6px",
                                                            background: isOccupied || isSelected ? "#dc2626" : "#10b981",
                                                            flexShrink: 0,
                                                        }}
                                                    />
                                                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
                                                        <span
                                                            style={{
                                                                fontSize: "15px",
                                                                fontWeight: 800,
                                                                color: isOccupied || isSelected ? "#b91c1c" : "#065f46",
                                                                lineHeight: 1.15,
                                                            }}
                                                        >
                                                            {bedCode}
                                                        </span>
                                                        <span
                                                            style={{
                                                                fontSize: "10.5px",
                                                                fontWeight: 700,
                                                                color: isOccupied || isSelected ? "#dc2626" : "#0e7c66",
                                                            }}
                                                        >
                                                            {isOccupied ? "Assigned" : isSelected ? "Selected" : "Free"}
                                                        </span>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                );
                            })()}

                            {/* Legends (Beds + Ward Status) */}
                            <div
                                style={{
                                    display: "flex",
                                    flexWrap: "wrap",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    gap: "12px",
                                    padding: "11px 16px",
                                    background: "#f4faf7",
                                    borderRadius: "14px",
                                    border: "1px solid #e1eeea",
                                    fontSize: "12px",
                                    color: "#475569",
                                }}
                            >
                                <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
                                    <span style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 600 }}>
                                        <span style={{ width: "11px", height: "11px", borderRadius: "3px", background: "#10b981", display: "inline-block" }} />
                                        Available Bed
                                    </span>
                                    <span style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 600 }}>
                                        <span style={{ width: "11px", height: "11px", borderRadius: "3px", background: "#dc2626", display: "inline-block" }} />
                                        Assigned / Selected Bed
                                    </span>
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                    <span style={{ fontWeight: 700, color: "#334155" }}>Ward:</span>
                                    <span style={{ padding: "3px 9px", borderRadius: "999px", background: "#ffffff", border: "1px solid #cbd5e1", fontSize: "11px", fontWeight: 700 }}>Normal</span>
                                    <span style={{ padding: "3px 9px", borderRadius: "999px", background: "#fef9c3", border: "1px solid #eab308", color: "#854d0e", fontSize: "11px", fontWeight: 700 }}>Filling Fast</span>
                                    <span style={{ padding: "3px 9px", borderRadius: "999px", background: "#dcfce7", border: "1px solid #16a34a", color: "#166534", fontSize: "11px", fontWeight: 700 }}>All Assigned</span>
                                </div>
                            </div>

                            {/* Selected Bed Display */}
                            <div
                                style={{
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    padding: "12px 16px",
                                    borderRadius: "14px",
                                    background: confirmWardForm.ward ? "#fef2f2" : "#f8fbfa",
                                    border: `1.5px solid ${confirmWardForm.ward ? "#fca5a5" : "#dce7e4"}`,
                                }}
                            >
                                <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "13px", fontWeight: 700, color: "#334155" }}>
                                    <BedDouble size={16} style={{ color: confirmWardForm.ward ? "#dc2626" : "#0b6e5b" }} />
                                    <span>Selected Ward &amp; Bed:</span>
                                </span>
                                <span style={{ fontSize: "14px", fontWeight: 800, color: confirmWardForm.ward ? "#b91c1c" : "#94a3b8" }}>
                                    {confirmWardForm.ward || "Click a green bed above to select"}
                                </span>
                            </div>

                            {/* Nurse Admission Notes */}
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12.5px", fontWeight: 700, color: "#334155" }}>Nurse Admission Notes</label>
                                <textarea
                                    rows={2}
                                    value={confirmWardForm.nurseNotes}
                                    onChange={e => setConfirmWardForm({ ...confirmWardForm, nurseNotes: e.target.value })}
                                    placeholder="Note patient initial intake status..."
                                    style={{
                                        padding: "11px 14px",
                                        border: "1.5px solid #dce7e4",
                                        borderRadius: "14px",
                                        background: "#f8fbfa",
                                        outline: "none",
                                        fontSize: "13.5px",
                                        color: "#0f172a",
                                        fontFamily: "inherit",
                                    }}
                                />
                            </div>

                            {/* Modal Actions */}
                            <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "4px" }}>
                                <button
                                    type="button"
                                    onClick={() => setSelectedAdmission(null)}
                                    disabled={submittingConfirm}
                                    style={{
                                        padding: "10px 20px",
                                        background: "#f1f5f9",
                                        border: "1px solid #cbd5e1",
                                        borderRadius: "999px",
                                        fontWeight: 700,
                                        fontSize: "13px",
                                        color: "#475569",
                                        cursor: submittingConfirm ? "not-allowed" : "pointer",
                                    }}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submittingConfirm || !confirmWardForm.ward}
                                    style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: "7px",
                                        padding: "10px 24px",
                                        background: (submittingConfirm || !confirmWardForm.ward)
                                            ? "#94a3b8"
                                            : "linear-gradient(135deg, #136e53, #0b523d)",
                                        border: "none",
                                        borderRadius: "999px",
                                        fontWeight: 700,
                                        fontSize: "13.5px",
                                        color: "#ffffff",
                                        cursor: (submittingConfirm || !confirmWardForm.ward) ? "not-allowed" : "pointer",
                                        opacity: (submittingConfirm || !confirmWardForm.ward) ? 0.7 : 1,
                                        boxShadow: (submittingConfirm || !confirmWardForm.ward) ? "none" : "0 6px 16px rgba(11, 82, 61, 0.28)",
                                    }}
                                >
                                    <Check size={15} />
                                    <span>{submittingConfirm ? "Confirming Bed..." : "Save & Confirm Bed"}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Floating Toast Notification */}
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
