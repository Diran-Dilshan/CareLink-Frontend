import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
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
    UserRound
} from "lucide-react";

export default function NurseDashboard() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState("admissions");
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

    // Selected admission for Bed assignment modal
    const [selectedAdmission, setSelectedAdmission] = useState(null);
    const [confirmWardForm, setConfirmWardForm] = useState({ ward: "", nurseNotes: "" });
    const [submittingConfirm, setSubmittingConfirm] = useState(false);

    // Vitals logger state
    const [vitalsForm, setVitalsForm] = useState({
        patientId: "",
        patientName: "",
        bloodPressure: "120/80",
        pulseRate: "75",
        temperature: "98.6",
        spO2: "98",
        notes: "",
        isEscalation: false
    });
    const [vitalsLogs, setVitalsLogs] = useState([]);
    const [submittingVitals, setSubmittingVitals] = useState(false);

    // Live clock timer
    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    const showToast = (message, type = "info") => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 5000);
    };

    const fetchNurseData = async () => {
        try {
            const res = await api.get("/nurse/admissions");
            if (res.data?.success) {
                setAdmissions(res.data.data || []);
                if (res.data.nurseProfile) {
                    setNurseProfile(res.data.nurseProfile);
                }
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
        const storedUser = localStorage.getItem("user");
        if (storedUser) {
            try {
                const u = JSON.parse(storedUser);
                if (u.role !== "nurse") {
                    navigate("/login", { replace: true });
                }
            } catch (e) {
                navigate("/login", { replace: true });
            }
        } else {
            navigate("/login", { replace: true });
        }

        fetchNurseData();
    }, [navigate]);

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
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            navigate("/login", { replace: true });
        }
    };

    const handleConfirmAdmission = async (e) => {
        e.preventDefault();
        if (submittingConfirm) return;
        setSubmittingConfirm(true);
        try {
            const res = await api.put(`/nurse/admissions/${selectedAdmission.id}/confirm`, confirmWardForm);
            if (res.data?.success) {
                showToast("Patient bed admission confirmed!", "success");
                setSelectedAdmission(null);
                fetchNurseData();
            } else {
                showToast(res.data?.message || "Failed to confirm admission.", "error");
            }
        } catch (err) {
            showToast("Error confirming admission: " + err.message, "error");
        } finally {
            setSubmittingConfirm(false);
        }
    };

    const handleRecordVitals = async (e) => {
        e.preventDefault();
        if (submittingVitals) return;
        setSubmittingVitals(true);
        try {
            const res = await api.post("/nurse/vitals", vitalsForm);
            if (res.data?.success) {
                showToast("Patient vitals and clinical log recorded!", "success");
                setVitalsLogs([res.data.data, ...vitalsLogs]);
                setVitalsForm({
                    patientId: "",
                    patientName: "",
                    bloodPressure: "120/80",
                    pulseRate: "75",
                    temperature: "98.6",
                    spO2: "98",
                    notes: "",
                    isEscalation: false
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
                showToast("Patient hospital discharge completed.", "info");
                fetchNurseData();
            }
        } catch (err) {
            showToast("Error executing discharge: " + err.message, "error");
        }
    };

    const assignedCount = useMemo(() => admissions.filter(a => a.status === 'Admission Ordered').length, [admissions]);
    const activeBedCount = useMemo(() => admissions.filter(a => a.status === 'Admitted').length, [admissions]);

    // Search filter for admissions
    const filteredAdmissions = useMemo(() => {
        return admissions.filter(adm => {
            const pName = adm.patientName || "";
            const docName = adm.doctorName || "";
            const ward = adm.ward || "";
            return pName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                docName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                ward.toLowerCase().includes(searchQuery.toLowerCase());
        });
    }, [admissions, searchQuery]);

    const navItems = [
        { id: "admissions", label: "Ward Admissions", icon: BedDouble, badge: assignedCount > 0 ? `${assignedCount} New` : null, badgeColor: "#f59e0b" },
        { id: "vitals", label: "Log Patient Vitals", icon: HeartPulse }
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
                            </h1>
                            <p>Clinical ward bed management & nursing telemetry</p>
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
                    {/* Hero Header */}
                    <div className="welcome-hero">
                        <div className="hero-tag">
                            <Sparkles size={14} /> CareLink Nursing Workspace
                        </div>
                        <h2>Clinical Nursing Command Center</h2>
                        <p>
                            Assigned department: <strong>{nurseProfile.department}</strong>. Review physician hospital admission orders, confirm bed allocations, and record vital signs.
                        </p>
                    </div>

                    {/* Stats Grid */}
                    <div className="stats-grid">
                        <div className="stat-card">
                            <div className="stat-card-top">
                                <span className="stat-label">Pending Admission Orders</span>
                                <div className="stat-icon-wrap" style={{ backgroundColor: "rgba(245,158,11,0.12)", color: "#f59e0b" }}>
                                    <Clock size={22} />
                                </div>
                            </div>
                            <div className="stat-value">{assignedCount}</div>
                        </div>

                        <div className="stat-card">
                            <div className="stat-card-top">
                                <span className="stat-label">Admitted Ward Beds</span>
                                <div className="stat-icon-wrap" style={{ backgroundColor: "rgba(16,185,129,0.12)", color: "#10b981" }}>
                                    <BedDouble size={22} />
                                </div>
                            </div>
                            <div className="stat-value">{activeBedCount}</div>
                        </div>

                        <div className="stat-card">
                            <div className="stat-card-top">
                                <span className="stat-label">Assigned Department</span>
                                <div className="stat-icon-wrap" style={{ backgroundColor: "rgba(59,130,246,0.12)", color: "#3b82f6" }}>
                                    <UserCheck size={22} />
                                </div>
                            </div>
                            <div style={{ fontSize: "18px", fontWeight: 800, color: "#1e40af", marginTop: "8px" }}>
                                {nurseProfile.department}
                            </div>
                        </div>
                    </div>

                    {/* TAB 1: ADMISSIONS */}
                    {activeTab === "admissions" && (
                        <div className="panel-box">
                            <div className="panel-header">
                                <div className="panel-title-area">
                                    <div className="panel-icon-badge">
                                        <BedDouble size={20} />
                                    </div>
                                    <div className="panel-title">Doctor Admission Orders & Ward Care ({filteredAdmissions.length})</div>
                                </div>
                            </div>

                            <div className="table-responsive">
                                <table className="custom-table">
                                    <thead>
                                        <tr>
                                            <th>Patient Name</th>
                                            <th>Attending Doctor</th>
                                            <th>Target Ward</th>
                                            <th>Admission Reason & Directives</th>
                                            <th>Status</th>
                                            <th style={{ textAlign: "right" }}>Nurse Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredAdmissions.length > 0 ? (
                                            filteredAdmissions.map((adm) => (
                                                <tr key={adm.id}>
                                                    <td style={{ fontWeight: 800, color: "#0f172a" }}>{adm.patientName}</td>
                                                    <td style={{ fontWeight: 600 }}>Dr. {adm.doctorName || "Attending Physician"}</td>
                                                    <td>
                                                        <span className="badge-pill badge-ward">{adm.ward || "Ward 1A"}</span>
                                                    </td>
                                                    <td style={{ fontSize: "13px", color: "#475569", maxWidth: "300px" }}>
                                                        {adm.admissionReason || "Doctor ordered hospital admission"}
                                                    </td>
                                                    <td>
                                                        <span className={`badge-pill badge-${adm.status === 'Admitted' ? 'admitted' : adm.status === 'Discharged' ? 'discharged' : 'ordered'}`}>
                                                            {adm.status}
                                                        </span>
                                                    </td>
                                                    <td style={{ textAlign: "right" }}>
                                                        <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
                                                            {adm.status === 'Admission Ordered' && (
                                                                <button
                                                                    className="btn-sm-action btn-approve"
                                                                    onClick={() => {
                                                                        setSelectedAdmission(adm);
                                                                        setConfirmWardForm({ ward: adm.ward || "Ward 4B", nurseNotes: "Bed assigned by nurse. Patient admitted." });
                                                                    }}
                                                                >
                                                                    <Check size={14} /> Confirm Bed Admission
                                                                </button>
                                                            )}
                                                            {adm.status === 'Admitted' && (
                                                                <button
                                                                    className="btn-sm-action btn-secondary"
                                                                    onClick={() => handleDischarge(adm.id)}
                                                                >
                                                                    Discharge Patient
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={6} style={{ textAlign: "center", color: "#94a3b8", padding: "32px" }}>
                                                    No hospital admission orders match your search criteria.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* TAB 2: VITALS */}
                    {activeTab === "vitals" && (
                        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "24px" }}>
                            <div className="panel-box">
                                <div className="panel-header">
                                    <div className="panel-title-area">
                                        <div className="panel-icon-badge">
                                            <HeartPulse size={20} />
                                        </div>
                                        <div className="panel-title">Record Patient Vitals & Clinical Observations</div>
                                    </div>
                                </div>

                                <form onSubmit={handleRecordVitals} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                        <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Select Admitted Patient</label>
                                        <select
                                            required
                                            value={vitalsForm.patientName}
                                            onChange={e => {
                                                const sel = admissions.find(a => a.patientName === e.target.value);
                                                setVitalsForm({
                                                    ...vitalsForm,
                                                    patientId: sel?.patientId || "",
                                                    patientName: e.target.value
                                                });
                                            }}
                                            style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                        >
                                            <option value="">-- Choose Patient --</option>
                                            {admissions.map(a => (
                                                <option key={a.id} value={a.patientName}>
                                                    {a.patientName} ({a.ward})
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px" }}>
                                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                            <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Blood Pressure</label>
                                            <input
                                                type="text"
                                                required
                                                value={vitalsForm.bloodPressure}
                                                onChange={e => setVitalsForm({ ...vitalsForm, bloodPressure: e.target.value })}
                                                placeholder="120/80"
                                                style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                            />
                                        </div>
                                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                            <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Pulse Rate (BPM)</label>
                                            <input
                                                type="text"
                                                required
                                                value={vitalsForm.pulseRate}
                                                onChange={e => setVitalsForm({ ...vitalsForm, pulseRate: e.target.value })}
                                                placeholder="75"
                                                style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                            />
                                        </div>
                                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                            <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Temperature (°F)</label>
                                            <input
                                                type="text"
                                                required
                                                value={vitalsForm.temperature}
                                                onChange={e => setVitalsForm({ ...vitalsForm, temperature: e.target.value })}
                                                placeholder="98.6"
                                                style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                            />
                                        </div>
                                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                            <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>SpO2 Oxygen (%)</label>
                                            <input
                                                type="text"
                                                required
                                                value={vitalsForm.spO2}
                                                onChange={e => setVitalsForm({ ...vitalsForm, spO2: e.target.value })}
                                                placeholder="98"
                                                style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                            />
                                        </div>
                                    </div>

                                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                        <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Nursing Clinical Notes & Observations</label>
                                        <textarea
                                            rows={3}
                                            required
                                            value={vitalsForm.notes}
                                            onChange={e => setVitalsForm({ ...vitalsForm, notes: e.target.value })}
                                            placeholder="Record medication administration, patient condition, or nurse observations..."
                                            style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                        />
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={submittingVitals}
                                        style={{
                                            padding: "14px",
                                            background: submittingVitals ? "#94a3b8" : "linear-gradient(135deg, #10b981, #059669)",
                                            color: "#ffffff",
                                            border: "none",
                                            borderRadius: "12px",
                                            fontWeight: 700,
                                            cursor: submittingVitals ? "not-allowed" : "pointer",
                                            marginTop: "8px",
                                            opacity: submittingVitals ? 0.7 : 1,
                                            boxShadow: "0 4px 12px rgba(16, 185, 129, 0.3)"
                                        }}
                                    >
                                        {submittingVitals ? "Saving Vitals..." : "Save Vitals Log Entry"}
                                    </button>
                                </form>
                            </div>

                            <div className="panel-box">
                                <div className="panel-header">
                                    <div className="panel-title-area">
                                        <div className="panel-icon-badge" style={{ background: "#eff6ff", color: "#3b82f6" }}>
                                            <FileText size={20} />
                                        </div>
                                        <div className="panel-title">Session Vitals Feed</div>
                                    </div>
                                </div>

                                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                                    {vitalsLogs.length === 0 ? (
                                        <div style={{ color: "#94a3b8", fontSize: "14px", textAlign: "center", padding: "24px" }}>
                                            No vitals recorded in this session yet.
                                        </div>
                                    ) : (
                                        vitalsLogs.map((vl, idx) => (
                                            <div key={idx} style={{ padding: "16px", borderRadius: "14px", background: "#f8fafc", border: "1px solid #e2e8f0" }}>
                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                                                    <span style={{ fontWeight: 800, color: "#0f172a" }}>{vl.patientName || "Patient"}</span>
                                                    <span style={{ fontSize: "12px", color: "#64748b" }}>{new Date().toLocaleTimeString()}</span>
                                                </div>
                                                <div style={{ fontSize: "13.5px", color: "#334155" }}>{vl.vitalsNotes || vl.vitals}</div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Bed Assignment Confirmation Modal */}
            {selectedAdmission && (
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
                        maxWidth: "480px",
                        width: "100%",
                        margin: "20px",
                        boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
                        border: "1px solid #e2e8f0"
                    }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                            <h3 style={{ fontSize: "20px", fontWeight: 800, color: "#0f172a" }}>Confirm Ward Bed Admission</h3>
                            <button onClick={() => setSelectedAdmission(null)} style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer" }}><X size={20} /></button>
                        </div>
                        <form onSubmit={handleConfirmAdmission} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Confirmed Ward & Bed ID</label>
                                <input
                                    type="text"
                                    required
                                    value={confirmWardForm.ward}
                                    onChange={e => setConfirmWardForm({ ...confirmWardForm, ward: e.target.value })}
                                    placeholder="e.g. Ward 4B - Bed 12"
                                    style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                />
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Nurse Admission Notes</label>
                                <textarea
                                    rows={3}
                                    value={confirmWardForm.nurseNotes}
                                    onChange={e => setConfirmWardForm({ ...confirmWardForm, nurseNotes: e.target.value })}
                                    placeholder="Note patient initial intake status..."
                                    style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                />
                            </div>
                            <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "8px" }}>
                                <button type="button" onClick={() => setSelectedAdmission(null)} disabled={submittingConfirm} style={{ padding: "10px 18px", background: "#f1f5f9", border: "none", borderRadius: "12px", fontWeight: 600, color: "#475569", cursor: submittingConfirm ? "not-allowed" : "pointer" }}>
                                    Cancel
                                </button>
                                <button type="submit" disabled={submittingConfirm} style={{ padding: "10px 20px", background: submittingConfirm ? "#94a3b8" : "#059669", border: "none", borderRadius: "12px", fontWeight: 700, color: "#ffffff", cursor: submittingConfirm ? "not-allowed" : "pointer", opacity: submittingConfirm ? 0.7 : 1, boxShadow: "0 4px 12px rgba(16, 185, 129, 0.3)" }}>
                                    {submittingConfirm ? "Confirming Bed..." : "Confirm Bed Admission"}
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
