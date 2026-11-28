import { History } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ActivityLog } from "@/types/ActivityLog";
import { getActionBadge } from "../functions/activity-logs-badges";

interface ActivityLogsCardProps {
    title?: string;
    logs?: ActivityLog[];
}

export default function ActivityLogsCard({ title = "Recent Activity", logs = [] }: ActivityLogsCardProps) {
    const formatLogDescription = (desc: string) => {
        if (!desc) return "";
        return desc.replace(/"([^"]+)"/g, '<strong class="font-bold text-slate-900">$1</strong>');
    };

    return (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col h-full min-w-0">
            <div className="p-3.5 sm:p-4 border-b border-slate-100 flex items-center gap-2 min-w-0">
                <History className="h-4 w-4 text-slate-400 shrink-0" />
                <h3 className="text-sm font-bold text-slate-900 truncate">{title}</h3>
            </div>

            <div className="max-h-96 overflow-y-auto custom-scrollbar p-3.5 sm:p-4 space-y-3 sm:space-y-4 min-w-0">
                {logs.map((log) => {
                    const { icon: Icon, classes } = getActionBadge(log.action);

                    return (
                        <div key={log.id} className="flex gap-3 sm:gap-4 group min-w-0">
                            <div className="flex flex-col items-center shrink-0">
                                <div className={`h-8 w-8 rounded-full border flex items-center justify-center shrink-0 ${classes}`}>
                                    <Icon className="h-3.5 w-3.5" />
                                </div>
                                <div className="w-px h-full bg-slate-100 mt-2 group-last:hidden" />
                            </div>

                            <div className="pb-3 sm:pb-4 min-w-0 flex-1">
                                <p className="text-xs sm:text-sm text-slate-700 leading-snug sm:leading-tight wrap-break-word">
                                    <span className="font-bold text-slate-900 mr-1">
                                        {log.userName} :
                                    </span>
                                    <span
                                        dangerouslySetInnerHTML={{
                                            __html: formatLogDescription(log.description)
                                        }}
                                    />
                                </p>

                                <div className="flex items-center gap-2 mt-1.5 min-w-0">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                                        {log.createdAt && !isNaN(new Date(log.createdAt).getTime())
                                            ? formatDistanceToNow(new Date(log.createdAt), { addSuffix: true })
                                            : "Recently"}
                                    </p>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}