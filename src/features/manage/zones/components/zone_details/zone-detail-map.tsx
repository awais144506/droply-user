/* eslint-disable @typescript-eslint/no-explicit-any */
import { MapPin } from "lucide-react";
import GeneralMap from "@/lib/utils/components/GeneralMapDetails";
import { AssignedRidersCard } from "./assigned-riders-card";

const ZoneDetailMap = ({ zone }: any) => {
    return (
        <div className="w-full min-w-0">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 w-full min-w-0 bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col h-full">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="h-10 w-10 shrink-0 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                            <MapPin className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-sm font-bold text-slate-900">Coverage Area</h3>
                            <p className="text-xs text-slate-500">Center location and estimated service radius</p>
                        </div>
                    </div>

                    <div className="w-full h-75 sm:h-100 lg:h-full lg:min-h-105 rounded-xl overflow-hidden border border-slate-100 z-0">
                        {zone.latitude && zone.longitude ? (
                            <GeneralMap
                                lat={zone.latitude}
                                lng={zone.longitude}
                                popupText={zone.name}
                                showCircle={true}
                                circleRadius={1500}
                            />
                        ) : (
                            <div className="h-full w-full flex items-center justify-center bg-slate-50 text-slate-400 text-sm italic px-4 text-center">
                                Coordinates not set for this zone
                            </div>
                        )}
                    </div>
                </div>

                <div className="lg:col-span-1 w-full min-w-0 min-h-70">
                    <AssignedRidersCard riders={zone.riders} />
                </div>
            </div>
        </div>
    );
};

export default ZoneDetailMap;