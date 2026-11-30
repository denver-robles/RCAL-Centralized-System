import React from 'react';
import { Head, Link } from '@inertiajs/react';
import PortalLayout from '@/Layouts/PortalLayout';
import SacramentCalendarBoard, {
    SacramentCalendarFilters,
    SacramentCalendarMetrics,
} from '@/Components/SacramentCalendarBoard';
import { PageProps, Parish, SacramentSchedule } from '@/types';
import { CalendarDays, FileText, Plus, Settings, ShieldAlert } from 'lucide-react';

interface Props extends PageProps {
    schedules: SacramentSchedule[];
    parishes: Parish[];
    filters: SacramentCalendarFilters;
    metrics?: SacramentCalendarMetrics;
}

const MONTH_NAMES = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
];

export default function CalendarView({ schedules, parishes, filters, metrics }: Props) {
    const year = filters.year || new Date().getFullYear();
    const month = filters.month || new Date().getMonth() + 1;
    const formattedMonthTitle = `${MONTH_NAMES[month - 1]} ${year}`;

    return (
        <PortalLayout
            title="Sacrament Schedules & Appointments"
            subtitle="Chronological liturgical calendar, ceremony appointments, and minister schedules"
            activeTab="schedules"
        >
            <Head title={`Sacrament Calendar - ${formattedMonthTitle} - RCAL PIMS`} />

            {/* Invariant Banner */}
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 mb-5 shadow-xs">
                <div className="flex items-center gap-2.5">
                    <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                        <strong className="font-bold text-amber-800">RCAL Canonical Rule:</strong> This calendar
                        manages scheduled and completed sacramental rites (Baptism, Confirmation, Matrimony, Funerals,
                        Blessings). Mass Intentions are strictly excluded.
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    <Link
                        href="/schedules/settings"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 font-semibold rounded-lg text-xs transition-colors shadow-2xs"
                    >
                        <Settings className="w-3.5 h-3.5 text-slate-500" />
                        Settings &amp; Days
                    </Link>
                    <Link
                        href="/schedules/create"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-xs transition-colors shrink-0 shadow-2xs"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        New Appointment
                    </Link>
                </div>
            </div>

            {/* Sub-Navigation Tabs: Calendar View first, then Appointments List */}
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 mb-5 pb-2">
                <Link
                    href="/schedules/calendar"
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 shadow-xs"
                >
                    <CalendarDays className="w-4 h-4" />
                    <span>Calendar View</span>
                </Link>
                <Link
                    href="/schedules?tab=list"
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                >
                    <FileText className="w-4 h-4 text-slate-500" />
                    <span>Appointments List</span>
                </Link>
                <Link
                    href="/schedules/settings"
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                >
                    <Settings className="w-4 h-4 text-slate-500" />
                    <span>Sacrament Settings &amp; Days</span>
                </Link>
            </div>

            <SacramentCalendarBoard
                schedules={schedules}
                parishes={parishes}
                filters={filters}
                metrics={metrics}
                endpoint="/schedules/calendar"
                usePrefixedParams={false}
            />
        </PortalLayout>
    );
}
