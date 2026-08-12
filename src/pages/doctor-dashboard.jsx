import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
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
    LayoutDashboard
} from "lucide-react";

export default function DoctorDashboard() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState("overview");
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
    const [doctorProfile, setDoctorProfile] = useState({ name: "", specialization: "", initials: "" });
    const [profileForm, setProfileForm] = useState({ name: "", specialization: "", licenseNumber: "", phone: "", availability: "" });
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

    // Admission Modal state
    const [showAdmissionModal, setShowAdmissionModal] = useState(false);
    const [orderingAdmission, setOrderingAdmission] = useState(false);
    const [admissionForm, setAdmissionForm] = useState({
        patientId: "",
        patientName: "",
        ward: "Ward 4B (ICU)",
        assignedNurseId: "",
        assignedNurseName: "",
        admissionReason: ""
    });

    // Prescription Modal state
    const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);
    const [prescTargetApt, setPrescTargetApt] = useState(null);
    const [prescMedicines, setPrescMedicines] = useState("");
    const [prescDosageInstructions, setPrescDosageInstructions] = useState("");
    const [prescSubmitting, setPrescSubmitting] = useState(false);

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
                    const initials = name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);

                    setDoctorProfile({ name: name.startsWith("Dr.") ? name : `Dr. ${name}`, specialization, initials, licenseNumber, phone, availability });
                    setProfileForm({ name: name.replace(/^Dr\.\s*/i, ''), specialization, licenseNumber, phone, availability });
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

    const handleWritePrescription = async (e) => {
        e.preventDefault();
        if (!prescTargetApt || !prescMedicines.trim()) {
            showToast("Please enter prescribed medication names.", "error");
            return;
        }
        setPrescSubmitting(true);
        try {
            const res = await api.post("/appointments/prescription", {
                appointmentId: prescTargetApt.id,
                medicines: prescMedicines,
                dosageInstructions: prescDosageInstructions
            });
            if (res.data?.success) {
                showToast("Digital prescription issued & consultation marked as Attended!", "success");
                setShowPrescriptionModal(false);
                setPrescTargetApt(null);
                setPrescMedicines("");
                setPrescDosageInstructions("");
                fetchDoctorData();
            } else {
                showToast(res.data?.message || "Failed to issue prescription.", "error");
            }
        } catch (err) {
            console.error("Failed to write prescription:", err);
            showToast("Failed to issue prescription: " + (err.response?.data?.message || err.message), "error");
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

    const handleOrderAdmission = async (e) => {
        e.preventDefault();
        if (orderingAdmission) return;
        setOrderingAdmission(true);
        try {
            const selectedNurse = availableNurses.find(n => n.id === admissionForm.assignedNurseId);
            const res = await api.post("/patients/admissions/order", {
                patientId: admissionForm.patientId,
                patientName: admissionForm.patientName,
                ward: admissionForm.ward,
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
            const res = await api.put("/auth/doctor-profile", profileForm);
            if (res.data?.success) {
                const u = res.data.user;
                const name = u.name || "Doctor";
                const specialization = u.Doctor?.specialization || "General Physician";
                const initials = name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);
                setDoctorProfile({
                    name: name.startsWith("Dr.") ? name : `Dr. ${name}`,
                    specialization,
                    initials,
                    licenseNumber: u.Doctor?.licenseNumber || "",
                    phone: u.Doctor?.phone || "",
                    availability: u.Doctor?.availability || "Mon - Fri (09:00 - 17:00)"
                });
                showToast("Doctor profile updated successfully!", "success");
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
                showToast("Report uploaded and mapped successfully!", "success");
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
            if (res.data?.success) fetchDoctorData();
        } catch (err) { console.error("Failed to approve AI:", err); }
    };

    const handleOverrideAI = async (reportId, notes) => {
        try {
            const res = await api.put(`/triage/history/${reportId}/override`, { doctorNotes: notes });
            if (res.data?.success) fetchDoctorData();
        } catch (err) { console.error("Failed to override AI:", err); }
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

    const filteredDoctorAppointments = useMemo(() => {
        return doctorAppointments.filter(apt => {
            const pName = apt.Patient?.User?.name || "";
            const matchesSearch = pName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (apt.reason || "").toLowerCase().includes(searchQuery.toLowerCase());
            if (!matchesSearch) return false;

            if (aptFilter === "today") {
                if (!apt.appointmentDate) return false;
                return new Date(apt.appointmentDate).toISOString().slice(0, 10) === todayStr;
            }
            if (aptFilter === "attended") {
                return apt.status === "Attended" || apt.status === "Completed";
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

    const navItems = [
        { id: "overview", label: "Clinical Overview", icon: LayoutDashboard },
        { id: "today-schedule", label: "Appointment History", icon: CalendarClock, badge: doctorAppointments.length > 0 ? `${doctorAppointments.length}` : null, badgeColor: "#10b981" },
        { id: "patients", label: "Patient Directory", icon: Users },
        { id: "uploads", label: "Report Desk", icon: UploadCloud, badge: processingReports > 0 ? `${processingReports}` : null, badgeColor: "#0284c7" },
        { id: "ai-diagnostics", label: "AI Diagnostics Desk", icon: BrainCircuit, badge: pendingAI > 0 ? `${pendingAI} Pending` : null, badgeColor: "#8b5cf6" },
        { id: "nurse-logs", label: "Nurse Observations", icon: ClipboardList, badge: criticalAlerts > 0 ? `${criticalAlerts} Alerts` : null, badgeColor: "#ef4444" },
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
                        <div className="user-avatar">
                            {doctorProfile.initials || "DR"}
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

                        <div className="btn-action-icon" title="Urgent Alerts">
                            <Bell size={18} />
                            {(pendingAI + criticalAlerts) > 0 && (
                                <span className="notification-badge">{pendingAI + criticalAlerts}</span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Content Container */}
                <div className="content-container">
                    {/* Hero Header & Stat Cards ONLY in Clinical Overview */}
                    {activeTab === "overview" && (
                        <>
                            <div className="welcome-hero">
                                <div>
                                    <div className="hero-tag">
                                        <Sparkles size={14} /> CareLink Clinician Workspace
                                    </div>
                                    <h2>Welcome back, {doctorProfile.name || "Doctor"}</h2>
                                    <p>
                                        Specialization: <strong>{doctorProfile.specialization || "General Medicine"}</strong>. You have {todaysAppointments.length} patient consultation(s) scheduled for today.
                                    </p>
                                </div>

                                <div className="hero-action-btns">
                                    <button className="btn-hero-primary" onClick={() => setShowAdmissionModal(true)}>
                                        <Activity size={16} /> Order Admission
                                    </button>
                                    <button className="btn-hero-secondary" onClick={() => setShowRegisterModal(true)}>
                                        <Plus size={16} /> Register Patient
                                    </button>
                                </div>
                            </div>

                            <div className="stats-grid">
                                <div className="stat-card">
                                    <div className="stat-card-top">
                                        <span className="stat-label">Active Patients</span>
                                        <div className="stat-icon-wrap" style={{ backgroundColor: "rgba(16,185,129,0.12)", color: "#10b981" }}>
                                            <Users size={22} />
                                        </div>
                                    </div>
                                    <div className="stat-value">{totalPatients}</div>
                                </div>

                                <div className="stat-card">
                                    <div className="stat-card-top">
                                        <span className="stat-label">Pending AI Approvals</span>
                                        <div className="stat-icon-wrap" style={{ backgroundColor: "rgba(139,92,246,0.12)", color: "#8b5cf6" }}>
                                            <BrainCircuit size={22} />
                                        </div>
                                    </div>
                                    <div className="stat-value">{pendingAI}</div>
                                </div>

                                <div className="stat-card">
                                    <div className="stat-card-top">
                                        <span className="stat-label">Urgent Nurse Alerts</span>
                                        <div className="stat-icon-wrap" style={{ backgroundColor: "rgba(239,68,68,0.12)", color: "#ef4444" }}>
                                            <ShieldAlert size={22} />
                                        </div>
                                    </div>
                                    <div className="stat-value" style={{ color: criticalAlerts > 0 ? "#dc2626" : undefined }}>{criticalAlerts}</div>
                                </div>

                                <div className="stat-card">
                                    <div className="stat-card-top">
                                        <span className="stat-label">Processing Reports</span>
                                        <div className="stat-icon-wrap" style={{ backgroundColor: "rgba(2,132,199,0.12)", color: "#0284c7" }}>
                                            <UploadCloud size={22} />
                                        </div>
                                    </div>
                                    <div className="stat-value">{processingReports}</div>
                                </div>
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

                    {/* TAB: APPOINTMENT HISTORY */}
                    {activeTab === "today-schedule" && (
                        <div className="panel-box">
                            <div className="panel-header">
                                <div className="panel-title-area">
                                    <div className="panel-icon-badge">
                                        <CalendarClock size={20} />
                                    </div>
                                    <div className="panel-title">Appointment History & Prescriptions ({filteredDoctorAppointments.length})</div>
                                </div>

                                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                                    {[
                                        { id: "all", label: `All (${doctorAppointments.length})` },
                                        { id: "today", label: `Today (${todaysAppointments.length})` },
                                        { id: "attended", label: `Attended (${attendedAppointments.length})` },
                                        { id: "scheduled", label: `Scheduled (${scheduledAppointments.length})` }
                                    ].map(f => (
                                        <button
                                            key={f.id}
                                            onClick={() => setAptFilter(f.id)}
                                            style={{
                                                padding: "6px 14px",
                                                borderRadius: "10px",
                                                fontSize: "12.5px",
                                                fontWeight: 700,
                                                border: "none",
                                                cursor: "pointer",
                                                background: aptFilter === f.id ? "#10b981" : "#f1f5f9",
                                                color: aptFilter === f.id ? "#ffffff" : "#475569",
                                                transition: "all 0.2s"
                                            }}
                                        >
                                            {f.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                                {filteredDoctorAppointments.length > 0 ? (
                                    filteredDoctorAppointments.map(apt => {
                                        const isAttended = apt.status === "Attended" || apt.status === "Completed";
                                        const rxData = apt.Prescription || (apt.Prescriptions && apt.Prescriptions[0]);

                                        return (
                                            <div key={apt.id} style={{ padding: "20px", borderRadius: "16px", background: "#f8fafc", border: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px" }}>
                                                <div>
                                                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                                        <div style={{ fontWeight: 800, fontSize: "16px", color: "#0f172a" }}>
                                                            {apt.Patient?.User?.name || "Patient Consultation"}
                                                        </div>
                                                        <span className={`badge-pill badge-${isAttended ? 'approved' : apt.status === 'Scheduled' ? 'pending' : 'secondary'}`}>
                                                            {apt.status || "Scheduled"}
                                                        </span>
                                                    </div>

                                                    <div style={{ fontSize: "13px", color: "#475569", fontWeight: 600, marginTop: "6px" }}>
                                                        📅 Date: {apt.appointmentDate ? new Date(apt.appointmentDate).toLocaleDateString() : 'Today'} · 🕒 Time: {apt.timeSlot || "09:00 AM"} · Reason: {apt.reason || "General Checkup"}
                                                    </div>

                                                    {rxData && (
                                                        <div style={{ fontSize: "12.5px", color: "#047857", fontWeight: 700, marginTop: "8px", background: "#dcfce7", border: "1px solid #a7f3d0", padding: "6px 12px", borderRadius: "10px", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                                                            <Pill size={14} /> Prescribed: <strong>{rxData.medicines}</strong> {rxData.dosageInstructions ? `— ${rxData.dosageInstructions}` : ''}
                                                        </div>
                                                    )}
                                                </div>

                                                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                                                    <button
                                                        className="btn-sm-action btn-approve"
                                                        onClick={() => {
                                                            setPrescTargetApt(apt);
                                                            setPrescMedicines(rxData?.medicines || "");
                                                            setPrescDosageInstructions(rxData?.dosageInstructions || "");
                                                            setShowPrescriptionModal(true);
                                                        }}
                                                    >
                                                        <Pill size={14} /> {isAttended || rxData ? "View / Edit Prescription" : "Digital Prescription"}
                                                    </button>

                                                    {!isAttended && (
                                                        <button
                                                            className="btn-sm-action btn-secondary"
                                                            onClick={() => handleMarkAppointmentStatus(apt.id, "Attended")}
                                                        >
                                                            Mark Attended
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })
                                ) : (
                                    <div style={{ textAlign: "center", color: "#94a3b8", padding: "40px 0" }}>
                                        No appointments found in this view.
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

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
                                                        onClick={() => handleOverrideAI(r.id, "Doctor overridden AI decision")}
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
                            <div className="panel-header">
                                <div className="panel-title-area">
                                    <div className="panel-icon-badge" style={{ background: "#fee2e2", color: "#ef4444" }}>
                                        <ClipboardList size={20} />
                                    </div>
                                    <div className="panel-title">Nurse Observations & Clinical Vitals Telemetry ({nurseLogs.length})</div>
                                </div>
                            </div>

                            <div className="table-responsive">
                                <table className="custom-table">
                                    <thead>
                                        <tr>
                                            <th>Patient Name</th>
                                            <th>Vitals Recorded</th>
                                            <th>Clinical Notes</th>
                                            <th>Logged By</th>
                                            <th>Date & Time</th>
                                            <th>Escalation</th>
                                            <th style={{ textAlign: "right" }}>Doctor Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {nurseLogs.length > 0 ? (
                                            nurseLogs.map(log => (
                                                <tr key={log.id}>
                                                    <td style={{ fontWeight: 800, color: "#0f172a" }}>{log.patientName}</td>
                                                    <td style={{ fontFamily: "monospace", fontSize: "13.5px", color: "#047857", fontWeight: 700 }}>
                                                        {log.vitals || log.vitalsNotes}
                                                    </td>
                                                    <td style={{ fontSize: "13px", color: "#475569", maxWidth: "280px" }}>
                                                        {log.notes || "Routine ward round observation"}
                                                    </td>
                                                    <td style={{ fontSize: "13px" }}>{log.loggedBy || "Staff Nurse"}</td>
                                                    <td style={{ fontSize: "12.5px", color: "#64748b" }}>{log.loggedAt || new Date(log.createdAt).toLocaleString()}</td>
                                                    <td>
                                                        {log.escalated ? (
                                                            <span className="badge-pill badge-rejected">High Priority Alert</span>
                                                        ) : (
                                                            <span className="badge-pill badge-approved">{log.escalationStatus || "Normal"}</span>
                                                        )}
                                                    </td>
                                                    <td style={{ textAlign: "right" }}>
                                                        {log.escalated ? (
                                                            <button
                                                                className="btn-sm-action btn-approve"
                                                                onClick={() => handleAcknowledgeEscalation(log.id)}
                                                            >
                                                                <Check size={14} /> Acknowledge Alert
                                                            </button>
                                                        ) : (
                                                            <span style={{ fontSize: "12px", color: "#94a3b8" }}>Reviewed</span>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={7} style={{ textAlign: "center", color: "#94a3b8", padding: "32px" }}>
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
                            <h3 style={{ fontSize: "20px", fontWeight: 800, color: "#064e3b" }}>Order Hospital Admission</h3>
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

                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Hospital Ward / Unit</label>
                                <input
                                    type="text"
                                    required
                                    value={admissionForm.ward}
                                    onChange={e => setAdmissionForm({ ...admissionForm, ward: e.target.value })}
                                    placeholder="e.g. Ward 4B - ICU Unit"
                                    style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                />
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

            {/* Write Prescription Modal */}
            {showPrescriptionModal && prescTargetApt && (
                <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(15, 23, 42, 0.6)", backdropFilter: "blur(8px)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000 }}>
                    <div style={{ background: "#ffffff", borderRadius: "24px", padding: "32px", maxWidth: "540px", width: "100%", margin: "20px", boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)", border: "1px solid #e2e8f0" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                            <div>
                                <h3 style={{ fontSize: "20px", fontWeight: 800, color: "#064e3b" }}>Digital Prescription</h3>
                                <p style={{ fontSize: "12px", color: "#059669", marginTop: "2px" }}>Issuing for: <strong>{prescTargetApt.Patient?.User?.name || "Patient"}</strong></p>
                            </div>
                            <button onClick={() => setShowPrescriptionModal(false)} style={{ background: "#f1f5f9", border: "none", width: "32px", height: "32px", borderRadius: "10px", color: "#64748b", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={18} /></button>
                        </div>

                        <form onSubmit={handleWritePrescription} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Prescribed Medications (Comma-separated)</label>
                                <input
                                    required
                                    value={prescMedicines}
                                    onChange={(e) => setPrescMedicines(e.target.value)}
                                    placeholder="e.g. Paracetamol 500mg, Amoxicillin 250mg"
                                    style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                />
                            </div>

                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Dosage & Special Instructions</label>
                                <textarea
                                    rows={4}
                                    value={prescDosageInstructions}
                                    onChange={(e) => setPrescDosageInstructions(e.target.value)}
                                    placeholder="e.g. Take Paracetamol twice daily after meals for 5 days."
                                    style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={prescSubmitting}
                                style={{
                                    padding: "14px",
                                    background: prescSubmitting ? "#94a3b8" : "linear-gradient(135deg, #10b981, #059669)",
                                    border: "none",
                                    borderRadius: "12px",
                                    color: "#fff",
                                    fontWeight: 700,
                                    cursor: prescSubmitting ? "not-allowed" : "pointer",
                                    marginTop: "10px",
                                    boxShadow: "0 4px 12px rgba(16,185,129,0.3)"
                                }}
                            >
                                {prescSubmitting ? "Issuing Prescription..." : "Issue Prescription & Mark Attended"}
                            </button>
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
