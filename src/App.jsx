import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/login";
import PatientDashboard from "./pages/patient-dashboard";
import DoctorDashboard from "./pages/doctor-dashboard";
import AdminDashboard from "./pages/admin-dashboard";
import NurseDashboard from "./pages/nurse-dashboard";
import api from "./services/api";

// Route guard component to enforce authentication and authorization role rules by verifying with the backend
function ProtectedRoute({ children, allowedRoles }) {
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState(null);

  useEffect(() => {
    const verifySession = async () => {
      try {
        const res = await api.get("/auth/profile");
        if (res.data?.success) {
          setIsAuthenticated(true);
          setUserRole(res.data.user.role);
          // Sync localStorage for routing fallback
          localStorage.setItem("user", JSON.stringify(res.data.user));
        } else {
          setIsAuthenticated(false);
        }
      } catch (err) {
        setIsAuthenticated(false);
        localStorage.removeItem("token");
        localStorage.removeItem("user");
      } finally {
        setLoading(false);
      }
    };
    verifySession();
  }, []);

  if (loading) {
    return (
      <div className="auth-loading-screen">
        <div className="auth-spinner" />
        <style>{`
          .auth-loading-screen {
            display: flex; flex-direction: column; align-items: center; justify-content: center;
            min-height: 100vh; font-family: 'Inter', sans-serif; background-color: #eef8f0; color: #065f46;
          }
          .auth-spinner {
            width: 40px; height: 40px; border: 4px solid rgba(16,185,129,0.2); border-top-color: #10b981;
            border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: 16px;
          }
          @keyframes spin { to { transform: rotate(360deg); } }
        `}</style>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(userRole)) {
    // Dynamic routing to their correct dashboard
    if (userRole === "patient") return <Navigate to="/dashboard/patient" replace />;
    if (userRole === "doctor") return <Navigate to="/dashboard/doctor" replace />;
    if (userRole === "nurse") return <Navigate to="/dashboard/nurse" replace />;
    if (userRole === "admin") return <Navigate to="/dashboard/admin" replace />;
    return <Navigate to="/login" replace />;
  }

  return children;
}

// Dynamically redirect user to their role-specific dashboard
function DashboardRedirect() {
  const storedUser = localStorage.getItem("user");
  if (!storedUser) {
    return <Navigate to="/login" replace />;
  }
  try {
    const user = JSON.parse(storedUser);
    if (user.role === "patient") {
      return <Navigate to="/dashboard/patient" replace />;
    } else if (user.role === "doctor") {
      return <Navigate to="/dashboard/doctor" replace />;
    } else if (user.role === "nurse") {
      return <Navigate to="/dashboard/nurse" replace />;
    } else if (user.role === "admin") {
      return <Navigate to="/dashboard/admin" replace />;
    }
  } catch (e) {
    console.error("Failed to parse user metadata:", e);
  }
  return <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<DashboardRedirect />} />
        
        {/* Protected Dashboard Routes */}
        <Route path="/dashboard/patient" element={
          <ProtectedRoute allowedRoles={["patient"]}>
            <PatientDashboard />
          </ProtectedRoute>
        } />
        <Route path="/dashboard/doctor" element={
          <ProtectedRoute allowedRoles={["doctor"]}>
            <DoctorDashboard />
          </ProtectedRoute>
        } />
        <Route path="/dashboard/nurse" element={
          <ProtectedRoute allowedRoles={["nurse"]}>
            <NurseDashboard />
          </ProtectedRoute>
        } />
        <Route path="/dashboard/admin" element={
          <ProtectedRoute allowedRoles={["admin"]}>
            <AdminDashboard />
          </ProtectedRoute>
        } />
        
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}