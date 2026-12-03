"use client";

import { useEffect, useRef } from "react";
import { useRole } from "@/lib/hooks/use-role";
import { useCustomerRequests } from "@/features/sales/requests/api/use-customerRequests";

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

    const prevCountRef = useRef<number | null>(null);

    useEffect(() => {
        prevCountRef.current = null;
    }, [branchId]);

    useEffect(() => {
        if (!pendingRequests) return;

        const currentCount = pendingRequests.length;
        if (prevCountRef.current === currentCount) return;
        prevCountRef.current = currentCount;

        // Keep PWA app-icon badge synced with exact pending count
        const nav = navigator as BadgeNavigator;
        if (currentCount > 0) {
            nav.setAppBadge?.(currentCount).catch(() => {});
        } else {
            nav.clearAppBadge?.().catch(() => {});
        }
    }, [pendingRequests]);

    return null;
}