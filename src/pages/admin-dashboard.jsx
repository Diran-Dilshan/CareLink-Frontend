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
    Server,
    Clock,
    FileText,
    TrendingUp,
    RefreshCw,
    X,
    Search,
    Menu,
    PanelLeftClose,
    PanelLeft,
    CheckCircle2,
    XCircle,
    Filter,
    Bell,
    Sparkles,
    ShieldCheck,
    AlertTriangle,
    Check,
    Edit3,
    Trash2,
    ExternalLink,
    ChevronRight,
    UserCheck
} from "lucide-react";

export default function AdminDashboard() {
    const navigate = useNavigate();
    const [stats, setStats] = useState({
        totalUsers: 0,
        totalPatients: 0,
        totalDoctors: 0,
        totalAppointments: 0,
        pendingTriages: 0,
        activeAdmissions: 0
    });
    const [admissions, setAdmissions] = useState([]);
    const [systemHealth, setSystemHealth] = useState({ status: "checking", timestamp: "" });
    const [activeTab, setActiveTab] = useState("overview");
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    // Modern layout UI state
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [roleFilter, setRoleFilter] = useState("all");
    const [currentTime, setCurrentTime] = useState(new Date());

    const [users, setUsers] = useState([]);
    const [doctors, setDoctors] = useState([]);
    const [nurses, setNurses] = useState([]);
    const [auditLogs, setAuditLogs] = useState([]);
    const [selectedDoctor, setSelectedDoctor] = useState(null);
    const [editDoctorForm, setEditDoctorForm] = useState({
        specialization: "",
        licenseNumber: "",
        phone: "",
        availability: "Available"
    });

    // Custom alert/confirm states
    const [toast, setToast] = useState(null);
    const [confirmModal, setConfirmModal] = useState(null);

    // Live clock timer
    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    const showToast = (message, type = "info") => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 5000);
    };

    // Load edit doctor details on selection
    useEffect(() => {
        if (selectedDoctor) {
            setEditDoctorForm({
                specialization: selectedDoctor.specialization || "",
                licenseNumber: selectedDoctor.licenseNumber || "",
                phone: selectedDoctor.phone || "",
                availability: selectedDoctor.availability || "Available"
            });
        }
    }, [selectedDoctor]);

    const fetchAdminData = async () => {
        try {
            setError("");
            // Fetch stats
            const statsRes = await api.get("/admin/stats");
            if (statsRes.data?.success) {
                setStats(statsRes.data.stats);
            }

            // Fetch admissions
            const admissionsRes = await api.get("/admin/admissions");
            if (admissionsRes.data?.success) {
                setAdmissions(admissionsRes.data.data || []);
            }

            // Fetch users registry
            const usersRes = await api.get("/admin/users");
            if (usersRes.data?.success) {
                setUsers(usersRes.data.data || []);
            }

            // Fetch doctors registry
            const doctorsRes = await api.get("/admin/doctors");
            if (doctorsRes.data?.success) {
                setDoctors(doctorsRes.data.data || []);
            }

            // Fetch nurses registry
            const nursesRes = await api.get("/admin/nurses");
            if (nursesRes.data?.success) {
                setNurses(nursesRes.data.data || []);
            }

            // Fetch audit logs
            try {
                const logsRes = await api.get("/admin/audit-logs");
                if (logsRes.data?.success) {
                    setAuditLogs(logsRes.data.data || []);
                }
            } catch (lErr) {
                console.warn("Audit logs fetch warning:", lErr.message);
            }

            // Fetch health status
            const healthRes = await api.get("/health");
            setSystemHealth({
                status: healthRes.data?.status || "unhealthy",
                timestamp: healthRes.data?.timestamp || new Date().toISOString()
            });

        } catch (err) {
            console.error("Error fetching admin data:", err);
            setError("Failed to fetch statistics. Please check database connection.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        // Redirect if not admin; lock per-tab sessionStorage so other tabs cannot overwrite it
        const storedUser = sessionStorage.getItem("user") || localStorage.getItem("user");
        const storedToken = sessionStorage.getItem("token") || localStorage.getItem("token");
        if (storedUser) {
            try {
                const user = JSON.parse(storedUser);
                if (user.role !== "admin") {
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

        fetchAdminData();
    }, [navigate]);

    const handleRefresh = () => {
        setRefreshing(true);
        fetchAdminData();
    };

    const handleLogout = async () => {
        try {
            await api.post("/auth/logout");
        } catch (err) {
            console.error("Logout API call failed:", err);
        } finally {
            sessionStorage.removeItem("token");
            sessionStorage.removeItem("user");
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            navigate("/login", { replace: true });
        }
    };

    const handleDeleteUser = (userId) => {
        setConfirmModal({
            title: "Delete User Profile",
            message: "Are you sure you want to delete this user? This will also remove any linked Patient/Doctor profile records.",
            onConfirm: async () => {
                try {
                    const res = await api.delete(`/admin/users/${userId}`);
                    if (res.data?.success) {
                        showToast("User deleted successfully.", "success");
                        fetchAdminData();
                    }
                } catch (err) {
                    console.error("Failed to delete user:", err);
                    showToast("Error deleting user: " + err.message, "error");
                }
            }
        });
    };

    const handleDeleteDoctor = (doctorId) => {
        setConfirmModal({
            title: "Delete Doctor Profile",
            message: "Are you sure you want to delete this doctor profile?",
            onConfirm: async () => {
                try {
                    const res = await api.delete(`/admin/doctors/${doctorId}`);
                    if (res.data?.success) {
                        showToast("Doctor deleted successfully.", "success");
                        fetchAdminData();
                    }
                } catch (err) {
                    console.error("Failed to delete doctor:", err);
                    showToast("Error deleting doctor: " + err.message, "error");
                }
            }
        });
    };

    const handleUpdateDoctor = async (e) => {
        e.preventDefault();
        try {
            const res = await api.put(`/admin/doctors/${selectedDoctor.id}`, editDoctorForm);
            if (res.data?.success) {
                showToast("Doctor profile updated successfully.", "success");
                setSelectedDoctor(null);
                fetchAdminData();
            }
        } catch (err) {
            console.error("Failed to update doctor profile:", err);
            showToast("Error updating doctor: " + err.message, "error");
        }
    };

    const handleApproveDoctor = async (doctorId) => {
        try {
            const res = await api.put(`/admin/doctors/${doctorId}/approve`);
            if (res.data?.success) {
                showToast("Doctor registration approved! Clinician can now access their dashboard.", "success");
                fetchAdminData();
            } else {
                showToast(res.data?.message || "Failed to approve doctor.", "error");
            }
        } catch (err) {
            console.error("Failed to approve doctor:", err);
            showToast("Error approving doctor: " + (err.response?.data?.message || err.message), "error");
        }
    };

    const handleRejectDoctor = async (doctorId) => {
        const reason = prompt("Enter reason for rejection (optional):", "Credentials verification failed.");
        if (reason === null) return;
        try {
            const res = await api.put(`/admin/doctors/${doctorId}/reject`, { reason });
            if (res.data?.success) {
                showToast("Doctor application rejected.", "info");
                fetchAdminData();
            } else {
                showToast(res.data?.message || "Failed to reject doctor.", "error");
            }
        } catch (err) {
            console.error("Failed to reject doctor:", err);
            showToast("Error rejecting doctor: " + (err.response?.data?.message || err.message), "error");
        }
    };

    const handleApproveNurse = async (nurseId) => {
        try {
            const res = await api.put(`/admin/nurses/${nurseId}/approve`);
            if (res.data?.success) {
                showToast("Nurse registration approved! Nurse can now access their console.", "success");
                fetchAdminData();
            } else {
                showToast(res.data?.message || "Failed to approve nurse.", "error");
            }
        } catch (err) {
            console.error("Failed to approve nurse:", err);
            showToast("Error approving nurse: " + (err.response?.data?.message || err.message), "error");
        }
    };

    const handleRejectNurse = async (nurseId) => {
        const reason = prompt("Enter reason for rejection (optional):", "Credentials / CV verification failed.");
        if (reason === null) return;
        try {
            const res = await api.put(`/admin/nurses/${nurseId}/reject`, { reason });
            if (res.data?.success) {
                showToast("Nurse application rejected.", "info");
                fetchAdminData();
            } else {
                showToast(res.data?.message || "Failed to reject nurse.", "error");
            }
        } catch (err) {
            console.error("Failed to reject nurse:", err);
            showToast("Error rejecting nurse: " + (err.response?.data?.message || err.message), "error");
        }
    };

    const adminUser = JSON.parse(sessionStorage.getItem("user") || localStorage.getItem("user") || '{"name": "System Administrator", "email": "admin@carelink.com"}');

    // Pending counts for sidebar notification badges
    const pendingDoctorsCount = useMemo(() => doctors.filter(d => d.status === "Pending").length, [doctors]);
    const pendingNursesCount = useMemo(() => nurses.filter(n => n.status === "Pending").length, [nurses]);
    const totalPendingAlerts = pendingDoctorsCount + pendingNursesCount + stats.pendingTriages;

    // Filtered data based on search and dropdown filters
    const filteredUsers = useMemo(() => {
        return users.filter(u => {
            const matchesSearch = (u.name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
                (u.email || "").toLowerCase().includes(searchQuery.toLowerCase());
            const matchesRole = roleFilter === "all" || u.role === roleFilter;
            return matchesSearch && matchesRole;
        });
    }, [users, searchQuery, roleFilter]);

    const filteredDoctors = useMemo(() => {
        return doctors.filter(doc => {
            const docName = doc.User?.name || "";
            const spec = doc.specialization || "";
            const matchesSearch = docName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                spec.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (doc.licenseNumber || "").toLowerCase().includes(searchQuery.toLowerCase());
            const matchesStatus = statusFilter === "all" || (doc.status || "Approved") === statusFilter;
            return matchesSearch && matchesStatus;
        });
    }, [doctors, searchQuery, statusFilter]);

    const filteredNurses = useMemo(() => {
        return nurses.filter(nur => {
            const nurName = nur.User?.name || "";
            const dept = nur.department || "";
            const matchesSearch = nurName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                dept.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (nur.licenseNumber || "").toLowerCase().includes(searchQuery.toLowerCase());
            const matchesStatus = statusFilter === "all" || (nur.status || "Pending") === statusFilter;
            return matchesSearch && matchesStatus;
        });
    }, [nurses, searchQuery, statusFilter]);

    const filteredAdmissions = useMemo(() => {
        return admissions.filter(adm => {
            const pName = adm.patientName || "";
            const ward = adm.ward || "";
            return pName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                ward.toLowerCase().includes(searchQuery.toLowerCase());
        });
    }, [admissions, searchQuery]);

    const filteredAuditLogs = useMemo(() => {
        return auditLogs.filter(log => {
            const action = log.action || "";
            const entity = log.entityAffected || "";
            return action.toLowerCase().includes(searchQuery.toLowerCase()) ||
                entity.toLowerCase().includes(searchQuery.toLowerCase());
        });
    }, [auditLogs, searchQuery]);

    const statCards = [
        { label: "Total Platform Users", value: stats.totalUsers, icon: Users, color: "#10b981", bg: "rgba(16,185,129,0.12)", sub: "Patients, Doctors & Nurses" },
        { label: "Registered Patients", value: stats.totalPatients, icon: HeartPulse, color: "#3b82f6", bg: "rgba(59,130,246,0.12)", sub: "Active healthcare seekers" },
        { label: "Attending Doctors", value: stats.totalDoctors, icon: Stethoscope, color: "#8b5cf6", bg: "rgba(139,92,246,0.12)", sub: `${pendingDoctorsCount} pending review` },
        { label: "Appointments Booked", value: stats.totalAppointments, icon: CalendarClock, color: "#f59e0b", bg: "rgba(245,158,11,0.12)", sub: "Total consultations" },
        { label: "Pending Triages", value: stats.pendingTriages, icon: ShieldAlert, color: "#ef4444", bg: "rgba(239,68,68,0.12)", sub: "Action required" },
        { label: "Active Admissions", value: stats.activeAdmissions, icon: Activity, color: "#ec4899", bg: "rgba(236,72,153,0.12)", sub: "Currently in wards" }
    ];

    const navItems = [
        { id: "overview", label: "Overview & Telemetry", icon: Server },
        { id: "admissions", label: "Ward Admissions", icon: Activity, badge: admissions.length > 0 ? admissions.length : null },
        { id: "users", label: "User Registry", icon: Users },
        { id: "doctors", label: "Doctor Console", icon: Stethoscope, badge: pendingDoctorsCount > 0 ? `${pendingDoctorsCount} New` : null, badgeColor: "#ef4444" },
        { id: "nurses", label: "Nurse Verification Desk", icon: HeartPulse, badge: pendingNursesCount > 0 ? `${pendingNursesCount} New` : null, badgeColor: "#f59e0b" },
        { id: "audit", label: "Audit Trail Logs", icon: FileText }
    ];

    if (loading) {
        return (
            <div className="loading-screen">
                <div className="loading-spinner" />
                <p style={{ fontWeight: 600, letterSpacing: "-0.01em" }}>Loading CareLink Admin Command Center...</p>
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
        <div className="admin-root">
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Inter:wght@300;400;500;600;700&display=swap');

                * { box-sizing: border-box; margin: 0; padding: 0; }

                .admin-root {
                    min-height: 100vh;
                    display: flex;
                    font-family: 'Plus Jakarta Sans', 'Inter', sans-serif;
                    background-color: #f1f8f5;
                    color: #0f172a;
                }

                /* Sidebar Styling */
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

                /* Main Body Layout */
                .main-layout {
                    flex-grow: 1;
                    display: flex;
                    flex-direction: column;
                    min-width: 0;
                    height: 100vh;
                    overflow-y: auto;
                }

                /* Header Bar */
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

                /* Banner Hero */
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
                    position: relative;
                    overflow: hidden;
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

                .stat-sub {
                    font-size: 12px;
                    color: #64748b;
                    font-weight: 600;
                    margin-top: 4px;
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

                .filter-group {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                }

                .filter-select {
                    padding: 8px 14px;
                    background: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 12px;
                    font-size: 13px;
                    font-family: inherit;
                    font-weight: 600;
                    color: #334155;
                    outline: none;
                    cursor: pointer;
                }

                .filter-select:focus {
                    border-color: #10b981;
                }

                /* Modern Table Styling */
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

                /* Status & Pills */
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
                .badge-role { background: #f1f5f9; color: #475569; border: 1px solid #e2e8f0; }
                .badge-admin { background: #f3e8ff; color: #6b21a8; border: 1px solid #e9d5ff; }
                .badge-doctor { background: #dbeafe; color: #1e40af; border: 1px solid #bfdbfe; }
                .badge-nurse { background: #fae8ff; color: #86198f; border: 1px solid #f5d0fe; }
                .badge-patient { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }

                /* Action buttons */
                .btn-sm-action {
                    padding: 7px 14px;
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

                .btn-reject { background: #ef4444; color: white; box-shadow: 0 2px 6px rgba(239, 68, 68, 0.3); }
                .btn-reject:hover { background: #dc2626; transform: translateY(-1px); }

                .btn-edit { background: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; }
                .btn-edit:hover { background: #e2e8f0; color: #0f172a; }

                .btn-delete { background: #fef2f2; color: #dc2626; border: 1px solid #fca5a5; }
                .btn-delete:hover { background: #fee2e2; }

                /* Document link pill */
                .doc-pill {
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    padding: 4px 10px;
                    background: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 8px;
                    color: #0284c7;
                    font-weight: 600;
                    font-size: 12px;
                    text-decoration: none;
                    transition: all 0.2s;
                }

                .doc-pill:hover {
                    background: #f0f9ff;
                    border-color: #bae6fd;
                }

                /* Grid layouts in overview */
                .overview-split {
                    display: grid;
                    grid-template-columns: 1fr;
                    gap: 24px;
                }

                @media (min-width: 1100px) {
                    .overview-split {
                        grid-template-columns: 2fr 1fr;
                    }
                }

                .telemetry-card {
                    display: flex;
                    align-items: center;
                    gap: 16px;
                    padding: 16px;
                    background: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 16px;
                }

                .telemetry-icon-bg {
                    width: 44px;
                    height: 44px;
                    border-radius: 12px;
                    background: #ecfdf5;
                    color: #10b981;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }

                /* Action Alert Box */
                .alert-action-box {
                    background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
                    border: 1px solid #fde68a;
                    border-radius: 20px;
                    padding: 20px 24px;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    margin-bottom: 24px;
                    gap: 16px;
                }

                .alert-action-left {
                    display: flex;
                    align-items: center;
                    gap: 14px;
                }

                .alert-action-icon {
                    width: 40px;
                    height: 40px;
                    border-radius: 12px;
                    background: #f59e0b;
                    color: white;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    flex-shrink: 0;
                }

                /* Media query for mobile */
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
                            <div className="brand-tag">Admin Console</div>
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
                    <div className="nav-category">Main Workspace</div>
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
                            {adminUser.name ? adminUser.name.charAt(0) : "A"}
                        </div>
                        <div className="user-details">
                            <div className="user-name">{adminUser.name}</div>
                            <div className="user-role">System Admin</div>
                        </div>
                    </div>

                    <button className="btn-logout" onClick={handleLogout}>
                        <LogOut size={16} />
                        {!sidebarCollapsed && <span>Sign Out</span>}
                    </button>
                </div>
            </div>

            {/* Main Workspace Area */}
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
                                {activeTab === "overview" && "System Telemetry & Metrics"}
                                {activeTab === "admissions" && "Hospital Ward Admissions"}
                                {activeTab === "users" && "System User Registry"}
                                {activeTab === "doctors" && "Doctor Verification Desk"}
                                {activeTab === "nurses" && "Nurse Staff Desk"}
                                {activeTab === "audit" && "Audit Security Trail"}
                            </h1>
                            <p>Real-time healthcare system controls and monitoring</p>
                        </div>
                    </div>

                    {activeTab !== "overview" && (
                        <div className="header-search">
                            <Search size={16} className="search-icon" />
                            <input
                                type="text"
                                placeholder={`Search ${activeTab}...`}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>
                    )}

                    <div className="header-actions">
                        <div className="system-status-chip">
                            <div className="status-pulse" />
                            <span>API {systemHealth.status.toUpperCase()}</span>
                        </div>

                        <div className="clock-badge">
                            <Clock size={15} />
                            <span>{currentTime.toLocaleTimeString()}</span>
                        </div>

                        <button
                            className="btn-action-icon"
                            onClick={handleRefresh}
                            disabled={refreshing}
                            title="Refresh Telemetry Data"
                        >
                            <RefreshCw size={18} className={refreshing ? "animate-spin" : ""} />
                        </button>

                        <div className="btn-action-icon" title="Pending Notifications">
                            <Bell size={18} />
                            {totalPendingAlerts > 0 && (
                                <span className="notification-badge">{totalPendingAlerts}</span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Content Container */}
                <div className="content-container">
                    {error && (
                        <div style={{
                            background: "#fee2e2",
                            border: "1px solid #fca5a5",
                            color: "#991b1b",
                            padding: "16px 20px",
                            borderRadius: "16px",
                            marginBottom: "24px",
                            display: "flex",
                            alignItems: "center",
                            gap: "12px",
                            fontWeight: 600
                        }}>
                            <AlertTriangle size={20} />
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Pending Action Bar Banner */}
                    {(pendingDoctorsCount > 0 || pendingNursesCount > 0) && (
                        <div className="alert-action-box">
                            <div className="alert-action-left">
                                <div className="alert-action-icon">
                                    <ShieldAlert size={20} />
                                </div>
                                <div>
                                    <div style={{ fontWeight: 800, fontSize: "15px", color: "#92400e" }}>
                                        Clinician Approvals Pending Verification
                                    </div>
                                    <div style={{ fontSize: "13px", color: "#b45309", marginTop: "2px" }}>
                                        {pendingDoctorsCount > 0 && `${pendingDoctorsCount} Doctor(s) `}
                                        {pendingDoctorsCount > 0 && pendingNursesCount > 0 && "and "}
                                        {pendingNursesCount > 0 && `${pendingNursesCount} Nurse(s) `}
                                        awaiting credential verification.
                                    </div>
                                </div>
                            </div>
                            <div style={{ display: "flex", gap: "10px" }}>
                                {pendingDoctorsCount > 0 && (
                                    <button
                                        onClick={() => setActiveTab("doctors")}
                                        className="btn-sm-action btn-approve"
                                    >
                                        Review Doctors ({pendingDoctorsCount})
                                    </button>
                                )}
                                {pendingNursesCount > 0 && (
                                    <button
                                        onClick={() => setActiveTab("nurses")}
                                        className="btn-sm-action btn-approve"
                                        style={{ background: "#d97706" }}
                                    >
                                        Review Nurses ({pendingNursesCount})
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {/* OVERVIEW TAB */}
                    {activeTab === "overview" && (
                        <>
                            <div className="welcome-hero">
                                <div className="hero-tag">
                                    <Sparkles size={14} /> CareLink Administration System
                                </div>
                                <h2>Welcome back, {adminUser.name}</h2>
                                <p>
                                    Here is an instant overview of your healthcare network performance, staff registrations, active patient admissions, and server telemetry.
                                </p>
                            </div>

                            {/* Stat Cards Grid */}
                            <div className="stats-grid">
                                {statCards.map(({ label, value, icon: Icon, color, bg, sub }) => (
                                    <div className="stat-card" key={label}>
                                        <div>
                                            <div className="stat-card-top">
                                                <span className="stat-label">{label}</span>
                                                <div className="stat-icon-wrap" style={{ backgroundColor: bg, color: color }}>
                                                    <Icon size={22} />
                                                </div>
                                            </div>
                                            <div className="stat-value">{value}</div>
                                        </div>
                                        <div className="stat-sub">{sub}</div>
                                    </div>
                                ))}
                            </div>

                            {/* Details and Health Section */}
                            <div className="overview-split">
                                <div className="panel-box">
                                    <div className="panel-header">
                                        <div className="panel-title-area">
                                            <div className="panel-icon-badge">
                                                <Server size={20} />
                                            </div>
                                            <div className="panel-title">System Infrastructure & Telemetry</div>
                                        </div>
                                    </div>

                                    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                                        <div className="telemetry-card">
                                            <div className="telemetry-icon-bg">
                                                <ShieldCheck size={22} />
                                            </div>
                                            <div>
                                                <div style={{ fontSize: "11.5px", color: "#64748b", textTransform: "uppercase", fontWeight: 700, letterSpacing: "0.05em" }}>
                                                    API Server Health Status
                                                </div>
                                                <div style={{ fontSize: "15px", fontWeight: 800, color: systemHealth.status === "healthy" ? "#059669" : "#dc2626", marginTop: "2px" }}>
                                                    {systemHealth.status.toUpperCase()} (Node.js Express API)
                                                </div>
                                            </div>
                                        </div>

                                        <div className="telemetry-card">
                                            <div className="telemetry-icon-bg" style={{ background: "#eff6ff", color: "#3b82f6" }}>
                                                <Clock size={22} />
                                            </div>
                                            <div>
                                                <div style={{ fontSize: "11.5px", color: "#64748b", textTransform: "uppercase", fontWeight: 700, letterSpacing: "0.05em" }}>
                                                    Last System Ping
                                                </div>
                                                <div style={{ fontSize: "15px", fontWeight: 800, color: "#1e293b", marginTop: "2px" }}>
                                                    {systemHealth.timestamp ? new Date(systemHealth.timestamp).toLocaleString() : "N/A"}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="telemetry-card">
                                            <div className="telemetry-icon-bg" style={{ background: "#faf5ff", color: "#8b5cf6" }}>
                                                <TrendingUp size={22} />
                                            </div>
                                            <div>
                                                <div style={{ fontSize: "11.5px", color: "#64748b", textTransform: "uppercase", fontWeight: 700, letterSpacing: "0.05em" }}>
                                                    Registered Accounts
                                                </div>
                                                <div style={{ fontSize: "15px", fontWeight: 800, color: "#1e293b", marginTop: "2px" }}>
                                                    {users.length} total users registered in system database
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="panel-box">
                                    <div className="panel-header">
                                        <div className="panel-title-area">
                                            <div className="panel-icon-badge" style={{ background: "#fcf0f7", color: "#ec4899" }}>
                                                <Activity size={20} />
                                            </div>
                                            <div className="panel-title">Active Admissions</div>
                                        </div>
                                    </div>

                                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                                        {admissions.length > 0 ? (
                                            admissions.slice(0, 4).map((adm) => (
                                                <div
                                                    key={adm.id}
                                                    style={{
                                                        padding: "12px 14px",
                                                        background: "#f8fafc",
                                                        border: "1px solid #f1f5f9",
                                                        borderRadius: "14px"
                                                    }}
                                                >
                                                    <div style={{ fontWeight: 800, fontSize: "14px", color: "#0f172a" }}>
                                                        {adm.patientName}
                                                    </div>
                                                    <div style={{ fontSize: "12px", color: "#64748b", marginTop: "4px" }}>
                                                        Ward: <strong>{adm.ward}</strong> · {adm.status} ({new Date(adm.admittedAt).toLocaleDateString()})
                                                    </div>
                                                </div>
                                            ))
                                        ) : (
                                            <div style={{ textAlign: "center", color: "#94a3b8", padding: "24px 0", fontSize: "13.5px" }}>
                                                No active hospital admissions recorded
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </>
                    )}

                    {/* ADMISSIONS TAB */}
                    {activeTab === "admissions" && (
                        <div className="panel-box">
                            <div className="panel-header">
                                <div className="panel-title-area">
                                    <div className="panel-icon-badge">
                                        <Activity size={20} />
                                    </div>
                                    <div className="panel-title">Hospital Ward Admissions Registry ({filteredAdmissions.length})</div>
                                </div>
                            </div>

                            <div className="table-responsive">
                                <table className="custom-table">
                                    <thead>
                                        <tr>
                                            <th>Patient Name</th>
                                            <th>Ward Assigned</th>
                                            <th>Admit Timestamp</th>
                                            <th>Nurse Clinical Notes</th>
                                            <th>Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredAdmissions.length > 0 ? (
                                            filteredAdmissions.map((adm) => {
                                                const rawWard = String(adm.ward || "Outpatient");
                                                const formattedWard = /^(ward|outpatient|pending|discharged|tbd)/i.test(rawWard)
                                                    ? rawWard
                                                    : `Ward ${rawWard}`;
                                                const statusBadgeClass =
                                                    adm.status === "Admitted"
                                                        ? "badge-approved"
                                                        : adm.status === "Admission Ordered"
                                                        ? "badge-pending"
                                                        : "badge-role";
                                                return (
                                                    <tr key={adm.id}>
                                                        <td style={{ fontWeight: 800, color: "#0f172a" }}>{adm.patientName}</td>
                                                        <td>
                                                            <span className="badge-pill badge-role">{formattedWard}</span>
                                                        </td>
                                                        <td style={{ fontSize: "13px", color: "#475569" }}>
                                                            {new Date(adm.admittedAt).toLocaleString()}
                                                        </td>
                                                        <td style={{ color: "#64748b", fontSize: "13px" }}>
                                                            {adm.nurseNotes || "No notes attached"}
                                                        </td>
                                                        <td>
                                                            <span className={`badge-pill ${statusBadgeClass}`}>
                                                                {adm.status || "Admitted"}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        ) : (
                                            <tr>
                                                <td colSpan={5} style={{ textAlign: "center", color: "#94a3b8", padding: "32px" }}>
                                                    No admissions match the criteria
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* USERS REGISTRY TAB */}
                    {activeTab === "users" && (
                        <div className="panel-box">
                            <div className="panel-header">
                                <div className="panel-title-area">
                                    <div className="panel-icon-badge">
                                        <Users size={20} />
                                    </div>
                                    <div className="panel-title">System User Directory ({filteredUsers.length})</div>
                                </div>

                                <div className="filter-group">
                                    <Filter size={15} style={{ color: "#64748b" }} />
                                    <select
                                        className="filter-select"
                                        value={roleFilter}
                                        onChange={(e) => setRoleFilter(e.target.value)}
                                    >
                                        <option value="all">All Roles</option>
                                        <option value="patient">Patients</option>
                                        <option value="doctor">Doctors</option>
                                        <option value="nurse">Nurses</option>
                                        <option value="admin">Administrators</option>
                                    </select>
                                </div>
                            </div>

                            <div className="table-responsive">
                                <table className="custom-table">
                                    <thead>
                                        <tr>
                                            <th>User Info</th>
                                            <th>Email Address</th>
                                            <th>Account Role</th>
                                            <th>Registered On</th>
                                            <th style={{ textAlign: "right" }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredUsers.length > 0 ? (
                                            filteredUsers.map((u) => (
                                                <tr key={u.id}>
                                                    <td>
                                                        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                                            <div className="user-avatar" style={{ width: 34, height: 34, fontSize: 13 }}>
                                                                {u.name ? u.name.charAt(0) : "U"}
                                                            </div>
                                                            <div style={{ fontWeight: 700, color: "#0f172a" }}>{u.name}</div>
                                                        </div>
                                                    </td>
                                                    <td style={{ fontFamily: "monospace", fontSize: "13px", color: "#475569" }}>
                                                        {u.email}
                                                    </td>
                                                    <td>
                                                        <span className={`badge-pill badge-${u.role}`}>
                                                            {u.role}
                                                        </span>
                                                    </td>
                                                    <td style={{ fontSize: "13px", color: "#64748b" }}>
                                                        {new Date(u.createdAt).toLocaleDateString()}
                                                    </td>
                                                    <td style={{ textAlign: "right" }}>
                                                        {u.role !== "admin" && (
                                                            <button
                                                                className="btn-sm-action btn-delete"
                                                                onClick={() => handleDeleteUser(u.id)}
                                                            >
                                                                <Trash2 size={14} /> Delete
                                                            </button>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={5} style={{ textAlign: "center", color: "#94a3b8", padding: "32px" }}>
                                                    No users match the search/filter criteria
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* DOCTOR CONSOLE TAB */}
                    {activeTab === "doctors" && (
                        <div className="panel-box">
                            <div className="panel-header">
                                <div className="panel-title-area">
                                    <div className="panel-icon-badge">
                                        <Stethoscope size={20} />
                                    </div>
                                    <div className="panel-title">Doctor Credentials & Verification Desk ({filteredDoctors.length})</div>
                                </div>

                                <div className="filter-group">
                                    <Filter size={15} style={{ color: "#64748b" }} />
                                    <select
                                        className="filter-select"
                                        value={statusFilter}
                                        onChange={(e) => setStatusFilter(e.target.value)}
                                    >
                                        <option value="all">All Verification Statuses</option>
                                        <option value="Pending">Pending Approvals</option>
                                        <option value="Approved">Approved</option>
                                        <option value="Rejected">Rejected</option>
                                    </select>
                                </div>
                            </div>

                            <div className="table-responsive">
                                <table className="custom-table">
                                    <thead>
                                        <tr>
                                            <th>Doctor Name</th>
                                            <th>Specialization</th>
                                            <th>License No.</th>
                                            <th>Credentials & Documents</th>
                                            <th>Status</th>
                                            <th style={{ textAlign: "right" }}>Management Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredDoctors.length > 0 ? (
                                            filteredDoctors.map((doc) => (
                                                <tr key={doc.id}>
                                                    <td>
                                                        <div style={{ fontWeight: 800, color: "#0f172a" }}>
                                                            Dr. {doc.User?.name || "Attending Doctor"}
                                                        </div>
                                                        <div style={{ fontSize: "12px", color: "#64748b" }}>
                                                            {doc.User?.email}
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span className="badge-pill badge-role">{doc.specialization || "General"}</span>
                                                    </td>
                                                    <td style={{ fontFamily: "monospace", fontSize: "13px" }}>
                                                        {doc.licenseNumber || "N/A"}
                                                    </td>
                                                    <td>
                                                        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                                                            {doc.nicFrontUrl && (
                                                                <a href={doc.nicFrontUrl} target="_blank" rel="noreferrer" className="doc-pill">
                                                                    <ExternalLink size={12} /> NIC Front
                                                                </a>
                                                            )}
                                                            {doc.nicBackUrl && (
                                                                <a href={doc.nicBackUrl} target="_blank" rel="noreferrer" className="doc-pill">
                                                                    <ExternalLink size={12} /> NIC Back
                                                                </a>
                                                            )}
                                                            {doc.licenseDocumentUrl ? (
                                                                <a href={doc.licenseDocumentUrl} target="_blank" rel="noreferrer" className="doc-pill" style={{ color: "#0284c7" }}>
                                                                    <ExternalLink size={12} /> License PDF
                                                                </a>
                                                            ) : (
                                                                <span style={{ fontSize: "12px", color: "#94a3b8", fontStyle: "italic" }}>No PDF</span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span className={`badge-pill badge-${(doc.status || "Approved").toLowerCase()}`}>
                                                            {doc.status || "Approved"}
                                                        </span>
                                                        {doc.rejectionReason && (
                                                            <div style={{ fontSize: "11px", color: "#dc2626", marginTop: "2px" }}>
                                                                {doc.rejectionReason}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td style={{ textAlign: "right" }}>
                                                        <div style={{ display: "flex", gap: "6px", justifyContent: "flex-end" }}>
                                                            {doc.status !== "Approved" && (
                                                                <button
                                                                    className="btn-sm-action btn-approve"
                                                                    onClick={() => handleApproveDoctor(doc.id)}
                                                                >
                                                                    <Check size={14} /> Approve
                                                                </button>
                                                            )}
                                                            {doc.status !== "Rejected" && (
                                                                <button
                                                                    className="btn-sm-action btn-reject"
                                                                    onClick={() => handleRejectDoctor(doc.id)}
                                                                >
                                                                    <X size={14} /> Reject
                                                                </button>
                                                            )}
                                                            <button
                                                                className="btn-sm-action btn-edit"
                                                                onClick={() => setSelectedDoctor(doc)}
                                                            >
                                                                <Edit3 size={14} />
                                                            </button>
                                                            <button
                                                                className="btn-sm-action btn-delete"
                                                                onClick={() => handleDeleteDoctor(doc.id)}
                                                            >
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={6} style={{ textAlign: "center", color: "#94a3b8", padding: "32px" }}>
                                                    No doctors match the search/filter criteria
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* NURSE DESK TAB */}
                    {activeTab === "nurses" && (
                        <div className="panel-box">
                            <div className="panel-header">
                                <div className="panel-title-area">
                                    <div className="panel-icon-badge">
                                        <HeartPulse size={20} />
                                    </div>
                                    <div className="panel-title">Nurse Verification Desk & Registrations ({filteredNurses.length})</div>
                                </div>

                                <div className="filter-group">
                                    <Filter size={15} style={{ color: "#64748b" }} />
                                    <select
                                        className="filter-select"
                                        value={statusFilter}
                                        onChange={(e) => setStatusFilter(e.target.value)}
                                    >
                                        <option value="all">All Verification Statuses</option>
                                        <option value="Pending">Pending Approvals</option>
                                        <option value="Approved">Approved</option>
                                        <option value="Rejected">Rejected</option>
                                    </select>
                                </div>
                            </div>

                            <div className="table-responsive">
                                <table className="custom-table">
                                    <thead>
                                        <tr>
                                            <th>Nurse Name</th>
                                            <th>Department</th>
                                            <th>License No.</th>
                                            <th>Credentials & Resume</th>
                                            <th>Status</th>
                                            <th style={{ textAlign: "right" }}>Approval Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredNurses.length > 0 ? (
                                            filteredNurses.map((nur) => (
                                                <tr key={nur.id}>
                                                    <td>
                                                        <div style={{ fontWeight: 800, color: "#0f172a" }}>
                                                            Nurse {nur.User?.name || "Staff Nurse"}
                                                        </div>
                                                        <div style={{ fontSize: "12px", color: "#64748b" }}>
                                                            {nur.User?.email}
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span className="badge-pill badge-role">{nur.department || "General Ward"}</span>
                                                    </td>
                                                    <td style={{ fontFamily: "monospace", fontSize: "13px" }}>
                                                        {nur.licenseNumber || "N/A"}
                                                    </td>
                                                    <td>
                                                        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                                                            {nur.nicFrontUrl && (
                                                                <a href={nur.nicFrontUrl} target="_blank" rel="noreferrer" className="doc-pill">
                                                                    <ExternalLink size={12} /> NIC Front
                                                                </a>
                                                            )}
                                                            {nur.nicBackUrl && (
                                                                <a href={nur.nicBackUrl} target="_blank" rel="noreferrer" className="doc-pill">
                                                                    <ExternalLink size={12} /> NIC Back
                                                                </a>
                                                            )}
                                                            {nur.licenseDocumentUrl && (
                                                                <a href={nur.licenseDocumentUrl} target="_blank" rel="noreferrer" className="doc-pill" style={{ color: "#059669" }}>
                                                                    <ExternalLink size={12} /> Nursing License
                                                                </a>
                                                            )}
                                                            {nur.cvDocumentUrl && (
                                                                <a href={nur.cvDocumentUrl} target="_blank" rel="noreferrer" className="doc-pill" style={{ color: "#7c3aed" }}>
                                                                    <ExternalLink size={12} /> CV / Resume
                                                                </a>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span className={`badge-pill badge-${(nur.status || "Pending").toLowerCase()}`}>
                                                            {nur.status || "Pending"}
                                                        </span>
                                                        {nur.rejectionReason && (
                                                            <div style={{ fontSize: "11px", color: "#dc2626", marginTop: "2px" }}>
                                                                {nur.rejectionReason}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td style={{ textAlign: "right" }}>
                                                        <div style={{ display: "flex", gap: "6px", justifyContent: "flex-end" }}>
                                                            {nur.status !== "Approved" && (
                                                                <button
                                                                    className="btn-sm-action btn-approve"
                                                                    onClick={() => handleApproveNurse(nur.id)}
                                                                >
                                                                    <Check size={14} /> Approve
                                                                </button>
                                                            )}
                                                            {nur.status !== "Rejected" && (
                                                                <button
                                                                    className="btn-sm-action btn-reject"
                                                                    onClick={() => handleRejectNurse(nur.id)}
                                                                >
                                                                    <X size={14} /> Reject
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={6} style={{ textAlign: "center", color: "#94a3b8", padding: "32px" }}>
                                                    No nurses match the search/filter criteria
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* AUDIT TRAIL TAB */}
                    {activeTab === "audit" && (
                        <div className="panel-box">
                            <div className="panel-header">
                                <div className="panel-title-area">
                                    <div className="panel-icon-badge">
                                        <FileText size={20} />
                                    </div>
                                    <div className="panel-title">Security & Administrative Audit Trail Logs ({filteredAuditLogs.length})</div>
                                </div>
                            </div>

                            <div className="table-responsive">
                                <table className="custom-table">
                                    <thead>
                                        <tr>
                                            <th>Timestamp</th>
                                            <th>Administrative Action</th>
                                            <th>Entity Affected</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredAuditLogs.length > 0 ? (
                                            filteredAuditLogs.map((log) => (
                                                <tr key={log.id}>
                                                    <td style={{ fontFamily: "monospace", fontSize: "13px", color: "#475569" }}>
                                                        {new Date(log.timestamp || log.createdAt).toLocaleString()}
                                                    </td>
                                                    <td style={{ fontWeight: 700, color: "#0f172a" }}>
                                                        {log.action}
                                                    </td>
                                                    <td>
                                                        <span className="badge-pill badge-doctor">
                                                            {log.entityAffected || "System"}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={3} style={{ textAlign: "center", color: "#94a3b8", padding: "32px" }}>
                                                    No administrative audit events recorded
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Doctor Edit Modal */}
            {selectedDoctor && (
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
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
                            <h3 style={{ fontSize: "20px", fontWeight: 800, color: "#0f172a" }}>Edit Doctor Details</h3>
                            <button
                                onClick={() => setSelectedDoctor(null)}
                                style={{ background: "#f1f5f9", border: "none", width: 32, height: 32, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#64748b" }}
                            >
                                <X size={18} />
                            </button>
                        </div>
                        <form onSubmit={handleUpdateDoctor} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Doctor Full Name</label>
                                <input
                                    type="text"
                                    disabled
                                    value={`Dr. ${selectedDoctor.User?.name}`}
                                    style={{ padding: "12px", border: "1px solid #e2e8f0", borderRadius: "12px", background: "#f8fafc", outline: "none", fontSize: "14px", color: "#64748b", fontWeight: 600 }}
                                />
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Specialization</label>
                                <input
                                    type="text"
                                    required
                                    value={editDoctorForm.specialization}
                                    onChange={(e) => setEditDoctorForm({ ...editDoctorForm, specialization: e.target.value })}
                                    style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                />
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Medical License Number</label>
                                <input
                                    type="text"
                                    required
                                    value={editDoctorForm.licenseNumber}
                                    onChange={(e) => setEditDoctorForm({ ...editDoctorForm, licenseNumber: e.target.value })}
                                    style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px", fontFamily: "monospace" }}
                                />
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Contact Phone Number</label>
                                <input
                                    type="text"
                                    value={editDoctorForm.phone}
                                    onChange={(e) => setEditDoctorForm({ ...editDoctorForm, phone: e.target.value })}
                                    style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                />
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Duty Status</label>
                                <select
                                    value={editDoctorForm.availability}
                                    onChange={(e) => setEditDoctorForm({ ...editDoctorForm, availability: e.target.value })}
                                    style={{ padding: "12px", border: "1px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px", fontWeight: 600 }}
                                >
                                    <option value="Available">Available</option>
                                    <option value="On Duty">On Duty</option>
                                    <option value="On Call">On Call</option>
                                    <option value="Offline / Off Duty">Offline / Off Duty</option>
                                </select>
                            </div>
                            <div style={{ display: "flex", gap: "12px", marginTop: "12px" }}>
                                <button
                                    type="button"
                                    onClick={() => setSelectedDoctor(null)}
                                    style={{ flex: 1, padding: "14px", background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "12px", color: "#475569", fontWeight: 700, cursor: "pointer" }}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    style={{ flex: 1, padding: "14px", background: "linear-gradient(135deg, #10b981, #059669)", border: "none", borderRadius: "12px", color: "#fff", fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 12px rgba(16,185,129,0.3)" }}
                                >
                                    Save Changes
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Custom Confirmation Modal */}
            {confirmModal && (
                <div style={{
                    position: "fixed",
                    top: 0, left: 0, right: 0, bottom: 0,
                    background: "rgba(15, 23, 42, 0.6)",
                    backdropFilter: "blur(8px)",
                    display: "flex", justifyContent: "center", alignItems: "center",
                    zIndex: 9999
                }}>
                    <div style={{
                        background: "#ffffff",
                        borderRadius: "24px",
                        padding: "32px",
                        maxWidth: "460px",
                        width: "100%",
                        margin: "20px",
                        boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
                        border: "1px solid #e2e8f0"
                    }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
                            <div style={{ width: 38, height: 38, borderRadius: 12, background: "#fee2e2", color: "#ef4444", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                <AlertTriangle size={20} />
                            </div>
                            <h3 style={{ fontSize: "18px", fontWeight: 800, color: "#0f172a" }}>{confirmModal.title}</h3>
                        </div>
                        <p style={{ fontSize: "14px", color: "#475569", lineHeight: "1.5", marginBottom: "24px" }}>
                            {confirmModal.message}
                        </p>
                        <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
                            <button
                                onClick={() => setConfirmModal(null)}
                                style={{ padding: "12px 20px", background: "#f1f5f9", color: "#475569", border: "1px solid #cbd5e1", borderRadius: "12px", fontWeight: "700", cursor: "pointer" }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => { confirmModal.onConfirm(); setConfirmModal(null); }}
                                style={{ padding: "12px 20px", background: "#ef4444", color: "#ffffff", border: "none", borderRadius: "12px", fontWeight: "700", cursor: "pointer", boxShadow: "0 4px 12px rgba(239,68,68,0.3)" }}
                            >
                                Confirm Action
                            </button>
                        </div>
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
