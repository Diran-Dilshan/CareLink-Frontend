import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import {
    LayoutDashboard, Users, UploadCloud, BrainCircuit, ClipboardList,
    LogOut, Search, Plus, Check, X, Activity, FileText, AlertTriangle,
    HeartPulse, Clock, FileSpreadsheet, Eye, UserMinus, ShieldAlert,
    Stethoscope, Zap, ChevronRight, Bell, TrendingUp, UserRound,
    Calendar, Download
} from "lucide-react";

/* ─── Inline CSS (light emerald theme — matches Patient Dashboard) ─── */
const css = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap');

* { box-sizing: border-box; margin: 0; padding: 0; }

.dd-root {
    display: flex;
    height: 100vh;
    width: 100vw;
    overflow: hidden;
    background: #eef8f0;
    font-family: 'Inter', sans-serif;
    color: #022c22;
    position: fixed;
    inset: 0;
}

/* ── Ambient background ── */
.dd-bg {
    position: fixed; inset: 0; pointer-events: none; z-index: 0;
    overflow: hidden;
}
.dd-bg-blob {
    position: absolute;
    border-radius: 50%;
    filter: blur(80px);
    pointer-events: none;
}
.dd-bg-blob-1 { width: 500px; height: 500px; background: radial-gradient(circle, rgba(16,185,129,0.18) 0%, transparent 70%); top: -120px; left: -120px; animation: blobFloat 18s ease-in-out infinite; }
.dd-bg-blob-2 { width: 480px; height: 480px; background: radial-gradient(circle, rgba(59,130,246,0.12) 0%, transparent 70%); bottom: -100px; right: -100px; animation: blobFloat 22s ease-in-out infinite reverse; }
.dd-bg-blob-3 { width: 360px; height: 360px; background: radial-gradient(circle, rgba(139,92,246,0.08) 0%, transparent 70%); top: 40%; left: 50%; animation: blobFloat 15s ease-in-out infinite 4s; }
@keyframes blobFloat {
    0%, 100% { transform: translate(0,0) scale(1); }
    33% { transform: translate(30px,-40px) scale(1.06); }
    66% { transform: translate(-20px,20px) scale(0.96); }
}

/* ── Sidebar ── */
.dd-sidebar {
    width: 260px;
    min-width: 260px;
    height: 100vh;
    background: rgba(255,255,255,0.92);
    border-right: 1px solid rgba(16,185,129,0.15);
    display: flex;
    flex-direction: column;
    padding: 24px 16px;
    z-index: 20;
    position: relative;
    backdrop-filter: blur(16px);
    box-shadow: 4px 0 24px rgba(16,185,129,0.06);
}
.dd-sidebar::after {
    content: '';
    position: absolute;
    top: 0; right: 0; bottom: 0;
    width: 1px;
    background: linear-gradient(180deg, transparent, rgba(16,185,129,0.25), transparent);
}

