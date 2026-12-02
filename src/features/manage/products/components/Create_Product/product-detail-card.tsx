"use client";

import { useEffect, useMemo } from "react";
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { FormInput } from "@/components/ui/form-input";
import { Package, Boxes, Globe, Lock } from "lucide-react";
import { FormSelect } from "@/components/ui/form-select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { categoryOptions, trackingOptions, scaleOptions } from "../../data/create-product-dropdown";

const ProductDetailCard = () => {
    const { control, setValue } = useFormContext();

    const category = useWatch({ control, name: "category" });
    const trackingType = useWatch({ control, name: "trackingType" });
    const trackStock = useWatch({ control, name: "trackStock" });

    const isService = category === "SERVICE";
    const isReturnable = trackingType === "RETURNABLE";
    const isStockToggleLocked = isReturnable || isService;

    // Prevent invalid SERVICE + RETURNABLE combination
    const availableTrackingOptions = useMemo(() => {
        if (!isService) return trackingOptions;
        return trackingOptions.filter((opt) => opt.value !== "RETURNABLE");
    }, [isService]);

    // Enforce ecosystem invariants:
    // 1. SERVICE cannot be RETURNABLE -> reset to OUTRIGHT
    // 2. RETURNABLE must ALWAYS have trackStock = true
    // 3. SERVICE must ALWAYS have trackStock = false
    useEffect(() => {
        if (isService && isReturnable) {
            setValue("trackingType", "OUTRIGHT", { shouldDirty: true, shouldValidate: true });
            setValue("securityDeposit", 0, { shouldDirty: true });
            return;
        }

        if (isReturnable && trackStock !== true) {
            setValue("trackStock", true, { shouldDirty: true, shouldValidate: true });
            return;
        }

        if (isService && trackStock !== false) {
            setValue("trackStock", false, { shouldDirty: true, shouldValidate: true });
            setValue("openingStock", 0, { shouldDirty: true });
            setValue("lowStockThreshold", 0, { shouldDirty: true });
        }
    }, [isService, isReturnable, trackStock, setValue]);

    return (
        <div>
            <Card>
                <CardHeader className="pb-3 border-b border-slate-100 flex flex-row flex-wrap items-start sm:items-center justify-between gap-3">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2 pt-1 sm:pt-0">
                        <Package className="h-4 w-4 text-sky-600 shrink-0" /> Product Details
                    </CardTitle>

                    <Controller
                        control={control}
                        name="isPublic"
                        render={({ field }) => {
                            const isPublic = Boolean(field.value);
                            return (
                                <div className="flex flex-col items-start sm:items-end gap-1">
                                    <div
                                        className={`flex items-center gap-2.5 px-3 py-1.5 rounded-full border transition-colors ${
                                            isPublic
                                                ? "bg-emerald-50 border-emerald-200/90 shadow-2xs"
                                                : "bg-slate-100/80 border-slate-200"
                                        }`}
                                    >
                                        <Switch
                                            id="isPublic"
                                            checked={isPublic}
                                            onCheckedChange={field.onChange}
                                            className="cursor-pointer data-[state=checked]:bg-emerald-600"
                                        />
                                        <Label
                                            htmlFor="isPublic"
                                            className={`text-xs font-bold cursor-pointer select-none flex items-center gap-1.5 ${
                                                isPublic ? "text-emerald-700" : "text-slate-600"
                                            }`}
                                        >
                                            <Globe className="h-3.5 w-3.5 shrink-0" />
                                            Public Product
                                        </Label>
                                    </div>
                                    <span
                                        className={`text-[11px] font-medium px-1 ${
                                            isPublic ? "text-emerald-600" : "text-slate-400"
                                        }`}
                                    >
                                        {isPublic
                                            ? "This product will be shown to customers on their order link."
                                            : "Enable to show this product to customers for ordering."}
                                    </span>
                                </div>
                            );
                        }}
                    />
                </CardHeader>

                <CardContent className="pt-4 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <FormInput
                            label="Product Name"
                            placeholder="e.g. 19-Liter Water"
                            required
                            name="name"
                        />
                        <FormSelect
                            label="Scale"
                            name="unitOfMeasure"
                            options={scaleOptions}
                            required
                            isSearchable={false}
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <FormSelect
                                label="Category"
                                name="category"
                                options={categoryOptions}
                                required
                                isSearchable={false}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <FormSelect
                                label="Tracking Type"
                                name="trackingType"
                                options={availableTrackingOptions}
                                required
                                isSearchable={false}
                            />
                        </div>
                    </div>

                    {/* Track Inventory Stock Toggle */}
                    <div
                        className={`rounded-xl border p-3.5 transition-colors ${
                            trackStock
                                ? "bg-sky-50/50 border-sky-200/80"
                                : "bg-amber-50/50 border-amber-200/80"
                        }`}
                    >
                        <div className="flex items-center justify-between gap-4">
                            <div className="flex items-start gap-2.5 min-w-0">
                                <Boxes
                                    className={`h-4 w-4 mt-0.5 shrink-0 ${
                                        trackStock ? "text-sky-600" : "text-amber-600"
                                    }`}
                                />
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Label
                                            htmlFor="trackStock"
                                            className={`text-sm font-bold text-slate-800 block ${
                                                isStockToggleLocked ? "cursor-default" : "cursor-pointer"
                                            }`}
                                        >
                                            Track Inventory Stock
                                        </Label>
                                        {isReturnable && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-700 border border-sky-200">
                                                <Lock className="h-2.5 w-2.5 shrink-0" />
                                                Required for Returnables
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        {isReturnable
                                            ? "Always enabled for returnable items — physical containers must track warehouse stock and customer-held balances."
                                            : isService
                                              ? "Disabled automatically for services — no warehouse stock or alerts apply."
                                              : trackStock
                                                ? "Warehouse quantity will be checked and deducted on every sale, production, or purchase."
                                                : "Untracked item (e.g. water refills). Sales never block for out-of-stock; excluded from purchases, production, and wastage."}
                                    </p>
                                </div>
                            </div>

                            <Controller
                                control={control}
                                name="trackStock"
                                render={({ field }) => (
                                    <Switch
                                        id="trackStock"
                                        checked={isReturnable ? true : Boolean(field.value)}
                                        disabled={isStockToggleLocked}
                                        onCheckedChange={(checked) => {
                                            if (isReturnable) return;
                                            field.onChange(checked);
                                            if (!checked) {
                                                setValue("openingStock", 0, { shouldDirty: true });
                                                setValue("lowStockThreshold", 0, { shouldDirty: true });
                                            }
                                        }}
                                        className="cursor-pointer shrink-0 disabled:cursor-not-allowed"
                                    />
                                )}
                            />
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
};

export default ProductDetailCard;