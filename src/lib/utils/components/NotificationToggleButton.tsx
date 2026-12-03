"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Bell, BellOff, RefreshCw, X, ExternalLink } from "lucide-react";
import {
    enablePwaNotifications,
    getNotificationStatus,
    getOrRegisterServiceWorker,
    isIosDevice,
    NotificationSupportStatus,
    postPushJson,
    showPwaNotification,
    syncPushSubscription,
} from "@/lib/utils/functions/pwa-notifications";

export function NotificationToggleButton() {
    const [status, setStatus] = useState<NotificationSupportStatus | null>(null);
    const [showUnblockGuide, setShowUnblockGuide] = useState(false);
    const hasSyncedSubscriptionRef = useRef(false);

    const maybeSyncSubscription = useCallback(() => {
        if (hasSyncedSubscriptionRef.current) return;
        hasSyncedSubscriptionRef.current = true;
        syncPushSubscription(postPushJson).catch(() => {
            hasSyncedSubscriptionRef.current = false;
        });
    }, []);

    const syncStatus = useCallback(() => {
        const latest = getNotificationStatus();
        setStatus(latest);
        if (latest === "granted") {
            setShowUnblockGuide(false);
            maybeSyncSubscription();
        }
    }, [maybeSyncSubscription]);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            syncStatus();
        }, 0);
        getOrRegisterServiceWorker().catch(() => {});

        // Re-check immediately when returning from Phone / Browser / OS Settings
        const handleVisibility = () => {
            if (document.visibilityState === "visible") {
                syncStatus();
            }
        };

        window.addEventListener("focus", syncStatus);
        document.addEventListener("visibilitychange", handleVisibility);

        // Live listener for browser permission changes when supported
        let permStatus: PermissionStatus | null = null;
        if (typeof navigator !== "undefined" && "permissions" in navigator) {
            navigator.permissions
                .query({ name: "notifications" as PermissionName })
                .then((res) => {
                    permStatus = res;
                    res.onchange = syncStatus;
                })
                .catch(() => {});
        }

        return () => {
            window.clearTimeout(timer);
            window.removeEventListener("focus", syncStatus);
            document.removeEventListener("visibilitychange", handleVisibility);
            if (permStatus) {
                permStatus.onchange = null;
            }
        };
    }, [syncStatus]);

    const handleClick = async () => {
        const current = getNotificationStatus();
        setStatus(current);

        if (current === "granted") {
            setShowUnblockGuide(false);
            hasSyncedSubscriptionRef.current = true;
            syncPushSubscription(postPushJson).catch(() => {});
            return;
        }

        if (current === "ios-install-required") {
            alert(
                "On iPhone/iPad: open this site in Safari, tap Share → Add to Home Screen, launch Droply from your Home Screen, and tap Enable Alerts."
            );
            return;
        }

        if (current === "denied") {
            setShowUnblockGuide((prev) => !prev);
            return;
        }

        const result = await enablePwaNotifications(postPushJson);
        setStatus(result);

        if (result === "granted") {
            hasSyncedSubscriptionRef.current = true;
            setShowUnblockGuide(false);
            await showPwaNotification({
                title: "Droply Alerts Enabled",
                body: "Order notifications are now turned on for this device.",
                url: "/app",
            });
        } else if (result === "denied") {
            setShowUnblockGuide(true);
        }
    };

    if (!status || status === "unsupported" || status === "granted") {
        return null;
    }

    const isDenied = status === "denied";
    const isIos = isIosDevice();
    const isAndroid =
        typeof navigator !== "undefined" && /android/i.test(navigator.userAgent);

    return (
        <div className="relative shrink-0">
            <button
                type="button"
                onClick={handleClick}
                title={
                    isDenied
                        ? "Notifications Blocked — click for steps to re-enable"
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

            {isDenied && showUnblockGuide && (
                <div className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 z-50 w-auto sm:w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl text-left space-y-3">
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 text-rose-600">
                            <BellOff className="h-4 w-4 shrink-0" />
                            <h4 className="text-xs font-extrabold uppercase tracking-wide text-slate-900">
                                Notifications Blocked
                            </h4>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowUnblockGuide(false)}
                            className="text-slate-400 hover:text-slate-600 p-0.5 rounded-md cursor-pointer"
                            aria-label="Close guide"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>

                    <p className="text-[11px] text-slate-600 leading-relaxed">
                        Browsers lock the permission popup after a block. Re-enable both the{" "}
                        <strong>site</strong> and <strong>device</strong> setting, then come back here:
                    </p>

                    {isAndroid ? (
                        <ol className="text-[11px] text-slate-700 space-y-1.5 list-decimal list-inside bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                            <li>
                                Open <strong>Chrome</strong> → tap <strong>⋮</strong> →{" "}
                                <strong>Settings</strong> → <strong>Site settings</strong> →{" "}
                                <strong>Notifications</strong>.
                            </li>
                            <li>
                                Tap this site and set to <strong>Allow</strong> (or{" "}
                                <strong>Clear &amp; reset</strong>).
                            </li>
                            <li>
                                Also check <strong>Phone Settings → Apps → Droply → Notifications</strong> is On.
                            </li>
                        </ol>
                    ) : isIos ? (
                        <ol className="text-[11px] text-slate-700 space-y-1.5 list-decimal list-inside bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                            <li>
                                Open iPhone/iPad <strong>Settings → Notifications</strong>.
                            </li>
                            <li>
                                Find <strong>Droply</strong> and turn <strong>Allow Notifications</strong> On.
                            </li>
                        </ol>
                    ) : (
                        <ol className="text-[11px] text-slate-700 space-y-1.5 list-decimal list-inside bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                            <li>
                                Click the <strong>site settings / tune / lock icon</strong> left of the URL bar → set{" "}
                                <strong>Notifications</strong> to <strong>Allow</strong>.
                            </li>
                            <li>
                                On Windows/Mac, ensure your browser is allowed under{" "}
                                <strong>System Notifications</strong>.
                            </li>
                        </ol>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                            type="button"
                            onClick={syncStatus}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold cursor-pointer"
                        >
                            <RefreshCw className="h-3 w-3 shrink-0" />
                            Recheck Status
                        </button>
                        <a
                            href="https://support.google.com/chrome/answer/3220216"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-slate-600"
                        >
                            Help <ExternalLink className="h-3 w-3" />
                        </a>
                    </div>
                </div>
            )}
        </div>
    );
}