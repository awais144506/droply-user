"use client";

import { useEffect } from "react";
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { FormInput } from "@/components/ui/form-input";
import { Package, Boxes, Info, Globe } from "lucide-react";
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

    // Automatically turn off stock tracking when category is SERVICE
    useEffect(() => {
        if (isService && trackStock !== false) {
            setValue("trackStock", false, { shouldDirty: true, shouldValidate: true });
            setValue("openingStock", 0, { shouldDirty: true });
            setValue("lowStockThreshold", 0, { shouldDirty: true });
        }
    }, [isService, trackStock, setValue]);

    return (
        <div>
            <Card>
                <CardHeader className="pb-3 border-b border-slate-100 flex flex-row flex-wrap items-center justify-between gap-3">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                        <Package className="h-4 w-4 text-sky-600 shrink-0" /> Product Details
                    </CardTitle>
                    <div className="flex items-center space-x-2">
                        <Controller
                            control={control}
                            name="isPublic"
                            render={({ field }) => {
                                const isPublic = Boolean(field.value);
                                return (
                                    <div
                                        className={`flex items-center gap-2.5 px-3 py-1.5 rounded-full border transition-colors ${isPublic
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
                                            className={`text-xs font-bold cursor-pointer select-none flex items-center gap-1.5 ${isPublic ? "text-emerald-700" : "text-slate-600"
                                                }`}
                                        >
                                            <Globe className="h-3.5 w-3.5 shrink-0" />
                                            Public Product
                                        </Label>
                                    </div>
                                );
                            }}
                        />
                    </div>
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
                                options={trackingOptions}
                                required
                                isSearchable={false}
                            />
                        </div>
                    </div>

                    {/* Track Inventory Stock Toggle */}
                    <div
                        className={`rounded-xl border p-3.5 transition-colors ${trackStock
                            ? "bg-sky-50/50 border-sky-200/80"
                            : "bg-amber-50/50 border-amber-200/80"
                            }`}
                    >
                        <div className="flex items-center justify-between gap-4">
                            <div className="flex items-start gap-2.5 min-w-0">
                                <Boxes
                                    className={`h-4 w-4 mt-0.5 shrink-0 ${trackStock ? "text-sky-600" : "text-amber-600"
                                        }`}
                                />
                                <div className="min-w-0">
                                    <Label
                                        htmlFor="trackStock"
                                        className="text-sm font-bold text-slate-800 cursor-pointer block"
                                    >
                                        Track Inventory Stock
                                    </Label>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        {isService
                                            ? "Disabled automatically for services — no warehouse stock or alerts apply."
                                            : trackStock
                                                ? "Warehouse quantity will be checked and deducted on every sale, production, or purchase."
                                                : "Untracked item (e.g. water refills). Sales never block for out-of-stock."}
                                    </p>
                                </div>
                            </div>

                            <Controller
                                control={control}
                                name="trackStock"
                                render={({ field }) => (
                                    <Switch
                                        id="trackStock"
                                        checked={Boolean(field.value)}
                                        disabled={isService}
                                        onCheckedChange={(checked) => {
                                            field.onChange(checked);
                                            if (!checked) {
                                                setValue("openingStock", 0, { shouldDirty: true });
                                                setValue("lowStockThreshold", 0, { shouldDirty: true });
                                            }
                                        }}
                                        className="cursor-pointer shrink-0"
                                    />
                                )}
                            />
                        </div>

                        {!trackStock && trackingType === "RETURNABLE" && (
                            <div className="mt-2.5 pt-2.5 border-t border-amber-200/70 flex items-start gap-2 text-[11px] font-medium text-amber-800">
                                <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
                                <span>
                                    Customer-held returnable bottles/cylinders and security deposits will still be tracked normally — only warehouse stock checks are skipped.
                                </span>
                            </div>
                        )}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
};

export default ProductDetailCard;