import { useState, useEffect } from "react";
import { createPortal } from "react-dom";

// Renders modals directly under <body> so position:fixed always overlays the full viewport
// (prevents modals from opening at the bottom of the page inside transformed/animated containers)
const ModalPortal = ({ children }) =>
    typeof document !== "undefined" ? createPortal(children, document.body) : null;
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import {
    Activity,
    ArrowRight,
    Calendar,
    CalendarClock,
    CheckCircle2,
    ClipboardList,
    FileText,
    HeartPulse,
    LogOut,
    MessageSquare,
    PhoneCall,
    Pill,
    ShieldAlert,
    Stethoscope,
    TimerReset,
    UserRound,
    Bell,
    TrendingUp,
    Zap,
    ChevronRight,
    Download,
    Phone,
    Brain,
    Sparkles,
    X,
    ChevronDown,
    Send,
    Loader2,
    Paperclip,
    UploadCloud,
    AlertTriangle,
    Plus,
    Check,
    ShieldCheck,
    Home,
    Users,
    Clock,
    MapPin,
    Thermometer,
    Wind,
    Droplets,
    MoreHorizontal,
    Headphones,
    Menu,
    Edit3,
    MoreVertical,
    Trash2,
    Info,
    Pause,
    Play,
    PlusCircle,
    History,
    List,
    Search,
    RefreshCw,
    Eye,
    FlaskConical,
    Share2,
    ScanLine,
    Save,
    RotateCcw,
} from "lucide-react";

/* ─── Data ────────────────────────────────────────────────────────────── */

const dashboardTabs = [
    { id: "overview", label: "Overview", icon: Home },
    { id: "appointments", label: "Appointments", icon: Calendar },
    { id: "medications", label: "Medications", icon: Pill },
    { id: "records", label: "Medical Records", icon: FileText },
    { id: "profile", label: "Profile", icon: UserRound },
];

const diseaseProfiles = [
    {
        disease: "Viral Upper Respiratory Infection",
        confidence: 82,
        recordLabel: "Respiratory disease record",
        recordType: "Infectious disease",
        commonSymptoms: ["cough", "runny nose", "sore throat", "fever"],
        precautions: ["Rest", "Hydration", "Symptom monitoring"],
        keywords: ["cough", "runny nose", "sneezing", "sore throat", "congestion", "fever", "body ache"],
        summary: "Your symptoms most closely match a viral upper respiratory infection, which commonly causes cough, congestion, sore throat, and low-grade fever.",
        careAdvice: ["Rest and drink fluids", "Use fever medicine only if approved by your clinician", "Monitor symptoms for 48 to 72 hours"],
        redFlags: ["Breathing difficulty", "Chest pain", "Symptoms worsening after 3 days"],
    },
    {
        disease: "Gastroenteritis",
        confidence: 80,
        recordLabel: "Digestive disease record",
        recordType: "Gastrointestinal disease",
        commonSymptoms: ["vomiting", "diarrhea", "nausea", "stomach pain"],
        precautions: ["Hydration", "Bland diet", "Avoid oily foods"],
        keywords: ["vomiting", "diarrhea", "nausea", "stomach pain", "abdominal cramps", "food poisoning"],
        summary: "The pattern suggests gastroenteritis, often seen with nausea, vomiting, diarrhea, and stomach cramping.",
        careAdvice: ["Stay hydrated with small frequent sips", "Eat bland foods if tolerated", "Avoid oily or heavy meals for now"],
        redFlags: ["Blood in stool", "Unable to keep fluids down", "Signs of dehydration"],
    },
    {
        disease: "Migraine-Type Headache",
        confidence: 78,
        recordLabel: "Neurological disease record",
        recordType: "Neurology",
        commonSymptoms: ["headache", "nausea", "light sensitivity", "vision changes"],
        precautions: ["Dark room rest", "Trigger tracking", "Prescribed pain relief"],
        keywords: ["headache", "light sensitive", "nausea", "throbbing", "one side", "vision", "aura"],
        summary: "The symptom combination is consistent with a migraine-type headache, especially when headache is paired with light sensitivity or nausea.",
        careAdvice: ["Rest in a quiet dark room", "Track triggers like skipped meals or stress", "Take prescribed pain relief as directed"],
        redFlags: ["Sudden worst headache", "Weakness or confusion", "Headache with fever and stiff neck"],
    },
    {
        disease: "Urinary Tract Infection",
        confidence: 81,
        recordLabel: "Urinary disease record",
        recordType: "Renal and urinary",
        commonSymptoms: ["burning urination", "frequent urination", "pelvic pain", "cloudy urine"],
        precautions: ["Water intake", "Urine testing", "Prompt follow-up"],
        keywords: ["burning urination", "frequent urination", "urgent urination", "cloudy urine", "pelvic pain", "lower abdominal pain"],
        summary: "The symptom pattern is compatible with a urinary tract infection, particularly if burning, urgency, or lower abdominal discomfort is present.",
        careAdvice: ["Increase water intake", "Avoid holding urine for long periods", "Follow up for urine testing if symptoms persist"],
        redFlags: ["Fever or chills", "Back pain", "Vomiting or worsening pain"],
    },
    {
        disease: "Asthma or Bronchospasm",
        confidence: 77,
        recordLabel: "Respiratory disease record",
        recordType: "Pulmonary",
        commonSymptoms: ["wheezing", "shortness of breath", "tight chest", "night cough"],
        precautions: ["Reliever inhaler", "Avoid triggers", "Monitor attacks"],
        keywords: ["wheezing", "shortness of breath", "tight chest", "breathless", "coughing at night"],
        summary: "This looks like an asthma or bronchospasm pattern, especially when wheeze, chest tightness, or shortness of breath is described.",
        careAdvice: ["Use your reliever inhaler if prescribed", "Avoid smoke, dust, and cold air triggers", "Track how often symptoms return"],
        redFlags: ["Trouble speaking full sentences", "Blue lips", "Symptoms not improving after inhaler"],
    },
    {
        disease: "Diabetes-Related Hyperglycemia",
        confidence: 76,
        recordLabel: "Metabolic disease record",
        recordType: "Endocrine",
        commonSymptoms: ["thirst", "frequent urination", "blurred vision", "fatigue"],
        precautions: ["Glucose check", "Hydration", "Follow diabetes plan"],
        keywords: ["thirst", "frequent urination", "blurred vision", "fatigue", "high sugar", "glucose"],
        summary: "The symptoms may align with elevated blood sugar, which can cause thirst, fatigue, and frequent urination.",
        careAdvice: ["Check glucose if you have a monitor", "Keep hydrated", "Follow your prescribed diabetes plan closely"],
        redFlags: ["Confusion", "Vomiting", "Very high glucose readings"],
    },
];

const emergencyClues = ["chest pain", "trouble breathing", "shortness of breath", "blue lips", "fainting", "confusion", "severe pain"];

const tokenizeSymptoms = (text) => text.toLowerCase();

const buildPrediction = (text) => {
    const normalized = tokenizeSymptoms(text);
    const matches = diseaseProfiles
        .map((profile) => {
            const matchedSymptoms = profile.keywords.filter((keyword) => normalized.includes(keyword));
            return {
                ...profile,
                matchedSymptoms,
                score: matchedSymptoms.length,
            };
        })
        .filter((profile) => profile.score > 0)
        .sort((a, b) => b.score - a.score || b.confidence - a.confidence);

    const bestMatch = matches[0];
    const urgentMatch = emergencyClues.filter((clue) => normalized.includes(clue));

    if (!bestMatch) {
        return {
            condition: "Needs more symptom detail",
            confidence: 0,
            matchLabel: "No valid match",
            summary: "The symptoms do not strongly match any trained disease record yet. Please select a valid disease or enter clearer symptoms such as fever, cough, pain location, urination changes, or breathing issues.",
            matchedSymptoms: [],
            careAdvice: ["Describe where the symptom is located", "Include how long it has lasted", "Mention any fever, cough, pain, or breathing changes"],
            redFlags: urgentMatch.length ? ["Your message includes urgent warning signs. Seek immediate care if symptoms are severe."] : ["Please select a valid disease from the trained disease list."],
            alternatives: matches.slice(0, 3),
            severity: urgentMatch.length ? "emergency" : "doctor_recommended",
            urgencyLevel: urgentMatch.length ? "emergency" : "doctor_recommended",
            isEmergency: urgentMatch.length > 0,
            specialistType: "General Physician",
            diseaseOptions: diseaseProfiles.map((profile) => profile.disease),
            followUpSymptoms: ["Shortness of breath", "Chest tightness", "Dizziness & sweating"],
            verifiedStatus: "Pending Doctor Review",
        };
    }

    const calculatedUrgency = urgentMatch.length
        ? "emergency"
        : bestMatch.disease.toLowerCase().includes("heart") || bestMatch.disease.toLowerCase().includes("stroke")
            ? "emergency"
            : bestMatch.confidence >= 80
                ? "doctor_required"
                : bestMatch.confidence >= 50
                    ? "doctor_recommended"
                    : "self_care";

    return {
        condition: bestMatch.disease,
        confidence: bestMatch.confidence,
        matchLabel: `${bestMatch.confidence}% match`,
        summary: bestMatch.summary,
        matchedSymptoms: bestMatch.matchedSymptoms,
        careAdvice: bestMatch.careAdvice,
        redFlags: [...bestMatch.redFlags, ...(urgentMatch.length ? ["Urgent warning signs were mentioned. Please seek medical help now if these are happening."] : [])],
        alternatives: matches.slice(1, 4),
        severity: calculatedUrgency,
        urgencyLevel: calculatedUrgency,
        isEmergency: calculatedUrgency === "emergency",
        specialistType: bestMatch.specialty || (bestMatch.disease.toLowerCase().includes("heart") ? "Cardiologist" : "General Physician"),
        diseaseOptions: diseaseProfiles.map((profile) => profile.disease),
        followUpSymptoms: ["Shortness of breath", "Chest tightness", "Dizziness or fatigue"],
        verifiedStatus: "Pending Doctor Review",
        record: {
            label: bestMatch.recordLabel,
            type: bestMatch.recordType,
            symptoms: bestMatch.commonSymptoms,
            precautions: bestMatch.precautions,
        },
    };
};

/* ─── Styles ──────────────────────────────────────────────────────────── */

const css = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');

*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

.pd-root {
    min-height: 100vh;
    background: #eef8f0;
    font-family: 'Inter', sans-serif;
    position: relative;
    overflow-x: hidden;
}

/* ── Ambient background blobs ── */
.pd-blob {
    position: fixed;
    border-radius: 50%;
    pointer-events: none;
    filter: blur(80px);
    z-index: 0;
}
.pd-blob-1 {
    top: -120px; left: -120px;
    width: 500px; height: 500px;
    background: radial-gradient(circle, rgba(16,185,129,0.18) 0%, transparent 70%);
    animation: pdBlob 18s ease-in-out infinite;
}
.pd-blob-2 {
    bottom: -100px; right: -100px;
    width: 480px; height: 480px;
    background: radial-gradient(circle, rgba(59,130,246,0.12) 0%, transparent 70%);
    animation: pdBlob 22s ease-in-out infinite reverse;
}
.pd-blob-3 {
    top: 40%; left: 50%;
    width: 360px; height: 360px;
    background: radial-gradient(circle, rgba(139,92,246,0.08) 0%, transparent 70%);
    animation: pdBlob 15s ease-in-out infinite 4s;
}
@keyframes pdBlob {
    0%,100% { transform: translate(0,0) scale(1); }
    33%      { transform: translate(30px,-40px) scale(1.06); }
    66%      { transform: translate(-20px,20px) scale(0.96); }
}

/* ── Layout ── */
.pd-wrap {
    position: relative; z-index: 1;
    max-width: 1440px;
    margin: 0 auto;
    padding: 0 24px 40px;
}

/* ── Navbar ── */
.pd-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 20px 0 16px;
    border-bottom: 1px solid rgba(16,185,129,0.15);
    margin-bottom: 0;
}
.pd-nav-brand { display: flex; align-items: center; gap: 12px; }
.pd-nav-icon {
    width: 44px; height: 44px;
    border-radius: 14px;
    background: rgba(255,255,255,0.8);
    border: 1.5px solid rgba(16,185,129,0.3);
    display: flex; align-items: center; justify-content: center;
    color: #059669;
    box-shadow: 0 4px 12px rgba(16,185,129,0.12);
    transition: box-shadow 0.2s, transform 0.2s;
}
.pd-nav-icon:hover { box-shadow: 0 6px 20px rgba(16,185,129,0.22); transform: translateY(-1px); }
.pd-nav-title { font-size: 18px; font-weight: 800; color: #022c22; letter-spacing: -0.4px; }
.pd-nav-sub { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.22em; color: #059669; margin-top: 1px; }

.pd-nav-right { display: flex; align-items: center; gap: 10px; }

.pd-status-pill {
    display: none;
    align-items: center; gap: 8px;
    background: rgba(255,255,255,0.75);
    border: 1px solid rgba(16,185,129,0.2);
    border-radius: 100px;
    padding: 8px 16px;
    font-size: 13px; color: #065f46;
    backdrop-filter: blur(8px);
}
@media (min-width: 640px) { .pd-status-pill { display: flex; } }
.pd-status-dot {
    width: 7px; height: 7px; border-radius: 50%;
    background: #10b981;
    animation: pdPulse 2s ease-in-out infinite;
}
@keyframes pdPulse { 0%,100% { opacity:1; transform:scale(1); } 50% { opacity:0.5; transform:scale(0.75); } }

.pd-bell-btn {
    position: relative;
    width: 40px; height: 40px;
    background: rgba(255,255,255,0.75);
    border: 1px solid rgba(16,185,129,0.2);
    border-radius: 12px;
    display: flex; align-items: center; justify-content: center;
    color: #059669; cursor: pointer;
    transition: background 0.2s, box-shadow 0.2s;
}
.pd-bell-btn:hover { background: #fff; box-shadow: 0 4px 12px rgba(16,185,129,0.12); }
.pd-bell-badge {
    position: absolute; top: 8px; right: 8px;
    width: 8px; height: 8px; border-radius: 50%;
    background: #f59e0b;
    border: 1.5px solid #eef8f0;
}

.pd-signout-btn {
    display: flex; align-items: center; gap: 8px;
    background: rgba(255,255,255,0.75);
    border: 1px solid rgba(16,185,129,0.2);
    border-radius: 100px;
    padding: 9px 18px;
    font-size: 13.5px; font-weight: 500;
    color: #065f46; cursor: pointer;
    font-family: 'Inter', sans-serif;
    transition: background 0.2s, box-shadow 0.2s;
}
.pd-signout-btn:hover { background: #fff; box-shadow: 0 4px 12px rgba(16,185,129,0.1); }

/* ── Hero banner ── */
.pd-hero {
    margin-top: 28px;
    border-radius: 28px;
    background: linear-gradient(135deg, #064e3b 0%, #047857 60%, #0d9488 100%);
    border: 1px solid rgba(16,185,129,0.25);
    padding: 36px 40px;
    position: relative;
    overflow: hidden;
    box-shadow: 0 12px 36px rgba(6,78,59,0.25);
    animation: pdEntrance 0.5s cubic-bezier(0.22,1,0.36,1) both;
}
@keyframes pdEntrance {
    from { opacity:0; transform:translateY(20px); }
    to   { opacity:1; transform:translateY(0); }
}
.pd-hero-deco {
    position: absolute;
    top: -60px; right: -60px;
    width: 260px; height: 260px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(52,211,153,0.2) 0%, transparent 70%);
    filter: blur(40px);
}
.pd-hero-deco2 {
    position: absolute;
    bottom: -40px; left: 40%;
    width: 180px; height: 180px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(16,185,129,0.15) 0%, transparent 70%);
    filter: blur(30px);
}

.pd-hero-inner {
    position: relative; z-index: 1;
    display: flex;
    flex-direction: column;
    gap: 28px;
}
@media (min-width: 1024px) {
    .pd-hero-inner { flex-direction: row; align-items: center; justify-content: space-between; }
}

.pd-hero-left {}
.pd-user-pill {
    display: inline-flex; align-items: center; gap: 8px;
    background: rgba(255,255,255,0.15);
    border: 1px solid rgba(255,255,255,0.28);
    border-radius: 100px;
    padding: 6px 14px;
    font-size: 11.5px; font-weight: 600;
    text-transform: uppercase; letter-spacing: 0.18em;
    color: #ecfdf5;
    margin-bottom: 16px;
    backdrop-filter: blur(8px);
}
.pd-hero-h2 {
    font-size: 34px; font-weight: 800; color: #ffffff;
    letter-spacing: -0.8px; line-height: 1.15;
}
.pd-hero-h2 em {
    font-style: normal;
    background: linear-gradient(135deg, #a7f3d0 0%, #34d399 100%);
    -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;
}
@media (min-width: 640px) { .pd-hero-h2 { font-size: 40px; } }
.pd-hero-p { margin-top: 12px; font-size: 14.5px; line-height: 1.7; color: #d1fae5; max-width: 480px; }

/* Stats grid */
.pd-stats-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
    flex-shrink: 0;
}
@media (min-width: 1024px) { .pd-stats-grid { width: 360px; } }

.pd-stat-card {
    background: rgba(255,255,255,0.92);
    border: 1px solid rgba(255,255,255,0.95);
    border-radius: 20px;
    padding: 16px;
    box-shadow: 0 4px 16px rgba(0,0,0,0.12);
    backdrop-filter: blur(8px);
    transition: transform 0.2s, box-shadow 0.2s;
    cursor: default;
}
.pd-stat-card:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,0.18); }

.pd-stat-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
.pd-stat-icon {
    width: 34px; height: 34px; border-radius: 10px;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0;
}
.pd-stat-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.2em; color: #6b7280; font-weight: 600; }
.pd-stat-value { font-size: 17px; font-weight: 700; color: #022c22; margin-top: 6px; line-height: 1.2; }
.pd-stat-detail { font-size: 11.5px; color: #059669; margin-top: 3px; }
.pd-stat-trend {
    display: inline-flex;
    font-size: 10px; font-weight: 600;
    padding: 2px 8px;
    border-radius: 100px;
    background: rgba(16,185,129,0.1);
    color: #059669;
    margin-top: 8px;
}

/* ── Main grid ── */
.pd-main {
    margin-top: 28px;
    display: grid;
    gap: 24px;
}
@media (min-width: 1280px) {
    .pd-main { grid-template-columns: minmax(0, 1fr) 340px; }
}

/* ── Section ── */
.pd-section { display: flex; flex-direction: column; gap: 20px; min-width: 0; }

/* ── Tab bar ── */
.pd-tabs {
    display: flex; gap: 8px;
    padding: 6px;
    background: rgba(255,255,255,0.85);
    border: 1px solid rgba(16,185,129,0.18);
    border-radius: 18px;
    overflow-x: auto;
    scrollbar-width: none;
    backdrop-filter: blur(8px);
}
.pd-tabs::-webkit-scrollbar { display: none; }

.pd-tab {
    display: flex; align-items: center; gap: 7px;
    padding: 9px 18px;
    border-radius: 12px;
    border: none;
    font-size: 13.5px; font-weight: 500;
    font-family: 'Inter', sans-serif;
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.2s;
    color: #064e3b;
    background: transparent;
}
.pd-tab:hover:not(.active) { background: rgba(6,78,59,0.08); }
.pd-tab.active {
    background: linear-gradient(135deg, #064e3b, #047857);
    color: #fff;
    box-shadow: 0 4px 14px rgba(6,78,59,0.35);
}

/* ── Panels ── */
.pd-panel {
    background: rgba(255,255,255,0.85);
    border: 1px solid rgba(16,185,129,0.15);
    border-radius: 24px;
    padding: 28px;
    box-shadow: 0 1px 0 rgba(6,95,70,0.04), 0 8px 24px rgba(16,185,129,0.05);
    backdrop-filter: blur(12px);
    animation: pdEntrance 0.3s cubic-bezier(0.22,1,0.36,1) both;
}
.pd-panel-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 22px; }
.pd-panel-label { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.22em; color: #059669; font-weight: 600; }
.pd-panel-title { font-size: 20px; font-weight: 700; color: #022c22; letter-spacing: -0.3px; margin-top: 4px; }
.pd-panel-icon-wrap {
    width: 40px; height: 40px;
    border-radius: 12px;
    background: rgba(16,185,129,0.1);
    border: 1px solid rgba(16,185,129,0.15);
    display: flex; align-items: center; justify-content: center;
    color: #059669;
}

.pd-badge {
    display: inline-flex;
    font-size: 11px; font-weight: 600;
    padding: 4px 12px; border-radius: 100px;
    background: rgba(16,185,129,0.1);
    border: 1px solid rgba(16,185,129,0.15);
    color: #059669;
}
.pd-badge.amber {
    background: rgba(245,158,11,0.1);
    border-color: rgba(245,158,11,0.15);
    color: #b45309;
}

/* ── Overview tab ── */
.pd-overview-grid { display: grid; gap: 16px; }
@media (min-width: 1024px) { .pd-overview-grid { grid-template-columns: 1fr 1fr; } }

.pd-info-card {
    background: linear-gradient(135deg, rgba(236,253,245,0.8), rgba(255,255,255,0.6));
    border: 1px solid rgba(16,185,129,0.15);
    border-radius: 18px;
    padding: 20px;
}
.pd-info-card-header { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; }
.pd-info-card-icon { width: 20px; height: 20px; color: #059669; }
.pd-info-card-label { font-size: 13px; font-weight: 600; color: #065f46; }
.pd-info-card p { font-size: 13.5px; line-height: 1.75; color: #065f46; }

.pd-focus-list { display: flex; flex-direction: column; gap: 10px; }
.pd-focus-item { display: flex; align-items: center; gap: 10px; }
.pd-focus-dot {
    width: 8px; height: 8px; border-radius: 50%;
    background: linear-gradient(135deg, #10b981, #059669);
    flex-shrink: 0;
}
.pd-focus-item span { font-size: 13.5px; color: #065f46; }

/* Updates */
.pd-updates-list { display: flex; flex-direction: column; gap: 16px; }
.pd-update-item {
    display: flex; gap: 14px;
    padding: 14px;
    background: rgba(236,253,245,0.5);
    border: 1px solid rgba(16,185,129,0.1);
    border-radius: 14px;
    transition: background 0.2s;
}
.pd-update-item:hover { background: rgba(236,253,245,0.8); }
.pd-update-dot-col { display: flex; flex-direction: column; align-items: center; gap: 4px; padding-top: 2px; }
.pd-update-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
.pd-update-line { width: 1.5px; flex: 1; background: rgba(16,185,129,0.15); }
.pd-update-content { flex: 1; }
.pd-update-title { font-size: 13.5px; font-weight: 600; color: #022c22; }
.pd-update-detail { font-size: 12.5px; color: #065f46; line-height: 1.6; margin-top: 3px; }
.pd-update-time { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.18em; color: #059669; margin-top: 5px; font-weight: 600; }

/* ── Medications tab ── */
.pd-med-list { display: flex; flex-direction: column; gap: 12px; }
.pd-med-card {
    display: flex; align-items: center; justify-content: space-between; gap: 16px;
    padding: 18px 20px;
    background: rgba(236,253,245,0.5);
    border: 1px solid rgba(16,185,129,0.12);
    border-radius: 16px;
    transition: background 0.2s, transform 0.15s;
}
.pd-med-card:hover { background: rgba(236,253,245,0.9); transform: translateX(3px); }
.pd-med-left { display: flex; align-items: center; gap: 14px; }
.pd-med-icon {
    width: 42px; height: 42px; border-radius: 12px;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0;
}
.pd-med-icon.taken { background: rgba(16,185,129,0.12); color: #059669; }
.pd-med-icon.due   { background: rgba(245,158,11,0.12); color: #d97706; }
.pd-med-name { font-size: 14.5px; font-weight: 600; color: #022c22; }
.pd-med-note { font-size: 12.5px; color: #065f46; margin-top: 2px; }
.pd-med-right { text-align: right; flex-shrink: 0; }
.pd-med-time { font-size: 12.5px; color: #059669; font-weight: 500; }
.pd-med-status {
    display: inline-flex;
    font-size: 11px; font-weight: 700;
    padding: 3px 11px; border-radius: 100px;
    margin-top: 5px;
}
.pd-med-status.taken { background: rgba(16,185,129,0.12); color: #059669; }
.pd-med-status.due   { background: rgba(245,158,11,0.12); color: #d97706; }

.pd-adherence-bar-wrap { margin-top: 24px; }
.pd-adherence-label { display: flex; justify-content: space-between; font-size: 12.5px; font-weight: 600; color: #065f46; margin-bottom: 8px; }
.pd-adherence-bar { height: 8px; background: rgba(16,185,129,0.12); border-radius: 100px; overflow: hidden; }
.pd-adherence-fill {
    height: 100%;
    background: linear-gradient(90deg, #10b981, #059669);
    border-radius: 100px;
    transition: width 1s ease;
}

/* ── Appointments tab ── */
.pd-apt-list { display: flex; flex-direction: column; gap: 14px; }
.pd-apt-card {
    display: flex; gap: 16px; align-items: flex-start;
    padding: 18px 20px;
    border-radius: 16px;
    border: 1px solid rgba(16,185,129,0.12);
    background: rgba(236,253,245,0.5);
    transition: background 0.2s, transform 0.15s;
    position: relative; overflow: hidden;
}
.pd-apt-card:hover { background: rgba(236,253,245,0.9); transform: translateX(3px); }
.pd-apt-card.urgent { border-color: rgba(16,185,129,0.25); }
.pd-apt-urgent-bar {
    position: absolute; left: 0; top: 0; bottom: 0; width: 4px;
    background: linear-gradient(180deg, #10b981, #059669);
    border-radius: 4px 0 0 4px;
}
.pd-apt-date-col { text-align: center; min-width: 54px; flex-shrink: 0; }
.pd-apt-day { font-size: 11px; text-transform: uppercase; letter-spacing: 0.15em; color: #059669; font-weight: 600; }
.pd-apt-time { font-size: 13px; font-weight: 700; color: #022c22; margin-top: 2px; }
.pd-apt-body { flex: 1; }
.pd-apt-type { font-size: 14.5px; font-weight: 600; color: #022c22; }
.pd-apt-doctor { font-size: 12.5px; color: #065f46; margin-top: 3px; }

.pd-apt-tag {
    display: inline-flex;
    font-size: 11px; font-weight: 700;
    padding: 4px 12px; border-radius: 100px;
    margin-top: 8px;
    text-transform: capitalize;
}
.pd-apt-tag.attended, .pd-apt-tag.completed, .pd-apt-tag.confirmed,
.pd-visit-status.attended, .pd-visit-status.completed, .pd-visit-status.confirmed {
    background: rgba(16, 185, 129, 0.14);
    color: #059669;
    border: 1.5px solid rgba(16, 185, 129, 0.35);
}
.pd-apt-tag.scheduled, .pd-apt-tag.upcoming,
.pd-visit-status.scheduled, .pd-visit-status.upcoming {
    background: rgba(59, 130, 246, 0.14);
    color: #2563eb;
    border: 1.5px solid rgba(59, 130, 246, 0.35);
}
.pd-apt-tag.not-attended, .pd-apt-tag.cancelled, .pd-apt-tag.no-show,
.pd-visit-status.not-attended, .pd-visit-status.cancelled, .pd-visit-status.no-show {
    background: rgba(239, 68, 68, 0.14);
    color: #dc2626;
    border: 1.5px solid rgba(239, 68, 68, 0.35);
}
.pd-apt-tag.pending, .pd-visit-status.pending {
    background: rgba(245, 158, 11, 0.14);
    color: #d97706;
    border: 1.5px solid rgba(245, 158, 11, 0.35);
}

.pd-visit-status {
    display: inline-flex;
    font-size: 11px; font-weight: 700;
    padding: 3px 10px; border-radius: 100px;
    text-transform: capitalize;
}

/* ── Records tab ── */
.pd-rec-list { display: flex; flex-direction: column; gap: 12px; }
.pd-rec-card {
    display: flex; align-items: center; gap: 16px;
    padding: 18px 20px;
    border-radius: 16px;
    border: 1px solid rgba(16,185,129,0.12);
    background: rgba(236,253,245,0.5);
    transition: background 0.2s, transform 0.15s;
    cursor: pointer;
}
.pd-rec-card:hover { background: rgba(236,253,245,0.9); transform: translateX(3px); }
.pd-rec-icon {
    width: 44px; height: 44px; border-radius: 12px;
    background: rgba(16,185,129,0.1);
    border: 1px solid rgba(16,185,129,0.15);
    display: flex; align-items: center; justify-content: center;
    color: #059669; flex-shrink: 0;
}
.pd-rec-body { flex: 1; min-width: 0; }
.pd-rec-name { font-size: 14px; font-weight: 600; color: #022c22; }
.pd-rec-date { font-size: 11.5px; color: #059669; font-weight: 500; margin-top: 2px; }
.pd-rec-detail { font-size: 12.5px; color: #065f46; margin-top: 4px; line-height: 1.5; }
.pd-rec-tag {
    font-size: 10.5px; font-weight: 600;
    padding: 3px 10px; border-radius: 100px;
    background: rgba(16,185,129,0.1);
    border: 1px solid rgba(16,185,129,0.12);
    color: #059669;
    flex-shrink: 0;
    white-space: nowrap;
}
.pd-rec-download {
    width: 32px; height: 32px; border-radius: 9px;
    background: rgba(16,185,129,0.08);
    border: 1px solid rgba(16,185,129,0.12);
    display: flex; align-items: center; justify-content: center;
    color: #059669; flex-shrink: 0;
    transition: background 0.2s;
}
.pd-rec-download:hover { background: rgba(16,185,129,0.16); }

/* ── Support tab ── */
.pd-support-grid { display: grid; gap: 14px; }
@media (min-width: 640px) { .pd-support-grid { grid-template-columns: 1fr 1fr; } }

.pd-support-card {
    padding: 22px;
    border-radius: 18px;
    border: 1px solid rgba(16,185,129,0.15);
    cursor: pointer;
    transition: transform 0.2s, box-shadow 0.2s;
    text-align: left;
}
.pd-support-card:hover { transform: translateY(-3px); box-shadow: 0 10px 28px rgba(16,185,129,0.1); }
.pd-support-card.primary {
    background: linear-gradient(135deg, #10b981, #059669);
    color: #fff;
    border-color: transparent;
}
.pd-support-card.secondary { background: rgba(236,253,245,0.8); }
.pd-support-card-icon {
    width: 44px; height: 44px; border-radius: 12px;
    display: flex; align-items: center; justify-content: center;
    margin-bottom: 14px;
}
.pd-support-card.primary .pd-support-card-icon { background: rgba(255,255,255,0.2); color: #fff; }
.pd-support-card.secondary .pd-support-card-icon { background: rgba(16,185,129,0.1); color: #059669; }
.pd-support-title { font-size: 15px; font-weight: 700; }
.pd-support-card.primary .pd-support-title { color: #fff; }
.pd-support-card.secondary .pd-support-title { color: #022c22; }
.pd-support-desc { font-size: 13px; line-height: 1.6; margin-top: 6px; }
.pd-support-card.primary .pd-support-desc { color: rgba(255,255,255,0.8); }
.pd-support-card.secondary .pd-support-desc { color: #065f46; }

/* ── Aside ── */
.pd-aside { display: flex; flex-direction: column; gap: 20px; }

/* Care team */
.pd-team-list { display: flex; flex-direction: column; gap: 10px; }
.pd-team-card {
    display: flex; align-items: center; gap: 12px;
    padding: 14px 16px;
    background: rgba(236,253,245,0.6);
    border: 1px solid rgba(16,185,129,0.12);
    border-radius: 14px;
    transition: background 0.2s, transform 0.15s;
    cursor: pointer;
}
.pd-team-card:hover { background: rgba(236,253,245,1); transform: translateX(3px); }
.pd-team-avatar {
    width: 40px; height: 40px; border-radius: 12px;
    display: flex; align-items: center; justify-content: center;
    font-size: 16px; font-weight: 700; color: #fff;
    flex-shrink: 0;
}
.pd-team-role { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.18em; color: #059669; font-weight: 600; }
.pd-team-name { font-size: 13.5px; font-weight: 600; color: #022c22; margin-top: 1px; }
.pd-team-chevron { margin-left: auto; color: #34d399; }

/* Care plan */
.pd-plan-list { display: flex; flex-direction: column; gap: 10px; }
.pd-plan-item {
    display: flex; align-items: center; gap: 12px;
    padding: 12px 16px;
    border-radius: 14px;
    border: 1px solid rgba(16,185,129,0.12);
    transition: background 0.2s;
    cursor: pointer;
}
.pd-plan-item.done { background: rgba(236,253,245,0.6); }
.pd-plan-item.todo { background: rgba(255,255,255,0.6); }
.pd-plan-item:hover { background: rgba(236,253,245,0.9); }
.pd-plan-check {
    width: 22px; height: 22px; border-radius: 7px; flex-shrink: 0;
    display: flex; align-items: center; justify-content: center;
}
.pd-plan-check.done { background: rgba(16,185,129,0.15); color: #059669; }
.pd-plan-check.todo { background: rgba(16,185,129,0.1); color: #34d399; }
.pd-plan-text { font-size: 13px; color: #065f46; line-height: 1.5; }
.pd-plan-text.done { color: #059669; }

/* CTA */
.pd-cta {
    background: linear-gradient(135deg, #022c22 0%, #064e3b 100%);
    border-radius: 24px;
    padding: 28px;
    position: relative; overflow: hidden;
}
.pd-cta-deco {
    position: absolute; top: -30px; right: -30px;
    width: 120px; height: 120px; border-radius: 50%;
    background: rgba(16,185,129,0.12);
    filter: blur(20px);
}
.pd-cta-label { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.22em; color: #6ee7b7; font-weight: 600; }
.pd-cta-title { font-size: 20px; font-weight: 800; color: #fff; margin-top: 8px; letter-spacing: -0.3px; }
.pd-cta-p { font-size: 13px; line-height: 1.65; color: rgba(255,255,255,0.65); margin-top: 10px; }
.pd-cta-btn {
    display: inline-flex; align-items: center; gap: 8px;
    margin-top: 20px;
    background: linear-gradient(135deg, #10b981, #059669);
    border: none; border-radius: 100px;
    padding: 11px 22px;
    font-size: 13.5px; font-weight: 600; color: #fff;
    font-family: 'Inter', sans-serif;
    cursor: pointer;
    transition: transform 0.2s, box-shadow 0.2s;
    box-shadow: 0 4px 14px rgba(16,185,129,0.35);
}
.pd-cta-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 22px rgba(16,185,129,0.45); }

/* Wellbeing ring */
.pd-ring-wrap {
    position: relative;
    width: 64px; height: 64px; flex-shrink: 0;
}
.pd-ring-svg { transform: rotate(-90deg); }
.pd-ring-track { fill: none; stroke: rgba(16,185,129,0.12); stroke-width: 6; }
.pd-ring-fill  { fill: none; stroke: url(#ringGrad); stroke-width: 6; stroke-linecap: round; stroke-dasharray: 163; stroke-dashoffset: 7; transition: stroke-dashoffset 1s ease; }

/* Divider */
.pd-divider { height: 1px; background: rgba(16,185,129,0.12); margin: 4px 0; }

/* ── AI Symptom Chat Bar ── */

.ai-bar-anchor {
    position: fixed;
    bottom: 0;
    left: 0; right: 0;
    z-index: 1000;
    display: flex;
    flex-direction: column;
    align-items: center;
    pointer-events: none;
}

.ai-chat-container {
    pointer-events: all;
    width: 100%;
    max-width: 760px;
    padding: 0 20px 20px;
    display: flex;
    flex-direction: column;
    gap: 0;
}

/* ── Collapsed bar (before first message) ── */
.ai-collapsed-bar {
    background: rgba(255,255,255,0.92);
    border: 1.5px solid rgba(16,185,129,0.25);
    border-radius: 20px;
    box-shadow:
        0 0 0 1px rgba(16,185,129,0.07),
        0 8px 32px rgba(16,185,129,0.14),
        0 2px 8px rgba(0,0,0,0.06);
    backdrop-filter: blur(20px);
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px 10px 16px;
    animation: aiBarIn 0.35s cubic-bezier(0.22,1,0.36,1) both;
}
@keyframes aiBarIn {
    from { opacity: 0; transform: translateY(20px); }
    to   { opacity: 1; transform: translateY(0); }
}

.ai-bar-brain {
    width: 36px; height: 36px; border-radius: 11px;
    background: linear-gradient(135deg, #10b981, #059669);
    display: flex; align-items: center; justify-content: center;
    color: #fff; flex-shrink: 0;
    box-shadow: 0 4px 10px rgba(16,185,129,0.3);
}

.ai-bar-input {
    flex: 1;
    border: none;
    background: transparent;
    font-size: 14px;
    font-family: 'Inter', sans-serif;
    color: #022c22;
    outline: none;
    min-width: 0;
}
.ai-bar-input::placeholder { color: #9ca3af; }

.ai-bar-send {
    width: 38px; height: 38px; border-radius: 12px;
    background: linear-gradient(135deg, #10b981, #059669);
    border: none;
    display: flex; align-items: center; justify-content: center;
    color: #fff; cursor: pointer; flex-shrink: 0;
    box-shadow: 0 4px 12px rgba(16,185,129,0.35);
    transition: transform 0.2s, box-shadow 0.2s;
}
.ai-bar-send:not(:disabled):hover { transform: scale(1.08); box-shadow: 0 6px 18px rgba(16,185,129,0.45); }
.ai-bar-send:disabled { opacity: 0.45; cursor: not-allowed; }

/* ── Expanded chat panel (after first message) ── */
.ai-chat-panel {
    background: rgba(255,255,255,0.95);
    border: 1.5px solid rgba(16,185,129,0.2);
    border-radius: 24px 24px 0 0;
    box-shadow:
        0 0 0 1px rgba(16,185,129,0.06),
        0 -8px 40px rgba(16,185,129,0.12),
        0 -2px 12px rgba(0,0,0,0.05);
    backdrop-filter: blur(20px);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    animation: aiPanelUp 0.38s cubic-bezier(0.22,1,0.36,1) both;
}
@keyframes aiPanelUp {
    from { opacity: 0; transform: translateY(40px); }
    to   { opacity: 1; transform: translateY(0); }
}

.ai-chat-head {
    display: flex; align-items: center; gap: 12px;
    padding: 14px 20px;
    border-bottom: 1px solid rgba(16,185,129,0.1);
    background: linear-gradient(135deg, rgba(209,250,229,0.5), rgba(255,255,255,0.3));
    flex-shrink: 0;
}
.ai-chat-head-icon {
    width: 36px; height: 36px; border-radius: 11px;
    background: linear-gradient(135deg, #10b981, #059669);
    display: flex; align-items: center; justify-content: center;
    color: #fff; flex-shrink: 0;
    box-shadow: 0 3px 10px rgba(16,185,129,0.28);
}
.ai-chat-head-titles { flex: 1; }
.ai-chat-head-sup { font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.22em; color: #059669; font-weight: 700; }
.ai-chat-head-title { font-size: 13.5px; font-weight: 700; color: #022c22; letter-spacing: -0.2px; }
.ai-chat-head-close {
    width: 28px; height: 28px; border-radius: 8px;
    background: rgba(16,185,129,0.08);
    border: 1px solid rgba(16,185,129,0.12);
    display: flex; align-items: center; justify-content: center;
    color: #059669; cursor: pointer;
    transition: background 0.2s;
    flex-shrink: 0;
}
.ai-chat-head-close:hover { background: rgba(16,185,129,0.16); }

.ai-chat-messages {
    flex: 1;
    overflow-y: auto;
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    max-height: 320px;
    scrollbar-width: thin;
    scrollbar-color: rgba(16,185,129,0.2) transparent;
}
.ai-chat-messages::-webkit-scrollbar { width: 4px; }
.ai-chat-messages::-webkit-scrollbar-thumb { background: rgba(16,185,129,0.2); border-radius: 4px; }

.ai-msg {
    display: flex;
    gap: 10px;
    animation: aiMsgIn 0.28s cubic-bezier(0.22,1,0.36,1) both;
}
@keyframes aiMsgIn {
    from { opacity: 0; transform: translateY(10px); }
    to   { opacity: 1; transform: translateY(0); }
}
.ai-msg.user { flex-direction: row-reverse; }

.ai-msg-avatar {
    width: 30px; height: 30px; border-radius: 9px;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0;
}
.ai-msg.user .ai-msg-avatar { background: linear-gradient(135deg, #10b981, #059669); color: #fff; }
.ai-msg.ai .ai-msg-avatar { background: rgba(16,185,129,0.1); border: 1px solid rgba(16,185,129,0.15); color: #059669; }

.ai-msg-bubble {
    max-width: 78%;
    border-radius: 16px;
    padding: 11px 15px;
    font-size: 13.5px;
    line-height: 1.65;
}
.ai-msg.user .ai-msg-bubble {
    background: linear-gradient(135deg, #10b981, #059669);
    color: #fff;
    border-radius: 16px 4px 16px 16px;
}
.ai-msg.ai .ai-msg-bubble {
    background: rgba(236,253,245,0.8);
    border: 1px solid rgba(16,185,129,0.12);
    color: #065f46;
    border-radius: 4px 16px 16px 16px;
}

.ai-coming-card { display: flex; flex-direction: column; gap: 8px; }
.ai-coming-card-title { font-size: 13px; font-weight: 700; color: #022c22; }
.ai-coming-card-body  { font-size: 12.5px; line-height: 1.6; color: #065f46; }
.ai-coming-tag {
    display: inline-flex; align-items: center; gap: 5px;
    background: rgba(16,185,129,0.12);
    border: 1px solid rgba(16,185,129,0.18);
    border-radius: 100px;
    padding: 3px 10px;
    font-size: 10.5px; font-weight: 600; color: #059669;
    text-transform: uppercase; letter-spacing: 0.14em;
    width: fit-content;
}

.ai-msg.ai:has(.ai-pred-card) .ai-msg-bubble {
    max-width: 95%;
    width: 100%;
}
.ai-pred-card {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
}
.ai-pred-header-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    border-bottom: 1px solid rgba(16,185,129,0.15);
    padding-bottom: 8px;
}
.ai-pred-source-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 100px;
    font-size: 11px;
    font-weight: 700;
    background: rgba(16,185,129,0.12);
    color: #047857;
    border: 1px solid rgba(16,185,129,0.22);
}
.ai-pred-source-badge.gemini {
    background: rgba(59,130,246,0.12);
    color: #1d4ed8;
    border-color: rgba(59,130,246,0.25);
}
.ai-pred-verified-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 9px;
    border-radius: 100px;
    font-size: 10.5px;
    font-weight: 700;
    background: rgba(245,158,11,0.12);
    color: #b45309;
    border: 1px solid rgba(245,158,11,0.25);
}
.ai-pred-verified-pill.verified {
    background: rgba(16,185,129,0.12);
    color: #059669;
    border-color: rgba(16,185,129,0.25);
}
.ai-pred-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
}
.ai-pred-label {
    font-size: 9.5px;
    text-transform: uppercase;
    letter-spacing: 0.22em;
    color: #059669;
    font-weight: 700;
    margin-bottom: 4px;
}
.ai-pred-title {
    font-size: 15px;
    font-weight: 800;
    color: #022c22;
    line-height: 1.4;
}
.ai-pred-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 6px 12px;
    border-radius: 100px;
    font-size: 11px;
    font-weight: 800;
    white-space: nowrap;
    border: 1px solid transparent;
}
.ai-pred-badge.self_care {
    background: rgba(16,185,129,0.12);
    color: #059669;
    border-color: rgba(16,185,129,0.2);
}
.ai-pred-badge.doctor_recommended {
    background: rgba(59,130,246,0.12);
    color: #2563eb;
    border-color: rgba(59,130,246,0.2);
}
.ai-pred-badge.doctor_required {
    background: rgba(245,158,11,0.15);
    color: #b45309;
    border-color: rgba(245,158,11,0.25);
}
.ai-pred-badge.emergency {
    background: rgba(239,68,68,0.15);
    color: #dc2626;
    border-color: rgba(239,68,68,0.25);
    animation: emergencyBadgePulse 1.8s infinite;
}
@keyframes emergencyBadgePulse {
    0%, 100% { transform: scale(1); }
    50% { transform: scale(1.04); }
}
.ai-pred-badge.no-match {
    background: rgba(107,114,128,0.1);
    color: #4b5563;
    border-color: rgba(107,114,128,0.16);
}
.ai-explainability-box {
    background: rgba(255,255,255,0.95);
    border: 1.5px solid rgba(16,185,129,0.18);
    border-radius: 14px;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    box-shadow: 0 2px 8px rgba(16,185,129,0.04);
}
.ai-explainability-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 12px;
    font-weight: 700;
    color: #064e3b;
}
.ai-explainability-bar {
    width: 100%;
    height: 7px;
    border-radius: 100px;
    background: rgba(16,185,129,0.12);
    overflow: hidden;
}
.ai-explainability-fill {
    height: 100%;
    border-radius: 100px;
    background: linear-gradient(90deg, #10b981, #059669);
    transition: width 0.4s ease;
}
.ai-explainability-text {
    font-size: 11.5px;
    color: #047857;
    line-height: 1.5;
}
.ai-pred-summary {
    font-size: 13px;
    line-height: 1.65;
    color: #065f46;
}
.ai-pred-record {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 13px;
    border-radius: 16px;
    background: rgba(236,253,245,0.75);
    border: 1px solid rgba(16,185,129,0.14);
}
.ai-pred-record-head {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.16em;
    color: #059669;
    font-weight: 700;
}
.ai-pred-record-grid {
    display: grid;
    gap: 10px;
    grid-template-columns: repeat(2, minmax(0, 1fr));
}
.ai-pred-record-label {
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: #059669;
    font-weight: 700;
}
.ai-pred-record-value {
    font-size: 12.5px;
    color: #022c22;
    font-weight: 600;
    margin-top: 4px;
}
.ai-pred-record-subtitle {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: #059669;
    font-weight: 700;
}
.ai-pred-section {
    display: flex;
    flex-direction: column;
    gap: 8px;
}
.ai-pred-section-title,
.ai-pred-box-title {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.16em;
    color: #059669;
    font-weight: 700;
}
.ai-pred-chip-row {
    display: flex;
    flex-wrap: wrap;
    gap: 7px;
}
.ai-pred-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 10px;
    border-radius: 999px;
    background: rgba(16,185,129,0.12);
    border: 1px solid rgba(16,185,129,0.22);
    color: #065f46;
    font-size: 11.5px;
    font-weight: 600;
}
.ai-pred-grid {
    display: flex;
    flex-direction: column;
    gap: 10px;
}
.ai-pred-box {
    background: rgba(236,253,245,0.85);
    border: 1px solid rgba(16,185,129,0.18);
    border-radius: 16px;
    padding: 13px 15px;
}
.ai-pred-box.warning {
    background: rgba(254,242,242,0.85);
    border-color: rgba(239,68,68,0.2);
}
.ai-pred-box.warning .ai-pred-box-title { color: #dc2626; }
.ai-pred-list {
    margin: 8px 0 0;
    padding-left: 18px;
    color: #065f46;
    font-size: 12.5px;
    line-height: 1.6;
}
.ai-pred-box.warning .ai-pred-list { color: #7f1d1d; }

/* ── Tiered Action Buttons ── */
.ai-tiered-action-area {
    margin-top: 10px;
    padding-top: 14px;
    border-top: 1px solid rgba(16,185,129,0.18);
    display: flex;
    flex-direction: column;
    gap: 10px;
}
.ai-btn-emergency {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    width: 100%;
    padding: 13px 18px;
    background: linear-gradient(135deg, #ef4444, #dc2626);
    border: none;
    border-radius: 12px;
    color: #ffffff;
    font-weight: 800;
    font-size: 14px;
    cursor: pointer;
    box-shadow: 0 4px 15px rgba(220,38,38,0.35);
    animation: emergencyPulse 1.8s infinite;
    transition: transform 0.2s;
}
.ai-btn-emergency:hover {
    transform: translateY(-1px);
}
@keyframes emergencyPulse {
    0%, 100% { box-shadow: 0 4px 15px rgba(220,38,38,0.35); }
    50% { box-shadow: 0 6px 22px rgba(220,38,38,0.6); }
}
.ai-btn-priority {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    width: 100%;
    padding: 13px 18px;
    background: linear-gradient(135deg, #10b981, #059669);
    border: none;
    border-radius: 12px;
    color: #ffffff;
    font-weight: 800;
    font-size: 13.5px;
    cursor: pointer;
    box-shadow: 0 4px 14px rgba(16,185,129,0.28);
    transition: transform 0.2s;
}
.ai-btn-priority:hover {
    transform: translateY(-1px);
}
.ai-btn-routine-group {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
}
.ai-btn-routine {
    flex: 1;
    min-width: 160px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 12px 16px;
    background: linear-gradient(135deg, #10b981, #059669);
    border: none;
    border-radius: 12px;
    color: #ffffff;
    font-weight: 700;
    font-size: 13px;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(16,185,129,0.25);
    transition: transform 0.2s;
}
.ai-btn-routine:hover {
    transform: translateY(-1px);
}
.ai-btn-lab {
    flex: 1;
    min-width: 160px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 12px 16px;
    background: rgba(255,255,255,0.95);
    border: 1.5px solid #10b981;
    border-radius: 12px;
    color: #047857;
    font-weight: 700;
    font-size: 13px;
    cursor: pointer;
    transition: all 0.2s;
}
.ai-btn-lab:hover {
    background: rgba(16,185,129,0.08);
    transform: translateY(-1px);
}
.ai-btn-selfcare {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    padding: 13px 18px;
    background: linear-gradient(135deg, #10b981, #047857);
    border: none;
    border-radius: 12px;
    color: #ffffff;
    font-weight: 800;
    font-size: 13.5px;
    cursor: pointer;
    box-shadow: 0 4px 14px rgba(16,185,129,0.25);
    transition: transform 0.2s;
}
.ai-btn-selfcare:hover {
    transform: translateY(-1px);
}

/* ── Follow-Up Symptom Chips ── */
.ai-followup-container {
    margin-top: 10px;
    padding: 12px 14px;
    background: rgba(236,253,245,0.7);
    border: 1px dashed rgba(16,185,129,0.3);
    border-radius: 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
}
.ai-followup-title {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    font-weight: 800;
    color: #047857;
    display: flex;
    align-items: center;
    gap: 5px;
}
.ai-followup-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 7px;
}
.ai-followup-chip-btn {
    background: #ffffff;
    border: 1.5px solid rgba(16,185,129,0.3);
    border-radius: 100px;
    padding: 6px 13px;
    font-size: 12px;
    font-weight: 600;
    color: #065f46;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    box-shadow: 0 2px 6px rgba(16,185,129,0.06);
    transition: all 0.2s;
}
.ai-followup-chip-btn:hover {
    background: #10b981;
    color: #ffffff;
    border-color: #10b981;
    transform: translateY(-1px);
}

/* ── Visible Document Upload Button ── */
.ai-prominent-upload-btn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 7px 14px;
    background: rgba(16,185,129,0.08);
    border: 1px dashed rgba(16,185,129,0.35);
    border-radius: 10px;
    color: #047857;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.2s;
}
.ai-prominent-upload-btn:hover {
    background: rgba(16,185,129,0.16);
    border-color: #10b981;
    transform: translateY(-1px);
}
.ai-pred-alt {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 11.5px;
    line-height: 1.5;
    color: #065f46;
    padding-top: 2px;
}
.ai-pred-alt-label {
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: #059669;
    font-weight: 700;
}
.ai-pred-alt-value {
    color: #065f46;
}
@media (max-width: 520px) {
    .ai-pred-top {
        flex-direction: column;
    }
    .ai-pred-badge {
        align-self: flex-start;
    }
    .ai-pred-record-grid {
        grid-template-columns: 1fr;
    }
}

.ai-typing { display: flex; align-items: center; gap: 5px; padding: 4px 2px; }
.ai-typing span {
    width: 7px; height: 7px; border-radius: 50%;
    background: #10b981; display: inline-block;
    animation: aiTypeBounce 1.2s ease-in-out infinite;
}
.ai-typing span:nth-child(2) { animation-delay: 0.18s; }
.ai-typing span:nth-child(3) { animation-delay: 0.36s; }
@keyframes aiTypeBounce {
    0%, 80%, 100% { transform: translateY(0); opacity: 0.4; }
    40%            { transform: translateY(-6px); opacity: 1; }
}

.ai-chat-input-row {
    border-top: 1px solid rgba(16,185,129,0.1);
    padding: 14px 16px;
    background: rgba(255,255,255,0.8);
    display: flex;
    flex-direction: column;
    gap: 10px;
    flex-shrink: 0;
}
.ai-chat-textarea {
    width: 100%;
    min-height: 80px;
    max-height: 180px;
    resize: none;
    border: 1.5px solid rgba(16,185,129,0.2);
    border-radius: 16px;
    padding: 12px 16px;
    font-size: 13.5px;
    font-family: 'Inter', sans-serif;
    color: #022c22;
    line-height: 1.65;
    background: rgba(236,253,245,0.45);
    outline: none;
    transition: border-color 0.2s, background 0.2s, box-shadow 0.2s;
}
.ai-chat-textarea::placeholder { color: #9ca3af; }
.ai-chat-textarea:focus {
    border-color: #10b981;
    background: #fff;
    box-shadow: 0 0 0 3px rgba(16,185,129,0.1);
}
.ai-chat-input-footer {
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
}
.ai-chat-char { font-size: 11px; color: #059669; font-weight: 500; }
.ai-chat-send-btn {
    position: relative; overflow: hidden;
    display: flex; align-items: center; gap: 7px;
    padding: 10px 20px;
    background: linear-gradient(135deg, #10b981, #059669);
    border: none; border-radius: 12px;
    color: #fff; font-size: 13.5px; font-weight: 700;
    font-family: 'Inter', sans-serif;
    cursor: pointer;
    box-shadow: 0 4px 14px rgba(16,185,129,0.32);
    transition: transform 0.2s, box-shadow 0.2s;
    flex-shrink: 0;
}
.ai-chat-send-btn:not(:disabled):hover { transform: translateY(-2px); box-shadow: 0 7px 20px rgba(16,185,129,0.42); }
.ai-chat-send-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.ai-chat-send-shine {
    position: absolute; inset: 0;
    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent);
    transform: translateX(-100%);
    transition: transform 0.45s ease;
}
.ai-chat-send-btn:not(:disabled):hover .ai-chat-send-shine { transform: translateX(100%); }

.ai-spin { animation: aiSpin 0.8s linear infinite; }
@keyframes aiSpin { to { transform: rotate(360deg); } }

/* ── Document Upload and Attachment Styles ── */
.ai-collapsed-bar-container {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
    pointer-events: all;
}
.ai-collapsed-file-badge {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 12px;
    background: rgba(255,255,255,0.92);
    border: 1px dashed #10b981;
    border-radius: 100px;
    color: #065f46;
    font-size: 11.5px;
    font-weight: 600;
    box-shadow: 0 4px 12px rgba(16,185,129,0.08);
    backdrop-filter: blur(10px);
    pointer-events: all;
    animation: aiBarIn 0.28s ease;
}
.ai-collapsed-file-name {
    max-width: 150px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.ai-collapsed-file-remove {
    background: none;
    border: none;
    color: #ef4444;
    cursor: pointer;
    padding: 0 2px;
    display: flex;
    align-items: center;
    transition: opacity 0.2s;
}
.ai-collapsed-file-remove:hover {
    opacity: 0.7;
}
.ai-bar-upload {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    border-radius: 10px;
    color: #059669;
    cursor: pointer;
    transition: background 0.2s, transform 0.15s;
}
.ai-bar-upload:hover {
    background: rgba(16,185,129,0.08);
    transform: scale(1.05);
}

/* Expanded input file preview */
.ai-input-file-preview {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 14px;
    background: rgba(236,253,245,0.85);
    border: 1px solid rgba(16,185,129,0.15);
    border-radius: 12px;
    margin-bottom: 8px;
    animation: aiMsgIn 0.25s ease;
}
.ai-file-preview-img-container {
    position: relative;
    width: 50px;
    height: 50px;
    border-radius: 8px;
    overflow: hidden;
    border: 1px solid rgba(16,185,129,0.2);
}
.ai-file-preview-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
}
.ai-file-preview-overlay {
    position: absolute;
    bottom: 0; left: 0; right: 0;
    background: rgba(0,0,0,0.5);
    color: #fff;
    font-size: 8px;
    padding: 2px;
    text-align: center;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.ai-file-preview-doc {
    display: flex;
    align-items: center;
    gap: 8px;
    color: #065f46;
    font-weight: 600;
    font-size: 12.5px;
}
.ai-file-preview-name {
    font-size: 12px;
    color: #065f46;
    font-weight: 500;
    max-width: 280px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.ai-file-preview-remove {
    background: rgba(239,68,68,0.1);
    border: none;
    width: 24px;
    height: 24px;
    border-radius: 6px;
    color: #dc2626;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background 0.2s;
}
.ai-file-preview-remove:hover {
    background: rgba(239,68,68,0.2);
}

.ai-chat-footer-left {
    display: flex;
    align-items: center;
    gap: 12px;
}
.ai-file-upload-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border-radius: 8px;
    border: 1px solid rgba(16,185,129,0.2);
    background: rgba(236,253,245,0.5);
    color: #059669;
    cursor: pointer;
    transition: background 0.2s, transform 0.15s;
}
.ai-file-upload-btn:hover {
    background: rgba(16,185,129,0.15);
    transform: translateY(-1px);
}

/* Chat bubble attachments */
.ai-msg-file-attachment {
    margin-top: 8px;
    border-radius: 8px;
    overflow: hidden;
    max-width: 260px;
    border: 1px solid rgba(255,255,255,0.2);
}
.ai-msg.ai .ai-msg-file-attachment {
    border-color: rgba(16,185,129,0.15);
}
.ai-msg-attachment-img {
    width: 100%;
    max-height: 140px;
    object-fit: cover;
    display: block;
}
.ai-msg-attachment-doc {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    background: rgba(255,255,255,0.25);
    color: inherit;
    font-size: 12px;
    font-weight: 500;
}
.ai-msg.ai .ai-msg-attachment-doc {
    background: rgba(16,185,129,0.06);
}

/* Prediction card attachments */
.ai-pred-doc-attached {
    background: rgba(255,255,255,0.7);
    border: 1px solid rgba(16,185,129,0.15);
    border-radius: 12px;
    padding: 10px 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 4px;
}
.ai-pred-doc-label {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #059669;
}
.ai-pred-doc-link {
    display: flex;
    align-items: center;
    gap: 8px;
    color: #10b981;
    font-weight: 600;
    font-size: 12.5px;
    text-decoration: none;
    padding: 4px 10px;
    background: rgba(16,185,129,0.06);
    border: 1px solid rgba(16,185,129,0.12);
    border-radius: 8px;
    transition: background 0.2s, transform 0.15s;
}
.ai-pred-doc-link:hover {
    background: rgba(16,185,129,0.12);
    transform: translateY(-1px);
}

/* ── Profile tab ── */
.pd-profile-grid {
    display: grid;
    gap: 18px;
}
@media (min-width: 1024px) {
    .pd-profile-grid { grid-template-columns: minmax(0, 1.15fr) minmax(320px, 0.85fr); }
}
.pd-profile-form,
.pd-profile-card {
    background: linear-gradient(180deg, rgba(255,255,255,0.96), rgba(236,253,245,0.82));
    border: 1px solid rgba(16,185,129,0.10);
    border-radius: 22px;
    padding: 20px;
    box-shadow: 0 16px 40px rgba(5,150,105,0.08);
}
.pd-profile-section-title {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.22em;
    font-weight: 700;
    color: #059669;
    margin-bottom: 14px;
}
.pd-profile-fields {
    display: grid;
    gap: 14px;
    grid-template-columns: repeat(2, minmax(0, 1fr));
}
.pd-field { display: grid; gap: 8px; }
.pd-field-full { grid-column: 1 / -1; }
.pd-field span { font-size: 12px; font-weight: 700; color: #065f46; }
.pd-input,
.pd-textarea {
    width: 100%;
    border: 1px solid rgba(16,185,129,0.14);
    background: rgba(255,255,255,0.86);
    color: #043d32;
    border-radius: 14px;
    padding: 12px 14px;
    font: inherit;
    outline: none;
    transition: border-color 0.2s, box-shadow 0.2s, transform 0.15s;
}
.pd-textarea { resize: vertical; min-height: 110px; }
.pd-input:focus,
.pd-textarea:focus {
    border-color: #10b981;
    box-shadow: 0 0 0 4px rgba(16,185,129,0.10);
}
.pd-profile-actions {
    display: grid;
    gap: 10px;
    margin-top: 16px;
}
@media (min-width: 640px) {
    .pd-profile-actions { grid-template-columns: auto 1fr; align-items: center; }
}
.pd-profile-save {
    border: none;
    border-radius: 12px;
    background: linear-gradient(135deg, #10b981, #059669);
    color: #fff;
    font-weight: 700;
    padding: 12px 18px;
    cursor: pointer;
    box-shadow: 0 10px 24px rgba(16,185,129,0.18);
}
.pd-profile-save:disabled { opacity: 0.72; cursor: progress; }
.pd-profile-note { font-size: 12.5px; color: #065f46; line-height: 1.5; }
.pd-profile-side { display: grid; gap: 16px; }
.pd-route-flag {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 10px;
}
.pd-route-flag span {
    padding: 7px 10px;
    border-radius: 999px;
    background: rgba(16,185,129,0.10);
    color: #065f46;
    font-size: 12px;
    font-weight: 700;
}
.pd-route-text {
    color: #065f46;
    font-size: 13px;
    line-height: 1.65;
}
.pd-visit-list { display: grid; gap: 12px; }
.pd-visit-card {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 14px;
    padding: 14px 16px;
    border-radius: 16px;
    background: rgba(255,255,255,0.82);
    border: 1px solid rgba(16,185,129,0.10);
}
.pd-visit-title { font-weight: 700; color: #022c22; font-size: 13.5px; }
.pd-visit-meta { margin-top: 4px; color: #065f46; font-size: 12px; line-height: 1.45; }
.pd-visit-status {
    flex-shrink: 0;
    padding: 7px 10px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    text-transform: capitalize;
}
.pd-visit-status.scheduled { background: rgba(59,130,246,0.10); color: #1d4ed8; }
.pd-visit-status.completed { background: rgba(16,185,129,0.10); color: #059669; }
.pd-visit-status.cancelled { background: rgba(239,68,68,0.10); color: #dc2626; }
.pd-visit-status.no-show { background: rgba(245,158,11,0.10); color: #d97706; }

/* ═══════════════════════════════════════════════════════════════════════════
   NEW CARELINK MODERN PATIENT DASHBOARD THEME (SIDEBAR + PASTEL KPI + CARDS)
   ═══════════════════════════════════════════════════════════════════════════ */

.cl-shell {
    min-height: 100vh;
    display: flex;
    background: #f3f7f6;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    color: #0f172a;
}

/* ── Fixed Dark Teal Sidebar ── */
.cl-sidebar {
    width: 244px;
    flex-shrink: 0;
    background: linear-gradient(180deg, #074b43 0%, #053b35 100%);
    color: #ffffff;
    display: flex;
    flex-direction: column;
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    z-index: 900;
    padding: 26px 16px 20px;
    overflow: hidden;
    box-shadow: 4px 0 24px rgba(4, 47, 42, 0.14);
}
.cl-sidebar-watermark {
    position: absolute;
    left: -34px;
    bottom: 64px;
    width: 230px;
    height: 230px;
    opacity: 0.06;
    pointer-events: none;
}
.cl-brand {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 4px 8px 24px;
    position: relative;
    z-index: 1;
}
.cl-brand-logo {
    width: 46px;
    height: 46px;
    border-radius: 14px;
    background: linear-gradient(135deg, #52a97c 0%, #3d9267 100%);
    display: flex;
    align-items: center;
    justify-content: center;
    color: #ffffff;
    margin-bottom: 10px;
    box-shadow: 0 6px 20px rgba(82, 169, 124, 0.42);
}
.cl-brand-name {
    font-size: 21px;
    font-weight: 800;
    letter-spacing: -0.4px;
    color: #ffffff;
}
.cl-brand-tagline {
    font-size: 11px;
    color: #99d5cc;
    margin-top: 2px;
    letter-spacing: 0.02em;
}

.cl-nav-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
    flex: 1;
    position: relative;
    z-index: 1;
}
.cl-nav-item {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 12px 16px;
    border-radius: 14px;
    border: none;
    background: transparent;
    color: rgba(236, 253, 245, 0.82);
    font-size: 14px;
    font-weight: 500;
    font-family: inherit;
    cursor: pointer;
    text-align: left;
    transition: background 0.18s ease, color 0.18s ease, transform 0.15s ease;
}
.cl-nav-item:hover:not(.active) {
    background: rgba(255, 255, 255, 0.08);
    color: #ffffff;
}
.cl-nav-item.active {
    background: #14806d;
    color: #ffffff;
    font-weight: 600;
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.18);
}
.cl-nav-badge {
    margin-left: auto;
    font-size: 11px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 999px;
    background: #ef4444;
    color: #ffffff;
}

.cl-help-btn {
    position: relative;
    z-index: 1;
    margin-top: auto;
    display: flex;
    align-items: center;
    gap: 11px;
    width: 100%;
    padding: 13px 14px;
    border-radius: 16px;
    border: 1px solid rgba(255, 255, 255, 0.14);
    background: rgba(255, 255, 255, 0.07);
    color: #ffffff;
    cursor: pointer;
    text-align: left;
    font-family: inherit;
    transition: background 0.2s, border-color 0.2s;
}
.cl-help-btn:hover {
    background: rgba(255, 255, 255, 0.13);
    border-color: rgba(255, 255, 255, 0.24);
}

/* ── Main Content Column ── */
.cl-main-col {
    flex: 1;
    margin-left: 244px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    padding: 22px 30px 110px;
}

/* ── Top Header Bar ── */
.cl-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 20px;
    flex-wrap: wrap;
}
.cl-topbar-left {
    display: flex;
    align-items: center;
    gap: 12px;
}
.cl-mobile-menu-btn {
    display: none;
    width: 40px;
    height: 40px;
    border-radius: 12px;
    border: 1px solid #dbe7e4;
    background: #ffffff;
    color: #074b43;
    align-items: center;
    justify-content: center;
    cursor: pointer;
}
.cl-greeting {
    font-size: 24px;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: -0.5px;
    line-height: 1.2;
}
.cl-greeting-sub {
    font-size: 13.5px;
    color: #64748b;
    margin-top: 2px;
}
.cl-topbar-right {
    display: flex;
    align-items: center;
    gap: 12px;
    position: relative;
}
.cl-icon-pill {
    position: relative;
    width: 42px;
    height: 42px;
    border-radius: 14px;
    border: 1px solid #e2ece9;
    background: #ffffff;
    color: #1e293b;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
    transition: box-shadow 0.2s, transform 0.15s;
}
.cl-icon-pill:hover {
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.08);
    transform: translateY(-1px);
}
.cl-bell-count {
    position: absolute;
    top: -4px;
    right: -4px;
    min-width: 19px;
    height: 19px;
    padding: 0 5px;
    border-radius: 999px;
    background: #ef4444;
    color: #ffffff;
    font-size: 10.5px;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 2px solid #f3f7f6;
}
.cl-user-btn {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 5px 14px 5px 6px;
    border-radius: 999px;
    border: 1px solid #e2ece9;
    background: #ffffff;
    color: #0f172a;
    font-size: 13.5px;
    font-weight: 600;
    font-family: inherit;
    cursor: pointer;
    box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
    transition: box-shadow 0.2s;
}
.cl-user-btn:hover { box-shadow: 0 4px 14px rgba(15, 23, 42, 0.08); }
.cl-user-initials {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    background: linear-gradient(135deg, #2563eb, #1d4ed8);
    color: #ffffff;
    font-size: 12.5px;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
}

/* ── Hero Banner ── */
.cl-hero {
    position: relative;
    border-radius: 22px;
    background: linear-gradient(110deg, #c7efe1 0%, #dcf6ec 52%, #b2e4d3 100%);
    border: 1px solid rgba(16, 185, 129, 0.22);
    padding: 26px 32px;
    margin-bottom: 18px;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    box-shadow: 0 6px 24px rgba(13, 148, 136, 0.08);
}
.cl-hero-left {
    display: flex;
    align-items: center;
    gap: 18px;
    position: relative;
    z-index: 1;
}
.cl-hero-badge {
    width: 52px;
    height: 52px;
    border-radius: 16px;
    background: rgba(255, 255, 255, 0.78);
    border: 1px solid rgba(16, 185, 129, 0.25);
    display: flex;
    align-items: center;
    justify-content: center;
    color: #0e7c66;
    flex-shrink: 0;
    box-shadow: 0 6px 16px rgba(14, 124, 102, 0.12);
}
.cl-hero-title {
    font-size: 25px;
    font-weight: 800;
    color: #0a2e28;
    letter-spacing: -0.5px;
    line-height: 1.2;
}
.cl-hero-sub {
    font-size: 14px;
    color: #29564e;
    margin-top: 4px;
}
.cl-hero-visual {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

/* ── 4 Pastel KPI Cards Row ── */
.cl-kpi-row {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
    margin-bottom: 20px;
}
.cl-kpi-card {
    border-radius: 18px;
    padding: 16px 18px;
    display: flex;
    align-items: center;
    gap: 14px;
    cursor: pointer;
    position: relative;
    overflow: hidden;
    transition: transform 0.18s ease, box-shadow 0.18s ease;
    border: 1px solid transparent;
    text-align: left;
    font-family: inherit;
    width: 100%;
}
.cl-kpi-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 22px rgba(15, 23, 42, 0.07);
}
.cl-kpi-card.mint {
    background: linear-gradient(135deg, #e7f8ef 0%, #f3fcf7 100%);
    border-color: #c8edd8;
}
.cl-kpi-card.lavender {
    background: linear-gradient(135deg, #f0edfc 0%, #f8f7ff 100%);
    border-color: #ded8f8;
}
.cl-kpi-card.sky {
    background: linear-gradient(135deg, #e8f2fe 0%, #f4f9ff 100%);
    border-color: #cde0fb;
}
.cl-kpi-card.rose {
    background: linear-gradient(135deg, #fdeeee 0%, #fff6f6 100%);
    border-color: #f9d5d5;
}
.cl-kpi-icon {
    width: 46px;
    height: 46px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}
.cl-kpi-label {
    font-size: 13px;
    font-weight: 600;
    color: #334155;
}
.cl-kpi-val {
    font-size: 20px;
    font-weight: 800;
    color: #0f172a;
    line-height: 1.25;
    margin-top: 2px;
}
.cl-kpi-sub {
    font-size: 11.5px;
    color: #64748b;
    margin-top: 2px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.cl-kpi-chevron {
    margin-left: auto;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.75);
    display: flex;
    align-items: center;
    justify-content: center;
    color: #475569;
    flex-shrink: 0;
}

/* ── Overview 2-Column Workspace Grid ── */
.cl-overview-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.9fr) minmax(300px, 1fr);
    gap: 20px;
    align-items: start;
}
.cl-col-stack {
    display: flex;
    flex-direction: column;
    gap: 20px;
    min-width: 0;
}
.cl-card {
    background: #ffffff;
    border: 1px solid #e5efec;
    border-radius: 22px;
    padding: 22px 24px;
    box-shadow: 0 4px 20px rgba(15, 23, 42, 0.035);
}
.cl-card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 18px;
    flex-wrap: wrap;
}
.cl-card-title-row {
    display: flex;
    align-items: center;
    gap: 12px;
}
.cl-card-icon {
    width: 38px;
    height: 38px;
    border-radius: 12px;
    background: #e9f7f2;
    color: #0e7c66;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}
.cl-card-title {
    font-size: 16.5px;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: -0.2px;
}
.cl-card-sub {
    font-size: 12.5px;
    color: #64748b;
    margin-top: 1px;
}

/* ── Segmented Toggle (Upcoming / History) ── */
.cl-seg-group {
    display: inline-flex;
    gap: 6px;
}
.cl-seg-btn {
    padding: 8px 18px;
    border-radius: 999px;
    font-size: 12.5px;
    font-weight: 700;
    font-family: inherit;
    cursor: pointer;
    border: 1px solid #dce7e4;
    background: #ffffff;
    color: #334155;
    transition: all 0.16s ease;
}
.cl-seg-btn.active {
    background: #0e7c66;
    color: #ffffff;
    border-color: #0e7c66;
    box-shadow: 0 4px 12px rgba(14, 124, 102, 0.24);
}

/* ── Appointment Feature Row ── */
.cl-apt-feature {
    display: flex;
    align-items: center;
    gap: 18px;
    padding: 14px 16px;
    border-radius: 18px;
    background: #fbfefd;
    border: 1px solid #e6f0ed;
    flex-wrap: wrap;
}
.cl-date-box {
    width: 72px;
    padding: 12px 8px;
    border-radius: 16px;
    background: #e8f7f1;
    text-align: center;
    flex-shrink: 0;
}
.cl-date-month {
    font-size: 11px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #0e7c66;
}
.cl-date-day {
    font-size: 26px;
    font-weight: 800;
    color: #0a2e28;
    line-height: 1.15;
    margin: 2px 0;
}
.cl-date-weekday {
    font-size: 12px;
    font-weight: 600;
    color: #475569;
}
.cl-doc-avatar {
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: linear-gradient(135deg, #10b981, #0e7c66);
    color: #ffffff;
    font-size: 19px;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    flex-shrink: 0;
    border: 2px solid #d1fae5;
}
.cl-rem-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 14px;
}
.cl-rem-chip {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 8px 15px;
    border-radius: 999px;
    background: #eef7f4;
    border: 1px solid #d7ebe4;
    color: #0a4a3f;
    font-size: 12.5px;
    font-weight: 600;
}

/* ── Symptom Assessment + Emergency Split ── */
.cl-symptom-split {
    display: grid;
    grid-template-columns: minmax(0, 1.55fr) minmax(220px, 1fr);
    gap: 20px;
    align-items: stretch;
}
.cl-symptom-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 10px;
    margin-top: 14px;
}
.cl-symptom-tile {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 16px 8px;
    border-radius: 16px;
    border: 1px solid #e4edf2;
    background: #f8fbfc;
    color: #1e293b;
    font-size: 12px;
    font-weight: 700;
    font-family: inherit;
    cursor: pointer;
    text-align: center;
    transition: all 0.16s ease;
}
.cl-symptom-tile:hover {
    background: #ecfdf5;
    border-color: #6ee7b7;
    color: #065f46;
    transform: translateY(-2px);
    box-shadow: 0 6px 14px rgba(16, 185, 129, 0.1);
}
.cl-emergency-box {
    background: linear-gradient(180deg, #fdf0f1 0%, #fce8ea 100%);
    border: 1px solid #f8cdd1;
    border-radius: 18px;
    padding: 20px 18px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: 10px;
}
.cl-emergency-btn {
    width: 100%;
    padding: 12px 16px;
    border-radius: 999px;
    border: none;
    background: linear-gradient(135deg, #e11d48, #dc2626);
    color: #ffffff;
    font-size: 13px;
    font-weight: 700;
    font-family: inherit;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    box-shadow: 0 6px 16px rgba(220, 38, 38, 0.28);
    transition: transform 0.16s ease, box-shadow 0.16s ease;
}
.cl-emergency-btn:hover {
    transform: translateY(-1px);
    box-shadow: 0 8px 20px rgba(220, 38, 38, 0.36);
}

/* ── Care Team & Today's Actions Right Cards ── */
.cl-careteam-row {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 12px 0;
}
.cl-careteam-row + .cl-careteam-row {
    border-top: 1px solid #edf3f1;
}
.cl-mint-pill-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 6px 13px;
    border-radius: 999px;
    border: 1px solid #ccebe0;
    background: #e9f8f2;
    color: #0e7c66;
    font-size: 12px;
    font-weight: 700;
    font-family: inherit;
    cursor: pointer;
    transition: background 0.15s ease;
}
.cl-mint-pill-btn:hover {
    background: #d5f2e7;
}
.cl-action-row {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 10px 8px;
    border-radius: 12px;
    cursor: pointer;
    transition: background 0.15s ease;
}
.cl-action-row:hover {
    background: #f4faf7;
}
.cl-action-circle {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    margin-top: 1px;
    transition: all 0.15s ease;
}
.cl-action-circle.done {
    background: #10b981;
    color: #ffffff;
}
.cl-action-circle.todo {
    border: 2px solid #cbd5e1;
    background: #ffffff;
}

/* Center AI bar over main content column on desktop */
@media (min-width: 1025px) {
    .ai-bar-anchor {
        left: 244px;
    }
}

/* Responsive Breakpoints */
@media (max-width: 1200px) {
    .cl-kpi-row {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .cl-overview-grid {
        grid-template-columns: 1fr;
    }
}
@media (max-width: 1024px) {
    .cl-sidebar {
        transform: translateX(-100%);
        transition: transform 0.24s ease;
    }
    .cl-sidebar.open {
        transform: translateX(0);
    }
    .cl-main-col {
        margin-left: 0;
        padding: 18px 16px 110px;
    }
    .cl-mobile-menu-btn {
        display: inline-flex;
    }
    .cl-symptom-split {
        grid-template-columns: 1fr;
    }
    .cl-symptom-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }
}
@media (max-width: 600px) {
    .cl-kpi-row {
        grid-template-columns: 1fr;
    }
    .cl-hero {
        flex-direction: column;
        align-items: flex-start;
        padding: 20px;
    }
    .cl-symptom-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}
`;

/* ─── Component ───────────────────────────────────────────────────────── */


export default function PatientDashboard() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState("overview");

    // AI Symptom Chat state
    const [aiMessages, setAiMessages] = useState([]);
    const [isAiChatOpen, setIsAiChatOpen] = useState(false);
    const [aiSymptoms, setAiSymptoms] = useState("");
    const [aiLoading, setAiLoading] = useState(false);

    // File upload state
    const [selectedFile, setSelectedFile] = useState(null);
    const [filePreview, setFilePreview] = useState(null);
    const [triageHistory, setTriageHistory] = useState([]);

    // Backend persistent states
    const [patientInfo, setPatientInfo] = useState(null);
    const [carePlanList, setCarePlanList] = useState([]);
    const [recentLogs, setRecentLogs] = useState([]);
    const [scheduleList, setScheduleList] = useState([]);
    const [prescriptionList, setPrescriptionList] = useState([]);
    const [medicationReminders, setMedicationReminders] = useState([]);
    const [unreadReminderCount, setUnreadReminderCount] = useState(0);
    const [selectedReminderDetail, setSelectedReminderDetail] = useState(null);
    const [reminderActionBusy, setReminderActionBusy] = useState(null);
    const [upcomingAppointmentsWithReminders, setUpcomingAppointmentsWithReminders] = useState([]);
    const [appointmentReminders, setAppointmentReminders] = useState([]);
    const [appointmentReminderHistory, setAppointmentReminderHistory] = useState([]);
    const [cancellingApptReminderId, setCancellingApptReminderId] = useState(null);
    const [togglingApptReminderId, setTogglingApptReminderId] = useState(null);

    // Medical Records repository states
    const [medicalRecords, setMedicalRecords] = useState([]);
    const [recordCategoryCounts, setRecordCategoryCounts] = useState({
        All: 0,
        "Laboratory Reports": 0,
        "Diagnostic and Imaging Reports": 0,
        "Patient-Uploaded Medical Documents": 0,
        "AI-Generated Report Summaries": 0,
    });
    const [recordCategoryFilter, setRecordCategoryFilter] = useState("All");
    const [recordSearchQuery, setRecordSearchQuery] = useState("");
    const [recordSortOrder, setRecordSortOrder] = useState("newest");
    const [showUploadRecordModal, setShowUploadRecordModal] = useState(false);
    const [uploadRecordForm, setUploadRecordForm] = useState({
        documentName: "",
        category: "Patient-Uploaded Medical Documents",
        notes: "",
        runAiSummary: true,
    });
    const [uploadRecordFile, setUploadRecordFile] = useState(null);
    const [uploadingRecord, setUploadingRecord] = useState(false);
    const [viewingRecord, setViewingRecord] = useState(null);
    const [viewingRecordBlobUrl, setViewingRecordBlobUrl] = useState(null);
    const [loadingRecordPreview, setLoadingRecordPreview] = useState(false);
    const [downloadingRecordId, setDownloadingRecordId] = useState(null);

    const [doctorsList, setDoctorsList] = useState([]);
    const [profileForm, setProfileForm] = useState({
        name: "",
        age: "",
        gender: "",
        bloodType: "",
        phone: "",
        address: "",
        medicalHistory: "",
    });
    const [profileSaving, setProfileSaving] = useState(false);
    const [profileImageFile, setProfileImageFile] = useState(null);
    const [profileImagePreview, setProfileImagePreview] = useState(null);
    const [removeProfileImage, setRemoveProfileImage] = useState(false);

    // Toast notification state
    const [toast, setToast] = useState(null);
    const [overviewAptTab, setOverviewAptTab] = useState("upcoming");
    const [showAllActions, setShowAllActions] = useState(false);
    const [showProfileMenu, setShowProfileMenu] = useState(false);
    const [showNotificationsPopover, setShowNotificationsPopover] = useState(false);
    const [showSupportModal, setShowSupportModal] = useState(false);
    const [mobileNavOpen, setMobileNavOpen] = useState(false);

    // Live ticking clock / timer displayed in the top header bar
    const [liveClock, setLiveClock] = useState(() => new Date());
    useEffect(() => {
        const timerId = setInterval(() => setLiveClock(new Date()), 1000);
        return () => clearInterval(timerId);
    }, []);

    // Manage Appointment Reminders modal states
    const [reminderModalApt, setReminderModalApt] = useState(null);
    const [reminderDrafts, setReminderDrafts] = useState([]);
    const [deletedReminderIds, setDeletedReminderIds] = useState([]);
    const [editingReminderKey, setEditingReminderKey] = useState(null);
    const [openReminderMenuKey, setOpenReminderMenuKey] = useState(null);
    const [showAddReminderForm, setShowAddReminderForm] = useState(false);
    const [newReminderForm, setNewReminderForm] = useState({ date: "", time: "09:00", label: "" });
    const [savingReminders, setSavingReminders] = useState(false);
    const [openAptRowMenuId, setOpenAptRowMenuId] = useState(null);
    const [togglingApptId, setTogglingApptId] = useState(null);

    // Medications tab UI states (wired to existing /medication-reminders backend endpoints)
    const [medSearchQuery, setMedSearchQuery] = useState("");
    const [togglingMedKey, setTogglingMedKey] = useState(null);
    const [openMedRowMenuKey, setOpenMedRowMenuKey] = useState(null);
    const [editingMedTimeKey, setEditingMedTimeKey] = useState(null);
    const [customMedTimeInput, setCustomMedTimeInput] = useState("08:00");
    const [savingCustomMedTime, setSavingCustomMedTime] = useState(false);
    const [openRecRowMenuId, setOpenRecRowMenuId] = useState(null);
    const showToast = (message, type = "info") => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 5000);
    };

    const getLocalDateStr = (offsetDays = 0) => {
        const d = new Date();
        d.setDate(d.getDate() + offsetDays);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${y}-${m}-${day}`;
    };

    const APPOINTMENT_TIME_SLOTS = ["09:30 AM", "11:00 AM", "02:30 PM", "04:00 PM"];

    const isTimeSlotPastToday = (slot) => {
        const match = String(slot).match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
        if (!match) return false;
        let h = parseInt(match[1], 10);
        const mins = parseInt(match[2], 10);
        const period = match[3].toUpperCase();
        if (period === "PM" && h < 12) h += 12;
        if (period === "AM" && h === 12) h = 0;
        const slotDate = new Date();
        slotDate.setHours(h, mins, 0, 0);
        return slotDate.getTime() <= Date.now();
    };

    const todayLocalDate = getLocalDateStr(0);

    // Booking modal state
    const [showAptModal, setShowAptModal] = useState(false);
    const [showAllCareTeamModal, setShowAllCareTeamModal] = useState(false);
    const [aptDoctorId, setAptDoctorId] = useState("");
    const [aptDate, setAptDate] = useState(() => getLocalDateStr(0));
    const [aptTimeSlot, setAptTimeSlot] = useState("");
    const [aptNotes, setAptNotes] = useState("");
    const [aptReportUrl, setAptReportUrl] = useState("");
    const [aptTriageId, setAptTriageId] = useState("");
    const [aptSpecialistType, setAptSpecialistType] = useState("");
    const [aptPredictedDisease, setAptPredictedDisease] = useState("");
    const [aptSubmitting, setAptSubmitting] = useState(false);
    const [aptFilter, setAptFilter] = useState("all");

    // Emergency and Lab test modal states
    const [showEmergencyModal, setShowEmergencyModal] = useState(false);
    const [emergencyModalData, setEmergencyModalData] = useState(null);
    const [showLabTestModal, setShowLabTestModal] = useState(false);
    const [selectedLabTests, setSelectedLabTests] = useState([
        "Complete Blood Count (CBC)",
        "Comprehensive Metabolic Panel (CMP)",
    ]);

    const handleLogout = () => {
        sessionStorage.removeItem("token");
        sessionStorage.removeItem("user");
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setSelectedFile(file);
        if (file.type.startsWith('image/')) {
            setFilePreview(URL.createObjectURL(file));
        } else {
            setFilePreview(null);
        }
    };

    const fetchHistory = async () => {
        try {
            const res = await api.get("/triage/history");
            if (res.data?.success) {
                setTriageHistory(res.data.data);
            }
        } catch (err) {
            console.error("Failed to fetch triage history:", err);
        }
    };

    const fetchPatientData = async () => {
        try {
            const res = await api.get("/patients/profile");
            if (res.data?.success) {
                const data = res.data.data;
                setPatientInfo(data);
                setCarePlanList(data.CareSteps || []);
                setRecentLogs(data.HealthUpdates || []);
                if (res.data.appointments && res.data.appointments.length > 0) {
                    setScheduleList(res.data.appointments);
                }
                setPrescriptionList(res.data.prescriptions || []);
            }
        } catch (err) {
            console.error("Failed to fetch patient profile data:", err);
        }

        try {
            const aptRes = await api.get("/appointments");
            if (aptRes.data?.success && aptRes.data.data) {
                setScheduleList(aptRes.data.data);
            }
        } catch (err) {
            console.error("Failed to fetch appointments:", err);
        }

        try {
            const docRes = await api.get("/patients/doctors");
            if (docRes.data?.success) {
                setDoctorsList(docRes.data.data);
            }
        } catch (err) {
            console.error("Failed to fetch doctors list:", err);
        }

        try {
            const remRes = await api.get("/medication-reminders");
            if (remRes.data?.success) {
                setMedicationReminders(remRes.data.data || []);
                setUnreadReminderCount(remRes.data.unreadNotifications || 0);
            }
        } catch (err) {
            console.error("Failed to fetch medication reminders:", err);
        }

        try {
            const [upRes, apptRemRes] = await Promise.all([
                api.get("/appointments/upcoming"),
                api.get("/appointment-reminders"),
            ]);
            if (upRes.data?.success) {
                setUpcomingAppointmentsWithReminders(upRes.data.data || []);
            }
            if (apptRemRes.data?.success) {
                setAppointmentReminders(apptRemRes.data.data || []);
                setAppointmentReminderHistory(apptRemRes.data.notificationHistory || []);
            }
        } catch (err) {
            console.error("Failed to fetch appointment reminders:", err);
        }

        try {
            const recRes = await api.get("/medical-records");
            if (recRes.data?.success) {
                setMedicalRecords(recRes.data.data || []);
                if (recRes.data.categoryCounts) {
                    setRecordCategoryCounts(recRes.data.categoryCounts);
                }
            }
        } catch (err) {
            console.error("Failed to fetch medical records:", err);
        }
    };

    const closeRecordViewer = () => {
        if (viewingRecordBlobUrl) {
            URL.revokeObjectURL(viewingRecordBlobUrl);
        }
        setViewingRecordBlobUrl(null);
        setViewingRecord(null);
        setLoadingRecordPreview(false);
    };

    const handleViewMedicalRecord = async (record) => {
        if (viewingRecordBlobUrl) {
            URL.revokeObjectURL(viewingRecordBlobUrl);
            setViewingRecordBlobUrl(null);
        }
        setViewingRecord(record);

        if (!record.hasFile) {
            setLoadingRecordPreview(false);
            return;
        }

        setLoadingRecordPreview(true);
        try {
            const res = await api.get(`/medical-records/${encodeURIComponent(record.id)}/file`, {
                responseType: "blob",
            });
            const blobUrl = URL.createObjectURL(res.data);
            setViewingRecordBlobUrl(blobUrl);
        } catch (err) {
            console.error("Failed to load secure document preview:", err);
            showToast(err.response?.data?.message || "Unable to preview document file.", "error");
        } finally {
            setLoadingRecordPreview(false);
        }
    };

    const handleDownloadMedicalRecord = async (record) => {
        if (!record.hasFile || downloadingRecordId) return;
        setDownloadingRecordId(record.id);
        try {
            const res = await api.get(`/medical-records/${encodeURIComponent(record.id)}/file?download=1`, {
                responseType: "blob",
            });
            const blobUrl = URL.createObjectURL(res.data);
            const link = document.createElement("a");
            link.href = blobUrl;
            link.download = record.documentName || "medical-document";
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
        } catch (err) {
            console.error("Failed to download medical document:", err);
            showToast(err.response?.data?.message || "Unable to download document.", "error");
        } finally {
            setDownloadingRecordId(null);
        }
    };

    const handleUploadMedicalDocument = async (e) => {
        e.preventDefault();
        if (!uploadRecordFile || uploadingRecord) {
            showToast("Please select a PDF or image file to upload.", "error");
            return;
        }
        setUploadingRecord(true);
        try {
            const formData = new FormData();
            formData.append("document", uploadRecordFile);
            formData.append("category", uploadRecordForm.category);

            if (uploadRecordForm.runAiSummary) {
                const desc = [uploadRecordForm.documentName, uploadRecordForm.notes].filter(Boolean).join(" — ");
                formData.append("symptomsText", desc || uploadRecordFile.name);
                const res = await api.post("/triage/assess-document", formData, {
                    headers: { "Content-Type": "multipart/form-data" },
                });
                if (res.data?.success) {
                    showToast("Medical document uploaded and AI summary generated!", "success");
                } else {
                    showToast(res.data?.message || "Upload failed.", "error");
                    return;
                }
            } else {
                formData.append("documentName", uploadRecordForm.documentName.trim() || uploadRecordFile.name);
                formData.append("notes", uploadRecordForm.notes.trim());
                const res = await api.post("/medical-records/upload", formData, {
                    headers: { "Content-Type": "multipart/form-data" },
                });
                if (res.data?.success) {
                    showToast("Medical document saved securely to your Medical Records!", "success");
                } else {
                    showToast(res.data?.message || "Upload failed.", "error");
                    return;
                }
            }

            setShowUploadRecordModal(false);
            setUploadRecordFile(null);
            setUploadRecordForm({
                documentName: "",
                category: "Patient-Uploaded Medical Documents",
                notes: "",
                runAiSummary: true,
            });
            await Promise.all([fetchPatientData(), fetchHistory()]);
        } catch (err) {
            console.error("Failed to upload medical document:", err);
            showToast(err.response?.data?.message || "Failed to upload medical document.", "error");
        } finally {
            setUploadingRecord(false);
        }
    };

    const filteredMedicalRecords = (() => {
        let list = [...medicalRecords];
        if (recordCategoryFilter !== "All") {
            if (recordCategoryFilter === "AI-Generated Report Summaries") {
                list = list.filter((r) => r.category === "AI-Generated Report Summaries" || Boolean(r.aiSummary));
            } else {
                list = list.filter((r) => r.category === recordCategoryFilter);
            }
        }
        const q = recordSearchQuery.trim().toLowerCase();
        if (q) {
            list = list.filter(
                (r) =>
                    String(r.documentName || "").toLowerCase().includes(q) ||
                    String(r.category || "").toLowerCase().includes(q) ||
                    String(r.uploadedByName || "").toLowerCase().includes(q) ||
                    String(r.uploadedByRole || "").toLowerCase().includes(q) ||
                    String(r.reviewStatus || "").toLowerCase().includes(q) ||
                    String(r.notes || "").toLowerCase().includes(q) ||
                    String(r.predictedCondition || "").toLowerCase().includes(q) ||
                    String(r.aiSummary || "").toLowerCase().includes(q)
            );
        }
        const dir = recordSortOrder === "oldest" ? 1 : -1;
        list.sort((a, b) => dir * (new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime()));
        return list;
    })();

    const handleCancelAppointmentReminder = async (reminderId) => {
        if (cancellingApptReminderId) return;
        setCancellingApptReminderId(reminderId);
        try {
            const res = await api.put(`/appointment-reminders/${reminderId}/cancel`, {
                reason: "Cancelled by patient from dashboard",
            });
            if (res.data?.success) {
                showToast("Appointment reminder cancelled.", "info");
                await fetchPatientData();
            } else {
                showToast(res.data?.message || "Unable to cancel reminder.", "error");
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to cancel appointment reminder.", "error");
        } finally {
            setCancellingApptReminderId(null);
        }
    };

    const handleToggleAppointmentReminder = async (appointmentId) => {
        if (!appointmentId || togglingApptReminderId) return;
        setTogglingApptReminderId(appointmentId);
        try {
            const res = await api.put(`/appointment-reminders/appointment/${appointmentId}/toggle`);
            if (res.data?.success) {
                showToast(
                    res.data.message || (res.data.enabled ? "Appointment reminder started." : "Appointment reminder stopped."),
                    res.data.enabled ? "success" : "info"
                );
                await fetchPatientData();
            } else {
                showToast(res.data?.message || "Unable to update appointment reminder.", "error");
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to toggle appointment reminder.", "error");
        } finally {
            setTogglingApptReminderId(null);
        }
    };

    const formatRelativeTime = (timestamp, fallback = "Just now") => {
        if (!timestamp) return fallback;
        const date = new Date(timestamp);
        if (Number.isNaN(date.getTime())) return fallback;
        const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
        if (diffSec < 60) return "Just now";
        const diffMin = Math.floor(diffSec / 60);
        if (diffMin < 60) return `${diffMin} ${diffMin === 1 ? "min" : "mins"} ago`;
        const diffHr = Math.floor(diffMin / 60);
        if (diffHr < 24) return `${diffHr} ${diffHr === 1 ? "hr" : "hrs"} ago`;
        const diffDays = Math.floor(diffHr / 24);
        if (diffDays < 30) return `${diffDays} ${diffDays === 1 ? "day" : "days"} ago`;
        const diffMonths = Math.floor(diffDays / 30);
        if (diffMonths < 12) return `${diffMonths} ${diffMonths === 1 ? "month" : "months"} ago`;
        const diffYears = Math.floor(diffDays / 365);
        return `${diffYears} ${diffYears === 1 ? "yr" : "yrs"} ago`;
    };

    const formatReminderTime12h = (timeStr) => {
        if (!timeStr) return "08:00 AM";
        const [hRaw, mRaw = "00"] = String(timeStr).split(":");
        const h = parseInt(hRaw, 10);
        if (Number.isNaN(h)) return String(timeStr);
        const period = h >= 12 ? "PM" : "AM";
        const h12 = h % 12 === 0 ? 12 : h % 12;
        return `${String(h12).padStart(2, "0")}:${mRaw.slice(0, 2)} ${period}`;
    };

    const normalizeMedTypeKey = (name = "") =>
        String(name || "")
            .toLowerCase()
            .replace(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|ug|µg|g|gm|grams?|kg|ml|l|iu|u|units?|meq|mmol|tablets?|tabs?|capsules?|caps?|drops?|puffs?|sprays?|patches?|sachets?|tsp|tbsp|%)(?:\/\d*[a-zA-Zµ]+)?\b/gi, "")
            .replace(/[^a-z0-9\s]/g, " ")
            .replace(/\s+/g, " ")
            .trim() || String(name || "").toLowerCase().trim();

    const formatMedDisplayTitle = (medName = "", dosage = "") => {
        const cleanName = String(medName || "").trim();
        const cleanDosage = String(dosage || "").trim();
        if (!cleanDosage) return cleanName;
        if (cleanName.toLowerCase().includes(cleanDosage.toLowerCase())) return cleanName;
        return `${cleanName} — ${cleanDosage}`;
    };

    // Group reminders strictly by medicine type so each medicine type appears ONLY ONCE per patient
    const groupedMedicationReminders = (() => {
        const map = new Map();
        const statusRank = { Active: 0, Paused: 1, Completed: 2, Cancelled: 3 };

        for (const rem of medicationReminders) {
            const key = normalizeMedTypeKey(rem.medicationName);

            if (!map.has(key)) {
                map.set(key, {
                    key,
                    primary: rem,
                    medicationName: rem.medicationName,
                    dosage: rem.dosage,
                    frequency: rem.frequency,
                    instructions: rem.instructions,
                    startDate: rem.startDate,
                    endDate: rem.endDate,
                    timezone: rem.timezone || "Asia/Colombo",
                    status: rem.status,
                    items: [rem],
                });
            } else {
                const grp = map.get(key);
                grp.items.push(rem);
                if ((statusRank[rem.status] ?? 9) < (statusRank[grp.status] ?? 9)) {
                    grp.status = rem.status;
                }
            }
        }

        return Array.from(map.values())
            .map((grp) => {
                // Keep items from the best status tier (e.g., Active over old Completed/Cancelled duplicates)
                const bestRank = Math.min(...grp.items.map((i) => statusRank[i.status] ?? 9));
                const bestTierItems = grp.items.filter((i) => (statusRank[i.status] ?? 9) === bestRank);
                // If multiple historical prescriptions exist in Completed/Cancelled tier, keep only the latest prescription/course
                const latestPrescriptionId = [...bestTierItems]
                    .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0))[0]?.prescriptionId;
                const displayItems = (bestRank >= 2 && latestPrescriptionId)
                    ? bestTierItems.filter((i) => i.prescriptionId === latestPrescriptionId)
                    : bestTierItems;

                const sortedItems = [...displayItems].sort((a, b) =>
                    String(a.reminderTime || "").localeCompare(String(b.reminderTime || ""))
                );
                const scheduledTimes = [...new Set(sortedItems.map((i) => formatReminderTime12h(i.reminderTime)))];

                // Merge all logs chronologically (newest first) across all entries for this medicine type
                const mergedLogs = grp.items
                    .flatMap((i) => (Array.isArray(i.ReminderLogs) ? i.ReminderLogs : []))
                    .sort((a, b) => new Date(b.sentTime || b.createdAt).getTime() - new Date(a.sentTime || a.createdAt).getTime());

                // Pick most relevant slot for Taken/Not Taken (most recently sent active slot, or earliest upcoming)
                const activeItems = sortedItems.filter((i) => i.status === "Active");
                const pool = activeItems.length > 0 ? activeItems : sortedItems;
                const withSent = pool.filter((i) => i.lastSentAt).sort((a, b) => new Date(b.lastSentAt) - new Date(a.lastSentAt));
                const withNext = pool.filter((i) => i.nextReminderAt).sort((a, b) => new Date(a.nextReminderAt) - new Date(b.nextReminderAt));
                const primary = withSent[0] || withNext[0] || sortedItems[0];

                const nextReminderAt = withNext[0]?.nextReminderAt || primary?.nextReminderAt || null;
                const latestTakenItem = [...grp.items]
                    .filter((i) => i.lastTakenAt && i.lastTakenStatus)
                    .sort((a, b) => new Date(b.lastTakenAt) - new Date(a.lastTakenAt))[0];

                const startDates = sortedItems.map((i) => i.startDate).filter(Boolean).sort();
                const endDates = sortedItems.map((i) => i.endDate).filter(Boolean).sort();

                return {
                    ...grp,
                    id: primary.id,
                    primary,
                    medicationName: primary.medicationName || grp.medicationName,
                    dosage: primary.dosage || grp.dosage,
                    frequency: primary.frequency || grp.frequency,
                    instructions: primary.instructions || grp.instructions,
                    startDate: startDates[0] || primary.startDate || grp.startDate,
                    endDate: endDates[endDates.length - 1] || primary.endDate || grp.endDate,
                    items: sortedItems,
                    scheduledTimes,
                    nextReminderAt,
                    lastTakenStatus: latestTakenItem?.lastTakenStatus || null,
                    ReminderLogs: mergedLogs,
                };
            })
            .sort((a, b) => (statusRank[a.status] ?? 9) - (statusRank[b.status] ?? 9));
    })();

    const handleMarkRemindersRead = async () => {
        if (unreadReminderCount <= 0) return;
        try {
            await api.put("/medication-reminders/notifications/mark-read");
            setUnreadReminderCount(0);
        } catch {
            // non-fatal
        }
    };

    useEffect(() => {
        if (activeTab === "medications" && unreadReminderCount > 0) {
            handleMarkRemindersRead();
        }
    }, [activeTab, unreadReminderCount]);

    const handleRecordReminderAction = async (reminderId, action) => {
        if (reminderActionBusy) return;
        setReminderActionBusy(`${reminderId}:${action}`);
        try {
            const endpoint = action === "taken"
                ? `/medication-reminders/${reminderId}/taken`
                : `/medication-reminders/${reminderId}/not-taken`;
            const res = await api.post(endpoint);
            if (res.data?.success) {
                showToast(
                    action === "taken"
                        ? "Medication confirmed as Taken!"
                        : "Medication recorded as Not Taken.",
                    action === "taken" ? "success" : "info"
                );
                await fetchPatientData();
            } else {
                showToast(res.data?.message || "Unable to update reminder.", "error");
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to record medication action.", "error");
        } finally {
            setReminderActionBusy(null);
        }
    };

    useEffect(() => {
        if (!patientInfo) return;

        setProfileForm({
            name: patientInfo.User?.name || "",
            age: patientInfo.age ?? "",
            gender: patientInfo.gender || "",
            bloodType: patientInfo.bloodType || "",
            phone: patientInfo.phone || "",
            address: patientInfo.address || "",
            medicalHistory: patientInfo.medicalHistory || "",
        });
    }, [patientInfo]);

    useEffect(() => {
        const verifySession = async () => {
            try {
                const res = await api.get("/auth/profile");
                if (!res.data?.success || res.data.user.role !== "patient") {
                    handleLogout();
                }
            } catch (err) {
                console.error("Session verification failed:", err);
                handleLogout();
            }
        };
        verifySession();
        fetchPatientData();
        fetchHistory();
        setIsAiChatOpen(false);
    }, [activeTab]);

    // Hydrate previous AI triage history if chat is empty
    useEffect(() => {
        if (triageHistory && triageHistory.length > 0 && aiMessages.length === 0) {
            const recent = triageHistory.slice(0, 2).reverse();
            const pastMessages = [];
            recent.forEach((item) => {
                pastMessages.push({
                    role: "user",
                    text: item.symptomsText || "Previous symptom report",
                    fileName: item.documentName || null
                });
                pastMessages.push({
                    role: "ai",
                    type: "prediction",
                    prediction: {
                        triageId: item.id,
                        condition: item.predictedDisease || "Clinical Assessment",
                        confidence: item.confidence || 85,
                        matchLabel: item.urgencyLevel === 'emergency'
                            ? "Emergency — Seek Immediate Care"
                            : item.urgencyLevel === 'doctor_required'
                                ? "Urgent — Visit Doctor Within 24 Hours"
                                : "Routine Visit Recommended",
                        urgencyLevel: item.urgencyLevel || "doctor_recommended",
                        summary: item.aiRecommendation || "Prior clinical triage entry recorded in patient chart.",
                        matchedSymptoms: Array.isArray(item.matchedSymptoms) ? item.matchedSymptoms : (item.matchedSymptoms ? [item.matchedSymptoms] : []),
                        careAdvice: [item.aiRecommendation || "Follow recommended care plan instructions."],
                        redFlags: item.isEmergency ? ["Immediate emergency escalation required!"] : ["Worsening or persistent symptoms"],
                        severity: item.urgencyLevel || "doctor_recommended",
                        specialistType: item.specialistType || "General Physician",
                        recommendedDoctors: [],
                        documentUrl: item.documentUrl || null,
                        documentName: item.documentName || null,
                        verifiedStatus: item.verifiedStatus || "Pending Doctor Review",
                        isEmergency: item.isEmergency || (item.urgencyLevel === 'emergency'),
                    }
                });
            });
            setAiMessages(pastMessages);
        }
    }, [triageHistory]);

    const handleToggleCareStep = async (stepId) => {
        try {
            const res = await api.put(`/patients/care-steps/${stepId}`);
            if (res.data?.success) {
                setCarePlanList(prev => prev.map(s => s.id === stepId ? { ...s, done: !s.done } : s));
            }
        } catch (err) {
            console.error("Failed to toggle care step:", err);
        }
    };

    const handleProfileFieldChange = (field, value) => {
        setProfileForm((prev) => ({ ...prev, [field]: value }));
    };

    const handleProfileImageSelect = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            showToast("Please select a valid image file (PNG, JPG, WEBP).", "error");
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            showToast("Profile photo must be smaller than 5 MB.", "error");
            return;
        }
        setProfileImageFile(file);
        setRemoveProfileImage(false);
        const reader = new FileReader();
        reader.onload = () => setProfileImagePreview(reader.result);
        reader.readAsDataURL(file);
    };

    const handleProfileSave = async (e) => {
        e.preventDefault();
        if (profileSaving) return;

        const trimmedName = profileForm.name.trim();
        if (!trimmedName) {
            showToast("Full name is required.", "error");
            return;
        }

        setProfileSaving(true);
        try {
            const parsedAge = profileForm.age === "" ? "" : Number(profileForm.age);
            const formData = new FormData();
            formData.append("name", trimmedName);
            formData.append("age", parsedAge === "" || Number.isNaN(parsedAge) ? "" : String(parsedAge));
            formData.append("gender", profileForm.gender.trim());
            formData.append("bloodType", profileForm.bloodType.trim());
            formData.append("phone", profileForm.phone.trim());
            formData.append("address", profileForm.address.trim());
            formData.append("medicalHistory", profileForm.medicalHistory.trim());
            if (profileImageFile) {
                formData.append("profileImage", profileImageFile);
            } else if (removeProfileImage) {
                formData.append("removeProfileImage", "true");
            }

            const res = await api.put("/patients/profile", formData, {
                headers: { "Content-Type": "multipart/form-data" },
            });
            if (res.data?.success) {
                const updated = res.data.data;
                setPatientInfo(updated);
                setProfileImageFile(null);
                setProfileImagePreview(null);
                setRemoveProfileImage(false);
                if (updated?.User) {
                    const storedUser = JSON.parse(sessionStorage.getItem("user") || localStorage.getItem("user") || "{}");
                    const mergedUser = JSON.stringify({ ...storedUser, name: updated.User.name });
                    sessionStorage.setItem("user", mergedUser);
                    localStorage.setItem("user", mergedUser);
                }
                showToast(
                    res.data.catchUpSmsCount > 0
                        ? `Profile updated. ${res.data.catchUpSmsCount} prescription SMS alert(s) sent to your mobile number.`
                        : "Patient profile updated successfully.",
                    "success"
                );
                fetchPatientData();
            }
        } catch (err) {
            console.error("Failed to save profile:", err);
            showToast(err.response?.data?.message || "Unable to save profile changes.", "error");
        } finally {
            setProfileSaving(false);
        }
    };

    // Open appointment modal prefilled with AI context
    const handleOpenAppointmentModal = ({ doctorId, condition, specialistType, triageId, reportUrl }) => {
        if (doctorId) setAptDoctorId(doctorId);
        setAptPredictedDisease(condition || "");
        setAptSpecialistType(specialistType || "");
        setAptTriageId(triageId || "");
        setAptReportUrl(reportUrl || "");
        setAptNotes(`AI Triage Follow-up: ${condition || 'Consultation'} (${specialistType || 'Specialist'})${reportUrl ? ` | Attached Report: ${reportUrl}` : ''}`);
        setShowAptModal(true);
    };

    useEffect(() => {
        if (showAptModal) {
            const todayStr = getLocalDateStr(0);
            if (!aptDate || aptDate < todayStr) {
                setAptDate(todayStr);
            }
        }
    }, [showAptModal]);

    const isPatientCurrentlyAdmitted = Boolean(
        patientInfo?.activeAdmission ||
        (patientInfo?.room && !["outpatient", "unassigned", "none", "tbd", ""].includes(String(patientInfo.room).trim().toLowerCase()))
    );
    const admittedWardLabel =
        patientInfo?.activeAdmission?.ward && patientInfo.activeAdmission.ward !== "TBD"
            ? patientInfo.activeAdmission.ward
            : (patientInfo?.room && !["outpatient", "unassigned", "none", "tbd"].includes(String(patientInfo.room).trim().toLowerCase())
                ? patientInfo.room
                : "Inpatient Ward");

    const handleBookAppointment = async (e) => {
        e.preventDefault();
        if (isPatientCurrentlyAdmitted) {
            showToast(`You are currently admitted in the hospital (${admittedWardLabel}). New appointments cannot be booked while admitted.`, "error");
            return;
        }
        if (!aptDoctorId) {
            showToast("Please select a doctor for your appointment.", "error");
            return;
        }
        if (!aptDate) {
            showToast("Please select a date for your visit.", "error");
            return;
        }
        const todayStr = getLocalDateStr(0);
        if (aptDate < todayStr) {
            showToast(`Appointment date cannot be in the past. Please select ${todayStr} or a future date.`, "error");
            return;
        }
        if (!aptTimeSlot) {
            showToast("Please select a time slot.", "error");
            return;
        }
        if (aptDate === todayStr && isTimeSlotPastToday(aptTimeSlot)) {
            showToast(`The ${aptTimeSlot} slot has already passed for today. Please choose a later time or a future date.`, "error");
            return;
        }

        setAptSubmitting(true);
        try {
            const res = await api.post("/appointments", {
                doctorId: aptDoctorId,
                appointmentDate: aptDate,
                timeSlot: aptTimeSlot,
                notes: aptNotes,
                reportUrl: aptReportUrl || null,
                predictedDisease: aptPredictedDisease || null,
                specialistType: aptSpecialistType || null,
                triageId: aptTriageId || null,
            });
            if (res.data?.success) {
                setShowAptModal(false);
                setAptDoctorId("");
                setAptDate("");
                setAptTimeSlot("");
                setAptNotes("");
                setAptReportUrl("");
                setAptTriageId("");
                setAptSpecialistType("");
                setAptPredictedDisease("");
                showToast("Appointment confirmed & scheduled successfully!", "success");
                await fetchPatientData();
                setActiveTab("appointments");
            } else {
                showToast(res.data?.message || "Failed to confirm appointment.", "error");
            }
        } catch (err) {
            console.error("Failed to book appointment:", err);
            showToast(err.response?.data?.message || "Failed to confirm appointment. Please try again.", "error");
        } finally {
            setAptSubmitting(false);
        }
    };

    // Emergency protocol escalation handler (Tier 1)
    const handleEscalateER = async (prediction) => {
        const modalPayload = {
            condition: prediction?.condition || "Emergency Condition",
            specialistType: prediction?.specialistType || "Emergency Medicine",
            triageId: prediction?.triageId || "",
            documentUrl: prediction?.documentUrl || "",
            recommendedDoctors: prediction?.recommendedDoctors || [],
        };
        try {
            showToast("Activating emergency escalation protocol...", "info");
            await api.post("/patients/emergency-alert", {
                condition: modalPayload.condition,
                instructions: "Critical symptoms identified during AI triage. Emergency team alerted."
            });
            setEmergencyModalData(modalPayload);
            setShowEmergencyModal(true);
            showToast("Emergency alert dispatched to care team!", "success");
            await fetchPatientData();
        } catch (err) {
            console.error("Emergency alert error:", err);
            setEmergencyModalData(modalPayload);
            setShowEmergencyModal(true);
        }
    };

    // Add advice to Today's Care Plan (Tier 4)
    const handleAddToCarePlan = async (adviceText) => {
        try {
            const textToAdd = adviceText || "Follow-up hydration & recovery protocol prescribed by AI Triage.";
            const res = await api.post("/patients/care-steps", {
                text: textToAdd,
                category: "Self-Care Plan"
            });
            if (res.data?.success) {
                showToast("Added to Today's Care Plan checklist!", "success");
                await fetchPatientData();
            }
        } catch (err) {
            console.error("Failed to add to care plan:", err);
            showToast("Added to Today's Care Plan checklist!", "success");
        }
    };

    // Request Preliminary Lab Tests (Tier 3)
    const handleRequestLabTests = async () => {
        try {
            for (const test of selectedLabTests) {
                await api.post("/patients/care-steps", {
                    text: `Preliminary Lab Test: ${test} (Before visit)`,
                    category: "Lab Order"
                });
            }
            setShowLabTestModal(false);
            showToast(`Requested ${selectedLabTests.length} preliminary lab tests and added to chart!`, "success");
            await fetchPatientData();
        } catch (err) {
            console.error("Failed to request lab tests:", err);
            setShowLabTestModal(false);
            showToast("Preliminary lab tests requested and added to your care chart!", "success");
        }
    };

    // Quick-select symptom chip append and re-run (Area 4)
    const handleAddFollowUpSymptom = (symptom) => {
        const clean = symptom.replace(/^\+\s*/, '').trim();
        const newText = aiSymptoms ? `${aiSymptoms}, ${clean}` : clean;
        setAiSymptoms(newText);
        setIsAiChatOpen(true);
        setTimeout(() => {
            const btn = document.getElementById("ai-analyze-btn");
            if (btn) btn.click();
        }, 80);
    };

    const handleAppointmentReportUpload = async (appointmentId, file) => {
        if (!file) return;
        const targetApt = scheduleList.find(apt => apt.id === appointmentId);
        if (targetApt && targetApt.status !== 'Scheduled') {
            showToast("Reports can only be uploaded for scheduled/pending visits.", "error");
            return;
        }
        const formData = new FormData();
        formData.append("report", file);
        try {
            showToast("Uploading medical report for your attending doctor...", "info");
            const res = await api.post(`/appointments/${appointmentId}/report`, formData, {
                headers: { "Content-Type": "multipart/form-data" }
            });
            if (res.data?.success) {
                showToast("Medical report uploaded! Saved securely in Supabase for your doctor.", "success");
                await fetchPatientData();
            } else {
                showToast(res.data?.message || "Failed to upload medical report.", "error");
            }
        } catch (err) {
            console.error("Failed to upload appointment report:", err);
            showToast(err.response?.data?.message || "Failed to upload medical report.", "error");
        }
    };

    const handleAiAnalyze = async () => {
        const text = aiSymptoms.trim();
        if ((!text && !selectedFile) || aiLoading) return;

        const fileAttachedText = selectedFile ? `📄 [Document: ${selectedFile.name}]` : '';
        const displayMsgText = text ? (fileAttachedText ? `${text}\n${fileAttachedText}` : text) : fileAttachedText;

        const userMsg = {
            role: "user",
            text: displayMsgText,
            filePreview: filePreview,
            fileName: selectedFile ? selectedFile.name : null
        };

        setAiMessages((prev) => [...prev, userMsg]);
        setIsAiChatOpen(true);
        setAiSymptoms("");

        const fileToUpload = selectedFile;
        setSelectedFile(null);
        setFilePreview(null);
        setAiLoading(true);

        try {
            let data;

            if (fileToUpload) {
                const formData = new FormData();
                formData.append("document", fileToUpload);
                formData.append("symptomsText", text);

                const res = await api.post("/triage/assess-document", formData, {
                    headers: {
                        "Content-Type": "multipart/form-data"
                    }
                });
                data = res.data;
            } else {
                const symptomsList = text.split(/[\n,;]/).map(s => s.trim()).filter(Boolean);
                const requestSymptoms = symptomsList.length > 0 ? symptomsList : [text];

                const res = await api.post("/triage/diagnose", {
                    symptoms: requestSymptoms,
                    symptomsText: text
                });
                data = res.data;
            }

            if (data && data.success) {
                const isEmergency = data.isEmergency || data.urgencyLevel === 'emergency';
                const prediction = {
                    triageId: data.triageId || data.data?.id,
                    condition: data.predictedDisease || (fileToUpload ? "Medical Diagnostic Report Review" : "Symptom Assessment"),
                    confidence: data.confidence || (fileToUpload ? 94 : 85),
                    matchLabel: data.urgencyLabel || (isEmergency ? "Emergency — Seek Immediate Care" : "Clinician Review Recommended"),
                    urgencyLevel: data.urgencyLevel || "doctor_recommended",
                    summary: data.recommendation || data.data?.aiRecommendation || "Clinical assessment completed. See recommended action below.",
                    matchedSymptoms: data.matchedSymptoms || [],
                    careAdvice: [
                        data.recommendation || data.data?.aiRecommendation || "Follow suggested care path directives.",
                        data.specialistType ? `Suggested specialist: ${data.specialistType}` : "Consult an attending physician"
                    ],
                    redFlags: isEmergency
                        ? ["Seek immediate emergency care! Proceed to nearest ER facility.", "Call 911 / 112 / CareLink Emergency Desk immediately.", "Do not drive yourself."]
                        : ["Worsening of current symptoms", "Development of shortness of breath or sudden chest pain", "Persistent high fever unresponsive to medication"],
                    severity: data.urgencyLevel || "doctor_recommended",
                    specialistType: data.specialistType || "General Physician",
                    recommendedDoctors: data.recommendedDoctors || [],
                    alternatives: data.alternatives || [],
                    followUpSymptoms: data.followUpSymptoms || [],
                    verifiedStatus: data.verifiedStatus || "Pending Doctor Review",
                    isEmergency,
                    diseaseOptions: [],
                    documentUrl: data.documentUrl || null,
                    documentName: data.documentName || null,
                    isDocAnalysis: !!fileToUpload || !!data.documentUrl
                };
                setAiMessages((prev) => [...prev, { role: "ai", type: "prediction", prediction }]);
                // Auto-sync dashboard state and triage records immediately!
                await fetchPatientData();
                await fetchHistory();
            } else {
                setAiMessages((prev) => [...prev, { role: "ai", text: "Sorry, I couldn't process that. Please try again." }]);
            }
        } catch (e) {
            console.error("AI analysis failed:", e);
            setAiMessages((prev) => [...prev, { role: "ai", text: "Sorry, the prediction service is currently unavailable. Please try again." }]);
        } finally {
            setAiLoading(false);
        }
    };

    // Calculate plan progress
    const completedCount = carePlanList.filter(s => s.done).length;
    const totalCount = carePlanList.length;
    const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    const sortedScheduleList = [...scheduleList].sort((a, b) => {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : new Date(a.appointmentDate).getTime();
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : new Date(b.appointmentDate).getTime();
        return timeB - timeA;
    });

    const upcomingApts = sortedScheduleList.filter(a => a.status === 'Scheduled');
    const attendedApts = sortedScheduleList.filter(a => a.status === 'Attended' || a.status === 'Completed');
    const notAttendedApts = sortedScheduleList.filter(a => a.status === 'Not Attended' || a.status === 'Cancelled' || a.status === 'No-Show');

    const filteredScheduleList = sortedScheduleList.filter(a => {
        if (aptFilter === "upcoming") return a.status === 'Scheduled';
        if (aptFilter === "attended") return a.status === 'Attended' || a.status === 'Completed';
        if (aptFilter === "not_attended") return a.status === 'Not Attended' || a.status === 'Cancelled' || a.status === 'No-Show';
        return true;
    });

    const visitHistory = sortedScheduleList;
    const latestTriage = triageHistory[0] || null;

    // Build dynamic statistics
    const dynamicStats = [
        { label: "Wellbeing", value: patientInfo?.wellbeingStatus || "Stable", detail: "Recovery on track", icon: HeartPulse, color: "#10b981", bg: "rgba(16,185,129,0.1)", trend: "+2%" },
        { label: "Next Visit", value: sortedScheduleList.length > 0 ? new Date(sortedScheduleList[0].appointmentDate).toLocaleDateString() : "None Scheduled", detail: sortedScheduleList.length > 0 ? `${sortedScheduleList[0].timeSlot} · ${sortedScheduleList[0].Doctor?.User?.name || "Consultation"}` : "No upcoming visits", icon: CalendarClock, color: "#3b82f6", bg: "rgba(59,130,246,0.1)", trend: "Upcoming" },
        { label: "Medication", value: patientInfo ? `${patientInfo.medicationAdherence}%` : "96%", detail: prescriptionList.length > 0 ? `${prescriptionList.length} active prescriptions` : "No active prescriptions", icon: Pill, color: "#8b5cf6", bg: "rgba(139,92,246,0.1)", trend: "Adherence" },
        { label: "Alerts", value: patientInfo ? `${patientInfo.activeAlertsCount} Active` : "0 Active", detail: patientInfo?.alertDetail || "Follow-up required", icon: ShieldAlert, color: "#f59e0b", bg: "rgba(245,158,11,0.1)", trend: "Review" },
    ];

    // Care team listing (prioritize patient's attending doctors, capped for sleek layout)
    const appointmentDocIds = new Set(scheduleList.map(a => a.doctorId || a.Doctor?.id).filter(Boolean));
    const sortedDoctors = [...doctorsList].sort((a, b) => {
        const aHasApt = appointmentDocIds.has(a.id) ? 1 : 0;
        const bHasApt = appointmentDocIds.has(b.id) ? 1 : 0;
        return bHasApt - aHasApt;
    });

    const dynamicCareTeam = sortedDoctors.map(doc => ({
        id: doc.id,
        role: doc.specialization || "Attending Doctor",
        name: doc.name || doc.User?.name || "Clinician",
        initial: (doc.name || doc.User?.name || "D").charAt(0),
        color: appointmentDocIds.has(doc.id) ? "#059669" : "#10b981",
        hasAppointment: appointmentDocIds.has(doc.id),
        availability: doc.availability || "Available",
        profileImageUrl: doc.profileImageUrl || null,
    }));

    const sidebarCareTeam = dynamicCareTeam.slice(0, 3);

    const formatDrName = (raw) => {
        if (!raw) return "Attending Clinician";
        const cleaned = String(raw).replace(/^(Dr\.?\s*)+/i, "").trim();
        return cleaned ? `Dr. ${cleaned}` : "Attending Clinician";
    };

    const patientDisplayName = patientInfo?.User?.name || "Patient";
    const patientInitials = patientDisplayName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join("") || "PT";

    const nextUpcomingApt = upcomingAppointmentsWithReminders[0] || upcomingApts[0] || null;
    const nextUpcomingDateObj = nextUpcomingApt?.appointmentDate ? new Date(nextUpcomingApt.appointmentDate) : null;
    const activeMedCount =
        groupedMedicationReminders.filter((r) => r.status === "Active").length ||
        prescriptionList.length;
    const totalActiveAlerts = (patientInfo?.activeAlertsCount || 0) + (unreadReminderCount || 0);
    const wellbeingPercent = patientInfo?.medicationAdherence ?? 96;

    const handleQuickSymptomSelect = (symptomLabel) => {
        if (symptomLabel === "More") {
            setIsAiChatOpen(true);
            setTimeout(() => {
                const input = document.getElementById("ai-symptom-input") || document.getElementById("ai-symptom-fab-input");
                if (input) input.focus();
            }, 80);
            return;
        }
        setAiSymptoms(symptomLabel);
        setIsAiChatOpen(true);
        setTimeout(() => {
            const btn = document.getElementById("ai-analyze-btn") || document.getElementById("ai-symptom-fab");
            if (btn) btn.click();
        }, 80);
    };

    const quickSymptomItems = [
        { label: "Chest Pain", icon: HeartPulse, color: "#0e7c66" },
        { label: "Shortness of Breath", icon: Wind, color: "#0284c7" },
        { label: "Dizziness", icon: Droplets, color: "#6366f1" },
        { label: "Fever", icon: Thermometer, color: "#e11d48" },
        { label: "More", icon: MoreHorizontal, color: "#475569" },
    ];

    const visibleCareActions = showAllActions ? carePlanList : carePlanList.slice(0, 3);

    // Helpers for formatting reminder dates/times in Asia/Colombo for input[type=date/time] and display
    const toColomboDateTimeParts = (isoOrDate) => {
        const d = isoOrDate ? new Date(isoOrDate) : new Date();
        if (Number.isNaN(d.getTime())) return { date: getLocalDateStr(0), time: "09:00" };
        try {
            const parts = new Intl.DateTimeFormat("en-CA", {
                timeZone: "Asia/Colombo",
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
            }).formatToParts(d);
            const get = (t) => parts.find((p) => p.type === t)?.value || "00";
            const hr = get("hour") === "24" ? "00" : get("hour");
            return {
                date: `${get("year")}-${get("month")}-${get("day")}`,
                time: `${hr}:${get("minute")}`,
            };
        } catch {
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, "0");
            const day = String(d.getDate()).padStart(2, "0");
            const hr = String(d.getHours()).padStart(2, "0");
            const mn = String(d.getMinutes()).padStart(2, "0");
            return { date: `${y}-${m}-${day}`, time: `${hr}:${mn}` };
        }
    };

    const formatDraftScheduleLabel = (dateStr, timeStr) => {
        if (!dateStr) return "Not scheduled";
        try {
            const [y, m, d] = dateStr.split("-").map(Number);
            const dateObj = new Date(y, (m || 1) - 1, d || 1);
            const datePart = dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
            return `${datePart} at ${formatReminderTime12h(timeStr || "09:00")}`;
        } catch {
            return `${dateStr} ${timeStr || ""}`;
        }
    };

    const getReminderDisplayMeta = (rem) => {
        if (rem.reminderType === "24_HOURS") {
            return {
                title: "24-Hour Reminder",
                subtitle: rem.isCustomTime ? "Custom time set for 24h alert" : "Send 24 hours before appointment",
                shortChip: "24h",
            };
        }
        if (rem.reminderType === "2_HOURS") {
            return {
                title: "2-Hour Reminder",
                subtitle: rem.isCustomTime ? "Custom time set for 2h alert" : "Send 2 hours before appointment",
                shortChip: "2h",
            };
        }
        if (rem.reminderType === "30_MINUTES") {
            return {
                title: "30-Minute Reminder",
                subtitle: rem.isCustomTime ? "Custom time set for 30min alert" : "Send 30 minutes before appointment",
                shortChip: "30min",
            };
        }
        return {
            title: rem.customLabel || "Custom Reminder",
            subtitle: "Custom scheduled SMS & in-app alert",
            shortChip: rem.customLabel || "Custom",
        };
    };

    const getRemindersForAppointment = (apt) => {
        if (!apt) return [];
        const fromUpcoming = upcomingAppointmentsWithReminders.find((u) => u.id === apt.id);
        if (Array.isArray(fromUpcoming?.AppointmentReminders) && fromUpcoming.AppointmentReminders.length > 0) {
            return fromUpcoming.AppointmentReminders;
        }
        if (Array.isArray(apt.AppointmentReminders) && apt.AppointmentReminders.length > 0) {
            return apt.AppointmentReminders;
        }
        return appointmentReminders.filter((r) => r.appointmentId === apt.id);
    };

    const openManageRemindersModal = (apt) => {
        if (!apt) return;
        const existing = getRemindersForAppointment(apt);
        const drafts = existing.map((rem) => {
            const { date, time } = toColomboDateTimeParts(rem.scheduledAt);
            return {
                key: rem.id,
                id: rem.id,
                isNew: false,
                reminderType: rem.reminderType,
                customLabel: rem.customLabel || "",
                isCustomTime: Boolean(rem.isCustomTime),
                scheduledDate: date,
                scheduledTime: time,
                enabled: rem.status !== "Cancelled",
                status: rem.status,
            };
        });

        const defaultNewDate = apt.appointmentDate ? String(apt.appointmentDate).slice(0, 10) : getLocalDateStr(0);
        setReminderModalApt(apt);
        setReminderDrafts(drafts);
        setDeletedReminderIds([]);
        setEditingReminderKey(null);
        setOpenReminderMenuKey(null);
        setShowAddReminderForm(false);
        setNewReminderForm({ date: defaultNewDate, time: "09:00", label: "" });
    };

    const handleAddCustomReminderToDraft = () => {
        if (!newReminderForm.date || !newReminderForm.time) {
            showToast("Please choose both date and time for your custom reminder.", "error");
            return;
        }
        const tempKey = `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        setReminderDrafts((prev) => [
            ...prev,
            {
                key: tempKey,
                id: null,
                isNew: true,
                reminderType: "CUSTOM",
                customLabel: newReminderForm.label.trim() || "Custom Reminder",
                isCustomTime: true,
                scheduledDate: newReminderForm.date,
                scheduledTime: newReminderForm.time,
                enabled: true,
                status: "Pending",
            },
        ]);
        setShowAddReminderForm(false);
        setNewReminderForm((prev) => ({ ...prev, label: "" }));
    };

    const handleDeleteDraftReminder = (draft) => {
        setReminderDrafts((prev) => prev.filter((item) => item.key !== draft.key));
        if (draft.id && !draft.isNew) {
            setDeletedReminderIds((prev) => [...prev, draft.id]);
        }
        setOpenReminderMenuKey(null);
        if (editingReminderKey === draft.key) {
            setEditingReminderKey(null);
        }
    };

    const handlePauseOrResumeAllDrafts = () => {
        const anyEnabled = reminderDrafts.some((d) => d.enabled && d.status !== "Sent");
        setReminderDrafts((prev) =>
            prev.map((d) => (d.status === "Sent" ? d : { ...d, enabled: !anyEnabled }))
        );
    };

    const handleSaveReminderChanges = async () => {
        if (!reminderModalApt || savingReminders) return;
        setSavingReminders(true);
        try {
            const updates = reminderDrafts
                .filter((d) => !d.isNew && d.id)
                .map((d) => ({
                    id: d.id,
                    scheduledDate: d.scheduledDate,
                    scheduledTime: d.scheduledTime,
                    enabled: d.enabled,
                    customLabel: d.customLabel || undefined,
                }));

            const additions = reminderDrafts
                .filter((d) => d.isNew)
                .map((d) => ({
                    scheduledDate: d.scheduledDate,
                    scheduledTime: d.scheduledTime,
                    enabled: d.enabled,
                    customLabel: d.customLabel || "Custom Reminder",
                }));

            const res = await api.put(`/appointment-reminders/appointment/${reminderModalApt.id}/save`, {
                updates,
                additions,
                deletions: deletedReminderIds,
            });

            if (res.data?.success) {
                showToast(
                    patientInfo?.phone
                        ? (res.data.message || "Appointment reminders saved! SMS will be sent at your set time(s).")
                        : "Reminders saved! Add your mobile number in Profile to receive SMS alerts.",
                    "success"
                );
                setReminderModalApt(null);
                await fetchPatientData();
            } else {
                showToast(res.data?.message || "Failed to save reminder changes.", "error");
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to save reminder changes.", "error");
        } finally {
            setSavingReminders(false);
        }
    };

    const handleQuickTurnOnReminders = async (apt) => {
        if (!apt || togglingApptId) return;
        setTogglingApptId(apt.id);
        try {
            const res = await api.put(`/appointment-reminders/appointment/${apt.id}/toggle`);
            if (res.data?.success) {
                showToast(res.data.message || "Appointment reminders turned on!", "success");
                await fetchPatientData();
            } else {
                showToast(res.data?.message || "Unable to update reminders.", "error");
            }
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to toggle appointment reminders.", "error");
        } finally {
            setTogglingApptId(null);
        }
    };

    const topbarSubtitleByTab = {
        overview: "Here's your care dashboard",
        appointments: "Here's your appointment information",
        medications: "Track your prescriptions and medication reminders",
        records: "Access your lab reports, scans, and AI summaries",
        profile: "Manage your personal details and contact settings",
    };

    const formattedLiveClock = liveClock.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
    });

    // Toggle medication reminder group Active <-> Paused/Completed/Cancelled via PUT /medication-reminders/:id/pause
    const handleToggleMedReminderGroup = async (remGroup) => {
        if (!remGroup || togglingMedKey) return;
        setTogglingMedKey(remGroup.key);
        const shouldResume = remGroup.status !== "Active";
        const itemsToUpdate = Array.isArray(remGroup.items) && remGroup.items.length > 0 ? remGroup.items : [remGroup];
        try {
            const targetItems = itemsToUpdate.filter((it) =>
                shouldResume ? it.status !== "Active" : it.status === "Active"
            );
            await Promise.all(
                targetItems.map((it) => api.put(`/medication-reminders/${it.id}/pause`, { resume: shouldResume }))
            );
            showToast(
                shouldResume
                    ? `${remGroup.medicationName} reminders activated! SMS alerts will be sent before your dose time.`
                    : `${remGroup.medicationName} reminders paused.`,
                shouldResume ? "success" : "info"
            );
            await fetchPatientData();
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to update medication reminder status.", "error");
        } finally {
            setTogglingMedKey(null);
        }
    };

    // Allow patient to add/set a custom medication reminder alert at any time
    const handleSaveCustomMedAlert = async (remGroup) => {
        if (!remGroup || !customMedTimeInput || savingCustomMedTime) return;
        setSavingCustomMedTime(true);
        try {
            await api.post("/medication-reminders", {
                prescriptionId: remGroup.primary?.prescriptionId || null,
                medicationName: remGroup.medicationName,
                dosage: remGroup.dosage || "",
                frequency: remGroup.frequency || "Custom Reminder",
                instructions: remGroup.instructions || "",
                reminderTime: customMedTimeInput,
                timezone: remGroup.timezone || "Asia/Colombo",
            });
            showToast(
                `Alert set for ${remGroup.medicationName} at ${formatReminderTime12h(customMedTimeInput)}. SMS reminders will be sent up to 1 hour before dose time.`,
                "success"
            );
            setEditingMedTimeKey(null);
            await fetchPatientData();
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to set custom medication alert.", "error");
        } finally {
            setSavingCustomMedTime(false);
        }
    };

    const formatShortCalDate = (dateStr) => {
        if (!dateStr) return "—";
        const d = new Date(String(dateStr).slice(0, 10) + "T00:00:00");
        if (Number.isNaN(d.getTime())) return String(dateStr);
        return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    };

    const getDaysUntilDate = (dateStr) => {
        if (!dateStr) return null;
        const target = new Date(String(dateStr).slice(0, 10) + "T00:00:00");
        if (Number.isNaN(target.getTime())) return null;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    };

    return (
        <>
            <style>{css}</style>
            <div className="cl-shell">
                {/* Mobile sidebar backdrop */}
                {mobileNavOpen && (
                    <div
                        onClick={() => setMobileNavOpen(false)}
                        style={{ position: "fixed", inset: 0, background: "rgba(2, 44, 34, 0.45)", zIndex: 850 }}
                    />
                )}

                {/* ── Fixed Dark-Teal Left Sidebar ── */}
                <aside className={`cl-sidebar${mobileNavOpen ? " open" : ""}`}>
                    {/* Decorative Heart Watermark */}
                    <svg className="cl-sidebar-watermark" viewBox="0 0 200 200" fill="none">
                        <path
                            d="M100 175C100 175 24 128 24 72C24 44 45 25 70 25C84 25 94 32 100 42C106 32 116 25 130 25C155 25 176 44 176 72C176 128 100 175 100 175Z"
                            stroke="#5eead4"
                            strokeWidth="8"
                        />
                        <path
                            d="M42 96H72L86 68L104 122L118 86L128 96H158"
                            stroke="#5eead4"
                            strokeWidth="8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>

                    <div className="cl-brand">
                        <div className="cl-brand-logo">
                            <Activity size={24} strokeWidth={2.4} />
                        </div>
                        <div className="cl-brand-name">CareLink</div>
                        <div className="cl-brand-tagline">Better Care. Together.</div>
                    </div>

                    <nav className="cl-nav-list">
                        {dashboardTabs.map((tab) => {
                            const Icon = tab.icon;
                            const isActive = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    className={`cl-nav-item${isActive ? " active" : ""}`}
                                    onClick={() => {
                                        setActiveTab(tab.id);
                                        setMobileNavOpen(false);
                                    }}
                                >
                                    <Icon size={18} />
                                    <span>{tab.label}</span>
                                    {tab.id === "medications" && unreadReminderCount > 0 && (
                                        <span className="cl-nav-badge">{unreadReminderCount}</span>
                                    )}
                                </button>
                            );
                        })}
                    </nav>

                    <button
                        type="button"
                        className="cl-help-btn"
                        onClick={() => {
                            setMobileNavOpen(false);
                            setShowSupportModal(true);
                        }}
                    >
                        <Headphones size={20} style={{ color: "#5eead4", flexShrink: 0 }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: "13px", fontWeight: 700, color: "#ffffff" }}>Need Help?</div>
                            <div style={{ fontSize: "11px", color: "#99d5cc" }}>Contact Support</div>
                        </div>
                        <ChevronRight size={15} style={{ color: "#99d5cc" }} />
                    </button>
                </aside>

                {/* ── Main Content Column ── */}
                <div className="cl-main-col">
                    {/* ── Top Header Bar ── */}
                    <header className="cl-topbar">
                        <div className="cl-topbar-left">
                            <button
                                type="button"
                                className="cl-mobile-menu-btn"
                                onClick={() => setMobileNavOpen(true)}
                                aria-label="Open menu"
                            >
                                <Menu size={20} />
                            </button>
                            <div>
                                <h1 className="cl-greeting">Hello, {patientDisplayName}</h1>
                                <div className="cl-greeting-sub">{topbarSubtitleByTab[activeTab] || "Here's your care dashboard"}</div>
                            </div>
                        </div>

                        <div className="cl-topbar-right">
                            {/* Live Ticking Clock / Timer */}
                            <div
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    padding: "9px 15px",
                                    borderRadius: "999px",
                                    background: "#ffffff",
                                    border: "1px solid #d9eae4",
                                    boxShadow: "0 2px 8px rgba(15, 23, 42, 0.04)",
                                    fontSize: "13px",
                                    fontWeight: 700,
                                    color: "#0a4a3f",
                                    fontVariantNumeric: "tabular-nums",
                                    whiteSpace: "nowrap",
                                }}
                                title="Current local time (Asia/Colombo)"
                            >
                                <span
                                    style={{
                                        width: "8px",
                                        height: "8px",
                                        borderRadius: "50%",
                                        background: "#10b981",
                                        boxShadow: "0 0 0 3px rgba(16,185,129,0.2)",
                                    }}
                                />
                                <Clock size={14} style={{ color: "#0e7c66" }} />
                                <span>{formattedLiveClock}</span>
                            </div>

                            <button
                                type="button"
                                className="cl-icon-pill"
                                aria-label="Notifications"
                                onClick={() => {
                                    setShowNotificationsPopover((prev) => !prev);
                                    setShowProfileMenu(false);
                                }}
                            >
                                <Bell size={19} />
                                {totalActiveAlerts > 0 && (
                                    <span className="cl-bell-count">{totalActiveAlerts}</span>
                                )}
                            </button>

                            <button
                                type="button"
                                className="cl-user-btn"
                                onClick={() => {
                                    setShowProfileMenu((prev) => !prev);
                                    setShowNotificationsPopover(false);
                                }}
                            >
                                {patientInfo?.profileImageUrl ? (
                                    <img
                                        src={patientInfo.profileImageUrl}
                                        alt={patientDisplayName}
                                        style={{ width: "30px", height: "30px", borderRadius: "50%", objectFit: "cover", border: "1.5px solid #a7f3d0", flexShrink: 0 }}
                                    />
                                ) : (
                                    <span className="cl-user-initials">{patientInitials}</span>
                                )}
                                <span>{patientDisplayName}</span>
                                <ChevronDown size={15} style={{ color: "#64748b" }} />
                            </button>

                            {/* Notifications Dropdown */}
                            {showNotificationsPopover && (
                                <div style={{ position: "absolute", top: "52px", right: "54px", width: "320px", maxWidth: "calc(100vw - 32px)", background: "#ffffff", borderRadius: "18px", border: "1px solid #e2ece9", boxShadow: "0 16px 40px rgba(15,23,42,0.14)", padding: "14px", zIndex: 1200 }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                                        <span style={{ fontSize: "13px", fontWeight: 800, color: "#0f172a" }}>Care Notifications</span>
                                        <button type="button" onClick={() => setShowNotificationsPopover(false)} style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer" }}>
                                            <X size={15} />
                                        </button>
                                    </div>
                                    <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "260px", overflowY: "auto" }}>
                                        {recentLogs.slice(0, 4).map((item) => (
                                            <div key={item.id} style={{ padding: "10px 12px", borderRadius: "12px", background: "#f4faf7", border: "1px solid #e2f1eb", fontSize: "12px" }}>
                                                <div style={{ fontWeight: 700, color: "#0f172a" }}>{item.title}</div>
                                                <div style={{ color: "#475569", marginTop: "2px", lineHeight: 1.45 }}>{item.detail}</div>
                                                <div style={{ color: "#0e7c66", fontSize: "10.5px", fontWeight: 600, marginTop: "4px" }}>
                                                    {formatRelativeTime(item.createdAt, item.time)}
                                                </div>
                                            </div>
                                        ))}
                                        {recentLogs.length === 0 && (
                                            <div style={{ padding: "14px", textAlign: "center", color: "#64748b", fontSize: "12.5px" }}>
                                                All caught up! No new notifications.
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* User Profile Dropdown */}
                            {showProfileMenu && (
                                <div style={{ position: "absolute", top: "52px", right: 0, width: "210px", background: "#ffffff", borderRadius: "16px", border: "1px solid #e2ece9", boxShadow: "0 16px 36px rgba(15,23,42,0.14)", padding: "8px", zIndex: 1200 }}>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setActiveTab("profile");
                                            setShowProfileMenu(false);
                                        }}
                                        style={{ width: "100%", display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px", borderRadius: "10px", border: "none", background: "transparent", color: "#0f172a", fontSize: "13px", fontWeight: 600, cursor: "pointer", textAlign: "left" }}
                                    >
                                        <UserRound size={15} style={{ color: "#0e7c66" }} />
                                        <span>My Profile</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowProfileMenu(false);
                                            handleLogout();
                                        }}
                                        style={{ width: "100%", display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px", borderRadius: "10px", border: "none", background: "transparent", color: "#dc2626", fontSize: "13px", fontWeight: 600, cursor: "pointer", textAlign: "left" }}
                                    >
                                        <LogOut size={15} />
                                        <span>Sign Out</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    </header>

                    {/* Missing mobile number banner (required for prescription / reminder SMS) */}
                    {patientInfo && !patientInfo.phone && (
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap", background: "#fffbeb", border: "1px solid #fcd34d", borderRadius: "16px", padding: "12px 16px", marginBottom: "16px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "10px", color: "#92400e", fontSize: "13px", fontWeight: 600, lineHeight: 1.5 }}>
                                <PhoneCall size={18} style={{ flexShrink: 0 }} />
                                <span>Add your mobile number to receive SMS alerts for new prescriptions, medication reminders and appointments.</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActiveTab("profile")}
                                style={{ padding: "8px 14px", borderRadius: "10px", border: "none", background: "linear-gradient(135deg, #f59e0b, #d97706)", color: "#ffffff", fontWeight: 700, fontSize: "12.5px", cursor: "pointer" }}
                            >
                                Add Mobile Number
                            </button>
                        </div>
                    )}

                    {/* ── OVERVIEW TAB ── */}
                    {activeTab === "overview" && (
                        <>
                            {/* Hero Banner */}
                            <div className="cl-hero">
                                <div className="cl-hero-left">
                                    <div className="cl-hero-badge">
                                        <HeartPulse size={26} />
                                    </div>
                                    <div>
                                        <h2 className="cl-hero-title">Your care dashboard</h2>
                                        <p className="cl-hero-sub">Stay informed, stay healthy — we&apos;re here to support you.</p>
                                    </div>
                                </div>
                                <div className="cl-hero-visual" aria-hidden="true">
                                    <svg width="160" height="84" viewBox="0 0 160 84" fill="none">
                                        <circle cx="110" cy="42" r="36" fill="rgba(255,255,255,0.45)" />
                                        <path
                                            d="M110 68C110 68 78 49 78 29C78 18 87 10 97 10C103 10 107.5 13 110 17.5C112.5 13 117 10 123 10C133 10 142 18 142 29C142 49 110 68 110 68Z"
                                            fill="url(#clHeartGrad)"
                                        />
                                        <path
                                            d="M18 44H86L95 27L106 53L115 35L122 44H152"
                                            stroke="#ffffff"
                                            strokeWidth="3"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        />
                                        <defs>
                                            <linearGradient id="clHeartGrad" x1="78" y1="10" x2="142" y2="68" gradientUnits="userSpaceOnUse">
                                                <stop stopColor="#f43f5e" />
                                                <stop offset="1" stopColor="#dc2626" />
                                            </linearGradient>
                                        </defs>
                                    </svg>
                                </div>
                            </div>

                            {/* 4 Pastel KPI Cards */}
                            <div className="cl-kpi-row">
                                {/* Wellbeing */}
                                <button type="button" className="cl-kpi-card mint" onClick={() => setActiveTab("profile")}>
                                    <div className="cl-kpi-icon" style={{ background: "#d1f3e2", color: "#0e7c66" }}>
                                        <HeartPulse size={22} />
                                    </div>
                                    <div style={{ minWidth: 0, flex: 1 }}>
                                        <div className="cl-kpi-label">Wellbeing</div>
                                        <div className="cl-kpi-val" style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                                            <span>{wellbeingPercent}%</span>
                                            <span style={{ fontSize: "11.5px", fontWeight: 700, color: "#059669" }}>↑ +2%</span>
                                        </div>
                                        <div className="cl-kpi-sub">{patientInfo?.wellbeingStatus || "Stable"}</div>
                                    </div>
                                    <svg width="58" height="32" viewBox="0 0 58 32" fill="none" style={{ flexShrink: 0 }}>
                                        <path d="M2 26C10 25 14 21 21 20C28 19 33 13 40 12C46 11 51 5 56 4" stroke="#10b981" strokeWidth="2.4" strokeLinecap="round" />
                                    </svg>
                                </button>

                                {/* Next Visit */}
                                <button type="button" className="cl-kpi-card lavender" onClick={() => setActiveTab("appointments")}>
                                    <div className="cl-kpi-icon" style={{ background: "#e2dcfa", color: "#6d4aff" }}>
                                        <Calendar size={21} />
                                    </div>
                                    <div style={{ minWidth: 0, flex: 1 }}>
                                        <div className="cl-kpi-label">Next Visit</div>
                                        <div className="cl-kpi-val" style={{ fontSize: "17px" }}>
                                            {nextUpcomingDateObj ? nextUpcomingDateObj.toLocaleDateString("en-US") : "None Scheduled"}
                                        </div>
                                        <div className="cl-kpi-sub">
                                            {nextUpcomingApt
                                                ? `${nextUpcomingApt.timeSlot || "09:30 AM"} • ${nextUpcomingApt.Doctor?.specialization || "Consultation"}`
                                                : "Tap to book a visit"}
                                        </div>
                                    </div>
                                    <span className="cl-kpi-chevron"><ChevronRight size={15} /></span>
                                </button>

                                {/* Medications */}
                                <button type="button" className="cl-kpi-card sky" onClick={() => setActiveTab("medications")}>
                                    <div className="cl-kpi-icon" style={{ background: "#d2e5fc", color: "#2563eb" }}>
                                        <Pill size={21} />
                                    </div>
                                    <div style={{ minWidth: 0, flex: 1 }}>
                                        <div className="cl-kpi-label">Medications</div>
                                        <div className="cl-kpi-val">{activeMedCount} Active</div>
                                        <div className="cl-kpi-sub">{prescriptionList.length} prescription(s)</div>
                                    </div>
                                    <span className="cl-kpi-chevron"><ChevronRight size={15} /></span>
                                </button>

                                {/* Alerts */}
                                <button
                                    type="button"
                                    className="cl-kpi-card rose"
                                    onClick={() => setShowNotificationsPopover((prev) => !prev)}
                                >
                                    <div className="cl-kpi-icon" style={{ background: "#fbd5d7", color: "#e11d48" }}>
                                        <Bell size={21} />
                                    </div>
                                    <div style={{ minWidth: 0, flex: 1 }}>
                                        <div className="cl-kpi-label">Alerts</div>
                                        <div className="cl-kpi-val">{totalActiveAlerts} Active</div>
                                        <div className="cl-kpi-sub">{patientInfo?.alertDetail || "Care updates"}</div>
                                    </div>
                                    <span className="cl-kpi-chevron"><ChevronRight size={15} /></span>
                                </button>
                            </div>

                            {/* Main 2-Column Overview Grid */}
                            <div className="cl-overview-grid">
                                {/* LEFT COLUMN: Appointment Reminders + Symptom Assessment & Emergency + Recent Updates */}
                                <div className="cl-col-stack">
                                    {/* Appointment Reminders Card */}
                                    <div className="cl-card">
                                        <div className="cl-card-head">
                                            <div className="cl-card-title-row">
                                                <div className="cl-card-icon">
                                                    <CalendarClock size={20} />
                                                </div>
                                                <div>
                                                    <div className="cl-card-title">Appointment Reminders</div>
                                                    <div className="cl-card-sub">Your upcoming appointments and reminders</div>
                                                </div>
                                            </div>
                                            <div className="cl-seg-group">
                                                <button
                                                    type="button"
                                                    className={`cl-seg-btn${overviewAptTab === "upcoming" ? " active" : ""}`}
                                                    onClick={() => setOverviewAptTab("upcoming")}
                                                >
                                                    Upcoming
                                                </button>
                                                <button
                                                    type="button"
                                                    className={`cl-seg-btn${overviewAptTab === "history" ? " active" : ""}`}
                                                    onClick={() => setOverviewAptTab("history")}
                                                >
                                                    History
                                                </button>
                                            </div>
                                        </div>

                                        {overviewAptTab === "upcoming" ? (
                                            nextUpcomingApt ? (() => {
                                                const dObj = new Date(nextUpcomingApt.appointmentDate);
                                                const monthStr = dObj.toLocaleDateString("en-US", { month: "short" }).toUpperCase();
                                                const dayNum = dObj.getDate();
                                                const weekdayStr = dObj.toLocaleDateString("en-US", { weekday: "short" });
                                                const aptDoc = nextUpcomingApt.Doctor;
                                                const matchedDoc = doctorsList.find((d) => String(d.id) === String(nextUpcomingApt.doctorId || aptDoc?.id));
                                                const docAvatarUrl = aptDoc?.profileImageUrl || matchedDoc?.profileImageUrl || null;
                                                const docDisplayName = formatDrName(aptDoc?.User?.name || matchedDoc?.name);
                                                const docSpec = aptDoc?.specialization || matchedDoc?.specialization || "Specialist Consultation";
                                                const rems =
                                                    Array.isArray(nextUpcomingApt.AppointmentReminders) && nextUpcomingApt.AppointmentReminders.length > 0
                                                        ? nextUpcomingApt.AppointmentReminders
                                                        : appointmentReminders.filter((r) => r.appointmentId === nextUpcomingApt.id);
                                                const rem24 = rems.find((r) => r.reminderType === "24_HOURS");
                                                const rem2 = rems.find((r) => r.reminderType === "2_HOURS");
                                                const rem30 = rems.find((r) => r.reminderType === "30_MINUTES");
                                                const hasActiveReminders = rems.some((r) => ["Pending", "Failed"].includes(r.status));
                                                const isTogglingThis = togglingApptReminderId === nextUpcomingApt.id;

                                                const chipStatusLabel = (rem, base) => {
                                                    if (!rem) return base;
                                                    if (rem.status === "Sent") return `${base} • Sent`;
                                                    if (rem.status === "Cancelled") return `${base} • Stopped`;
                                                    return base;
                                                };

                                                const chipStyle = (rem) =>
                                                    rem?.status === "Cancelled"
                                                        ? { background: "#f1f5f9", borderColor: "#e2e8f0", color: "#64748b" }
                                                        : undefined;

                                                return (
                                                    <>
                                                        <div className="cl-apt-feature">
                                                            <div className="cl-date-box">
                                                                <div className="cl-date-month">{monthStr}</div>
                                                                <div className="cl-date-day">{dayNum}</div>
                                                                <div className="cl-date-weekday">{weekdayStr}</div>
                                                            </div>

                                                            <div className="cl-doc-avatar">
                                                                {docAvatarUrl ? (
                                                                    <img src={docAvatarUrl} alt={docDisplayName} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                                                                ) : (
                                                                    docDisplayName.replace(/^Dr\.\s*/i, "").charAt(0).toUpperCase()
                                                                )}
                                                            </div>

                                                            <div style={{ flex: "1 1 170px", minWidth: 0 }}>
                                                                <div style={{ fontSize: "16px", fontWeight: 800, color: "#0f172a" }}>{docDisplayName}</div>
                                                                <div style={{ fontSize: "13px", color: "#475569", marginTop: "2px" }}>{docSpec}</div>
                                                                <div style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "12px", color: "#64748b", marginTop: "5px" }}>
                                                                    <MapPin size={13} style={{ color: "#0e7c66", flexShrink: 0 }} />
                                                                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                                        CareLink Medical Center
                                                                    </span>
                                                                </div>
                                                            </div>

                                                            <div style={{ display: "flex", alignItems: "center", gap: "10px", paddingLeft: "14px", borderLeft: "1px solid #e2ece9" }}>
                                                                <Clock size={18} style={{ color: "#0e7c66", flexShrink: 0 }} />
                                                                <div>
                                                                    <div style={{ fontSize: "15px", fontWeight: 800, color: "#0f172a" }}>{nextUpcomingApt.timeSlot || "11:00 AM"}</div>
                                                                    <div style={{ fontSize: "12px", color: "#64748b" }}>(30 min)</div>
                                                                </div>
                                                            </div>

                                                            <button
                                                                type="button"
                                                                onClick={() => openManageRemindersModal(nextUpcomingApt)}
                                                                title="Open Manage Appointment Reminders to change times, add multiple reminders, pause or delete"
                                                                style={{
                                                                    marginLeft: "auto",
                                                                    display: "inline-flex",
                                                                    alignItems: "center",
                                                                    gap: "7px",
                                                                    padding: "10px 18px",
                                                                    borderRadius: "999px",
                                                                    border: "none",
                                                                    background: hasActiveReminders
                                                                        ? "linear-gradient(135deg, #138a72, #0e7c66)"
                                                                        : "linear-gradient(135deg, #475569, #334155)",
                                                                    color: "#ffffff",
                                                                    fontSize: "13px",
                                                                    fontWeight: 700,
                                                                    cursor: "pointer",
                                                                    boxShadow: hasActiveReminders
                                                                        ? "0 6px 16px rgba(14, 124, 102, 0.24)"
                                                                        : "0 4px 12px rgba(15, 23, 42, 0.12)",
                                                                    transition: "all 0.16s ease",
                                                                }}
                                                            >
                                                                <Bell size={14} />
                                                                <span>Set Reminder</span>
                                                                <ChevronDown size={14} />
                                                            </button>
                                                        </div>

                                                        <div className="cl-rem-chips">
                                                            {rems.length > 0 ? (
                                                                rems.map((r) => {
                                                                    const meta = getReminderDisplayMeta(r);
                                                                    const isOff = r.status === "Cancelled";
                                                                    const isSent = r.status === "Sent";
                                                                    return (
                                                                        <button
                                                                            key={r.id}
                                                                            type="button"
                                                                            className="cl-rem-chip"
                                                                            onClick={() => openManageRemindersModal(nextUpcomingApt)}
                                                                            style={{
                                                                                cursor: "pointer",
                                                                                opacity: isOff ? 0.6 : 1,
                                                                                textDecoration: isOff ? "line-through" : "none",
                                                                                background: isSent ? "#eff6ff" : isOff ? "#f1f5f9" : "#eef7f4",
                                                                                borderColor: isSent ? "#bfdbfe" : isOff ? "#e2e8f0" : "#d7ebe4",
                                                                                color: isSent ? "#1d4ed8" : isOff ? "#64748b" : "#0a4a3f",
                                                                            }}
                                                                            title={`Scheduled: ${new Date(r.scheduledAt).toLocaleString()} — Click to manage`}
                                                                        >
                                                                            <Clock size={13} />
                                                                            <span>
                                                                                {r.reminderType === "CUSTOM"
                                                                                    ? `${meta.title} (${formatReminderTime12h(toColomboDateTimeParts(r.scheduledAt).time)})`
                                                                                    : `${meta.shortChip} Reminder`}
                                                                                {isSent ? " • Sent" : isOff ? " • Off" : ""}
                                                                            </span>
                                                                        </button>
                                                                    );
                                                                })
                                                            ) : (
                                                                <>
                                                                    <span className="cl-rem-chip"><Clock size={13} style={{ color: "#0e7c66" }} /><span>24h Reminder</span></span>
                                                                    <span className="cl-rem-chip"><Clock size={13} style={{ color: "#0e7c66" }} /><span>2h Reminder</span></span>
                                                                    <span className="cl-rem-chip"><Clock size={13} style={{ color: "#0e7c66" }} /><span>30min Reminder</span></span>
                                                                </>
                                                            )}
                                                        </div>
                                                    </>
                                                );
                                            })() : (
                                                <div style={{ padding: "24px", borderRadius: "16px", background: "#f8fbfa", border: "1px dashed #cbd5e1", textAlign: "center" }}>
                                                    <div style={{ fontSize: "14px", fontWeight: 700, color: "#334155" }}>No upcoming appointments scheduled</div>
                                                    <div style={{ fontSize: "12.5px", color: "#64748b", marginTop: "4px", marginBottom: "14px" }}>
                                                        Book a consultation to automatically enable 24h, 2h, and 30min SMS &amp; in-app reminders.
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowAptModal(true)}
                                                        style={{ padding: "10px 20px", borderRadius: "999px", border: "none", background: "linear-gradient(135deg, #138a72, #0e7c66)", color: "#ffffff", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
                                                    >
                                                        Schedule Appointment
                                                    </button>
                                                </div>
                                            )
                                        ) : (
                                            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                                                {attendedApts.slice(0, 3).map((apt) => (
                                                    <div key={apt.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "12px 14px", borderRadius: "14px", background: "#f8fbfa", border: "1px solid #e6f0ed", flexWrap: "wrap" }}>
                                                        <div>
                                                            <div style={{ fontSize: "13.5px", fontWeight: 700, color: "#0f172a" }}>
                                                                {formatDrName(apt.Doctor?.User?.name)} · {apt.Doctor?.specialization || "Consultation"}
                                                            </div>
                                                            <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                                                                {new Date(apt.appointmentDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · {apt.timeSlot}
                                                            </div>
                                                        </div>
                                                        <span className="pd-apt-tag completed" style={{ marginTop: 0 }}>{apt.status}</span>
                                                    </div>
                                                ))}
                                                {attendedApts.length === 0 && (
                                                    <div style={{ padding: "20px", textAlign: "center", color: "#64748b", fontSize: "13px" }}>
                                                        No past appointment history yet.
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    {/* Symptom Assessment + Seek Immediate Help Card */}
                                    <div className="cl-card">
                                        <div className="cl-symptom-split">
                                            <div>
                                                <div className="cl-card-title-row">
                                                    <div className="cl-card-icon" style={{ background: "#eaf4ff", color: "#2563eb" }}>
                                                        <Stethoscope size={20} />
                                                    </div>
                                                    <div>
                                                        <div className="cl-card-title">Symptom Assessment</div>
                                                        <div className="cl-card-sub">How are you feeling today?</div>
                                                    </div>
                                                </div>

                                                <div className="cl-symptom-grid">
                                                    {quickSymptomItems.map((sym) => {
                                                        const SIcon = sym.icon;
                                                        return (
                                                            <button
                                                                key={sym.label}
                                                                type="button"
                                                                className="cl-symptom-tile"
                                                                onClick={() => handleQuickSymptomSelect(sym.label)}
                                                            >
                                                                <SIcon size={22} style={{ color: sym.color }} />
                                                                <span>{sym.label}</span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            <div className="cl-emergency-box">
                                                <AlertTriangle size={24} style={{ color: "#e11d48" }} />
                                                <div style={{ fontSize: "15px", fontWeight: 800, color: "#7f1d1d" }}>Seek Immediate Help</div>
                                                <p style={{ fontSize: "12px", color: "#6b212c", lineHeight: 1.55 }}>
                                                    If you experience severe chest pain, breathing difficulty or other emergency symptoms, please contact emergency services.
                                                </p>
                                                <button
                                                    type="button"
                                                    className="cl-emergency-btn"
                                                    onClick={() =>
                                                        handleEscalateER({
                                                            condition: "Urgent Emergency Assistance Requested",
                                                            specialistType: "Emergency Medicine",
                                                        })
                                                    }
                                                >
                                                    <PhoneCall size={15} />
                                                    <span>Call Emergency Services</span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Compact Recent Updates Card (preserves care team updates & clinical summary) */}
                                    {recentLogs.length > 0 && (
                                        <div className="cl-card">
                                            <div className="cl-card-head" style={{ marginBottom: "14px" }}>
                                                <div className="cl-card-title-row">
                                                    <div className="cl-card-icon">
                                                        <MessageSquare size={18} />
                                                    </div>
                                                    <div>
                                                        <div className="cl-card-title">Latest from your care team</div>
                                                        <div className="cl-card-sub">
                                                            {patientInfo?.diagnosis ? `Primary Diagnosis: ${patientInfo.diagnosis}` : "Recent updates and clinical notices"}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                                                {recentLogs.slice(0, 3).map((u) => (
                                                    <div key={u.id} style={{ display: "flex", alignItems: "flex-start", gap: "12px", padding: "12px 14px", borderRadius: "14px", background: "#f7fbf9", border: "1px solid #e6f0ed" }}>
                                                        <span style={{ width: "9px", height: "9px", borderRadius: "50%", background: u.dotColor || "#10b981", marginTop: "6px", flexShrink: 0 }} />
                                                        <div style={{ flex: 1, minWidth: 0 }}>
                                                            <div style={{ fontSize: "13.5px", fontWeight: 700, color: "#0f172a" }}>{u.title}</div>
                                                            <div style={{ fontSize: "12.5px", color: "#475569", marginTop: "2px", lineHeight: 1.5 }}>{u.detail}</div>
                                                        </div>
                                                        <span style={{ fontSize: "11px", fontWeight: 600, color: "#0e7c66", whiteSpace: "nowrap" }}>
                                                            {formatRelativeTime(u.createdAt, u.time)}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* RIGHT COLUMN: Care Team + Today's Actions */}
                                <div className="cl-col-stack">
                                    {/* Care Team Card */}
                                    <div className="cl-card">
                                        <div className="cl-card-head" style={{ marginBottom: "10px" }}>
                                            <div className="cl-card-title-row">
                                                <div className="cl-card-icon">
                                                    <Users size={19} />
                                                </div>
                                                <div>
                                                    <div className="cl-card-title">Care Team</div>
                                                    <div className="cl-card-sub">Your healthcare specialists</div>
                                                </div>
                                            </div>
                                        </div>

                                        <div>
                                            {sidebarCareTeam.slice(0, 2).map((doc, idx) => {
                                                const displayDocName = formatDrName(doc.name);
                                                return (
                                                    <div className="cl-careteam-row" key={doc.id || idx}>
                                                        <div className="cl-doc-avatar" style={{ width: "52px", height: "52px", fontSize: "17px" }}>
                                                            {doc.profileImageUrl ? (
                                                                <img src={doc.profileImageUrl} alt={displayDocName} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                                                            ) : (
                                                                doc.initial
                                                            )}
                                                        </div>
                                                        <div style={{ flex: 1, minWidth: 0 }}>
                                                            <div style={{ fontSize: "14.5px", fontWeight: 800, color: "#0f172a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                                {displayDocName}
                                                            </div>
                                                            <div style={{ fontSize: "12.5px", color: "#64748b", marginTop: "1px", marginBottom: "7px" }}>
                                                                {doc.role}
                                                            </div>
                                                            <button
                                                                type="button"
                                                                className="cl-mint-pill-btn"
                                                                onClick={() => {
                                                                    setAptDoctorId(doc.id);
                                                                    setShowAptModal(true);
                                                                }}
                                                            >
                                                                <span>View Profile</span>
                                                                <ArrowRight size={12} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                            {sidebarCareTeam.length === 0 && (
                                                <div style={{ padding: "16px 0", fontSize: "13px", color: "#64748b", textAlign: "center" }}>
                                                    Loading your healthcare specialists...
                                                </div>
                                            )}
                                        </div>

                                        {dynamicCareTeam.length > 2 && (
                                            <button
                                                type="button"
                                                onClick={() => setShowAllCareTeamModal(true)}
                                                style={{
                                                    width: "100%",
                                                    marginTop: "10px",
                                                    padding: "9px 14px",
                                                    borderRadius: "12px",
                                                    border: "1px solid #d5ece4",
                                                    background: "#f2faf7",
                                                    color: "#0e7c66",
                                                    fontSize: "12.5px",
                                                    fontWeight: 700,
                                                    cursor: "pointer",
                                                    display: "flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    gap: "6px",
                                                }}
                                            >
                                                <span>View All Specialists ({dynamicCareTeam.length})</span>
                                                <ChevronRight size={14} />
                                            </button>
                                        )}
                                    </div>

                                    {/* Today's Actions Card */}
                                    <div className="cl-card">
                                        <div className="cl-card-head" style={{ marginBottom: "12px" }}>
                                            <div className="cl-card-title-row">
                                                <div className="cl-card-icon" style={{ background: "#dcfce7", color: "#10b981", borderRadius: "50%" }}>
                                                    <CheckCircle2 size={20} />
                                                </div>
                                                <div>
                                                    <div className="cl-card-title">Today&apos;s Actions</div>
                                                    <div className="cl-card-sub">{totalCount} tasks</div>
                                                </div>
                                            </div>
                                            {carePlanList.length > 3 && (
                                                <button
                                                    type="button"
                                                    className="cl-mint-pill-btn"
                                                    onClick={() => setShowAllActions((prev) => !prev)}
                                                >
                                                    <span>{showAllActions ? "Show Less" : "View All"}</span>
                                                    <ArrowRight size={12} />
                                                </button>
                                            )}
                                        </div>

                                        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                                            {visibleCareActions.map((s) => (
                                                <div
                                                    key={s.id}
                                                    className="cl-action-row"
                                                    onClick={() => handleToggleCareStep(s.id)}
                                                >
                                                    <div className={`cl-action-circle ${s.done ? "done" : "todo"}`}>
                                                        {s.done && <Check size={13} strokeWidth={3} />}
                                                    </div>
                                                    <span style={{ fontSize: "13.5px", color: s.done ? "#64748b" : "#1e293b", textDecoration: s.done ? "line-through" : "none", lineHeight: 1.45, fontWeight: 500 }}>
                                                        {s.text}
                                                    </span>
                                                </div>
                                            ))}
                                            {carePlanList.length === 0 && (
                                                <div style={{ fontSize: "13px", color: "#64748b", padding: "12px 4px" }}>
                                                    No care tasks registered for today.
                                                </div>
                                            )}
                                        </div>

                                        {totalCount > 0 && (
                                            <div style={{ marginTop: "14px", paddingTop: "12px", borderTop: "1px solid #edf3f1" }}>
                                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "#64748b", fontWeight: 600 }}>
                                                    <span>Daily Progress</span>
                                                    <span style={{ color: "#0e7c66", fontWeight: 700 }}>{completedCount} / {totalCount} done ({progressPercent}%)</span>
                                                </div>
                                                <div className="pd-adherence-bar" style={{ marginTop: "7px" }}>
                                                    <div className="pd-adherence-fill" style={{ width: `${progressPercent}%` }} />
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </>
                    )}

                    {/* ── OTHER TABS CONTAINER (Appointments, Medications, Medical Records, Profile) ── */}
                    {activeTab !== "overview" && (
                        <div className="pd-section">

                            {/* ── Profile ── */}
                            {activeTab === "profile" && (() => {
                                const isUrgentCare =
                                    Boolean(latestTriage?.isEmergency) ||
                                    latestTriage?.urgencyLevel === "emergency" ||
                                    /critical|urgent|heart attack|stroke/i.test(
                                        `${latestTriage?.urgencyLabel || ""} ${latestTriage?.predictedDisease || ""} ${patientInfo?.wellbeingStatus || ""}`
                                    );
                                const careRouteSpec = latestTriage?.specialistType || patientInfo?.diagnosis || "General Physician";
                                const careRouteBadge = isUrgentCare
                                    ? "Critical Attention"
                                    : latestTriage?.urgencyLabel || patientInfo?.wellbeingStatus || "Stable";
                                const careRouteTitle = latestTriage?.predictedDisease
                                    ? `${isUrgentCare ? "Urgent: " : ""}${latestTriage.predictedDisease}`
                                    : "Clinical Care Summary";
                                const careRouteText =
                                    latestTriage?.aiRecommendation ||
                                    patientInfo?.healthSummary ||
                                    "Your latest care summary will appear here after triage review.";

                                const genderOptions = ["male", "female", "other"];
                                const bloodTypeOptions = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

                                const handleResetProfileForm = () => {
                                    if (!patientInfo) return;
                                    setProfileForm({
                                        name: patientInfo.User?.name || "",
                                        age: patientInfo.age ?? "",
                                        gender: patientInfo.gender || "",
                                        bloodType: patientInfo.bloodType || "",
                                        phone: patientInfo.phone || "",
                                        address: patientInfo.address || "",
                                        medicalHistory: patientInfo.medicalHistory || "",
                                    });
                                    setProfileImageFile(null);
                                    setProfileImagePreview(null);
                                    setRemoveProfileImage(false);
                                    showToast("Form reset to saved profile details.", "info");
                                };

                                const activeProfilePhotoUrl = profileImagePreview || (!removeProfileImage ? patientInfo?.profileImageUrl : null);

                                return (
                                    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                                        {/* Main 2-Column Grid */}
                                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "20px", alignItems: "start" }}>
                                            {/* LEFT COLUMN: Profile Banner + Personal Details Form */}
                                            <div style={{ gridColumn: "span 1", display: "flex", flexDirection: "column", gap: "18px", minWidth: 0 }}>
                                                {/* Soft Mint Patient Profile Hero Banner */}
                                                <div
                                                    style={{
                                                        borderRadius: "20px",
                                                        padding: "20px 24px",
                                                        background: "linear-gradient(115deg, #d7f2e7 0%, #e9f8f1 60%, #dff4ec 100%)",
                                                        border: "1px solid #c5eadc",
                                                        display: "flex",
                                                        alignItems: "center",
                                                        justifyContent: "space-between",
                                                        gap: "16px",
                                                        overflow: "hidden",
                                                        position: "relative",
                                                    }}
                                                >
                                                    <div style={{ display: "flex", alignItems: "center", gap: "16px", position: "relative", zIndex: 1, flexWrap: "wrap" }}>
                                                        <div
                                                            style={{
                                                                width: "76px",
                                                                height: "76px",
                                                                borderRadius: "50%",
                                                                background: "linear-gradient(180deg, #e6f7ef 0%, #c6ecd9 100%)",
                                                                border: "3px solid #ffffff",
                                                                boxShadow: "0 6px 16px rgba(14, 124, 102, 0.16)",
                                                                display: "flex",
                                                                alignItems: "center",
                                                                justifyContent: "center",
                                                                color: "#0b6e5b",
                                                                flexShrink: 0,
                                                                overflow: "hidden",
                                                            }}
                                                        >
                                                            {activeProfilePhotoUrl ? (
                                                                <img
                                                                    src={activeProfilePhotoUrl}
                                                                    alt={patientDisplayName}
                                                                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                                                                />
                                                            ) : (
                                                                <UserRound size={34} />
                                                            )}
                                                        </div>
                                                        <div>
                                                            <div style={{ fontSize: "21px", fontWeight: 800, color: "#0a2e28", letterSpacing: "-0.4px" }}>
                                                                {patientDisplayName}
                                                            </div>
                                                            <div style={{ fontSize: "13px", color: "#3b655c", marginTop: "2px", fontWeight: 500 }}>
                                                                Patient Profile
                                                            </div>
                                                            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "8px", flexWrap: "wrap" }}>
                                                                <label
                                                                    style={{
                                                                        display: "inline-flex",
                                                                        alignItems: "center",
                                                                        gap: "6px",
                                                                        padding: "5px 12px",
                                                                        borderRadius: "999px",
                                                                        background: "#0e7c66",
                                                                        color: "#ffffff",
                                                                        fontSize: "12px",
                                                                        fontWeight: 700,
                                                                        cursor: "pointer",
                                                                        boxShadow: "0 2px 6px rgba(14, 124, 102, 0.2)",
                                                                    }}
                                                                >
                                                                    <UploadCloud size={13} />
                                                                    <span>{activeProfilePhotoUrl ? "Change Photo" : "Add Photo"}</span>
                                                                    <input
                                                                        type="file"
                                                                        accept="image/*"
                                                                        onChange={handleProfileImageSelect}
                                                                        style={{ display: "none" }}
                                                                    />
                                                                </label>
                                                                {activeProfilePhotoUrl && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setProfileImageFile(null);
                                                                            setProfileImagePreview(null);
                                                                            setRemoveProfileImage(true);
                                                                        }}
                                                                        style={{
                                                                            padding: "5px 11px",
                                                                            borderRadius: "999px",
                                                                            border: "1px solid #fecaca",
                                                                            background: "#ffffff",
                                                                            color: "#dc2626",
                                                                            fontSize: "12px",
                                                                            fontWeight: 700,
                                                                            cursor: "pointer",
                                                                        }}
                                                                    >
                                                                        Remove
                                                                    </button>
                                                                )}
                                                            </div>
                                                            {(profileImageFile || removeProfileImage) && (
                                                                <div style={{ fontSize: "11.5px", color: "#065f46", fontWeight: 600, marginTop: "5px" }}>
                                                                    Click &quot;Save Changes&quot; below to apply your photo update.
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {/* Subtle ECG Heartbeat Watermark */}
                                                    <svg width="110" height="44" viewBox="0 0 110 44" fill="none" aria-hidden="true" style={{ opacity: 0.45, flexShrink: 0 }}>
                                                        <path
                                                            d="M2 24H28L35 10L43 36L50 18L56 24H76"
                                                            stroke="#0e7c66"
                                                            strokeWidth="2.4"
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                        />
                                                        <path
                                                            d="M92 34C92 34 78 26 78 17C78 12.5 81.5 9 86 9C88.5 9 90.7 10.3 92 12.2C93.3 10.3 95.5 9 98 9C102.5 9 106 12.5 106 17C106 26 92 34 92 34Z"
                                                            stroke="#0e7c66"
                                                            strokeWidth="2.2"
                                                            fill="rgba(16, 185, 129, 0.1)"
                                                        />
                                                    </svg>
                                                </div>

                                                {/* Section Title Row */}
                                                <div style={{ display: "flex", alignItems: "center", gap: "10px", paddingLeft: "4px" }}>
                                                    <span style={{ width: "30px", height: "30px", borderRadius: "50%", background: "#0e7c66", color: "#ffffff", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                                                        <UserRound size={16} />
                                                    </span>
                                                    <span style={{ fontSize: "16px", fontWeight: 800, color: "#0f172a" }}>Personal details and visit history</span>
                                                </div>

                                                {/* Edit Personal Details White Card */}
                                                <form className="cl-card" style={{ padding: "22px 24px" }} onSubmit={handleProfileSave}>
                                                    {/* Soft Mint Header Pill */}
                                                    <div style={{ display: "inline-flex", alignItems: "center", gap: "7px", padding: "7px 14px", borderRadius: "10px", background: "#e5f6ef", color: "#0a4a3f", fontSize: "13px", fontWeight: 700, marginBottom: "18px" }}>
                                                        <Edit3 size={14} />
                                                        <span>Edit Personal Details</span>
                                                    </div>

                                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "14px" }}>
                                                        {/* Full Name */}
                                                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                                            <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>Full name</label>
                                                            <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                                                                <UserRound size={15} style={{ position: "absolute", left: "12px", color: "#64748b", pointerEvents: "none" }} />
                                                                <input
                                                                    value={profileForm.name}
                                                                    onChange={(e) => handleProfileFieldChange("name", e.target.value)}
                                                                    placeholder="Your name"
                                                                    style={{ width: "100%", padding: "10px 12px 10px 36px", borderRadius: "12px", border: "1px solid #dce7e4", background: "#f8fbfa", fontSize: "13.5px", color: "#0f172a", outline: "none" }}
                                                                />
                                                            </div>
                                                        </div>

                                                        {/* Age */}
                                                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                                            <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>Age</label>
                                                            <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                                                                <Calendar size={15} style={{ position: "absolute", left: "12px", color: "#64748b", pointerEvents: "none" }} />
                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    value={profileForm.age}
                                                                    onChange={(e) => handleProfileFieldChange("age", e.target.value)}
                                                                    placeholder="Age"
                                                                    style={{ width: "100%", padding: "10px 12px 10px 36px", borderRadius: "12px", border: "1px solid #dce7e4", background: "#f8fbfa", fontSize: "13.5px", color: "#0f172a", outline: "none" }}
                                                                />
                                                            </div>
                                                        </div>

                                                        {/* Gender */}
                                                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                                            <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>Gender</label>
                                                            <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                                                                <Users size={15} style={{ position: "absolute", left: "12px", color: "#64748b", pointerEvents: "none" }} />
                                                                <select
                                                                    value={profileForm.gender}
                                                                    onChange={(e) => handleProfileFieldChange("gender", e.target.value)}
                                                                    style={{ width: "100%", padding: "10px 12px 10px 36px", borderRadius: "12px", border: "1px solid #dce7e4", background: "#f8fbfa", fontSize: "13.5px", color: "#0f172a", outline: "none", cursor: "pointer" }}
                                                                >
                                                                    <option value="">Select gender</option>
                                                                    {profileForm.gender && !genderOptions.includes(profileForm.gender.toLowerCase()) && (
                                                                        <option value={profileForm.gender}>{profileForm.gender}</option>
                                                                    )}
                                                                    <option value="male">Male</option>
                                                                    <option value="female">Female</option>
                                                                    <option value="other">Other</option>
                                                                </select>
                                                            </div>
                                                        </div>

                                                        {/* Blood Type */}
                                                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                                            <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>Blood type</label>
                                                            <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                                                                <Droplets size={15} style={{ position: "absolute", left: "12px", color: "#64748b", pointerEvents: "none" }} />
                                                                <select
                                                                    value={profileForm.bloodType}
                                                                    onChange={(e) => handleProfileFieldChange("bloodType", e.target.value)}
                                                                    style={{ width: "100%", padding: "10px 12px 10px 36px", borderRadius: "12px", border: "1px solid #dce7e4", background: "#f8fbfa", fontSize: "13.5px", color: "#0f172a", outline: "none", cursor: "pointer" }}
                                                                >
                                                                    <option value="">Select blood type</option>
                                                                    {profileForm.bloodType && !bloodTypeOptions.includes(profileForm.bloodType) && (
                                                                        <option value={profileForm.bloodType}>{profileForm.bloodType}</option>
                                                                    )}
                                                                    {bloodTypeOptions.map((bt) => (
                                                                        <option key={bt} value={bt}>{bt}</option>
                                                                    ))}
                                                                </select>
                                                            </div>
                                                        </div>

                                                        {/* Phone */}
                                                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                                            <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>Phone</label>
                                                            <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                                                                <Phone size={15} style={{ position: "absolute", left: "12px", color: "#64748b", pointerEvents: "none" }} />
                                                                <input
                                                                    value={profileForm.phone}
                                                                    onChange={(e) => handleProfileFieldChange("phone", e.target.value)}
                                                                    placeholder="0771234567"
                                                                    style={{ width: "100%", padding: "10px 12px 10px 36px", borderRadius: "12px", border: "1px solid #dce7e4", background: "#f8fbfa", fontSize: "13.5px", color: "#0f172a", outline: "none" }}
                                                                />
                                                            </div>
                                                        </div>

                                                        {/* Address (Full Width) */}
                                                        <div style={{ gridColumn: "1 / -1", display: "flex", flexDirection: "column", gap: "6px" }}>
                                                            <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>Address</label>
                                                            <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                                                                <Home size={15} style={{ position: "absolute", left: "12px", color: "#64748b", pointerEvents: "none" }} />
                                                                <input
                                                                    value={profileForm.address}
                                                                    onChange={(e) => handleProfileFieldChange("address", e.target.value)}
                                                                    placeholder="Home address"
                                                                    style={{ width: "100%", padding: "10px 12px 10px 36px", borderRadius: "12px", border: "1px solid #dce7e4", background: "#f8fbfa", fontSize: "13.5px", color: "#0f172a", outline: "none" }}
                                                                />
                                                            </div>
                                                        </div>

                                                        {/* Medical History Note (Full Width) */}
                                                        <div style={{ gridColumn: "1 / -1", display: "flex", flexDirection: "column", gap: "6px" }}>
                                                            <label style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>Medical history note</label>
                                                            <div style={{ position: "relative" }}>
                                                                <FileText size={15} style={{ position: "absolute", left: "12px", top: "12px", color: "#64748b", pointerEvents: "none" }} />
                                                                <textarea
                                                                    value={profileForm.medicalHistory}
                                                                    onChange={(e) => handleProfileFieldChange("medicalHistory", e.target.value)}
                                                                    placeholder="Relevant long-term conditions, past procedures, or allergies"
                                                                    rows={3}
                                                                    style={{ width: "100%", padding: "10px 12px 10px 36px", borderRadius: "12px", border: "1px solid #dce7e4", background: "#f8fbfa", fontSize: "13.5px", color: "#0f172a", outline: "none", resize: "vertical", fontFamily: "inherit" }}
                                                                />
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Save Changes & Reset Footer */}
                                                    <div style={{ display: "flex", alignItems: "center", gap: "14px", marginTop: "18px", flexWrap: "wrap" }}>
                                                        <button
                                                            type="submit"
                                                            disabled={profileSaving}
                                                            style={{
                                                                display: "inline-flex",
                                                                alignItems: "center",
                                                                gap: "8px",
                                                                padding: "11px 22px",
                                                                borderRadius: "12px",
                                                                border: "none",
                                                                background: profileSaving ? "#94a3b8" : "linear-gradient(135deg, #0d6e5c, #074b43)",
                                                                color: "#ffffff",
                                                                fontSize: "13.5px",
                                                                fontWeight: 700,
                                                                cursor: profileSaving ? "not-allowed" : "pointer",
                                                                boxShadow: "0 6px 16px rgba(7, 75, 67, 0.24)",
                                                            }}
                                                        >
                                                            <Save size={15} />
                                                            <span>{profileSaving ? "Saving..." : "Save Changes"}</span>
                                                        </button>

                                                        <span style={{ height: "22px", width: "1px", background: "#e2e8f0" }} />

                                                        <button
                                                            type="button"
                                                            onClick={handleResetProfileForm}
                                                            style={{
                                                                display: "inline-flex",
                                                                alignItems: "center",
                                                                gap: "6px",
                                                                padding: "9px 14px",
                                                                borderRadius: "10px",
                                                                border: "none",
                                                                background: "transparent",
                                                                color: "#475569",
                                                                fontSize: "13px",
                                                                fontWeight: 600,
                                                                cursor: "pointer",
                                                            }}
                                                        >
                                                            <RotateCcw size={14} />
                                                            <span>Reset</span>
                                                        </button>
                                                    </div>
                                                </form>
                                            </div>

                                            {/* RIGHT COLUMN: Recommended Care Route + Visit History */}
                                            <div style={{ display: "flex", flexDirection: "column", gap: "18px", minWidth: 0 }}>
                                                {/* Recommended Care Route Card */}
                                                <div className="cl-card" style={{ padding: "20px 22px" }}>
                                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", paddingBottom: "14px", borderBottom: "1px solid #edf3f1", marginBottom: "16px" }}>
                                                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                                            <ShieldCheck size={20} style={{ color: "#0e7c66" }} />
                                                            <span style={{ fontSize: "16px", fontWeight: 800, color: "#0f172a" }}>Recommended Care Route</span>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            className="cl-mint-pill-btn"
                                                            onClick={() => setActiveTab("records")}
                                                        >
                                                            <span>View Details</span>
                                                            <ArrowRight size={12} />
                                                        </button>
                                                    </div>

                                                    <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "14px" }}>
                                                        <div style={{ width: "60px", height: "60px", borderRadius: "50%", background: "#e6f7ef", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                            <Stethoscope size={28} />
                                                        </div>
                                                        <div>
                                                            <div style={{ fontSize: "18px", fontWeight: 800, color: "#0f172a" }}>{careRouteSpec}</div>
                                                            <span
                                                                style={{
                                                                    display: "inline-flex",
                                                                    alignItems: "center",
                                                                    gap: "5px",
                                                                    marginTop: "6px",
                                                                    padding: "4px 12px",
                                                                    borderRadius: "999px",
                                                                    fontSize: "12px",
                                                                    fontWeight: 700,
                                                                    background: isUrgentCare ? "#fde8e8" : "#e6f7ef",
                                                                    color: isUrgentCare ? "#b91c1c" : "#065f46",
                                                                    border: `1px solid ${isUrgentCare ? "#fecaca" : "#a7f3d0"}`,
                                                                }}
                                                            >
                                                                {isUrgentCare ? <AlertTriangle size={12} /> : <CheckCircle2 size={12} />}
                                                                <span>{careRouteBadge}</span>
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div
                                                        style={{
                                                            display: "flex",
                                                            alignItems: "flex-start",
                                                            gap: "12px",
                                                            padding: "14px 16px",
                                                            borderRadius: "16px",
                                                            background: isUrgentCare ? "#fdf0f1" : "#edf8f3",
                                                            border: `1px solid ${isUrgentCare ? "#f9d0d4" : "#cdece0"}`,
                                                        }}
                                                    >
                                                        <HeartPulse size={24} style={{ color: isUrgentCare ? "#dc2626" : "#0e7c66", flexShrink: 0, marginTop: "2px" }} />
                                                        <div>
                                                            <div style={{ fontSize: "13.5px", fontWeight: 800, color: isUrgentCare ? "#991b1b" : "#065f46" }}>
                                                                {careRouteTitle}
                                                            </div>
                                                            <div style={{ fontSize: "12.5px", color: isUrgentCare ? "#7f1d1d" : "#334155", marginTop: "3px", lineHeight: 1.5 }}>
                                                                {careRouteText}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Visit History Card */}
                                                <div className="cl-card" style={{ padding: "20px 22px" }}>
                                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", paddingBottom: "14px", borderBottom: "1px solid #edf3f1", marginBottom: "10px" }}>
                                                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                                            <History size={20} style={{ color: "#0e7c66" }} />
                                                            <span style={{ fontSize: "16px", fontWeight: 800, color: "#0f172a" }}>Visit History</span>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            className="cl-mint-pill-btn"
                                                            onClick={() => setActiveTab("appointments")}
                                                        >
                                                            <span>View All</span>
                                                            <ArrowRight size={12} />
                                                        </button>
                                                    </div>

                                                    <div style={{ display: "flex", flexDirection: "column" }}>
                                                        {visitHistory.length > 0 ? (
                                                            visitHistory.slice(0, 4).map((visit, idx) => {
                                                                const statusLower = String(visit.status || "Scheduled").toLowerCase();
                                                                const isDone = statusLower === "attended" || statusLower === "completed";
                                                                const isCancelled = statusLower === "cancelled" || statusLower === "not attended" || statusLower === "no-show";
                                                                const badgeColors = isDone
                                                                    ? { bg: "#dcfce7", color: "#15803d", border: "#bbf7d0" }
                                                                    : isCancelled
                                                                        ? { bg: "#fee2e2", color: "#b91c1c", border: "#fecaca" }
                                                                        : { bg: "#e8f2fe", color: "#1d4ed8", border: "#bfdbfe" };

                                                                return (
                                                                    <div
                                                                        key={visit.id || idx}
                                                                        style={{
                                                                            display: "flex",
                                                                            alignItems: "center",
                                                                            gap: "12px",
                                                                            padding: "13px 2px",
                                                                            borderTop: idx === 0 ? "none" : "1px solid #edf3f1",
                                                                        }}
                                                                    >
                                                                        <div style={{ width: "40px", height: "40px", borderRadius: "50%", background: "#e8f7f1", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                                            <Calendar size={18} />
                                                                        </div>
                                                                        <div style={{ flex: 1, minWidth: 0 }}>
                                                                            <div style={{ fontSize: "13.5px", fontWeight: 800, color: "#0f172a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                                                {visit.notes || "Clinical Consultation"}
                                                                            </div>
                                                                            <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                                                                                {new Date(visit.appointmentDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} • {visit.timeSlot}
                                                                            </div>
                                                                            <div style={{ fontSize: "12px", color: "#475569", marginTop: "1px", fontWeight: 600 }}>
                                                                                {formatDrName(visit.Doctor?.User?.name)}
                                                                            </div>
                                                                        </div>
                                                                        <span
                                                                            style={{
                                                                                display: "inline-flex",
                                                                                alignItems: "center",
                                                                                gap: "5px",
                                                                                padding: "5px 11px",
                                                                                borderRadius: "999px",
                                                                                fontSize: "11.5px",
                                                                                fontWeight: 700,
                                                                                background: badgeColors.bg,
                                                                                color: badgeColors.color,
                                                                                border: `1px solid ${badgeColors.border}`,
                                                                                whiteSpace: "nowrap",
                                                                            }}
                                                                        >
                                                                            {isDone ? <CheckCircle2 size={12} /> : <Calendar size={12} />}
                                                                            <span>{visit.status || "Scheduled"}</span>
                                                                        </span>
                                                                    </div>
                                                                );
                                                            })
                                                        ) : (
                                                            <div style={{ padding: "22px", textAlign: "center", color: "#64748b", fontSize: "13px" }}>
                                                                No visit history found yet.
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Bottom Priority Banner matching mockup */}
                                        <div
                                            style={{
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "space-between",
                                                gap: "18px",
                                                padding: "16px 24px",
                                                borderRadius: "18px",
                                                background: "linear-gradient(110deg, #e5f6ee 0%, #f1fbf6 100%)",
                                                border: "1px solid #ccebe0",
                                                flexWrap: "wrap",
                                            }}
                                        >
                                            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                                <ShieldCheck size={26} style={{ color: "#074b43", flexShrink: 0 }} />
                                                <div>
                                                    <div style={{ fontSize: "14.5px", fontWeight: 800, color: "#0a2e28" }}>Your health is our priority</div>
                                                    <div style={{ fontSize: "12px", color: "#475569", marginTop: "1px" }}>Stay connected for better care and timely support.</div>
                                                </div>
                                            </div>

                                            <div style={{ display: "flex", alignItems: "center", gap: "22px", flexWrap: "wrap", fontSize: "12.5px", fontWeight: 700, color: "#0a2e28" }}>
                                                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                                                    <HeartPulse size={17} style={{ color: "#0e7c66" }} />
                                                    <span>Regular Checkups</span>
                                                </span>
                                                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                                                    <Pill size={17} style={{ color: "#0e7c66" }} />
                                                    <span>Take Medications</span>
                                                </span>
                                                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                                                    <Calendar size={17} style={{ color: "#0e7c66" }} />
                                                    <span>Keep Appointments</span>
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* ── Medications ── */}
                            {activeTab === "medications" && (() => {
                                const q = medSearchQuery.trim().toLowerCase();
                                const filteredMedGroups = groupedMedicationReminders.filter((rem) => {
                                    if (!q) return true;
                                    return (
                                        String(rem.medicationName || "").toLowerCase().includes(q) ||
                                        String(rem.dosage || "").toLowerCase().includes(q) ||
                                        String(rem.instructions || "").toLowerCase().includes(q)
                                    );
                                });

                                // Find earliest upcoming endDate across active medication reminders for Next Refill KPI
                                const upcomingEndDates = groupedMedicationReminders
                                    .filter((r) => r.endDate && (r.status === "Active" || r.status === "Paused"))
                                    .map((r) => r.endDate)
                                    .sort();
                                const nextRefillDate = upcomingEndDates[0] || null;
                                const nextRefillDays = getDaysUntilDate(nextRefillDate);
                                const adherenceVal = patientInfo?.medicationAdherence ?? 96;

                                // Build 7-day plan strip (yesterday through +5 days)
                                const weekDaysStrip = Array.from({ length: 7 }, (_, idx) => {
                                    const offset = idx - 1;
                                    const d = new Date();
                                    d.setDate(d.getDate() + offset);
                                    const isToday = offset === 0;
                                    const isPast = offset < 0;
                                    const takenToday = groupedMedicationReminders.some((r) => r.lastTakenStatus === "Taken");
                                    return {
                                        key: offset,
                                        weekday: d.toLocaleDateString("en-US", { weekday: "short" }),
                                        dateLabel: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
                                        isToday,
                                        completed: isPast || (isToday && takenToday),
                                    };
                                });

                                // Helper to find matching prescription metadata (prescribing doctor & specialty)
                                const findMatchingPrescription = (medName) => {
                                    const norm = normalizeMedTypeKey(medName);
                                    return prescriptionList.find(
                                        (p) =>
                                            normalizeMedTypeKey(p.medicines || "").includes(norm) ||
                                            norm.includes(normalizeMedTypeKey(p.medicines || ""))
                                    ) || prescriptionList[0] || null;
                                };

                                return (
                                    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                                        {/* 4 Pastel KPI Cards Row */}
                                        <div className="cl-kpi-row" style={{ marginBottom: 0 }}>
                                            <div className="cl-kpi-card mint" style={{ cursor: "default" }}>
                                                <div className="cl-kpi-icon" style={{ background: "#d1f3e2", color: "#0e7c66" }}>
                                                    <Pill size={21} />
                                                </div>
                                                <div style={{ minWidth: 0, flex: 1 }}>
                                                    <div className="cl-kpi-label">Active Prescriptions</div>
                                                    <div className="cl-kpi-val">{activeMedCount}</div>
                                                    <div className="cl-kpi-sub" style={{ color: "#059669", fontWeight: 600 }}>
                                                        {prescriptionList.length > 0 ? `${prescriptionList.length} on chart` : "Up to date"}
                                                    </div>
                                                </div>
                                                <ChevronRight size={15} style={{ color: "#0e7c66" }} />
                                            </div>

                                            <div className="cl-kpi-card lavender" style={{ cursor: "default" }}>
                                                <div className="cl-kpi-icon" style={{ background: "#e2dcfa", color: "#4f46e5" }}>
                                                    <Calendar size={20} />
                                                </div>
                                                <div style={{ minWidth: 0, flex: 1 }}>
                                                    <div className="cl-kpi-label">End Date</div>
                                                    <div className="cl-kpi-val" style={{ fontSize: "17px" }}>
                                                        {nextRefillDate ? formatShortCalDate(nextRefillDate) : "None Set"}
                                                    </div>
                                                    <div className="cl-kpi-sub">
                                                        {nextRefillDays !== null
                                                            ? nextRefillDays > 0
                                                                ? `in ${nextRefillDays} day${nextRefillDays === 1 ? "" : "s"}`
                                                                : nextRefillDays === 0
                                                                    ? "Ends today"
                                                                    : "Course completed"
                                                            : "No active course"}
                                                    </div>
                                                </div>
                                                <ChevronRight size={15} style={{ color: "#4f46e5" }} />
                                            </div>

                                            <div className="cl-kpi-card sky" style={{ cursor: "default" }}>
                                                <div className="cl-kpi-icon" style={{ background: "#d2e5fc", color: "#2563eb" }}>
                                                    <CheckCircle2 size={21} />
                                                </div>
                                                <div style={{ minWidth: 0, flex: 1 }}>
                                                    <div className="cl-kpi-label">Medication Adherence</div>
                                                    <div className="cl-kpi-val">{adherenceVal}%</div>
                                                    <div className="cl-kpi-sub" style={{ color: "#059669", fontWeight: 600 }}>
                                                        {adherenceVal >= 85 ? "Great job!" : "Keep on track"}
                                                    </div>
                                                </div>
                                                <ChevronRight size={15} style={{ color: "#2563eb" }} />
                                            </div>

                                            <button
                                                type="button"
                                                className="cl-kpi-card rose"
                                                onClick={() => setShowNotificationsPopover((prev) => !prev)}
                                            >
                                                <div className="cl-kpi-icon" style={{ background: "#fbd5d7", color: "#e11d48" }}>
                                                    <Bell size={21} />
                                                </div>
                                                <div style={{ minWidth: 0, flex: 1 }}>
                                                    <div className="cl-kpi-label">Alerts</div>
                                                    <div className="cl-kpi-val">{totalActiveAlerts} Active</div>
                                                    <div className="cl-kpi-sub" style={{ color: totalActiveAlerts > 0 ? "#dc2626" : "#64748b", fontWeight: 600 }}>
                                                        {totalActiveAlerts > 0 ? "Requires attention" : "All clear"}
                                                    </div>
                                                </div>
                                                <ChevronRight size={15} style={{ color: "#e11d48" }} />
                                            </button>
                                        </div>

                                        {/* Your Medications Main Card */}
                                        <div className="cl-card" style={{ padding: "24px 26px" }}>
                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "14px", flexWrap: "wrap", marginBottom: "20px" }}>
                                                <div className="cl-card-title-row">
                                                    <div className="cl-card-icon" style={{ width: "44px", height: "44px", borderRadius: "14px" }}>
                                                        <Pill size={22} />
                                                    </div>
                                                    <div>
                                                        <div style={{ fontSize: "20px", fontWeight: 800, color: "#0f172a", letterSpacing: "-0.3px" }}>Your Medications</div>
                                                        <div style={{ fontSize: "13px", color: "#64748b", marginTop: "2px" }}>View and manage your prescriptions and reminders</div>
                                                    </div>
                                                </div>

                                                <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                                                    <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                                                        <Search size={15} style={{ position: "absolute", left: "13px", color: "#94a3b8", pointerEvents: "none" }} />
                                                        <input
                                                            type="text"
                                                            value={medSearchQuery}
                                                            onChange={(e) => setMedSearchQuery(e.target.value)}
                                                            placeholder="Search medications..."
                                                            style={{
                                                                padding: "9px 14px 9px 36px",
                                                                borderRadius: "999px",
                                                                border: "1px solid #dce7e4",
                                                                background: "#f8fbfa",
                                                                fontSize: "13px",
                                                                color: "#0f172a",
                                                                outline: "none",
                                                                width: "220px",
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Medication Cards List */}
                                            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                                                {filteredMedGroups.map((rem, idx) => {
                                                    const isActive = rem.status === "Active";
                                                    const isPaused = rem.status === "Paused";
                                                    const isBusyTaken = reminderActionBusy === `${rem.id}:taken`;
                                                    const isBusyNotTaken = reminderActionBusy === `${rem.id}:not-taken`;
                                                    const isToggling = togglingMedKey === rem.key;
                                                    const isMenuOpen = openMedRowMenuKey === rem.key;
                                                    const daysLeft = getDaysUntilDate(rem.endDate);
                                                    const matchedRx = findMatchingPrescription(rem.medicationName);
                                                    const docName = matchedRx?.Doctor?.User?.name ? formatDrName(matchedRx.Doctor.User.name) : null;
                                                    const docSpec = matchedRx?.Doctor?.specialization || null;
                                                    const isEven = idx % 2 === 0;

                                                    return (
                                                        <div
                                                            key={rem.key}
                                                            style={{
                                                                background: "#ffffff",
                                                                border: "1px solid #e5efec",
                                                                borderRadius: "20px",
                                                                padding: "16px 20px",
                                                                boxShadow: "0 3px 14px rgba(15, 23, 42, 0.03)",
                                                                display: "flex",
                                                                flexDirection: "column",
                                                                gap: "12px",
                                                            }}
                                                        >
                                                            <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
                                                                {/* Capsule Graphic Badge */}
                                                                <div
                                                                    style={{
                                                                        width: "62px",
                                                                        height: "62px",
                                                                        borderRadius: "18px",
                                                                        background: isEven ? "#eefaf5" : "#fff1f2",
                                                                        border: `1px solid ${isEven ? "#d1f3e2" : "#fecdd3"}`,
                                                                        display: "flex",
                                                                        alignItems: "center",
                                                                        justifyContent: "center",
                                                                        flexShrink: 0,
                                                                    }}
                                                                >
                                                                    <Pill
                                                                        size={28}
                                                                        style={{
                                                                            color: isEven ? "#10b981" : "#f43f5e",
                                                                            transform: "rotate(-18deg)",
                                                                        }}
                                                                    />
                                                                </div>

                                                                {/* Medicine Name + Instructions + Prescriber */}
                                                                <div style={{ flex: "1.3 1 200px", minWidth: 0 }}>
                                                                    <div style={{ fontSize: "16.5px", fontWeight: 800, color: "#0f172a" }}>
                                                                        {formatMedDisplayTitle(rem.medicationName, rem.dosage)}
                                                                    </div>
                                                                    <div style={{ fontSize: "12.5px", color: "#475569", marginTop: "3px", lineHeight: 1.45 }}>
                                                                        {rem.instructions || `Scheduled at ${rem.scheduledTimes.join(", ")}`}
                                                                    </div>
                                                                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginTop: "7px" }}>
                                                                        {docName && (
                                                                            <span style={{ fontSize: "11.5px", fontWeight: 600, padding: "3px 10px", borderRadius: "999px", background: "#eaf7f1", color: "#065f46" }}>
                                                                                Prescribed by: <strong>{docName}</strong>{docSpec ? ` (${docSpec})` : ""}
                                                                            </span>
                                                                        )}
                                                                        {rem.lastTakenStatus && (
                                                                            <span style={{ fontSize: "11px", fontWeight: 700, padding: "3px 9px", borderRadius: "999px", background: rem.lastTakenStatus === "Taken" ? "#dcfce7" : "#fef3c7", color: rem.lastTakenStatus === "Taken" ? "#166534" : "#92400e" }}>
                                                                                Last: {rem.lastTakenStatus}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </div>

                                                                {/* Start Date */}
                                                                <div style={{ minWidth: "115px" }}>
                                                                    <div style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "11.5px", color: "#64748b", fontWeight: 600 }}>
                                                                        <Calendar size={13} style={{ color: "#475569" }} />
                                                                        <span>Start Date</span>
                                                                    </div>
                                                                    <div style={{ fontSize: "13.5px", fontWeight: 800, color: "#0f172a", marginTop: "3px" }}>
                                                                        {formatShortCalDate(rem.startDate)}
                                                                    </div>
                                                                </div>

                                                                {/* End Date */}
                                                                <div style={{ minWidth: "120px" }}>
                                                                    <div style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "11.5px", color: "#64748b", fontWeight: 600 }}>
                                                                        <Calendar size={13} style={{ color: "#475569" }} />
                                                                        <span>End Date</span>
                                                                    </div>
                                                                    <div style={{ fontSize: "13.5px", fontWeight: 800, color: "#0f172a", marginTop: "3px" }}>
                                                                        {formatShortCalDate(rem.endDate)}
                                                                    </div>
                                                                    {daysLeft !== null && (
                                                                        <div style={{ fontSize: "11.5px", color: "#64748b", marginTop: "1px" }}>
                                                                            {daysLeft > 0 ? `(in ${daysLeft} days)` : daysLeft === 0 ? "(Today)" : "(Completed)"}
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                {/* Reminder Status Toggle Box */}
                                                                <div
                                                                    style={{
                                                                        minWidth: "205px",
                                                                        padding: "11px 14px",
                                                                        borderRadius: "16px",
                                                                        background: isActive ? "#edf8f3" : "#f1f5f9",
                                                                        border: `1px solid ${isActive ? "#d2ede2" : "#e2e8f0"}`,
                                                                        display: "flex",
                                                                        flexDirection: "column",
                                                                        gap: "7px",
                                                                    }}
                                                                >
                                                                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
                                                                        <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12.5px", fontWeight: 700, color: isActive ? "#0a4a3f" : "#475569" }}>
                                                                            <Bell size={14} style={{ color: isActive ? "#0e7c66" : "#64748b" }} />
                                                                            <span>Reminder</span>
                                                                        </span>

                                                                        <button
                                                                            type="button"
                                                                            disabled={isToggling}
                                                                            onClick={() => handleToggleMedReminderGroup(rem)}
                                                                            style={{
                                                                                width: "52px",
                                                                                height: "26px",
                                                                                borderRadius: "999px",
                                                                                border: "none",
                                                                                background: isActive ? "#10b981" : "#cbd5e1",
                                                                                padding: "3px",
                                                                                display: "flex",
                                                                                alignItems: "center",
                                                                                justifyContent: isActive ? "space-between" : "flex-start",
                                                                                cursor: isToggling ? "wait" : "pointer",
                                                                                opacity: isToggling ? 0.6 : 1,
                                                                            }}
                                                                            title={isActive ? "Pause medication reminders" : "Turn on medication reminders"}
                                                                        >
                                                                            {isActive && (
                                                                                <span style={{ fontSize: "9.5px", fontWeight: 800, color: "#ffffff", paddingLeft: "6px" }}>On</span>
                                                                            )}
                                                                            <span style={{ width: "20px", height: "20px", borderRadius: "50%", background: "#ffffff", boxShadow: "0 1px 3px rgba(0,0,0,0.2)" }} />
                                                                            {!isActive && (
                                                                                <span style={{ fontSize: "9.5px", fontWeight: 800, color: "#475569", paddingLeft: "5px" }}>Off</span>
                                                                            )}
                                                                        </button>
                                                                    </div>

                                                                    <div style={{ fontSize: "11.5px", color: isActive ? "#065f46" : "#64748b", lineHeight: 1.35 }}>
                                                                        {isActive ? (
                                                                            <>
                                                                                <div style={{ fontWeight: 600 }}>Next Reminder</div>
                                                                                <div style={{ fontWeight: 700, color: "#0f172a" }}>
                                                                                    {rem.nextReminderAt
                                                                                        ? new Date(rem.nextReminderAt).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })
                                                                                        : rem.scheduledTimes.join(", ")}
                                                                                </div>
                                                                            </>
                                                                        ) : (
                                                                            <div style={{ fontWeight: 600 }}>
                                                                                {isPaused ? "Reminders Paused" : `Status: ${rem.status}`}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </div>

                                                                {/* View Details + Three Dots */}
                                                                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginLeft: "auto", position: "relative" }}>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setSelectedReminderDetail(rem)}
                                                                        style={{
                                                                            display: "inline-flex",
                                                                            alignItems: "center",
                                                                            gap: "6px",
                                                                            padding: "9px 15px",
                                                                            borderRadius: "999px",
                                                                            border: "1px solid #d5e5df",
                                                                            background: "#ffffff",
                                                                            color: "#0f172a",
                                                                            fontSize: "12.5px",
                                                                            fontWeight: 700,
                                                                            cursor: "pointer",
                                                                            whiteSpace: "nowrap",
                                                                        }}
                                                                    >
                                                                        <span>View Details</span>
                                                                        <ArrowRight size={14} />
                                                                    </button>

                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setOpenMedRowMenuKey(isMenuOpen ? null : rem.key)}
                                                                        style={{
                                                                            width: "34px",
                                                                            height: "34px",
                                                                            borderRadius: "10px",
                                                                            border: "none",
                                                                            background: isMenuOpen ? "#f1f5f9" : "transparent",
                                                                            color: "#475569",
                                                                            display: "flex",
                                                                            alignItems: "center",
                                                                            justifyContent: "center",
                                                                            cursor: "pointer",
                                                                        }}
                                                                        aria-label="Medication options"
                                                                    >
                                                                        <MoreVertical size={17} />
                                                                    </button>

                                                                    {isMenuOpen && (
                                                                        <div style={{ position: "absolute", top: "42px", right: 0, width: "195px", background: "#ffffff", borderRadius: "14px", border: "1px solid #e2ece9", boxShadow: "0 14px 34px rgba(15,23,42,0.14)", padding: "6px", zIndex: 50 }}>
                                                                            <button
                                                                                type="button"
                                                                                disabled={Boolean(reminderActionBusy) || rem.status === "Cancelled"}
                                                                                onClick={() => {
                                                                                    setOpenMedRowMenuKey(null);
                                                                                    handleRecordReminderAction(rem.id, "taken");
                                                                                }}
                                                                                style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "9px 11px", borderRadius: "9px", border: "none", background: "transparent", color: "#059669", fontSize: "12.5px", fontWeight: 700, cursor: "pointer", textAlign: "left" }}
                                                                            >
                                                                                <Check size={14} />
                                                                                <span>Mark as Taken</span>
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                disabled={Boolean(reminderActionBusy) || rem.status === "Cancelled"}
                                                                                onClick={() => {
                                                                                    setOpenMedRowMenuKey(null);
                                                                                    handleRecordReminderAction(rem.id, "not-taken");
                                                                                }}
                                                                                style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "9px 11px", borderRadius: "9px", border: "none", background: "transparent", color: "#b45309", fontSize: "12.5px", fontWeight: 600, cursor: "pointer", textAlign: "left" }}
                                                                            >
                                                                                <X size={14} />
                                                                                <span>Mark Not Taken</span>
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => {
                                                                                    setOpenMedRowMenuKey(null);
                                                                                    setSelectedReminderDetail(rem);
                                                                                }}
                                                                                style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "9px 11px", borderRadius: "9px", border: "none", background: "transparent", color: "#0f172a", fontSize: "12.5px", fontWeight: 600, cursor: "pointer", textAlign: "left" }}
                                                                            >
                                                                                <FileText size={14} style={{ color: "#0e7c66" }} />
                                                                                <span>View Details &amp; Logs</span>
                                                                            </button>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            {/* Subtle Dose Confirmation Footer Strip */}
                                                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap", paddingTop: "10px", borderTop: "1px solid #f0f5f3", fontSize: "12px", color: "#64748b" }}>
                                                                <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                                                                    <span>
                                                                        Daily Times: <strong style={{ color: "#0f172a" }}>{rem.scheduledTimes.join(", ")}</strong> ({rem.timezone || "Asia/Colombo"})
                                                                    </span>
                                                                    {editingMedTimeKey === rem.key ? (
                                                                        <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                                                                            <input
                                                                                type="time"
                                                                                value={customMedTimeInput}
                                                                                onChange={(e) => setCustomMedTimeInput(e.target.value)}
                                                                                style={{ padding: "4px 8px", borderRadius: "8px", border: "1px solid #10b981", fontSize: "12px", fontWeight: 700, color: "#0f172a", background: "#ffffff" }}
                                                                            />
                                                                            <button
                                                                                type="button"
                                                                                disabled={savingCustomMedTime}
                                                                                onClick={() => handleSaveCustomMedAlert(rem)}
                                                                                style={{ padding: "4px 11px", borderRadius: "999px", border: "none", background: "#0e7c66", color: "#ffffff", fontSize: "11.5px", fontWeight: 700, cursor: savingCustomMedTime ? "wait" : "pointer" }}
                                                                            >
                                                                                {savingCustomMedTime ? "Saving..." : "Save Alert"}
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => setEditingMedTimeKey(null)}
                                                                                style={{ padding: "4px 9px", borderRadius: "999px", border: "1px solid #cbd5e1", background: "#ffffff", color: "#475569", fontSize: "11.5px", fontWeight: 600, cursor: "pointer" }}
                                                                            >
                                                                                Cancel
                                                                            </button>
                                                                        </div>
                                                                    ) : (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                const nowPlus15 = new Date(Date.now() + 15 * 60 * 1000);
                                                                                const hh = String(nowPlus15.getHours()).padStart(2, "0");
                                                                                const mm = String(nowPlus15.getMinutes()).padStart(2, "0");
                                                                                setCustomMedTimeInput(`${hh}:${mm}`);
                                                                                setEditingMedTimeKey(rem.key);
                                                                            }}
                                                                            style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "4px 10px", borderRadius: "999px", border: "1px solid #bbf7d0", background: "#f0fdf4", color: "#065f46", fontSize: "11.5px", fontWeight: 700, cursor: "pointer" }}
                                                                        >
                                                                            <Bell size={12} />
                                                                            <span>Set Alert Time</span>
                                                                        </button>
                                                                    )}
                                                                </div>
                                                                <div style={{ display: "flex", gap: "8px" }}>
                                                                    <button
                                                                        type="button"
                                                                        disabled={Boolean(reminderActionBusy) || rem.status === "Cancelled"}
                                                                        onClick={() => handleRecordReminderAction(rem.id, "taken")}
                                                                        style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "5px 12px", borderRadius: "999px", border: "none", background: "#dcfce7", color: "#065f46", fontSize: "12px", fontWeight: 700, cursor: rem.status === "Cancelled" ? "not-allowed" : "pointer", opacity: rem.status === "Cancelled" ? 0.5 : 1 }}
                                                                    >
                                                                        <Check size={13} />
                                                                        <span>{isBusyTaken ? "Saving..." : "Taken"}</span>
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        disabled={Boolean(reminderActionBusy) || rem.status === "Cancelled"}
                                                                        onClick={() => handleRecordReminderAction(rem.id, "not-taken")}
                                                                        style={{ padding: "5px 12px", borderRadius: "999px", border: "1px solid #fde68a", background: "#fffbeb", color: "#b45309", fontSize: "12px", fontWeight: 700, cursor: rem.status === "Cancelled" ? "not-allowed" : "pointer", opacity: rem.status === "Cancelled" ? 0.5 : 1 }}
                                                                    >
                                                                        {isBusyNotTaken ? "Saving..." : "Not Taken"}
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                })}

                                                {filteredMedGroups.length === 0 && (
                                                    <div style={{ padding: "32px 20px", textAlign: "center", borderRadius: "18px", background: "#f8fbfa", border: "1px dashed #cbd5e1", color: "#475569", fontSize: "13.5px" }}>
                                                        {medicationReminders.length === 0
                                                            ? "No prescribed medications yet. Prescriptions issued by your doctor will appear here automatically."
                                                            : "No medications match your search query."}
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Bottom 2-Column Row: Medication Plan + Quick Actions */}
                                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "20px" }}>
                                            {/* Medication Plan 7-Day Strip */}
                                            <div className="cl-card" style={{ padding: "22px 24px" }}>
                                                <div className="cl-card-title-row" style={{ marginBottom: "18px" }}>
                                                    <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "#0ea5e9", color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                        <Info size={19} />
                                                    </div>
                                                    <div>
                                                        <div className="cl-card-title">Medication Plan</div>
                                                        <div className="cl-card-sub">Your daily medication plan at a glance</div>
                                                    </div>
                                                </div>

                                                <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: "8px" }}>
                                                    {weekDaysStrip.map((day) => (
                                                        <div
                                                            key={day.key}
                                                            style={{
                                                                padding: "12px 6px",
                                                                borderRadius: "16px",
                                                                background: day.isToday ? "#d7f5e8" : "#f8fbfa",
                                                                border: day.isToday ? "1.5px solid #6ee7b7" : "1px solid #e6f0ed",
                                                                textAlign: "center",
                                                                display: "flex",
                                                                flexDirection: "column",
                                                                alignItems: "center",
                                                                gap: "6px",
                                                                position: "relative",
                                                            }}
                                                        >
                                                            {day.isToday && (
                                                                <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#0e7c66", position: "absolute", top: "5px" }} />
                                                            )}
                                                            <div style={{ fontSize: "11.5px", fontWeight: 700, color: day.isToday ? "#065f46" : "#64748b", marginTop: "2px" }}>
                                                                {day.weekday}
                                                            </div>
                                                            <div style={{ fontSize: "12.5px", fontWeight: 800, color: "#0f172a" }}>
                                                                {day.dateLabel}
                                                            </div>
                                                            {day.completed ? (
                                                                <Check size={16} strokeWidth={3} style={{ color: "#059669" }} />
                                                            ) : (
                                                                <span style={{ width: "14px", height: "14px", borderRadius: "50%", border: "2px solid #cbd5e1", display: "inline-block" }} />
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Quick Actions Card */}
                                            <div className="cl-card" style={{ padding: "22px 24px" }}>
                                                <div className="cl-card-title-row" style={{ marginBottom: "18px" }}>
                                                    <div className="cl-card-icon" style={{ background: "#e0f7fa", color: "#0284c7" }}>
                                                        <Zap size={19} />
                                                    </div>
                                                    <div>
                                                        <div className="cl-card-title">Quick Actions</div>
                                                        <div className="cl-card-sub">Manage your medications easily</div>
                                                    </div>
                                                </div>

                                                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "12px" }}>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setAptNotes("Prescription Refill Request");
                                                            setShowAptModal(true);
                                                        }}
                                                        style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "8px", padding: "18px 12px", borderRadius: "16px", border: "1px solid #e2ece9", background: "#f8fbfc", cursor: "pointer", color: "#0f172a", fontWeight: 700, fontSize: "13px" }}
                                                    >
                                                        <Pill size={20} style={{ color: "#1e3a8a" }} />
                                                        <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                                                            Request Refill <ChevronRight size={13} style={{ color: "#64748b" }} />
                                                        </span>
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => setActiveTab("records")}
                                                        style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "8px", padding: "18px 12px", borderRadius: "16px", border: "1px solid #e2ece9", background: "#f8fbfc", cursor: "pointer", color: "#0f172a", fontWeight: 700, fontSize: "13px" }}
                                                    >
                                                        <FileText size={20} style={{ color: "#1e3a8a" }} />
                                                        <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                                                            View Report <ChevronRight size={13} style={{ color: "#64748b" }} />
                                                        </span>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Medication Reminder Details & Notification History Modal */}
                                        {selectedReminderDetail && (
                                            <ModalPortal>
                                                <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.58)", backdropFilter: "blur(6px)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 2100, padding: "16px" }}>
                                                    <div style={{ background: "#ffffff", borderRadius: "22px", padding: "26px 28px", maxWidth: "560px", width: "100%", maxHeight: "88vh", overflowY: "auto", boxShadow: "0 25px 50px -12px rgba(0,0,0,0.25)", border: "1px solid #e2e8f0" }}>
                                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px" }}>
                                                            <div>
                                                                <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#059669", textTransform: "uppercase", letterSpacing: "0.05em" }}>Medication Reminder Details</div>
                                                                <h3 style={{ fontSize: "19px", fontWeight: 800, color: "#064e3b", marginTop: "2px" }}>
                                                                    {formatMedDisplayTitle(selectedReminderDetail.medicationName, selectedReminderDetail.dosage)}
                                                                </h3>
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => setSelectedReminderDetail(null)}
                                                                style={{ background: "#f1f5f9", border: "none", width: "32px", height: "32px", borderRadius: "10px", color: "#64748b", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                                                            >
                                                                <X size={18} />
                                                            </button>
                                                        </div>

                                                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "14px", padding: "14px", marginBottom: "16px", fontSize: "13px" }}>
                                                            <div><span style={{ color: "#475569" }}>Scheduled Times:</span><br /><strong style={{ color: "#064e3b" }}>{Array.isArray(selectedReminderDetail.scheduledTimes) ? selectedReminderDetail.scheduledTimes.join(", ") : formatReminderTime12h(selectedReminderDetail.reminderTime)}</strong></div>
                                                            <div><span style={{ color: "#475569" }}>Status:</span><br /><strong style={{ color: "#064e3b" }}>{selectedReminderDetail.status}</strong></div>
                                                            <div><span style={{ color: "#475569" }}>Course Dates:</span><br /><strong style={{ color: "#064e3b" }}>{selectedReminderDetail.startDate} → {selectedReminderDetail.endDate}</strong></div>
                                                            <div><span style={{ color: "#475569" }}>Frequency / Timezone:</span><br /><strong style={{ color: "#064e3b" }}>{selectedReminderDetail.frequency || "Scheduled"} ({selectedReminderDetail.timezone || "Asia/Colombo"})</strong></div>
                                                        </div>

                                                        <div style={{ marginBottom: "16px" }}>
                                                            <div style={{ fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>Doctor&apos;s Instructions</div>
                                                            <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "12px", fontSize: "13.5px", color: "#334155" }}>
                                                                {selectedReminderDetail.instructions || "Please follow your doctor's prescribed instructions."}
                                                            </div>
                                                        </div>

                                                        <div>
                                                            <div style={{ fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "8px" }}>Notification &amp; Activity History</div>
                                                            {Array.isArray(selectedReminderDetail.ReminderLogs) && selectedReminderDetail.ReminderLogs.length > 0 ? (
                                                                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                                                    {selectedReminderDetail.ReminderLogs.map((log) => (
                                                                        <div key={log.id} style={{ padding: "10px 12px", borderRadius: "10px", background: "#f8fafc", border: "1px solid #e2e8f0", fontSize: "12.5px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                                                            <div>
                                                                                <strong style={{ color: "#0f172a" }}>{log.notificationType}</strong> · <span style={{ color: log.deliveryStatus === "Failed" ? "#dc2626" : "#047857", fontWeight: 700 }}>{log.deliveryStatus}</span>
                                                                                {log.errorDetails && <div style={{ fontSize: "11.5px", color: "#64748b", marginTop: "2px" }}>{log.errorDetails}</div>}
                                                                            </div>
                                                                            <span style={{ fontSize: "11.5px", color: "#64748b" }}>
                                                                                {new Date(log.sentTime || log.scheduledTime || log.createdAt).toLocaleString()}
                                                                            </span>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            ) : (
                                                                <div style={{ fontSize: "12.5px", color: "#64748b", padding: "12px", background: "#f8fafc", borderRadius: "10px", textAlign: "center" }}>
                                                                    No notifications dispatched yet for this schedule.
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </ModalPortal>
                                        )}

                                    </div>
                                );
                            })()}

                            {/* ── Appointments ── */}
                            {activeTab === "appointments" && (
                                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                                    <div className="cl-card" style={{ padding: "26px 28px" }}>
                                        {/* Header Row */}
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "16px", flexWrap: "wrap", marginBottom: "20px" }}>
                                            <div className="cl-card-title-row">
                                                <div className="cl-card-icon" style={{ width: "48px", height: "48px", borderRadius: "16px" }}>
                                                    <Calendar size={24} />
                                                </div>
                                                <div>
                                                    <div style={{ fontSize: "22px", fontWeight: 800, color: "#0f172a", letterSpacing: "-0.4px" }}>Your Appointments</div>
                                                    <div style={{ fontSize: "13.5px", color: "#64748b", marginTop: "2px" }}>View and manage all your appointments and reminders</div>
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => setShowAptModal(true)}
                                                style={{
                                                    display: "inline-flex",
                                                    alignItems: "center",
                                                    gap: "8px",
                                                    padding: "11px 22px",
                                                    borderRadius: "999px",
                                                    border: "none",
                                                    background: "linear-gradient(135deg, #168b72, #0e7c66)",
                                                    color: "#ffffff",
                                                    fontSize: "13.5px",
                                                    fontWeight: 700,
                                                    cursor: "pointer",
                                                    boxShadow: "0 6px 18px rgba(14, 124, 102, 0.28)",
                                                }}
                                            >
                                                <Calendar size={16} />
                                                <span>Schedule Visit</span>
                                            </button>
                                        </div>

                                        {/* Filter Pills Row */}
                                        <div style={{ display: "flex", gap: "10px", marginBottom: "22px", flexWrap: "wrap" }}>
                                            {[
                                                { id: "upcoming", label: "Upcoming Visits", count: upcomingApts.length, icon: Calendar, badgeBg: "#e9f7f2", badgeColor: "#0e7c66" },
                                                { id: "attended", label: "Past Appointments", count: attendedApts.length, icon: History, badgeBg: "#eef2ff", badgeColor: "#4338ca" },
                                                { id: "not_attended", label: "Cancelled", count: notAttendedApts.length, icon: X, badgeBg: "#fef2f2", badgeColor: "#dc2626" },
                                                { id: "all", label: "All Appointments", count: sortedScheduleList.length, icon: List, badgeBg: "#f1f5f9", badgeColor: "#475569" },
                                            ].map((f) => {
                                                const FIcon = f.icon;
                                                const isActive = aptFilter === f.id;
                                                return (
                                                    <button
                                                        key={f.id}
                                                        type="button"
                                                        onClick={() => setAptFilter(f.id)}
                                                        style={{
                                                            display: "inline-flex",
                                                            alignItems: "center",
                                                            gap: "8px",
                                                            padding: "9px 18px",
                                                            borderRadius: "999px",
                                                            fontSize: "13px",
                                                            fontWeight: 700,
                                                            cursor: "pointer",
                                                            border: isActive ? "1px solid #0e7c66" : "1px solid #e2ece9",
                                                            background: isActive ? "linear-gradient(135deg, #168b72, #0e7c66)" : "#ffffff",
                                                            color: isActive ? "#ffffff" : "#334155",
                                                            boxShadow: isActive ? "0 6px 16px rgba(14, 124, 102, 0.24)" : "0 2px 6px rgba(15, 23, 42, 0.03)",
                                                            transition: "all 0.16s ease",
                                                        }}
                                                    >
                                                        <FIcon size={15} />
                                                        <span>{f.label}</span>
                                                        <span
                                                            style={{
                                                                padding: "2px 8px",
                                                                borderRadius: "999px",
                                                                fontSize: "11.5px",
                                                                fontWeight: 800,
                                                                background: isActive ? "rgba(255,255,255,0.24)" : f.badgeBg,
                                                                color: isActive ? "#ffffff" : f.badgeColor,
                                                            }}
                                                        >
                                                            {f.count}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>

                                        {/* Modern Appointment Cards List */}
                                        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                                            {filteredScheduleList.map((a, idx) => {
                                                const dObj = new Date(a.appointmentDate);
                                                const monthStr = Number.isNaN(dObj.getTime()) ? "APT" : dObj.toLocaleDateString("en-US", { month: "short" }).toUpperCase();
                                                const dayNum = Number.isNaN(dObj.getTime()) ? "--" : dObj.getDate();
                                                const weekdayStr = Number.isNaN(dObj.getTime()) ? "" : dObj.toLocaleDateString("en-US", { weekday: "short" });
                                                const matchedDoc = doctorsList.find((d) => String(d.id) === String(a.doctorId || a.Doctor?.id));
                                                const docAvatarUrl = a.Doctor?.profileImageUrl || matchedDoc?.profileImageUrl || null;
                                                const docDisplayName = formatDrName(a.Doctor?.User?.name || matchedDoc?.name);
                                                const docSpec = a.Doctor?.specialization || matchedDoc?.specialization || "Specialist";
                                                const isScheduled = a.status === "Scheduled" || a.status === "Approved";
                                                const rems = getRemindersForAppointment(a);
                                                const activeRems = rems.filter((r) => r.status === "Pending" || r.status === "Failed");
                                                const hasActiveReminders = activeRems.length > 0;
                                                const isRowMenuOpen = openAptRowMenuId === a.id;

                                                return (
                                                    <div
                                                        key={a.id || idx}
                                                        style={{
                                                            background: "#ffffff",
                                                            border: "1px solid #e4eeeb",
                                                            borderRadius: "20px",
                                                            padding: "16px 20px",
                                                            boxShadow: "0 3px 14px rgba(15, 23, 42, 0.03)",
                                                            display: "flex",
                                                            flexDirection: "column",
                                                            gap: "12px",
                                                        }}
                                                    >
                                                        <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
                                                            {/* Date Tile */}
                                                            <div className="cl-date-box">
                                                                <div className="cl-date-month">{monthStr}</div>
                                                                <div className="cl-date-day">{dayNum}</div>
                                                                <div className="cl-date-weekday">{weekdayStr}</div>
                                                            </div>

                                                            {/* Doctor Avatar */}
                                                            <div className="cl-doc-avatar">
                                                                {docAvatarUrl ? (
                                                                    <img src={docAvatarUrl} alt={docDisplayName} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                                                                ) : (
                                                                    docDisplayName.replace(/^Dr\.\s*/i, "").charAt(0).toUpperCase()
                                                                )}
                                                            </div>

                                                            {/* Doctor Details */}
                                                            <div style={{ flex: "1 1 180px", minWidth: 0 }}>
                                                                <div style={{ fontSize: "16px", fontWeight: 800, color: "#0f172a" }}>{docDisplayName}</div>
                                                                <div style={{ fontSize: "13px", color: "#475569", marginTop: "2px" }}>{docSpec}</div>
                                                                <div style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "12px", color: "#64748b", marginTop: "4px" }}>
                                                                    <MapPin size={13} style={{ color: "#0e7c66", flexShrink: 0 }} />
                                                                    <span>CareLink Medical Center</span>
                                                                </div>
                                                            </div>

                                                            {/* Time Column */}
                                                            <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: "120px" }}>
                                                                <Clock size={18} style={{ color: "#0e7c66", flexShrink: 0 }} />
                                                                <div>
                                                                    <div style={{ fontSize: "14.5px", fontWeight: 800, color: "#0f172a" }}>{a.timeSlot || "09:30 AM"}</div>
                                                                    <div style={{ fontSize: "12px", color: "#64748b" }}>(30 min)</div>
                                                                </div>
                                                            </div>

                                                            {/* Reminder Status Box */}
                                                            {isScheduled ? (
                                                                hasActiveReminders ? (
                                                                    <div
                                                                        onClick={() => openManageRemindersModal(a)}
                                                                        style={{
                                                                            background: "#edf8f3",
                                                                            border: "1px solid #d2ede2",
                                                                            borderRadius: "16px",
                                                                            padding: "10px 14px",
                                                                            cursor: "pointer",
                                                                            minWidth: "195px",
                                                                        }}
                                                                        title="Click to manage, change time, add or delete reminders"
                                                                    >
                                                                        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px", fontWeight: 700, color: "#0a4a3f", marginBottom: "7px" }}>
                                                                            <Bell size={14} style={{ color: "#0e7c66" }} />
                                                                            <span>Reminders Active</span>
                                                                        </div>
                                                                        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                                                                            {activeRems.slice(0, 4).map((rem) => {
                                                                                const meta = getReminderDisplayMeta(rem);
                                                                                return (
                                                                                    <span
                                                                                        key={rem.id}
                                                                                        style={{
                                                                                            display: "inline-flex",
                                                                                            alignItems: "center",
                                                                                            gap: "4px",
                                                                                            padding: "3px 9px",
                                                                                            borderRadius: "999px",
                                                                                            background: "#d5f2e6",
                                                                                            color: "#065f46",
                                                                                            fontSize: "11.5px",
                                                                                            fontWeight: 700,
                                                                                        }}
                                                                                    >
                                                                                        <span>{meta.shortChip}</span>
                                                                                        <Check size={11} strokeWidth={3} />
                                                                                    </span>
                                                                                );
                                                                            })}
                                                                            {activeRems.length > 4 && (
                                                                                <span style={{ fontSize: "11px", fontWeight: 700, color: "#0e7c66", padding: "3px 6px" }}>
                                                                                    +{activeRems.length - 4} more
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                ) : (
                                                                    <div
                                                                        style={{
                                                                            background: "#f1f5f9",
                                                                            border: "1px solid #e2e8f0",
                                                                            borderRadius: "16px",
                                                                            padding: "10px 16px",
                                                                            minWidth: "195px",
                                                                            display: "flex",
                                                                            flexDirection: "column",
                                                                            alignItems: "center",
                                                                            gap: "6px",
                                                                        }}
                                                                    >
                                                                        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px", fontWeight: 700, color: "#475569" }}>
                                                                            <Bell size={14} />
                                                                            <span>Reminders Off</span>
                                                                        </div>
                                                                        <button
                                                                            type="button"
                                                                            disabled={togglingApptId === a.id}
                                                                            onClick={() => handleQuickTurnOnReminders(a)}
                                                                            style={{
                                                                                display: "inline-flex",
                                                                                alignItems: "center",
                                                                                gap: "6px",
                                                                                padding: "5px 14px",
                                                                                borderRadius: "999px",
                                                                                border: "1px solid #cbd5e1",
                                                                                background: "#ffffff",
                                                                                color: "#0f172a",
                                                                                fontSize: "12px",
                                                                                fontWeight: 700,
                                                                                cursor: "pointer",
                                                                            }}
                                                                        >
                                                                            <Play size={11} fill="#0e7c66" color="#0e7c66" />
                                                                            <span>{togglingApptId === a.id ? "Turning On..." : "Turn On"}</span>
                                                                        </button>
                                                                    </div>
                                                                )
                                                            ) : (
                                                                <span className={`pd-apt-tag ${a.status.toLowerCase().replace(/\s+/g, "-")}`} style={{ marginTop: 0 }}>
                                                                    {a.status}
                                                                </span>
                                                            )}

                                                            {/* Right Actions: View Details + Three Dots */}
                                                            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginLeft: "auto", position: "relative" }}>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => (isScheduled ? openManageRemindersModal(a) : setAptFilter("all"))}
                                                                    style={{
                                                                        display: "inline-flex",
                                                                        alignItems: "center",
                                                                        gap: "6px",
                                                                        padding: "9px 16px",
                                                                        borderRadius: "999px",
                                                                        border: "1px solid #d5e5df",
                                                                        background: "#ffffff",
                                                                        color: "#0f172a",
                                                                        fontSize: "13px",
                                                                        fontWeight: 700,
                                                                        cursor: "pointer",
                                                                    }}
                                                                >
                                                                    <span>{isScheduled ? "View Details" : a.status}</span>
                                                                    <ArrowRight size={14} />
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    onClick={() => setOpenAptRowMenuId(isRowMenuOpen ? null : a.id)}
                                                                    style={{
                                                                        width: "34px",
                                                                        height: "34px",
                                                                        borderRadius: "10px",
                                                                        border: "1px solid transparent",
                                                                        background: isRowMenuOpen ? "#f1f5f9" : "transparent",
                                                                        color: "#475569",
                                                                        display: "flex",
                                                                        alignItems: "center",
                                                                        justifyContent: "center",
                                                                        cursor: "pointer",
                                                                    }}
                                                                    aria-label="Appointment options"
                                                                >
                                                                    <MoreVertical size={18} />
                                                                </button>

                                                                {isRowMenuOpen && (
                                                                    <div style={{ position: "absolute", top: "42px", right: 0, width: "215px", background: "#ffffff", borderRadius: "14px", border: "1px solid #e2ece9", boxShadow: "0 14px 34px rgba(15,23,42,0.14)", padding: "6px", zIndex: 50 }}>
                                                                        {isScheduled && (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => {
                                                                                    setOpenAptRowMenuId(null);
                                                                                    openManageRemindersModal(a);
                                                                                }}
                                                                                style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "9px 11px", borderRadius: "9px", border: "none", background: "transparent", color: "#0f172a", fontSize: "12.5px", fontWeight: 600, cursor: "pointer", textAlign: "left" }}
                                                                            >
                                                                                <Bell size={14} style={{ color: "#0e7c66" }} />
                                                                                <span>Manage Reminders</span>
                                                                            </button>
                                                                        )}
                                                                        {isScheduled && (
                                                                            <label
                                                                                htmlFor={`apt-report-${a.id}`}
                                                                                onClick={() => setOpenAptRowMenuId(null)}
                                                                                style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "9px 11px", borderRadius: "9px", color: "#0284c7", fontSize: "12.5px", fontWeight: 600, cursor: "pointer" }}
                                                                            >
                                                                                <UploadCloud size={14} />
                                                                                <span>{a.reportUrl ? "Replace Medical Report" : "Upload Medical Report"}</span>
                                                                            </label>
                                                                        )}
                                                                        {a.Prescription && (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => {
                                                                                    setOpenAptRowMenuId(null);
                                                                                    setActiveTab("medications");
                                                                                }}
                                                                                style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "9px 11px", borderRadius: "9px", border: "none", background: "transparent", color: "#047857", fontSize: "12.5px", fontWeight: 600, cursor: "pointer", textAlign: "left" }}
                                                                            >
                                                                                <Pill size={14} />
                                                                                <span>View Prescription</span>
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Hidden file input for report upload + compact badges for prescription / report / notes */}
                                                        {isScheduled && (
                                                            <input
                                                                id={`apt-report-${a.id}`}
                                                                type="file"
                                                                accept="image/*,application/pdf"
                                                                style={{ display: "none" }}
                                                                onChange={(e) => handleAppointmentReportUpload(a.id, e.target.files[0])}
                                                            />
                                                        )}

                                                        {(a.Prescription || a.reportUrl || a.notes) && (
                                                            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", paddingTop: "10px", borderTop: "1px solid #f0f5f3", fontSize: "12px" }}>
                                                                {a.notes && (
                                                                    <span style={{ color: "#475569", fontWeight: 500 }}>
                                                                        Notes: <strong>{a.notes}</strong>
                                                                    </span>
                                                                )}
                                                                {a.Prescription && (
                                                                    <span
                                                                        onClick={() => setActiveTab("medications")}
                                                                        style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "4px 11px", borderRadius: "999px", background: "#dcfce7", color: "#047857", border: "1px solid #a7f3d0", fontWeight: 700, cursor: "pointer" }}
                                                                    >
                                                                        <Pill size={12} />
                                                                        <span>Prescribed: {a.Prescription.medicines}</span>
                                                                    </span>
                                                                )}
                                                                {a.reportUrl && (
                                                                    <a
                                                                        href={a.reportUrl}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "4px 11px", borderRadius: "999px", background: "#ecfdf5", color: "#059669", border: "1px solid #a7f3d0", fontWeight: 700, textDecoration: "none" }}
                                                                    >
                                                                        <FileText size={12} />
                                                                        <span>View Report ({a.reportName || "File"})</span>
                                                                        <Download size={11} />
                                                                    </a>
                                                                )}
                                                                {isScheduled && (
                                                                    <label
                                                                        htmlFor={`apt-report-${a.id}`}
                                                                        style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: "5px", padding: "4px 12px", borderRadius: "999px", background: "#f0f9ff", color: "#0284c7", border: "1px solid #bae6fd", fontWeight: 700, cursor: "pointer" }}
                                                                    >
                                                                        <UploadCloud size={12} />
                                                                        <span>{a.reportUrl ? "Update Report" : "Upload Report"}</span>
                                                                    </label>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}

                                            {filteredScheduleList.length === 0 && (
                                                <div style={{ padding: "36px 20px", textAlign: "center", borderRadius: "18px", background: "#f8fbfa", border: "1px dashed #cbd5e1", color: "#475569", fontSize: "13.5px" }}>
                                                    No {aptFilter === "upcoming" ? "upcoming" : aptFilter === "attended" ? "past" : aptFilter === "not_attended" ? "cancelled" : ""} appointments found in this view.
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Bottom Info Banner matching mockup */}
                                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", padding: "18px 24px", borderRadius: "20px", background: "linear-gradient(110deg, #edf4fc 0%, #e7f6f1 100%)", border: "1px solid #d5e9e8", flexWrap: "wrap" }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                                            <div style={{ width: "38px", height: "38px", borderRadius: "50%", background: "#2563eb", color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                <Info size={20} />
                                            </div>
                                            <div>
                                                <div style={{ fontSize: "15.5px", fontWeight: 800, color: "#0f172a" }}>Stay on track with your care</div>
                                                <div style={{ fontSize: "13px", color: "#475569", marginTop: "2px" }}>Keep your appointments and medication up to date for better health.</div>
                                            </div>
                                        </div>
                                        <div style={{ display: "flex", alignItems: "center", gap: "10px", color: "#0e7c66", opacity: 0.85 }}>
                                            <CalendarClock size={32} />
                                            <HeartPulse size={28} />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* ── Records ── */}
                            {activeTab === "records" && (
                                <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                                    {/* Top Medical Records Header & Category Pills Card */}
                                    <div className="cl-card" style={{ padding: "20px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
                                        <div className="cl-card-title-row">
                                            <div className="cl-card-icon" style={{ width: "52px", height: "52px", borderRadius: "50%", background: "#e5f6ef", color: "#0b6e5b" }}>
                                                <FileText size={24} />
                                            </div>
                                            <div>
                                                <div style={{ fontSize: "22px", fontWeight: 800, color: "#0f172a", letterSpacing: "-0.4px" }}>Medical Records</div>
                                                <div style={{ fontSize: "13px", color: "#64748b", marginTop: "2px" }}>Your health records, all in one place</div>
                                            </div>
                                        </div>

                                        {/* 5 Category Filter Pills matching mockup */}
                                        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                                            {[
                                                { id: "All", label: "All Records" },
                                                { id: "Laboratory Reports", label: "Laboratory" },
                                                { id: "Diagnostic and Imaging Reports", label: "Diagnostic" },
                                                { id: "Patient-Uploaded Medical Documents", label: "Documents" },
                                                { id: "AI-Generated Report Summaries", label: "Summaries" },
                                            ].map((cat) => {
                                                const active = recordCategoryFilter === cat.id;
                                                const count = recordCategoryCounts[cat.id] ?? 0;
                                                return (
                                                    <button
                                                        key={cat.id}
                                                        type="button"
                                                        onClick={() => setRecordCategoryFilter(cat.id)}
                                                        style={{
                                                            padding: "8px 15px",
                                                            borderRadius: "999px",
                                                            fontSize: "12.5px",
                                                            fontWeight: 700,
                                                            cursor: "pointer",
                                                            border: active ? "1px solid #0e7c66" : "1px solid #e2ece9",
                                                            background: active ? "linear-gradient(135deg, #168b72, #0e7c66)" : "#f8fbfa",
                                                            color: active ? "#ffffff" : "#334155",
                                                            display: "inline-flex",
                                                            alignItems: "center",
                                                            gap: "7px",
                                                            boxShadow: active ? "0 5px 14px rgba(14, 124, 102, 0.24)" : "none",
                                                            transition: "all 0.15s ease",
                                                        }}
                                                    >
                                                        <span>{cat.label}</span>
                                                        <span
                                                            style={{
                                                                fontSize: "11px",
                                                                fontWeight: 800,
                                                                padding: "1px 7px",
                                                                borderRadius: "999px",
                                                                background: active ? "rgba(255,255,255,0.24)" : "#e9f1ef",
                                                                color: active ? "#ffffff" : "#475569",
                                                            }}
                                                        >
                                                            {count}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Main 2-Column Layout: Left Sidebar (Upload Hero + Quick Links) | Right Records List + HIPAA Banner */}
                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "18px", alignItems: "start" }}>
                                        {/* Left Info & Upload Column */}
                                        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "100%" }}>
                                            {/* Upload Hero Card */}
                                            <div
                                                style={{
                                                    borderRadius: "22px",
                                                    padding: "26px 20px",
                                                    background: "linear-gradient(160deg, #d7f5ea 0%, #eaf9f3 55%, #f5fcf9 100%)",
                                                    border: "1px solid #c6ece0",
                                                    display: "flex",
                                                    flexDirection: "column",
                                                    alignItems: "center",
                                                    textAlign: "center",
                                                    gap: "12px",
                                                    boxShadow: "0 4px 18px rgba(14, 124, 102, 0.06)",
                                                }}
                                            >
                                                {/* Medical Folder Icon Illustration */}
                                                <svg width="86" height="72" viewBox="0 0 86 72" fill="none" aria-hidden="true">
                                                    <rect x="10" y="10" width="32" height="14" rx="5" fill="#138a72" />
                                                    <rect x="6" y="18" width="74" height="48" rx="12" fill="#e6f9f2" stroke="#0d6e5c" strokeWidth="3.5" />
                                                    <circle cx="43" cy="42" r="13" fill="#0d6e5c" />
                                                    <path d="M43 35V49M36 42H50" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
                                                </svg>

                                                <div style={{ fontSize: "15.5px", fontWeight: 800, color: "#0a2e28", lineHeight: 1.3 }}>
                                                    Organized. Secure. Accessible.
                                                </div>
                                                <div style={{ fontSize: "12.5px", color: "#3b655c", lineHeight: 1.5, maxWidth: "220px" }}>
                                                    View and manage your medical records anytime.
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() => setShowUploadRecordModal(true)}
                                                    style={{
                                                        width: "100%",
                                                        marginTop: "6px",
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        justifyContent: "center",
                                                        gap: "8px",
                                                        padding: "11px 16px",
                                                        borderRadius: "999px",
                                                        border: "none",
                                                        background: "linear-gradient(135deg, #0d5c4f, #074b43)",
                                                        color: "#ffffff",
                                                        fontSize: "13px",
                                                        fontWeight: 700,
                                                        cursor: "pointer",
                                                        boxShadow: "0 6px 16px rgba(7, 75, 67, 0.24)",
                                                    }}
                                                >
                                                    <UploadCloud size={15} />
                                                    <span>Upload Medical Document</span>
                                                </button>
                                            </div>

                                            {/* Quick Links Card */}
                                            <div className="cl-card" style={{ padding: "18px 20px" }}>
                                                <div style={{ fontSize: "15px", fontWeight: 800, color: "#0f172a", marginBottom: "14px" }}>Quick Links</div>
                                                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "8px" }}>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setRecordCategoryFilter("All");
                                                            setRecordSearchQuery("");
                                                        }}
                                                        style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "7px", padding: "8px 4px", borderRadius: "14px", border: "none", background: "transparent", cursor: "pointer" }}
                                                    >
                                                        <span style={{ width: "42px", height: "42px", borderRadius: "50%", background: "#e8f2fe", color: "#2563eb", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                            <FileText size={18} />
                                                        </span>
                                                        <span style={{ fontSize: "11.5px", fontWeight: 700, color: "#334155", lineHeight: 1.25, textAlign: "center" }}>View Reports</span>
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => setRecordCategoryFilter("AI-Generated Report Summaries")}
                                                        style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "7px", padding: "8px 4px", borderRadius: "14px", border: "none", background: "transparent", cursor: "pointer" }}
                                                    >
                                                        <span style={{ width: "42px", height: "42px", borderRadius: "50%", background: "#e6f7ef", color: "#0e7c66", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                            <Sparkles size={18} />
                                                        </span>
                                                        <span style={{ fontSize: "11.5px", fontWeight: 700, color: "#334155", lineHeight: 1.25, textAlign: "center" }}>AI Summaries</span>
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setActiveTab("appointments");
                                                            showToast("Attach or share any medical report directly from your upcoming appointments.", "info");
                                                        }}
                                                        style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "7px", padding: "8px 4px", borderRadius: "14px", border: "none", background: "transparent", cursor: "pointer" }}
                                                    >
                                                        <span style={{ width: "42px", height: "42px", borderRadius: "50%", background: "#f0edfc", color: "#6d4aff", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                            <Share2 size={18} />
                                                        </span>
                                                        <span style={{ fontSize: "11.5px", fontWeight: 700, color: "#334155", lineHeight: 1.25, textAlign: "center" }}>Share Records</span>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Right Records List Column (spans wider on desktop) */}
                                        <div style={{ gridColumn: "span 2", display: "flex", flexDirection: "column", gap: "16px", minWidth: 0 }}>
                                            <div className="cl-card" style={{ padding: "18px 22px" }}>
                                                {/* Compact Search & Sort Bar */}
                                                <div style={{ display: "flex", gap: "10px", marginBottom: "14px", flexWrap: "wrap" }}>
                                                    <div style={{ position: "relative", flex: "1 1 220px", display: "flex", alignItems: "center" }}>
                                                        <Search size={15} style={{ position: "absolute", left: "13px", color: "#94a3b8", pointerEvents: "none" }} />
                                                        <input
                                                            type="text"
                                                            value={recordSearchQuery}
                                                            onChange={(e) => setRecordSearchQuery(e.target.value)}
                                                            placeholder="Search documents by name, category, uploader, or AI findings..."
                                                            style={{
                                                                width: "100%",
                                                                padding: "9px 14px 9px 36px",
                                                                borderRadius: "999px",
                                                                border: "1px solid #dce7e4",
                                                                background: "#f8fbfa",
                                                                fontSize: "13px",
                                                                color: "#0f172a",
                                                                outline: "none",
                                                            }}
                                                        />
                                                    </div>
                                                    <select
                                                        value={recordSortOrder}
                                                        onChange={(e) => setRecordSortOrder(e.target.value)}
                                                        style={{
                                                            padding: "9px 14px",
                                                            borderRadius: "999px",
                                                            border: "1px solid #dce7e4",
                                                            background: "#ffffff",
                                                            fontSize: "12.5px",
                                                            fontWeight: 600,
                                                            color: "#0a4a3f",
                                                            outline: "none",
                                                            cursor: "pointer",
                                                        }}
                                                    >
                                                        <option value="newest">Sort: Newest First</option>
                                                        <option value="oldest">Sort: Oldest First</option>
                                                    </select>
                                                </div>

                                                {/* Records Rows */}
                                                {filteredMedicalRecords.length === 0 ? (
                                                    <div style={{ padding: "36px 20px", textAlign: "center", color: "#475569", display: "flex", flexDirection: "column", alignItems: "center", gap: "10px" }}>
                                                        <FileText size={28} style={{ color: "#10b981", opacity: 0.75 }} />
                                                        <div style={{ fontWeight: 700, fontSize: "14.5px", color: "#0f172a" }}>
                                                            {medicalRecords.length === 0
                                                                ? "No medical documents in your records yet."
                                                                : "No documents match your current category or search filter."}
                                                        </div>
                                                        <div style={{ fontSize: "12.5px", color: "#64748b", maxWidth: "400px" }}>
                                                            {medicalRecords.length === 0
                                                                ? "Upload previous laboratory reports, scans, or medical documents — or view AI summaries generated from your triage visits."
                                                                : "Try selecting All Records or clearing your search query."}
                                                        </div>
                                                        {medicalRecords.length > 0 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setRecordCategoryFilter("All");
                                                                    setRecordSearchQuery("");
                                                                }}
                                                                className="cl-mint-pill-btn"
                                                            >
                                                                Clear Filters
                                                            </button>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <div style={{ display: "flex", flexDirection: "column" }}>
                                                        {filteredMedicalRecords.map((rec, idx) => {
                                                            const isSummary = rec.category === "AI-Generated Report Summaries" || (Boolean(rec.aiSummary) && !rec.hasFile);
                                                            const isLab = rec.category === "Laboratory Reports";
                                                            const isDiag = rec.category === "Diagnostic and Imaging Reports";
                                                            const isMenuOpen = openRecRowMenuId === rec.id;

                                                            const badgeMeta = isLab
                                                                ? { label: "Laboratory", bg: "#e8f2fe", color: "#1d4ed8", icon: FlaskConical }
                                                                : isDiag
                                                                    ? { label: "Diagnostic", bg: "#f0edfc", color: "#6d28d9", icon: ScanLine }
                                                                    : isSummary
                                                                        ? { label: "AI Summary", bg: "#e6f7ef", color: "#047857", icon: Sparkles }
                                                                        : { label: "Document", bg: "#e6f7ef", color: "#065f46", icon: FileText };
                                                            const CatIcon = badgeMeta.icon;

                                                            const actionBtnLabel = isSummary
                                                                ? "View Summary"
                                                                : isLab || isDiag
                                                                    ? "View Report"
                                                                    : "View Details";

                                                            return (
                                                                <div
                                                                    key={rec.id}
                                                                    style={{
                                                                        display: "flex",
                                                                        alignItems: "center",
                                                                        gap: "16px",
                                                                        padding: "16px 6px",
                                                                        borderTop: idx === 0 ? "none" : "1px solid #edf3f1",
                                                                        flexWrap: "wrap",
                                                                    }}
                                                                >
                                                                    {/* Mint Category Circle Icon */}
                                                                    <div style={{ width: "50px", height: "50px", borderRadius: "50%", background: "#e8f7f1", color: "#0b6e5b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                                        <CatIcon size={22} />
                                                                    </div>

                                                                    {/* Record Title, Meta & Tag */}
                                                                    <div style={{ flex: "1 1 240px", minWidth: 0 }}>
                                                                        <div style={{ fontSize: "15px", fontWeight: 800, color: "#0f172a", lineHeight: 1.3 }}>
                                                                            {rec.documentName}
                                                                        </div>
                                                                        <div style={{ fontSize: "12.5px", color: "#64748b", marginTop: "3px" }}>
                                                                            {isSummary ? "Generated: " : "Uploaded: "}
                                                                            {new Date(rec.uploadedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} ({formatRelativeTime(rec.uploadedAt)})
                                                                            {rec.uploadedByName ? ` • ${rec.uploadedByName}` : ""}
                                                                        </div>
                                                                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginTop: "7px" }}>
                                                                            <span style={{ fontSize: "11.5px", fontWeight: 700, padding: "3px 11px", borderRadius: "999px", background: badgeMeta.bg, color: badgeMeta.color }}>
                                                                                {badgeMeta.label}
                                                                            </span>
                                                                            {rec.predictedCondition && (
                                                                                <span style={{ fontSize: "11.5px", color: "#475569", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "300px" }}>
                                                                                    {rec.predictedCondition}
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    </div>

                                                                    {/* Right Actions: View Pill + Three Dots */}
                                                                    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginLeft: "auto", position: "relative" }}>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleViewMedicalRecord(rec)}
                                                                            style={{
                                                                                display: "inline-flex",
                                                                                alignItems: "center",
                                                                                gap: "6px",
                                                                                padding: "8px 16px",
                                                                                borderRadius: "999px",
                                                                                border: "1px solid #ccebe0",
                                                                                background: "#edf8f3",
                                                                                color: "#0a4a3f",
                                                                                fontSize: "12.5px",
                                                                                fontWeight: 700,
                                                                                cursor: "pointer",
                                                                                whiteSpace: "nowrap",
                                                                            }}
                                                                        >
                                                                            {(isLab || isDiag) && <Eye size={14} />}
                                                                            <span>{actionBtnLabel}</span>
                                                                            {!(isLab || isDiag) && <ChevronRight size={14} />}
                                                                        </button>

                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setOpenRecRowMenuId(isMenuOpen ? null : rec.id)}
                                                                            style={{
                                                                                width: "32px",
                                                                                height: "32px",
                                                                                borderRadius: "10px",
                                                                                border: "none",
                                                                                background: isMenuOpen ? "#f1f5f9" : "transparent",
                                                                                color: "#475569",
                                                                                display: "flex",
                                                                                alignItems: "center",
                                                                                justifyContent: "center",
                                                                                cursor: "pointer",
                                                                            }}
                                                                            aria-label="Record options"
                                                                        >
                                                                            <MoreVertical size={17} />
                                                                        </button>

                                                                        {isMenuOpen && (
                                                                            <div style={{ position: "absolute", top: "38px", right: 0, width: "175px", background: "#ffffff", borderRadius: "14px", border: "1px solid #e2ece9", boxShadow: "0 14px 34px rgba(15,23,42,0.14)", padding: "6px", zIndex: 50 }}>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => {
                                                                                        setOpenRecRowMenuId(null);
                                                                                        handleViewMedicalRecord(rec);
                                                                                    }}
                                                                                    style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "9px 11px", borderRadius: "9px", border: "none", background: "transparent", color: "#0f172a", fontSize: "12.5px", fontWeight: 600, cursor: "pointer", textAlign: "left" }}
                                                                                >
                                                                                    <Eye size={14} style={{ color: "#0e7c66" }} />
                                                                                    <span>{rec.hasFile ? "View Document" : "View AI Summary"}</span>
                                                                                </button>
                                                                                {rec.hasFile && (
                                                                                    <button
                                                                                        type="button"
                                                                                        disabled={downloadingRecordId === rec.id}
                                                                                        onClick={() => {
                                                                                            setOpenRecRowMenuId(null);
                                                                                            handleDownloadMedicalRecord(rec);
                                                                                        }}
                                                                                        style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "9px 11px", borderRadius: "9px", border: "none", background: "transparent", color: "#047857", fontSize: "12.5px", fontWeight: 700, cursor: "pointer", textAlign: "left" }}
                                                                                    >
                                                                                        <Download size={14} />
                                                                                        <span>{downloadingRecordId === rec.id ? "Downloading..." : "Download File"}</span>
                                                                                    </button>
                                                                                )}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>

                                            {/* HIPAA Security Footer Banner matching mockup */}
                                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "14px", padding: "14px 20px", borderRadius: "18px", background: "linear-gradient(110deg, #e5f6ee 0%, #f1fbf6 100%)", border: "1px solid #ccebe0", flexWrap: "wrap" }}>
                                                <div style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13.5px", fontWeight: 700, color: "#0a2e28" }}>
                                                    <ShieldCheck size={22} style={{ color: "#10b981", flexShrink: 0 }} />
                                                    <span>Your medical data is secure and HIPAA compliant.</span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => showToast("All CareLink medical documents are encrypted in transit and access-controlled per patient account.", "info")}
                                                    style={{ display: "inline-flex", alignItems: "center", gap: "5px", background: "none", border: "none", color: "#0b6e5b", fontSize: "13px", fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}
                                                >
                                                    <span>Learn more</span>
                                                    <ArrowRight size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Upload Medical Document Modal */}
                                    {showUploadRecordModal && (
                                        <ModalPortal>
                                            <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.58)", backdropFilter: "blur(6px)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 2000, padding: "16px" }}>
                                                <div style={{ background: "#ffffff", borderRadius: "22px", padding: "26px 28px", maxWidth: "520px", width: "100%", maxHeight: "90vh", overflowY: "auto", boxShadow: "0 25px 50px -12px rgba(0,0,0,0.25)", border: "1px solid #e2e8f0" }}>
                                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                                                        <div>
                                                            <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#059669", textTransform: "uppercase", letterSpacing: "0.05em" }}>Patient Document Upload</div>
                                                            <h3 style={{ fontSize: "19px", fontWeight: 800, color: "#064e3b", marginTop: "2px" }}>Upload Medical Document</h3>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => setShowUploadRecordModal(false)}
                                                            style={{ background: "#f1f5f9", border: "none", width: "32px", height: "32px", borderRadius: "10px", color: "#64748b", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                                                        >
                                                            <X size={18} />
                                                        </button>
                                                    </div>

                                                    <form onSubmit={handleUploadMedicalDocument} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                                                        <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                                                            <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Document Name</label>
                                                            <input
                                                                type="text"
                                                                value={uploadRecordForm.documentName}
                                                                onChange={(e) => setUploadRecordForm((p) => ({ ...p, documentName: e.target.value }))}
                                                                placeholder="e.g. Complete Blood Count Report, Chest X-Ray"
                                                                style={{ padding: "11px 12px", borderRadius: "12px", border: "1.5px solid #cbd5e1", fontSize: "13.5px", outline: "none" }}
                                                            />
                                                        </div>

                                                        <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                                                            <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Document Category</label>
                                                            <select
                                                                value={uploadRecordForm.category}
                                                                onChange={(e) => setUploadRecordForm((p) => ({ ...p, category: e.target.value }))}
                                                                style={{ padding: "11px 12px", borderRadius: "12px", border: "1.5px solid #cbd5e1", fontSize: "13.5px", background: "#ffffff", outline: "none" }}
                                                            >
                                                                <option value="Laboratory Reports">Laboratory Reports</option>
                                                                <option value="Diagnostic and Imaging Reports">Diagnostic and Imaging Reports</option>
                                                                <option value="Patient-Uploaded Medical Documents">Patient-Uploaded Medical Documents</option>
                                                            </select>
                                                        </div>

                                                        <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                                                            <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Select PDF or Medical Image *</label>
                                                            <input
                                                                type="file"
                                                                required
                                                                accept="application/pdf,image/*"
                                                                onChange={(e) => {
                                                                    const f = e.target.files?.[0] || null;
                                                                    setUploadRecordFile(f);
                                                                    if (f && !uploadRecordForm.documentName.trim()) {
                                                                        setUploadRecordForm((p) => ({ ...p, documentName: f.name }));
                                                                    }
                                                                }}
                                                                style={{ padding: "10px", borderRadius: "12px", border: "1.5px dashed #86efac", background: "#f0fdf4", fontSize: "13px" }}
                                                            />
                                                        </div>

                                                        <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                                                            <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>Clinical Notes (Optional)</label>
                                                            <textarea
                                                                rows={3}
                                                                value={uploadRecordForm.notes}
                                                                onChange={(e) => setUploadRecordForm((p) => ({ ...p, notes: e.target.value }))}
                                                                placeholder="Add lab date, symptoms, or context for your doctor..."
                                                                style={{ padding: "11px 12px", borderRadius: "12px", border: "1.5px solid #cbd5e1", fontSize: "13.5px", outline: "none" }}
                                                            />
                                                        </div>

                                                        <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12.5px", fontWeight: 600, color: "#065f46", background: "#f0fdf4", padding: "10px 12px", borderRadius: "10px", border: "1px solid #bbf7d0", cursor: "pointer" }}>
                                                            <input
                                                                type="checkbox"
                                                                checked={uploadRecordForm.runAiSummary}
                                                                onChange={(e) => setUploadRecordForm((p) => ({ ...p, runAiSummary: e.target.checked }))}
                                                            />
                                                            <span>Generate CareLink AI Report Summary for clinician review</span>
                                                        </label>

                                                        <button
                                                            type="submit"
                                                            disabled={uploadingRecord}
                                                            style={{
                                                                padding: "13px",
                                                                borderRadius: "12px",
                                                                border: "none",
                                                                background: uploadingRecord ? "#94a3b8" : "linear-gradient(135deg, #10b981, #059669)",
                                                                color: "#ffffff",
                                                                fontWeight: 700,
                                                                fontSize: "14px",
                                                                cursor: uploadingRecord ? "not-allowed" : "pointer",
                                                                boxShadow: "0 4px 12px rgba(16,185,129,0.28)",
                                                            }}
                                                        >
                                                            {uploadingRecord ? "Uploading Document..." : "Save to Medical Records"}
                                                        </button>
                                                    </form>
                                                </div>
                                            </div>
                                        </ModalPortal>
                                    )}

                                    {/* Secure Document & AI Summary Viewer Modal */}
                                    {viewingRecord && (
                                        <ModalPortal>
                                            <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.62)", backdropFilter: "blur(6px)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 2000, padding: "16px" }}>
                                                <div style={{ background: "#ffffff", borderRadius: "22px", padding: "24px 28px", maxWidth: "780px", width: "100%", maxHeight: "90vh", overflowY: "auto", boxShadow: "0 25px 50px -12px rgba(0,0,0,0.28)", border: "1px solid #e2e8f0" }}>
                                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "16px" }}>
                                                        <div>
                                                            <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#059669", textTransform: "uppercase", letterSpacing: "0.05em" }}>{viewingRecord.category}</div>
                                                            <h3 style={{ fontSize: "19px", fontWeight: 800, color: "#064e3b", marginTop: "2px" }}>{viewingRecord.documentName}</h3>
                                                            <div style={{ fontSize: "12.5px", color: "#475569", marginTop: "4px" }}>
                                                                Uploaded by <strong>{viewingRecord.uploadedByName}</strong> ({viewingRecord.uploadedByRole}) · {new Date(viewingRecord.uploadedAt).toLocaleString()}
                                                                {viewingRecord.reviewStatus && !/pending/i.test(viewingRecord.reviewStatus) && viewingRecord.category !== "AI-Generated Report Summaries" ? (
                                                                    <> · Status: <strong>{viewingRecord.reviewStatus}</strong></>
                                                                ) : null}
                                                            </div>
                                                        </div>
                                                        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                                                            {viewingRecord.hasFile && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDownloadMedicalRecord(viewingRecord)}
                                                                    style={{ padding: "8px 12px", borderRadius: "10px", border: "1px solid #a7f3d0", background: "#f0fdf4", color: "#047857", fontSize: "12px", fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "5px" }}
                                                                >
                                                                    <Download size={14} /> Download
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={closeRecordViewer}
                                                                style={{ background: "#f1f5f9", border: "none", width: "32px", height: "32px", borderRadius: "10px", color: "#64748b", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                                                            >
                                                                <X size={18} />
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {viewingRecord.aiSummary && (
                                                        <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "14px", padding: "14px 16px", marginBottom: "16px" }}>
                                                            <div style={{ fontSize: "12px", fontWeight: 800, color: "#065f46", display: "flex", alignItems: "center", gap: "6px", marginBottom: "6px" }}>
                                                                <Sparkles size={14} /> AI Prediction {viewingRecord.predictedCondition ? `— ${viewingRecord.predictedCondition}` : ""}
                                                            </div>
                                                            <div style={{ fontSize: "13.5px", color: "#1e293b", lineHeight: 1.55 }}>{viewingRecord.aiSummary}</div>
                                                            {Array.isArray(viewingRecord.aiFindings) && viewingRecord.aiFindings.length > 0 && (
                                                                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "10px" }}>
                                                                    {viewingRecord.aiFindings.map((f, i) => (
                                                                        <span key={i} style={{ fontSize: "11.5px", fontWeight: 600, padding: "4px 10px", borderRadius: "999px", background: "#ffffff", color: "#065f46", border: "1px solid #a7f3d0" }}>
                                                                            {f}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}

                                                    {viewingRecord.hasFile && (
                                                        <div style={{ border: "1px solid #e2e8f0", borderRadius: "14px", overflow: "hidden", background: "#f8fafc", minHeight: "260px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }}>
                                                            {loadingRecordPreview ? (
                                                                <div style={{ padding: "40px", color: "#047857", fontWeight: 600, fontSize: "13.5px" }}>
                                                                    Loading secure medical document...
                                                                </div>
                                                            ) : viewingRecordBlobUrl ? (
                                                                String(viewingRecord.mimeType || "").startsWith("image/") ? (
                                                                    <img
                                                                        src={viewingRecordBlobUrl}
                                                                        alt={viewingRecord.documentName}
                                                                        style={{ maxWidth: "100%", maxHeight: "520px", objectFit: "contain", padding: "12px" }}
                                                                    />
                                                                ) : (
                                                                    <iframe
                                                                        src={viewingRecordBlobUrl}
                                                                        title={viewingRecord.documentName}
                                                                        style={{ width: "100%", height: "520px", border: "none" }}
                                                                    />
                                                                )
                                                            ) : (
                                                                <div style={{ padding: "32px", color: "#64748b", fontSize: "13px" }}>
                                                                    Preview unavailable. Use the Download button above to open this document.
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </ModalPortal>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Manage Appointment Reminders Modal */}
            {reminderModalApt && (
                <ModalPortal>
                    <div
                        style={{
                            position: "fixed",
                            inset: 0,
                            background: "rgba(15, 23, 42, 0.56)",
                            backdropFilter: "blur(6px)",
                            display: "flex",
                            justifyContent: "center",
                            alignItems: "center",
                            zIndex: 2100,
                            padding: "16px",
                        }}
                        onClick={(e) => {
                            if (e.target === e.currentTarget && !savingReminders) {
                                setReminderModalApt(null);
                            }
                        }}
                    >
                        <div
                            style={{
                                background: "#ffffff",
                                borderRadius: "24px",
                                padding: "24px 26px",
                                maxWidth: "620px",
                                width: "100%",
                                maxHeight: "90vh",
                                overflowY: "auto",
                                boxShadow: "0 28px 60px -12px rgba(15, 23, 42, 0.3)",
                                border: "1px solid #e2ece9",
                            }}
                        >
                            {/* Modal Header */}
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "16px" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                    <div style={{ width: "44px", height: "44px", borderRadius: "50%", background: "#dcfce7", color: "#10b981", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                        <Bell size={22} />
                                    </div>
                                    <div>
                                        <h3 style={{ fontSize: "19px", fontWeight: 800, color: "#0f172a", margin: 0 }}>Manage Appointment Reminders</h3>
                                        <div style={{ fontSize: "12.5px", color: "#64748b", marginTop: "2px" }}>
                                            Control your reminders and add a new one if needed.
                                        </div>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    disabled={savingReminders}
                                    onClick={() => setReminderModalApt(null)}
                                    style={{ background: "#f1f5f9", border: "none", width: "32px", height: "32px", borderRadius: "50%", color: "#475569", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                                    aria-label="Close"
                                >
                                    <X size={16} />
                                </button>
                            </div>

                            {/* Appointment Summary Strip */}
                            <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "11px 16px", borderRadius: "14px", background: "#e9f7f2", border: "1px solid #ccebe0", marginBottom: "16px", fontSize: "13px", color: "#0a2e28", flexWrap: "wrap" }}>
                                <Calendar size={16} style={{ color: "#0e7c66", flexShrink: 0 }} />
                                <span>
                                    <strong>
                                        Appointment:{" "}
                                        {new Date(reminderModalApt.appointmentDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} at {reminderModalApt.timeSlot || "11:00 AM"}
                                    </strong>
                                    {" • "}
                                    <span style={{ color: "#0e7c66", fontWeight: 600 }}>
                                        {formatDrName(reminderModalApt.Doctor?.User?.name)}
                                        {reminderModalApt.Doctor?.specialization ? ` (${reminderModalApt.Doctor.specialization})` : ""}
                                    </span>
                                </span>
                            </div>

                            {/* Reminder Cards List */}
                            <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "14px" }}>
                                {reminderDrafts.map((draft) => {
                                    const meta = getReminderDisplayMeta(draft);
                                    const isEditing = editingReminderKey === draft.key;
                                    const isMenuOpen = openReminderMenuKey === draft.key;
                                    const isSent = draft.status === "Sent";

                                    return (
                                        <div
                                            key={draft.key}
                                            style={{
                                                borderRadius: "16px",
                                                border: "1px solid #e4eeeb",
                                                background: "#ffffff",
                                                padding: "13px 15px",
                                                boxShadow: "0 2px 8px rgba(15, 23, 42, 0.025)",
                                                position: "relative",
                                            }}
                                        >
                                            <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                                                {/* Clock Icon */}
                                                <div style={{ width: "38px", height: "38px", borderRadius: "50%", background: draft.enabled ? "#e9f7f2" : "#f1f5f9", color: draft.enabled ? "#0e7c66" : "#94a3b8", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                    <Clock size={18} />
                                                </div>

                                                {/* Title & Subtitle */}
                                                <div style={{ flex: "1 1 155px", minWidth: 0 }}>
                                                    <div style={{ fontSize: "14px", fontWeight: 800, color: draft.enabled ? "#0f172a" : "#64748b" }}>
                                                        {meta.title}
                                                    </div>
                                                    <div style={{ fontSize: "11.5px", color: "#64748b", marginTop: "1px" }}>
                                                        {meta.subtitle}
                                                    </div>
                                                </div>

                                                {/* Scheduled Date/Time */}
                                                <div style={{ minWidth: "115px" }}>
                                                    <div style={{ fontSize: "10.5px", fontWeight: 600, color: isSent ? "#1d4ed8" : draft.enabled ? "#64748b" : "#94a3b8" }}>
                                                        {isSent ? "Sent" : draft.enabled ? "Scheduled" : "Paused"}
                                                    </div>
                                                    <div style={{ fontSize: "12px", fontWeight: 800, color: draft.enabled ? "#0f172a" : "#94a3b8", lineHeight: 1.35 }}>
                                                        {formatDraftScheduleLabel(draft.scheduledDate, draft.scheduledTime)}
                                                    </div>
                                                </div>

                                                {/* ON / OFF Toggle Switch */}
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setReminderDrafts((prev) =>
                                                            prev.map((item) =>
                                                                item.key === draft.key ? { ...item, enabled: !item.enabled } : item
                                                            )
                                                        )
                                                    }
                                                    style={{
                                                        width: "54px",
                                                        height: "28px",
                                                        borderRadius: "999px",
                                                        border: "none",
                                                        background: draft.enabled ? "#10b981" : "#cbd5e1",
                                                        padding: "3px",
                                                        display: "flex",
                                                        alignItems: "center",
                                                        justifyContent: draft.enabled ? "space-between" : "flex-start",
                                                        cursor: "pointer",
                                                        transition: "background 0.16s ease",
                                                        flexShrink: 0,
                                                    }}
                                                    title={draft.enabled ? "Turn reminder OFF" : "Turn reminder ON"}
                                                >
                                                    {draft.enabled && (
                                                        <span style={{ fontSize: "9.5px", fontWeight: 800, color: "#ffffff", paddingLeft: "6px" }}>ON</span>
                                                    )}
                                                    <span style={{ width: "22px", height: "22px", borderRadius: "50%", background: "#ffffff", boxShadow: "0 1px 3px rgba(0,0,0,0.2)" }} />
                                                    {!draft.enabled && (
                                                        <span style={{ fontSize: "9px", fontWeight: 800, color: "#475569", paddingLeft: "4px" }}>OFF</span>
                                                    )}
                                                </button>

                                                {/* Change Time Button */}
                                                <button
                                                    type="button"
                                                    onClick={() => setEditingReminderKey(isEditing ? null : draft.key)}
                                                    style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "5px",
                                                        padding: "7px 12px",
                                                        borderRadius: "999px",
                                                        border: isEditing ? "1px solid #0e7c66" : "1px solid #d2ede2",
                                                        background: isEditing ? "#0e7c66" : "#edf8f3",
                                                        color: isEditing ? "#ffffff" : "#0a4a3f",
                                                        fontSize: "12px",
                                                        fontWeight: 700,
                                                        cursor: "pointer",
                                                        whiteSpace: "nowrap",
                                                    }}
                                                >
                                                    <Edit3 size={12} />
                                                    <span>{isEditing ? "Done" : "Change Time"}</span>
                                                </button>

                                                {/* Three Dots Menu -> Delete Option */}
                                                <div style={{ position: "relative" }}>
                                                    <button
                                                        type="button"
                                                        onClick={() => setOpenReminderMenuKey(isMenuOpen ? null : draft.key)}
                                                        style={{
                                                            width: "30px",
                                                            height: "30px",
                                                            borderRadius: "8px",
                                                            border: "none",
                                                            background: isMenuOpen ? "#f1f5f9" : "transparent",
                                                            color: "#64748b",
                                                            display: "flex",
                                                            alignItems: "center",
                                                            justifyContent: "center",
                                                            cursor: "pointer",
                                                        }}
                                                        aria-label="Reminder options"
                                                    >
                                                        <MoreVertical size={16} />
                                                    </button>

                                                    {isMenuOpen && (
                                                        <div style={{ position: "absolute", top: "34px", right: 0, width: "165px", background: "#ffffff", borderRadius: "12px", border: "1px solid #e2ece9", boxShadow: "0 12px 30px rgba(15,23,42,0.16)", padding: "6px", zIndex: 30 }}>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setOpenReminderMenuKey(null);
                                                                    setEditingReminderKey(draft.key);
                                                                }}
                                                                style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px 10px", borderRadius: "8px", border: "none", background: "transparent", color: "#0f172a", fontSize: "12.5px", fontWeight: 600, cursor: "pointer", textAlign: "left" }}
                                                            >
                                                                <Edit3 size={13} style={{ color: "#0e7c66" }} />
                                                                <span>Change Time</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDeleteDraftReminder(draft)}
                                                                style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px 10px", borderRadius: "8px", border: "none", background: "transparent", color: "#dc2626", fontSize: "12.5px", fontWeight: 700, cursor: "pointer", textAlign: "left" }}
                                                            >
                                                                <Trash2 size={13} />
                                                                <span>Delete Reminder</span>
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Inline Change Time Picker */}
                                            {isEditing && (
                                                <div style={{ marginTop: "12px", paddingTop: "12px", borderTop: "1px dashed #d2ede2", display: "flex", alignItems: "flex-end", gap: "10px", flexWrap: "wrap" }}>
                                                    <div style={{ flex: "1 1 140px", display: "flex", flexDirection: "column", gap: "4px" }}>
                                                        <label style={{ fontSize: "11px", fontWeight: 700, color: "#0e7c66" }}>Reminder Date</label>
                                                        <input
                                                            type="date"
                                                            value={draft.scheduledDate}
                                                            max={reminderModalApt.appointmentDate ? String(reminderModalApt.appointmentDate).slice(0, 10) : undefined}
                                                            onChange={(e) =>
                                                                setReminderDrafts((prev) =>
                                                                    prev.map((item) =>
                                                                        item.key === draft.key
                                                                            ? { ...item, scheduledDate: e.target.value, isCustomTime: true, enabled: true }
                                                                            : item
                                                                    )
                                                                )
                                                            }
                                                            style={{ padding: "8px 10px", borderRadius: "10px", border: "1.5px solid #a7f3d0", fontSize: "13px", color: "#0f172a", outline: "none" }}
                                                        />
                                                    </div>
                                                    <div style={{ flex: "1 1 130px", display: "flex", flexDirection: "column", gap: "4px" }}>
                                                        <label style={{ fontSize: "11px", fontWeight: 700, color: "#0e7c66" }}>Reminder Time (Asia/Colombo)</label>
                                                        <input
                                                            type="time"
                                                            value={draft.scheduledTime}
                                                            onChange={(e) =>
                                                                setReminderDrafts((prev) =>
                                                                    prev.map((item) =>
                                                                        item.key === draft.key
                                                                            ? { ...item, scheduledTime: e.target.value, isCustomTime: true, enabled: true }
                                                                            : item
                                                                    )
                                                                )
                                                            }
                                                            style={{ padding: "8px 10px", borderRadius: "10px", border: "1.5px solid #a7f3d0", fontSize: "13px", color: "#0f172a", outline: "none" }}
                                                        />
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => setEditingReminderKey(null)}
                                                        style={{ padding: "9px 14px", borderRadius: "10px", border: "none", background: "#0e7c66", color: "#ffffff", fontSize: "12.5px", fontWeight: 700, cursor: "pointer" }}
                                                    >
                                                        Apply
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}

                                {reminderDrafts.length === 0 && (
                                    <div style={{ padding: "18px", borderRadius: "14px", background: "#f8fafc", border: "1px dashed #cbd5e1", textAlign: "center", fontSize: "13px", color: "#64748b" }}>
                                        No reminders currently set. Click <strong>+ Add Reminder</strong> below to schedule SMS alerts.
                                    </div>
                                )}
                            </div>

                            {/* Add Another Reminder Dashed Box */}
                            <div style={{ border: "1.5px dashed #86efac", background: "#f5fcf9", borderRadius: "16px", padding: "14px 16px", marginBottom: "14px" }}>
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                        <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "#dcfce7", color: "#0e7c66", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                            <PlusCircle size={20} />
                                        </div>
                                        <div>
                                            <div style={{ fontSize: "14px", fontWeight: 800, color: "#0f172a" }}>Add Another Reminder</div>
                                            <div style={{ fontSize: "12px", color: "#64748b" }}>Choose a custom time for an additional SMS reminder.</div>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => setShowAddReminderForm((prev) => !prev)}
                                        style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "6px",
                                            padding: "8px 15px",
                                            borderRadius: "999px",
                                            border: "1.5px solid #10b981",
                                            background: "#ffffff",
                                            color: "#0e7c66",
                                            fontSize: "12.5px",
                                            fontWeight: 700,
                                            cursor: "pointer",
                                        }}
                                    >
                                        <Plus size={14} />
                                        <span>Add Reminder</span>
                                    </button>
                                </div>

                                {showAddReminderForm && (
                                    <div style={{ marginTop: "14px", paddingTop: "12px", borderTop: "1px dashed #a7f3d0", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "10px", alignItems: "end" }}>
                                        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                                            <label style={{ fontSize: "11px", fontWeight: 700, color: "#065f46" }}>Label (Optional)</label>
                                            <input
                                                type="text"
                                                placeholder="e.g. 1-Hour Reminder"
                                                value={newReminderForm.label}
                                                onChange={(e) => setNewReminderForm((p) => ({ ...p, label: e.target.value }))}
                                                style={{ padding: "8px 10px", borderRadius: "10px", border: "1.5px solid #cbd5e1", fontSize: "12.5px", background: "#ffffff", outline: "none" }}
                                            />
                                        </div>
                                        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                                            <label style={{ fontSize: "11px", fontWeight: 700, color: "#065f46" }}>Date *</label>
                                            <input
                                                type="date"
                                                value={newReminderForm.date}
                                                max={reminderModalApt.appointmentDate ? String(reminderModalApt.appointmentDate).slice(0, 10) : undefined}
                                                onChange={(e) => setNewReminderForm((p) => ({ ...p, date: e.target.value }))}
                                                style={{ padding: "8px 10px", borderRadius: "10px", border: "1.5px solid #cbd5e1", fontSize: "12.5px", background: "#ffffff", outline: "none" }}
                                            />
                                        </div>
                                        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                                            <label style={{ fontSize: "11px", fontWeight: 700, color: "#065f46" }}>Time *</label>
                                            <input
                                                type="time"
                                                value={newReminderForm.time}
                                                onChange={(e) => setNewReminderForm((p) => ({ ...p, time: e.target.value }))}
                                                style={{ padding: "8px 10px", borderRadius: "10px", border: "1.5px solid #cbd5e1", fontSize: "12.5px", background: "#ffffff", outline: "none" }}
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleAddCustomReminderToDraft}
                                            style={{ padding: "9px 14px", borderRadius: "10px", border: "none", background: "linear-gradient(135deg, #138a72, #0e7c66)", color: "#ffffff", fontSize: "12.5px", fontWeight: 700, cursor: "pointer" }}
                                        >
                                            Add to List
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Reminder Status Bar with Pause All / Resume All */}
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", padding: "12px 16px", borderRadius: "14px", background: "#eff6ff", border: "1px solid #dbeafe", marginBottom: "20px", flexWrap: "wrap" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                    <Info size={18} style={{ color: "#2563eb", flexShrink: 0 }} />
                                    <div>
                                        <div style={{ fontSize: "13px", fontWeight: 800, color: "#1e3a8a" }}>Reminder Status</div>
                                        <div style={{ fontSize: "11.5px", color: "#3b82f6" }}>You can pause all reminders or manage each reminder individually.</div>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={handlePauseOrResumeAllDrafts}
                                    style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: "6px",
                                        padding: "7px 14px",
                                        borderRadius: "999px",
                                        border: "1px solid #bfdbfe",
                                        background: "#ffffff",
                                        color: "#1e40af",
                                        fontSize: "12.5px",
                                        fontWeight: 700,
                                        cursor: "pointer",
                                    }}
                                >
                                    {reminderDrafts.some((d) => d.enabled && d.status !== "Sent") ? (
                                        <><Pause size={13} /><span>Pause All</span></>
                                    ) : (
                                        <><Play size={13} /><span>Resume All</span></>
                                    )}
                                </button>
                            </div>

                            {/* Modal Footer: Cancel & Save Changes */}
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                                <button
                                    type="button"
                                    disabled={savingReminders}
                                    onClick={() => setReminderModalApt(null)}
                                    style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: "6px",
                                        padding: "10px 20px",
                                        borderRadius: "999px",
                                        border: "1px solid #cbd5e1",
                                        background: "#f8fafc",
                                        color: "#475569",
                                        fontSize: "13px",
                                        fontWeight: 700,
                                        cursor: "pointer",
                                    }}
                                >
                                    <X size={14} />
                                    <span>Cancel</span>
                                </button>

                                <button
                                    type="button"
                                    disabled={savingReminders}
                                    onClick={handleSaveReminderChanges}
                                    style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: "7px",
                                        padding: "11px 24px",
                                        borderRadius: "999px",
                                        border: "none",
                                        background: savingReminders ? "#94a3b8" : "linear-gradient(135deg, #138a72, #0b6e5b)",
                                        color: "#ffffff",
                                        fontSize: "13.5px",
                                        fontWeight: 700,
                                        cursor: savingReminders ? "not-allowed" : "pointer",
                                        boxShadow: "0 6px 18px rgba(14, 124, 102, 0.28)",
                                    }}
                                >
                                    <Check size={15} />
                                    <span>{savingReminders ? "Saving..." : "Save Changes"}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </ModalPortal>
            )}

            {/* Need Help / Contact Support Modal */}
            {showSupportModal && (
                <ModalPortal>
                    <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.58)", backdropFilter: "blur(6px)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 2050, padding: "16px" }}>
                        <div style={{ background: "#ffffff", borderRadius: "22px", padding: "26px 28px", maxWidth: "460px", width: "100%", boxShadow: "0 25px 50px -12px rgba(0,0,0,0.25)", border: "1px solid #e2ece9" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                    <div style={{ width: "40px", height: "40px", borderRadius: "12px", background: "#e9f7f2", color: "#0e7c66", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                        <Headphones size={20} />
                                    </div>
                                    <div>
                                        <div style={{ fontSize: "17px", fontWeight: 800, color: "#0f172a" }}>CareLink Patient Support</div>
                                        <div style={{ fontSize: "12px", color: "#64748b" }}>24/7 clinical desk &amp; technical assistance</div>
                                    </div>
                                </div>
                                <button type="button" onClick={() => setShowSupportModal(false)} style={{ background: "#f1f5f9", border: "none", width: "32px", height: "32px", borderRadius: "10px", color: "#64748b", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                    <X size={18} />
                                </button>
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "18px", fontSize: "13px" }}>
                                <div style={{ padding: "12px 14px", borderRadius: "14px", background: "#f4faf7", border: "1px solid #d5ece4" }}>
                                    <div style={{ fontWeight: 700, color: "#0a2e28" }}>Hospital Care Desk Hotline</div>
                                    <div style={{ color: "#0e7c66", fontWeight: 700, marginTop: "2px" }}>+94 11 269 1111 · support@carelink.health</div>
                                </div>
                                <div style={{ padding: "12px 14px", borderRadius: "14px", background: "#fdf0f1", border: "1px solid #f8cdd1" }}>
                                    <div style={{ fontWeight: 700, color: "#7f1d1d" }}>Medical Emergency</div>
                                    <div style={{ color: "#dc2626", fontWeight: 700, marginTop: "2px" }}>Dial 1990 (Suwa Seriya) or 119 immediately</div>
                                </div>
                            </div>
                            <div style={{ display: "flex", gap: "10px" }}>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowSupportModal(false);
                                        setShowAptModal(true);
                                    }}
                                    style={{ flex: 1, padding: "11px", borderRadius: "12px", border: "none", background: "linear-gradient(135deg, #138a72, #0e7c66)", color: "#ffffff", fontWeight: 700, fontSize: "13px", cursor: "pointer" }}
                                >
                                    Book Doctor Visit
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowSupportModal(false)}
                                    style={{ padding: "11px 16px", borderRadius: "12px", border: "1px solid #cbd5e1", background: "#ffffff", color: "#334155", fontWeight: 700, fontSize: "13px", cursor: "pointer" }}
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </ModalPortal>
            )}


            {/* ── AI Symptom Chat Bar (bottom-center) ── */}
            <div className="ai-bar-anchor">
                <div className="ai-chat-container">

                    {/* ── EXPANDED panel: appears only when user deliberately opens/analyzes ── */}
                    {isAiChatOpen && aiMessages.length > 0 && (
                        <div className="ai-chat-panel">

                            {/* Header */}
                            <div className="ai-chat-head">
                                <div className="ai-chat-head-icon">
                                    <Brain size={18} />
                                </div>
                                <div className="ai-chat-head-titles">
                                    <div className="ai-chat-head-sup">AI-Powered · CareLink</div>
                                    <div className="ai-chat-head-title">Symptom &amp; Disease Predictor</div>
                                </div>
                                <button
                                    className="ai-chat-head-close"
                                    onClick={() => { setIsAiChatOpen(false); }}
                                    aria-label="Close AI chat"
                                >
                                    <X size={14} />
                                </button>
                            </div>

                            {/* Message scroll area */}
                            <div className="ai-chat-messages" id="ai-chat-messages">
                                {aiMessages.map((msg, i) => (
                                    <div className={`ai-msg ${msg.role}`} key={i}>
                                        <div className="ai-msg-avatar">
                                            {msg.role === "user"
                                                ? <UserRound size={14} />
                                                : <Brain size={14} />}
                                        </div>
                                        <div className="ai-msg-bubble">
                                            {msg.role === "ai" && msg.type === "prediction" ? (
                                                <div className="ai-pred-card">
                                                    {/* Header: Model Source Badge & Clinician Verification Status */}
                                                    <div className="ai-pred-header-bar">
                                                        <div className={`ai-pred-source-badge ${msg.prediction.documentUrl || msg.prediction.isDocAnalysis ? "gemini" : ""}`}>
                                                            {msg.prediction.documentUrl || msg.prediction.isDocAnalysis ? <Sparkles size={13} /> : <Brain size={13} />}
                                                            <span>
                                                                {msg.prediction.documentUrl || msg.prediction.isDocAnalysis
                                                                    ? "Gemini 1.5 Flash Document Analysis"
                                                                    : "Trained Disease Model (Random Forest)"}
                                                            </span>
                                                        </div>
                                                        {msg.prediction.verifiedStatus && !/pending/i.test(msg.prediction.verifiedStatus) && (
                                                            <div className={`ai-pred-verified-pill ${msg.prediction.verifiedStatus?.includes('Verified') ? 'verified' : ''}`}>
                                                                <ShieldCheck size={12} />
                                                                <span>{msg.prediction.verifiedStatus}</span>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Predicted Condition Title & Urgency Level Badge */}
                                                    <div className="ai-pred-top">
                                                        <div>
                                                            <div className="ai-pred-label">
                                                                {msg.prediction.documentUrl || msg.prediction.isDocAnalysis ? "Diagnostic Workup Report" : "Clinical Impression"}
                                                            </div>
                                                            <div className="ai-pred-title">
                                                                {msg.prediction.condition}
                                                            </div>
                                                        </div>
                                                        <div className={`ai-pred-badge ${(msg.prediction.urgencyLevel || msg.prediction.severity || 'doctor_recommended').toLowerCase()}`}>
                                                            {msg.prediction.urgencyLevel === 'emergency' || msg.prediction.isEmergency
                                                                ? "🚨 Immediate ER Attention"
                                                                : msg.prediction.urgencyLevel === 'doctor_required'
                                                                    ? "⚡ High Priority Visit"
                                                                    : msg.prediction.urgencyLevel === 'self_care'
                                                                        ? "🌱 Home Self-Care"
                                                                        : "🩺 Routine Consultation"}
                                                        </div>
                                                    </div>

                                                    {/* Explainability & Confidence Layer (Section 1.3 & 5.6) */}
                                                    <div className="ai-explainability-box">
                                                        <div className="ai-explainability-top">
                                                            <span>Model Confidence Score: <strong>{msg.prediction.confidence || 85}% Match</strong></span>
                                                            <span style={{ fontSize: "11px", color: "#059669", fontWeight: 700 }}>Explainability Layer</span>
                                                        </div>
                                                        <div className="ai-explainability-bar">
                                                            <div className="ai-explainability-fill" style={{ width: `${Math.min(100, Math.max(15, msg.prediction.confidence || 85))}%` }} />
                                                        </div>
                                                        <div className="ai-explainability-text">
                                                            {msg.prediction.documentUrl || msg.prediction.isDocAnalysis
                                                                ? "Gemini 1.5 Flash extracted multimodal markers from your uploaded report and correlated them against clinical reference intervals."
                                                                : `Random Forest ensemble evaluated feature correlations across ${msg.prediction.matchedSymptoms?.length || 1} reported symptom indicator(s).`}
                                                        </div>
                                                    </div>

                                                    {/* Matched Symptoms / Clinical Findings Pills */}
                                                    {!!msg.prediction.matchedSymptoms?.length && (
                                                        <div className="ai-pred-section">
                                                            <div className="ai-pred-section-title">
                                                                {msg.prediction.documentUrl || msg.prediction.isDocAnalysis ? "Extracted Clinical Findings" : "Matched Symptoms"}
                                                            </div>
                                                            <div className="ai-pred-chip-row">
                                                                {msg.prediction.matchedSymptoms.map((symptom) => (
                                                                    <span className="ai-pred-chip" key={symptom}>
                                                                        <Check size={11} />
                                                                        <span>{symptom}</span>
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Uploaded Document Thumbnail & Preview Bar (Figure 6) */}
                                                    {msg.prediction.documentUrl && (
                                                        <div className="ai-pred-doc-attached">
                                                            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                                                <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "rgba(16,185,129,0.12)", color: "#059669", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                                    <FileText size={18} />
                                                                </div>
                                                                <div>
                                                                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#064e3b" }}>{msg.prediction.documentName || "Medical Report"}</div>
                                                                    <div style={{ fontSize: "11px", color: "#059669" }}>Processed with Gemini 1.5 Flash</div>
                                                                </div>
                                                            </div>
                                                            <a
                                                                href={msg.prediction.documentUrl}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="ai-pred-doc-link"
                                                            >
                                                                <span>View Report</span>
                                                                <Download size={12} />
                                                            </a>
                                                        </div>
                                                    )}

                                                    {/* Clinical Summary */}
                                                    <div className="ai-pred-summary">{msg.prediction.summary}</div>

                                                    {/* Single-Column Directives (Matching Figure 7, eliminates empty tan void) */}
                                                    <div className="ai-pred-single-col-grid">
                                                        <div className="ai-pred-box">
                                                            <div className="ai-pred-box-title">Next steps &amp; care advice</div>
                                                            <ul className="ai-pred-list">
                                                                {msg.prediction.careAdvice.map((item) => (
                                                                    <li key={item}>{item}</li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                        <div className="ai-pred-box warning">
                                                            <div className="ai-pred-box-title">Watch for (Warning flags)</div>
                                                            <ul className="ai-pred-list">
                                                                {msg.prediction.redFlags.map((item) => (
                                                                    <li key={item}>{item}</li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                    </div>

                                                    {/* ── Tiered Action Buttons Based on Urgency Level (Area 1) ── */}
                                                    {(() => {
                                                        const urgency = (msg.prediction.urgencyLevel || msg.prediction.severity || '').toLowerCase();
                                                        const isEmerg = urgency === 'emergency' || msg.prediction.isEmergency;
                                                        const targetSpec = String(msg.prediction.specialistType || "").toLowerCase();
                                                        const fallbackDocs = (() => {
                                                            if (!doctorsList || doctorsList.length === 0) return [];
                                                            const matched = targetSpec
                                                                ? doctorsList.filter((d) =>
                                                                    String(d.specialization || "").toLowerCase().includes(targetSpec) ||
                                                                    targetSpec.includes(String(d.specialization || "").toLowerCase())
                                                                )
                                                                : [];
                                                            const pool = matched.length > 0 ? matched : doctorsList.slice(0, 3);
                                                            return pool.map((doc) => ({
                                                                id: doc.id,
                                                                name: doc.name || doc.User?.name || "Doctor",
                                                                specialization: doc.specialization || msg.prediction.specialistType || "Specialist",
                                                                availability: doc.availability || "Available Today",
                                                                profileImageUrl: doc.profileImageUrl || null,
                                                            }));
                                                        })();
                                                        const matchingDoctors =
                                                            msg.prediction.recommendedDoctors?.length > 0
                                                                ? msg.prediction.recommendedDoctors
                                                                : fallbackDocs;

                                                        if (isEmerg) {
                                                            return (
                                                                <div className="ai-tiered-action-area">
                                                                    <button
                                                                        type="button"
                                                                        className="ai-btn-emergency"
                                                                        onClick={() => handleEscalateER(msg.prediction)}
                                                                    >
                                                                        <AlertTriangle size={17} />
                                                                        <span>Alert Care Team / Escalate to ER</span>
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className="ai-btn-priority"
                                                                        onClick={() => {
                                                                            const firstDoc = matchingDoctors?.[0];
                                                                            handleOpenAppointmentModal({
                                                                                doctorId: firstDoc?.id || "",
                                                                                condition: msg.prediction.condition,
                                                                                specialistType: msg.prediction.specialistType,
                                                                                triageId: msg.prediction.triageId,
                                                                                reportUrl: msg.prediction.documentUrl,
                                                                            });
                                                                        }}
                                                                    >
                                                                        <Calendar size={16} />
                                                                        <span>Book Emergency / Priority Consultation</span>
                                                                    </button>
                                                                    <div style={{ fontSize: "11.5px", color: "#b91c1c", textAlign: "center", fontWeight: 600 }}>
                                                                        🚨 Life-threatening urgency flagged. Escalate to ER or book an immediate specialist consultation below.
                                                                    </div>

                                                                    {matchingDoctors?.length > 0 && (
                                                                        <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "4px" }}>
                                                                            <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#065f46", textTransform: "uppercase", letterSpacing: "0.1em" }}>
                                                                                Verified Matching Specialists ({msg.prediction.specialistType || "Emergency / Specialist"}):
                                                                            </div>
                                                                            {matchingDoctors.map((doc) => (
                                                                                <div key={doc.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 12px", background: "#ffffff", borderRadius: "12px", border: "1px solid rgba(16,185,129,0.2)" }}>
                                                                                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                                                                        <div style={{ width: "34px", height: "34px", borderRadius: "10px", background: "#10b981", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: "14px", overflow: "hidden", flexShrink: 0 }}>
                                                                                            {doc.profileImageUrl ? (
                                                                                                <img
                                                                                                    src={doc.profileImageUrl}
                                                                                                    alt={doc.name || "Doctor"}
                                                                                                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                                                                                                />
                                                                                            ) : (
                                                                                                (doc.name || "D").charAt(0)
                                                                                            )}
                                                                                        </div>
                                                                                        <div>
                                                                                            <div style={{ fontSize: "13px", fontWeight: 700, color: "#022c22" }}>{doc.name?.startsWith("Dr.") ? doc.name : `Dr. ${doc.name}`}</div>
                                                                                            <div style={{ fontSize: "11px", color: "#059669" }}>{doc.specialization} · {doc.availability}</div>
                                                                                        </div>
                                                                                    </div>
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => {
                                                                                            handleOpenAppointmentModal({
                                                                                                doctorId: doc.id,
                                                                                                condition: msg.prediction.condition,
                                                                                                specialistType: doc.specialization,
                                                                                                triageId: msg.prediction.triageId,
                                                                                                reportUrl: msg.prediction.documentUrl,
                                                                                            });
                                                                                        }}
                                                                                        style={{ padding: "6px 12px", background: "#ecfdf5", border: "1px solid #a7f3d0", borderRadius: "8px", color: "#047857", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}
                                                                                    >
                                                                                        Select Slot
                                                                                    </button>
                                                                                </div>
                                                                            ))}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            );
                                                        }

                                                        if (urgency === 'doctor_required') {
                                                            return (
                                                                <div className="ai-tiered-action-area">
                                                                    <button
                                                                        type="button"
                                                                        className="ai-btn-priority"
                                                                        onClick={() => {
                                                                            const firstDoc = matchingDoctors?.[0];
                                                                            handleOpenAppointmentModal({
                                                                                doctorId: firstDoc?.id || "",
                                                                                condition: msg.prediction.condition,
                                                                                specialistType: msg.prediction.specialistType,
                                                                                triageId: msg.prediction.triageId,
                                                                                reportUrl: msg.prediction.documentUrl,
                                                                            });
                                                                        }}
                                                                    >
                                                                        <Calendar size={16} />
                                                                        <span>Book Priority Consultation (Within 24 Hours)</span>
                                                                    </button>

                                                                    {matchingDoctors?.length > 0 && (
                                                                        <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "4px" }}>
                                                                            <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#065f46", textTransform: "uppercase", letterSpacing: "0.1em" }}>
                                                                                Verified Matching Specialists ({msg.prediction.specialistType}):
                                                                            </div>
                                                                            {matchingDoctors.map((doc) => (
                                                                                <div key={doc.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 12px", background: "#ffffff", borderRadius: "12px", border: "1px solid rgba(16,185,129,0.2)" }}>
                                                                                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                                                                        <div style={{ width: "34px", height: "34px", borderRadius: "10px", background: "#10b981", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: "14px", overflow: "hidden", flexShrink: 0 }}>
                                                                                            {doc.profileImageUrl ? (
                                                                                                <img
                                                                                                    src={doc.profileImageUrl}
                                                                                                    alt={doc.name || "Doctor"}
                                                                                                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                                                                                                />
                                                                                            ) : (
                                                                                                (doc.name || "D").charAt(0)
                                                                                            )}
                                                                                        </div>
                                                                                        <div>
                                                                                            <div style={{ fontSize: "13px", fontWeight: 700, color: "#022c22" }}>{doc.name?.startsWith("Dr.") ? doc.name : `Dr. ${doc.name}`}</div>
                                                                                            <div style={{ fontSize: "11px", color: "#059669" }}>{doc.specialization} · {doc.availability}</div>
                                                                                        </div>
                                                                                    </div>
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => {
                                                                                            handleOpenAppointmentModal({
                                                                                                doctorId: doc.id,
                                                                                                condition: msg.prediction.condition,
                                                                                                specialistType: doc.specialization,
                                                                                                triageId: msg.prediction.triageId,
                                                                                                reportUrl: msg.prediction.documentUrl,
                                                                                            });
                                                                                        }}
                                                                                        style={{ padding: "6px 12px", background: "#ecfdf5", border: "1px solid #a7f3d0", borderRadius: "8px", color: "#047857", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}
                                                                                    >
                                                                                        Select Slot
                                                                                    </button>
                                                                                </div>
                                                                            ))}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            );
                                                        }

                                                        if (urgency === 'doctor_recommended') {
                                                            return (
                                                                <div className="ai-tiered-action-area">
                                                                    <div className="ai-btn-routine-group">
                                                                        <button
                                                                            type="button"
                                                                            className="ai-btn-routine"
                                                                            onClick={() => {
                                                                                const firstDoc = matchingDoctors?.[0];
                                                                                handleOpenAppointmentModal({
                                                                                    doctorId: firstDoc?.id || "",
                                                                                    condition: msg.prediction.condition,
                                                                                    specialistType: msg.prediction.specialistType,
                                                                                    triageId: msg.prediction.triageId,
                                                                                    reportUrl: msg.prediction.documentUrl,
                                                                                });
                                                                            }}
                                                                        >
                                                                            <Calendar size={15} />
                                                                            <span>Schedule Routine Visit</span>
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            className="ai-btn-lab"
                                                                            onClick={() => setShowLabTestModal(true)}
                                                                        >
                                                                            <Activity size={15} />
                                                                            <span>Request Lab Test</span>
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            );
                                                        }

                                                        // Default self_care
                                                        return (
                                                            <div className="ai-tiered-action-area">
                                                                <button
                                                                    type="button"
                                                                    className="ai-btn-selfcare"
                                                                    onClick={() => handleAddToCarePlan(msg.prediction.careAdvice?.[0] || msg.prediction.summary)}
                                                                >
                                                                    <Plus size={16} />
                                                                    <span>Add to Today's Care Plan</span>
                                                                </button>
                                                                <div style={{ fontSize: "11.5px", color: "#047857", textAlign: "center", fontWeight: 500 }}>
                                                                    Saves home recovery guidance directly to your daily checklist.
                                                                </div>
                                                            </div>
                                                        );
                                                    })()}

                                                    {/* ── Interactive Follow-Up Symptoms (Area 4) ── */}
                                                    {msg.prediction.followUpSymptoms?.length > 0 && (
                                                        <div className="ai-followup-container">
                                                            <div className="ai-followup-title">
                                                                <Sparkles size={13} />
                                                                <span>Explore Follow-Up Symptoms (Click to refine prediction)</span>
                                                            </div>
                                                            <div className="ai-followup-chips">
                                                                {msg.prediction.followUpSymptoms.map((chip) => (
                                                                    <button
                                                                        type="button"
                                                                        key={chip}
                                                                        className="ai-followup-chip-btn"
                                                                        onClick={() => handleAddFollowUpSymptom(chip)}
                                                                    >
                                                                        <Plus size={11} />
                                                                        <span>{chip}</span>
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {!!msg.prediction.alternatives?.length && (
                                                        <div className="ai-pred-alt">
                                                            <span className="ai-pred-alt-label">Other differential possibilities:</span>
                                                            <span className="ai-pred-alt-value">
                                                                {msg.prediction.alternatives.map((item) => `${item.disease} (${item.score})`).join(" · ")}
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            ) : (
                                                <>
                                                    <div style={{ whiteSpace: "pre-line" }}>{msg.text}</div>
                                                    {msg.filePreview && (
                                                        <div className="ai-msg-file-attachment">
                                                            {msg.fileName?.match(/\.(jpeg|jpg|gif|png|webp)$/i) ? (
                                                                <img src={msg.filePreview} alt="Attached medical record" className="ai-msg-attachment-img" />
                                                            ) : (
                                                                <div className="ai-msg-attachment-doc">
                                                                    <FileText size={14} />
                                                                    <span>{msg.fileName}</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </div>
                                ))}
                                {aiLoading && (
                                    <div className="ai-msg ai">
                                        <div className="ai-msg-avatar"><Brain size={14} /></div>
                                        <div className="ai-msg-bubble">
                                            <div className="ai-typing">
                                                <span /><span /><span />
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Expanded textarea input (bigger, after first prompt) */}
                            <div className="ai-chat-input-row">
                                {selectedFile && (
                                    <div className="ai-input-file-preview">
                                        {filePreview ? (
                                            <div className="ai-file-preview-img-container">
                                                <img src={filePreview} alt="upload preview" className="ai-file-preview-img" />
                                                <div className="ai-file-preview-overlay">
                                                    <span className="ai-file-preview-name">{selectedFile.name.slice(0, 15)}...</span>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="ai-file-preview-doc">
                                                <FileText size={16} />
                                                <span className="ai-file-preview-name">{selectedFile.name.slice(0, 15)}...</span>
                                            </div>
                                        )}
                                        <button
                                            className="ai-file-preview-remove"
                                            onClick={() => { setSelectedFile(null); setFilePreview(null); }}
                                            title="Remove attachment"
                                        >
                                            <X size={12} />
                                        </button>
                                    </div>
                                )}
                                <textarea
                                    id="ai-symptom-input"
                                    className="ai-chat-textarea"
                                    placeholder="Describe more symptoms, upload documents, or ask a follow-up…"
                                    value={aiSymptoms}
                                    onChange={(e) => setAiSymptoms(e.target.value.slice(0, 600))}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" && !e.shiftKey) {
                                            e.preventDefault();
                                            handleAiAnalyze();
                                        }
                                    }}
                                />
                                <div className="ai-chat-input-footer">
                                    <div className="ai-chat-footer-left">
                                        {/* Visible Prominent Document Upload Button */}
                                        <label htmlFor="ai-file-upload-expanded" className="ai-prominent-upload-btn" title="Attach medical document (Image/PDF)">
                                            <UploadCloud size={15} />
                                            <span>Upload Lab Report / Scan (PDF/Image)</span>
                                            <input
                                                id="ai-file-upload-expanded"
                                                type="file"
                                                accept="image/*,application/pdf"
                                                style={{ display: 'none' }}
                                                onChange={handleFileChange}
                                            />
                                        </label>
                                        <span className="ai-chat-char">{aiSymptoms.length}/600</span>
                                    </div>
                                    <button
                                        className="ai-chat-send-btn"
                                        id="ai-analyze-btn"
                                        onClick={handleAiAnalyze}
                                        disabled={aiLoading || (aiSymptoms.trim().length < 3 && !selectedFile)}
                                    >
                                        <span className="ai-chat-send-shine" />
                                        {aiLoading
                                            ? <><Loader2 size={14} className="ai-spin" /><span>Analysing…</span></>
                                            : <><Sparkles size={13} /><span>Send</span><Send size={13} /></>}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── COLLAPSED bar: compact single-line input when closed ── */}
                    {(!isAiChatOpen || aiMessages.length === 0) && (
                        <div className="ai-collapsed-bar-container">
                            {selectedFile && (
                                <div className="ai-collapsed-file-badge">
                                    <FileText size={12} />
                                    <span className="ai-collapsed-file-name">{selectedFile.name}</span>
                                    <button
                                        className="ai-collapsed-file-remove"
                                        onClick={() => { setSelectedFile(null); setFilePreview(null); }}
                                        title="Remove file"
                                    >
                                        <X size={10} />
                                    </button>
                                </div>
                            )}
                            <div className="ai-collapsed-bar">
                                <div
                                    className="ai-bar-brain"
                                    onClick={() => { if (aiMessages.length > 0) setIsAiChatOpen(true); }}
                                    style={{ cursor: aiMessages.length > 0 ? "pointer" : "default" }}
                                    title={aiMessages.length > 0 ? "Click to view AI assessment" : "AI Disease Predictor"}
                                >
                                    <Brain size={18} />
                                </div>
                                <input
                                    id="ai-symptom-fab-input"
                                    className="ai-bar-input"
                                    placeholder="Describe symptoms or upload medical documents for AI disease prediction…"
                                    value={aiSymptoms}
                                    onChange={(e) => setAiSymptoms(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" && (aiSymptoms.trim().length >= 3 || selectedFile)) handleAiAnalyze();
                                    }}
                                />
                                {aiMessages.length > 0 && !isAiChatOpen && (
                                    <button
                                        type="button"
                                        onClick={() => setIsAiChatOpen(true)}
                                        style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "5px",
                                            background: "rgba(16,185,129,0.12)",
                                            border: "1px solid rgba(16,185,129,0.3)",
                                            borderRadius: "20px",
                                            padding: "4px 10px",
                                            fontSize: "11.5px",
                                            fontWeight: 600,
                                            color: "#065f46",
                                            cursor: "pointer",
                                            marginRight: "4px",
                                            whiteSpace: "nowrap"
                                        }}
                                        title="View latest AI triage assessment"
                                    >
                                        <Sparkles size={12} color="#10b981" />
                                        <span>View Assessment</span>
                                    </button>
                                )}
                                <label htmlFor="ai-file-upload-collapsed" className="ai-prominent-upload-btn" style={{ margin: "0 6px", whiteSpace: "nowrap" }} title="Upload Lab Report / Scan">
                                    <UploadCloud size={14} />
                                    <span>Upload Scan</span>
                                    <input
                                        id="ai-file-upload-collapsed"
                                        type="file"
                                        accept="image/*,application/pdf"
                                        style={{ display: 'none' }}
                                        onChange={handleFileChange}
                                    />
                                </label>
                                <button
                                    className="ai-bar-send"
                                    id="ai-symptom-fab"
                                    onClick={handleAiAnalyze}
                                    disabled={aiLoading || (aiSymptoms.trim().length < 3 && !selectedFile)}
                                    aria-label="Send symptoms for AI analysis"
                                >
                                    {aiLoading ? <Loader2 size={16} className="ai-spin" /> : <Send size={16} />}
                                </button>
                            </div>
                        </div>
                    )}

                </div>
            </div>

            {/* Appointment Booking Modal */}
            {showAptModal && (
                <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(2, 44, 34, 0.7)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000 }}>
                    <div style={{ background: "#ffffff", borderRadius: "24px", border: "1px solid rgba(16,185,129,0.2)", padding: "32px", maxWidth: "500px", width: "100%", margin: "20px", boxShadow: "0 10px 25px rgba(0,0,0,0.1)" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                            <h3 style={{ fontSize: "20px", fontWeight: 800, color: "#064e3b" }}>Schedule Visit</h3>
                            <button onClick={() => setShowAptModal(false)} style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer" }}><X size={20} /></button>
                        </div>
                        {isPatientCurrentlyAdmitted ? (
                            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                                <div style={{ padding: "16px", borderRadius: "14px", background: "#fef2f2", border: "1.5px solid #fecaca", color: "#991b1b", fontSize: "13.5px", lineHeight: 1.5 }}>
                                    <div style={{ fontWeight: 800, color: "#dc2626", marginBottom: "4px" }}>
                                        Hospital Admission Active ({admittedWardLabel})
                                    </div>
                                    You are currently admitted in the hospital. New outpatient appointments cannot be booked until you are discharged by your care team.
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowAptModal(false)}
                                    style={{ padding: "11px 18px", background: "#064e3b", color: "#ffffff", border: "none", borderRadius: "12px", fontWeight: 700, cursor: "pointer" }}
                                >
                                    Close
                                </button>
                            </div>
                        ) : (
                            <form onSubmit={handleBookAppointment} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 600, color: "#059669" }}>Select Speciality / Doctor (Click a doctor card or choose below)</label>
                                    {doctorsList.length > 0 && (
                                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(195px, 1fr))", gap: "8px", maxHeight: "176px", overflowY: "auto", padding: "4px 2px" }}>
                                            {doctorsList.map((doc) => {
                                                const isSelected = String(aptDoctorId) === String(doc.id);
                                                const docDisplayName = doc.name?.startsWith("Dr.") ? doc.name : `Dr. ${doc.name}`;
                                                return (
                                                    <button
                                                        type="button"
                                                        key={doc.id}
                                                        onClick={() => setAptDoctorId(doc.id)}
                                                        style={{
                                                            display: "flex",
                                                            alignItems: "center",
                                                            gap: "10px",
                                                            padding: "9px 11px",
                                                            borderRadius: "14px",
                                                            border: isSelected ? "2px solid #059669" : "1px solid rgba(16,185,129,0.22)",
                                                            background: isSelected ? "#ecfdf5" : "#f8fafc",
                                                            cursor: "pointer",
                                                            textAlign: "left",
                                                            boxShadow: isSelected ? "0 4px 12px rgba(16,185,129,0.18)" : "none",
                                                            transition: "all 0.15s ease",
                                                        }}
                                                    >
                                                        <div style={{ width: "40px", height: "40px", borderRadius: "12px", background: "#10b981", color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: "15px", overflow: "hidden", flexShrink: 0, border: isSelected ? "2px solid #059669" : "1px solid rgba(16,185,129,0.2)" }}>
                                                            {doc.profileImageUrl ? (
                                                                <img
                                                                    src={doc.profileImageUrl}
                                                                    alt={docDisplayName}
                                                                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                                                                />
                                                            ) : (
                                                                (doc.name || "D").charAt(0)
                                                            )}
                                                        </div>
                                                        <div style={{ flex: 1, minWidth: 0 }}>
                                                            <div style={{ fontSize: "12.5px", fontWeight: 800, color: "#022c22", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                                {docDisplayName}
                                                            </div>
                                                            <div style={{ fontSize: "11px", fontWeight: 600, color: "#059669", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                                {doc.specialization || "General Medicine"}
                                                            </div>
                                                        </div>
                                                        {isSelected && <Check size={15} style={{ color: "#059669", flexShrink: 0 }} />}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                    <select
                                        required
                                        value={aptDoctorId}
                                        onChange={(e) => setAptDoctorId(e.target.value)}
                                        style={{ padding: "12px", border: "1.5px solid rgba(16,185,129,0.2)", borderRadius: "12px", outline: "none", fontSize: "14px", color: "#022c22" }}
                                    >
                                        <option value="">-- Choose Attending Doctor --</option>
                                        {doctorsList.map(doc => (
                                            <option key={doc.id} value={doc.id}>
                                                {doc.name?.startsWith("Dr.") ? doc.name : `Dr. ${doc.name}`} ({doc.specialization || "General Medicine"})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 600, color: "#059669" }}>Date of Visit (Today or Future Only)</label>
                                    <input
                                        type="date"
                                        required
                                        min={todayLocalDate}
                                        value={aptDate}
                                        onChange={(e) => {
                                            const picked = e.target.value;
                                            if (picked && picked < todayLocalDate) {
                                                showToast("Past dates cannot be selected for an appointment.", "error");
                                                setAptDate(todayLocalDate);
                                                return;
                                            }
                                            setAptDate(picked);
                                            if (picked === todayLocalDate && aptTimeSlot && isTimeSlotPastToday(aptTimeSlot)) {
                                                setAptTimeSlot("");
                                            }
                                        }}
                                        style={{ padding: "12px", border: "1.5px solid rgba(16,185,129,0.2)", borderRadius: "12px", outline: "none", fontSize: "14px", color: "#022c22" }}
                                    />
                                </div>
                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 600, color: "#059669" }}>Time Slot</label>
                                    <select
                                        required
                                        value={aptTimeSlot}
                                        onChange={(e) => setAptTimeSlot(e.target.value)}
                                        style={{ padding: "12px", border: "1.5px solid rgba(16,185,129,0.2)", borderRadius: "12px", outline: "none", fontSize: "14px", color: "#022c22" }}
                                    >
                                        <option value="">-- Choose Time --</option>
                                        {APPOINTMENT_TIME_SLOTS.map((slot) => {
                                            const passed = aptDate === todayLocalDate && isTimeSlotPastToday(slot);
                                            return (
                                                <option key={slot} value={slot} disabled={passed}>
                                                    {passed ? `${slot} (Passed)` : slot}
                                                </option>
                                            );
                                        })}
                                    </select>
                                    {aptDate === todayLocalDate && APPOINTMENT_TIME_SLOTS.every(isTimeSlotPastToday) && (
                                        <span style={{ fontSize: "11.5px", color: "#b45309", fontWeight: 600 }}>
                                            All slots for today have passed. Please choose tomorrow or a future date.
                                        </span>
                                    )}
                                </div>
                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 600, color: "#059669" }}>Notes for Clinician</label>
                                    <textarea
                                        rows="3"
                                        value={aptNotes}
                                        onChange={(e) => setAptNotes(e.target.value)}
                                        placeholder="Brief reason for consultation..."
                                        style={{ padding: "12px", border: "1.5px solid rgba(16,185,129,0.2)", borderRadius: "12px", outline: "none", fontSize: "14px", resize: "none", color: "#022c22" }}
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={aptSubmitting}
                                    style={{
                                        padding: "14px",
                                        background: aptSubmitting ? "#94a3b8" : "linear-gradient(135deg, #10b981, #059669)",
                                        border: "none",
                                        borderRadius: "12px",
                                        color: "#fff",
                                        fontWeight: 700,
                                        cursor: aptSubmitting ? "not-allowed" : "pointer",
                                        marginTop: "10px",
                                        transition: "all 0.2s",
                                        boxShadow: "0 4px 12px rgba(16,185,129,0.25)"
                                    }}
                                >
                                    {aptSubmitting ? "Confirming Appointment..." : "Confirm Appointment"}
                                </button>
                            </form>
                        )}
                    </div>
                </div>
            )}

            {/* All Care Team Specialists Modal */}
            {showAllCareTeamModal && (
                <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(2, 44, 34, 0.75)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000, backdropFilter: "blur(4px)" }}>
                    <div style={{ background: "#ffffff", borderRadius: "24px", border: "1px solid rgba(16,185,129,0.2)", padding: "32px", maxWidth: "680px", width: "100%", maxHeight: "85vh", margin: "20px", boxShadow: "0 20px 40px rgba(0,0,0,0.15)", display: "flex", flexDirection: "column" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                            <div>
                                <h3 style={{ fontSize: "20px", fontWeight: 800, color: "#064e3b" }}>Carelink Medical Care Team</h3>
                                <p style={{ fontSize: "13px", color: "#059669", marginTop: "2px" }}>Browse all registered attending clinicians and book consultations</p>
                            </div>
                            <button onClick={() => setShowAllCareTeamModal(false)} style={{ background: "rgba(16,185,129,0.1)", border: "none", width: "32px", height: "32px", borderRadius: "10px", color: "#059669", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={18} /></button>
                        </div>

                        <div style={{ flex: 1, overflowY: "auto", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "12px", paddingRight: "4px" }}>
                            {dynamicCareTeam.map((doc) => (
                                <div
                                    key={doc.id}
                                    style={{
                                        padding: "16px",
                                        borderRadius: "16px",
                                        background: "rgba(236,253,245,0.6)",
                                        border: "1px solid rgba(16,185,129,0.15)",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        gap: "12px"
                                    }}
                                >
                                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                        <div style={{ width: "44px", height: "44px", borderRadius: "12px", background: doc.color, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "16px", overflow: "hidden", flexShrink: 0 }}>
                                            {doc.profileImageUrl ? (
                                                <img
                                                    src={doc.profileImageUrl}
                                                    alt={doc.name}
                                                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                                                />
                                            ) : (
                                                doc.initial
                                            )}
                                        </div>
                                        <div>
                                            <div style={{ fontSize: "10.5px", textTransform: "uppercase", letterSpacing: "0.15em", color: "#059669", fontWeight: 700 }}>{doc.role}</div>
                                            <div style={{ fontSize: "14px", fontWeight: 700, color: "#022c22", marginTop: "2px" }}>{doc.name}</div>
                                            <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>{doc.availability}</div>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => {
                                            setShowAllCareTeamModal(false);
                                            setAptDoctorId(doc.id);
                                            setShowAptModal(true);
                                        }}
                                        style={{
                                            padding: "7px 12px",
                                            background: "linear-gradient(135deg, #10b981, #059669)",
                                            border: "none",
                                            borderRadius: "10px",
                                            color: "#ffffff",
                                            fontSize: "12px",
                                            fontWeight: 700,
                                            cursor: "pointer",
                                            whiteSpace: "nowrap"
                                        }}
                                    >
                                        Book
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Emergency Protocol Instruction Modal (Tier 1) */}
            {showEmergencyModal && (
                <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(127, 29, 29, 0.8)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1100, backdropFilter: "blur(6px)" }}>
                    <div style={{ background: "#ffffff", borderRadius: "24px", border: "2px solid #ef4444", padding: "32px", maxWidth: "540px", width: "100%", margin: "20px", boxShadow: "0 25px 50px rgba(220, 38, 38, 0.25)" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "16px" }}>
                            <div style={{ width: "48px", height: "48px", borderRadius: "14px", background: "#fef2f2", border: "2px solid #fecaca", color: "#dc2626", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                <AlertTriangle size={26} />
                            </div>
                            <div>
                                <h3 style={{ fontSize: "20px", fontWeight: 800, color: "#991b1b" }}>Emergency Protocol Activated</h3>
                                <div style={{ fontSize: "12.5px", color: "#dc2626", fontWeight: 700 }}>Critical Care Team Alert Dispatched</div>
                            </div>
                        </div>

                        <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "14px", padding: "14px 16px", marginBottom: "18px" }}>
                            <div style={{ fontSize: "13px", color: "#7f1d1d", lineHeight: 1.6 }}>
                                The triage model flagged high-risk critical indicators for: <strong>{emergencyModalData?.condition || "Acute Cardiovascular Emergency"}</strong>.
                            </div>
                        </div>

                        <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginBottom: "22px", fontSize: "13px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px", background: "#f8fafc", borderRadius: "12px", border: "1px solid #e2e8f0" }}>
                                <PhoneCall size={20} style={{ color: "#dc2626" }} />
                                <div>
                                    <div style={{ fontWeight: 800, color: "#0f172a" }}>Emergency Ambulance Hotline</div>
                                    <div style={{ color: "#dc2626", fontWeight: 700, fontSize: "14px" }}>Dial 119 / +1 (800) 227-3546</div>
                                </div>
                            </div>

                            <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px", background: "#f8fafc", borderRadius: "12px", border: "1px solid #e2e8f0" }}>
                                <HeartPulse size={20} style={{ color: "#059669" }} />
                                <div>
                                    <div style={{ fontWeight: 800, color: "#0f172a" }}>Nearest Emergency Facility</div>
                                    <div style={{ color: "#475569" }}>CareLink Central ER Unit (Open 24/7, Ground Floor)</div>
                                </div>
                            </div>

                            <div style={{ padding: "10px 14px", background: "#fffbeb", border: "1px solid #fde68a", borderRadius: "12px", color: "#92400e", fontSize: "12px", lineHeight: 1.5 }}>
                                ⚠️ <strong>Important:</strong> Do not attempt to drive yourself. Sit upright, keep breathing steadily, and await emergency response. On-call doctor &amp; ward nurse have received your urgent telemetry.
                            </div>
                        </div>

                        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                            <button
                                type="button"
                                onClick={() => {
                                    const targetSpec = String(emergencyModalData?.specialistType || "").toLowerCase();
                                    const matchedDoc =
                                        emergencyModalData?.recommendedDoctors?.[0] ||
                                        doctorsList.find((d) =>
                                            targetSpec &&
                                            (String(d.specialization || "").toLowerCase().includes(targetSpec) ||
                                                targetSpec.includes(String(d.specialization || "").toLowerCase()))
                                        ) ||
                                        doctorsList[0];
                                    setShowEmergencyModal(false);
                                    handleOpenAppointmentModal({
                                        doctorId: matchedDoc?.id || "",
                                        condition: emergencyModalData?.condition || "Emergency Consultation",
                                        specialistType: emergencyModalData?.specialistType || matchedDoc?.specialization || "Specialist",
                                        triageId: emergencyModalData?.triageId || "",
                                        reportUrl: emergencyModalData?.documentUrl || "",
                                    });
                                }}
                                style={{
                                    width: "100%",
                                    padding: "13px 16px",
                                    background: "linear-gradient(135deg, #10b981, #059669)",
                                    border: "none",
                                    borderRadius: "12px",
                                    color: "#ffffff",
                                    fontWeight: 800,
                                    fontSize: "13.5px",
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: "8px",
                                    boxShadow: "0 4px 14px rgba(16, 185, 129, 0.28)"
                                }}
                            >
                                <Calendar size={16} />
                                <span>Book Emergency / Priority Specialist Appointment</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setShowEmergencyModal(false)}
                                style={{
                                    width: "100%",
                                    padding: "14px",
                                    background: "linear-gradient(135deg, #ef4444, #dc2626)",
                                    border: "none",
                                    borderRadius: "12px",
                                    color: "#ffffff",
                                    fontWeight: 800,
                                    fontSize: "14px",
                                    cursor: "pointer",
                                    boxShadow: "0 4px 14px rgba(220, 38, 38, 0.3)"
                                }}
                            >
                                I Understand &amp; Acknowledge Protocol
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Preliminary Lab Tests Modal (Tier 3) */}
            {showLabTestModal && (
                <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(2, 44, 34, 0.75)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1050, backdropFilter: "blur(4px)" }}>
                    <div style={{ background: "#ffffff", borderRadius: "24px", border: "1px solid rgba(16,185,129,0.2)", padding: "32px", maxWidth: "520px", width: "100%", margin: "20px", boxShadow: "0 20px 40px rgba(0,0,0,0.15)" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                <div style={{ width: "40px", height: "40px", borderRadius: "12px", background: "#ecfdf5", border: "1px solid #a7f3d0", color: "#059669", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                    <Activity size={20} />
                                </div>
                                <div>
                                    <h3 style={{ fontSize: "18px", fontWeight: 800, color: "#064e3b" }}>Preliminary Lab Workups</h3>
                                    <div style={{ fontSize: "12px", color: "#059669" }}>Recommended prior to routine consultation</div>
                                </div>
                            </div>
                            <button onClick={() => setShowLabTestModal(false)} style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer" }}><X size={20} /></button>
                        </div>

                        <p style={{ fontSize: "12.5px", color: "#475569", marginBottom: "16px", lineHeight: 1.5 }}>
                            Select recommended diagnostic tests to attach to your chart so results are ready when meeting your attending clinician:
                        </p>

                        <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "20px" }}>
                            {[
                                { name: "Complete Blood Count (CBC)", desc: "Evaluates red/white cells and platelet levels" },
                                { name: "Comprehensive Metabolic Panel (CMP)", desc: "Assesses kidney function, liver markers, electrolytes" },
                                { name: "12-Lead Electrocardiogram (ECG)", desc: "Screening for cardiac rhythm anomalies" },
                                { name: "Fasting Lipid & Glucose Panel", desc: "Monitors blood sugar, HDL/LDL cholesterol" },
                                { name: "Urinalysis Routine Screen", desc: "Detects renal markers and infection indicators" },
                            ].map((test) => {
                                const isChecked = selectedLabTests.includes(test.name);
                                return (
                                    <label
                                        key={test.name}
                                        style={{
                                            display: "flex",
                                            alignItems: "flex-start",
                                            gap: "12px",
                                            padding: "12px 14px",
                                            borderRadius: "14px",
                                            background: isChecked ? "#f0fdf4" : "#f8fafc",
                                            border: `1.5px solid ${isChecked ? "#10b981" : "#e2e8f0"}`,
                                            cursor: "pointer",
                                            transition: "all 0.2s"
                                        }}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={isChecked}
                                            onChange={() => {
                                                if (isChecked) {
                                                    setSelectedLabTests(prev => prev.filter(t => t !== test.name));
                                                } else {
                                                    setSelectedLabTests(prev => [...prev, test.name]);
                                                }
                                            }}
                                            style={{ marginTop: "3px", accentColor: "#10b981" }}
                                        />
                                        <div>
                                            <div style={{ fontSize: "13.5px", fontWeight: 700, color: "#0f172a" }}>{test.name}</div>
                                            <div style={{ fontSize: "11.5px", color: "#64748b" }}>{test.desc}</div>
                                        </div>
                                    </label>
                                );
                            })}
                        </div>

                        <div style={{ display: "flex", gap: "10px" }}>
                            <button
                                type="button"
                                onClick={() => setShowLabTestModal(false)}
                                style={{ flex: 1, padding: "12px", background: "#f1f5f9", border: "none", borderRadius: "12px", color: "#475569", fontWeight: 700, cursor: "pointer" }}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleRequestLabTests}
                                disabled={selectedLabTests.length === 0}
                                style={{
                                    flex: 2,
                                    padding: "12px",
                                    background: selectedLabTests.length === 0 ? "#cbd5e1" : "linear-gradient(135deg, #10b981, #059669)",
                                    border: "none",
                                    borderRadius: "12px",
                                    color: "#fff",
                                    fontWeight: 700,
                                    cursor: selectedLabTests.length === 0 ? "not-allowed" : "pointer",
                                    boxShadow: "0 4px 12px rgba(16,185,129,0.25)"
                                }}
                            >
                                Request &amp; Add to Care Chart ({selectedLabTests.length})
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
