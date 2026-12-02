/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, BellRing } from "lucide-react";
import {
    enablePwaNotifications,
    getNotificationStatus,
    getOrRegisterServiceWorker,
    NotificationSupportStatus,
    showPwaNotification,
} from "@/lib/utils/functions/pwa-notifications";

export function NotificationToggleButton() {
    const [status, setStatus] = useState<NotificationSupportStatus>("default");

    useEffect(() => {
        setStatus(getNotificationStatus());
        // Pre-register the service worker silently on load
        getOrRegisterServiceWorker().catch(() => {});
    }, []);

    const handleClick = async () => {
        if (status === "ios-install-required") {
            alert("On iPhone, tap Share → Add to Home Screen, open Droply from your Home Screen, then tap Enable Alerts.");
            return;
        }

        if (status === "denied") {
            alert("Notifications are blocked. Enable them in your browser or phone Settings for Droply Admin.");
            return;
        }

        if (status === "granted") {
            // Send a quick test alert to verify sound/banner
            await showPwaNotification({
                title: "Droply Alerts Active",
                body: "You will be notified here when new customer orders arrive.",
                url: "/app",
            });
            return;
        }

        const result = await enablePwaNotifications();
        setStatus(result);

        if (result === "granted") {
            await showPwaNotification({
                title: "Droply Alerts Enabled",
                body: "Order notifications are now turned on for this device.",
                url: "/app",
            });
        }
    };

    if (status === "unsupported") return null;

    const isGranted = status === "granted";
    const isDenied = status === "denied";

    return (
        <button
            type="button"
            onClick={handleClick}
            title={
                isGranted
                    ? "Notifications On (click to test)"
                    : isDenied
                      ? "Notifications Blocked in Browser Settings"
                      : "Enable Order Notifications"
            }
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                isGranted
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                    : isDenied
                      ? "bg-rose-50 text-rose-600 border-rose-200"
                      : "bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100"
            }`}
        >
            {isGranted ? (
                <>
                    <BellRing className="h-3.5 w-3.5 shrink-0" />
                </>
            ) : isDenied ? (
                <>
                    <BellOff className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden sm:inline">Blocked</span>
                </>
            ) : (
                <>
                    <Bell className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden sm:inline">Enable Alerts</span>
                </>
            )}
        </button>
    );
}