.dd-brand {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 4px 8px;
    margin-bottom: 28px;
}
.dd-brand-icon {
    width: 40px; height: 40px;
    background: linear-gradient(135deg, #10b981, #059669);
    border-radius: 13px;
    display: flex; align-items: center; justify-content: center;
    color: #fff;
    box-shadow: 0 4px 14px rgba(16,185,129,0.32);
    animation: ddPulse 3s ease-in-out infinite;
}
@keyframes ddPulse {
    0%, 100% { box-shadow: 0 4px 14px rgba(16,185,129,0.32); }
    50% { box-shadow: 0 4px 22px rgba(16,185,129,0.5); }
}
.dd-brand-name { font-size: 17px; font-weight: 800; color: #022c22; letter-spacing: -0.3px; }
.dd-brand-sub { font-size: 9px; color: #059669; text-transform: uppercase; letter-spacing: 0.22em; font-weight: 700; margin-top: 1px; }

/* Doctor profile card */
.dd-doc-card {
    background: linear-gradient(135deg, rgba(209,250,229,0.7), rgba(255,255,255,0.8));
    border: 1px solid rgba(16,185,129,0.2);
    border-radius: 18px;
    padding: 14px 16px;
    margin-bottom: 28px;
    display: flex;
    align-items: center;
    gap: 12px;
    position: relative;
    overflow: hidden;
    box-shadow: 0 4px 16px rgba(16,185,129,0.08);
}
.dd-doc-card::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0; height: 1px;
    background: linear-gradient(90deg, transparent, rgba(16,185,129,0.4), transparent);
}
.dd-doc-avatar {
    width: 42px; height: 42px;
    border-radius: 50%;
    background: linear-gradient(135deg, #10b981, #059669);
    display: flex; align-items: center; justify-content: center;
    font-weight: 800; font-size: 14px; color: #fff;
    position: relative; flex-shrink: 0;
    box-shadow: 0 4px 12px rgba(16,185,129,0.35);
}
.dd-doc-online {
    position: absolute; bottom: 1px; right: 1px;
    width: 10px; height: 10px;
    background: #10b981; border-radius: 50%;
    border: 2px solid #fff;
    box-shadow: 0 0 6px rgba(16,185,129,0.7);
    animation: ddOnlinePulse 2s ease-in-out infinite;
}
@keyframes ddOnlinePulse {
    0%, 100% { box-shadow: 0 0 6px rgba(16,185,129,0.7); }
    50% { box-shadow: 0 0 12px rgba(16,185,129,1); }
}
.dd-doc-name { font-size: 13px; font-weight: 700; color: #022c22; }
.dd-doc-role { font-size: 10px; color: #6b7280; margin-top: 2px; font-weight: 500; }
.dd-doc-badge {
    margin-left: auto;
    background: rgba(16,185,129,0.12);
    border: 1px solid rgba(16,185,129,0.22);
    border-radius: 8px; padding: 3px 8px;
    font-size: 9px; font-weight: 700; color: #059669;
    text-transform: uppercase; letter-spacing: 0.12em;
}

/* Nav items */
.dd-nav { display: flex; flex-direction: column; gap: 4px; flex: 1; }
.dd-nav-item {
    display: flex; align-items: center; gap: 11px;
    padding: 11px 14px; border-radius: 14px;
    font-size: 13px; font-weight: 600; cursor: pointer;
    border: 1px solid transparent; transition: all 0.22s;
    color: #065f46; background: none; width: 100%; text-align: left;
    position: relative;
}
.dd-nav-item:hover {
    color: #022c22;
    background: rgba(16,185,129,0.07);
    border-color: rgba(16,185,129,0.12);
}
.dd-nav-item.active {
    background: linear-gradient(135deg, rgba(16,185,129,0.14), rgba(5,150,105,0.08));
    border-color: rgba(16,185,129,0.22);
    color: #059669;
    box-shadow: 0 4px 14px rgba(16,185,129,0.1);
}
.dd-nav-item.active::before {
    content: ''; position: absolute;
    left: 0; top: 18%; bottom: 18%; width: 3px;
    background: linear-gradient(180deg, #10b981, #059669);
    border-radius: 0 3px 3px 0;
}
.dd-nav-badge {
    margin-left: auto; min-width: 20px; height: 20px;
    border-radius: 10px; padding: 0 6px;
    display: flex; align-items: center; justify-content: center;
    font-size: 10px; font-weight: 800;
}
.dd-nav-badge.red { background: rgba(239,68,68,0.1); color: #dc2626; border: 1px solid rgba(239,68,68,0.2); animation: ddBadgePulse 1.5s ease-in-out infinite; }
.dd-nav-badge.blue { background: rgba(99,102,241,0.1); color: #4f46e5; border: 1px solid rgba(99,102,241,0.2); }
.dd-nav-badge.cyan { background: rgba(16,185,129,0.12); color: #059669; border: 1px solid rgba(16,185,129,0.2); }
@keyframes ddBadgePulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }

.dd-signout {
    display: flex; align-items: center; gap: 11px;
    padding: 11px 14px; border-radius: 14px;
    font-size: 13px; font-weight: 600;
    cursor: pointer; border: none; background: none;
    color: #94a3b8; margin-top: 8px; transition: all 0.2s;
    width: 100%; text-align: left;
}
.dd-signout:hover { color: #dc2626; background: rgba(239,68,68,0.06); }

/* ── Main area ── */
.dd-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    position: relative;
    z-index: 10;
}

/* Top header */
.dd-header {
    display: flex; align-items: center; justify-content: space-between;
    padding: 18px 32px;
    background: rgba(255,255,255,0.88);
    border-bottom: 1px solid rgba(16,185,129,0.12);
    backdrop-filter: blur(16px);
    flex-shrink: 0; position: relative; overflow: hidden;
    box-shadow: 0 1px 0 rgba(16,185,129,0.08), 0 4px 16px rgba(16,185,129,0.04);
}
.dd-header-ecg {
    position: absolute; bottom: 0; left: 0; right: 0; height: 2px;
    background: linear-gradient(90deg, transparent, rgba(16,185,129,0.5), rgba(5,150,105,0.4), transparent);
    animation: ddEcgScan 3s linear infinite;
}
@keyframes ddEcgScan {
    0% { opacity: 0.4; } 50% { opacity: 1; } 100% { opacity: 0.4; }
}
.dd-header-left h2 { font-size: 18px; font-weight: 800; color: #022c22; letter-spacing: -0.3px; }
.dd-header-left p { font-size: 11px; color: #059669; margin-top: 3px; font-weight: 500; }
.dd-header-right { display: flex; align-items: center; gap: 12px; }
.dd-ai-pill {
    display: flex; align-items: center; gap: 8px;
    padding: 8px 16px;
    background: rgba(255,255,255,0.75);
    border: 1px solid rgba(16,185,129,0.22);
    border-radius: 100px;
    font-size: 12px; font-weight: 600; color: #059669;
    box-shadow: 0 2px 8px rgba(16,185,129,0.1);
}
.dd-ai-dot {
    width: 7px; height: 7px; background: #10b981; border-radius: 50%;
    animation: ddAiPulse 2s ease-in-out infinite;
    box-shadow: 0 0 6px rgba(16,185,129,0.7);
}
@keyframes ddAiPulse { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.3); opacity: 0.6; } }
.dd-header-doc {
    display: flex; align-items: center; gap: 10px;
    padding: 8px 14px;
    background: rgba(255,255,255,0.75);
    border: 1px solid rgba(16,185,129,0.18);
    border-radius: 14px;
    box-shadow: 0 2px 8px rgba(16,185,129,0.06);
}
.dd-header-avatar {
    width: 32px; height: 32px;
    background: linear-gradient(135deg, #10b981, #059669);
    border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: 11px; font-weight: 800; color: #fff;
}
.dd-header-doc-name { font-size: 12px; font-weight: 700; color: #022c22; }
.dd-header-doc-role { font-size: 10px; color: #6b7280; }

/* ── Scrollable content ── */
.dd-content {
    flex: 1; overflow-y: auto; padding: 28px 32px;
    scrollbar-width: thin;
    scrollbar-color: rgba(16,185,129,0.2) transparent;
}
.dd-content::-webkit-scrollbar { width: 5px; }
.dd-content::-webkit-scrollbar-thumb { background: rgba(16,185,129,0.2); border-radius: 5px; }

/* ── Stat cards ── */
.dd-stats-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 24px; }
@media (max-width: 1280px) { .dd-stats-row { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 640px) { .dd-stats-row { grid-template-columns: 1fr; } }

.dd-stat-card {
    background: rgba(255,255,255,0.88);
    border: 1px solid rgba(16,185,129,0.12);
    border-radius: 20px;
    padding: 20px;
    display: flex; flex-direction: column; gap: 12px;
    position: relative; overflow: hidden;
    transition: transform 0.2s, border-color 0.2s, box-shadow 0.2s;
    cursor: default;
    box-shadow: 0 2px 8px rgba(16,185,129,0.05);
    backdrop-filter: blur(10px);
}
.dd-stat-card:hover {
    transform: translateY(-2px);
    border-color: rgba(16,185,129,0.25);
    box-shadow: 0 8px 28px rgba(16,185,129,0.12);
}
.dd-stat-card-glow {
    position: absolute;
    top: -30px; right: -30px;
    width: 100px; height: 100px;
    border-radius: 50%;
    filter: blur(30px);
    opacity: 0.15;
}
.dd-stat-top { display: flex; align-items: flex-start; justify-content: space-between; }
.dd-stat-icon {
    width: 38px; height: 38px;
    border-radius: 11px;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0;
}
.dd-stat-label { font-size: 10px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.18em; font-weight: 700; }
.dd-stat-val { font-size: 30px; font-weight: 900; color: #022c22; letter-spacing: -1px; margin-top: 6px; line-height: 1; }
.dd-stat-desc { font-size: 11px; color: #059669; font-weight: 500; }

/* ── Panels ── */
.dd-panel {
    background: rgba(255,255,255,0.9);
    border: 1px solid rgba(16,185,129,0.12);
    border-radius: 22px; padding: 24px;
    backdrop-filter: blur(12px);
    position: relative; overflow: hidden;
    box-shadow: 0 2px 8px rgba(16,185,129,0.05), 0 8px 24px rgba(16,185,129,0.04);
}
.dd-panel-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 20px;
}
.dd-panel-title { font-size: 15px; font-weight: 700; color: #022c22; display: flex; align-items: center; gap: 9px; }
.dd-panel-sub { font-size: 11px; color: #6b7280; margin-top: 3px; }
.dd-panel-link {
    font-size: 12px; font-weight: 600; color: #059669;
    background: none; border: none; cursor: pointer;
    display: flex; align-items: center; gap: 4px; transition: color 0.2s;
}
.dd-panel-link:hover { color: #10b981; }

/* ── 2-col layout ── */
.dd-grid-2-1 { display: grid; grid-template-columns: 1fr 340px; gap: 20px; }
@media (max-width: 1280px) { .dd-grid-2-1 { grid-template-columns: 1fr; } }

.dd-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
@media (max-width: 1280px) { .dd-grid-3 { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 768px) { .dd-grid-3 { grid-template-columns: 1fr; } }

.dd-grid-1-2 { display: grid; grid-template-columns: 320px 1fr; gap: 20px; }
@media (max-width: 1280px) { .dd-grid-1-2 { grid-template-columns: 1fr; } }

/* ── Table ── */
.dd-table { width: 100%; border-collapse: collapse; }
.dd-table thead tr { border-bottom: 1px solid rgba(16,185,129,0.1); }
.dd-table th {
    font-size: 10px; text-transform: uppercase; letter-spacing: 0.18em;
    color: #6b7280; font-weight: 700;
    padding: 0 12px 14px 0; text-align: left;
}
.dd-table tbody tr { border-bottom: 1px solid rgba(16,185,129,0.06); transition: background 0.15s; }
.dd-table tbody tr:hover { background: rgba(16,185,129,0.04); }
.dd-table td { padding: 13px 12px 13px 0; font-size: 13px; vertical-align: middle; }

/* ── Patient card ── */
.dd-patient-card {
    background: rgba(255,255,255,0.92);
    border: 1px solid rgba(16,185,129,0.12);
    border-radius: 20px; padding: 20px;
    display: flex; flex-direction: column; gap: 14px;
    transition: all 0.22s; position: relative; overflow: hidden;
    box-shadow: 0 2px 8px rgba(16,185,129,0.05);
}
.dd-patient-card:hover {
    border-color: rgba(16,185,129,0.28);
    box-shadow: 0 8px 28px rgba(16,185,129,0.12);
    transform: translateY(-1px);
}
.dd-patient-card::before {
    content: ''; position: absolute;
    top: 0; left: 0; right: 0; height: 2px;
    background: linear-gradient(90deg, #10b981, #059669);
    opacity: 0; transition: opacity 0.22s;
}
.dd-patient-card:hover::before { opacity: 1; }
.dd-patient-id { font-size: 9px; font-weight: 700; color: #059669; text-transform: uppercase; letter-spacing: 0.2em; font-family: monospace; }
.dd-patient-name { font-size: 15px; font-weight: 700; color: #022c22; margin-top: 3px; }
.dd-patient-status-badge { font-size: 10px; font-weight: 700; padding: 3px 10px; border-radius: 50px; text-transform: uppercase; letter-spacing: 0.08em; }
.dd-patient-status-badge.active { background: rgba(16,185,129,0.12); border: 1px solid rgba(16,185,129,0.22); color: #059669; }
.dd-patient-status-badge.discharged { background: rgba(107,114,128,0.1); border: 1px solid rgba(107,114,128,0.18); color: #6b7280; }
.dd-patient-divider { border: none; border-top: 1px solid rgba(16,185,129,0.1); }
.dd-patient-meta-label { font-size: 9px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.14em; font-weight: 700; }
.dd-patient-meta-val { font-size: 12px; color: #022c22; font-weight: 600; margin-top: 3px; }
.dd-patient-warn {
    display: flex; align-items: flex-start; gap: 8px;
    background: rgba(254,242,242,0.85);
    border: 1px solid rgba(239,68,68,0.18);
    border-radius: 12px; padding: 10px 12px;
    font-size: 11px; color: #b91c1c; line-height: 1.5;
}
.dd-patient-actions { display: flex; gap: 8px; }
.dd-btn-sm {
    flex: 1; padding: 9px 14px; border-radius: 12px;
    font-size: 12px; font-weight: 700; cursor: pointer;
    transition: all 0.2s; border: none;
    display: flex; align-items: center; justify-content: center; gap: 6px;
    font-family: 'Inter', sans-serif;
}
.dd-btn-ghost { background: rgba(255,255,255,0.85); border: 1px solid rgba(16,185,129,0.15); color: #065f46; }
.dd-btn-ghost:hover { background: rgba(16,185,129,0.07); border-color: rgba(16,185,129,0.25); color: #022c22; }
.dd-btn-primary { background: linear-gradient(135deg, #10b981, #059669); color: #fff; box-shadow: 0 4px 14px rgba(16,185,129,0.3); }
.dd-btn-primary:hover { box-shadow: 0 6px 20px rgba(16,185,129,0.45); transform: translateY(-1px); }
.dd-btn-danger { background: rgba(254,242,242,0.85); border: 1px solid rgba(239,68,68,0.2); color: #dc2626; }
.dd-btn-danger:hover { background: rgba(239,68,68,0.12); }

/* ── Inputs ── */
.dd-input, .dd-select, .dd-textarea {
    width: 100%; background: rgba(255,255,255,0.88);
    border: 1px solid rgba(16,185,129,0.15);
    border-radius: 12px; padding: 11px 14px;
    font-size: 13px; color: #022c22; outline: none;
    font-family: 'Inter', sans-serif;
    transition: border-color 0.2s, box-shadow 0.2s;
}
.dd-input:focus, .dd-select:focus, .dd-textarea:focus {
    border-color: #10b981;
    box-shadow: 0 0 0 4px rgba(16,185,129,0.1);
}
.dd-input::placeholder { color: #9ca3af; }
.dd-textarea { resize: vertical; min-height: 90px; }
.dd-label { font-size: 11px; font-weight: 700; color: #065f46; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 6px; display: block; }
.dd-input-group { display: flex; flex-direction: column; gap: 6px; }
.dd-search-wrap { position: relative; }
.dd-search-wrap .dd-input { padding-left: 40px; }
.dd-search-icon { position: absolute; left: 13px; top: 50%; transform: translateY(-50%); color: #9ca3af; pointer-events: none; }

.dd-btn-lg {
    display: flex; align-items: center; justify-content: center; gap: 8px;
    padding: 12px 22px; border-radius: 14px;
    font-size: 13px; font-weight: 700; cursor: pointer;
    transition: all 0.2s; border: none;
    font-family: 'Inter', sans-serif;
}
.dd-btn-lg.primary { background: linear-gradient(135deg, #10b981, #059669); color: #fff; box-shadow: 0 4px 16px rgba(16,185,129,0.3); }
.dd-btn-lg.primary:hover { box-shadow: 0 6px 24px rgba(16,185,129,0.45); transform: translateY(-1px); }
.dd-btn-lg.ghost { background: rgba(255,255,255,0.85); border: 1px solid rgba(16,185,129,0.18); color: #065f46; }
.dd-btn-lg.ghost:hover { background: rgba(16,185,129,0.07); color: #022c22; }

/* ── Alert card (nurse escalation) ── */
.dd-alert-card {
    background: rgba(254,242,242,0.85);
    border: 1px solid rgba(239,68,68,0.2);
    border-radius: 18px; padding: 18px;
    display: flex; flex-direction: column; gap: 12px;
    position: relative; overflow: hidden;
    animation: ddAlertGlow 2.5s ease-in-out infinite;
    box-shadow: 0 4px 16px rgba(239,68,68,0.08);
}
@keyframes ddAlertGlow {
    0%, 100% { box-shadow: 0 4px 16px rgba(239,68,68,0.08); }
    50% { box-shadow: 0 4px 24px rgba(239,68,68,0.16); }
}
.dd-alert-card::before {
    content: ''; position: absolute;
    top: 0; left: 0; bottom: 0; width: 3px;
    background: linear-gradient(180deg, #ef4444, #f97316);
}
.dd-vitals-box {
    background: rgba(255,255,255,0.9);
    border: 1px solid rgba(16,185,129,0.15);
    border-radius: 10px; padding: 10px 14px;
    font-family: monospace; font-size: 12px; color: #059669; letter-spacing: 0.03em;
}

/* ── AI Diagnostics ── */
.dd-gauge-bar {
    width: 100%; height: 5px;
    background: rgba(16,185,129,0.08);
    border-radius: 5px; overflow: hidden;
}
.dd-gauge-fill { height: 100%; border-radius: 5px; transition: width 0.6s ease; }

/* ── Upload drop zone ── */
.dd-dropzone {
    border: 2px dashed rgba(16,185,129,0.22);
    border-radius: 16px; padding: 32px;
    display: flex; flex-direction: column;
    align-items: center; justify-content: center;
    gap: 10px; text-align: center;
    background: rgba(236,253,245,0.4);
    transition: border-color 0.2s, background 0.2s; cursor: pointer;
}
.dd-dropzone:hover { border-color: rgba(16,185,129,0.45); background: rgba(236,253,245,0.7); }
.dd-dropzone.has-file { border-color: rgba(16,185,129,0.4); background: rgba(236,253,245,0.6); }
.dd-dropzone-icon { color: #a7f3d0; transition: color 0.2s; }
.dd-dropzone:hover .dd-dropzone-icon { color: #059669; }

/* ── Modal ── */
.dd-modal-overlay {
    position: fixed; inset: 0;
    background: rgba(2,44,34,0.4);
    backdrop-filter: blur(12px); z-index: 100;
    display: flex; align-items: center; justify-content: center;
    padding: 20px; animation: ddFadeIn 0.2s ease;
}
@keyframes ddFadeIn { from { opacity: 0; } to { opacity: 1; } }
.dd-modal {
    background: #fff;
    border: 1px solid rgba(16,185,129,0.18);
    border-radius: 26px; padding: 32px;
    width: 100%; max-width: 560px;
    max-height: 90vh; overflow-y: auto;
    position: relative;
    animation: ddSlideUp 0.3s cubic-bezier(0.22,1,0.36,1);
    box-shadow: 0 24px 60px rgba(16,185,129,0.15), 0 4px 16px rgba(0,0,0,0.08);
}
@keyframes ddSlideUp { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: translateY(0); } }
.dd-modal-title { font-size: 18px; font-weight: 800; color: #022c22; display: flex; align-items: center; gap: 10px; margin-bottom: 24px; }
.dd-modal-close {
    position: absolute; top: 20px; right: 20px;
    background: rgba(16,185,129,0.08);
    border: 1px solid rgba(16,185,129,0.15);
    border-radius: 10px; width: 32px; height: 32px;
    display: flex; align-items: center; justify-content: center;
    color: #059669; cursor: pointer; transition: all 0.2s;
}
.dd-modal-close:hover { color: #dc2626; background: rgba(239,68,68,0.08); border-color: rgba(239,68,68,0.18); }
.dd-form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.dd-form-row.full { grid-template-columns: 1fr; }

/* ── Toast ── */
.dd-toast {
    position: fixed; bottom: 28px; right: 28px;
    padding: 14px 22px; border-radius: 16px;
    font-size: 13px; font-weight: 600; z-index: 200;
    display: flex; align-items: center; gap: 10px;
    animation: ddToastIn 0.35s cubic-bezier(0.22,1,0.36,1);
    max-width: 380px; box-shadow: 0 8px 32px rgba(0,0,0,0.1);
    font-family: 'Inter', sans-serif;
}
@keyframes ddToastIn { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
.dd-toast.success { background: rgba(236,253,245,0.96); border: 1px solid rgba(16,185,129,0.3); color: #059669; }
.dd-toast.error { background: rgba(254,242,242,0.96); border: 1px solid rgba(239,68,68,0.25); color: #dc2626; }
.dd-toast.info { background: rgba(239,246,255,0.96); border: 1px solid rgba(59,130,246,0.22); color: #1d4ed8; }

/* ── Empty state ── */
.dd-empty {
    display: flex; flex-direction: column;
    align-items: center; justify-content: center;
    padding: 48px 24px; text-align: center; gap: 12px;
}
.dd-empty-icon { color: #a7f3d0; }
.dd-empty-title { font-size: 14px; font-weight: 700; color: #065f46; }
.dd-empty-sub { font-size: 12px; color: #9ca3af; line-height: 1.6; }

.dd-badge {
    display: inline-flex; align-items: center; gap: 5px;
    font-size: 10px; font-weight: 700; padding: 4px 10px;
    border-radius: 50px; text-transform: uppercase; letter-spacing: 0.08em;
}
.dd-badge.green { background: rgba(16,185,129,0.1); border: 1px solid rgba(16,185,129,0.2); color: #059669; }
.dd-badge.red { background: rgba(239,68,68,0.08); border: 1px solid rgba(239,68,68,0.18); color: #dc2626; }
.dd-badge.blue { background: rgba(99,102,241,0.08); border: 1px solid rgba(99,102,241,0.18); color: #4f46e5; }
.dd-badge.amber { background: rgba(245,158,11,0.08); border: 1px solid rgba(245,158,11,0.18); color: #b45309; }
.dd-badge.cyan { background: rgba(16,185,129,0.1); border: 1px solid rgba(16,185,129,0.2); color: #059669; }
.dd-badge-dot { width: 6px; height: 6px; border-radius: 50%; }
.dd-badge.green .dd-badge-dot { background: #10b981; }
.dd-badge.red .dd-badge-dot { background: #ef4444; animation: ddBadgePulse 1.5s infinite; }
.dd-badge.cyan .dd-badge-dot { background: #10b981; }

/* ── Divider ── */
.dd-divider { border: none; border-top: 1px solid rgba(16,185,129,0.1); margin: 20px 0; }

/* Entrance animation */
.dd-enter { animation: ddEnter 0.35s cubic-bezier(0.22,1,0.36,1); }
@keyframes ddEnter {
    from { opacity: 0; transform: translateY(12px); }
    to { opacity: 1; transform: translateY(0); }
}

/* Separator title */
.dd-sep { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.dd-sep-line { flex: 1; height: 1px; background: rgba(16,185,129,0.1); }
.dd-sep-label { font-size: 10px; color: #059669; text-transform: uppercase; letter-spacing: 0.2em; font-weight: 700; white-space: nowrap; }
`;

export default function DoctorDashboard() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState("overview");
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedPatient, setSelectedPatient] = useState(null);
    const [showRegisterModal, setShowRegisterModal] = useState(false);

    // Logged-in doctor profile (populated from auth/profile)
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

    // Patients (populated from API)
    const [patients, setPatients] = useState([]);
    // Reports (populated from API)
    const [reports, setReports] = useState([]);
    // AI Analysis/Predictions (populated from API)
    const [aiAnalysis, setAiAnalysis] = useState({});
    // Nurse Logs (populated from API)
    const [nurseLogs, setNurseLogs] = useState([]);
    // Scheduled Doctor Appointments & Uploaded Patient Reports
    const [doctorAppointments, setDoctorAppointments] = useState([]);
    // Available Approved Nurses (populated from API)
    const [availableNurses, setAvailableNurses] = useState([]);
    const [showAdmissionModal, setShowAdmissionModal] = useState(false);
    const [admissionForm, setAdmissionForm] = useState({
        patientId: "",
        patientName: "",
        ward: "Ward 4B (ICU)",
        assignedNurseId: "",
        assignedNurseName: "",
        admissionReason: ""
    });

    const handleLogout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
    };

    const [uploadFile, setUploadFile] = useState(null);
    const [toast, setToast] = useState(null);
    const showToast = (message, type = "info") => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 5000);
    };
    const [editPatient, setEditPatient] = useState({
        room: "", diagnosis: "", allergies: "", warnings: "", history: "", wellbeingStatus: "Stable", healthSummary: ""
    });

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

    const fetchDoctorData = async () => {
        try {
            const aptRes = await api.get("/appointments");
            if (aptRes.data?.success) setDoctorAppointments(aptRes.data.data);
        } catch (err) { console.error("Failed to fetch doctor appointments:", err); }

        try {
            const patientRes = await api.get("/patients");
            if (patientRes.data?.success) {
                setPatients(patientRes.data.data.map(p => ({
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
            if (nurseRes.data?.success) setNurseLogs(nurseRes.data.data);
        } catch (err) { console.error("Failed to fetch nurse logs:", err); }

        try {
            const nurseListRes = await api.get("/patients/nurses");
            if (nurseListRes.data?.success) setAvailableNurses(nurseListRes.data.data);
        } catch (err) { console.error("Failed to fetch available nurses:", err); }

        try {
            const triageRes = await api.get("/triage/history/all");
            if (triageRes.data?.success) {
                const historyAll = triageRes.data.data;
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
    };

    const handleOrderAdmission = async (e) => {
        e.preventDefault();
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
            showToast("Error ordering admission: " + err.message, "error");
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
    }, [activeTab]);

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

    const handleDischargePatient = async (patientId) => {
        try {
            const res = await api.put(`/patients/${patientId}`, { status: "Discharged", room: "Discharged" });
            if (res.data?.success) {
                fetchDoctorData();
                if (selectedPatient && selectedPatient.id === patientId) {
                    setSelectedPatient(prev => ({ ...prev, status: "Discharged", room: "Discharged" }));
                }
            }
        } catch (err) { console.error("Failed to discharge patient:", err); }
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

    const handleTriggerAI = async (reportId) => { showToast("Analyzing report in clinical queue...", "info"); };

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

    const filteredPatients = patients.filter(p =>
        p.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(p.id).toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.diagnosis?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const totalPatients = patients.filter(p => p.status === "Active").length;
    const pendingAI = reports.filter(r => r.aiStatus === "Pending Approval").length;
    const criticalAlerts = nurseLogs.filter(n => n.escalated).length;
    const processingReports = reports.filter(r => r.status === "Processing").length;

    const navItems = [
        { id: "overview", label: "Clinical Overview", icon: LayoutDashboard },
        { id: "patients", label: "Patient Directory", icon: Users },
        { id: "uploads", label: "Upload Reports", icon: UploadCloud, badge: processingReports > 0 ? processingReports : null, badgeColor: "cyan" },
        { id: "ai-diagnostics", label: "AI Diagnostics", icon: BrainCircuit, badge: pendingAI > 0 ? pendingAI : null, badgeColor: "blue" },
        { id: "nurse-logs", label: "Nurse Logs", icon: ClipboardList, badge: criticalAlerts > 0 ? criticalAlerts : null, badgeColor: "red" },
        { id: "profile", label: "My Profile", icon: UserRound },
    ];

    const tabTitles = {
        overview: { title: "Clinical Overview", sub: `Attending clinic · ${doctorProfile.specialization || "Clinical Department"}` },
        patients: { title: "Patient Directory", sub: `${totalPatients} active patients under care` },
        uploads: { title: "Report Processing", sub: "Upload and analyse lab & radiology data" },
        "ai-diagnostics": { title: "AI Diagnostic Desk", sub: "Review AI predictions and clinical sign-off" },
        "nurse-logs": { title: "Nurse Observation Log", sub: "Escalated vitals and nursing notes" },
        profile: { title: "Clinician Profile & Settings", sub: "Manage personal credentials and consultation availability" },
    };

    return (
        <>
            <style>{css}</style>
            <div className="dd-root">
                {/* Ambient blobs */}
                <div className="dd-bg">
                    <div className="dd-bg-blob dd-bg-blob-1" />
                    <div className="dd-bg-blob dd-bg-blob-2" />
                    <div className="dd-bg-blob dd-bg-blob-3" />
                </div>

                {/* ── Sidebar ── */}
                <aside className="dd-sidebar">
                    {/* Brand */}
                    <div className="dd-brand">
                        <div className="dd-brand-icon"><Activity size={18} /></div>
                        <div>
                            <div className="dd-brand-name">CareLink</div>
                            <div className="dd-brand-sub">Clinician Console</div>
                        </div>
                    </div>

                    {/* Doctor card */}
                    <div className="dd-doc-card">
                        <div className="dd-doc-avatar">
                            {doctorProfile.initials || "DR"}
                            <span className="dd-doc-online" />
                        </div>
                        <div style={{ overflow: "hidden", flex: 1 }}>
                            <div className="dd-doc-name" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{doctorProfile.name || "Loading..."}</div>
                            <div className="dd-doc-role">{doctorProfile.specialization || "Physician"}</div>
                        </div>
                        <div className="dd-doc-badge">MD</div>
                    </div>

                    {/* Nav */}
                    <nav className="dd-nav">
                        {navItems.map(({ id, label, icon: Icon, badge, badgeColor }) => (
                            <button
                                key={id}
                                className={`dd-nav-item${activeTab === id ? " active" : ""}`}
                                onClick={() => setActiveTab(id)}
                            >
                                <Icon size={16} />
                                <span style={{ flex: 1 }}>{label}</span>
                                {badge !== null && badge !== undefined && (
                                    <span className={`dd-nav-badge ${badgeColor}`}>{badge}</span>
                                )}
                            </button>
                        ))}
                    </nav>

                    {/* Sign out */}
                    <button className="dd-signout" onClick={handleLogout}>
                        <LogOut size={16} />
                        Disconnect Console
                    </button>
                </aside>

                {/* ── Main content ── */}
                <main className="dd-main">
                    {/* Header */}
                    <header className="dd-header">
                        <div className="dd-header-left">
                            <h2>{tabTitles[activeTab]?.title}</h2>
                            <p>{tabTitles[activeTab]?.sub}</p>
                        </div>
                        <div className="dd-header-right">
                            <div className="dd-ai-pill">
                                <span className="dd-ai-dot" />
                                CareLink AI Active
                            </div>
                            <div className="dd-header-doc">
                                <div className="dd-header-avatar">{doctorProfile.initials || "DR"}</div>
                                <div>
                                    <div className="dd-header-doc-name">{doctorProfile.name || "..."}, MD</div>
                                    <div className="dd-header-doc-role">Attending Physician</div>
                                </div>
                            </div>
                        </div>
                        <div className="dd-header-ecg" />
                    </header>

                    {/* Scrollable content */}
                    <div className="dd-content">

                        {/* ══ OVERVIEW ══ */}
                        {activeTab === "overview" && (
                            <div className="dd-enter" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                                {/* Stat cards */}
                                <div className="dd-stats-row">
                                    {[
                                        { label: "Active Patients", val: totalPatients, desc: "Current case load", icon: Users, color: "#10b981", glow: "#10b981" },
                                        { label: "Pending Approvals", val: pendingAI, desc: "Awaiting sign-off", icon: BrainCircuit, color: "#6366f1", glow: "#6366f1" },
                                        { label: "Urgent Alerts", val: criticalAlerts, desc: "Escalated by nurses", icon: ShieldAlert, color: criticalAlerts > 0 ? "#ef4444" : "#10b981", glow: criticalAlerts > 0 ? "#ef4444" : "#10b981" },
                                        { label: "Processing Reports", val: processingReports, desc: "AI mapping active", icon: UploadCloud, color: "#059669", glow: "#059669" },
                                    ].map((c, i) => {
                                        const Icon = c.icon;
                                        return (
                                            <div className="dd-stat-card" key={i}>
                                                <div className="dd-stat-card-glow" style={{ background: c.glow }} />
                                                <div className="dd-stat-top">
                                                    <div className="dd-stat-label">{c.label}</div>
                                                    <div className="dd-stat-icon" style={{ background: `${c.color}18`, border: `1px solid ${c.color}28` }}>
                                                        <Icon size={16} style={{ color: c.color }} />
                                                    </div>
                                                </div>
                                                <div className="dd-stat-val" style={{ color: c.val > 0 && c.label === "Urgent Alerts" ? "#dc2626" : undefined }}>{c.val}</div>
                                                <div className="dd-stat-desc">{c.desc}</div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Main split */}
                                <div className="dd-grid-2-1">
                                    {/* Active patients table */}
                                    <div className="dd-panel">
                                        <div className="dd-panel-header">
                                            <div>
                                                <div className="dd-panel-title">
                                                    <Stethoscope size={16} style={{ color: "#059669" }} />
                                                    Telemetry Feed
                                                </div>
                                                <div className="dd-panel-sub">Active patient stats & flags</div>
                                            </div>
                                            <button className="dd-panel-link" onClick={() => setActiveTab("patients")}>
                                                Manage <ChevronRight size={13} />
                                            </button>
                                        </div>
                                        <div style={{ overflowX: "auto" }}>
                                            <table className="dd-table">
                                                <thead>
                                                    <tr>
                                                        <th>Patient</th>
                                                        <th>Bed</th>
                                                        <th>Diagnosis</th>
                                                        <th>Risk</th>
                                                        <th style={{ textAlign: "right" }}>Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {patients.filter(p => p.status === "Active").length === 0 ? (
                                                        <tr>
                                                            <td colSpan={5}>
                                                                <div className="dd-empty">
                                                                    <HeartPulse size={28} className="dd-empty-icon" />
                                                                    <div className="dd-empty-title">No active patients</div>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        patients.filter(p => p.status === "Active").map(p => (
                                                            <tr key={p.id}>
                                                                <td>
                                                                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                                                        <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#10b981", boxShadow: "0 0 8px rgba(16,185,129,0.8)", flexShrink: 0, animation: "ddAiPulse 1.5s infinite" }} />
                                                                        <div>
                                                                            <div style={{ fontWeight: 700, color: "#022c22", fontSize: 13 }}>{p.name}</div>
                                                                            <div style={{ fontSize: 10, color: "#6b7280", fontFamily: "monospace" }}>{String(p.id).slice(0, 8)} · {p.gender}, {p.age}y</div>
                                                                        </div>
                                                                    </div>
                                                                </td>
                                                                <td style={{ fontFamily: "monospace", fontSize: 11, color: "#065f46" }}>{p.room}</td>
                                                                <td style={{ maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#6b7280", fontSize: 12 }}>{p.diagnosis}</td>
                                                                <td>
                                                                    {p.warnings && p.warnings !== "None" ? (
                                                                        <span className="dd-badge red"><span className="dd-badge-dot" />Warning</span>
                                                                    ) : (
                                                                        <span className="dd-badge green"><span className="dd-badge-dot" />Stable</span>
                                                                    )}
                                                                </td>
                                                                <td style={{ textAlign: "right" }}>
                                                                    <button className="dd-btn-sm dd-btn-ghost" style={{ width: "auto", padding: "7px 14px", fontSize: 11 }}
                                                                        onClick={() => { setSelectedPatient(p); setActiveTab("patients"); }}>
                                                                        <Eye size={12} /> Open File
                                                                    </button>
                                                                </td>
                                                            </tr>
                                                        ))
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>

                                    {/* Scheduled Consultations & Uploaded Patient Reports */}
                                    <div className="dd-panel" style={{ gridColumn: "1 / -1" }}>
                                        <div className="dd-panel-header">
                                            <div>
                                                <div className="dd-panel-title">
                                                    <Calendar size={16} style={{ color: "#059669" }} />
                                                    Assigned Patient Consultations & Uploaded Reports
                                                </div>
                                                <div className="dd-panel-sub">Medical reports uploaded by patients for your appointments</div>
                                            </div>
                                            <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 100, background: "rgba(16,185,129,0.12)", color: "#059669" }}>
                                                {doctorAppointments.length} Appointments
                                            </span>
                                        </div>

                                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 14 }}>
                                            {doctorAppointments.length === 0 ? (
                                                <div className="dd-empty" style={{ gridColumn: "1 / -1", padding: 24 }}>
                                                    <Calendar size={28} className="dd-empty-icon" />
                                                    <div className="dd-empty-title">No scheduled patient appointments yet</div>
                                                </div>
                                            ) : doctorAppointments.map(apt => (
                                                <div key={apt.id} style={{
                                                    padding: 16,
                                                    background: "rgba(255,255,255,0.9)",
                                                    border: "1px solid rgba(16,185,129,0.2)",
                                                    borderRadius: 16,
                                                    display: "flex",
                                                    flexDirection: "column",
                                                    gap: 10
                                                }}>
                                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                                                        <div>
                                                            <div style={{ fontSize: 14, fontWeight: 700, color: "#022c22" }}>
                                                                {apt.Patient?.User?.name || "Scheduled Patient"}
                                                            </div>
                                                            <div style={{ fontSize: 12, color: "#059669", fontWeight: 600, marginTop: 2 }}>
                                                                📅 {new Date(apt.appointmentDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · {apt.timeSlot}
                                                            </div>
                                                        </div>
                                                        <span className="dd-badge green">{apt.status}</span>
                                                    </div>

                                                    <div style={{ fontSize: 12, color: "#475569", background: "rgba(236,253,245,0.6)", padding: "8px 12px", borderRadius: 10 }}>
                                                        <strong>Notes:</strong> {apt.notes || "Standard clinical consultation follow-up"}
                                                    </div>

                                                    <div style={{ paddingTop: 4 }}>
                                                        {apt.reportUrl ? (
                                                            <a
                                                                href={apt.reportUrl}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                style={{
                                                                    display: "inline-flex",
                                                                    alignItems: "center",
                                                                    gap: 6,
                                                                    padding: "8px 14px",
                                                                    background: "linear-gradient(135deg, #10b981, #059669)",
                                                                    color: "#ffffff",
                                                                    borderRadius: 10,
                                                                    fontSize: 12,
                                                                    fontWeight: 700,
                                                                    textDecoration: "none",
                                                                    boxShadow: "0 3px 10px rgba(16,185,129,0.2)"
                                                                }}
                                                            >
                                                                <FileText size={14} />
                                                                <span>View Patient Report ({apt.reportName || "Download"})</span>
                                                                <Download size={13} />
                                                            </a>
                                                        ) : (
                                                            <div style={{ fontSize: 11, color: "#94a3b8", fontStyle: "italic" }}>
                                                                No medical report uploaded by patient yet.
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Critical alerts */}
                                    <div className="dd-panel">
                                        <div className="dd-panel-header">
                                            <div>
                                                <div className="dd-panel-title">
                                                    <ShieldAlert size={16} style={{ color: "#dc2626" }} />
                                                    Critical Observations
                                                </div>
                                                <div className="dd-panel-sub">Nurse escalations</div>
                                            </div>
                                        </div>
                                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                            {nurseLogs.filter(n => n.escalated).length === 0 ? (
                                                <div className="dd-empty">
                                                    <HeartPulse size={28} className="dd-empty-icon" />
                                                    <div className="dd-empty-title">All Metrics Stable</div>
                                                    <div className="dd-empty-sub">No active nurse escalations.</div>
                                                </div>
                                            ) : nurseLogs.filter(n => n.escalated).map(log => (
                                                <div key={log.id} className="dd-alert-card">
                                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                                                        <div>
                                                            <div style={{ fontSize: 9, fontWeight: 700, color: "#f87171", textTransform: "uppercase", letterSpacing: "0.15em" }}>Nursing Alert</div>
                                                            <div style={{ fontSize: 14, fontWeight: 700, color: "#f1f5f9", marginTop: 3 }}>{log.patientName}</div>
                                                        </div>
                                                        <span className="dd-badge red">Urgent</span>
                                                    </div>
                                                    <div className="dd-vitals-box">{log.vitals}</div>
                                                    <div style={{ fontSize: 11, color: "#94a3b8", fontStyle: "italic", lineHeight: 1.6 }}>"{log.notes}"</div>
                                                    <button className="dd-btn-sm dd-btn-danger" onClick={() => handleAcknowledgeEscalation(log.id)}>
                                                        <Check size={13} /> Acknowledge Alert
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ══ PATIENTS ══ */}
                        {activeTab === "patients" && (
                            <div className="dd-enter" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                                <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                                    <div className="dd-search-wrap" style={{ flex: 1, minWidth: 200 }}>
                                        <Search size={16} className="dd-search-icon" />
                                        <input className="dd-input" placeholder="Search patients, diagnosis..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
                                    </div>
                                    <button className="dd-btn-lg primary" style={{ background: "linear-gradient(135deg, #059669, #047857)" }} onClick={() => {
                                        setAdmissionForm({ patientId: "", patientName: "", ward: "Ward 4B (ICU)", assignedNurseId: availableNurses[0]?.id || "", assignedNurseName: "", admissionReason: "" });
                                        setShowAdmissionModal(true);
                                    }}>
                                        <Activity size={16} /> Order Hospital Admission
                                    </button>
                                    <button className="dd-btn-lg primary" onClick={() => setShowRegisterModal(true)}>
                                        <Plus size={16} /> Register Patient
                                    </button>
                                </div>

                                {filteredPatients.length === 0 ? (
                                    <div className="dd-panel">
                                        <div className="dd-empty">
                                            <Users size={36} className="dd-empty-icon" />
                                            <div className="dd-empty-title">No patients found</div>
                                            <div className="dd-empty-sub">Register a new patient or adjust the search query.</div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="dd-grid-3">
                                        {filteredPatients.map(p => (
                                            <div key={p.id} className="dd-patient-card">
                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                                                    <div>
                                                        <div className="dd-patient-id">{String(p.id).slice(0, 8)}...</div>
                                                        <div className="dd-patient-name">{p.name}</div>
                                                    </div>
                                                    <span className={`dd-patient-status-badge ${p.status === "Active" ? "active" : "discharged"}`}>{p.status}</span>
                                                </div>
                                                <hr className="dd-patient-divider" />
                                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                                                    <div>
                                                        <div className="dd-patient-meta-label">Demographics</div>
                                                        <div className="dd-patient-meta-val">{p.age}y / {p.gender}</div>
                                                    </div>
                                                    <div>
                                                        <div className="dd-patient-meta-label">Bed Space</div>
                                                        <div className="dd-patient-meta-val" style={{ fontFamily: "monospace", fontSize: 11 }}>{p.room}</div>
                                                    </div>
                                                </div>
                                                <div>
                                                    <div className="dd-patient-meta-label" style={{ marginBottom: 4 }}>Clinical Impression</div>
                                                    <div style={{ fontSize: 12, color: "#6b7280", lineHeight: 1.5, overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{p.diagnosis}</div>
                                                </div>
                                                {p.warnings && p.warnings !== "None" && (
                                                    <div className="dd-patient-warn">
                                                        <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                                                        {p.warnings}
                                                    </div>
                                                )}
                                                <div className="dd-patient-actions">
                                                    <button className="dd-btn-sm dd-btn-ghost" onClick={() => setSelectedPatient(p)}>
                                                        <FileText size={12} /> Edit Chart
                                                    </button>
                                                    <button className="dd-btn-sm dd-btn-ghost" style={{ background: "#ecfdf5", color: "#047857", borderColor: "#a7f3d0", fontWeight: 700 }} onClick={() => {
                                                        setAdmissionForm({
                                                            patientId: p.id,
                                                            patientName: p.name,
                                                            ward: "Ward 4B (ICU)",
                                                            assignedNurseId: availableNurses[0]?.id || "",
                                                            assignedNurseName: availableNurses[0]?.name || "",
                                                            admissionReason: `Admission requested for ${p.name}. Clinical diagnosis: ${p.diagnosis || "Under evaluation"}`
                                                        });
                                                        setShowAdmissionModal(true);
                                                    }}>
                                                        <Activity size={12} /> Admit
                                                    </button>
                                                    {p.status === "Active" && (
                                                        <button className="dd-btn-sm dd-btn-danger" style={{ flex: "none", padding: "9px 14px" }} onClick={() => handleDischargePatient(p.id)}>
                                                            <UserMinus size={12} />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Edit Patient Modal */}
                                {selectedPatient && (
                                    <div className="dd-modal-overlay">
                                        <div className="dd-modal" style={{ maxWidth: 600 }}>
                                            <button className="dd-modal-close" onClick={() => setSelectedPatient(null)}><X size={15} /></button>
                                            <div className="dd-modal-title">
                                                <Stethoscope size={18} style={{ color: "#059669" }} />
                                                {selectedPatient.name} — Clinical Chart
                                            </div>
                                            <div style={{ marginBottom: 20, padding: "12px 16px", background: "rgba(16,185,129,0.06)", border: "1px solid rgba(16,185,129,0.15)", borderRadius: 12, display: "flex", gap: 20, flexWrap: "wrap" }}>
                                                <div><div className="dd-label">Age / Gender</div><div style={{ color: "#022c22", fontSize: 13, fontWeight: 600 }}>{selectedPatient.age}y · {selectedPatient.gender}</div></div>
                                                <div><div className="dd-label">Status</div><div style={{ color: "#022c22", fontSize: 13, fontWeight: 600 }}>{selectedPatient.status}</div></div>
                                                <div><div className="dd-label">Patient ID</div><div style={{ color: "#6b7280", fontSize: 11, fontFamily: "monospace" }}>{selectedPatient.id}</div></div>
                                            </div>
                                            <form onSubmit={handleUpdatePatientBio} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                                                <div className="dd-form-row">
                                                    <div className="dd-input-group">
                                                        <label className="dd-label">Ward / Bed</label>
                                                        <input className="dd-input" value={editPatient.room} onChange={e => setEditPatient({ ...editPatient, room: e.target.value })} />
                                                    </div>
                                                    <div className="dd-input-group">
                                                        <label className="dd-label">Wellbeing Status</label>
                                                        <select className="dd-select" value={editPatient.wellbeingStatus} onChange={e => setEditPatient({ ...editPatient, wellbeingStatus: e.target.value })}>
                                                            {["Stable", "Improving", "Monitoring", "Critical"].map(v => <option key={v}>{v}</option>)}
                                                        </select>
                                                    </div>
                                                </div>
                                                <div className="dd-input-group">
                                                    <label className="dd-label">Clinical Diagnosis</label>
                                                    <input className="dd-input" required value={editPatient.diagnosis} onChange={e => setEditPatient({ ...editPatient, diagnosis: e.target.value })} />
                                                </div>
                                                <div className="dd-form-row">
                                                    <div className="dd-input-group">
                                                        <label className="dd-label">Drug Allergies</label>
                                                        <input className="dd-input" value={editPatient.allergies} onChange={e => setEditPatient({ ...editPatient, allergies: e.target.value })} />
                                                    </div>
                                                    <div className="dd-input-group">
                                                        <label className="dd-label">Clinical Warnings</label>
                                                        <input className="dd-input" value={editPatient.warnings} onChange={e => setEditPatient({ ...editPatient, warnings: e.target.value })} />
                                                    </div>
                                                </div>
                                                <div className="dd-input-group">
                                                    <label className="dd-label">Care Plan Summary</label>
                                                    <textarea className="dd-textarea" rows={2} value={editPatient.healthSummary} onChange={e => setEditPatient({ ...editPatient, healthSummary: e.target.value })} />
                                                </div>
                                                <div className="dd-input-group">
                                                    <label className="dd-label">Medical History Notes</label>
                                                    <textarea className="dd-textarea" rows={3} value={editPatient.history} onChange={e => setEditPatient({ ...editPatient, history: e.target.value })} />
                                                </div>
                                                <hr className="dd-divider" />
                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                                                    {selectedPatient.status === "Active" && (
                                                        <button type="button" className="dd-btn-sm dd-btn-danger" style={{ flex: "none" }} onClick={() => handleDischargePatient(selectedPatient.id)}>
                                                            <UserMinus size={13} /> Discharge
                                                        </button>
                                                    )}
                                                    <div style={{ display: "flex", gap: 10, marginLeft: "auto" }}>
                                                        <button type="button" className="dd-btn-lg ghost" onClick={() => setSelectedPatient(null)}>Cancel</button>
                                                        <button type="submit" className="dd-btn-lg primary">Save Chart</button>
                                                    </div>
                                                </div>
                                            </form>
                                        </div>
                                    </div>
                                )}

                                {/* Register Patient Modal */}
                                {showRegisterModal && (
                                    <div className="dd-modal-overlay">
                                        <div className="dd-modal">
                                            <button className="dd-modal-close" onClick={() => setShowRegisterModal(false)}><X size={15} /></button>
                                            <div className="dd-modal-title">
                                                <Users size={18} style={{ color: "#059669" }} />
                                                Register New Patient
                                            </div>
                                            <form onSubmit={handleRegisterPatient} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                                                <div className="dd-form-row">
                                                    <div className="dd-input-group">
                                                        <label className="dd-label">Full Name</label>
                                                        <input className="dd-input" required placeholder="Patient full name" value={newPatient.name} onChange={e => setNewPatient({ ...newPatient, name: e.target.value })} />
                                                    </div>
                                                    <div className="dd-input-group">
                                                        <label className="dd-label">Age</label>
                                                        <input className="dd-input" type="number" required placeholder="42" value={newPatient.age} onChange={e => setNewPatient({ ...newPatient, age: e.target.value })} />
                                                    </div>
                                                </div>
                                                <div className="dd-form-row">
                                                    <div className="dd-input-group">
                                                        <label className="dd-label">Gender</label>
                                                        <select className="dd-select" value={newPatient.gender} onChange={e => setNewPatient({ ...newPatient, gender: e.target.value })}>
                                                            <option>Male</option><option>Female</option><option>Other</option>
                                                        </select>
                                                    </div>
                                                    <div className="dd-input-group">
                                                        <label className="dd-label">Ward / Bed</label>
                                                        <input className="dd-input" required placeholder="Ward 3A - Bed 4" value={newPatient.room} onChange={e => setNewPatient({ ...newPatient, room: e.target.value })} />
                                                    </div>
                                                </div>
                                                <div className="dd-input-group">
                                                    <label className="dd-label">Clinical Diagnosis</label>
                                                    <input className="dd-input" required placeholder="Presenting diagnosis..." value={newPatient.diagnosis} onChange={e => setNewPatient({ ...newPatient, diagnosis: e.target.value })} />
                                                </div>
                                                <div className="dd-form-row">
                                                    <div className="dd-input-group">
                                                        <label className="dd-label">Drug Allergies</label>
                                                        <input className="dd-input" placeholder="Penicillin, Sulfa..." value={newPatient.allergies} onChange={e => setNewPatient({ ...newPatient, allergies: e.target.value })} />
                                                    </div>
                                                    <div className="dd-input-group">
                                                        <label className="dd-label">Warning Alert</label>
                                                        <input className="dd-input" placeholder="None" value={newPatient.warnings} onChange={e => setNewPatient({ ...newPatient, warnings: e.target.value })} />
                                                    </div>
                                                </div>
                                                <div className="dd-input-group">
                                                    <label className="dd-label">Case History Notes</label>
                                                    <textarea className="dd-textarea" rows={3} placeholder="Attending notes..." value={newPatient.history} onChange={e => setNewPatient({ ...newPatient, history: e.target.value })} />
                                                </div>
                                                <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
                                                    <button type="button" className="dd-btn-lg ghost" style={{ flex: 1 }} onClick={() => setShowRegisterModal(false)}>Cancel</button>
                                                    <button type="submit" className="dd-btn-lg primary" style={{ flex: 1 }}>Create Profile</button>
                                                </div>
                                            </form>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* ══ UPLOAD REPORTS ══ */}
                        {activeTab === "uploads" && (
                            <div className="dd-enter dd-grid-1-2" style={{ alignItems: "start" }}>
                                {/* Upload form */}
                                <div className="dd-panel">
                                    <div className="dd-panel-header">
                                        <div>
                                            <div className="dd-panel-title"><UploadCloud size={16} style={{ color: "#059669" }} /> Upload Lab Data</div>
                                            <div className="dd-panel-sub">Trigger AI biomarker analysis</div>
                                        </div>
                                    </div>
                                    <form onSubmit={handleUploadReport} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                                        <div className="dd-input-group">
                                            <label className="dd-label">Select Patient</label>
                                            <select className="dd-select" required value={uploadForm.patientId} onChange={e => setUploadForm({ ...uploadForm, patientId: e.target.value })}>
                                                <option value="">-- Choose Patient --</option>
                                                {patients.filter(p => p.status === "Active").map(p => (
                                                    <option key={p.id} value={p.id}>{p.name}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="dd-input-group">
                                            <label className="dd-label">Report Description</label>
                                            <input className="dd-input" required placeholder="Renal Profile & Biochemistry" value={uploadForm.name} onChange={e => setUploadForm({ ...uploadForm, name: e.target.value })} />
                                        </div>
                                        <div className="dd-input-group">
                                            <label className="dd-label">Classification</label>
                                            <select className="dd-select" value={uploadForm.type} onChange={e => setUploadForm({ ...uploadForm, type: e.target.value })}>
                                                <option>Lab Report</option>
                                                <option>Radiology Report</option>
                                                <option>Scan / Imaging Report</option>
                                                <option>Discharge Summary</option>
                                            </select>
                                        </div>
                                        <label htmlFor="doctor-file-upload" style={{ cursor: "pointer" }}>
                                            <div className={`dd-dropzone${uploadFile ? " has-file" : ""}`}>
                                                <FileText size={28} className="dd-dropzone-icon" />
                                                <div style={{ fontSize: 13, fontWeight: 600, color: uploadFile ? "#059669" : "#6b7280" }}>
                                                    {uploadFile ? `✓ ${uploadFile.name}` : "Click to select file"}
                                                </div>
                                                <div style={{ fontSize: 11, color: "#9ca3af" }}>PDF, DICOM or JPEG · Max 10MB</div>
                                            </div>
                                            <input id="doctor-file-upload" type="file" required accept="image/*,application/pdf" style={{ display: "none" }} onChange={e => setUploadFile(e.target.files[0])} />
                                        </label>
                                        <button type="submit" className="dd-btn-lg primary" style={{ marginTop: 4 }}>
                                            <Zap size={15} /> Upload & Map Report
                                        </button>
                                    </form>
                                </div>

                                {/* Reports log */}
                                <div className="dd-panel">
                                    <div className="dd-panel-header">
                                        <div>
                                            <div className="dd-panel-title"><FileSpreadsheet size={16} style={{ color: "#6366f1" }} /> Clinical Processing Queue</div>
                                            <div className="dd-panel-sub">Real-time AI mapping pipeline</div>
                                        </div>
                                    </div>
                                    {reports.length === 0 ? (
                                        <div className="dd-empty">
                                            <FileSpreadsheet size={32} className="dd-empty-icon" />
                                            <div className="dd-empty-title">No Reports Yet</div>
                                            <div className="dd-empty-sub">Upload a lab or radiology file to begin AI analysis.</div>
                                        </div>
                                    ) : (
                                        <div style={{ overflowX: "auto" }}>
                                            <table className="dd-table">
                                                <thead>
                                                    <tr>
                                                        <th>Document</th>
                                                        <th>Patient</th>
                                                        <th>Date</th>
                                                        <th>Status</th>
                                                        <th style={{ textAlign: "right" }}>Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {reports.map(r => (
                                                        <tr key={r.id}>
                                                            <td>
                                                                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                                                    <div style={{ width: 34, height: 34, borderRadius: 10, background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.18)", display: "flex", alignItems: "center", justifyContent: "center", color: "#a5b4fc", flexShrink: 0 }}>
                                                                        <FileSpreadsheet size={15} />
                                                                    </div>
                                                                    <div>
                                                                        <div style={{ fontWeight: 600, color: "#e2e8f0", fontSize: 12, maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.name}</div>
                                                                        <div style={{ fontSize: 10, color: "#475569" }}>{r.type}</div>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td style={{ fontSize: 12, color: "#94a3b8", fontWeight: 600 }}>{r.patientName}</td>
                                                            <td style={{ fontSize: 10, color: "#475569", fontFamily: "monospace" }}>{r.uploadedAt}</td>
                                                            <td>
                                                                {r.status === "Processing" ? (
                                                                    <span className="dd-badge cyan"><span className="dd-badge-dot" />Mapping</span>
                                                                ) : (
                                                                    <span className="dd-badge green"><span className="dd-badge-dot" />Complete</span>
                                                                )}
                                                            </td>
                                                            <td style={{ textAlign: "right" }}>
                                                                {r.status === "Processing" ? (
                                                                    <button className="dd-btn-sm dd-btn-ghost" style={{ width: "auto", padding: "6px 12px", fontSize: 11 }} onClick={() => handleTriggerAI(r.id)}>
                                                                        <BrainCircuit size={12} /> Trigger AI
                                                                    </button>
                                                                ) : (
                                                                    <button className="dd-btn-sm dd-btn-ghost" style={{ width: "auto", padding: "6px 12px", fontSize: 11 }} onClick={() => setActiveTab("ai-diagnostics")}>
                                                                        <Eye size={12} /> Review
                                                                    </button>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* ══ AI DIAGNOSTICS ══ */}
                        {activeTab === "ai-diagnostics" && (
                            <div className="dd-enter dd-grid-1-2" style={{ alignItems: "start" }}>
                                {/* Selector */}
                                <div className="dd-panel">
                                    <div className="dd-panel-header">
                                        <div>
                                            <div className="dd-panel-title"><BrainCircuit size={16} style={{ color: "#6366f1" }} /> Diagnostic Logs</div>
                                            <div className="dd-panel-sub">Select a case to review</div>
                                        </div>
                                    </div>
                                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                        {Object.keys(aiAnalysis).length === 0 ? (
                                            <div className="dd-empty">
                                                <BrainCircuit size={28} className="dd-empty-icon" />
                                                <div className="dd-empty-title">No diagnostic logs</div>
                                                <div className="dd-empty-sub">Upload a report to generate AI analysis.</div>
                                            </div>
                                        ) : Object.keys(aiAnalysis).map(pId => (
                                            <button
                                                key={pId}
                                                onClick={() => setSelectedPatient(patients.find(p => p.id === pId) || { id: pId })}
                                                style={{
                                                    padding: "14px 16px", borderRadius: 12, border: "1px solid",
                                                    borderColor: selectedPatient?.id === pId ? "rgba(99,102,241,0.4)" : "rgba(255,255,255,0.06)",
                                                    background: selectedPatient?.id === pId ? "rgba(99,102,241,0.1)" : "rgba(255,255,255,0.02)",
                                                    textAlign: "left", cursor: "pointer", transition: "all 0.2s",
                                                    display: "flex", justifyContent: "space-between", alignItems: "center"
                                                }}
                                            >
                                                <div>
                                                    <div style={{ fontSize: 13, fontWeight: 700, color: "#e2e8f0" }}>{aiAnalysis[pId].patientName}</div>
                                                    <div style={{ fontSize: 10, color: "#475569", fontFamily: "monospace", marginTop: 3 }}>ID: {String(pId).slice(0, 10)}...</div>
                                                </div>
                                                <span className={`dd-badge ${aiAnalysis[pId].status === "Approved" ? "green" : aiAnalysis[pId].status === "Overridden" ? "amber" : "blue"}`}>
                                                    {aiAnalysis[pId].status}
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* AI details pane */}
                                <div className="dd-panel">
                                    {selectedPatient && aiAnalysis[selectedPatient.id] ? (() => {
                                        const a = aiAnalysis[selectedPatient.id];
                                        return (
                                            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", paddingBottom: 16, borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                                                    <div>
                                                        <div style={{ fontSize: 18, fontWeight: 800, color: "#f1f5f9" }}>{a.patientName}</div>
                                                        <div style={{ fontSize: 11, color: "#475569", marginTop: 4 }}>Primary Clinician: {doctorProfile.name || "Attending Physician"}</div>
                                                    </div>
                                                    <span className={`dd-badge ${a.status === "Approved" ? "green" : a.status === "Overridden" ? "amber" : "blue"}`}>{a.status}</span>
                                                </div>

                                                <div>
                                                    <div className="dd-sep"><div className="dd-sep-line" /><div className="dd-sep-label">AI Summary</div><div className="dd-sep-line" /></div>
                                                    <div style={{ background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 12, padding: 16, fontSize: 13, color: "#94a3b8", lineHeight: 1.7 }}>{a.summary}</div>
                                                </div>

                                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                                                    <div style={{ background: "rgba(0,0,0,0.25)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 14, padding: 16 }}>
                                                        <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.15em", marginBottom: 14, display: "flex", alignItems: "center", gap: 6 }}>
                                                            <Activity size={13} style={{ color: "#06b6d4" }} /> Biomarker Analysis
                                                        </div>
                                                        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                                                            {a.anomalies.map((an, i) => (
                                                                <div key={i}>
                                                                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                                                                        <span style={{ fontSize: 12, color: "#cbd5e1", fontWeight: 600 }}>{an.name}</span>
                                                                        <span style={{ fontSize: 12, fontWeight: 700, color: an.status === "High" || an.status === "Anomaly" ? "#f87171" : "#34d399" }}>{an.value}</span>
                                                                    </div>
                                                                    <div className="dd-gauge-bar">
                                                                        <div className="dd-gauge-fill" style={{ width: `${an.percent}%`, background: an.status === "High" || an.status === "Anomaly" ? "linear-gradient(90deg, #ef4444, #f97316)" : "linear-gradient(90deg, #0ea5e9, #10b981)", boxShadow: an.status === "High" ? "0 0 8px rgba(239,68,68,0.5)" : "0 0 8px rgba(14,165,233,0.5)" }} />
                                                                    </div>
                                                                    <div style={{ fontSize: 10, color: "#475569", marginTop: 4 }}>Ref: {an.standard} · <span style={{ textTransform: "uppercase", letterSpacing: "0.1em" }}>{an.status}</span></div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    <div style={{ background: "rgba(0,0,0,0.25)", border: "1px solid rgba(245,158,11,0.12)", borderRadius: 14, padding: 16 }}>
                                                        <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.15em", marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}>
                                                            <AlertTriangle size={13} style={{ color: "#f59e0b" }} /> Drug Warnings
                                                        </div>
                                                        <div style={{ fontSize: 12, color: "#fcd34d", background: "rgba(245,158,11,0.05)", border: "1px solid rgba(245,158,11,0.12)", borderRadius: 10, padding: 12, lineHeight: 1.65 }}>{a.drugWarnings}</div>
                                                    </div>
                                                </div>

                                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                                                    <div style={{ background: "rgba(0,0,0,0.25)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 14, padding: 16 }}>
                                                        <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.15em", marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
                                                            <BrainCircuit size={13} style={{ color: "#a5b4fc" }} /> Clinical Suggestions
                                                        </div>
                                                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                                            {a.suggestions.map(s => (
                                                                <div key={s.id} style={{ display: "flex", gap: 8, alignItems: "flex-start", background: "rgba(255,255,255,0.03)", borderRadius: 8, padding: "8px 10px", border: "1px solid rgba(255,255,255,0.05)" }}>
                                                                    <span style={{ background: "rgba(99,102,241,0.18)", color: "#a5b4fc", fontSize: 9, fontWeight: 800, padding: "2px 6px", borderRadius: 4, textTransform: "uppercase", letterSpacing: "0.1em", flexShrink: 0, marginTop: 1 }}>{s.type}</span>
                                                                    <span style={{ fontSize: 12, color: "#94a3b8", lineHeight: 1.5 }}>{s.text}</span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    <div style={{ background: "rgba(0,0,0,0.25)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 14, padding: 16, display: "flex", flexDirection: "column", gap: 14 }}>
                                                        <div>
                                                            <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.15em", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
                                                                <ShieldAlert size={13} style={{ color: "#f472b6" }} /> Side Effect Forecast
                                                            </div>
                                                            <div style={{ fontSize: 12, color: "#94a3b8", lineHeight: 1.6 }}>{a.sideEffects}</div>
                                                        </div>
                                                        <div style={{ borderTop: "1px solid rgba(255,255,255,0.05)", paddingTop: 12 }}>
                                                            <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.15em", marginBottom: 6, display: "flex", alignItems: "center", gap: 6 }}>
                                                                <Clock size={13} style={{ color: "#38bdf8" }} /> Recovery Estimate
                                                            </div>
                                                            <div style={{ fontSize: 13, color: "#e2e8f0", fontWeight: 700 }}>{a.recoveryTime}</div>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div style={{ borderTop: "1px solid rgba(255,255,255,0.05)", paddingTop: 20 }}>
                                                    <div className="dd-sep" style={{ marginBottom: 14 }}><div className="dd-sep-line" /><div className="dd-sep-label">Clinical Sign-Off</div><div className="dd-sep-line" /></div>
                                                    <textarea className="dd-textarea" rows={3} placeholder="Add clinical observation, override justification, or verification note..."
                                                        value={a.doctorNotes}
                                                        onChange={e => setAiAnalysis(prev => ({ ...prev, [selectedPatient.id]: { ...prev[selectedPatient.id], doctorNotes: e.target.value } }))} />
                                                    <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
                                                        <button className="dd-btn-lg primary" style={{ flex: 1 }} onClick={() => handleApproveAI(selectedPatient.id, a.doctorNotes)}>
                                                            <Check size={15} /> Approve & Sign
                                                        </button>
                                                        <button className="dd-btn-lg ghost" style={{ flex: 1 }} onClick={() => handleOverrideAI(selectedPatient.id, a.doctorNotes)}>
                                                            Override AI
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })() : (
                                        <div className="dd-empty" style={{ minHeight: 300 }}>
                                            <BrainCircuit size={44} className="dd-empty-icon" />
                                            <div className="dd-empty-title">Select a diagnostic log</div>
                                            <div className="dd-empty-sub">Choose a case from the left panel to load AI predictions and biomarker data.</div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* ══ NURSE LOGS ══ */}
                        {activeTab === "nurse-logs" && (
                            <div className="dd-enter" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                                {nurseLogs.length === 0 ? (
                                    <div className="dd-panel">
                                        <div className="dd-empty" style={{ minHeight: 260 }}>
                                            <HeartPulse size={44} className="dd-empty-icon" />
                                            <div className="dd-empty-title">All Clear — No Nurse Logs</div>
                                            <div className="dd-empty-sub">No observation logs have been submitted by the nursing team.</div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="dd-grid-3">
                                        {nurseLogs.map(log => (
                                            <div key={log.id} className={log.escalated ? "dd-alert-card" : "dd-panel"} style={{ gap: 14 }}>
                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                                                    <div>
                                                        {log.escalated && <div style={{ fontSize: 9, fontWeight: 700, color: "#f87171", textTransform: "uppercase", letterSpacing: "0.15em", marginBottom: 4 }}>Escalated Alert</div>}
                                                        <div style={{ fontSize: 14, fontWeight: 700, color: "#f1f5f9" }}>{log.patientName}</div>
                                                        <div style={{ fontSize: 10, color: "#475569", marginTop: 2 }}>Logged by: {log.loggedBy}</div>
                                                    </div>
                                                    {log.escalated ? (
                                                        <span className="dd-badge red"><span className="dd-badge-dot" />{log.escalationStatus || "Urgent"}</span>
                                                    ) : (
                                                        <span className="dd-badge green">Normal</span>
                                                    )}
                                                </div>
                                                <div className="dd-vitals-box">{log.vitals}</div>
                                                <div style={{ fontSize: 12, color: "#94a3b8", fontStyle: "italic", lineHeight: 1.6, borderLeft: "2px solid rgba(255,255,255,0.06)", paddingLeft: 10 }}>"{log.notes}"</div>
                                                <div style={{ fontSize: 10, color: "#475569", fontFamily: "monospace" }}>{log.loggedAt}</div>
                                                {log.escalated && (
                                                    <button className="dd-btn-sm dd-btn-danger" onClick={() => handleAcknowledgeEscalation(log.id)}>
                                                        <Check size={13} /> Acknowledge
                                                    </button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* ══ MY PROFILE ══ */}
                        {activeTab === "profile" && (
                            <div className="dd-enter" style={{ maxWidth: 720, margin: "0 auto" }}>
                                <div className="dd-panel">
                                    <div className="dd-panel-header">
                                        <div>
                                            <div className="dd-panel-title">
                                                <UserRound size={18} style={{ color: "#059669" }} />
                                                Edit Clinician Credentials
                                            </div>
                                            <div className="dd-panel-sub">Update your public profile, license, and consultation availability</div>
                                        </div>
                                    </div>

                                    <form onSubmit={handleUpdateDoctorProfile} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                                        <div className="dd-form-row">
                                            <div className="dd-input-group">
                                                <label className="dd-label">Full Name</label>
                                                <input
                                                    className="dd-input"
                                                    required
                                                    value={profileForm.name}
                                                    onChange={e => setProfileForm({ ...profileForm, name: e.target.value })}
                                                    placeholder="Doctor Name"
                                                />
                                            </div>
                                            <div className="dd-input-group">
                                                <label className="dd-label">Specialization</label>
                                                <select
                                                    className="dd-select"
                                                    value={profileForm.specialization}
                                                    onChange={e => setProfileForm({ ...profileForm, specialization: e.target.value })}
                                                >
                                                    <option>General Physician</option>
                                                    <option>Cardiologist</option>
                                                    <option>Endocrinologist</option>
                                                    <option>Pulmonologist</option>
                                                    <option>Nephrologist</option>
                                                    <option>Pediatrician</option>
                                                    <option>Dermatologist</option>
                                                    <option>Orthopedist</option>
                                                    <option>Ophthalmologist</option>
                                                    <option>Neurologist</option>
                                                </select>
                                            </div>
                                        </div>

                                        <div className="dd-form-row">
                                            <div className="dd-input-group">
                                                <label className="dd-label">Medical License Number</label>
                                                <input
                                                    className="dd-input"
                                                    required
                                                    value={profileForm.licenseNumber}
                                                    onChange={e => setProfileForm({ ...profileForm, licenseNumber: e.target.value })}
                                                    placeholder="LIC-998877"
                                                />
                                            </div>
                                            <div className="dd-input-group">
                                                <label className="dd-label">Contact Phone</label>
                                                <input
                                                    className="dd-input"
                                                    value={profileForm.phone}
                                                    onChange={e => setProfileForm({ ...profileForm, phone: e.target.value })}
                                                    placeholder="+1 (555) 019-2834"
                                                />
                                            </div>
                                        </div>

                                        <div className="dd-input-group">
                                            <label className="dd-label">Consultation & Office Hours</label>
                                            <textarea
                                                className="dd-textarea"
                                                rows={3}
                                                value={profileForm.availability}
                                                onChange={e => setProfileForm({ ...profileForm, availability: e.target.value })}
                                                placeholder="Mon - Fri (09:00 - 17:00), Sat (10:00 - 13:00)"
                                            />
                                        </div>

                                        <hr className="dd-divider" />

                                        <div style={{ display: "flex", justifyContent: "flex-end" }}>
                                            <button type="submit" className="dd-btn-lg primary" disabled={savingDoctorProfile}>
                                                {savingDoctorProfile ? "Saving Profile..." : "Save Profile Changes"}
                                            </button>
                                        </div>
                                    </form>
                                </div>
                            </div>
                        )}

                    </div>
                </main>

                {/* Order Hospital Admission & Assign Nurse Modal */}
                {showAdmissionModal && (
                    <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(15, 23, 42, 0.7)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000 }}>
                        <div style={{ background: "#ffffff", borderRadius: "24px", padding: "32px", maxWidth: "520px", width: "100%", margin: "20px", boxShadow: "0 10px 25px rgba(0,0,0,0.1)", border: "1px solid #e2e8f0" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                                <h3 style={{ fontSize: "20px", fontWeight: 800, color: "#064e3b" }}>Order Hospital Admission</h3>
                                <button onClick={() => setShowAdmissionModal(false)} style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer" }}><X size={20} /></button>
                            </div>
                            <form onSubmit={handleOrderAdmission} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>Select Patient (From Database)</label>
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
                                            style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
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
                                            style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                        />
                                    )}
                                </div>

                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>Select Assigned Nurse (From Database)</label>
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
                                        style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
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
                                    <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>Hospital Ward / Unit</label>
                                    <input 
                                        type="text" 
                                        required
                                        value={admissionForm.ward} 
                                        onChange={e => setAdmissionForm({ ...admissionForm, ward: e.target.value })}
                                        placeholder="e.g. Ward 4B - ICU Unit"
                                        style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                    />
                                </div>

                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>Admission Reason & Clinical Directives</label>
                                    <textarea 
                                        rows={3}
                                        required
                                        value={admissionForm.admissionReason} 
                                        onChange={e => setAdmissionForm({ ...admissionForm, admissionReason: e.target.value })}
                                        placeholder="Detail clinical rationale and instructions for the assigned nurse..."
                                        style={{ padding: "12px", border: "1.5px solid #cbd5e1", borderRadius: "12px", outline: "none", fontSize: "14px" }}
                                    />
                                </div>

                                <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "12px" }}>
                                    <button type="button" onClick={() => setShowAdmissionModal(false)} style={{ padding: "10px 18px", background: "#f1f5f9", border: "none", borderRadius: "12px", fontWeight: 600, color: "#475569", cursor: "pointer" }}>
                                        Cancel
                                    </button>
                                    <button type="submit" style={{ padding: "10px 20px", background: "#059669", border: "none", borderRadius: "12px", fontWeight: 700, color: "#ffffff", cursor: "pointer" }}>
                                        Send Order to Nurse
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* Toast */}
                {toast && (
                    <div className={`dd-toast ${toast.type}`}>
                        {toast.type === "success" && <Check size={16} />}
                        {toast.type === "error" && <X size={16} />}
                        {toast.type === "info" && <Activity size={16} />}
                        {toast.message}
                    </div>
                )}
            </div>
        </>
    );
}
