/* eslint-disable react-hooks/set-state-in-effect */
"use client";
import { useState, useMemo, useEffect } from "react";
import {
  Plus,
  PackagePlus,
  Loader2,
  AlertTriangle,
  Search,
  Pin,
  X,
  MousePointerClick,
  Infinity as InfinityIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { QuickSaleProduct, CartItem, QuickSaleRecord } from "../../types/quicksale";
import { isQuickSaleProductUntracked } from "../product-selection-checkout";

type Props = {
  products: QuickSaleProduct[];
  isLoading: boolean;
  cart: CartItem[];
  handleAddProduct: (product: QuickSaleProduct) => void;
  editingSale?: QuickSaleRecord | null;
};

const PINNED_STORAGE_KEY = "pos_pinned_product_ids";

const ProductList = ({
  products,
  isLoading,
  handleAddProduct,
  cart,
  editingSale,
}: Props) => {
  const [pinnedIds, setPinnedIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [customName, setCustomName] = useState("");
  const [customPrice, setCustomPrice] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(PINNED_STORAGE_KEY);
      if (saved) {
        setPinnedIds(JSON.parse(saved));
      }
    } catch (err) {
      console.error("Failed to read pinned products from localStorage", err);
    }
  }, []);

  const togglePinProduct = (e: React.MouseEvent, productId: string) => {
    e.stopPropagation();
    setPinnedIds((prev) => {
      const isAlreadyPinned = prev.includes(productId);
      const updated = isAlreadyPinned
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];

      try {
        localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(updated));
      } catch (err) {
        console.error("Failed to save pinned products", err);
      }
      return updated;
    });
  };

  const filteredAndSortedProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = products.filter((p) => {
      if (!q) return true;
      const matchName = p.name?.toLowerCase().includes(q);
      const matchCode = p.code?.toLowerCase().includes(q);
      return matchName || matchCode;
    });

    return [...filtered].sort((a, b) => {
      const aPinned = pinnedIds.includes(a.id) ? 1 : 0;
      const bPinned = pinnedIds.includes(b.id) ? 1 : 0;
      return bPinned - aPinned;
    });
  }, [products, searchQuery, pinnedIds]);

  const handleAddCustomItem = () => {
    const priceNum = Number(customPrice);
    if (!customName.trim() || !priceNum || priceNum <= 0) {
      toast.error("Enter a valid item name and price");
      return;
    }
    handleAddProduct({
      id: `custom-${Date.now()}`,
      name: customName.trim(),
      price: priceNum,
      stock: 0,
      trackStock: false,
      trackingType: "UNTRACKED",
      unit: "PIECE",
      priceTiers: [],
    });
    setCustomName("");
    setCustomPrice("");
  };

  return (
    <div className="space-y-4 sm:space-y-5 min-w-0">
      {/* Main Product Grid Card */}
      <Card className="border-slate-200/90 shadow-xs rounded-2xl min-w-0">
        <CardHeader className="p-4 sm:p-6 pb-3 border-b border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-sm font-bold text-slate-800 flex items-center gap-2 min-w-0">
              <MousePointerClick className="h-4 w-4 text-sky-600 shrink-0" />
              <span className="truncate">Tap Product to Add</span>
            </CardTitle>
            <span className="text-xs text-slate-400 font-medium shrink-0">
              Total Items: {products.length}
            </span>
          </div>

          {/* Search Bar by Name or Product Code */}
          <div className="relative min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by product name or code (e.g. PRD-001)..."
              className="pl-9 pr-8 h-9 text-xs bg-slate-50/70 border-slate-200 focus:bg-white w-full min-w-0"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-3 sm:p-4 min-w-0">
          {isLoading ? (
            <div className="py-12 sm:py-16 flex flex-col items-center justify-center text-slate-400 gap-2">
              <Loader2 className="h-6 w-6 animate-spin text-sky-600" />
              <span className="text-xs font-medium">Loading branch products...</span>
            </div>
          ) : filteredAndSortedProducts.length === 0 ? (
            <div className="py-10 sm:py-12 px-2 text-center text-xs text-slate-400 wrap-break-word">
              {searchQuery
                ? `No products matching "${searchQuery}".`
                : "No products found in this branch catalog."}
            </div>
          ) : (
            <div className="max-h-135 overflow-y-auto p-0.5 sm:p-1">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                {filteredAndSortedProducts.map((product) => {
                  const inCart = cart.find((i) => i.id === product.id);
                  const inCartQty = inCart?.qty || 0;
                  const isPinned = pinnedIds.includes(product.id);
                  const isUntracked = isQuickSaleProductUntracked(product);

                  const originalQtyInReceipt =
                    editingSale?.items
                      .filter((i) => i.productId === product.id)
                      .reduce((sum, i) => sum + Number(i.quantity || 0), 0) || 0;

                  const effectiveStock = Number(product.stock || 0) + originalQtyInReceipt;
                  const remainingStock = isUntracked
                    ? Infinity
                    : Math.max(0, effectiveStock - inCartQty);

                  const isOutOfStock = !isUntracked && remainingStock <= 0;
                  const isLowStock =
                    !isUntracked &&
                    !isOutOfStock &&
                    product.lowStock !== undefined &&
                    remainingStock <= product.lowStock;

                  const cardStyles = isOutOfStock
                    ? "border-rose-400 bg-rose-50/70 ring-1 ring-rose-400 cursor-not-allowed opacity-90"
                    : isLowStock
                      ? inCart
                        ? "border-amber-500 bg-amber-50/80 ring-1 ring-amber-500"
                        : "border-amber-300 bg-amber-50/40 hover:border-amber-400"
                      : inCart
                        ? "border-sky-500 bg-sky-50/70 ring-1 ring-sky-500"
                        : "border-slate-300 bg-white hover:border-sky-300 hover:bg-slate-50/60";

                  const qtyBadgeStyles = isOutOfStock
                    ? "bg-rose-600 text-white"
                    : isLowStock
                      ? "bg-amber-600 text-white"
                      : "bg-sky-600 text-white";

                  return (
                    <div
                      key={product.id}
                      role="button"
                      tabIndex={isOutOfStock ? -1 : 0}
                      onClick={() => !isOutOfStock && handleAddProduct(product)}
                      onKeyDown={(e) => {
                        if (!isOutOfStock && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          handleAddProduct(product);
                        }
                      }}
                      className={`group cursor-pointer relative text-left p-3 sm:p-3.5 rounded-xl border transition-all flex flex-col justify-between min-h-28 sm:min-h-30 select-none min-w-0 ${cardStyles}`}
                    >
                      <div className="space-y-1.5 w-full min-w-0">
                        <div className="flex items-start justify-between gap-1.5 min-w-0">
                          <div className="min-w-0 flex-1">
                            {product.code && (
                              <span className="block text-[11px] sm:text-[12px] font-mono font-semibold text-slate-700 uppercase tracking-tight truncate">
                                {product.code}
                              </span>
                            )}
                            <span className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-2 wrap-break-word">
                              {product.name}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {inCart && (
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${qtyBadgeStyles}`}
                              >
                                x{inCart.qty}
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={(e) => togglePinProduct(e, product.id)}
                              title={isPinned ? "Unpin product" : "Pin to top"}
                              className={`p-1 rounded-md transition-colors cursor-pointer ${
                                isPinned
                                  ? "text-sky-600 bg-sky-100/80 hover:bg-sky-200/70 opacity-100"
                                  : "text-slate-500 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 hover:text-slate-600 hover:bg-slate-100"
                              }`}
                            >
                              <Pin
                                className={`h-3.5 w-3.5 ${
                                  isPinned ? "fill-sky-600 rotate-45" : ""
                                }`}
                              />
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {isUntracked ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200/80">
                              <InfinityIcon className="h-3 w-3 text-amber-600 shrink-0" />
                              Untracked
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                isOutOfStock
                                  ? "bg-rose-100 text-rose-700 border border-rose-200"
                                  : isLowStock
                                    ? "bg-amber-100 text-amber-800 border border-amber-300/70"
                                    : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {(isLowStock || isOutOfStock) && (
                                <AlertTriangle
                                  className={`h-2.5 w-2.5 shrink-0 ${
                                    isOutOfStock ? "text-rose-600" : "text-amber-600"
                                  }`}
                                />
                              )}
                              <span>
                                {isOutOfStock
                                  ? "Out of Stock (0)"
                                  : `Stock: ${remainingStock}`}
                              </span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 pt-2 border-t border-slate-100/80 flex flex-wrap items-baseline justify-between gap-1 w-full min-w-0">
                        <span
                          className={`text-xs sm:text-sm font-extrabold wrap-break-word ${
                            isOutOfStock
                              ? "text-rose-700"
                              : isLowStock
                                ? "text-amber-700"
                                : "text-sky-700"
                          }`}
                        >
                          Rs. {Number(product.price).toLocaleString()}
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          /{product.unit || "Unit"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Other / Custom Item Card */}
      <Card className="border-slate-200/90 shadow-xs rounded-2xl min-w-0">
        <CardHeader className="p-4 sm:p-6 pb-3 border-b border-slate-100">
          <CardTitle className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <PackagePlus className="h-4 w-4 text-sky-600 shrink-0" />
            <span>Add Custom / Other Item</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 sm:p-4">
          <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 min-w-0">
            <Input
              placeholder="Item description (e.g. Tap Valve Replacement)"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              className="flex-1 min-w-0"
            />
            <Input
              type="number"
              placeholder="Price (Rs.)"
              value={customPrice}
              onChange={(e) => setCustomPrice(e.target.value)}
              className="w-full sm:w-36 min-w-0"
            />
            <Button
              type="button"
              onClick={handleAddCustomItem}
              className="w-full sm:w-auto bg-slate-900 hover:bg-slate-800 text-white shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4 mr-1 shrink-0" /> Add Item
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ProductList;