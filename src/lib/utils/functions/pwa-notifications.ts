"use client";

export type NotificationSupportStatus =
    | "granted"
    | "denied"
    | "default"
    | "unsupported"
    | "ios-install-required";

export function isIosDevice(): boolean {
    if (typeof window === "undefined") return false;
    return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

export function isRunningStandalone(): boolean {
    if (typeof window === "undefined") return false;
    return (
        window.matchMedia("(display-mode: standalone)").matches ||
        Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
    );
}

export function getNotificationStatus(): NotificationSupportStatus {
    if (typeof window === "undefined") return "unsupported";

    // iOS Safari only exposes Notification API once installed to Home Screen (standalone)
    if (isIosDevice() && !isRunningStandalone()) {
        return "ios-install-required";
    }

    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
        return "unsupported";
    }

    return Notification.permission;
}

export async function getOrRegisterServiceWorker(): Promise<ServiceWorkerRegistration | null> {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
        return null;
    }

    const existing = await navigator.serviceWorker.getRegistration("/");
    if (existing) return existing;

    return await navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

/**
 * MUST be called directly inside a user click/tap handler.
 */
export async function enablePwaNotifications(): Promise<NotificationSupportStatus> {
    const current = getNotificationStatus();
    if (current === "unsupported" || current === "ios-install-required") {
        return current;
    }

    // Request permission first (keep it as the first await inside the click gesture for Safari)
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
        await getOrRegisterServiceWorker();
    }

    return permission;
}

interface LocalNotificationPayload {
    title: string;
    body: string;
    url?: string;
    tag?: string;
}

/**
 * Works across Windows, macOS, Android PWA, and iOS PWA (standalone).
 */
export async function showPwaNotification({
    title,
    body,
    url = "/app",
    tag = "droply-alert",
}: LocalNotificationPayload): Promise<boolean> {
    if (typeof window === "undefined" || !("Notification" in window)) return false;
    if (Notification.permission !== "granted") return false;

    const options: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
        body,
        icon: "/icon.png",
        badge: "/icon.png",
        tag,
        renotify: true,
        vibrate: [200, 100, 200],
        data: { url },
    };

    try {
        const reg = await getOrRegisterServiceWorker();
        if (reg) {
            await navigator.serviceWorker.ready;
            await reg.showNotification(title, options);
            return true;
        }
    } catch {
        // Fallback for desktop browsers if SW isn't active yet
        new Notification(title, options);
        return true;
    }

    return false;
}