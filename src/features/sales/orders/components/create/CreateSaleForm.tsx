/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect, useMemo } from "react";
import { FormProvider } from "react-hook-form";
import { toast } from "sonner";
import FormHeader from "./form-header";
import { orderSchema, OrderFormValues } from "../../schema/create-order-schema";
import CustomerSelection from "./customer-selection";
import DeliveryRider from "./delivery-rider";
import SelectProduct from "./select-product";
import CheckoutSale from "./checkout-sale";
import { useProducts } from "@/features/manage/products/api/use-products";
import { useCreateOrder, useUpdateOrder } from "../../api/use-mutate-order";
import { useAppForm } from "@/lib/hooks/use-app-form";
import { OrderCategory, OrderType } from "../../types/order";

interface Props {
  branchId: string;
  category: OrderCategory;
  orderType: OrderType;
  onBack: () => void;
  initialData?: any;
  isEditing?: boolean;
}

const getSafeLocalDate = (dateInput?: string | Date) => {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (isNaN(d.getTime())) return new Date().toISOString().split("T")[0];

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function CreateSaleForm({
  branchId,
  category,
  orderType,
  onBack,
  initialData,
  isEditing = false,
}: Props) {
  const { data: productData } = useProducts(branchId);
  const { mutateAsync: createOrder } = useCreateOrder();
  const { mutateAsync: updateOrder } = useUpdateOrder();

  const usedExchangeIds = new Set<string>();

  // 🔥 Supports BOTH existing order `lineItems` AND Customer Request `items`
  const sourceItems = initialData?.lineItems?.length
    ? initialData.lineItems
    : initialData?.items?.length
      ? initialData.items
      : null;

  const initialItems = sourceItems
    ? sourceItems.map((item: any, idx: number) => {
      let matchingAssetExchange = initialData?.assetExchanges?.find(
        (ae: any) =>
          !usedExchangeIds.has(ae.id) &&
          (ae.productId === item.containerId ||
            ae.productId === item.returnableProductId)
      );

      if (!matchingAssetExchange && initialData?.assetExchanges?.[idx]) {
        const candidate = initialData.assetExchanges[idx];
        if (!usedExchangeIds.has(candidate.id)) {
          matchingAssetExchange = candidate;
        }
      }

      if (matchingAssetExchange?.id) {
        usedExchangeIds.add(matchingAssetExchange.id);
      }

      const freeQty = Number(item.freeQuantity || item.offerQty || 0);
      const qty = Number(item.paidQuantity ?? item.quantity ?? 1);

      return {
        id: item.id || crypto.randomUUID(),
        productId: item.productId || item.product?.id || "",
        paidQty: qty,
        priceTierId: item.priceTierId || "",
        emptiesIn: matchingAssetExchange
          ? Number(matchingAssetExchange.inboundQuantity ?? 0)
          : Number(item.emptiesIn ?? 0),
        emptiesOut: matchingAssetExchange
          ? Number(matchingAssetExchange.outboundQuantity ?? 0)
          : Number(item.emptiesOut ?? 0),
        hasOffer: freeQty > 0 || Boolean(item.hasOffer),
        offerQty: freeQty,
        chargedDeposit: Number(
          matchingAssetExchange?.depositCharged ??
          item.depositCharged ??
          item.chargedDeposit ??
          0
        ),
        isDepositCharged: Boolean(
          matchingAssetExchange?.depositCharged ||
          item.depositCharged ||
          item.isDepositCharged
        ),
        // 🔥 Maps `item.price` from Request JSON or `item.unitPrice` from Order JSON
        unitPrice: Number(item.unitPrice ?? item.price ?? 0),
        returnableProductId:
          item.returnableProductId || matchingAssetExchange?.productId || "",
      };
    })
    : [
      {
        id: crypto.randomUUID(),
        productId: "",
        paidQty: 1,
        priceTierId: "",
        emptiesIn: 0,
        emptiesOut: 0,
        hasOffer: false,
        offerQty: 0,
        chargedDeposit: 0,
        isDepositCharged: false,
        unitPrice: 0,
        returnableProductId: "",
      },
    ];

  const methods = useAppForm(orderSchema, {
    category: initialData?.category || category,
    orderType: initialData?.orderType || orderType,
    // 🔥 Prefills "5d682517-1010-4016-85a9-7c38f9ab275d" (Bona G) automatically!
    customerId: initialData?.customerId || initialData?.customer?.id || "",
    items: initialItems,
    discount: initialData?.discount || 0,
    paymentMethod: initialData?.paymentMethod || "CASH",
    amountPaid: initialData?.amountPaid ?? initialData?.receivedAmount ?? 0,
    scheduledDate: getSafeLocalDate(
      initialData?.scheduledDate || initialData?.scheduleDate
    ),
    deliveryCharges: initialData?.deliveryCharges || 0,
    ...(initialData?.riderId ? { riderId: initialData.riderId } : {}),
  });

  useEffect(() => {
    if (!isEditing) {
      methods.setValue("category", category, { shouldValidate: true });
      methods.setValue("orderType", orderType, { shouldValidate: true });
    }
  }, [category, orderType, methods, isEditing]);

  const products = useMemo(
    () => productData?.products.filter((p) => p.isActive === true) || [],
    [productData?.products]
  );

  // 🔥 Enrich prefilled request items with returnable container info once products load
  useEffect(() => {
    if (!isEditing && initialData?.items?.length && products.length > 0) {
      const currentItems = methods.getValues("items");
      let updated = false;

      const enriched = currentItems.map((formItem) => {
        const matchedProd = products.find(
          (p: any) => p.id === formItem.productId
        ) as any;
        if (!matchedProd) return formItem;

        const containerId =
          matchedProd.returnableProductId || matchedProd.containerId || "";

        if (containerId && !formItem.returnableProductId) {
          updated = true;
          return {
            ...formItem,
            returnableProductId: containerId,
            emptiesOut: formItem.emptiesOut || formItem.paidQty,
          };
        }
        return formItem;
      });

      if (updated) {
        methods.setValue("items", enriched, { shouldValidate: true });
      }
    }
  }, [products.length, isEditing, initialData, methods, products]);

  const allProducts = useMemo(
    () => productData?.products || [],
    [productData?.products]
  );


  const onSubmit = async (data: OrderFormValues) => {
    const filteredItems = data.items.filter((item) => item.paidQty > 0);

    if (filteredItems.length === 0) {
      toast.error(
        `Please add at least one item to process this ${data.category
          .replace("_", " ")
          .toLowerCase()}.`
      );
      return;
    }

    if (category === "WALK_IN" || category === "DELIVERY") {
      // 1. In Edit Mode, add back what this order already deducted from stock
      const originalDeducted = new Map<string, number>();
      if (isEditing && initialData?.lineItems && initialData.status !== "CANCELLED") {
        for (const li of initialData.lineItems) {
          if (!li.productId) continue;
          const freeQty = Number(li.freeQuantity || 0);
          const isSameFree = !li.freeProductId || li.freeProductId === li.productId;

          const mainDed =
            li.stockDeducted !== null && li.stockDeducted !== undefined
              ? Number(li.stockDeducted)
              : isSameFree
                ? Number(li.paidQuantity || 0) + freeQty
                : Number(li.paidQuantity || 0);

          originalDeducted.set(
            li.productId,
            (originalDeducted.get(li.productId) || 0) + mainDed
          );

          if (!isSameFree && freeQty > 0 && li.freeProductId) {
            const freeDed =
              li.freeStockDeducted !== null && li.freeStockDeducted !== undefined
                ? Number(li.freeStockDeducted)
                : freeQty;

            originalDeducted.set(
              li.freeProductId,
              (originalDeducted.get(li.freeProductId) || 0) + freeDed
            );
          }
        }
      }

      // 2. Aggregate requested qty per product (paid + active FOC)
      const requestedByProduct = new Map<string, number>();
      for (const item of filteredItems) {
        const paidQty = Math.max(0, Number(item.paidQty || 0));
        if (item.productId) {
          requestedByProduct.set(
            item.productId,
            (requestedByProduct.get(item.productId) || 0) + paidQty
          );
        }

        if (item.hasOffer) {
          const freeQty = Math.max(0, Number(item.offerQty || 0));
          const freeProdId = item.freeProductId || item.productId;
          if (freeQty > 0 && freeProdId) {
            requestedByProduct.set(
              freeProdId,
              (requestedByProduct.get(freeProdId) || 0) + freeQty
            );
          }
        }
      }

      // 3. Validate ONLY tracked products (skip trackStock === false)
      for (const [prodId, reqQty] of requestedByProduct.entries()) {
        const product: any = allProducts.find((p) => p.id === prodId);
        if (!product || product.trackStock === false) continue;

        const effectiveAvailable =
          Number(product.currentStock || 0) + (originalDeducted.get(prodId) || 0);

        if (reqQty > effectiveAvailable) {
          toast.error(
            `Not enough stock for ${product.name}. Only ${effectiveAvailable} left.`
          );
          return;
        }
      }
    }

    try {
      const payload = {
        ...data,
        items: filteredItems,
      };

      if (isEditing && initialData?.id) {
        await updateOrder({ id: initialData.id, ...payload });
      } else {
        await createOrder(payload);
      }

      sessionStorage.removeItem("prefill_order_request");
      methods.reset();
      onBack();
    } catch (error) {
      console.error("Order submission failed", error);
    }
  };

  const isDelivery = orderType === "DELIVERY";

  return (
    <FormProvider {...methods}>
      <form
        onSubmit={methods.handleSubmit(onSubmit)}
        className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden"
      >
        <input type="hidden" {...methods.register("category")} />
        <input type="hidden" {...methods.register("orderType")} />

        <FormHeader
          category={category}
          orderType={orderType}
          onBack={onBack}
        />

        {/* Optional Banner Showing Customer Request Note if Prefilled */}
        {!isEditing && initialData?.orderId && (
          <div className="mx-6 mt-6 rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-900">
            <div>
              <span className="font-black uppercase tracking-wider text-sky-700 mr-2">
                Prefilled from Request {initialData.orderId}
              </span>
              {initialData.notes && (
                <span className="font-semibold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-md">
                  Customer Note: &ldquo;{initialData.notes}&rdquo;
                </span>
              )}
            </div>
          </div>
        )}

        <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <CustomerSelection branchId={branchId} disabled={isEditing} />
            {isDelivery && (
              <DeliveryRider
                branchId={branchId}
                initialData={initialData}
                isEditing={isEditing}
              />
            )}
            <SelectProduct branchId={branchId} initialData={initialData} />
          </div>
          <div className="lg:col-span-1 h-full">
            <CheckoutSale
              branchId={branchId}
              isDelivery={isDelivery}
              initialData={initialData}
              isEditing={isEditing}
            />
          </div>
        </div>
      </form>
    </FormProvider>
  );
}