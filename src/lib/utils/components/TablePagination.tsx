import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface TablePaginationProps {
    currentPage: number;
    totalPages: number;
    totalItems?: number;
    itemsPerPage: number;
    onPageChange: (page: number) => void;
}

export default function TablePagination({
    currentPage,
    totalPages,
    totalItems,
    onPageChange,
    itemsPerPage
}: TablePaginationProps) {
    if (!totalItems || totalItems <= itemsPerPage) return null;

    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = Math.min(startIndex + itemsPerPage, (totalItems || 0));

    return (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4 border-t border-slate-100 bg-slate-50/50 min-w-0">
            <p className="text-xs font-medium text-slate-500 text-center sm:text-left min-w-0">
                Showing <span className="font-bold text-slate-900">{startIndex + 1}</span> to{" "}
                <span className="font-bold text-slate-900">{endIndex}</span> items of{" "}
                <span className="font-bold text-slate-900">{totalItems}</span> Total
            </p>

            <div className="flex items-center justify-center gap-1.5 sm:gap-2 max-w-full min-w-0">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="h-8 px-2.5 sm:px-3 rounded-lg text-xs shrink-0 cursor-pointer"
                >
                    <ChevronLeft className="h-4 w-4 sm:mr-1 shrink-0" />
                    <span className="hidden sm:inline">Prev</span>
                </Button>

                <div className="flex items-center gap-1 px-1 sm:px-2 overflow-x-auto no-scrollbar max-w-full min-w-0">
                    {Array.from({ length: totalPages }).map((_, i) => (
                        <button
                            type="button"
                            key={i}
                            onClick={() => onPageChange(i + 1)}
                            className={`h-7 min-w-7 px-1.5 rounded-md text-xs font-bold transition-colors shrink-0 cursor-pointer ${
                                currentPage === i + 1
                                    ? "bg-sky-600 text-white"
                                    : "text-slate-600 hover:bg-slate-200"
                            }`}
                        >
                            {i + 1}
                        </button>
                    ))}
                </div>

                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                    className="h-8 px-2.5 sm:px-3 rounded-lg text-xs shrink-0 cursor-pointer"
                >
                    <span className="hidden sm:inline">Next</span>
                    <ChevronRight className="h-4 w-4 sm:ml-1 shrink-0" />
                </Button>
            </div>
        </div>
    );
}