import { io } from "socket.io-client";
import api from "./api";

const getSocketServerUrl = () => {
    const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
    return apiUrl.replace(/\/api\/?$/, "");
};

/**
 * Create an authenticated Socket.IO client using the current tab's JWT token.
 */
export const createRealtimeSocket = () => {
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    if (!token) return null;

    return io(getSocketServerUrl(), {
        auth: { token },
        withCredentials: true,
        transports: ["websocket", "polling"],
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 2000,
    });
};

/**
 * Play a concise, clinical double-chime using Web Audio API when a Critical Alert arrives.
 */
export const playCriticalAlertTone = () => {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const playBeep = (startOffset, freq) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
            gain.gain.setValueAtTime(0.001, ctx.currentTime + startOffset);
            gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + startOffset + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + 0.24);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + startOffset);
            osc.stop(ctx.currentTime + startOffset + 0.25);
        };
        playBeep(0, 880);
        playBeep(0.3, 1046);
    } catch {
        // Autoplay restriction before user interaction is non-fatal
    }
};

/**
 * Show a browser notification (works in background tabs when permission is granted)
 */
export const showBrowserAlertNotification = (title, body) => {
    try {
        if ("Notification" in window && Notification.permission === "granted") {
            new Notification(title, { body, tag: "carelink-critical-alert" });
        }
    } catch {
        // non-fatal
    }
};

const urlBase64ToUint8Array = (base64String) => {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
};

/**
 * Register Service Worker + Web Push subscription (when browser & VAPID keys support it)
 */
export const enableBrowserPushAlerts = async () => {
    if (!("Notification" in window)) {
        return { enabled: false, reason: "Browser notifications are not supported." };
    }
    const perm = await Notification.requestPermission();
    if (perm !== "granted") {
        return { enabled: false, reason: "Notification permission was denied." };
    }

    try {
        if ("serviceWorker" in navigator && "PushManager" in window) {
            const registration = await navigator.serviceWorker.register("/sw.js");
            const keyRes = await api.get("/critical-alerts/push/vapid-public-key");
            const publicKey = keyRes.data?.publicKey;
            if (publicKey) {
                const sub = await registration.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: urlBase64ToUint8Array(publicKey),
                });
                await api.post("/critical-alerts/push/subscribe", { subscription: sub.toJSON() });
                return { enabled: true, mode: "web-push" };
            }
        }
    } catch (err) {
        console.warn("Web Push registration fallback to browser Notification API:", err.message);
    }

    return { enabled: true, mode: "browser-notification" };
};
