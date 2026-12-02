/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import {
    enablePwaNotifications,
    getNotificationStatus,
    getOrRegisterServiceWorker,
    NotificationSupportStatus,
    showPwaNotification,
} from "@/lib/utils/functions/pwa-notifications";

export function NotificationToggleButton() {
    const [status, setStatus] = useState<NotificationSupportStatus | null>(null);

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

    if (!status || status === "unsupported" || status === "granted") {
        return null;
    }

    const isDenied = status === "denied";

    return (
        <button
            type="button"
            onClick={handleClick}
            title={
                isDenied
                    ? "Notifications Blocked in Browser Settings"
                    : "Enable Order Notifications"
            }
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                isDenied
                    ? "bg-rose-50 text-rose-600 border-rose-200 hover:bg-rose-100"
                    : "bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100"
            }`}
        >
            {isDenied ? (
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