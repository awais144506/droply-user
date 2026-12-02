/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ProductItem, ProductList } from "../types/product";
import { productKeys } from "./product-keys";
import { productApi } from "./product.service";

export function useProducts(branchId?: string) {
    return useQuery({
        queryKey: productKeys.branchList(branchId),
        queryFn: () => productApi.getAllProducts(),
        enabled: Boolean(branchId),
        staleTime: 5 * 60 * 1000,
        select: (data) => {
            const products = data?.products || [];
            const logs = data?.logs || [];

            let lowStockCount = 0;
            let returnablesCount = 0;
            let recipeItemsCount = 0;
            let activeItemsCount = 0;
            let inactiveItemsCount = 0;
            let untrackedItemsCount = 0;

            const lowStockProducts: ProductList[] = [];
            const productOptions: { value: string; label: string; trackStock: boolean }[] = [];
            const quickSaleOptions: any[] = [];
            const bomOptions: any[] = []; // Tracked only: Recipes, Purchases, Wastage
            const productOptionsQuotation: any[] = []; // All active: Quotations & Invoices
            const productionOptions: any[] = []; // Tracked + Recipe only: Production Batches

            // Single-pass loop to compute all stats and dropdown options in O(N)
            for (const p of products) {
                const trackStock = p.trackStock ?? true;
                const currentStock = trackStock ? (p.currentStock ?? 0) : 0;
                const lowStockThreshold = trackStock ? (p.lowStockThreshold ?? 10) : 0;
                const salePrice = Number(p.salePrice ?? 0);
                const unitCost = Number(p.unitCost ?? 0);
                const unitOfMeasure = p.unitOfMeasure || "PIECE";

                // 1. Active / Inactive & Untracked Stats
                if (p.isActive) {
                    activeItemsCount++;
                } else {
                    inactiveItemsCount++;
                }

                if (!trackStock) {
                    untrackedItemsCount++;
                }

                // 2. Low Stock Check (Active & Tracked items ONLY)
                if (p.isActive && trackStock && currentStock <= lowStockThreshold) {
                    lowStockCount++;
                    lowStockProducts.push(p);
                }

                if (!p.isActive) {
                    continue;
                }

                // 3. Returnables Check (Active only — customer bottle tracking works even if warehouse stock is untracked)
                if (p.trackingType === "RETURNABLE") {
                    returnablesCount++;
                    productOptions.push({
                        value: p.id,
                        label: p.name,
                        trackStock,
                    });
                }

                // 4. Recipe Check
                if (p.hasRecipe) {
                    recipeItemsCount++;
                }

                // 5. Quick Sale / POS / Order Options (Active non-raw-materials, tracked + untracked)
                if (p.category !== "RAW_MATERIAL") {
                    quickSaleOptions.push({
                        id: p.id,
                        name: p.name,
                        code: p.productCode,
                        price: salePrice,
                        stock: currentStock,
                        trackStock,
                        trackingType: p.trackingType,
                        lowStock: lowStockThreshold,
                        security: p.securityDeposit ?? 0,
                        unit: unitOfMeasure,
                        priceTiers: p.priceTiers || [],
                    });
                }

                const sharedOption = {
                    id: p.id,
                    value: p.id,
                    name: p.name,
                    label: p.name,
                    productCode: p.productCode,
                    trackStock,
                    currentStock,
                    lowStockThreshold,
                    salePrice,
                    unitCost,
                    category: p.category,
                    trackingType: p.trackingType,
                    unit: unitOfMeasure,
                    unitOfMeasure,
                };

                // 6A. Quotations & Invoices (All active items — services & refills allowed)
                productOptionsQuotation.push(sharedOption);

                // 6B. BOM / Purchase Orders / Purchase Returns / Wastage (Tracked items ONLY)
                if (trackStock) {
                    bomOptions.push(sharedOption);
                }

                // 7. Production WIP Options (Active, Tracked, AND hasRecipe ONLY)
                if (p.hasRecipe && trackStock) {
                    productionOptions.push({
                        value: p.id,
                        label: p.name,
                        hasRecipe: p.hasRecipe,
                        trackStock,
                        currentStock,
                        category: p.category,
                        recipe:
                            p.recipeIngredients?.map((ri) => ({
                                rawMaterialId: ri.childItemId,
                                name: ri.childItem?.name || "Unknown Material",
                                quantityNeeded: ri.quantity,
                                unitOfMeasure: ri.childItem?.unitOfMeasure || "PIECE",
                                currentStock: ri.childItem?.currentStock ?? 0,
                                trackStock: ri.childItem?.trackStock ?? true,
                            })) || [],
                    });
                }
            }

            return {
                products,
                logs,
                stats: {
                    totalItems: products.length,
                    activeItemsCount,
                    inactiveItemsCount,
                    lowStockCount,
                    returnablesCount,
                    recipeItemsCount,
                    untrackedItemsCount,
                },
                productOptions,
                quickSaleOptions,
                bomOptions,
                trackedProductOptions: bomOptions, // Clear alias for Purchases & Wastage screens
                productOptionsQuotation,
                productionOptions,
                lowStockProducts,
            };
        },
    });
}

export function useProduct(id?: string) {
    const queryClient = useQueryClient();

    return useQuery({
        queryKey: productKeys.detail(id || ""),
        queryFn: async (): Promise<ProductItem & { stockOnHand: number }> => {
            const data = await productApi.getProduct(id!);
            const trackStock = data.trackStock ?? true;
            return {
                ...data,
                trackStock,
                stockOnHand: trackStock ? (data.currentStock ?? 0) : 0,
            };
        },
        initialData: () => {
            if (!id) return undefined;

            const queries = queryClient.getQueriesData<any>({ queryKey: productKeys.lists() });

            for (const [, cachedData] of queries) {
                if (cachedData?.products && Array.isArray(cachedData.products)) {
                    const found = cachedData.products.find((p: any) => p.id === id);
                    if (found) {
                        const trackStock = found.trackStock ?? true;
                        return {
                            ...found,
                            trackStock,
                            stockOnHand: trackStock ? (found.currentStock ?? 0) : 0,
                        };
                    }
                }
            }
            return undefined;
        },
        enabled: Boolean(id),
        staleTime: 5 * 60 * 1000,
    });
}