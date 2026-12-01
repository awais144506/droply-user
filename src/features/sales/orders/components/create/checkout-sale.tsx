/* eslint-disable react-hooks/rules-of-hooks */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useEffect, useRef } from "react";
import {
    Banknote,
    Receipt,
    TrendingDown,
    BadgeDollarSign,
    Truck,
    ShoppingCart,
    CreditCard,
    AlertCircle,
    ArrowRight,
} from "lucide-react";
import { useFormContext, useWatch } from "react-hook-form";
import { useCustomers } from "@/features/manage/customers/api/use-customer";
import { useProducts } from "@/features/manage/products/api/use-products";
import { OrderFormValues } from "../../schema/create-order-schema";
import { useOrderCalculations } from "@/features/sales/orders/utils/useOrderCalculations";
import { FormInput } from "@/components/ui/form-input";
import { FormSelect } from "@/components/ui/form-select";
import FormCTAFooter from "@/lib/utils/components/FormCTAFooter";

type Props = {
    branchId: string;
    isDelivery: boolean;
    initialData?: any;
    isEditing?: boolean;
};

const CheckoutSale = ({ branchId, isDelivery, initialData, isEditing = false }: Props) => {
    const {
        control,
        setValue,
        formState: { isSubmitting, isDirty },
    } = useFormContext<OrderFormValues>();

    // Fetch Customers and Products
    const { data: customerData } = useCustomers(branchId);
    const { data: productData } = useProducts(branchId);

    const customerOptions = customerData?.customerOptions || [];
    const products = productData?.products || [];

    const customerId = useWatch({ control, name: "customerId" });
    const watchedDiscount = Number(useWatch({ control, name: "discount" }) || 0);
    const watchedDelivery = isDelivery
        ? Number(useWatch({ control, name: "deliveryCharges" }) || 0)
        : 0;
    const watchedAmountPaid = Number(useWatch({ control, name: "amountPaid" }) || 0);

    const customer = customerOptions.find((c) => c.value === customerId);
    const rawCustomerCredit = Number(customer?.customerCredit || 0);

    // Sync initialData only once per order ID so background refetches don't overwrite edits
    const syncedOrderIdRef = useRef<string | null>(null);
    useEffect(() => {
        if (initialData && isEditing && syncedOrderIdRef.current !== (initialData.id || "init")) {
            syncedOrderIdRef.current = initialData.id || "init";
            if (initialData.discount !== undefined) {
                setValue("discount", initialData.discount, { shouldDirty: false });
            }
            if (initialData.deliveryCharges !== undefined) {
                setValue("deliveryCharges", initialData.deliveryCharges, { shouldDirty: false });
            }
            if (initialData.paymentMethod) {
                setValue("paymentMethod", initialData.paymentMethod, { shouldDirty: false });
            }
            if (initialData.amountPaid !== undefined || initialData.receivedAmount !== undefined) {
                setValue("amountPaid", initialData.amountPaid ?? initialData.receivedAmount ?? 0, {
                    shouldDirty: false,
                });
            }
        }
    }, [initialData, isEditing, setValue]);

    // Original order snapshot (for Adjust mode)
    const originalTotal = Number(initialData?.totalAmount ?? 0);
    const originalPaid = Number(initialData?.amountPaid ?? initialData?.receivedAmount ?? 0);
    const originalUnpaid = Math.max(0, originalTotal - originalPaid);
    const isCompletedOrder = initialData?.status === "COMPLETED";

    // In Edit mode, pass 0 for previousBalance so order math stays strictly scoped to THIS order
    const {
        grossTotal,
        totalSecurityDeposit,
        totalDue,
        remainingBalance,
        discountBreakdown,
        scale,
    } = useOrderCalculations(branchId, isEditing ? 0 : rawCustomerCredit, isDelivery);

    // Exact order-only bill matching OrderService formula
    const currentOrderTotal = Math.max(
        0,
        grossTotal - watchedDiscount + totalSecurityDeposit + watchedDelivery
    );

    // Edit-mode adjustment deltas
    const billDelta = currentOrderTotal - originalTotal;
    const paymentDelta = watchedAmountPaid - originalPaid;
    const newOrderRemaining = currentOrderTotal - watchedAmountPaid;
    const khataDelta = newOrderRemaining - originalUnpaid;

    // Customer's other khata excluding this order's original unpaid portion (no double-counting!)
    const otherKhataBalance =
        isEditing && isCompletedOrder
            ? Math.max(0, rawCustomerCredit - originalUnpaid)
            : rawCustomerCredit;

    const projectedTotalKhata =
        isEditing && !isCompletedOrder
            ? rawCustomerCredit
            : Math.max(0, rawCustomerCredit + khataDelta);

    // Matches backend guardrail: amountPaid cannot exceed this order's totalAmount
    const isOverpaid = watchedAmountPaid > currentOrderTotal;
    const overpaidBy = Math.max(0, watchedAmountPaid - currentOrderTotal);

    const formatSignedRs = (val: number) => {
        if (val > 0) return `+ Rs ${val.toLocaleString()}`;
        if (val < 0) return `- Rs ${Math.abs(val).toLocaleString()}`;
        return "Rs 0";
    };

    const getCtaText = () => {
        if (isEditing) return "Save Adjustments";
        return isDelivery ? "Dispatch Order" : "Complete Walk-In";
    };

    return (
        <div className="bg-white border rounded-2xl p-4 sm:p-6 text-gray-600 flex flex-col h-fit lg:sticky lg:top-6 shadow-sm min-w-0">
            <div className="flex items-center justify-between gap-2 mb-5">
                <div className="flex items-center gap-2 min-w-0">
                    <Banknote className="h-5 w-5 text-emerald-500 shrink-0" />
                    <h3 className="text-sm font-bold uppercase tracking-wide truncate">
                        {isEditing ? "Order Adjustment" : "Checkout"}
                    </h3>
                </div>
                {isEditing && initialData?.status && (
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                        {initialData.status}
                    </span>
                )}
            </div>

            {/* Edit Mode Snapshot Banner: Shows what the opened order originally was */}
            {isEditing && initialData && (
                <div className="mb-4 rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Original Order Snapshot
                    </div>
                    <div className="flex items-center justify-between">
                        <span className="text-slate-600">Original Bill</span>
                        <span className="font-bold text-slate-900">
                            Rs {originalTotal.toLocaleString()}
                        </span>
                    </div>
                    <div className="flex items-center justify-between">
                        <span className="text-slate-600">Already Paid</span>
                        <span className="font-bold text-emerald-600">
                            Rs {originalPaid.toLocaleString()}
                        </span>
                    </div>
                    <div className="flex items-center justify-between">
                        <span className="text-slate-600">Original Unpaid</span>
                        <span className="font-bold text-rose-600">
                            Rs {originalUnpaid.toLocaleString()}
                        </span>
                    </div>
                </div>
            )}

            <div className="space-y-4 flex-1">
                {/* Gross Total */}
                <div className="flex justify-between items-center text-sm text-gray-600">
                    <span>Products Total</span>
                    <span className="font-semibold text-gray-800">
                        Rs {grossTotal.toLocaleString()}
                    </span>
                </div>

                {/* Applied FOC Offers */}
                {discountBreakdown.length > 0 && (
                    <div className="bg-slate-100 rounded-lg p-3 border border-slate-200 space-y-2">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-1">
                            <Receipt className="h-3 w-3 shrink-0" /> Free Goods
                        </div>
                        {discountBreakdown.map((disc, idx) => {
                            const freeProduct = products.find((p: any) => p.id === disc.freeProductId);
                            const freeProductName = freeProduct?.name || "Unknown Product";
                            const freeProductScale = freeProduct?.unitOfMeasure || scale;
                            return (
                                <div key={idx} className="flex justify-between items-start gap-2 text-xs">
                                    <span className="text-gray-600 truncate" title={freeProductName}>
                                        {freeProductName}
                                    </span>
                                    <span className="text-emerald-600 font-bold shrink-0">
                                        {disc.offerQty} ({freeProductScale?.toLowerCase()}) Free
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Security Deposit Tally */}
                {totalSecurityDeposit > 0 && (
                    <div className="flex justify-between items-center text-sm text-gray-600 border-t border-slate-200 pt-3">
                        <span>Security Deposits</span>
                        <span className="font-semibold text-amber-600">
                            + Rs {totalSecurityDeposit.toLocaleString()}
                        </span>
                    </div>
                )}

                {/* Global Discount */}
                <div className="border-t border-slate-200 pt-3">
                    <FormInput
                        label="Discount Bill"
                        type="number"
                        name="discount"
                        min={0}
                        prefix="Rs"
                        lableTextColor="text-gray-600"
                        labelIcon={BadgeDollarSign}
                        iconColor="text-emerald-500"
                    />
                </div>

                {/* Delivery Charges */}
                {isDelivery && (
                    <div className="border-t border-slate-200 pt-3">
                        <FormInput
                            label="Delivery Charges"
                            type="number"
                            name="deliveryCharges"
                            min={0}
                            prefix="Rs"
                            lableTextColor="text-gray-600"
                            labelIcon={Truck}
                            iconColor="text-emerald-500"
                        />
                    </div>
                )}

                {/* Previous Balance (Create Mode ONLY — Edit mode shows Net Khata Impact below) */}
                {!isEditing && (
                    <div className="flex justify-between items-center text-sm text-gray-600 border-t border-slate-200 pt-3">
                        <span>Previous Khata</span>
                        <span
                            className={`font-semibold ${rawCustomerCredit > 0 ? "text-rose-500" : "text-emerald-600"
                                }`}
                        >
                            Rs {rawCustomerCredit.toLocaleString()}
                        </span>
                    </div>
                )}

                <div className="pt-4 border-t border-slate-200 space-y-4">
                    {/* Primary Total Display */}
                    {isEditing ? (
                        <div className="space-y-2">
                            <div className="flex justify-between items-end gap-2">
                                <span className="text-xs font-bold text-gray-600 uppercase tracking-wider">
                                    Adjusted Order Bill
                                </span>
                                <span className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                                    Rs {currentOrderTotal.toLocaleString()}
                                </span>
                            </div>

                            {/* Live Adjustment Difference Pill */}
                            <div className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-50 border border-slate-200">
                                <span className="font-semibold text-slate-600">
                                    Bill Adjustment (Δ)
                                </span>
                                <span
                                    className={`font-extrabold ${billDelta > 0
                                            ? "text-amber-600"
                                            : billDelta < 0
                                                ? "text-emerald-600"
                                                : "text-slate-500"
                                        }`}
                                >
                                    {formatSignedRs(billDelta)}
                                </span>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-1">
                            <div className="flex justify-between items-end gap-2">
                                <span className="text-xs font-bold text-gray-600 uppercase tracking-wider">
                                    Order Bill
                                </span>
                                <span className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                                    Rs {currentOrderTotal.toLocaleString()}
                                </span>
                            </div>
                            {rawCustomerCredit > 0 && (
                                <div className="flex justify-between items-center text-xs text-slate-500">
                                    <span>Total Account Due (incl. Khata)</span>
                                    <span className="font-bold text-slate-700">
                                        Rs {totalDue.toLocaleString()}
                                    </span>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Payment Method */}
                    <div>
                        <FormSelect
                            label="Payment Method"
                            name="paymentMethod"
                            options={[
                                { label: "Cash", value: "CASH" },
                                { label: "Bank/Online", value: "BANK" },
                            ]}
                            placeholder="Select method..."
                            lableTextColor="text-gray-600"
                            labelIcon={CreditCard}
                            iconColor="text-emerald-500"
                        />
                    </div>

                    {/* Amount Received */}
                    <div className="space-y-2">
                        <FormInput
                            name="amountPaid"
                            label={isEditing ? "Adjusted Total Paid on Order" : "Amount Received Now"}
                            lableTextColor="text-gray-600"
                            type="number"
                            min={0}
                            max={currentOrderTotal}
                            prefix="Rs"
                            required
                            labelIcon={BadgeDollarSign}
                            iconColor="text-emerald-500"
                        />

                        {/* Cash Difference Indicator in Edit Mode */}
                        {isEditing && paymentDelta !== 0 && !isOverpaid && (
                            <div
                                className={`flex items-center justify-between text-xs px-3 py-2 rounded-lg border font-semibold ${paymentDelta > 0
                                        ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                        : "bg-amber-50 border-amber-200 text-amber-800"
                                    }`}
                            >
                                <span>
                                    {paymentDelta > 0 ? "Collect Extra Cash" : "Refund to Customer"}
                                </span>
                                <span className="font-extrabold">
                                    Rs {Math.abs(paymentDelta).toLocaleString()}
                                </span>
                            </div>
                        )}

                        {/* Overpayment Guardrail Alert (prevents 400 error from backend) */}
                        {isOverpaid && (
                            <div className="rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-700 space-y-2">
                                <div className="flex items-start gap-1.5">
                                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                                    <span>
                                        Amount paid exceeds this order&apos;s bill by{" "}
                                        <strong>Rs {overpaidBy.toLocaleString()}</strong>.
                                        {isEditing
                                            ? " Reduce Amount Paid or refund the difference."
                                            : " Collect old khata via Customer Recovery."}
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setValue("amountPaid", currentOrderTotal, {
                                            shouldDirty: true,
                                            shouldValidate: true,
                                        })
                                    }
                                    className="w-full py-1.5 px-2.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] transition-colors cursor-pointer"
                                >
                                    Match Order Bill (Rs {currentOrderTotal.toLocaleString()})
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Bottom Balance Box */}
                    {isEditing ? (
                        <div className="bg-slate-950 rounded-xl p-3.5 border border-slate-800 space-y-2 text-xs">
                            <div className="flex items-center justify-between">
                                <span className="font-bold text-slate-300 uppercase text-[11px] flex items-center gap-1.5">
                                    <TrendingDown className="h-3.5 w-3.5" />
                                    This Order Unpaid
                                </span>
                                <span
                                    className={`text-sm font-black ${newOrderRemaining > 0 ? "text-rose-400" : "text-emerald-400"
                                        }`}
                                >
                                    Rs {Math.max(0, newOrderRemaining).toLocaleString()}
                                </span>
                            </div>

                            {isCompletedOrder ? (
                                <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                                    <span>Khata Impact</span>
                                    <span className="flex items-center gap-1.5 font-bold text-slate-200">
                                        <span>Rs {rawCustomerCredit.toLocaleString()}</span>
                                        <ArrowRight className="h-3 w-3 text-slate-500" />
                                        <span
                                            className={
                                                khataDelta > 0
                                                    ? "text-rose-400"
                                                    : khataDelta < 0
                                                        ? "text-emerald-400"
                                                        : "text-slate-200"
                                            }
                                        >
                                            Rs {projectedTotalKhata.toLocaleString()} (
                                            {formatSignedRs(khataDelta)})
                                        </span>
                                    </span>
                                </div>
                            ) : (
                                <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400">
                                    Pending order — customer khata (Rs{" "}
                                    {otherKhataBalance.toLocaleString()}) updates upon completion.
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="flex items-center justify-between bg-slate-950 rounded-lg p-3 border border-slate-800">
                            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200 uppercase">
                                <TrendingDown className="h-3.5 w-3.5" /> Outstanding
                            </div>
                            <span
                                className={`text-sm font-black ${remainingBalance > 0 ? "text-rose-500" : "text-emerald-500"
                                    }`}
                            >
                                Rs {remainingBalance.toLocaleString()}
                            </span>
                        </div>
                    )}
                </div>
            </div>

            <FormCTAFooter
                isPending={isSubmitting}
                isValid={!isOverpaid}
                isDirty={isDirty}
                isEditMode={isEditing}
                ctaText={getCtaText()}
                icon={isDelivery ? Truck : ShoppingCart}
                isCancel={true}
                href="/sales/orders"
                varient="success"
                cancelVarient="secondary"
            />
        </div>
    );
};

export default CheckoutSale;