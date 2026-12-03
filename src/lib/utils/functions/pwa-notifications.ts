"use client";

import { apiClient } from "@/lib/api-client";

export type NotificationSupportStatus =
    | "granted"
    | "denied"
    | "default"
    | "unsupported"
    | "ios-install-required";

export type PostPushJsonFn = (
    path: string,
    body: Record<string, unknown>,
) => Promise<unknown>;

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

export async function hasActiveClerkToken(): Promise<boolean> {
    if (typeof window === "undefined") return false;
    const clerk = (
        window as unknown as {
            Clerk?: { session?: { getToken?: () => Promise<string | null> } };
        }
    ).Clerk;

    if (!clerk?.session?.getToken) return false;
    try {
        const token = await clerk.session.getToken();
        return Boolean(token);
    } catch {
        return false;
    }
}

export async function getOrRegisterServiceWorker(): Promise<ServiceWorkerRegistration | null> {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
        return null;
    }

    const existing = await navigator.serviceWorker.getRegistration("/");
    if (existing) return existing;

    return await navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    const buffer = new ArrayBuffer(rawData.length);
    const outputArray = new Uint8Array(buffer);

    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

/**
 * Subscribes the current browser/PWA to Web Push (VAPID) and persists it in NestJS.
 * Safe to call multiple times (idempotent upsert by endpoint on backend).
 * Silently skips on public/unauthenticated pages where no Clerk session exists.
 */
export async function syncPushSubscription(
    postJson: PostPushJsonFn,
): Promise<boolean> {
    if (typeof window === "undefined") return false;
    if (getNotificationStatus() !== "granted") return false;
    if (!(await hasActiveClerkToken())) return false;

    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
    if (!vapidPublicKey) {
        console.warn("NEXT_PUBLIC_VAPID_PUBLIC_KEY is not set; skipping Web Push subscription.");
        return false;
    }

    if (!("PushManager" in window)) return false;

    try {
        const reg = await getOrRegisterServiceWorker();
        if (!reg) return false;

        const readyReg = await navigator.serviceWorker.ready;
        let subscription = await readyReg.pushManager.getSubscription();

        if (!subscription) {
            subscription = await readyReg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
            });
        }

        const serialized = subscription.toJSON();
        if (!serialized.endpoint || !serialized.keys?.p256dh || !serialized.keys?.auth) {
            return false;
        }

        await postJson("/notification/subscribe", {
            endpoint: serialized.endpoint,
            keys: {
                p256dh: serialized.keys.p256dh,
                auth: serialized.keys.auth,
            },
            userAgent: window.navigator.userAgent,
        });

        return true;
    } catch (err) {
        console.error("Failed to sync Web Push subscription:", err);
        return false;
    }
}

/**
 * Unsubscribes the current device from Web Push and removes it from NestJS.
 */
export async function unsubscribePushDevice(
    postJson: PostPushJsonFn,
): Promise<void> {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    try {
        const reg = await navigator.serviceWorker.getRegistration("/");
        const subscription = await reg?.pushManager.getSubscription();
        const endpoint = subscription?.endpoint;

        if (subscription) {
            await subscription.unsubscribe().catch(() => {});
        }

        if (endpoint && (await hasActiveClerkToken())) {
            await postJson("/notification/unsubscribe", { endpoint }).catch(() => {});
        }
    } catch (err) {
        console.error("Failed to unsubscribe Web Push device:", err);
    }
}

/**
 * MUST be called directly inside a user click/tap handler.
 */
export async function enablePwaNotifications(
    postJson?: PostPushJsonFn,
): Promise<NotificationSupportStatus> {
    const current = getNotificationStatus();
    if (current === "unsupported" || current === "ios-install-required") {
        return current;
    }

    // Request permission first (keep it as the first await inside the click gesture for Safari)
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
        await getOrRegisterServiceWorker();
        if (postJson) {
            await syncPushSubscription(postJson);
        }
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
        badge: "/notification-badge.png",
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

export const postPushJson: PostPushJsonFn = (path, body) => {
    return apiClient.post(path, body);
};