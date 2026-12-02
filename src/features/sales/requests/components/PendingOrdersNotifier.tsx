"use client";

import { useEffect, useRef } from "react";
import { useRole } from "@/lib/hooks/use-role";
import { useCustomerRequests } from "@/features/sales/requests/api/use-customerRequests";
import { showPwaNotification } from "@/lib/utils/functions/pwa-notifications";

interface PendingOrdersNotifierProps {
    /** Update this to match your actual Order Requests route */
    requestsRoute?: string;
    /** Poll interval in ms (default: 20 seconds) */
    pollIntervalMs?: number;
}

type BadgeNavigator = Navigator & {
    setAppBadge?: (contents?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
};

export function PendingOrdersNotifier({
    requestsRoute = "/sales/requests",
    pollIntervalMs = 20_000,
}: PendingOrdersNotifierProps) {
    const { branchId } = useRole();

    const { data: pendingRequests } = useCustomerRequests(
        branchId,
        undefined,
        "PENDING",
        undefined,
        {
            refetchInterval: pollIntervalMs,
            refetchIntervalInBackground: true,
        }
    );

    const initializedRef = useRef(false);
    const seenIdsRef = useRef<Set<string>>(new Set());

    // Reset tracker if branch changes
    useEffect(() => {
        initializedRef.current = false;
        seenIdsRef.current = new Set();
    }, [branchId]);

    useEffect(() => {
        if (!pendingRequests) return;

        const currentCount = pendingRequests.length;

        // 1. Keep PWA app-icon badge synced with exact pending count (Windows/Android/iOS)
        const nav = navigator as BadgeNavigator;
        if (currentCount > 0) {
            nav.setAppBadge?.(currentCount).catch(() => {});
        } else {
            nav.clearAppBadge?.().catch(() => {});
        }

        // 2. First load: seed existing pending IDs without spamming on page refresh
        if (!initializedRef.current) {
            seenIdsRef.current = new Set(pendingRequests.map((r) => r.id));
            initializedRef.current = true;
            return;
        }

        // 3. Detect brand-new incoming requests
        const newIncoming = pendingRequests.filter((r) => !seenIdsRef.current.has(r.id));

        // Update seen set to current pending IDs
        seenIdsRef.current = new Set(pendingRequests.map((r) => r.id));

        if (newIncoming.length === 0) return;

        // 4. Fire single updating notification: "1 Pending Order" -> "2 Pending Orders"
        const latest = newIncoming[0];
        const latestName = latest?.customer?.name?.trim();

        const title =
            currentCount === 1
                ? "1 Pending Order"
                : `${currentCount} Pending Orders`;

        const body =
            newIncoming.length === 1 && latestName
                ? `New request from ${latestName} — tap to review.`
                : `${newIncoming.length} new customer request${newIncoming.length > 1 ? "s" : ""} received — tap to review.`;

        showPwaNotification({
            title,
            body,
            url: requestsRoute,
            tag: "droply-pending-orders",
        });
    }, [pendingRequests, requestsRoute]);

    return null;
}