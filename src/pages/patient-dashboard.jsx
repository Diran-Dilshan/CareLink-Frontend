import { useState, useEffect } from "react";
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
} from "lucide-react";

/* ─── Data ────────────────────────────────────────────────────────────── */

const dashboardTabs = [
    { id: "overview", label: "Overview", icon: Activity },
    { id: "medications", label: "Medications", icon: Pill },
    { id: "appointments", label: "Appointments", icon: CalendarClock },
    { id: "records", label: "Records", icon: FileText },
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
            severity: urgentMatch.length ? "High" : "Moderate",
            diseaseOptions: diseaseProfiles.map((profile) => profile.disease),
        };
    }

    return {
        condition: bestMatch.disease,
        confidence: bestMatch.confidence,
        matchLabel: `${bestMatch.confidence}% match`,
        summary: bestMatch.summary,
        matchedSymptoms: bestMatch.matchedSymptoms,
        careAdvice: bestMatch.careAdvice,
        redFlags: [...bestMatch.redFlags, ...(urgentMatch.length ? ["Urgent warning signs were mentioned. Please seek medical help now if these are happening."] : [])],
        alternatives: matches.slice(1, 4),
        severity: urgentMatch.length ? "High" : bestMatch.confidence >= 80 ? "Moderate" : "Low",
        diseaseOptions: diseaseProfiles.map((profile) => profile.disease),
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

.ai-pred-card {
    display: flex;
    flex-direction: column;
    gap: 12px;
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
    font-size: 14px;
    font-weight: 800;
    color: #022c22;
    line-height: 1.4;
}
.ai-pred-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 5px 10px;
    border-radius: 100px;
    font-size: 11px;
    font-weight: 700;
    white-space: nowrap;
    border: 1px solid transparent;
}
.ai-pred-badge.self_care {
    background: rgba(16,185,129,0.1);
    color: #059669;
    border-color: rgba(16,185,129,0.15);
}
.ai-pred-badge.doctor_recommended {
    background: rgba(59,130,246,0.1);
    color: #2563eb;
    border-color: rgba(59,130,246,0.15);
}
.ai-pred-badge.doctor_required {
    background: rgba(245,158,11,0.1);
    color: #b45309;
    border-color: rgba(245,158,11,0.15);
}
.ai-pred-badge.emergency {
    background: rgba(239,68,68,0.1);
    color: #dc2626;
    border-color: rgba(239,68,68,0.15);
}
.ai-pred-badge.no-match {
    background: rgba(107,114,128,0.1);
    color: #4b5563;
    border-color: rgba(107,114,128,0.16);
}
.ai-pred-summary {
    font-size: 12.8px;
    line-height: 1.7;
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
    gap: 8px;
}
.ai-pred-chip {
    display: inline-flex;
    align-items: center;
    padding: 4px 10px;
    border-radius: 999px;
    background: rgba(16,185,129,0.1);
    border: 1px solid rgba(16,185,129,0.14);
    color: #065f46;
    font-size: 11px;
    font-weight: 600;
}
.ai-pred-grid {
    display: grid;
    gap: 10px;
}
@media (min-width: 560px) {
    .ai-pred-grid { grid-template-columns: 1fr 1fr; }
}
.ai-pred-box {
    background: rgba(236,253,245,0.7);
    border: 1px solid rgba(16,185,129,0.12);
    border-radius: 16px;
    padding: 12px 13px;
}
.ai-pred-box.warning {
    background: rgba(254,242,242,0.75);
    border-color: rgba(239,68,68,0.12);
}
.ai-pred-box.warning .ai-pred-box-title { color: #dc2626; }
.ai-pred-list {
    margin: 8px 0 0;
    padding-left: 18px;
    color: #065f46;
    font-size: 12px;
    line-height: 1.6;
}
.ai-pred-box.warning .ai-pred-list { color: #7f1d1d; }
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
`;

/* ─── Component ───────────────────────────────────────────────────────── */


export default function PatientDashboard() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState("overview");

    // AI Symptom Chat state
    const [aiMessages, setAiMessages] = useState([]);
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

    // Toast notification state
    const [toast, setToast] = useState(null);
    const showToast = (message, type = "info") => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 5000);
    };

    // Booking modal state
    const [showAptModal, setShowAptModal] = useState(false);
    const [showAllCareTeamModal, setShowAllCareTeamModal] = useState(false);
    const [aptDoctorId, setAptDoctorId] = useState("");
    const [aptDate, setAptDate] = useState("");
    const [aptTimeSlot, setAptTimeSlot] = useState("");
    const [aptNotes, setAptNotes] = useState("");
    const [aptSubmitting, setAptSubmitting] = useState(false);
    const [aptFilter, setAptFilter] = useState("all");

    const handleLogout = () => {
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
    }, [activeTab]);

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
            const parsedAge = profileForm.age === "" ? null : Number(profileForm.age);
            const payload = {
                name: trimmedName,
                age: Number.isNaN(parsedAge) ? null : parsedAge,
                gender: profileForm.gender.trim(),
                bloodType: profileForm.bloodType.trim(),
                phone: profileForm.phone.trim(),
                address: profileForm.address.trim(),
                medicalHistory: profileForm.medicalHistory.trim(),
            };

            const res = await api.put("/patients/profile", payload);
            if (res.data?.success) {
                const updated = res.data.data;
                setPatientInfo(updated);
                if (updated?.User) {
                    const storedUser = JSON.parse(localStorage.getItem("user") || "{}");
                    localStorage.setItem("user", JSON.stringify({ ...storedUser, name: updated.User.name }));
                }
                showToast("Patient profile updated successfully.", "success");
                fetchPatientData();
            }
        } catch (err) {
            console.error("Failed to save profile:", err);
            showToast(err.response?.data?.message || "Unable to save profile changes.", "error");
        } finally {
            setProfileSaving(false);
        }
    };

    const handleBookAppointment = async (e) => {
        e.preventDefault();
        if (!aptDoctorId) {
            showToast("Please select a doctor for your appointment.", "error");
            return;
        }
        if (!aptDate) {
            showToast("Please select a date for your visit.", "error");
            return;
        }
        if (!aptTimeSlot) {
            showToast("Please select a time slot.", "error");
            return;
        }

        setAptSubmitting(true);
        try {
            const res = await api.post("/appointments", {
                doctorId: aptDoctorId,
                appointmentDate: aptDate,
                timeSlot: aptTimeSlot,
                notes: aptNotes
            });
            if (res.data?.success) {
                setShowAptModal(false);
                setAptDoctorId("");
                setAptDate("");
                setAptTimeSlot("");
                setAptNotes("");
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
                const prediction = {
                    condition: data.predictedDisease || (fileToUpload ? "Medical Diagnostic Report Review" : "Symptom Assessment"),
                    confidence: data.confidence || 85,
                    matchLabel: data.urgencyLabel || "Clinician Review Recommended",
                    summary: data.recommendation || data.data?.aiRecommendation || "Report uploaded and analyzed. Recommended specialist consultation below.",
                    matchedSymptoms: data.matchedSymptoms || [],
                    careAdvice: [
                        data.recommendation || data.data?.aiRecommendation || "Schedule a consultation with a specialist for detailed evaluation.",
                        data.specialistType ? `Suggested specialist: ${data.specialistType}` : "Consult a clinician"
                    ],
                    redFlags: data.urgencyLevel === 'emergency'
                        ? ["Seek immediate emergency care!"]
                        : ["Worsening of current symptoms", "Development of new severe symptoms", "If symptoms do not improve as expected"],
                    severity: data.urgencyLevel || "doctor_recommended",
                    specialistType: data.specialistType || "General Physician",
                    recommendedDoctors: data.recommendedDoctors || [],
                    alternatives: [],
                    diseaseOptions: [],
                    documentUrl: data.documentUrl || null,
                    documentName: data.documentName || null
                };
                setAiMessages((prev) => [...prev, { role: "ai", type: "prediction", prediction }]);
                fetchHistory(); // Refresh history to update Records tab automatically!
            } else {
                setAiMessages((prev) => [...prev, { role: "ai", text: "Sorry, I couldn't process that. Please try again." }]);
            }
        } catch (e) {
            console.error("AI analysis failed:", e);
            setAiMessages((prev) => [...prev, { role: "ai", text: "Sorry, the prediction service is currently unavailable." }]);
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
        availability: doc.availability || "Available"
    }));

    const sidebarCareTeam = dynamicCareTeam.slice(0, 3);

    return (
        <>
            <style>{css}</style>
            <div className="pd-root">
                {/* Ambient blobs */}
                <div className="pd-blob pd-blob-1" />
                <div className="pd-blob pd-blob-2" />
                <div className="pd-blob pd-blob-3" />

                <div className="pd-wrap">

                    {/* ── Navbar ── */}
                    <nav className="pd-nav">
                        <div className="pd-nav-brand">
                            <div className="pd-nav-icon">
                                <Activity size={20} />
                            </div>
                            <div>
                                <div className="pd-nav-title">CareLink</div>
                                <div className="pd-nav-sub">Patient-first dashboard</div>
                            </div>
                        </div>

                        <div className="pd-nav-right">
                            <div className="pd-status-pill">
                                <span className="pd-status-dot" />
                                Care team available now
                            </div>
                            <button className="pd-bell-btn" aria-label="Notifications">
                                <Bell size={17} />
                                <span className="pd-bell-badge" />
                            </button>
                            <button className="pd-signout-btn" onClick={handleLogout}>
                                <LogOut size={15} />
                                Sign out
                            </button>
                        </div>
                    </nav>

                    {/* ── Hero ── */}
                    <div className="pd-hero">
                        <div className="pd-hero-deco" />
                        <div className="pd-hero-deco2" />
                        <div className="pd-hero-inner">
                            <div className="pd-hero-left">
                                <div className="pd-user-pill">
                                    <UserRound size={13} />
                                    {patientInfo ? patientInfo.User?.name : "Loading..."}
                                </div>
                                <h2 className="pd-hero-h2">
                                    Your care,<br />
                                    <em>clear and simple.</em>
                                </h2>
                                <p className="pd-hero-p">
                                    See what matters today, follow your treatment plan, and reach the care team — all without digging through a busy interface.
                                </p>
                            </div>

                            <div className="pd-stats-grid">
                                {dynamicStats.map((s) => {
                                    const Icon = s.icon;
                                    return (
                                        <div className="pd-stat-card" key={s.label}>
                                            <div className="pd-stat-top">
                                                <div>
                                                    <div className="pd-stat-label">{s.label}</div>
                                                    <div className="pd-stat-value">{s.value}</div>
                                                </div>
                                                <div className="pd-stat-icon" style={{ background: s.bg }}>
                                                    <Icon size={17} style={{ color: s.color }} />
                                                </div>
                                            </div>
                                            <div className="pd-stat-detail">{s.detail}</div>
                                            <div className="pd-stat-trend">{s.trend}</div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* ── Main grid ── */}
                    <div className="pd-main">

                        {/* ── Left section ── */}
                        <div className="pd-section">

                            {/* Tab bar */}
                            <div className="pd-tabs">
                                {dashboardTabs.map((tab) => {
                                    const Icon = tab.icon;
                                    return (
                                        <button
                                            key={tab.id}
                                            className={`pd-tab${activeTab === tab.id ? " active" : ""}`}
                                            onClick={() => setActiveTab(tab.id)}
                                        >
                                            <Icon size={15} />
                                            {tab.label}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* ── Overview ── */}
                            {activeTab === "overview" && (
                                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>

                                    {/* Care Summary & Today's Focus */}
                                    <div className="pd-panel" style={{ margin: 0 }}>
                                        <div className="pd-panel-header">
                                            <div>
                                                <div className="pd-panel-label">Care Summary</div>
                                                <div className="pd-panel-title">What matters today</div>
                                            </div>
                                            <span className="pd-badge">Reviewed by care team</span>
                                        </div>

                                        <div className="pd-overview-grid">
                                            <div className="pd-info-card">
                                                <div className="pd-info-card-header">
                                                    <CheckCircle2 className="pd-info-card-icon" />
                                                    <span className="pd-info-card-label">Clinical Health Status</span>
                                                </div>
                                                <p>
                                                    {patientInfo?.healthSummary || "Your latest observations indicate a stable recovery pattern. The care team is monitoring blood pressure and kidney markers to keep treatment on track."}
                                                </p>
                                                {patientInfo?.diagnosis && (
                                                    <div style={{ marginTop: "12px", paddingTop: "10px", borderTop: "1px solid rgba(16,185,129,0.15)", fontSize: "12.5px", color: "#047857", fontWeight: 600 }}>
                                                        🏥 Primary Diagnosis: <strong>{patientInfo.diagnosis}</strong> {patientInfo.room ? `· ${patientInfo.room}` : ''}
                                                    </div>
                                                )}
                                            </div>

                                            <div className="pd-info-card">
                                                <div className="pd-info-card-header">
                                                    <TimerReset className="pd-info-card-icon" />
                                                    <span className="pd-info-card-label">Care Plan Checklist ({progressPercent}% Done)</span>
                                                </div>
                                                <div className="pd-focus-list">
                                                    {carePlanList.length > 0 ? (
                                                        carePlanList.slice(0, 4).map((s) => (
                                                            <div
                                                                className="pd-focus-item"
                                                                key={s.id}
                                                                onClick={() => handleToggleCareStep(s.id)}
                                                                style={{ cursor: "pointer" }}
                                                            >
                                                                <span className="pd-focus-dot" style={{ background: s.done ? "#10b981" : "#cbd5e1" }} />
                                                                <span style={{ textDecoration: s.done ? "line-through" : "none", color: s.done ? "#9ca3af" : "inherit" }}>{s.text}</span>
                                                            </div>
                                                        ))
                                                    ) : (
                                                        <div className="pd-focus-item">
                                                            <span className="pd-focus-dot" />
                                                            <span>No checklist items registered for today.</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Next Consultation & Active Prescriptions Grid */}
                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "20px" }}>
                                        {/* Upcoming Consultation Box */}
                                        <div className="pd-panel" style={{ margin: 0 }}>
                                            <div className="pd-panel-header" style={{ marginBottom: "16px" }}>
                                                <div>
                                                    <div className="pd-panel-label">Next Visit</div>
                                                    <div className="pd-panel-title" style={{ fontSize: "17px" }}>Upcoming Consultation</div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveTab("appointments")}
                                                    style={{ background: "#ecfdf5", border: "1px solid #a7f3d0", color: "#047857", padding: "6px 12px", borderRadius: "10px", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}
                                                >
                                                    View All ({scheduleList.length}) <ChevronRight size={12} style={{ display: "inline" }} />
                                                </button>
                                            </div>

                                            {upcomingApts.length > 0 ? (
                                                <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "16px", padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                                        <div style={{ fontSize: "14.5px", fontWeight: 800, color: "#0f172a" }}>
                                                            📅 {new Date(upcomingApts[0].appointmentDate).toLocaleDateString("en-US", { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                                                        </div>
                                                        <span className="pd-apt-tag scheduled">Scheduled</span>
                                                    </div>
                                                    <div style={{ fontSize: "13px", color: "#334155", fontWeight: 600 }}>
                                                        🕒 Time: <strong>{upcomingApts[0].timeSlot || "09:00 AM"}</strong>
                                                    </div>
                                                    <div style={{ fontSize: "12.5px", color: "#047857", fontWeight: 700 }}>
                                                        👨‍⚕️ Provider: Dr. {upcomingApts[0].Doctor?.User?.name || "Attending Clinician"}
                                                    </div>
                                                    {upcomingApts[0].reason && (
                                                        <div style={{ fontSize: "12px", color: "#64748b" }}>
                                                            Reason: {upcomingApts[0].reason}
                                                        </div>
                                                    )}
                                                </div>
                                            ) : (
                                                <div style={{ background: "#f8fafc", border: "1px dashed #cbd5e1", borderRadius: "16px", padding: "20px", textAlign: "center" }}>
                                                    <p style={{ fontSize: "13px", color: "#64748b", marginBottom: "12px" }}>No upcoming consultations scheduled.</p>
                                                    <button
                                                        type="button"
                                                        onClick={() => setActiveTab("appointments")}
                                                        className="pd-cta-btn"
                                                        style={{ marginTop: 0, padding: "8px 16px", fontSize: "12.5px" }}
                                                    >
                                                        Book / Schedule Appointment
                                                    </button>
                                                </div>
                                            )}
                                        </div>

                                        {/* Active Medications Box */}
                                        <div className="pd-panel" style={{ margin: 0 }}>
                                            <div className="pd-panel-header" style={{ marginBottom: "16px" }}>
                                                <div>
                                                    <div className="pd-panel-label">Active Prescriptions</div>
                                                    <div className="pd-panel-title" style={{ fontSize: "17px" }}>Current Medications</div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveTab("medications")}
                                                    style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#047857", padding: "6px 12px", borderRadius: "10px", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}
                                                >
                                                    View All ({prescriptionList.length}) <ChevronRight size={12} style={{ display: "inline" }} />
                                                </button>
                                            </div>

                                            {prescriptionList.length > 0 ? (
                                                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                                                    {prescriptionList.slice(0, 2).map((m, i) => (
                                                        <div key={i} style={{ background: "#f0fdf4", border: "1px solid #a7f3d0", borderRadius: "14px", padding: "12px 14px", display: "flex", alignItems: "center", gap: "12px" }}>
                                                            <div style={{ width: "32px", height: "32px", borderRadius: "10px", background: "#10b981", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                                                <Pill size={16} />
                                                            </div>
                                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                                <div style={{ fontSize: "13.5px", fontWeight: 800, color: "#064e3b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{m.medicines}</div>
                                                                <div style={{ fontSize: "12px", color: "#047857" }}>{m.dosageInstructions || "As directed by physician"}</div>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : (
                                                <div style={{ background: "#f8fafc", border: "1px dashed #cbd5e1", borderRadius: "16px", padding: "20px", textAlign: "center", color: "#94a3b8", fontSize: "13px" }}>
                                                    No active prescribed medications on record.
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Recent Updates Panel */}
                                    <div className="pd-panel" style={{ margin: 0 }}>
                                        <div className="pd-panel-header">
                                            <div>
                                                <div className="pd-panel-label">Recent Updates</div>
                                                <div className="pd-panel-title">Latest from your care team</div>
                                            </div>
                                            <div className="pd-panel-icon-wrap">
                                                <MessageSquare size={18} />
                                            </div>
                                        </div>

                                        <div className="pd-updates-list">
                                            {recentLogs.map((u, i) => (
                                                <div className="pd-update-item" key={u.id}>
                                                    <div className="pd-update-dot-col">
                                                        <span className="pd-update-dot" style={{ background: u.dotColor }} />
                                                        {i < recentLogs.length - 1 && <span className="pd-update-line" />}
                                                    </div>
                                                    <div className="pd-update-content">
                                                        <div className="pd-update-title">{u.title}</div>
                                                        <div className="pd-update-detail">{u.detail}</div>
                                                        <div className="pd-update-time">{u.time}</div>
                                                    </div>
                                                </div>
                                            ))}
                                            {recentLogs.length === 0 && (
                                                <div style={{ color: "#065f46", textAlign: "center", padding: "16px" }}>No recent updates.</div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* ── Profile ── */}
                            {activeTab === "profile" && (
                                <div className="pd-panel">
                                    <div className="pd-panel-header">
                                        <div>
                                            <div className="pd-panel-label">Profile</div>
                                            <div className="pd-panel-title">Personal details and visit history</div>
                                        </div>
                                        <div className="pd-panel-icon-wrap">
                                            <UserRound size={18} />
                                        </div>
                                    </div>

                                    <div className="pd-profile-grid">
                                        <form className="pd-profile-form" onSubmit={handleProfileSave}>
                                            <div className="pd-profile-section-title">Edit personal details</div>
                                            <div className="pd-profile-fields">
                                                 <label className="pd-field">
                                                     <span>Full name</span>
                                                     <input
                                                         className="pd-input"
                                                         value={profileForm.name}
                                                         onChange={(e) => handleProfileFieldChange("name", e.target.value)}
                                                         placeholder="Your name"
                                                     />
                                                 </label>
                                                 <label className="pd-field">
                                                     <span>Age</span>
                                                     <input
                                                         className="pd-input"
                                                         type="number"
                                                         min="0"
                                                         value={profileForm.age}
                                                         onChange={(e) => handleProfileFieldChange("age", e.target.value)}
                                                         placeholder="Age"
                                                     />
                                                 </label>
                                                 <label className="pd-field">
                                                     <span>Gender</span>
                                                     <input
                                                         className="pd-input"
                                                         value={profileForm.gender}
                                                         onChange={(e) => handleProfileFieldChange("gender", e.target.value)}
                                                         placeholder="Gender"
                                                     />
                                                 </label>
                                                 <label className="pd-field">
                                                     <span>Blood type</span>
                                                     <input
                                                         className="pd-input"
                                                         value={profileForm.bloodType}
                                                         onChange={(e) => handleProfileFieldChange("bloodType", e.target.value)}
                                                         placeholder="e.g. O+"
                                                     />
                                                 </label>
                                                 <label className="pd-field">
                                                     <span>Phone</span>
                                                     <input
                                                         className="pd-input"
                                                         value={profileForm.phone}
                                                         onChange={(e) => handleProfileFieldChange("phone", e.target.value)}
                                                         placeholder="Contact number"
                                                     />
                                                 </label>
                                                 <label className="pd-field pd-field-full">
                                                     <span>Address</span>
                                                     <input
                                                         className="pd-input"
                                                         value={profileForm.address}
                                                         onChange={(e) => handleProfileFieldChange("address", e.target.value)}
                                                         placeholder="Home address"
                                                     />
                                                 </label>
                                                 <label className="pd-field pd-field-full">
                                                     <span>Medical history note</span>
                                                     <textarea
                                                         className="pd-textarea"
                                                         value={profileForm.medicalHistory}
                                                         onChange={(e) => handleProfileFieldChange("medicalHistory", e.target.value)}
                                                         placeholder="Relevant long-term conditions, past procedures, or allergies"
                                                         rows={4}
                                                     />
                                                 </label>
                                             </div>

                                             <div className="pd-profile-actions">
                                                 <button type="submit" className="pd-profile-save" disabled={profileSaving}>
                                                     {profileSaving ? "Saving..." : "Save changes"}
                                                 </button>
                                                 <div className="pd-profile-note">
                                                     Personal details update your patient record. Clinical decisions remain with the care team.
                                                 </div>
                                             </div>
                                         </form>

                                         <div className="pd-profile-side">
                                             <div className="pd-profile-card">
                                                 <div className="pd-profile-section-title">Recommended care route</div>
                                                 <div className="pd-route-flag">
                                                     <span>{latestTriage?.specialistType || patientInfo?.diagnosis || "General care review"}</span>
                                                     <span>{latestTriage?.urgencyLabel || patientInfo?.wellbeingStatus || "Stable"}</span>
                                                 </div>
                                                 <div className="pd-route-text">
                                                     {latestTriage?.aiRecommendation || patientInfo?.healthSummary || "Your latest care summary will appear here after triage review."}
                                                 </div>
                                             </div>

                                             <div className="pd-profile-card">
                                                 <div className="pd-profile-section-title">Visit history</div>
                                                 <div className="pd-visit-list">
                                                     {visitHistory.length > 0 ? visitHistory.map((visit, idx) => (
                                                         <div className="pd-visit-card" key={`${visit.id || idx}`}>
                                                             <div>
                                                                 <div className="pd-visit-title">{visit.notes || "Clinical consultation"}</div>
                                                                 <div className="pd-visit-meta">
                                                                     {new Date(visit.appointmentDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · {visit.timeSlot}
                                                                 </div>
                                                                 <div className="pd-visit-meta">Dr. {visit.Doctor?.User?.name || "Attending Provider"}</div>
                                                             </div>
                                                             <span className={`pd-visit-status ${String(visit.status || "scheduled").toLowerCase()}`}>{visit.status || "Scheduled"}</span>
                                                         </div>
                                                     )) : (
                                                         <div className="pd-empty-records" style={{ padding: "18px", textAlign: "center", color: "#065f46" }}>
                                                             No visit history found yet.
                                                         </div>
                                                     )}
                                                 </div>
                                             </div>
                                         </div>
                                     </div>
                                 </div>
                             )}

                             {/* ── Medications ── */}
                             {activeTab === "medications" && (
                                 <div className="pd-panel">
                                     <div className="pd-panel-header">
                                         <div>
                                             <div className="pd-panel-label">Medication Plan</div>
                                             <div className="pd-panel-title">What to take today</div>
                                         </div>
                                         <div className="pd-panel-icon-wrap">
                                             <Pill size={18} />
                                         </div>
                                     </div>

                                     <div className="pd-med-list">
                                         {prescriptionList.map((m, idx) => {
                                             const docName = m.Doctor?.User?.name ? (m.Doctor.User.name.startsWith("Dr.") ? m.Doctor.User.name : `Dr. ${m.Doctor.User.name}`) : null;
                                             const aptDate = m.Appointment?.appointmentDate ? new Date(m.Appointment.appointmentDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : null;
                                             const aptTime = m.Appointment?.timeSlot;
                                             const aptNotes = m.Appointment?.notes;

                                             return (
                                                 <div className="pd-med-card" key={idx} style={{ flexDirection: "column", alignItems: "stretch", gap: "14px" }}>
                                                     <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
                                                         <div className="pd-med-left">
                                                             <div className="pd-med-icon taken">
                                                                 <Pill size={18} />
                                                             </div>
                                                             <div>
                                                                 <div className="pd-med-name">{m.medicines}</div>
                                                                 <div className="pd-med-note">{m.dosageInstructions}</div>
                                                             </div>
                                                         </div>
                                                         <div className="pd-med-right">
                                                             <div className="pd-med-time">Active Plan</div>
                                                             <div className="pd-med-status taken">
                                                                 ✓ Prescribed
                                                             </div>
                                                         </div>
                                                     </div>

                                                     {/* Linked Appointment & Prescribing Clinician Details */}
                                                     <div style={{ background: "rgba(16,185,129,0.06)", border: "1px solid rgba(16,185,129,0.18)", borderRadius: "14px", padding: "12px 16px", display: "flex", flexDirection: "column", gap: "5px", fontSize: "12.5px" }}>
                                                         <div style={{ color: "#065f46", fontWeight: 700, display: "flex", alignItems: "center", gap: "6px" }}>
                                                             <span>📅 Associated Appointment Visit:</span>
                                                             <span style={{ color: "#047857" }}>{aptDate ? `${aptDate}${aptTime ? ` at ${aptTime}` : ''}` : 'Hospital Consultation Visit'}</span>
                                                         </div>
                                                         {docName && (
                                                             <div style={{ color: "#334155", fontWeight: 600 }}>
                                                                 <span>👨‍⚕️ Prescribed by:</span> <strong>{docName}</strong> {m.Doctor?.specialization ? `(${m.Doctor.specialization})` : ''}
                                                             </div>
                                                         )}
                                                         {aptNotes && (
                                                             <div style={{ color: "#475569" }}>
                                                                 <span>📝 Consultation Notes / Reason:</span> <em>{aptNotes}</em>
                                                             </div>
                                                         )}
                                                     </div>
                                                 </div>
                                             );
                                         })}
                                         {prescriptionList.length === 0 && (
                                             <div className="pd-empty-records" style={{ padding: "24px", textAlign: "center", color: "#065f46" }}>
                                                 No active prescriptions recorded in your medical chart.
                                             </div>
                                         )}
                                     </div>

                                     <div className="pd-adherence-bar-wrap">
                                         <div className="pd-adherence-label">
                                             <span>Weekly adherence</span>
                                             <span>{patientInfo?.medicationAdherence || 96}%</span>
                                         </div>
                                         <div className="pd-adherence-bar">
                                             <div className="pd-adherence-fill" style={{ width: `${patientInfo?.medicationAdherence || 96}%` }} />
                                         </div>
                                     </div>
                                 </div>
                             )}

                             {/* ── Appointments ── */}
                             {activeTab === "appointments" && (
                                 <div className="pd-panel">
                                     <div className="pd-panel-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                         <div>
                                             <div className="pd-panel-label">Patient Consultation Desk</div>
                                             <div className="pd-panel-title">Your appointment schedule</div>
                                         </div>
                                         <button
                                             onClick={() => setShowAptModal(true)}
                                             className="pd-signout-btn"
                                             style={{
                                                 background: "linear-gradient(135deg, #10b981, #059669)",
                                                 border: "none",
                                                 color: "#fff",
                                                 fontWeight: 700,
                                                 padding: "10px 18px",
                                                 borderRadius: "10px",
                                                 cursor: "pointer",
                                                 boxShadow: "0 4px 10px rgba(16,185,129,0.2)"
                                             }}
                                         >
                                             Schedule Visit
                                         </button>
                                     </div>

                                     {/* Sub-navigation category filter tabs */}
                                     <div style={{ display: "flex", gap: "10px", margin: "16px 0 24px", flexWrap: "wrap", borderBottom: "1.5px solid rgba(16,185,129,0.12)", paddingBottom: "14px" }}>
                                         {[
                                             { id: "upcoming", label: "Upcoming Visits", count: upcomingApts.length, color: "#3b82f6" },
                                             { id: "attended", label: "Attended History", count: attendedApts.length, color: "#10b981" },
                                             { id: "not_attended", label: "Not Attended / Missed", count: notAttendedApts.length, color: "#ef4444" },
                                             { id: "all", label: "All Appointments", count: sortedScheduleList.length, color: "#64748b" },
                                         ].map((f) => (
                                             <button
                                                 key={f.id}
                                                 onClick={() => setAptFilter(f.id)}
                                                 style={{
                                                     padding: "8px 18px",
                                                     borderRadius: "100px",
                                                     fontSize: "12.5px",
                                                     fontWeight: 700,
                                                     cursor: "pointer",
                                                     border: aptFilter === f.id ? "none" : "1px solid rgba(16,185,129,0.2)",
                                                     background: aptFilter === f.id ? "linear-gradient(135deg, #10b981, #059669)" : "#ffffff",
                                                     color: aptFilter === f.id ? "#ffffff" : "#022c22",
                                                     display: "flex",
                                                     alignItems: "center",
                                                     gap: "8px",
                                                     boxShadow: aptFilter === f.id ? "0 4px 12px rgba(16,185,129,0.25)" : "0 2px 6px rgba(0,0,0,0.03)",
                                                     transition: "all 0.2s"
                                                 }}
                                             >
                                                 <span>{f.label}</span>
                                                 <span style={{
                                                     background: aptFilter === f.id ? "rgba(255,255,255,0.28)" : `${f.color}18`,
                                                     color: aptFilter === f.id ? "#ffffff" : f.color,
                                                     padding: "2px 8px",
                                                     borderRadius: "10px",
                                                     fontSize: "11px",
                                                     fontWeight: 800
                                                 }}>
                                                     {f.count}
                                                 </span>
                                             </button>
                                         ))}
                                     </div>

                                     <div className="pd-apt-list">
                                         {filteredScheduleList.map((a, idx) => (
                                             <div className="pd-apt-card" key={idx}>
                                                 <div className="pd-apt-date-col">
                                                     <div className="pd-apt-day">{new Date(a.appointmentDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</div>
                                                     <div className="pd-apt-time">{a.timeSlot}</div>
                                                 </div>
                                                 <div className="pd-apt-body">
                                                     <div className="pd-apt-type">{a.notes || "Clinical Consultation"}</div>
                                                     <div className="pd-apt-doctor">
                                                         {a.Doctor?.User?.name ? (a.Doctor.User.name.startsWith("Dr.") ? a.Doctor.User.name : `Dr. ${a.Doctor.User.name}`) : "Attending Provider"} ({a.Doctor?.specialization || "Specialist"})
                                                     </div>
                                                     <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "12px", flexWrap: "wrap" }}>
                                                         <span className={`pd-apt-tag ${a.status.toLowerCase().replace(/\s+/g, '-')}`}>{a.status}</span>

                                                         {a.reportUrl && (
                                                             <a
                                                                 href={a.reportUrl}
                                                                 target="_blank"
                                                                 rel="noopener noreferrer"
                                                                 style={{
                                                                     display: "inline-flex",
                                                                     alignItems: "center",
                                                                     gap: "6px",
                                                                     fontSize: "11.5px",
                                                                     fontWeight: 700,
                                                                     color: "#059669",
                                                                     background: "rgba(16,185,129,0.12)",
                                                                     padding: "6px 14px",
                                                                     borderRadius: "100px",
                                                                     textDecoration: "none",
                                                                     border: "1px solid rgba(16,185,129,0.2)"
                                                                 }}
                                                             >
                                                                 <FileText size={13} />
                                                                 <span>View Report ({a.reportName || "File"})</span>
                                                                 <Download size={12} />
                                                             </a>
                                                         )}

                                                         {a.status === "Scheduled" && (
                                                              <label
                                                                  htmlFor={`apt-report-${a.id}`}
                                                                  style={{
                                                                      display: "inline-flex",
                                                                      alignItems: "center",
                                                                      gap: "6px",
                                                                      fontSize: "12px",
                                                                      fontWeight: 700,
                                                                      color: "#0284c7",
                                                                      background: "linear-gradient(135deg, rgba(14,165,233,0.15), rgba(2,132,199,0.22))",
                                                                      padding: "7px 16px",
                                                                      borderRadius: "100px",
                                                                      cursor: "pointer",
                                                                      border: "1.5px solid rgba(14,165,233,0.35)",
                                                                      boxShadow: "0 2px 8px rgba(14,165,233,0.12)",
                                                                      transition: "all 0.2s"
                                                                  }}
                                                              >
                                                                  <UploadCloud size={14} style={{ color: "#0284c7" }} />
                                                                  <span>{a.reportUrl ? "Update / Replace Report" : "Upload Medical Report for Doctor"}</span>
                                                                  <input
                                                                      id={`apt-report-${a.id}`}
                                                                      type="file"
                                                                      accept="image/*,application/pdf"
                                                                      style={{ display: "none" }}
                                                                      onChange={(e) => handleAppointmentReportUpload(a.id, e.target.files[0])}
                                                                  />
                                                              </label>
                                                          )}
                                                      </div>
                                                  </div>
                                              </div>
                                         ))}
                                         {filteredScheduleList.length === 0 && (
                                             <div className="pd-empty-records" style={{ padding: "32px", textAlign: "center", color: "#065f46" }}>
                                                 No {aptFilter === "upcoming" ? "upcoming" : aptFilter === "attended" ? "attended consultation" : aptFilter === "not_attended" ? "unattended/missed" : ""} appointments found in this view.
                                             </div>
                                         )}
                                    </div>
                                </div>
                            )}

                            {/* ── Records ── */}
                            {activeTab === "records" && (
                                <div className="pd-panel">
                                    <div className="pd-panel-header">
                                        <div>
                                            <div className="pd-panel-label">Medical Records</div>
                                            <div className="pd-panel-title">Your recent documents</div>
                                        </div>
                                        <div className="pd-panel-icon-wrap">
                                            <ClipboardList size={18} />
                                        </div>
                                    </div>

                                    <div className="pd-rec-list">
                                        {(() => {
                                            const documentRecords = triageHistory
                                                .filter(item => item.documentUrl)
                                                .map(item => {
                                                    const urlParts = item.documentUrl.split('/');
                                                    const rawFilename = urlParts[urlParts.length - 1];
                                                    // Clean system prefixes from filename
                                                    const name = rawFilename.replace(/^[a-fA-F0-9-]{36}_\d+_/g, '').replace(/^[a-fA-F0-9-]{36}_/g, '');
                                                    return {
                                                        name: name || "Medical Document",
                                                        date: new Date(item.createdAt).toLocaleDateString("en-US", {
                                                            day: 'numeric',
                                                            month: 'long',
                                                            year: 'numeric'
                                                        }),
                                                        detail: item.symptomsText || `Triage Recommendation: ${item.aiRecommendation}`,
                                                        tag: "Triage Report",
                                                        url: item.documentUrl,
                                                        isDynamic: true
                                                    };
                                                });
                                            const allRecords = documentRecords;

                                            if (allRecords.length === 0) {
                                                return <div className="pd-empty-records">No medical documents found.</div>;
                                            }

                                            return allRecords.map((r, idx) => (
                                                <div
                                                    className="pd-rec-card"
                                                    key={idx}
                                                    onClick={() => r.url && window.open(r.url, "_blank")}
                                                    style={{ cursor: r.url ? "pointer" : "default" }}
                                                >
                                                    <div className="pd-rec-icon">
                                                        <FileText size={18} />
                                                    </div>
                                                    <div className="pd-rec-body">
                                                        <div className="pd-rec-name">{r.name}</div>
                                                        <div className="pd-rec-date">{r.date}</div>
                                                        <div className="pd-rec-detail" style={{ whiteSpace: "pre-line", fontSize: "11.5px" }}>{r.detail}</div>
                                                    </div>
                                                    <span className="pd-rec-tag">{r.tag}</span>
                                                    {r.url && (
                                                        <a
                                                            href={r.url}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="pd-rec-download"
                                                            onClick={(e) => e.stopPropagation()}
                                                            title="Download document"
                                                        >
                                                            <Download size={13} />
                                                        </a>
                                                    )}
                                                </div>
                                            ));
                                        })()}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* ── Aside ── */}
                        <div className="pd-aside">

                            {/* Care team */}
                            <div className="pd-panel">
                                <div className="pd-panel-header">
                                    <div>
                                        <div className="pd-panel-label">Care Team</div>
                                        <div className="pd-panel-title">Who supports you</div>
                                    </div>
                                    <div className="pd-panel-icon-wrap">
                                        <Stethoscope size={18} />
                                    </div>
                                </div>

                                <div className="pd-team-list">
                                    {sidebarCareTeam.map((p, idx) => (
                                        <div
                                            className="pd-team-card"
                                            key={p.id || idx}
                                            onClick={() => {
                                                setAptDoctorId(p.id);
                                                setShowAptModal(true);
                                            }}
                                            style={{ cursor: "pointer" }}
                                            title="Click to schedule a consultation with this doctor"
                                        >
                                            <div className="pd-team-avatar" style={{ background: p.color }}>
                                                {p.initial}
                                            </div>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                                    <span className="pd-team-role">{p.role}</span>
                                                    {p.hasAppointment && (
                                                        <span style={{ fontSize: "9.5px", background: "rgba(5,150,105,0.12)", color: "#059669", padding: "1px 6px", borderRadius: "100px", fontWeight: 700 }}>
                                                            Assigned
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="pd-team-name" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</div>
                                            </div>
                                            <ChevronRight size={15} className="pd-team-chevron" />
                                        </div>
                                    ))}
                                </div>

                                {dynamicCareTeam.length > 3 && (
                                    <button
                                        onClick={() => setShowAllCareTeamModal(true)}
                                        style={{
                                            width: "100%",
                                            marginTop: "12px",
                                            padding: "9px 14px",
                                            background: "rgba(16,185,129,0.08)",
                                            border: "1px solid rgba(16,185,129,0.18)",
                                            borderRadius: "12px",
                                            color: "#059669",
                                            fontSize: "12.5px",
                                            fontWeight: 700,
                                            cursor: "pointer",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            gap: "6px",
                                            transition: "all 0.2s"
                                        }}
                                    >
                                        <span>View All Specialists ({dynamicCareTeam.length})</span>
                                        <ChevronRight size={14} />
                                    </button>
                                )}
                            </div>

                            {/* Care plan */}
                            <div className="pd-panel">
                                <div className="pd-panel-header">
                                    <div>
                                        <div className="pd-panel-label">Care Plan</div>
                                        <div className="pd-panel-title">Today's actions</div>
                                    </div>
                                    <div className="pd-panel-icon-wrap">
                                        <ClipboardList size={18} />
                                    </div>
                                </div>

                                <div className="pd-plan-list">
                                    {carePlanList.map((s) => (
                                        <div
                                            className={`pd-plan-item ${s.done ? "done" : "todo"}`}
                                            key={s.id}
                                            onClick={() => handleToggleCareStep(s.id)}
                                            style={{ cursor: "pointer" }}
                                        >
                                            <div className={`pd-plan-check ${s.done ? "done" : "todo"}`}>
                                                <CheckCircle2 size={14} />
                                            </div>
                                            <span className={`pd-plan-text ${s.done ? "done" : ""}`}>
                                                {s.text}
                                            </span>
                                        </div>
                                    ))}
                                    {carePlanList.length === 0 && (
                                        <div style={{ color: "#065f46", fontSize: "13px", padding: "10px" }}>No checklist items today.</div>
                                    )}
                                </div>

                                <div className="pd-divider" style={{ margin: "18px 0 14px" }} />
                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", color: "#065f46", fontWeight: 500 }}>
                                    <span>Progress</span>
                                    <span style={{ color: "#059669", fontWeight: 700 }}>{completedCount} / {totalCount} complete</span>
                                </div>
                                <div className="pd-adherence-bar" style={{ marginTop: 8 }}>
                                    <div className="pd-adherence-fill" style={{ width: `${progressPercent}%` }} />
                                </div>
                            </div>

                            {/* CTA */}
                            <div className="pd-cta">
                                <div className="pd-cta-deco" />
                                <div className="pd-cta-label">Quick action</div>
                                <div className="pd-cta-title">Need to reach someone?</div>
                                <p className="pd-cta-p">
                                    Report a symptom, request a refill, or reschedule a visit — your care team is one tap away.
                                </p>
                                <button
                                    className="pd-cta-btn"
                                    onClick={() => setActiveTab("support")}
                                >
                                    Contact care team
                                    <ArrowRight size={15} />
                                </button>
                            </div>

                        </div>
                    </div>
                </div>
            </div>


            {/* ── AI Symptom Chat Bar (bottom-center) ── */}
            <div className="ai-bar-anchor">
                <div className="ai-chat-container">

                    {/* ── EXPANDED panel: appears after first message ── */}
                    {aiMessages.length > 0 && (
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
                                    onClick={() => { setAiMessages([]); setAiSymptoms(""); setSelectedFile(null); setFilePreview(null); setAiLoading(false); }}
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
                                                    <div className="ai-pred-top">
                                                        <div>
                                                            <div className="ai-pred-label">
                                                                {msg.prediction.documentUrl ? "Gemini 1.5 Flash • Report Summary" : "Trained Disease Model"}
                                                            </div>
                                                            <div className="ai-pred-title">
                                                                {msg.prediction.documentUrl ? msg.prediction.condition : `Likely condition: ${msg.prediction.condition}`}
                                                            </div>
                                                        </div>
                                                        <div className={`ai-pred-badge ${msg.prediction.severity.toLowerCase()}`}>
                                                            {msg.prediction.matchLabel}
                                                        </div>
                                                    </div>

                                                    <div className="ai-pred-summary">{msg.prediction.summary}</div>

                                                    {msg.prediction.documentUrl && (
                                                        <div className="ai-pred-doc-attached">
                                                            <div className="ai-pred-doc-label">Uploaded Document:</div>
                                                            <a
                                                                href={msg.prediction.documentUrl}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="ai-pred-doc-link"
                                                            >
                                                                <FileText size={14} />
                                                                <span>{msg.prediction.documentName || 'View Document'}</span>
                                                                <Download size={12} />
                                                            </a>
                                                        </div>
                                                    )}

                                                    {msg.prediction.record && (
                                                        <div className="ai-pred-record">
                                                            <div className="ai-pred-record-head">Disease record</div>
                                                            <div className="ai-pred-record-grid">
                                                                <div>
                                                                    <div className="ai-pred-record-label">Record type</div>
                                                                    <div className="ai-pred-record-value">{msg.prediction.record.type}</div>
                                                                </div>
                                                                <div>
                                                                    <div className="ai-pred-record-label">Record label</div>
                                                                    <div className="ai-pred-record-value">{msg.prediction.record.label}</div>
                                                                </div>
                                                            </div>
                                                            <div className="ai-pred-record-subtitle">Common symptoms</div>
                                                            <div className="ai-pred-chip-row">
                                                                {msg.prediction.record.symptoms.map((item) => (
                                                                    <span className="ai-pred-chip" key={item}>{item}</span>
                                                                ))}
                                                            </div>
                                                            <div className="ai-pred-record-subtitle">Precautions</div>
                                                            <div className="ai-pred-chip-row">
                                                                {msg.prediction.record.precautions.map((item) => (
                                                                    <span className="ai-pred-chip" key={item}>{item}</span>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {!!msg.prediction.matchedSymptoms?.length && (
                                                        <div className="ai-pred-section">
                                                            <div className="ai-pred-section-title">Matched symptoms</div>
                                                            <div className="ai-pred-chip-row">
                                                                {msg.prediction.matchedSymptoms.map((symptom) => (
                                                                    <span className="ai-pred-chip" key={symptom}>{symptom}</span>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    <div className="ai-pred-grid">
                                                        <div className="ai-pred-box">
                                                            <div className="ai-pred-box-title">Next steps</div>
                                                            <ul className="ai-pred-list">
                                                                {msg.prediction.careAdvice.map((item) => (
                                                                    <li key={item}>{item}</li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                        <div className="ai-pred-box warning">
                                                            <div className="ai-pred-box-title">Watch for</div>
                                                            <ul className="ai-pred-list">
                                                                {msg.prediction.redFlags.map((item) => (
                                                                    <li key={item}>{item}</li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                    </div>

                                                    {/* ── Suggested Doctors & Direct Appointment Booking ── */}
                                                    {(msg.prediction.recommendedDoctors?.length > 0 || msg.prediction.specialistType) && (
                                                        <div className="ai-pred-doctors-section" style={{
                                                            marginTop: "16px",
                                                            padding: "16px",
                                                            background: "linear-gradient(135deg, rgba(236,253,245,0.95), rgba(255,255,255,0.98))",
                                                            border: "1.5px solid rgba(16,185,129,0.25)",
                                                            borderRadius: "16px",
                                                            boxShadow: "0 4px 15px rgba(16,185,129,0.08)"
                                                        }}>
                                                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
                                                                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                                                    <Stethoscope size={16} style={{ color: "#059669" }} />
                                                                    <span style={{ fontSize: "12px", fontWeight: 800, color: "#064e3b", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                                                                        Suggested Specialist Doctor
                                                                    </span>
                                                                </div>
                                                                <span style={{ fontSize: "11px", fontWeight: 700, padding: "3px 10px", borderRadius: "100px", background: "rgba(16,185,129,0.12)", color: "#059669" }}>
                                                                    {msg.prediction.specialistType || "Specialist"}
                                                                </span>
                                                            </div>

                                                            {msg.prediction.recommendedDoctors?.length > 0 ? (
                                                                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                                                                    {msg.prediction.recommendedDoctors.map((doc) => (
                                                                        <div key={doc.id} style={{
                                                                            display: "flex",
                                                                            alignItems: "center",
                                                                            justifyContent: "space-between",
                                                                            flexWrap: "wrap",
                                                                            gap: "12px",
                                                                            padding: "14px",
                                                                            background: "#ffffff",
                                                                            border: "1px solid rgba(16,185,129,0.2)",
                                                                            borderRadius: "14px"
                                                                        }}>
                                                                            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                                                                <div style={{
                                                                                    width: "40px",
                                                                                    height: "40px",
                                                                                    borderRadius: "12px",
                                                                                    background: "linear-gradient(135deg, #10b981, #059669)",
                                                                                    color: "#ffffff",
                                                                                    fontWeight: 800,
                                                                                    fontSize: "16px",
                                                                                    display: "flex",
                                                                                    alignItems: "center",
                                                                                    justifyContent: "center"
                                                                                }}>
                                                                                    {doc.name ? doc.name.replace(/^Dr\.\s*/i, '').charAt(0) : "D"}
                                                                                </div>
                                                                                <div>
                                                                                    <div style={{ fontSize: "14px", fontWeight: 700, color: "#022c22" }}>
                                                                                        {doc.name.startsWith("Dr.") ? doc.name : `Dr. ${doc.name}`}
                                                                                    </div>
                                                                                    <div style={{ fontSize: "12px", color: "#059669", fontWeight: 600 }}>
                                                                                        {doc.specialization || msg.prediction.specialistType}
                                                                                    </div>
                                                                                    <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                                                                                        {doc.licenseNumber ? `License: ${doc.licenseNumber} · ` : ""}{doc.availability || "Available for Consultation"}
                                                                                    </div>
                                                                                </div>
                                                                            </div>

                                                                            <button
                                                                                onClick={() => {
                                                                                    setAptDoctorId(doc.id);
                                                                                    setAptNotes(`AI Prediction Follow-up: ${msg.prediction.condition} (${doc.specialization || msg.prediction.specialistType})`);
                                                                                    setShowAptModal(true);
                                                                                }}
                                                                                style={{
                                                                                    display: "inline-flex",
                                                                                    alignItems: "center",
                                                                                    gap: "8px",
                                                                                    padding: "10px 16px",
                                                                                    background: "linear-gradient(135deg, #10b981, #059669)",
                                                                                    border: "none",
                                                                                    borderRadius: "10px",
                                                                                    color: "#ffffff",
                                                                                    fontSize: "12.5px",
                                                                                    fontWeight: 700,
                                                                                    cursor: "pointer",
                                                                                    boxShadow: "0 4px 12px rgba(16,185,129,0.25)",
                                                                                    transition: "all 0.2s ease"
                                                                                }}
                                                                            >
                                                                                <Calendar size={14} />
                                                                                <span>Make Appointment</span>
                                                                            </button>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            ) : (
                                                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", padding: "12px 14px", background: "#ffffff", borderRadius: "12px", border: "1px solid rgba(16,185,129,0.15)" }}>
                                                                    <div>
                                                                        <div style={{ fontSize: "13px", fontWeight: 700, color: "#022c22" }}>
                                                                            Consult {msg.prediction.specialistType || "a Specialist"}
                                                                        </div>
                                                                        <div style={{ fontSize: "11.5px", color: "#059669" }}>
                                                                            Recommended care path for {msg.prediction.condition}
                                                                        </div>
                                                                    </div>
                                                                    <button
                                                                        onClick={() => {
                                                                            setAptNotes(`AI Prediction Follow-up: ${msg.prediction.condition} (${msg.prediction.specialistType})`);
                                                                            setShowAptModal(true);
                                                                        }}
                                                                        style={{
                                                                            display: "inline-flex",
                                                                            alignItems: "center",
                                                                            gap: "6px",
                                                                            padding: "9px 14px",
                                                                            background: "linear-gradient(135deg, #10b981, #059669)",
                                                                            border: "none",
                                                                            borderRadius: "10px",
                                                                            color: "#ffffff",
                                                                            fontSize: "12px",
                                                                            fontWeight: 700,
                                                                            cursor: "pointer"
                                                                        }}
                                                                    >
                                                                        <Calendar size={13} />
                                                                        <span>Make Appointment</span>
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}

                                                    {!!msg.prediction.alternatives.length && (
                                                        <div className="ai-pred-alt">
                                                            <span className="ai-pred-alt-label">Other possibilities:</span>
                                                            <span className="ai-pred-alt-value">
                                                                {msg.prediction.alternatives.map((item) => `${item.disease} (${item.score})`).join(" · ")}
                                                            </span>
                                                        </div>
                                                    )}

                                                    {!msg.prediction.record && !!msg.prediction.diseaseOptions?.length && (
                                                        <div className="ai-pred-alt">
                                                            <span className="ai-pred-alt-label">Valid disease options:</span>
                                                            <span className="ai-pred-alt-value">{msg.prediction.diseaseOptions.join(" · ")}</span>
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
                                        <label htmlFor="ai-file-upload-expanded" className="ai-file-upload-btn" title="Attach medical document (Image/PDF)">
                                            <Paperclip size={16} />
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
                                        disabled={aiLoading || (aiSymptoms.trim().length < 5 && !selectedFile)}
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

                    {/* ── COLLAPSED bar: compact single-line input before first message ── */}
                    {aiMessages.length === 0 && (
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
                                <div className="ai-bar-brain"><Brain size={18} /></div>
                                <input
                                    id="ai-symptom-fab-input"
                                    className="ai-bar-input"
                                    placeholder="Describe symptoms or upload medical documents for AI disease prediction…"
                                    value={aiSymptoms}
                                    onChange={(e) => setAiSymptoms(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" && (aiSymptoms.trim().length >= 5 || selectedFile)) handleAiAnalyze();
                                    }}
                                />
                                <label htmlFor="ai-file-upload-collapsed" className="ai-bar-upload" title="Attach medical document (Image/PDF)">
                                    <Paperclip size={16} />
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
                                    disabled={aiLoading || (aiSymptoms.trim().length < 5 && !selectedFile)}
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
                        <form onSubmit={handleBookAppointment} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <label style={{ fontSize: "12px", fontWeight: 600, color: "#059669" }}>Select Speciality / Doctor</label>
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
                                <label style={{ fontSize: "12px", fontWeight: 600, color: "#059669" }}>Date of Visit</label>
                                <input
                                    type="date"
                                    required
                                    value={aptDate}
                                    onChange={(e) => setAptDate(e.target.value)}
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
                                    <option value="09:30 AM">09:30 AM</option>
                                    <option value="11:00 AM">11:00 AM</option>
                                    <option value="02:30 PM">02:30 PM</option>
                                    <option value="04:00 PM">04:00 PM</option>
                                </select>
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
                                        <div style={{ width: "40px", height: "40px", borderRadius: "12px", background: doc.color, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "16px" }}>
                                            {doc.initial}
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
