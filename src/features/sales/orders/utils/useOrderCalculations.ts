/* eslint-disable @typescript-eslint/no-explicit-any */
import { useFormContext, useWatch } from "react-hook-form";
import { useMemo } from "react";
import { useProducts } from "@/features/manage/products/api/use-products";
import { OrderFormValues } from "@/features/sales/orders/schema/create-order-schema";

export const useOrderCalculations = (
    branchId: string,
    previousKhataBalance: number = 0,
    isDelivery: boolean = true
) => {
    const { control } = useFormContext<OrderFormValues>();
    const { data: productData } = useProducts(branchId);

    const watchedItems = useWatch({ control, name: "items" });
    const globalDiscount = Math.max(0, Number(useWatch({ control, name: "discount" })) || 0);
    const amountPaid = Math.max(0, Number(useWatch({ control, name: "amountPaid" })) || 0);
    const rawDeliveryCharges = Math.max(0, Number(useWatch({ control, name: "deliveryCharges" })) || 0);

    return useMemo(() => {
        let grossTotal = 0;
        let totalSecurityDeposit = 0;
        const discountBreakdown: { freeProductId: string; name: string; offerQty: number }[] = [];
        let scale = "";

        const items = watchedItems || [];
        const products = productData?.products || [];

        items.forEach((item) => {
            const product = products.find((p) => p.id === item.productId);
            if (!product) return;

            scale = product.unitOfMeasure || "piece";

            const price = Math.max(0, Number(item.unitPrice) || 0);
            const qty = Math.max(0, Number(item.paidQty) || 0);
            const offerQty = item.hasOffer ? Math.max(0, Number(item.offerQty) || 0) : 0;

            // Mirror backend 3-step returnable container resolution
            let containerDepositRate = 0;
            let qtyMultiplier = 1;
            let hasReturnable = false;

            if (item.returnableProductId && item.returnableProductId.trim() !== "") {
                const containerAsset = products.find((p) => p.id === item.returnableProductId);
                if (containerAsset) {
                    hasReturnable = true;
                    containerDepositRate = Number(containerAsset.securityDeposit) || 0;
                }
            } else if (product.trackingType === "RETURNABLE") {
                hasReturnable = true;
                containerDepositRate = Number(product.securityDeposit) || 0;
            } else if (product.hasRecipe && Array.isArray((product as any).recipeIngredients)) {
                const returnableIng = (product as any).recipeIngredients.find(
                    (ri: any) => ri.childItem?.trackingType === "RETURNABLE"
                );
                if (returnableIng) {
                    hasReturnable = true;
                    qtyMultiplier = Number(returnableIng.quantity) || 1;
                    containerDepositRate = Number(returnableIng.childItem?.securityDeposit) || 0;
                }
            }

            // Mirror backend: outbound = max(0, emptiesOut ?? 0) * multiplier
            const emptiesOut = hasReturnable
                ? Math.max(0, Number(item.emptiesOut ?? 0)) * qtyMultiplier
                : 0;
            const emptiesIn = hasReturnable ? Math.max(0, Number(item.emptiesIn ?? 0)) : 0;

            const deficit = Math.max(0, emptiesOut - emptiesIn);
            const deposit =
                hasReturnable && item.isDepositCharged ? deficit * containerDepositRate : 0;

            grossTotal += qty * price;
            totalSecurityDeposit += deposit;

            if (offerQty > 0) {
                const freeProductId = item.freeProductId || item.productId;
                const freeProduct = products.find((p) => p.id === freeProductId) || product;

                discountBreakdown.push({
                    freeProductId,
                    name: freeProduct.name,
                    offerQty,
                });
            }
        });

        const deliveryCharges = isDelivery ? rawDeliveryCharges : 0;

        // Exact match with OrderService: grossTotal - discount + totalSecurityDeposit + deliveryFee
        const orderTotal = Math.max(
            0,
            grossTotal - globalDiscount + totalSecurityDeposit + deliveryCharges
        );
        const totalDue = orderTotal + previousKhataBalance;
        const remainingBalance = totalDue - amountPaid;

        return {
            grossTotal,
            totalSecurityDeposit,
            deliveryCharges,
            orderTotal,
            totalDue,
            remainingBalance,
            discountBreakdown,
            scale,
        };
    }, [
        watchedItems,
        globalDiscount,
        amountPaid,
        rawDeliveryCharges,
        isDelivery,
        previousKhataBalance,
        productData?.products,
    ]);
};