import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { Mail, Lock, Eye, EyeOff, Activity, AlertCircle, ArrowRight, HeartPulse, Shield, Users, UserRound, Stethoscope, FileText, Upload, CheckCircle2, FileCheck, Phone } from "lucide-react";

const features = [
    { icon: HeartPulse, label: "Real-time health monitoring" },
    { icon: Shield, label: "Secure & private records" },
    { icon: Users, label: "Connected care team" },
];

export default function Login() {
    const navigate = useNavigate();
    const [isSignUp, setIsSignUp] = useState(false);
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [role, setRole] = useState("patient");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [focused, setFocused] = useState("");

    // Doctor & Nurse credential states
    const [specialization, setSpecialization] = useState("General Physician");
    const [department, setDepartment] = useState("General Ward");
    const [licenseNumber, setLicenseNumber] = useState("");
    const [nicFrontFile, setNicFrontFile] = useState(null);
    const [nicBackFile, setNicBackFile] = useState(null);
    const [medicalLicenseFile, setMedicalLicenseFile] = useState(null);
    const [nursingLicenseFile, setNursingLicenseFile] = useState(null);
    const [cvFile, setCvFile] = useState(null);
    const [registerSuccessMessage, setRegisterSuccessMessage] = useState("");

    // Prevent authenticated users from visiting the login screen in the same tab
    useEffect(() => {
        const token = sessionStorage.getItem("token");
        const storedUser = sessionStorage.getItem("user");
        if (token && storedUser) {
            try {
                const user = JSON.parse(storedUser);
                if (user.role === "patient") {
                    navigate("/dashboard/patient", { replace: true });
                } else if (user.role === "doctor") {
                    navigate("/dashboard/doctor", { replace: true });
                } else if (user.role === "nurse") {
                    navigate("/dashboard/nurse", { replace: true });
                } else if (user.role === "admin") {
                    navigate("/dashboard/admin", { replace: true });
                } else {
                    navigate("/dashboard", { replace: true });
                }
            } catch (e) {
                sessionStorage.removeItem("token");
                sessionStorage.removeItem("user");
            }
        }
    }, [navigate]);

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError("");

        try {
            const res = await api.post("/auth/login", { email, password, rememberMe });
            const data = res.data;
            if (data.success) {
                sessionStorage.setItem("user", JSON.stringify(data.user));
                sessionStorage.setItem("token", data.token);
                localStorage.setItem("user", JSON.stringify(data.user));
                localStorage.setItem("token", data.token);

                if (data.user.role === "patient") {
                    navigate("/dashboard/patient", { replace: true });
                } else if (data.user.role === "doctor") {
                    navigate("/dashboard/doctor", { replace: true });
                } else if (data.user.role === "nurse") {
                    navigate("/dashboard/nurse", { replace: true });
                } else if (data.user.role === "admin") {
                    navigate("/dashboard/admin", { replace: true });
                } else {
                    navigate("/dashboard", { replace: true });
                }
            } else {
                setError(data.message || "Login failed. Please try again.");
            }
        } catch (err) {
            setError(err.response?.data?.message || "Login failed. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const handleRegister = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError("");
        setRegisterSuccessMessage("");

        if (!name.trim()) {
            setError("Full name is required.");
            setLoading(false);
            return;
        }
        if (password.length < 6) {
            setError("Password must be at least 6 characters.");
            setLoading(false);
            return;
        }
        if (role === "patient") {
            const cleanedPhone = phone.replace(/[\s\-()]/g, "");
            if (!cleanedPhone) {
                setError("Mobile number is required so you can receive prescription, reminder and appointment SMS alerts.");
                setLoading(false);
                return;
            }
            if (!/^(?:\+94|0094|94|0)?7\d{8}$/.test(cleanedPhone) && !/^\+[1-9]\d{7,14}$/.test(cleanedPhone)) {
                setError("Please enter a valid mobile number (e.g. 0771234567 or +94771234567).");
                setLoading(false);
                return;
            }
        }
        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            setLoading(false);
            return;
        }

        if (role === "doctor") {
            if (!nicFrontFile || !nicBackFile) {
                setError("Please upload both NIC Front and NIC Back documents.");
                setLoading(false);
                return;
            }
            if (!medicalLicenseFile) {
                setError("Please upload your Medical License PDF document.");
                setLoading(false);
                return;
            }
            if (medicalLicenseFile.type !== "application/pdf" && !medicalLicenseFile.name.toLowerCase().endsWith(".pdf")) {
                setError("Medical License must be a PDF document (.pdf format).");
                setLoading(false);
                return;
            }

            try {
                const formData = new FormData();
                formData.append("name", name.trim());
                formData.append("email", email.trim());
                formData.append("password", password);
                formData.append("specialization", specialization);
                formData.append("licenseNumber", licenseNumber || `LIC-${Math.floor(100000 + Math.random() * 900000)}`);
                formData.append("nicFront", nicFrontFile);
                formData.append("nicBack", nicBackFile);
                formData.append("medicalLicense", medicalLicenseFile);

                const res = await api.post("/auth/register-doctor", formData, {
                    headers: { "Content-Type": "multipart/form-data" }
                });

                if (res.data?.success) {
                    setRegisterSuccessMessage("Doctor registration request submitted! Your account is under review by the Administrator.");
                    setIsSignUp(false);
                    setPassword("");
                    setConfirmPassword("");
                } else {
                    setError(res.data?.message || "Doctor registration failed.");
                }
            } catch (err) {
                setError(err.response?.data?.message || "Doctor registration failed.");
            } finally {
                setLoading(false);
            }
            return;
        }

        if (role === "nurse") {
            if (!nicFrontFile || !nicBackFile) {
                setError("Please upload both NIC Front and NIC Back documents.");
                setLoading(false);
                return;
            }
            if (!nursingLicenseFile) {
                setError("Please upload your Nursing License PDF document.");
                setLoading(false);
                return;
            }
            if (nursingLicenseFile.type !== "application/pdf" && !nursingLicenseFile.name.toLowerCase().endsWith(".pdf")) {
                setError("Nursing License must be a PDF document (.pdf format).");
                setLoading(false);
                return;
            }
            if (!cvFile) {
                setError("Please upload your Nurse CV / Resume document.");
                setLoading(false);
                return;
            }

            try {
                const formData = new FormData();
                formData.append("name", name.trim());
                formData.append("email", email.trim());
                formData.append("password", password);
                formData.append("department", department);
                formData.append("licenseNumber", licenseNumber || `NUR-${Math.floor(100000 + Math.random() * 900000)}`);
                formData.append("nicFront", nicFrontFile);
                formData.append("nicBack", nicBackFile);
                formData.append("nursingLicense", nursingLicenseFile);
                formData.append("cvDocument", cvFile);

                const res = await api.post("/auth/register-nurse", formData, {
                    headers: { "Content-Type": "multipart/form-data" }
                });

                if (res.data?.success) {
                    setRegisterSuccessMessage("Nurse registration request submitted! Your credentials and CV are under review by Administrator.");
                    setIsSignUp(false);
                    setPassword("");
                    setConfirmPassword("");
                } else {
                    setError(res.data?.message || "Nurse registration failed.");
                }
            } catch (err) {
                setError(err.response?.data?.message || "Nurse registration failed.");
            } finally {
                setLoading(false);
            }
            return;
        }

        try {
            const res = await api.post("/auth/register", {
                name,
                email,
                password,
                role: "patient",
                additionalInfo: { phone: phone.trim() }
            });
            const data = res.data;
            if (data.success) {
                sessionStorage.setItem("user", JSON.stringify(data.user));
                sessionStorage.setItem("token", data.token);
                localStorage.setItem("user", JSON.stringify(data.user));
                localStorage.setItem("token", data.token);

                if (data.user.role === "patient") {
                    navigate("/dashboard/patient", { replace: true });
                } else {
                    navigate("/dashboard", { replace: true });
                }
            } else {
                setError(data.message || "Registration failed. Please try again.");
            }
        } catch (err) {
            setError(err.response?.data?.message || "Registration failed. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');

                * { box-sizing: border-box; margin: 0; padding: 0; }

                .login-root {
                    min-height: 100vh;
                    width: 100%;
                    display: flex;
                    font-family: 'Inter', sans-serif;
                    background-color: #f1f8f5;
                    overflow: hidden;
                }

                /* ── Left panel ─────────────────────────────────────────── */
                .login-left {
                    display: none;
                    flex: 1;
                    position: relative;
                    overflow: hidden;
                    background: linear-gradient(180deg, #042f2e 0%, #064e3b 55%, #022c22 100%);
                }

                @media (min-width: 1024px) { .login-left { display: flex; flex-direction: column; justify-content: space-between; padding: 48px; } }

                .login-left-blob1 {
                    position: absolute; top: -80px; right: -80px;
                    width: 400px; height: 400px; border-radius: 50%;
                    background: radial-gradient(circle, rgba(16,185,129,0.25) 0%, transparent 70%);
                    filter: blur(60px);
                    animation: floatBlob 12s ease-in-out infinite;
                }
                .login-left-blob2 {
                    position: absolute; bottom: -60px; left: -60px;
                    width: 350px; height: 350px; border-radius: 50%;
                    background: radial-gradient(circle, rgba(13,148,136,0.30) 0%, transparent 70%);
                    filter: blur(60px);
                    animation: floatBlob 15s ease-in-out infinite reverse;
                }
                .login-left-blob3 {
                    position: absolute; top: 50%; left: 30%;
                    width: 250px; height: 250px; border-radius: 50%;
                    background: radial-gradient(circle, rgba(52,211,153,0.2) 0%, transparent 70%);
                    filter: blur(40px);
                    animation: floatBlob 10s ease-in-out infinite 3s;
                }

                @keyframes floatBlob {
                    0%, 100% { transform: translateY(0px) scale(1); }
                    50%       { transform: translateY(-20px) scale(1.05); }
                }

                .left-brand {
                    position: relative; z-index: 2;
                }
                .left-brand-logo {
                    display: flex; align-items: center; gap: 12px;
                }
                .left-brand-icon {
                    width: 48px; height: 48px;
                    border-radius: 16px;
                    background: rgba(255,255,255,0.12);
                    border: 1.5px solid rgba(52,211,153,0.35);
                    display: flex; align-items: center; justify-content: center;
                    color: #34d399;
                    box-shadow: 0 4px 16px rgba(0,0,0,0.25);
                    backdrop-filter: blur(8px);
                }
                .left-brand-name {
                    font-size: 22px; font-weight: 800; color: #ffffff;
                    letter-spacing: -0.5px;
                }
                .left-brand-tag {
                    font-size: 11px; text-transform: uppercase;
                    letter-spacing: 0.22em; color: #a7f3d0; margin-top: 2px;
                }

                .left-hero { position: relative; z-index: 2; }
                .left-hero h2 {
                    font-size: 38px; font-weight: 800; line-height: 1.15;
                    color: #ffffff; letter-spacing: -1px;
                }
                .left-hero h2 em {
                    font-style: normal;
                    background: linear-gradient(135deg, #34d399 0%, #10b981 100%);
                    -webkit-background-clip: text; -webkit-text-fill-color: transparent;
                    background-clip: text;
                }
                .left-hero p {
                    margin-top: 16px; font-size: 15px; line-height: 1.7;
                    color: #d1fae5; max-width: 380px;
                }

                .left-features { position: relative; z-index: 2; display: flex; flex-direction: column; gap: 12px; }
                .left-feature-pill {
                    display: inline-flex; align-items: center; gap: 10px;
                    background: rgba(6,78,59,0.55);
                    border: 1px solid rgba(52,211,153,0.25);
                    border-radius: 100px;
                    padding: 10px 18px;
                    font-size: 13.5px; font-weight: 500; color: #ecfdf5;
                    backdrop-filter: blur(8px);
                    width: fit-content;
                    transition: background 0.2s, transform 0.2s;
                }
                .left-feature-pill:hover { background: rgba(6,78,59,0.85); transform: translateX(4px); }
                .left-feature-icon {
                    width: 28px; height: 28px; border-radius: 8px;
                    background: rgba(52,211,153,0.2);
                    display: flex; align-items: center; justify-content: center;
                    color: #34d399;
                }

                /* Floating card decoration */
                .left-card-deco {
                    position: absolute; bottom: 100px; right: 40px; z-index: 2;
                    background: rgba(4,47,46,0.8);
                    border: 1px solid rgba(52,211,153,0.25);
                    border-radius: 20px;
                    padding: 18px 22px;
                    backdrop-filter: blur(12px);
                    box-shadow: 0 12px 36px rgba(0,0,0,0.3);
                    animation: cardFloat 6s ease-in-out infinite;
                }
                @keyframes cardFloat {
                    0%, 100% { transform: translateY(0); }
                    50%       { transform: translateY(-8px); }
                }
                .left-card-deco-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.2em; color: #a7f3d0; }
                .left-card-deco-value { font-size: 22px; font-weight: 700; color: #ffffff; margin-top: 4px; }
                .left-card-deco-sub   { font-size: 12px; color: #34d399; margin-top: 2px; }
                .left-card-deco-bar {
                    margin-top: 12px;
                    height: 6px; width: 140px;
                    background: rgba(255,255,255,0.15);
                    border-radius: 100px; overflow: hidden;
                }
                .left-card-deco-fill {
                    height: 100%; width: 96%;
                    background: linear-gradient(90deg, #34d399, #059669);
                    border-radius: 100px;
                }

                /* ── Right panel ─────────────────────────────────────────── */
                .login-right {
                    display: flex;
                    flex: 1;
                    align-items: center;
                    justify-content: center;
                    padding: 32px 24px;
                }

                .login-card {
                    width: 100%;
                    max-width: 440px;
                    background: rgba(255,255,255,0.85);
                    border: 1px solid rgba(16,185,129,0.2);
                    border-radius: 28px;
                    padding: 40px 36px;
                    box-shadow:
                        0 1px 0 rgba(6,95,70,0.06),
                        0 20px 60px rgba(16,185,129,0.08),
                        0 4px 16px rgba(0,0,0,0.04);
                    backdrop-filter: blur(12px);
                    animation: cardEntrance 0.5s cubic-bezier(0.22,1,0.36,1) both;
                }

                @keyframes cardEntrance {
                    from { opacity: 0; transform: translateY(24px); }
                    to   { opacity: 1; transform: translateY(0); }
                }

                @media (max-width: 500px) {
                    .login-card { padding: 32px 24px; border-radius: 20px; }
                }

                /* Mobile brand (shown only on small screens) */
                .mobile-brand {
                    display: flex; flex-direction: column; align-items: center; gap: 12px; margin-bottom: 32px;
                }
                .mobile-brand-icon {
                    width: 56px; height: 56px; border-radius: 18px;
                    background: linear-gradient(135deg, rgba(16,185,129,0.15), rgba(5,150,105,0.1));
                    border: 1.5px solid rgba(16,185,129,0.3);
                    display: flex; align-items: center; justify-content: center;
                    color: #059669;
                    box-shadow: 0 6px 20px rgba(16,185,129,0.15);
                }
                .mobile-brand-name { font-size: 24px; font-weight: 800; color: #022c22; letter-spacing: -0.5px; }
                .mobile-brand-tag  { font-size: 11px; text-transform: uppercase; letter-spacing: 0.2em; color: #059669; }

                @media (min-width: 1024px) { .mobile-brand { display: none; } }

                /* Card header */
                .card-header { margin-bottom: 24px; }
                .card-header h1 {
                    font-size: 26px; font-weight: 800; color: #022c22; letter-spacing: -0.5px;
                }
                .card-header p { font-size: 14px; color: #059669; margin-top: 6px; }

                /* Error */
                .error-box {
                    display: flex; align-items: center; gap: 10px;
                    background: rgba(239,68,68,0.07);
                    border: 1px solid rgba(239,68,68,0.2);
                    border-radius: 14px;
                    padding: 12px 16px;
                    color: #b91c1c;
                    font-size: 13.5px;
                    margin-bottom: 20px;
                    animation: shake 0.4s cubic-bezier(.36,.07,.19,.97) both;
                }
                @keyframes shake {
                    10%, 90% { transform: translateX(-2px); }
                    20%, 80% { transform: translateX(3px); }
                    30%, 50%, 70% { transform: translateX(-4px); }
                    40%, 60% { transform: translateX(4px); }
                }

                /* Form */
                .form { display: flex; flex-direction: column; gap: 16px; }

                .field { display: flex; flex-direction: column; gap: 6px; }
                .field-label {
                    font-size: 11px; font-weight: 600;
                    text-transform: uppercase; letter-spacing: 0.2em;
                    color: #065f46;
                }
                .field-wrap { position: relative; display: flex; align-items: center; }

                .field-icon {
                    position: absolute; left: 14px;
                    pointer-events: none;
                    width: 18px; height: 18px;
                    color: #6ee7b7;
                    transition: color 0.25s;
                }
                .field-icon.focused { color: #059669; }

                .field-input {
                    width: 100%; padding: 13px 14px 13px 42px;
                    background: rgba(236,253,245,0.6);
                    border: 1.5px solid rgba(16,185,129,0.2);
                    border-radius: 14px;
                    font-size: 15px; font-family: 'Inter', sans-serif;
                    color: #022c22;
                    outline: none;
                    transition: all 0.25s ease;
                }
                .field-input::placeholder { color: #9ca3af; }
                .field-input:hover {
                    border-color: rgba(16,185,129,0.35);
                    background: rgba(236,253,245,0.8);
                }
                .field-input:focus {
                    border-color: #10b981;
                    background: #ffffff;
                    box-shadow: 0 0 0 3px rgba(16,185,129,0.12);
                }
                .field-input.has-right { padding-right: 44px; }

                .toggle-btn {
                    position: absolute; right: 12px;
                    background: none; border: none;
                    color: #6ee7b7; cursor: pointer;
                    padding: 6px; border-radius: 8px;
                    display: flex; align-items: center;
                    transition: color 0.2s, background 0.2s;
                }
                .toggle-btn:hover { color: #059669; background: rgba(16,185,129,0.08); }

                /* Role selection wrapper */
                .role-selector {
                    display: flex;
                    gap: 12px;
                    margin-top: 4px;
                }
                .role-card {
                    flex: 1;
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    background: rgba(236,253,245,0.5);
                    border: 1.5px solid rgba(16,185,129,0.15);
                    border-radius: 14px;
                    padding: 10px 12px;
                    cursor: pointer;
                    transition: all 0.25s ease;
                    user-select: none;
                }
                .role-card:hover {
                    border-color: rgba(16,185,129,0.3);
                    background: rgba(236,253,245,0.7);
                }
                .role-card.selected {
                    border-color: #10b981;
                    background: #ffffff;
                    box-shadow: 0 0 0 3px rgba(16,185,129,0.1);
                }
                .role-card-icon {
                    width: 32px;
                    height: 32px;
                    border-radius: 10px;
                    background: rgba(16,185,129,0.1);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: #059669;
                    flex-shrink: 0;
                    transition: all 0.25s ease;
                }
                .role-card.selected .role-card-icon {
                    background: #10b981;
                    color: #ffffff;
                }
                .role-card-text {
                    display: flex;
                    flex-direction: column;
                    text-align: left;
                }
                .role-card-title {
                    font-size: 13.5px;
                    font-weight: 700;
                    color: #022c22;
                }
                .role-card-desc {
                    font-size: 10px;
                    color: #059669;
                    margin-top: 1px;
                }

                /* Extras row */
                .extras {
                    display: flex; justify-content: space-between; align-items: center;
                    font-size: 13.5px;
                }
                .remember {
                    display: flex; align-items: center; gap: 8px;
                    color: #065f46; cursor: pointer; user-select: none;
                }
                .remember input[type="checkbox"] { accent-color: #059669; width: 15px; height: 15px; cursor: pointer; }
                .forgot {
                    color: #059669; text-decoration: none; font-weight: 500;
                    transition: color 0.2s;
                }
                .forgot:hover { color: #047857; text-decoration: underline; }

                /* Submit button */
                .submit-btn {
                    position: relative; overflow: hidden;
                    margin-top: 4px; width: 100%;
                    padding: 14px;
                    background: linear-gradient(135deg, #10b981 0%, #059669 100%);
                    border: none; border-radius: 14px;
                    color: #ffffff;
                    font-size: 15px; font-weight: 700;
                    font-family: 'Inter', sans-serif;
                    cursor: pointer;
                    display: flex; align-items: center; justify-content: center; gap: 8px;
                    transition: transform 0.2s, box-shadow 0.2s;
                    box-shadow: 0 4px 16px rgba(16,185,129,0.3);
                }
                .submit-btn:not(:disabled):hover {
                    transform: translateY(-2px);
                    box-shadow: 0 8px 24px rgba(16,185,129,0.4);
                }
                .submit-btn:not(:disabled):active { transform: translateY(0); }
                .submit-btn:disabled { opacity: 0.6; cursor: not-allowed; }

                .submit-shine {
                    position: absolute; inset: 0;
                    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.25), transparent);
                    transform: translateX(-100%);
                    transition: transform 0.5s ease;
                }
                .submit-btn:not(:disabled):hover .submit-shine { transform: translateX(100%); }

                .spinner {
                    width: 18px; height: 18px;
                    border: 2.5px solid rgba(255,255,255,0.35);
                    border-top-color: #fff;
                    border-radius: 50%;
                    animation: spin 0.7s linear infinite;
                }
                @keyframes spin { to { transform: rotate(360deg); } }

                /* Divider */
                .divider {
                    display: flex; align-items: center; gap: 12px; margin-top: 4px;
                }
                .divider-line { flex: 1; height: 1px; background: rgba(16,185,129,0.15); }
                .divider-text { font-size: 12px; color: #6ee7b7; white-space: nowrap; }

                /* Footer */
                .card-footer {
                    margin-top: 20px; text-align: center;
                    font-size: 14px; color: #065f46;
                }
                .card-footer a {
                    color: #059669; text-decoration: none; font-weight: 600; margin-left: 6px;
                    transition: color 0.2s;
                }
                .card-footer a:hover { color: #047857; text-decoration: underline; }

                /* Bottom badge */
                .security-badge {
                    display: flex; align-items: center; justify-content: center; gap: 6px;
                    margin-top: 20px;
                    font-size: 11.5px; color: #6ee7b7;
                }
                .security-dot {
                    width: 6px; height: 6px; border-radius: 50%;
                    background: #10b981;
                    animation: pulse 2s ease-in-out infinite;
                }
                @keyframes pulse {
                    0%, 100% { opacity: 1; transform: scale(1); }
                    50%       { opacity: 0.5; transform: scale(0.8); }
                }

                /* ── Signup Mode Sizing Overrides (Oversize protection) ── */
                .login-card.signup-mode {
                    padding: 24px 32px;
                }
                .login-card.signup-mode .card-header {
                    margin-bottom: 16px;
                }
                .login-card.signup-mode .card-header h1 {
                    font-size: 23px;
                }
                .login-card.signup-mode .card-header p {
                    font-size: 13px;
                    margin-top: 4px;
                }
                .login-card.signup-mode .form {
                    gap: 12px;
                }
                .login-card.signup-mode .field {
                    gap: 4px;
                }
                .login-card.signup-mode .field-input {
                    padding: 10px 12px 10px 38px;
                    font-size: 14px;
                    border-radius: 12px;
                }
                .login-card.signup-mode .field-icon {
                    left: 12px;
                    width: 16px;
                    height: 16px;
                }
                .login-card.signup-mode .toggle-btn {
                    right: 10px;
                }
                .login-card.signup-mode .role-card {
                    padding: 8px 12px;
                    border-radius: 12px;
                }
                .login-card.signup-mode .role-card-icon {
                    width: 24px;
                    height: 24px;
                    border-radius: 8px;
                }
                .login-card.signup-mode .role-card-desc {
                    display: none;
                }
                .login-card.signup-mode .role-card-title {
                    font-size: 13px;
                }
                .login-card.signup-mode .submit-btn {
                    padding: 11px;
                    font-size: 14px;
                    border-radius: 12px;
                    margin-top: 2px;
                }
                .login-card.signup-mode .security-badge {
                    margin-top: 14px;
                }
            `}</style>

            <div className="login-root">

                {/* ── Left decorative panel ── */}
                <div className="login-left">
                    <div className="login-left-blob1" />
                    <div className="login-left-blob2" />
                    <div className="login-left-blob3" />

                    {/* Brand */}
                    <div className="left-brand">
                        <div className="left-brand-logo">
                            <div className="left-brand-icon">
                                <Activity size={22} />
                            </div>
                            <div>
                                <div className="left-brand-name">CareLink</div>
                                <div className="left-brand-tag">Patient-first platform</div>
                            </div>
                        </div>
                    </div>

                    {/* Hero copy */}
                    <div className="left-hero">
                        <h2>
                            Your health,<br />
                            <em>clear and connected.</em>
                        </h2>
                        <p>
                            Access your care plan, track medications, connect with your care team, and stay on top of your recovery — all in one place.
                        </p>
                    </div>

                    {/* Feature pills */}
                    <div className="left-features">
                        {features.map(({ icon: Icon, label }) => (
                            <div className="left-feature-pill" key={label}>
                                <div className="left-feature-icon">
                                    <Icon size={14} />
                                </div>
                                {label}
                            </div>
                        ))}
                    </div>

                    {/* Floating stat card */}
                    <div className="left-card-deco">
                        <div className="left-card-deco-label">Medication adherence</div>
                        <div className="left-card-deco-value">96%</div>
                        <div className="left-card-deco-sub">↑ On track this week</div>
                        <div className="left-card-deco-bar">
                            <div className="left-card-deco-fill" />
                        </div>
                    </div>
                </div>

                {/* ── Right login panel ── */}
                <div className="login-right">
                    <div className={`login-card${isSignUp ? " signup-mode" : ""}`}>

                        {/* Mobile-only brand */}
                        <div className="mobile-brand">
                            <div className="mobile-brand-icon">
                                <Activity size={26} />
                            </div>
                            <div className="mobile-brand-name">CareLink</div>
                            <div className="mobile-brand-tag">Patient-first platform</div>
                        </div>

                        {/* Card header */}
                        <div className="card-header">
                            <h1>{isSignUp ? "Create Account" : "Welcome back"}</h1>
                            <p>{isSignUp ? "Sign up to join CareLink healthcare platform" : "Sign in to access your healthcare dashboard"}</p>
                        </div>

                        {/* Error message */}
                        {error && (
                            <div className="error-box">
                                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                                <span>{error}</span>
                            </div>
                        )}

                        {/* Registration Success notification */}
                        {registerSuccessMessage && (
                            <div style={{ display: "flex", alignItems: "center", gap: "10px", background: "rgba(16,185,129,0.12)", border: "1px solid rgba(16,185,129,0.3)", borderRadius: "14px", padding: "12px 16px", color: "#065f46", fontSize: "13.5px", marginBottom: "20px" }}>
                                <CheckCircle2 size={20} style={{ flexShrink: 0, color: "#10b981" }} />
                                <span>{registerSuccessMessage}</span>
                            </div>
                        )}

                        <form onSubmit={isSignUp ? handleRegister : handleLogin} className="form">

                            {/* Full Name (Sign Up only) */}
                            {isSignUp && (
                                <div className="field">
                                    <label className="field-label" htmlFor="reg-name">Full Name</label>
                                    <div className="field-wrap">
                                        <UserRound
                                            className={`field-icon${focused === "name" ? " focused" : ""}`}
                                            size={18}
                                        />
                                        <input
                                            id="reg-name"
                                            type="text"
                                            className="field-input"
                                            placeholder="Your full name"
                                            value={name}
                                            onChange={(e) => setName(e.target.value)}
                                            onFocus={() => setFocused("name")}
                                            onBlur={() => setFocused("")}
                                            required={isSignUp}
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Mobile Number for SMS alerts (Patient Sign Up only) */}
                            {isSignUp && role === "patient" && (
                                <div className="field">
                                    <label className="field-label" htmlFor="reg-phone">Mobile Number (for SMS alerts)</label>
                                    <div className="field-wrap">
                                        <Phone
                                            className={`field-icon${focused === "phone" ? " focused" : ""}`}
                                            size={18}
                                        />
                                        <input
                                            id="reg-phone"
                                            type="tel"
                                            className="field-input"
                                            placeholder="e.g. 0771234567"
                                            value={phone}
                                            onChange={(e) => setPhone(e.target.value)}
                                            onFocus={() => setFocused("phone")}
                                            onBlur={() => setFocused("")}
                                            required={isSignUp && role === "patient"}
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Email */}
                            <div className="field">
                                <label className="field-label" htmlFor="login-email">Email Address</label>
                                <div className="field-wrap">
                                    <Mail
                                        className={`field-icon${focused === "email" ? " focused" : ""}`}
                                        size={18}
                                    />
                                    <input
                                        id="login-email"
                                        type="email"
                                        className="field-input"
                                        placeholder="your@email.com"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        onFocus={() => setFocused("email")}
                                        onBlur={() => setFocused("")}
                                        required
                                        autoComplete="email"
                                    />
                                </div>
                            </div>

                            {/* Password */}
                            <div className="field">
                                <label className="field-label" htmlFor="login-password">Password</label>
                                <div className="field-wrap">
                                    <Lock
                                        className={`field-icon${focused === "password" ? " focused" : ""}`}
                                        size={18}
                                    />
                                    <input
                                        id="login-password"
                                        type={showPassword ? "text" : "password"}
                                        className="field-input has-right"
                                        placeholder="Enter password (min. 6 chars)"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        onFocus={() => setFocused("password")}
                                        onBlur={() => setFocused("")}
                                        required
                                        autoComplete={isSignUp ? "new-password" : "current-password"}
                                    />
                                    <button
                                        type="button"
                                        className="toggle-btn"
                                        onClick={() => setShowPassword(!showPassword)}
                                        tabIndex={-1}
                                        aria-label={showPassword ? "Hide password" : "Show password"}
                                    >
                                        {showPassword
                                            ? <EyeOff size={17} />
                                            : <Eye size={17} />}
                                    </button>
                                </div>
                            </div>

                            {/* Confirm Password (Sign Up only) */}
                            {isSignUp && (
                                <div className="field">
                                    <label className="field-label" htmlFor="confirm-password">Confirm Password</label>
                                    <div className="field-wrap">
                                        <Lock
                                            className={`field-icon${focused === "confirmPassword" ? " focused" : ""}`}
                                            size={18}
                                        />
                                        <input
                                            id="confirm-password"
                                            type={showConfirmPassword ? "text" : "password"}
                                            className="field-input has-right"
                                            placeholder="Confirm your password"
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            onFocus={() => setFocused("confirmPassword")}
                                            onBlur={() => setFocused("")}
                                            required={isSignUp}
                                            autoComplete="new-password"
                                        />
                                        <button
                                            type="button"
                                            className="toggle-btn"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                            tabIndex={-1}
                                            aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                                        >
                                            {showConfirmPassword
                                                ? <EyeOff size={17} />
                                                : <Eye size={17} />}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Role Selector (Sign Up only) */}
                            {isSignUp && (
                                <div className="field">
                                    <label className="field-label">User Role</label>
                                    <div className="role-selector">
                                        <div
                                            className={`role-card${role === "patient" ? " selected" : ""}`}
                                            onClick={() => setRole("patient")}
                                        >
                                            <div className="role-card-icon">
                                                <Users size={16} />
                                            </div>
                                            <div className="role-card-text">
                                                <div className="role-card-title">Patient</div>
                                                <div className="role-card-desc">Seeking medical care</div>
                                            </div>
                                        </div>
                                        <div
                                            className={`role-card${role === "doctor" ? " selected" : ""}`}
                                            onClick={() => setRole("doctor")}
                                        >
                                            <div className="role-card-icon">
                                                <Stethoscope size={16} />
                                            </div>
                                            <div className="role-card-text">
                                                <div className="role-card-title">Doctor</div>
                                                <div className="role-card-desc">Providing clinical care</div>
                                            </div>
                                        </div>
                                        <div
                                            className={`role-card${role === "nurse" ? " selected" : ""}`}
                                            onClick={() => setRole("nurse")}
                                        >
                                            <div className="role-card-icon">
                                                <HeartPulse size={16} />
                                            </div>
                                            <div className="role-card-text">
                                                <div className="role-card-title">Nurse</div>
                                                <div className="role-card-desc">Patient care & vitals</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Nurse Credential & CV Verification Upload Section (Sign Up only) */}
                            {isSignUp && role === "nurse" && (
                                <div style={{ display: "flex", flexDirection: "column", gap: "12px", background: "rgba(59,130,246,0.06)", padding: "16px", borderRadius: "16px", border: "1px solid rgba(59,130,246,0.2)" }}>
                                    <div style={{ fontSize: "11px", fontWeight: 700, color: "#2563eb", textTransform: "uppercase", letterSpacing: "0.15em" }}>
                                        Nurse Credentials & CV Upload
                                    </div>

                                    <div className="field">
                                        <label className="field-label">Assigned Department / Ward</label>
                                        <select
                                            value={department}
                                            onChange={(e) => setDepartment(e.target.value)}
                                            style={{ padding: "10px", borderRadius: "10px", border: "1px solid rgba(59,130,246,0.2)", fontSize: "13px", outline: "none", color: "#022c22" }}
                                        >
                                            <option value="General Ward">General Ward</option>
                                            <option value="ICU (Intensive Care)">ICU (Intensive Care)</option>
                                            <option value="Emergency Care">Emergency Care</option>
                                            <option value="Pediatrics">Pediatrics</option>
                                            <option value="Surgical Unit">Surgical Unit</option>
                                        </select>
                                    </div>

                                    <div className="field">
                                        <label className="field-label">Nursing License Number</label>
                                        <input
                                            type="text"
                                            placeholder="e.g. SLNC-58291"
                                            value={licenseNumber}
                                            onChange={(e) => setLicenseNumber(e.target.value)}
                                            style={{ padding: "10px", borderRadius: "10px", border: "1px solid rgba(59,130,246,0.2)", fontSize: "13px", outline: "none", color: "#022c22" }}
                                        />
                                    </div>

                                    <div className="field">
                                        <label className="field-label" style={{ display: "flex", justifyContent: "space-between" }}>
                                            <span>NIC Front Document *</span>
                                            {nicFrontFile && <span style={{ color: "#2563eb", textTransform: "none" }}>✓ {nicFrontFile.name}</span>}
                                        </label>
                                        <input
                                            type="file"
                                            required
                                            accept="image/*,application/pdf"
                                            onChange={(e) => setNicFrontFile(e.target.files[0])}
                                            style={{ fontSize: "12px", color: "#475569" }}
                                        />
                                    </div>

                                    <div className="field">
                                        <label className="field-label" style={{ display: "flex", justifyContent: "space-between" }}>
                                            <span>NIC Back Document *</span>
                                            {nicBackFile && <span style={{ color: "#2563eb", textTransform: "none" }}>✓ {nicBackFile.name}</span>}
                                        </label>
                                        <input
                                            type="file"
                                            required
                                            accept="image/*,application/pdf"
                                            onChange={(e) => setNicBackFile(e.target.files[0])}
                                            style={{ fontSize: "12px", color: "#475569" }}
                                        />
                                    </div>

                                    <div className="field" style={{ background: "rgba(255,255,255,0.7)", padding: "10px", borderRadius: "12px", border: "1px dashed #2563eb" }}>
                                        <label className="field-label" style={{ display: "flex", justifyContent: "space-between", color: "#1d4ed8" }}>
                                            <span>Nursing License (PDF Only) *</span>
                                            {nursingLicenseFile && <span style={{ color: "#2563eb", textTransform: "none" }}>📕 {nursingLicenseFile.name}</span>}
                                        </label>
                                        <input
                                            type="file"
                                            required
                                            accept="application/pdf"
                                            onChange={(e) => {
                                                const f = e.target.files[0];
                                                if (f && f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) {
                                                    setError("Nursing License must be a PDF file (.pdf format).");
                                                    setNursingLicenseFile(null);
                                                } else {
                                                    setError("");
                                                    setNursingLicenseFile(f);
                                                }
                                            }}
                                            style={{ fontSize: "12px", color: "#1d4ed8", marginTop: "4px" }}
                                        />
                                    </div>

                                    <div className="field" style={{ background: "rgba(255,255,255,0.7)", padding: "10px", borderRadius: "12px", border: "1px dashed #2563eb" }}>
                                        <label className="field-label" style={{ display: "flex", justifyContent: "space-between", color: "#1d4ed8" }}>
                                            <span>Nurse Curriculum Vitae (CV / Resume) *</span>
                                            {cvFile && <span style={{ color: "#2563eb", textTransform: "none" }}>📄 {cvFile.name}</span>}
                                        </label>
                                        <input
                                            type="file"
                                            required
                                            accept="application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                                            onChange={(e) => setCvFile(e.target.files[0])}
                                            style={{ fontSize: "12px", color: "#1d4ed8", marginTop: "4px" }}
                                        />
                                        <span style={{ fontSize: "10px", color: "#2563eb", fontStyle: "italic", marginTop: "2px" }}>
                                            Upload professional resume/CV (.pdf or .doc format).
                                        </span>
                                    </div>
                                </div>
                            )}

                            {/* Doctor Credential Verification Upload Section (Sign Up only) */}
                            {isSignUp && role === "doctor" && (
                                <div style={{ display: "flex", flexDirection: "column", gap: "12px", background: "rgba(16,185,129,0.06)", padding: "16px", borderRadius: "16px", border: "1px solid rgba(16,185,129,0.2)" }}>
                                    <div style={{ fontSize: "11px", fontWeight: 700, color: "#059669", textTransform: "uppercase", letterSpacing: "0.15em" }}>
                                        Clinician Verification Credentials
                                    </div>

                                    <div className="field">
                                        <label className="field-label">Medical Specialization</label>
                                        <select
                                            value={specialization}
                                            onChange={(e) => setSpecialization(e.target.value)}
                                            style={{ padding: "10px", borderRadius: "10px", border: "1px solid rgba(16,185,129,0.2)", fontSize: "13px", outline: "none", color: "#022c22" }}
                                        >
                                            <option value="General Physician">General Physician</option>
                                            <option value="Cardiologist">Cardiologist</option>
                                            <option value="Neurologist">Neurologist</option>
                                            <option value="Pulmonologist">Pulmonologist</option>
                                            <option value="Infectious Disease Specialist">Infectious Disease Specialist</option>
                                            <option value="Dermatologist">Dermatologist</option>
                                            <option value="Endocrinologist">Endocrinologist</option>
                                            <option value="Gastroenterologist">Gastroenterologist</option>
                                        </select>
                                    </div>

                                    <div className="field">
                                        <label className="field-label">License Number</label>
                                        <input
                                            type="text"
                                            placeholder="e.g. SLMC-94820"
                                            value={licenseNumber}
                                            onChange={(e) => setLicenseNumber(e.target.value)}
                                            style={{ padding: "10px", borderRadius: "10px", border: "1px solid rgba(16,185,129,0.2)", fontSize: "13px", outline: "none", color: "#022c22" }}
                                        />
                                    </div>

                                    <div className="field">
                                        <label className="field-label" style={{ display: "flex", justifyContent: "space-between" }}>
                                            <span>NIC Front Document *</span>
                                            {nicFrontFile && <span style={{ color: "#059669", textTransform: "none" }}>✓ {nicFrontFile.name}</span>}
                                        </label>
                                        <input
                                            type="file"
                                            required
                                            accept="image/*,application/pdf"
                                            onChange={(e) => setNicFrontFile(e.target.files[0])}
                                            style={{ fontSize: "12px", color: "#475569" }}
                                        />
                                    </div>

                                    <div className="field">
                                        <label className="field-label" style={{ display: "flex", justifyContent: "space-between" }}>
                                            <span>NIC Back Document *</span>
                                            {nicBackFile && <span style={{ color: "#059669", textTransform: "none" }}>✓ {nicBackFile.name}</span>}
                                        </label>
                                        <input
                                            type="file"
                                            required
                                            accept="image/*,application/pdf"
                                            onChange={(e) => setNicBackFile(e.target.files[0])}
                                            style={{ fontSize: "12px", color: "#475569" }}
                                        />
                                    </div>

                                    <div className="field" style={{ background: "rgba(255,255,255,0.7)", padding: "10px", borderRadius: "12px", border: "1px dashed #059669" }}>
                                        <label className="field-label" style={{ display: "flex", justifyContent: "space-between", color: "#047857" }}>
                                            <span>Medical License (PDF Only) *</span>
                                            {medicalLicenseFile && <span style={{ color: "#059669", textTransform: "none" }}>📄 {medicalLicenseFile.name}</span>}
                                        </label>
                                        <input
                                            type="file"
                                            required
                                            accept="application/pdf"
                                            onChange={(e) => {
                                                const f = e.target.files[0];
                                                if (f && f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) {
                                                    setError("Medical License must be a PDF file (.pdf format).");
                                                    setMedicalLicenseFile(null);
                                                } else {
                                                    setError("");
                                                    setMedicalLicenseFile(f);
                                                }
                                            }}
                                            style={{ fontSize: "12px", color: "#047857", marginTop: "4px" }}
                                        />
                                        <span style={{ fontSize: "10px", color: "#059669", fontStyle: "italic", marginTop: "2px" }}>
                                            Upload official clinical medical license (.pdf document only).
                                        </span>
                                    </div>
                                </div>
                            )}

                            {/* Extras (Remember me - Login only) */}
                            {!isSignUp && (
                                <div className="extras">
                                    <label className="remember">
                                        <input
                                            type="checkbox"
                                            checked={rememberMe}
                                            onChange={(e) => setRememberMe(e.target.checked)}
                                        />
                                        Remember me
                                    </label>
                                </div>
                            )}

                            {/* Submit */}
                            <button type="submit" className="submit-btn" disabled={loading}>
                                <span className="submit-shine" />
                                {loading ? (
                                    <>
                                        <div className="spinner" />
                                        <span>{isSignUp ? "Creating account…" : "Signing in…"}</span>
                                    </>
                                ) : (
                                    <>
                                        <span>{isSignUp ? "Create Account" : "Sign In"}</span>
                                        <ArrowRight size={16} />
                                    </>
                                )}
                            </button>
                        </form>

                        {/* Divider */}
                        {!isSignUp && (
                            <div className="divider">
                                <div className="divider-line" />
                                <span className="divider-text">New to CareLink?</span>
                                <div className="divider-line" />
                            </div>
                        )}

                        {/* Footer */}
                        <div className="card-footer">
                            {isSignUp ? (
                                <>
                                    Already have an account?
                                    <a href="#login" onClick={(e) => { e.preventDefault(); setIsSignUp(false); setError(""); }}>Sign In</a>
                                </>
                            ) : (
                                <>
                                    Need account access?
                                    <a href="#signup" onClick={(e) => { e.preventDefault(); setIsSignUp(true); setError(""); }}>Create Account</a>
                                </>
                            )}
                        </div>

                        {/* Security badge */}
                        <div className="security-badge">
                            <div className="security-dot" />
                            <span>Secure · HIPAA-compliant · Encrypted</span>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
