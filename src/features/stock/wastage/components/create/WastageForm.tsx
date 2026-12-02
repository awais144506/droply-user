/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { FormProvider, useFieldArray, useWatch } from "react-hook-form";
import {
    AlertTriangle,
    Trash2,
    Layers,
    Infinity as InfinityIcon,
    AlertCircle,
    RotateCcw,
} from "lucide-react";

import { FormInput } from "@/components/ui/form-input";
import { FormSelect } from "@/components/ui/form-select";
import { FormNumberStepper } from "@/components/ui/form-number-stepper";
import FormCTAFooter from "@/lib/utils/components/FormCTAFooter";

import { useAppForm } from "@/lib/hooks/use-app-form";
import { useRole } from "@/lib/hooks/use-role";
import { useCreateWastage } from "../../api/use-mutate-wastage";
import {
    createWastageSchema,
    CreateWastageFormValues,
} from "../../schema/create-wastage-schema";
import { useProducts } from "@/features/manage/products/api/use-products";

const roundQty = (val: number) => Math.round(val * 10000) / 10000;

export default function WastageForm() {
    const router = useRouter();
    const { branchId } = useRole();
    const { mutateAsync: createWastage } = useCreateWastage(branchId);

    const { data: productsData, isLoading: isLoadingProducts } = useProducts(branchId);

    // Include active tracked products OR untracked recipe items that contain tracked raw materials
    const productOptions = useMemo(() => {
        const allProducts: any[] = productsData?.products || [];

        return allProducts
            .filter((p) => p.isActive !== false)
            .map((p) => {
                const trackStock = p.trackStock !== false;
                const trackedRecipeIngredients = p.hasRecipe
                    ? (p.recipeIngredients || [])
                          .map((ri: any) => {
                              const fullChild = allProducts.find(
                                  (cp) => cp.id === ri.childItemId
                              );
                              const childTrackStock =
                                  fullChild?.trackStock ??
                                  ri.childItem?.trackStock ??
                                  true;

                              return {
                                  rawMaterialId: ri.childItemId,
                                  rawMaterialName:
                                      fullChild?.name ||
                                      ri.childItem?.name ||
                                      "Raw Material",
                                  unitOfMeasure:
                                      fullChild?.unitOfMeasure ||
                                      ri.childItem?.unitOfMeasure ||
                                      "PIECE",
                                  currentStock: Number(
                                      fullChild?.currentStock ??
                                          ri.childItem?.currentStock ??
                                          0
                                  ),
                                  perUnitQty: Number(ri.quantity || 0),
                                  trackStock: childTrackStock,
                              };
                          })
                          .filter((ri: any) => ri.trackStock && ri.perUnitQty > 0)
                    : [];

                return {
                    value: p.id,
                    label: p.name,
                    trackStock,
                    hasRecipe: Boolean(p.hasRecipe && trackedRecipeIngredients.length > 0),
                    currentStock: Number(p.currentStock ?? 0),
                    unitOfMeasure: p.unitOfMeasure || "Unit",
                    trackedRecipeIngredients,
                };
            })
            .filter((p) => p.trackStock || p.hasRecipe);
    }, [productsData]);

    const sourceOptions = [
        { value: "WAREHOUSE", label: "Warehouse (Storage Damage)" },
        { value: "TRANSIT", label: "Transit (Damaged during delivery)" },
        { value: "GENERAL", label: "General (Other)" },
    ];

    const methods = useAppForm(createWastageSchema, {
        rawMaterialId: "",
        quantityWasted: 1,
        reason: "",
        source: "WAREHOUSE",
        recipeMaterials: [],
    });

    const { control, setValue } = methods;
    const { fields: recipeFields, replace: replaceRecipeMaterials } = useFieldArray({
        control,
        name: "recipeMaterials",
    });

    const selectedMaterialId = useWatch({ control, name: "rawMaterialId" });
    const quantityWasted = useWatch({ control, name: "quantityWasted" });
    const rawRecipeMaterials = useWatch({ control, name: "recipeMaterials" });
    const watchedRecipeMaterials = useMemo(
        () => rawRecipeMaterials || [],
        [rawRecipeMaterials]
    );

    const selectedProduct = useMemo(
        () => productOptions.find((p) => p.value === selectedMaterialId),
        [productOptions, selectedMaterialId]
    );

    const parsedQty = Math.max(0, Number(quantityWasted || 0));

    // Sync recipe raw materials when selected product OR parent quantity changes
    // (preserves manual per-material edits when parent inputs don't change)
    const prevSyncRef = useRef<{ productId: string; qty: number }>({
        productId: "",
        qty: 0,
    });

    useEffect(() => {
        if (!selectedProduct || !selectedProduct.hasRecipe) {
            if (prevSyncRef.current.productId !== "") {
                prevSyncRef.current = { productId: "", qty: 0 };
                replaceRecipeMaterials([]);
            }
            return;
        }

        const productChanged = prevSyncRef.current.productId !== selectedProduct.value;
        const qtyChanged = prevSyncRef.current.qty !== parsedQty;

        if (productChanged) {
            prevSyncRef.current = { productId: selectedProduct.value, qty: parsedQty };
            const mapped = selectedProduct.trackedRecipeIngredients.map((ri: any) => ({
                rawMaterialId: ri.rawMaterialId,
                rawMaterialName: ri.rawMaterialName,
                unitOfMeasure: ri.unitOfMeasure,
                perUnitQty: ri.perUnitQty,
                currentStock: ri.currentStock,
                quantityWasted: roundQty(ri.perUnitQty * parsedQty),
            }));
            replaceRecipeMaterials(mapped);
            return;
        }

        if (qtyChanged) {
            prevSyncRef.current.qty = parsedQty;
            selectedProduct.trackedRecipeIngredients.forEach((ri: any, idx: number) => {
                setValue(
                    `recipeMaterials.${idx}.quantityWasted`,
                    roundQty(ri.perUnitQty * parsedQty),
                    { shouldDirty: true, shouldValidate: true }
                );
            });
        }
    }, [selectedProduct, parsedQty, replaceRecipeMaterials, setValue]);

    const handleSyncExpectedMaterials = () => {
        if (!selectedProduct?.hasRecipe) return;
        selectedProduct.trackedRecipeIngredients.forEach((ri: any, idx: number) => {
            setValue(
                `recipeMaterials.${idx}.quantityWasted`,
                roundQty(ri.perUnitQty * parsedQty),
                { shouldDirty: true, shouldValidate: true }
            );
        });
    };

    const handleClearMaterials = () => {
        if (!selectedProduct?.hasRecipe) return;
        selectedProduct.trackedRecipeIngredients.forEach((_: any, idx: number) => {
            setValue(`recipeMaterials.${idx}.quantityWasted`, 0, {
                shouldDirty: true,
                shouldValidate: true,
            });
        });
    };

    // Stock Validation Guards
    const isParentStockExceeded = Boolean(
        selectedProduct?.trackStock && parsedQty > selectedProduct.currentStock
    );

    const hasRecipeStockExceeded = watchedRecipeMaterials.some((rm: any) => {
        const rmQty = Number(rm?.quantityWasted || 0);
        const rmStock = Number(rm?.currentStock || 0);
        return rmQty > rmStock;
    });

    const totalRecipeWasted = watchedRecipeMaterials.reduce(
        (sum: number, rm: any) => sum + Number(rm?.quantityWasted || 0),
        0
    );

    // Untracked recipe parent must waste at least 1 raw material unit
    const isUntrackedParentWithoutMaterials = Boolean(
        selectedProduct && !selectedProduct.trackStock && totalRecipeWasted <= 0
    );

    const canSubmit =
        methods.formState.isValid &&
        Boolean(selectedProduct) &&
        !isParentStockExceeded &&
        !hasRecipeStockExceeded &&
        !isUntrackedParentWithoutMaterials;

    const onSubmit = async (data: CreateWastageFormValues) => {
        const qty = Number(data.quantityWasted || 0);

        if (!selectedProduct) {
            methods.setError("rawMaterialId", {
                type: "manual",
                message: "Please select a valid item.",
            });
            return;
        }

        if (selectedProduct.trackStock && selectedProduct.currentStock < qty) {
            methods.setError("quantityWasted", {
                type: "manual",
                message: `Exceeds available stock (${selectedProduct.currentStock})`,
            });
            return;
        }

        if (hasRecipeStockExceeded || isUntrackedParentWithoutMaterials) {
            return;
        }

        const cleanRecipeMaterials = selectedProduct.hasRecipe
            ? (data.recipeMaterials || [])
                  .filter((rm) => Number(rm.quantityWasted || 0) > 0)
                  .map((rm) => ({
                      rawMaterialId: rm.rawMaterialId,
                      quantityWasted: Number(rm.quantityWasted),
                  }))
            : undefined;

        await createWastage({
            rawMaterialId: data.rawMaterialId,
            quantityWasted: qty,
            source: data.source,
            reason: data.reason,
            ...(cleanRecipeMaterials && cleanRecipeMaterials.length > 0
                ? { recipeMaterials: cleanRecipeMaterials }
                : {}),
        } as any);

        router.push("/stock/wastage");
    };

    return (
        <FormProvider {...methods}>
            <form onSubmit={methods.handleSubmit(onSubmit)} className="space-y-6">
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3 text-amber-800 text-sm shadow-sm">
                    <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
                    <p>
                        <strong>Inventory Deduction:</strong> Submitting this form will
                        instantly deduct the wasted quantity from active warehouse stock.
                        For recipe items, choose how much of each raw material was also
                        wasted.
                    </p>
                </div>

                <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                        <Trash2 className="w-5 h-5 text-rose-600 shrink-0" />
                        <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                            Item & Quantity
                        </h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div className="col-span-1 md:col-span-2">
                            <FormSelect
                                name="rawMaterialId"
                                label="Select Item"
                                options={productOptions}
                                placeholder="Search inventory or recipe items..."
                                isSearchable={true}
                                isLoading={isLoadingProducts}
                                isClearable={true}
                                formatOptionLabel={(opt: any) => {
                                    const isSelected = opt.value === selectedMaterialId;
                                    const deduction = isSelected ? parsedQty : 0;
                                    const displayStock = opt.currentStock - deduction;
                                    const isNegative = opt.trackStock && displayStock < 0;

                                    return (
                                        <div className="flex justify-between items-center gap-2 w-full pr-2 min-w-0">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className="truncate font-medium">
                                                    {opt.label}
                                                </span>
                                                {opt.hasRecipe && (
                                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-purple-100 text-purple-700 shrink-0">
                                                        <Layers className="w-2.5 h-2.5" />
                                                        Recipe
                                                    </span>
                                                )}
                                            </div>

                                            {!opt.trackStock ? (
                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 shrink-0">
                                                    <InfinityIcon className="w-3 h-3" />
                                                    Recipe Materials Only
                                                </span>
                                            ) : (
                                                <span
                                                    className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase transition-colors shrink-0 ${
                                                        isNegative
                                                            ? "bg-rose-100 text-rose-700"
                                                            : isSelected
                                                              ? "bg-amber-100 text-amber-700"
                                                              : "bg-slate-100 text-slate-500"
                                                    }`}
                                                >
                                                    Stock: {displayStock}{" "}
                                                    {opt.unitOfMeasure.toLowerCase()}
                                                </span>
                                            )}
                                        </div>
                                    );
                                }}
                            />

                            {selectedProduct && !selectedProduct.trackStock && (
                                <p className="mt-2 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200/80 rounded-lg px-3 py-2 flex items-center gap-2">
                                    <InfinityIcon className="w-4 h-4 shrink-0 text-amber-600" />
                                    <span>
                                        <strong>{selectedProduct.label}</strong> is untracked —
                                        warehouse stock will only be deducted for the tracked
                                        recipe raw materials selected below.
                                    </span>
                                </p>
                            )}
                        </div>

                        <div>
                            <FormInput
                                name="quantityWasted"
                                label={
                                    selectedProduct
                                        ? `${
                                              selectedProduct.trackStock
                                                  ? "Quantity Wasted"
                                                  : "Units Wasted (Calculates Recipe)"
                                          } (${selectedProduct.unitOfMeasure.toLowerCase()})`
                                        : "Quantity Wasted"
                                }
                                type="number"
                                min={0.01}
                                max={
                                    selectedProduct?.trackStock
                                        ? selectedProduct.currentStock
                                        : undefined
                                }
                                placeholder="e.g., 5"
                            />
                            {isParentStockExceeded && selectedProduct && (
                                <p className="mt-1 text-xs font-bold text-rose-600 flex items-center gap-1">
                                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                    Exceeds available stock ({selectedProduct.currentStock}{" "}
                                    {selectedProduct.unitOfMeasure.toLowerCase()})
                                </p>
                            )}
                        </div>

                        <FormSelect
                            name="source"
                            label="Damage Source"
                            options={sourceOptions}
                            placeholder="Where did this happen?"
                        />

                        <div className="col-span-1 md:col-span-2">
                            <FormInput
                                name="reason"
                                label="Reason / Remarks"
                                type="text"
                                placeholder="e.g., Forklift accidentally crushed the box"
                            />
                        </div>
                    </div>

                    {/* RECIPE RAW MATERIALS WASTAGE BREAKDOWN */}
                    {selectedProduct?.hasRecipe && recipeFields.length > 0 && (
                        <div className="rounded-2xl border border-purple-200/90 bg-purple-50/30 p-4 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-purple-200/70">
                                <div>
                                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-purple-800 flex items-center gap-1.5">
                                        <Layers className="w-4 h-4 text-purple-600 shrink-0" />
                                        Recipe Raw Materials Wasted
                                    </h4>
                                    <p className="text-[11px] text-slate-600 mt-0.5">
                                        Select how much of each raw material was also wasted
                                        and should be deducted from stock (set to 0 if not
                                        wasted).
                                    </p>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    <button
                                        type="button"
                                        onClick={handleSyncExpectedMaterials}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-purple-100 text-purple-800 hover:bg-purple-200/80 border border-purple-200 transition-colors cursor-pointer"
                                    >
                                        Sync Expected
                                    </button>
                                    {selectedProduct.trackStock && (
                                        <button
                                            type="button"
                                            onClick={handleClearMaterials}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-600 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
                                        >
                                            <RotateCcw className="w-3 h-3" />
                                            Set All 0
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-3">
                                {recipeFields.map((field, index) => {
                                    const rm: any = watchedRecipeMaterials[index] || field;
                                    const rmWasted = Number(rm.quantityWasted || 0);
                                    const rmStock = Number(rm.currentStock || 0);
                                    const expectedQty = roundQty(
                                        Number(rm.perUnitQty || 0) * parsedQty
                                    );
                                    const remaining = roundQty(rmStock - rmWasted);
                                    const isExceeded = rmWasted > rmStock;

                                    return (
                                        <div
                                            key={field.id}
                                            className={`p-3.5 rounded-xl border grid grid-cols-1 sm:grid-cols-12 gap-3 items-center transition-colors ${
                                                isExceeded
                                                    ? "bg-rose-50/70 border-rose-300"
                                                    : "bg-white border-slate-200/90"
                                            }`}
                                        >
                                            <div className="sm:col-span-7 min-w-0">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-sm font-bold text-slate-900 truncate">
                                                        {rm.rawMaterialName}
                                                    </span>
                                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                                                        {rm.perUnitQty} / unit
                                                    </span>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] mt-1">
                                                    <span className="text-slate-500">
                                                        Expected:{" "}
                                                        <strong className="text-slate-800">
                                                            {expectedQty}{" "}
                                                            {rm.unitOfMeasure?.toLowerCase()}
                                                        </strong>
                                                    </span>
                                                    <span
                                                        className={`font-bold ${
                                                            isExceeded
                                                                ? "text-rose-600"
                                                                : "text-emerald-600"
                                                        }`}
                                                    >
                                                        {isExceeded
                                                            ? `Exceeds stock! (Only ${rmStock} available)`
                                                            : `Stock after: ${remaining} ${rm.unitOfMeasure?.toLowerCase()}`}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="sm:col-span-5">
                                                <FormNumberStepper
                                                    name={`recipeMaterials.${index}.quantityWasted`}
                                                    label={`Raw Material Wasted (${rm.unitOfMeasure?.toLowerCase()})`}
                                                    min={0}
                                                    max={rmStock}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {isUntrackedParentWithoutMaterials && (
                                <div className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 flex items-center gap-1.5">
                                    <AlertCircle className="w-4 h-4 shrink-0" />
                                    Enter a wasted quantity for at least one tracked raw
                                    material above.
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <FormCTAFooter
                    ctaText="Log Wastage"
                    href="/stock/wastage"
                    isValid={canSubmit}
                    isDirty={methods.formState.isDirty}
                    isEditMode={false}
                    isPending={methods.formState.isSubmitting}
                    icon={Trash2}
                />
            </form>
        </FormProvider>
    );
}