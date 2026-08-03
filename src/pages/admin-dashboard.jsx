import { useState, useEffect } from "react";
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
    RefreshCw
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

    const [users, setUsers] = useState([]);
    const [doctors, setDoctors] = useState([]);
    const [nurses, setNurses] = useState([]);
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
                setAdmissions(admissionsRes.data.data);
            }

            // Fetch users registry
            const usersRes = await api.get("/admin/users");
            if (usersRes.data?.success) {
                setUsers(usersRes.data.data);
            }

            // Fetch doctors registry
            const doctorsRes = await api.get("/admin/doctors");
            if (doctorsRes.data?.success) {
                setDoctors(doctorsRes.data.data);
            }

            // Fetch nurses registry
            const nursesRes = await api.get("/admin/nurses");
            if (nursesRes.data?.success) {
                setNurses(nursesRes.data.data);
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
        // Redirect if not admin
        const storedUser = localStorage.getItem("user");
        if (storedUser) {
            const user = JSON.parse(storedUser);
            if (user.role !== "admin") {
                navigate("/login", { replace: true });
            }
        } else {
            navigate("/login", { replace: true });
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

    const adminUser = JSON.parse(localStorage.getItem("user") || '{"name": "System Administrator", "email": "admin@carelink.com"}');

    const statCards = [
        { label: "Total Users", value: stats.totalUsers, icon: Users, color: "#10b981", bg: "rgba(16,185,129,0.1)" },
        { label: "Registered Patients", value: stats.totalPatients, icon: HeartPulse, color: "#3b82f6", bg: "rgba(59,130,246,0.1)" },
        { label: "Active Doctors", value: stats.totalDoctors, icon: Stethoscope, color: "#8b5cf6", bg: "rgba(139,92,246,0.1)" },
        { label: "Appointments Booked", value: stats.totalAppointments, icon: CalendarClock, color: "#eab308", bg: "rgba(234,179,8,0.1)" },
        { label: "Pending Triages", value: stats.pendingTriages, icon: ShieldAlert, color: "#ef4444", bg: "rgba(239,68,68,0.1)" },
        { label: "Hospital Admissions", value: stats.activeAdmissions, icon: Activity, color: "#ec4899", bg: "rgba(236,72,153,0.1)" }
    ];

    if (loading) {
        return (
            <div className="loading-screen">
                <div className="loading-spinner" />
                <p>Loading Admin Dashboard...</p>
                <style>{`
                    .loading-screen {
                        display: flex; flex-direction: column; align-items: center; justify-content: center;
                        min-height: 100vh; font-family: 'Inter', sans-serif; background-color: #eef8f0; color: #065f46;
                    }
                    .loading-spinner {
                        width: 40px; height: 40px; border: 4px solid rgba(16,185,129,0.2); border-top-color: #10b981;
                        border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: 16px;
                    }
                    @keyframes spin { to { transform: rotate(360deg); } }
                `}</style>
            </div>
        );
    }

    return (
        <>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');

                * { box-sizing: border-box; margin: 0; padding: 0; }

                .dashboard-root {
                    min-height: 100vh;
                    display: flex;
                    font-family: 'Inter', sans-serif;
                    background-color: #eef8f0;
                    color: #022c22;
                }

                /* Sidebar */
                .sidebar {
                    width: 260px;
                    background: linear-gradient(180deg, #064e3b 0%, #022c22 100%);
                    color: #ffffff;
                    display: flex;
                    flex-direction: column;
                    padding: 32px 20px;
                    flex-shrink: 0;
                }

                .brand-section {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    margin-bottom: 40px;
                }

                .brand-icon {
                    width: 40px;
                    height: 40px;
                    border-radius: 12px;
                    background: rgba(255,255,255,0.1);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: #10b981;
                    border: 1px solid rgba(255,255,255,0.1);
                }

                .brand-name {
                    font-size: 20px;
                    font-weight: 800;
                    letter-spacing: -0.5px;
                }

                .brand-tag {
                    font-size: 10px;
                    text-transform: uppercase;
                    letter-spacing: 0.15em;
                    color: #a7f3d0;
                }

                .nav-menu {
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                    flex-grow: 1;
                }

                .nav-item {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    padding: 12px 16px;
                    border-radius: 12px;
                    color: #a7f3d0;
                    font-size: 14.5px;
                    font-weight: 500;
                    cursor: pointer;
                    transition: all 0.2s ease;
                }

                .nav-item:hover, .nav-item.active {
                    background: rgba(255,255,255,0.08);
                    color: #ffffff;
                }

                .nav-item.active {
                    border-left: 3px solid #10b981;
                }

                .user-section {
                    margin-top: auto;
                    padding-top: 20px;
                    border-top: 1px solid rgba(255,255,255,0.1);
                    display: flex;
                    flex-direction: column;
                    gap: 16px;
                }

                .user-profile {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                }

                .avatar {
                    width: 36px;
                    height: 36px;
                    border-radius: 50%;
                    background: #10b981;
                    color: white;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-weight: 700;
                }

                .user-info {
                    display: flex;
                    flex-direction: column;
                }

                .user-name {
                    font-size: 13.5px;
                    font-weight: 600;
                }

                .user-role {
                    font-size: 11px;
                    color: #6ee7b7;
                }

                .logout-btn {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    background: rgba(239, 68, 68, 0.15);
                    border: 1px solid rgba(239, 68, 68, 0.2);
                    padding: 10px;
                    border-radius: 10px;
                    color: #fca5a5;
                    font-size: 13.5px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: all 0.2s;
                }

                .logout-btn:hover {
                    background: rgba(239, 68, 68, 0.3);
                    color: #ffffff;
                }

                /* Main Body */
                .main-content {
                    flex-grow: 1;
                    padding: 40px;
                    overflow-y: auto;
                }

                .header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 32px;
                }

                .header-title h1 {
                    font-size: 28px;
                    font-weight: 800;
                    color: #064e3b;
                    letter-spacing: -0.5px;
                }

                .header-title p {
                    font-size: 14.5px;
                    color: #059669;
                    margin-top: 4px;
                }

                .action-btns {
                    display: flex;
                    gap: 12px;
                }

                .btn-refresh {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    background: #ffffff;
                    border: 1px solid rgba(16,185,129,0.25);
                    padding: 10px 18px;
                    border-radius: 12px;
                    color: #059669;
                    font-size: 14px;
                    font-weight: 600;
                    cursor: pointer;
                    box-shadow: 0 2px 4px rgba(0,0,0,0.02);
                    transition: all 0.2s;
                }

                .btn-refresh:hover {
                    background: #f0fdf4;
                    transform: translateY(-1px);
                }

                .refreshing-spin {
                    animation: spin 1s linear infinite;
                }

                /* Error banner */
                .error-banner {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    background: rgba(239,68,68,0.1);
                    border: 1px solid rgba(239,68,68,0.2);
                    border-radius: 16px;
                    padding: 16px 20px;
                    color: #b91c1c;
                    margin-bottom: 24px;
                }

                /* Stat Cards Grid */
                .stats-grid {
                    display: grid;
                    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
                    gap: 20px;
                    margin-bottom: 32px;
                }

                .stat-card {
                    background: #ffffff;
                    border: 1px solid rgba(16,185,129,0.15);
                    border-radius: 20px;
                    padding: 24px;
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    box-shadow: 0 4px 12px rgba(16,185,129,0.02);
                }

                .stat-info {
                    display: flex;
                    flex-direction: column;
                }

                .stat-label {
                    font-size: 12.5px;
                    text-transform: uppercase;
                    letter-spacing: 0.08em;
                    color: #059669;
                    font-weight: 600;
                }

                .stat-value {
                    font-size: 32px;
                    font-weight: 800;
                    color: #022c22;
                    margin-top: 8px;
                }

                .stat-icon-wrap {
                    width: 44px;
                    height: 44px;
                    border-radius: 12px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }

                /* Lower Section */
                .dashboard-details {
                    display: grid;
                    grid-template-columns: 1fr;
                    gap: 28px;
                }

                @media (min-width: 1200px) {
                    .dashboard-details {
                        grid-template-columns: 2fr 1fr;
                    }
                }

                .detail-box {
                    background: #ffffff;
                    border: 1px solid rgba(16,185,129,0.15);
                    border-radius: 24px;
                    padding: 32px;
                    box-shadow: 0 4px 16px rgba(16,185,129,0.02);
                }

                .box-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 24px;
                }

                .box-title {
                    font-size: 18px;
                    font-weight: 800;
                    color: #064e3b;
                }

                /* Table Styling */
                .admissions-table-wrap {
                    overflow-x: auto;
                }

                .admissions-table {
                    width: 100%;
                    border-collapse: collapse;
                    text-align: left;
                }

                .admissions-table th {
                    padding: 14px 16px;
                    background: #f0fdf4;
                    color: #065f46;
                    font-size: 12px;
                    text-transform: uppercase;
                    letter-spacing: 0.08em;
                    font-weight: 600;
                    border-bottom: 1.5px solid rgba(16,185,129,0.15);
                }

                .admissions-table td {
                    padding: 16px;
                    border-bottom: 1px solid rgba(16,185,129,0.1);
                    font-size: 14px;
                }

                .admissions-table tr:hover td {
                    background: #f7fee7;
                }

                .status-badge {
                    display: inline-flex;
                    padding: 4px 10px;
                    border-radius: 100px;
                    font-size: 11.5px;
                    font-weight: 600;
                }

                .status-badge.admitted {
                    background: rgba(16,185,129,0.1);
                    color: #059669;
                }

                /* System info box */
                .health-list {
                    display: flex;
                    flex-direction: column;
                    gap: 16px;
                }

                .health-item {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    background: #f8fafc;
                    border: 1px solid rgba(0,0,0,0.03);
                    padding: 14px 18px;
                    border-radius: 14px;
                }

                .health-icon {
                    color: #059669;
                }

                .health-details {
                    display: flex;
                    flex-direction: column;
                }

                .health-label {
                    font-size: 11.5px;
                    color: #64748b;
                    text-transform: uppercase;
                    letter-spacing: 0.05em;
                }

                .health-val {
                    font-size: 14px;
                    font-weight: 600;
                    margin-top: 2px;
                }

                .health-status-indicator {
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    font-weight: 600;
                }

                .health-dot {
                    width: 8px;
                    height: 8px;
                    border-radius: 50%;
                }

                .health-dot.healthy { background-color: #10b981; animation: pulse 2s infinite; }
                .health-dot.unhealthy { background-color: #ef4444; }

                @keyframes pulse {
                    0%, 100% { transform: scale(1); opacity: 1; }
                    50% { transform: scale(1.2); opacity: 0.6; }
                }
            `}</style>

            <div className="dashboard-root">
                {/* Sidebar */}
                <div className="sidebar">
                    <div className="brand-section">
                        <div className="brand-icon">
                            <Activity size={20} />
                        </div>
                        <div>
                            <div className="brand-name">CareLink</div>
                            <div className="brand-tag">Administration</div>
                        </div>
                    </div>

                    <div className="nav-menu">
                        <div
                            className={`nav-item ${activeTab === "overview" ? "active" : ""}`}
                            onClick={() => setActiveTab("overview")}
                        >
                            <Server size={18} />
                            Overview
                        </div>
                        <div
                            className={`nav-item ${activeTab === "admissions" ? "active" : ""}`}
                            onClick={() => setActiveTab("admissions")}
                        >
                            <Activity size={18} />
                            Admissions
                        </div>
                        <div
                            className={`nav-item ${activeTab === "users" ? "active" : ""}`}
                            onClick={() => setActiveTab("users")}
                        >
                            <Users size={18} />
                            User Registry
                        </div>
                        <div
                            className={`nav-item ${activeTab === "doctors" ? "active" : ""}`}
                            onClick={() => setActiveTab("doctors")}
                        >
                            <Stethoscope size={18} />
                            Doctor Console
                        </div>
                        <div
                            className={`nav-item ${activeTab === "nurses" ? "active" : ""}`}
                            onClick={() => setActiveTab("nurses")}
                        >
                            <HeartPulse size={18} />
                            Nurse Verification Desk
                        </div>
                    </div>

                    <div className="user-section">
                        <div className="user-profile">
                            <div className="avatar">
                                {adminUser.name.charAt(0)}
                            </div>
                            <div className="user-info">
                                <div className="user-name">{adminUser.name}</div>
                                <div className="user-role">System Admin</div>
                            </div>
                        </div>

                        <button className="logout-btn" onClick={handleLogout}>
                            <LogOut size={16} />
                            Sign Out
                        </button>
                    </div>
                </div>

                {/* Main Content */}
                <div className="main-content">
                    <div className="header">
                        <div className="header-title">
                            <h1>System Metrics & Telemetry</h1>
                            <p>Real-time statistics for the CareLink Healthcare ecosystem</p>
                        </div>
                        <div className="action-btns">
                            <button className="btn-refresh" onClick={handleRefresh} disabled={refreshing}>
                                <RefreshCw size={16} className={refreshing ? "refreshing-spin" : ""} />
                                Refresh Stats
                            </button>
                        </div>
                    </div>

                    {error && (
                        <div className="error-banner">
                            <ShieldAlert size={20} />
                            <span>{error}</span>
                        </div>
                    )}

                    {activeTab === "overview" && (
                        <>
                            {/* Stat cards grid */}
                            <div className="stats-grid">
                                {statCards.map(({ label, value, icon: Icon, color, bg }) => (
                                    <div className="stat-card" key={label}>
                                        <div className="stat-info">
                                            <span className="stat-label">{label}</span>
                                            <span className="stat-value">{value}</span>
                                        </div>
                                        <div className="stat-icon-wrap" style={{ backgroundColor: bg, color: color }}>
                                            <Icon size={20} />
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Details and Health Section */}
                            <div className="dashboard-details">
                                <div className="detail-box">
                                    <div className="box-header">
                                        <div className="box-title">System Status Overview</div>
                                    </div>
                                    <div className="health-list">
                                        <div className="health-item">
                                            <Server className="health-icon" size={20} />
                                            <div className="health-details">
                                                <span className="health-label">API Service Health</span>
                                                <div className="health-status-indicator">
                                                    <div className={`health-dot ${systemHealth.status === "healthy" ? "healthy" : "unhealthy"}`} />
                                                    <span className="health-val" style={{ textTransform: "capitalize" }}>
                                                        {systemHealth.status}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="health-item">
                                            <Clock className="health-icon" size={20} />
                                            <div className="health-details">
                                                <span className="health-label">Backend Environment</span>
                                                <span className="health-val">Development (Node.js Express)</span>
                                            </div>
                                        </div>
                                        <div className="health-item">
                                            <TrendingUp className="health-icon" size={20} />
                                            <div className="health-details">
                                                <span className="health-label">Last API Ping</span>
                                                <span className="health-val">
                                                    {systemHealth.timestamp ? new Date(systemHealth.timestamp).toLocaleTimeString() : "Never"}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="detail-box">
                                    <div className="box-header">
                                        <div className="box-title">Admissions Quick Glance</div>
                                    </div>
                                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                                        <div style={{ fontSize: "14px", color: "#059669" }}>
                                            Currently active admissions: <strong>{admissions.length}</strong>
                                        </div>
                                        {admissions.slice(0, 3).map((adm) => (
                                            <div key={adm.id} style={{ borderBottom: "1px solid #f1f5f9", paddingBottom: "10px" }}>
                                                <div style={{ fontWeight: "700", fontSize: "14px" }}>{adm.patientName}</div>
                                                <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                                                    Ward {adm.ward} · Admitted {new Date(adm.admittedAt).toLocaleDateString()}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </>
                    )}

                    {activeTab === "admissions" && (
                        <div className="detail-box">
                            <div className="box-header">
                                <div className="box-title">Active Hospital Admissions</div>
                            </div>
                            <div className="admissions-table-wrap">
                                <table className="admissions-table">
                                    <thead>
                                        <tr>
                                            <th>Patient Name</th>
                                            <th>Ward ID</th>
                                            <th>Admit Date</th>
                                            <th>Nurse Notes</th>
                                            <th>Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {admissions.length > 0 ? (
                                            admissions.map((adm) => (
                                                <tr key={adm.id}>
                                                    <td style={{ fontWeight: "600" }}>{adm.patientName}</td>
                                                    <td>{adm.ward}</td>
                                                    <td>{new Date(adm.admittedAt).toLocaleString()}</td>
                                                    <td style={{ color: "#64748b", fontSize: "13px" }}>{adm.nurseNotes}</td>
                                                    <td>
                                                        <span className="status-badge admitted">
                                                            {adm.status}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={5} style={{ textAlign: "center", color: "#64748b", padding: "24px" }}>
                                                    No active admissions recorded in system
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {activeTab === "users" && (
                        <div className="detail-box">
                            <div className="box-header">
                                <div className="box-title">System User Registry</div>
                            </div>
                            <div className="admissions-table-wrap">
                                <table className="admissions-table">
                                    <thead>
                                        <tr>
                                            <th>Name</th>
                                            <th>Email Address</th>
                                            <th>Role</th>
                                            <th>Created Date</th>
                                            <th style={{ textAlign: "right" }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {users.map((u) => (
                                            <tr key={u.id}>
                                                <td style={{ fontWeight: "600" }}>{u.name}</td>
                                                <td style={{ fontFamily: "monospace" }}>{u.email}</td>
                                                <td>
                                                    <span className="status-badge admitted" style={{ textTransform: "capitalize", background: u.role === 'admin' ? 'rgba(139,92,246,0.1)' : u.role === 'doctor' ? 'rgba(59,130,246,0.1)' : 'rgba(16,185,129,0.1)', color: u.role === 'admin' ? '#8b5cf6' : u.role === 'doctor' ? '#3b82f6' : '#059669' }}>
                                                        {u.role}
                                                    </span>
                                                </td>
                                                <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                                                <td style={{ textAlign: "right" }}>
                                                    {u.role !== 'admin' && (
                                                        <button 
                                                            onClick={() => handleDeleteUser(u.id)}
                                                            style={{ padding: "6px 12px", background: "#fee2e2", color: "#ef4444", border: "1px solid #fca5a5", borderRadius: "8px", fontWeight: "600", cursor: "pointer" }}
                                                        >
                                                            Delete
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {activeTab === "doctors" && (
                        <div className="detail-box">
                            <div className="box-header">
                                <div className="box-title">Doctor Verification Desk & Attending Clinicians</div>
                            </div>
                            <div className="admissions-table-wrap">
                                <table className="admissions-table">
                                    <thead>
                                        <tr>
                                            <th>Doctor Name</th>
                                            <th>Specialization</th>
                                            <th>License No.</th>
                                            <th>Credentials & License</th>
                                            <th>Verification Status</th>
                                            <th style={{ textAlign: "right" }}>Approval Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {doctors.map((doc) => (
                                            <tr key={doc.id}>
                                                <td style={{ fontWeight: "600" }}>Dr. {doc.User?.name || "Attending Doctor"}</td>
                                                <td>{doc.specialization || "General Medicine"}</td>
                                                <td style={{ fontFamily: "monospace" }}>{doc.licenseNumber || "N/A"}</td>
                                                <td>
                                                    <div style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px" }}>
                                                        {doc.nicFrontUrl && (
                                                            <a href={doc.nicFrontUrl} target="_blank" rel="noreferrer" style={{ color: "#059669", textDecoration: "none", fontWeight: 600 }}>
                                                                🖼️ NIC Front Document
                                                            </a>
                                                        )}
                                                        {doc.nicBackUrl && (
                                                            <a href={doc.nicBackUrl} target="_blank" rel="noreferrer" style={{ color: "#059669", textDecoration: "none", fontWeight: 600 }}>
                                                                🖼️ NIC Back Document
                                                            </a>
                                                        )}
                                                        {doc.licenseDocumentUrl ? (
                                                            <a href={doc.licenseDocumentUrl} target="_blank" rel="noreferrer" style={{ color: "#2563eb", textDecoration: "none", fontWeight: 700 }}>
                                                                📕 Medical License (PDF)
                                                            </a>
                                                        ) : (
                                                            <span style={{ color: "#94a3b8", fontStyle: "italic" }}>No PDF uploaded</span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td>
                                                    <span className="status-badge admitted" style={{
                                                        background: doc.status === 'Approved' ? 'rgba(16,185,129,0.12)' : doc.status === 'Rejected' ? 'rgba(239,68,68,0.12)' : 'rgba(234,179,8,0.15)',
                                                        color: doc.status === 'Approved' ? '#059669' : doc.status === 'Rejected' ? '#dc2626' : '#d97706',
                                                        fontWeight: 700
                                                    }}>
                                                        {doc.status || 'Approved'}
                                                    </span>
                                                    {doc.rejectionReason && (
                                                        <div style={{ fontSize: "10px", color: "#dc2626", marginTop: "2px" }}>
                                                            {doc.rejectionReason}
                                                        </div>
                                                    )}
                                                </td>
                                                <td style={{ textAlign: "right" }}>
                                                    <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
                                                        {doc.status !== 'Approved' && (
                                                            <button 
                                                                onClick={() => handleApproveDoctor(doc.id)}
                                                                style={{ padding: "6px 12px", background: "#dcfce7", color: "#166534", border: "1px solid #86efac", borderRadius: "8px", fontWeight: "700", cursor: "pointer" }}
                                                            >
                                                                Approve
                                                            </button>
                                                        )}
                                                        {doc.status !== 'Rejected' && (
                                                            <button 
                                                                onClick={() => handleRejectDoctor(doc.id)}
                                                                style={{ padding: "6px 12px", background: "#fee2e2", color: "#991b1b", border: "1px solid #fca5a5", borderRadius: "8px", fontWeight: "700", cursor: "pointer" }}
                                                            >
                                                                Reject
                                                            </button>
                                                        )}
                                                        <button 
                                                            onClick={() => setSelectedDoctor(doc)}
                                                            style={{ padding: "6px 10px", background: "#f1f5f9", color: "#475569", border: "1px solid #cbd5e1", borderRadius: "8px", fontWeight: "600", cursor: "pointer" }}
                                                        >
                                                            Edit
                                                        </button>
                                                        <button 
                                                            onClick={() => handleDeleteDoctor(doc.id)}
                                                            style={{ padding: "6px 10px", background: "#f8fafc", color: "#94a3b8", border: "1px solid #e2e8f0", borderRadius: "8px", fontWeight: "600", cursor: "pointer" }}
                                                        >
                                                            Remove
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {activeTab === "nurses" && (
                        <div className="detail-box">
                            <div className="box-header">
                                <div className="box-title">Nurse Verification Desk & Staff Registrations</div>
                            </div>
                            <div className="admissions-table-wrap">
                                <table className="admissions-table">
                                    <thead>
                                        <tr>
                                            <th>Nurse Name</th>
                                            <th>Department / Ward</th>
                                            <th>License No.</th>
                                            <th>Verification Credentials & CV</th>
                                            <th>Verification Status</th>
                                            <th style={{ textAlign: "right" }}>Approval Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {nurses.map((nur) => (
                                            <tr key={nur.id}>
                                                <td style={{ fontWeight: "600" }}>Nurse {nur.User?.name || "Staff Nurse"}</td>
                                                <td>{nur.department || "General Ward"}</td>
                                                <td style={{ fontFamily: "monospace" }}>{nur.licenseNumber || "N/A"}</td>
                                                <td>
                                                    <div style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px" }}>
                                                        {nur.nicFrontUrl && (
                                                            <a href={nur.nicFrontUrl} target="_blank" rel="noreferrer" style={{ color: "#2563eb", textDecoration: "none", fontWeight: 600 }}>
                                                                🖼️ NIC Front Document
                                                            </a>
                                                        )}
                                                        {nur.nicBackUrl && (
                                                            <a href={nur.nicBackUrl} target="_blank" rel="noreferrer" style={{ color: "#2563eb", textDecoration: "none", fontWeight: 600 }}>
                                                                🖼️ NIC Back Document
                                                            </a>
                                                        )}
                                                        {nur.licenseDocumentUrl ? (
                                                            <a href={nur.licenseDocumentUrl} target="_blank" rel="noreferrer" style={{ color: "#059669", textDecoration: "none", fontWeight: 700 }}>
                                                                📕 Nursing License (PDF)
                                                            </a>
                                                        ) : (
                                                            <span style={{ color: "#94a3b8", fontStyle: "italic" }}>No PDF uploaded</span>
                                                        )}
                                                        {nur.cvDocumentUrl ? (
                                                            <a href={nur.cvDocumentUrl} target="_blank" rel="noreferrer" style={{ color: "#7c3aed", textDecoration: "none", fontWeight: 700 }}>
                                                                📄 Nurse CV / Resume
                                                            </a>
                                                        ) : (
                                                            <span style={{ color: "#94a3b8", fontStyle: "italic" }}>No CV uploaded</span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td>
                                                    <span className="status-badge admitted" style={{
                                                        background: nur.status === 'Approved' ? 'rgba(16,185,129,0.12)' : nur.status === 'Rejected' ? 'rgba(239,68,68,0.12)' : 'rgba(234,179,8,0.15)',
                                                        color: nur.status === 'Approved' ? '#059669' : nur.status === 'Rejected' ? '#dc2626' : '#d97706',
                                                        fontWeight: 700
                                                    }}>
                                                        {nur.status || 'Pending'}
                                                    </span>
                                                    {nur.rejectionReason && (
                                                        <div style={{ fontSize: "10px", color: "#dc2626", marginTop: "2px" }}>
                                                            {nur.rejectionReason}
                                                        </div>
                                                    )}
                                                </td>
                                                <td style={{ textAlign: "right" }}>
                                                    <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
                                                        {nur.status !== 'Approved' && (
                                                            <button 
                                                                onClick={() => handleApproveNurse(nur.id)}
                                                                style={{ padding: "6px 12px", background: "#dcfce7", color: "#166534", border: "1px solid #86efac", borderRadius: "8px", fontWeight: "700", cursor: "pointer" }}
                                                            >
                                                                Approve
                                                            </button>
                                                        )}
                                                        {nur.status !== 'Rejected' && (
                                                            <button 
                                                                onClick={() => handleRejectNurse(nur.id)}
                                                                style={{ padding: "6px 12px", background: "#fee2e2", color: "#991b1b", border: "1px solid #fca5a5", borderRadius: "8px", fontWeight: "700", cursor: "pointer" }}
                                                            >
                                                                Reject
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Doctor Edit Modal */}
            {selectedDoctor && (
                <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(15, 23, 42, 0.7)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000 }}>
                    <div style={{ background: "#ffffff", borderRadius: "24px", padding: "32px", maxWidth: "500px", width: "100%", margin: "20px", boxShadow: "0 10px 25px rgba(0,0,0,0.1)", border: "1px solid #e2e8f0" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                            <h3 style={{ fontSize: "20px", fontWeight: 800, color: "#1e293b" }}>Edit Doctor Details</h3>
                            <button onClick={() => setSelectedDoctor(null)} style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer" }}><X size={20} /></button>
                        </div>
                        <form onSubmit={handleUpdateDoctor} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>Doctor Name</label>
                                <input 
                                    type="text" 
                                    disabled 
                                    value={`Dr. ${selectedDoctor.User?.name}`} 
                                    style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", background: "#f1f5f9", outline: "none", fontSize: "14px", color: "#475569" }}
                                />
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>Specialization</label>
                                <input 
                                    type="text" 
                                    required 
                                    value={editDoctorForm.specialization} 
                                    onChange={(e) => setEditDoctorForm({ ...editDoctorForm, specialization: e.target.value })}
                                    style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                />
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>License Number</label>
                                <input 
                                    type="text" 
                                    required 
                                    value={editDoctorForm.licenseNumber} 
                                    onChange={(e) => setEditDoctorForm({ ...editDoctorForm, licenseNumber: e.target.value })}
                                    style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                />
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>Phone Number</label>
                                <input 
                                    type="text" 
                                    value={editDoctorForm.phone} 
                                    onChange={(e) => setEditDoctorForm({ ...editDoctorForm, phone: e.target.value })}
                                    style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                />
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>Availability Status</label>
                                <select 
                                    value={editDoctorForm.availability} 
                                    onChange={(e) => setEditDoctorForm({ ...editDoctorForm, availability: e.target.value })}
                                    style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                >
                                    <option value="Available">Available</option>
                                    <option value="On Duty">On Duty</option>
                                    <option value="On Call">On Call</option>
                                    <option value="Offline / Off Duty">Offline / Off Duty</option>
                                </select>
                            </div>
                            <button 
                                type="submit" 
                                style={{ padding: "14px", background: "linear-gradient(135deg, #3b82f6, #1d4ed8)", border: "none", borderRadius: "12px", color: "#fff", fontWeight: 700, cursor: "pointer", marginTop: "10px" }}
                            >
                                Save Changes
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Custom Confirmation Modal */}
            {confirmModal && (
                <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(15, 23, 42, 0.7)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 9999 }}>
                    <div style={{ background: "#ffffff", borderRadius: "24px", padding: "32px", maxWidth: "450px", width: "100%", margin: "20px", boxShadow: "0 20px 40px rgba(0,0,0,0.15)", border: "1px solid #e2e8f0" }}>
                        <h3 style={{ fontSize: "18px", fontWeight: 800, color: "#0f172a", marginBottom: "12px" }}>{confirmModal.title}</h3>
                        <p style={{ fontSize: "14px", color: "#475569", lineHeight: "1.5", marginBottom: "24px" }}>{confirmModal.message}</p>
                        <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
                            <button 
                                onClick={() => setConfirmModal(null)} 
                                style={{ padding: "10px 20px", background: "#f1f5f9", color: "#475569", border: "1px solid #cbd5e1", borderRadius: "12px", fontWeight: "600", cursor: "pointer" }}
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={() => { confirmModal.onConfirm(); setConfirmModal(null); }} 
                                style={{ padding: "10px 20px", background: "#ef4444", color: "#ffffff", border: "none", borderRadius: "12px", fontWeight: "600", cursor: "pointer" }}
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
                    background: toast.type === "error" ? "#fecaca" : toast.type === "success" ? "#d1fae5" : "#e0f2fe",
                    color: toast.type === "error" ? "#991b1b" : toast.type === "success" ? "#065f46" : "#0369a1",
                    border: `1px solid ${toast.type === "error" ? "#fca5a5" : toast.type === "success" ? "#a7f3d0" : "#7dd3fc"}`,
                    padding: "16px 24px",
                    borderRadius: "16px",
                    boxShadow: "0 10px 30px rgba(0, 0, 0, 0.15)",
                    zIndex: 9999,
                    fontWeight: "600",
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
                            fontSize: "14px",
                            marginLeft: "8px" 
                        }}
                    >
                        ✕
                    </button>
                </div>
            )}
        </>
    );
}
