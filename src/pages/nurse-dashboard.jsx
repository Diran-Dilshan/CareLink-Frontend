import { useState, useEffect } from "react";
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
    BedDouble
} from "lucide-react";

export default function NurseDashboard() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState("admissions");
    const [loading, setLoading] = useState(true);
    const [admissions, setAdmissions] = useState([]);
    const [nurseProfile, setNurseProfile] = useState({ name: "Staff Nurse", department: "General Ward", licenseNumber: "NUR-100" });
    const [toast, setToast] = useState(null);

    // Selected admission for Bed assignment modal
    const [selectedAdmission, setSelectedAdmission] = useState(null);
    const [confirmWardForm, setConfirmWardForm] = useState({ ward: "", nurseNotes: "" });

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

    const showToast = (message, type = "info") => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 5000);
    };

    const fetchNurseData = async () => {
        try {
            const res = await api.get("/nurse/admissions");
            if (res.data?.success) {
                setAdmissions(res.data.data);
                if (res.data.nurseProfile) {
                    setNurseProfile(res.data.nurseProfile);
                }
            }
        } catch (err) {
            console.error("Failed to fetch nurse data:", err);
            showToast("Failed to load nurse data from server.", "error");
        } finally {
            setLoading(false);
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
        }
    };

    const handleRecordVitals = async (e) => {
        e.preventDefault();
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
            showToast("Error recording vitals: " + err.message, "error");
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

    if (loading) {
        return (
            <div className="nurse-loading">
                <div className="nurse-spinner" />
                <p>Loading Nurse Clinical Console...</p>
                <style>{`
                    .nurse-loading {
                        display: flex; flex-direction: column; align-items: center; justify-content: center;
                        min-height: 100vh; font-family: 'Inter', sans-serif; background: #eef8f0; color: #065f46;
                    }
                    .nurse-spinner {
                        width: 40px; height: 40px; border: 4px solid rgba(16,185,129,0.2); border-top-color: #10b981;
                        border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: 16px;
                    }
                    @keyframes spin { to { transform: rotate(360deg); } }
                `}</style>
            </div>
        );
    }

    const assignedCount = admissions.filter(a => a.status === 'Admission Ordered').length;
    const activeBedCount = admissions.filter(a => a.status === 'Admitted').length;

    return (
        <>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');

                * { box-sizing: border-box; margin: 0; padding: 0; }

                .nurse-root {
                    min-height: 100vh;
                    display: flex;
                    font-family: 'Inter', sans-serif;
                    background-color: #f0fdf4;
                    color: #022c22;
                }

                .nurse-sidebar {
                    width: 270px;
                    background: linear-gradient(180deg, #065f46 0%, #022c22 100%);
                    color: #ffffff;
                    display: flex;
                    flex-direction: column;
                    padding: 32px 20px;
                    flex-shrink: 0;
                }

                .nurse-brand {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    margin-bottom: 36px;
                }

                .nurse-brand-icon {
                    width: 42px; height: 42px;
                    border-radius: 14px;
                    background: rgba(255,255,255,0.15);
                    display: flex; align-items: center; justify-content: center;
                    color: #34d399;
                    border: 1px solid rgba(255,255,255,0.2);
                }

                .nurse-brand-title { font-size: 20px; font-weight: 800; }
                .nurse-brand-sub { font-size: 10px; text-transform: uppercase; letter-spacing: 0.15em; color: #a7f3d0; }

                .nurse-menu {
                    display: flex; flex-direction: column; gap: 8px; flex-grow: 1;
                }

                .nurse-nav-item {
                    display: flex; align-items: center; gap: 12px;
                    padding: 12px 16px; border-radius: 14px;
                    color: #a7f3d0; font-size: 14px; font-weight: 600;
                    cursor: pointer; transition: all 0.2s;
                }

                .nurse-nav-item:hover, .nurse-nav-item.active {
                    background: rgba(255,255,255,0.12); color: #ffffff;
                }

                .nurse-nav-item.active {
                    border-left: 4px solid #34d399;
                }

                .nurse-badge {
                    margin-left: auto; padding: 2px 8px; border-radius: 100px;
                    font-size: 11px; font-weight: 700; background: #34d399; color: #064e3b;
                }

                .nurse-user-box {
                    margin-top: auto; padding-top: 20px;
                    border-top: 1px solid rgba(255,255,255,0.15);
                    display: flex; flex-direction: column; gap: 16px;
                }

                .nurse-profile-card { display: flex; align-items: center; gap: 12px; }
                .nurse-avatar {
                    width: 38px; height: 38px; border-radius: 50%;
                    background: #10b981; color: white;
                    display: flex; align-items: center; justify-content: center; font-weight: 700;
                }

                .nurse-logout-btn {
                    display: flex; align-items: center; justify-content: center; gap: 8px;
                    background: rgba(239, 68, 68, 0.2); border: 1px solid rgba(239, 68, 68, 0.3);
                    padding: 10px; border-radius: 12px; color: #fca5a5;
                    font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.2s;
                }

                .nurse-logout-btn:hover { background: rgba(239, 68, 68, 0.4); color: #ffffff; }

                .nurse-main { flex-grow: 1; padding: 40px; overflow-y: auto; }

                .nurse-header {
                    display: flex; justify-content: space-between; align-items: center; margin-bottom: 32px;
                }

                .nurse-title h1 { font-size: 28px; font-weight: 800; color: #064e3b; letter-spacing: -0.5px; }
                .nurse-title p { font-size: 14px; color: #059669; margin-top: 4px; }

                .nurse-stats-grid {
                    display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 20px; margin-bottom: 32px;
                }

                .nurse-stat-card {
                    background: #ffffff; border: 1px solid rgba(16,185,129,0.2);
                    border-radius: 20px; padding: 24px; display: flex; justify-content: space-between; align-items: center;
                    box-shadow: 0 4px 14px rgba(16,185,129,0.03);
                }

                .nurse-stat-val { font-size: 32px; font-weight: 800; color: #022c22; margin-top: 6px; }
                .nurse-stat-lbl { font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: #059669; font-weight: 700; }

                .nurse-card-box {
                    background: #ffffff; border: 1px solid rgba(16,185,129,0.2);
                    border-radius: 24px; padding: 32px; box-shadow: 0 4px 16px rgba(16,185,129,0.03);
                }

                .nurse-table { width: 100%; border-collapse: collapse; text-align: left; }
                .nurse-table th {
                    padding: 14px 16px; background: #ecfdf5; color: #065f46;
                    font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 700;
                    border-bottom: 1.5px solid rgba(16,185,129,0.2);
                }
                .nurse-table td { padding: 16px; border-bottom: 1px solid rgba(16,185,129,0.1); font-size: 14px; }
                .nurse-table tr:hover td { background: #f0fdf4; }

                .tag-badge {
                    display: inline-flex; padding: 4px 10px; border-radius: 100px; font-size: 11.5px; font-weight: 700;
                }
                .tag-badge.ordered { background: rgba(234,179,8,0.15); color: #d97706; }
                .tag-badge.admitted { background: rgba(16,185,129,0.15); color: #059669; }
                .tag-badge.discharged { background: rgba(100,116,139,0.15); color: #64748b; }

                .toast-banner {
                    position: fixed; bottom: 24px; right: 24px;
                    background: #022c22; color: #ffffff; padding: 14px 20px; border-radius: 14px;
                    display: flex; align-items: center; gap: 10px; font-size: 14px; font-weight: 600;
                    box-shadow: 0 10px 30px rgba(0,0,0,0.15); zIndex: 2000;
                }
            `}</style>

            <div className="nurse-root">
                {/* Sidebar */}
                <div className="nurse-sidebar">
                    <div className="nurse-brand">
                        <div className="nurse-brand-icon">
                            <Activity size={22} />
                        </div>
                        <div>
                            <div className="nurse-brand-title">CareLink</div>
                            <div className="nurse-brand-sub">Nurse Console</div>
                        </div>
                    </div>

                    <div className="nurse-menu">
                        <div
                            className={`nurse-nav-item ${activeTab === "admissions" ? "active" : ""}`}
                            onClick={() => setActiveTab("admissions")}
                        >
                            <BedDouble size={18} />
                            Ward Admission Orders
                            {assignedCount > 0 && <span className="nurse-badge">{assignedCount} New</span>}
                        </div>
                        <div
                            className={`nurse-nav-item ${activeTab === "vitals" ? "active" : ""}`}
                            onClick={() => setActiveTab("vitals")}
                        >
                            <HeartPulse size={18} />
                            Log Patient Vitals
                        </div>
                    </div>

                    <div className="nurse-user-box">
                        <div className="nurse-profile-card">
                            <div className="nurse-avatar">{nurseProfile.name.charAt(0)}</div>
                            <div>
                                <div style={{ fontSize: "14px", fontWeight: 700 }}>{nurseProfile.name}</div>
                                <div style={{ fontSize: "11px", color: "#a7f3d0" }}>{nurseProfile.department}</div>
                            </div>
                        </div>
                        <button className="nurse-logout-btn" onClick={handleLogout}>
                            <LogOut size={16} />
                            Sign Out Console
                        </button>
                    </div>
                </div>

                {/* Main Content */}
                <div className="nurse-main">
                    <div className="nurse-header">
                        <div className="nurse-title">
                            <h1>Clinical Nursing Workspace</h1>
                            <p>Assigned patient admissions, vitals recording, and ward bed management</p>
                        </div>
                    </div>

                    {/* Stats Grid */}
                    <div className="nurse-stats-grid">
                        <div className="nurse-stat-card">
                            <div>
                                <div className="nurse-stat-lbl">Pending Admission Orders</div>
                                <div className="nurse-stat-val" style={{ color: "#d97706" }}>{assignedCount}</div>
                            </div>
                            <Clock size={28} style={{ color: "#d97706" }} />
                        </div>
                        <div className="nurse-stat-card">
                            <div>
                                <div className="nurse-stat-lbl">Admitted Ward Beds</div>
                                <div className="nurse-stat-val" style={{ color: "#059669" }}>{activeBedCount}</div>
                            </div>
                            <BedDouble size={28} style={{ color: "#059669" }} />
                        </div>
                        <div className="nurse-stat-card">
                            <div>
                                <div className="nurse-stat-lbl">Assigned Department</div>
                                <div className="nurse-stat-val" style={{ fontSize: "18px", marginTop: "12px", color: "#2563eb" }}>{nurseProfile.department}</div>
                            </div>
                            <UserCheck size={28} style={{ color: "#2563eb" }} />
                        </div>
                    </div>

                    {/* ══ TAB 1: ADMISSIONS ══ */}
                    {activeTab === "admissions" && (
                        <div className="nurse-card-box">
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
                                <h2 style={{ fontSize: "20px", fontWeight: 800, color: "#064e3b" }}>Doctor Admission Orders & Ward Care</h2>
                            </div>

                            <div style={{ overflowX: "auto" }}>
                                <table className="nurse-table">
                                    <thead>
                                        <tr>
                                            <th>Patient Name</th>
                                            <th>Attending Doctor</th>
                                            <th>Target Ward</th>
                                            <th>Admission Reason & Directives</th>
                                            <th>Admission Status</th>
                                            <th style={{ textAlign: "right" }}>Nurse Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {admissions.length > 0 ? (
                                            admissions.map(adm => (
                                                <tr key={adm.id}>
                                                    <td style={{ fontWeight: 700, color: "#022c22" }}>{adm.patientName}</td>
                                                    <td>Dr. {adm.doctorName || "Attending Physician"}</td>
                                                    <td style={{ fontWeight: 600 }}>{adm.ward || "Ward 1A"}</td>
                                                    <td style={{ fontSize: 13, color: "#475569" }}>{adm.admissionReason || "Doctor ordered hospital admission"}</td>
                                                    <td>
                                                        <span className={`tag-badge ${adm.status === 'Admitted' ? 'admitted' : adm.status === 'Discharged' ? 'discharged' : 'ordered'}`}>
                                                            {adm.status}
                                                        </span>
                                                    </td>
                                                    <td style={{ textAlign: "right" }}>
                                                        <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
                                                            {adm.status === 'Admission Ordered' && (
                                                                <button
                                                                    onClick={() => {
                                                                        setSelectedAdmission(adm);
                                                                        setConfirmWardForm({ ward: adm.ward || "Ward 4B", nurseNotes: "Bed assigned by nurse. Patient admitted." });
                                                                    }}
                                                                    style={{ padding: "8px 14px", background: "#059669", color: "#ffffff", border: "none", borderRadius: "10px", fontWeight: 700, cursor: "pointer" }}
                                                                >
                                                                    Confirm Bed Admission
                                                                </button>
                                                            )}
                                                            {adm.status === 'Admitted' && (
                                                                <button
                                                                    onClick={() => handleDischarge(adm.id)}
                                                                    style={{ padding: "8px 14px", background: "#f1f5f9", color: "#475569", border: "1px solid #cbd5e1", borderRadius: "10px", fontWeight: 600, cursor: "pointer" }}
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
                                                <td colSpan={6} style={{ textAlign: "center", padding: "32px", color: "#64748b" }}>
                                                    No hospital admission orders currently assigned.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* ══ TAB 2: VITALS LOGGER ══ */}
                    {activeTab === "vitals" && (
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "28px" }}>
                            <div className="nurse-card-box">
                                <h2 style={{ fontSize: "20px", fontWeight: 800, color: "#064e3b", marginBottom: "20px" }}>
                                    Record Patient Vitals & Clinical Notes
                                </h2>
                                <form onSubmit={handleRecordVitals} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                        <label style={{ fontSize: "12px", fontWeight: 700, color: "#065f46" }}>Select Admitted Patient</label>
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
                                            style={{ padding: "12px", borderRadius: "12px", border: "1.5px solid rgba(16,185,129,0.3)", outline: "none", fontSize: "14px" }}
                                        >
                                            <option value="">-- Choose Patient --</option>
                                            {admissions.map(a => (
                                                <option key={a.id} value={a.patientName}>
                                                    {a.patientName} ({a.ward})
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                                        <div>
                                            <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>Blood Pressure</label>
                                            <input
                                                type="text"
                                                required
                                                value={vitalsForm.bloodPressure}
                                                onChange={e => setVitalsForm({ ...vitalsForm, bloodPressure: e.target.value })}
                                                placeholder="120/80 mmHg"
                                                style={{ width: "100%", padding: "10px", borderRadius: "10px", border: "1px solid #cbd5e1", outline: "none" }}
                                            />
                                        </div>
                                        <div>
                                            <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>Pulse Rate (BPM)</label>
                                            <input
                                                type="text"
                                                required
                                                value={vitalsForm.pulseRate}
                                                onChange={e => setVitalsForm({ ...vitalsForm, pulseRate: e.target.value })}
                                                placeholder="75 bpm"
                                                style={{ width: "100%", padding: "10px", borderRadius: "10px", border: "1px solid #cbd5e1", outline: "none" }}
                                            />
                                        </div>
                                    </div>

                                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                                        <div>
                                            <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>Temperature (°F)</label>
                                            <input
                                                type="text"
                                                required
                                                value={vitalsForm.temperature}
                                                onChange={e => setVitalsForm({ ...vitalsForm, temperature: e.target.value })}
                                                placeholder="98.6 °F"
                                                style={{ width: "100%", padding: "10px", borderRadius: "10px", border: "1px solid #cbd5e1", outline: "none" }}
                                            />
                                        </div>
                                        <div>
                                            <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>SpO2 Oxygen (%)</label>
                                            <input
                                                type="text"
                                                required
                                                value={vitalsForm.spO2}
                                                onChange={e => setVitalsForm({ ...vitalsForm, spO2: e.target.value })}
                                                placeholder="98 %"
                                                style={{ width: "100%", padding: "10px", borderRadius: "10px", border: "1px solid #cbd5e1", outline: "none" }}
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>Nursing Clinical Notes & Vitals Observations</label>
                                        <textarea
                                            rows={3}
                                            required
                                            value={vitalsForm.notes}
                                            onChange={e => setVitalsForm({ ...vitalsForm, notes: e.target.value })}
                                            placeholder="Record medication administration, patient condition, or nurse observations..."
                                            style={{ width: "100%", padding: "12px", borderRadius: "12px", border: "1px solid #cbd5e1", outline: "none" }}
                                        />
                                    </div>

                                    <button type="submit" style={{ padding: "12px", background: "linear-gradient(135deg, #10b981, #059669)", color: "#ffffff", border: "none", borderRadius: "12px", fontWeight: 700, cursor: "pointer", marginTop: "8px" }}>
                                        Save Vitals Log Entry
                                    </button>
                                </form>
                            </div>

                            <div className="nurse-card-box">
                                <h2 style={{ fontSize: "20px", fontWeight: 800, color: "#064e3b", marginBottom: "20px" }}>
                                    Recent Clinical Vitals Logged
                                </h2>
                                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                                    {vitalsLogs.length === 0 ? (
                                        <div style={{ color: "#64748b", fontSize: "14px", fontStyle: "italic" }}>
                                            No vitals recorded in this session yet.
                                        </div>
                                    ) : (
                                        vitalsLogs.map((vl, idx) => (
                                            <div key={idx} style={{ padding: "14px", borderRadius: "14px", background: "#f0fdf4", border: "1px solid rgba(16,185,129,0.2)" }}>
                                                <div style={{ display: "flex", justifyContent: "space-between" }}>
                                                    <span style={{ fontWeight: 700, color: "#064e3b" }}>{vl.patientName || "Patient"}</span>
                                                    <span style={{ fontSize: 11, color: "#059669" }}>{new Date().toLocaleTimeString()}</span>
                                                </div>
                                                <div style={{ fontSize: 13, color: "#334155", marginTop: 4 }}>{vl.vitalsNotes}</div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Bed Assignment Confirmation Modal */}
                {selectedAdmission && (
                    <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(15, 23, 42, 0.7)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000 }}>
                        <div style={{ background: "#ffffff", borderRadius: "24px", padding: "32px", maxWidth: "480px", width: "100%", margin: "20px", boxShadow: "0 10px 25px rgba(0,0,0,0.1)", border: "1px solid #e2e8f0" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                                <h3 style={{ fontSize: "20px", fontWeight: 800, color: "#064e3b" }}>Confirm Ward Bed Admission</h3>
                                <button onClick={() => setSelectedAdmission(null)} style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer" }}><X size={20} /></button>
                            </div>
                            <form onSubmit={handleConfirmAdmission} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                                <div>
                                    <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>Confirmed Ward & Bed ID</label>
                                    <input
                                        type="text"
                                        required
                                        value={confirmWardForm.ward}
                                        onChange={e => setConfirmWardForm({ ...confirmWardForm, ward: e.target.value })}
                                        placeholder="e.g. Ward 4B - Bed 12"
                                        style={{ width: "100%", padding: "12px", borderRadius: "12px", border: "1.5px solid #cbd5e1", outline: "none" }}
                                    />
                                </div>
                                <div>
                                    <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>Nurse Admission Notes</label>
                                    <textarea
                                        rows={3}
                                        value={confirmWardForm.nurseNotes}
                                        onChange={e => setConfirmWardForm({ ...confirmWardForm, nurseNotes: e.target.value })}
                                        placeholder="Note patient initial intake status..."
                                        style={{ width: "100%", padding: "12px", borderRadius: "12px", border: "1.5px solid #cbd5e1", outline: "none" }}
                                    />
                                </div>
                                <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}>
                                    <button type="button" onClick={() => setSelectedAdmission(null)} style={{ padding: "10px 18px", background: "#f1f5f9", border: "none", borderRadius: "12px", fontWeight: 600, color: "#475569", cursor: "pointer" }}>
                                        Cancel
                                    </button>
                                    <button type="submit" style={{ padding: "10px 20px", background: "#059669", border: "none", borderRadius: "12px", fontWeight: 700, color: "#ffffff", cursor: "pointer" }}>
                                        Confirm Bed Admission
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* Toast Notification */}
                {toast && (
                    <div className="toast-banner">
                        <Activity size={18} style={{ color: "#34d399" }} />
                        <span>{toast.message}</span>
                    </div>
                )}
            </div>
        </>
    );
}
