import React, { useEffect, useMemo, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import FilterPopover, { FilterPopoverCategory, FilterPopoverOptionGroup } from '@/Components/FilterPopover';
import {
    ArrowDownRight,
    ArrowUpRight,
    Building2,
    Calendar,
    ChevronDown,
    Coins,
    CreditCard,
    Download,
    FileSpreadsheet,
    GitCompare,
    Layers,
    Minus,
    Printer,
    RotateCcw,
    Tag,
    TrendingDown,
    TrendingUp,
    Trophy,
    User,
    X,
} from 'lucide-react';
import {
    ResponsiveContainer,
    LineChart,
    Line,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
} from 'recharts';

export interface CertBreakdown {
    total: number;
    baptism: number;
    confirmation: number;
    marriage?: number;
    death?: number;
}

export interface AppointmentBreakdown {
    total: number;
    baptism: number;
    confirmation: number;
    marriage: number;
    funeral: number;
    others: number;
}

export interface AccountCodeItem {
    account_code: string;
    account_name: string;
    account_type?: string;
    label: string;
    total: number;
    entry_count: number;
}

export interface ComparisonDelta {
    current: number;
    previous: number;
    diff: number;
    change_pct: number;
    direction: 'up' | 'down' | 'flat';
}

export interface ComparisonPayload<T extends string> {
    label: string;
    window: { from: string; to: string };
    metrics: Record<T, ComparisonDelta>;
}

export interface ParishComparisonRow {
    parish_id: number;
    parish_name: string;
    income: number;
    expenses: number;
    net: number;
    sacraments_count: number;
}

export interface AllParishesComparisonData {
    highlights: {
        highest_income: ParishComparisonRow | null;
        highest_expenses: ParishComparisonRow | null;
        biggest_deficit: ParishComparisonRow | null;
        most_sacraments: ParishComparisonRow | null;
    } | null;
    rows: ParishComparisonRow[];
}

export interface AnalyticsFiltersState {
    vicariate_id?: number | null;
    parish_id: number | null;
    period:
        | 'all'
        | 'year'
        | 'month'
        | 'day'
        | 'custom'
        | 'this_month'
        | 'last_month'
        | 'this_quarter'
        | 'ytd'
        | 'last_12_months';
    year: number;
    month: string;
    month_num?: number | null;
    date: string;
    date_from?: string | null;
    date_to?: string | null;
    compare?: 'none' | 'previous_period' | 'same_period_last_year';
    sacrament_type?: 'all' | 'baptism' | 'confirmation' | 'marriage' | 'funeral' | 'others';
    sacrament_status?: 'all' | 'upcoming' | 'completed' | 'pending' | 'cancelled';
    clergy_id?: number | null;
    sacrament_sort?: 'total_desc' | 'fixed';
    tx_type?: 'all' | 'receipt' | 'check';
    account_category?: 'all' | 'revenue' | 'expense' | 'asset' | 'liability';
    account_code?: string;
    expense_category?: string;
    payment_method?: 'all' | 'cash' | 'check' | 'bank_transfer' | 'gcash_online';
    tx_status?: 'all' | 'posted' | 'pending' | 'voided' | 'cancelled';
    amount_min?: number | null;
    amount_max?: number | null;
    encoded_by?: number | null;
    group_by?: 'month' | 'quarter' | 'account_code' | 'parish';
    finance_sort?: 'amount_desc' | 'account_code' | 'name_asc';
}

export interface AnalyticsDataProps {
    sacraments: {
        certificates: {
            pending: CertBreakdown;
            processed: CertBreakdown;
        };
        appointments: {
            pending: AppointmentBreakdown;
            completed: AppointmentBreakdown;
        };
        descriptive: {
            records_by_type: Record<string, number>;
            schedule_stats: Record<string, number>;
            monthly_trends: Array<{ month: string; count: number; is_forecast: boolean }>;
            summary: {
                total_records: number;
                monthly_average: number;
                monthly_std_dev: number;
                pending_certificates: number;
            };
        };
        predictive: {
            slope: number;
            trend_direction: string;
            has_enough_data?: boolean;
            months_with_data?: number;
            minimum_months_required?: number;
            message?: string | null;
            forecast: Array<{ month: string; predicted_count: number; is_forecast: boolean }>;
        };
        prescriptive: Array<{
            priority: string;
            title: string;
            insight: string;
            action: string;
        }>;
        comparison?: ComparisonPayload<
            'pending_certificates' | 'processed_certificates' | 'pending_appointments' | 'completed_sacraments' | 'total_records'
        > | null;
    };
    finance: {
        summary: {
            total_cash_in: number;
            total_cash_out: number;
            net_total: number;
            is_surplus: boolean;
        };
        inflow_by_account: AccountCodeItem[];
        outflow_by_account: AccountCodeItem[];
        asset_outflow_by_account?: AccountCodeItem[];
        monthly_cashflow: Array<{
            month: string;
            cash_in: number;
            cash_out: number;
        }>;
        grouped_breakdown?: Array<{
            group_key: string;
            label: string;
            cash_in: number;
            cash_out: number;
            net: number;
        }>;
        comparison?: ComparisonPayload<'total_cash_in' | 'total_cash_out' | 'net_total'> | null;
    };
    allParishesComparison?: AllParishesComparisonData | null;
    vicariates?: Array<{ id: number; name: string }>;
    parishes: Array<{ id: number; name: string; vicariate_id?: number | null }>;
    clergyList?: Array<{ id: number; name: string }>;
    accountsList?: Array<{ id: number; code: string; title: string; type: string }>;
    encodersList?: Array<{ id: number; name: string }>;
    isArchdioceseWide: boolean;
    userHomeParish?: { id: number; name: string } | null;
    availableYears: number[];
    filters: AnalyticsFiltersState;
}

interface AnalyticsWorkspaceProps extends AnalyticsDataProps {
    basePath?: string;
}

const MONTH_OPTIONS = [
    { value: 1, label: 'January' },
    { value: 2, label: 'February' },
    { value: 3, label: 'March' },
    { value: 4, label: 'April' },
    { value: 5, label: 'May' },
    { value: 6, label: 'June' },
    { value: 7, label: 'July' },
    { value: 8, label: 'August' },
    { value: 9, label: 'September' },
    { value: 10, label: 'October' },
    { value: 11, label: 'November' },
    { value: 12, label: 'December' },
];

const PRIMARY_QUICK_RANGES: Array<{ value: AnalyticsFiltersState['period']; label: string }> = [
    { value: 'all', label: 'All Time' },
    { value: 'this_month', label: 'This Month' },
    { value: 'this_quarter', label: 'This Quarter' },
    { value: 'ytd', label: 'Year-to-Date' },
];

const EXTRA_PERIOD_RANGES: Array<{ value: AnalyticsFiltersState['period']; label: string }> = [
    { value: 'last_month', label: 'Last Month' },
    { value: 'last_12_months', label: 'Last 12 Months' },
    { value: 'year', label: 'Specific Year...' },
    { value: 'month', label: 'Specific Month...' },
    { value: 'day', label: 'Specific Day...' },
    { value: 'custom', label: 'Custom Range...' },
];

const formatPeso = (amount: number) =>
    new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
    }).format(amount);

const formatCompactPeso = (amount: number) => {
    const abs = Math.abs(amount);
    const sign = amount < 0 ? '-' : '';
    if (abs >= 1_000_000) {
        const val = abs / 1_000_000;
        return `${sign}₱${Number.isInteger(val) ? val : val.toFixed(1)}M`;
    }
    if (abs >= 1_000) {
        const val = abs / 1_000;
        return `${sign}₱${Number.isInteger(val) ? val : val.toFixed(1)}k`;
    }
    return `${sign}₱${abs.toLocaleString('en-PH', { maximumFractionDigits: 0 })}`;
};

function ComparisonBadge({
    delta,
    label,
    inverseGood = false,
}: {
    delta?: ComparisonDelta | null;
    label?: string;
    inverseGood?: boolean;
}) {
    if (!delta) {
        return null;
    }

    const isUp = delta.direction === 'up';
    const isDown = delta.direction === 'down';
    const isGood = inverseGood ? isDown : isUp;

    const colorClass =
        delta.direction === 'flat'
            ? 'bg-slate-100 text-slate-600'
            : isGood
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200';

    return (
        <div className="mt-2 flex items-center gap-1.5 flex-wrap">
            <span className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold ${colorClass}`}>
                {isUp && <ArrowUpRight className="w-3 h-3" />}
                {isDown && <ArrowDownRight className="w-3 h-3" />}
                {delta.direction === 'flat' && <Minus className="w-3 h-3" />}
                <span>
                    {delta.change_pct > 0 ? `+${delta.change_pct}%` : `${delta.change_pct}%`}
                </span>
            </span>
            {label && <span className="text-[11px] text-slate-500">{label}</span>}
        </div>
    );
}

interface AccountBreakdownCardProps {
    title: string;
    subtitle: string;
    emptyText: string;
    items: AccountCodeItem[];
    totalAmount: number;
    seriesName: string;
    barColor: string;
    badgeClass: string;
    progressClass: string;
}

function AccountBreakdownCard({
    title,
    subtitle,
    emptyText,
    items,
    totalAmount,
    seriesName,
    barColor,
    badgeClass,
    progressClass,
}: AccountBreakdownCardProps) {
    return (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
            <p className="text-xs text-slate-500 mb-4">{subtitle}</p>

            {items.length === 0 ? (
                <p className="py-5 text-sm text-slate-500 italic">{emptyText}</p>
            ) : (
                <>
                    <div
                        className="w-full mb-4"
                        style={{ height: `${Math.max(120, Math.min(280, items.length * 38 + 32))}px` }}
                    >
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                                data={items}
                                layout="vertical"
                                margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
                                barSize={16}
                            >
                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                                <XAxis
                                    type="number"
                                    tick={{ fontSize: 10, fill: '#64748b' }}
                                    tickFormatter={formatCompactPeso}
                                />
                                <YAxis
                                    type="category"
                                    dataKey="account_code"
                                    width={68}
                                    tick={{ fontSize: 11, fill: '#0f172a', fontWeight: 600 }}
                                />
                                <Tooltip
                                    formatter={(value) => formatPeso(Number(value) || 0)}
                                    labelFormatter={(code) => {
                                        const match = items.find((i) => i.account_code === code);
                                        return match ? `${match.account_code} — ${match.account_name}` : String(code);
                                    }}
                                />
                                <Bar dataKey="total" name={seriesName} fill={barColor} maxBarSize={18} radius={[0, 4, 4, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>

                    <div className="divide-y divide-slate-100">
                        {items.map((item) => {
                            const sharePct = totalAmount > 0 ? Math.round((item.total / totalAmount) * 100) : 0;
                            return (
                                <div key={item.account_code} className="py-2.5 space-y-1.5 text-sm">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="min-w-0">
                                            <span className={`font-mono text-xs font-bold px-2 py-0.5 rounded mr-2 ${badgeClass}`}>
                                                {item.account_code}
                                            </span>
                                            <span className="text-slate-700 font-medium">{item.account_name}</span>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <span className="text-[11px] font-semibold text-slate-500">{sharePct}%</span>
                                            <span className="font-bold text-slate-900">{formatPeso(item.total)}</span>
                                        </div>
                                    </div>
                                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                            className={`h-full rounded-full ${progressClass}`}
                                            style={{ width: `${Math.max(2, sharePct)}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </>
            )}
        </div>
    );
}

export default function AnalyticsWorkspace({
    sacraments,
    finance,
    allParishesComparison,
    vicariates = [],
    parishes,
    clergyList = [],
    accountsList = [],
    encodersList = [],
    isArchdioceseWide,
    userHomeParish,
    availableYears,
    filters,
    basePath = '/analytics',
}: AnalyticsWorkspaceProps) {
    const [activeTab, setActiveTab] = useState<'sacraments' | 'finance'>('sacraments');
    const [showParishTable, setShowParishTable] = useState(false);
    const [showExportMenu, setShowExportMenu] = useState(false);
    const exportMenuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleOutside = (e: MouseEvent) => {
            if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
                setShowExportMenu(false);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, []);

    const buildExportUrl = (path: string, section: 'all' | 'sacraments' | 'finance' | 'parishes') => {
        const query = { ...buildQueryFromFilters(filters), section };
        const params = new URLSearchParams();
        Object.entries(query).forEach(([k, v]) => {
            if (v !== undefined && v !== null && String(v) !== '') {
                params.set(k, String(v));
            }
        });
        return `${path}?${params.toString()}`;
    };

    // Local controlled inputs for Amount Range so typing doesn't reload on every keystroke
    const [amountMinInput, setAmountMinInput] = useState<string>(
        filters.amount_min !== null && filters.amount_min !== undefined ? String(filters.amount_min) : ''
    );
    const [amountMaxInput, setAmountMaxInput] = useState<string>(
        filters.amount_max !== null && filters.amount_max !== undefined ? String(filters.amount_max) : ''
    );

    useEffect(() => {
        setAmountMinInput(filters.amount_min !== null && filters.amount_min !== undefined ? String(filters.amount_min) : '');
        setAmountMaxInput(filters.amount_max !== null && filters.amount_max !== undefined ? String(filters.amount_max) : '');
    }, [filters.amount_min, filters.amount_max]);

    const buildQueryFromFilters = (next: AnalyticsFiltersState): Record<string, any> => {
        const query: Record<string, any> = {};

        if (isArchdioceseWide && next.vicariate_id) {
            query.vicariate_id = next.vicariate_id;
        }
        if (isArchdioceseWide && next.parish_id) {
            query.parish_id = next.parish_id;
        }
        if (next.period && next.period !== 'all') {
            query.period = next.period;
        }
        if ((next.period === 'year' || next.period === 'month') && next.year) {
            query.year = next.year;
        }
        if (next.period === 'month') {
            if (next.month_num) {
                query.month_num = next.month_num;
                query.month = `${next.year}-${String(next.month_num).padStart(2, '0')}`;
            } else if (next.month) {
                query.month = next.month;
            }
        }
        if (next.period === 'day' && next.date) {
            query.date = next.date;
        }
        if (next.period === 'custom') {
            if (next.date_from) query.date_from = next.date_from;
            if (next.date_to) query.date_to = next.date_to;
        }
        if (next.compare && next.compare !== 'none') {
            query.compare = next.compare;
        }

        // Sacraments tab params
        if (next.sacrament_type && next.sacrament_type !== 'all') query.sacrament_type = next.sacrament_type;
        if (next.sacrament_status && next.sacrament_status !== 'all') query.sacrament_status = next.sacrament_status;
        if (next.clergy_id) query.clergy_id = next.clergy_id;
        if (next.sacrament_sort && next.sacrament_sort !== 'total_desc') query.sacrament_sort = next.sacrament_sort;

        // Finance tab params
        if (next.tx_type && next.tx_type !== 'all') query.tx_type = next.tx_type;
        if (next.account_category && next.account_category !== 'all') query.account_category = next.account_category;
        if (next.account_code) query.account_code = next.account_code;
        if (next.expense_category && next.expense_category !== 'all') query.expense_category = next.expense_category;
        if (next.payment_method && next.payment_method !== 'all') query.payment_method = next.payment_method;
        if (next.tx_status && next.tx_status !== 'all') query.tx_status = next.tx_status;
        if (next.amount_min !== null && next.amount_min !== undefined && String(next.amount_min) !== '') {
            query.amount_min = next.amount_min;
        }
        if (next.amount_max !== null && next.amount_max !== undefined && String(next.amount_max) !== '') {
            query.amount_max = next.amount_max;
        }
        if (next.encoded_by) query.encoded_by = next.encoded_by;
        if (next.group_by && next.group_by !== 'month') query.group_by = next.group_by;
        if (next.finance_sort && next.finance_sort !== 'amount_desc') query.finance_sort = next.finance_sort;

        return query;
    };

    const updateFilter = (newParams: Partial<AnalyticsFiltersState>) => {
        const next: AnalyticsFiltersState = { ...filters, ...newParams };
        router.get(basePath, buildQueryFromFilters(next), {
            only: ['sacraments', 'finance', 'allParishesComparison', 'parishes', 'clergyList', 'encodersList', 'availableYears', 'filters'],
            preserveState: true,
            preserveScroll: true,
        });
    };

    const resetAllFilters = () => {
        router.get(basePath, {}, {
            only: ['sacraments', 'finance', 'allParishesComparison', 'parishes', 'clergyList', 'encodersList', 'availableYears', 'filters'],
            preserveState: true,
            preserveScroll: true,
        });
    };

    const selectedMonthNum = useMemo(() => {
        if (filters.month_num) return filters.month_num;
        const parts = (filters.month || '').split('-');
        return parts[1] ? Number(parts[1]) : new Date().getMonth() + 1;
    }, [filters.month_num, filters.month]);

    const filteredAccountsForSelect = useMemo(() => {
        if (!filters.account_category || filters.account_category === 'all') {
            return accountsList;
        }
        return accountsList.filter((a) => a.type === filters.account_category);
    }, [accountsList, filters.account_category]);

    const activeFilterDescription = useMemo(() => {
        switch (filters.period) {
            case 'year':
                return `Calendar Year ${filters.year}`;
            case 'month': {
                const mLabel = MONTH_OPTIONS.find((m) => m.value === selectedMonthNum)?.label ?? '';
                return `${mLabel} ${filters.year}`.trim();
            }
            case 'day': {
                const d = new Date(filters.date);
                return isNaN(d.getTime())
                    ? filters.date
                    : d.toLocaleDateString('default', { month: 'short', day: 'numeric', year: 'numeric' });
            }
            case 'this_month':
                return 'This Month';
            case 'last_month':
                return 'Last Month';
            case 'this_quarter':
                return 'This Quarter';
            case 'ytd':
                return 'Year-to-Date';
            case 'last_12_months':
                return 'Last 12 Months';
            case 'custom':
                return `${filters.date_from || '...'} to ${filters.date_to || '...'}`;
            default:
                return 'All Time';
        }
    }, [filters.period, filters.year, filters.date, filters.date_from, filters.date_to, selectedMonthNum]);

    const hasForecast =
        (sacraments.predictive?.forecast?.length ?? 0) > 0 &&
        sacraments.predictive?.has_enough_data !== false;

    const timelineData = useMemo(() => {
        const actuals = (sacraments.descriptive?.monthly_trends || []).map((item, idx, arr) => {
            const isLastActual = idx === arr.length - 1;
            return {
                month: item.month,
                actual: item.count,
                predicted: hasForecast && isLastActual ? item.count : null,
            };
        });

        const forecasts = hasForecast
            ? (sacraments.predictive?.forecast || []).map((item) => ({
                  month: item.month,
                  actual: null,
                  predicted: item.predicted_count,
              }))
            : [];

        return [...actuals, ...forecasts];
    }, [sacraments.descriptive?.monthly_trends, sacraments.predictive?.forecast, hasForecast]);

    const sacramentSortMode = filters.sacrament_sort ?? 'total_desc';

    const { activeSacramentChartData, emptySacramentCategories } = useMemo(() => {
        const allCategories = [
            {
                type: 'Baptism',
                Pending: sacraments.appointments.pending.baptism,
                Completed: sacraments.appointments.completed.baptism,
            },
            {
                type: 'Confirmation',
                Pending: sacraments.appointments.pending.confirmation,
                Completed: sacraments.appointments.completed.confirmation,
            },
            {
                type: 'Marriage',
                Pending: sacraments.appointments.pending.marriage,
                Completed: sacraments.appointments.completed.marriage,
            },
            {
                type: 'Funeral',
                Pending: sacraments.appointments.pending.funeral,
                Completed: sacraments.appointments.completed.funeral,
            },
            {
                type: 'Others',
                Pending: sacraments.appointments.pending.others,
                Completed: sacraments.appointments.completed.others,
            },
        ];

        const nonEmpty = allCategories.filter((item) => item.Pending + item.Completed > 0);
        const active =
            sacramentSortMode === 'fixed'
                ? nonEmpty
                : [...nonEmpty].sort((a, b) => b.Pending + b.Completed - (a.Pending + a.Completed));

        const empty = allCategories
            .filter((item) => item.Pending + item.Completed === 0)
            .map((item) => item.type);

        return {
            activeSacramentChartData: active,
            emptySacramentCategories: empty,
        };
    }, [sacraments.appointments, sacramentSortMode]);

    const activeInflowAccounts = useMemo(
        () => (finance.inflow_by_account || []).filter((item) => item.total > 0),
        [finance.inflow_by_account]
    );

    const activeOutflowAccounts = useMemo(
        () => (finance.outflow_by_account || []).filter((item) => item.total > 0),
        [finance.outflow_by_account]
    );

    const totalInflowBreakdown = useMemo(
        () => activeInflowAccounts.reduce((sum, item) => sum + item.total, 0),
        [activeInflowAccounts]
    );

    const totalOutflowBreakdown = useMemo(
        () => activeOutflowAccounts.reduce((sum, item) => sum + item.total, 0),
        [activeOutflowAccounts]
    );

    const groupedCashflowRows = useMemo(() => {
        if (finance.grouped_breakdown && finance.grouped_breakdown.length > 0) {
            return finance.grouped_breakdown;
        }
        return (finance.monthly_cashflow || []).map((m) => ({
            group_key: m.month,
            label: m.month,
            cash_in: m.cash_in,
            cash_out: m.cash_out,
            net: m.cash_in - m.cash_out,
        }));
    }, [finance.grouped_breakdown, finance.monthly_cashflow]);

    const hasCashflowData = useMemo(
        () => groupedCashflowRows.some((m) => m.cash_in > 0 || m.cash_out > 0),
        [groupedCashflowRows]
    );

    const activeGroupByLabel = useMemo(() => {
        switch (filters.group_by) {
            case 'quarter':
                return 'Quarter';
            case 'account_code':
                return 'Account Code';
            case 'parish':
                return 'Parish';
            default:
                return 'Month';
        }
    }, [filters.group_by]);

    const accountGroupsForPopover: FilterPopoverOptionGroup[] = useMemo(() => {
        const grouped: Record<string, Array<{ value: string; label: string }>> = {
            revenue: [],
            expense: [],
            asset: [],
            liability: [],
            equity: [],
        };
        filteredAccountsForSelect.forEach((acc) => {
            const key = grouped[acc.type] ? acc.type : 'expense';
            grouped[key].push({ value: acc.code, label: `${acc.code} — ${acc.title}` });
        });
        const labels: Record<string, string> = {
            revenue: 'Income / Revenue',
            expense: 'Operating & Pastoral Expenses',
            asset: 'Assets & Cash',
            liability: 'Liabilities',
            equity: 'Equity',
        };
        return Object.entries(grouped)
            .filter(([, opts]) => opts.length > 0)
            .map(([k, opts]) => ({
                key: k,
                label: labels[k] || k,
                defaultOpen: k === 'revenue' || k === 'expense',
                options: opts,
            }));
    }, [filteredAccountsForSelect]);

    const filterPopoverCategories: FilterPopoverCategory[] = useMemo(() => {
        const categories: FilterPopoverCategory[] = [
            {
                key: 'period',
                label: 'Date & Period',
                icon: <Calendar className="w-3.5 h-3.5" />,
                isActive: filters.period !== 'all',
                type: 'custom',
                renderCustom: () => (
                    <div className="space-y-3">
                        <div className="text-xs font-bold text-slate-800">Time Window</div>
                        <div className="flex flex-wrap gap-1.5">
                            {[...PRIMARY_QUICK_RANGES, ...EXTRA_PERIOD_RANGES].map((item) => (
                                <button
                                    key={item.value}
                                    type="button"
                                    onClick={() => updateFilter({ period: item.value })}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                        filters.period === item.value
                                            ? 'bg-sky-600 text-white'
                                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                    }`}
                                >
                                    {item.label.replace('...', '')}
                                </button>
                            ))}
                        </div>

                        {(filters.period === 'year' ||
                            filters.period === 'month' ||
                            filters.period === 'day' ||
                            filters.period === 'custom') && (
                            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                                {(filters.period === 'year' || filters.period === 'month') && (
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-medium text-slate-600">Year</span>
                                        <select
                                            value={filters.year}
                                            onChange={(e) => {
                                                const yr = Number(e.target.value);
                                                updateFilter({
                                                    year: yr,
                                                    month: `${yr}-${String(selectedMonthNum).padStart(2, '0')}`,
                                                });
                                            }}
                                            className="rounded-lg border-slate-300 text-xs font-semibold py-1"
                                        >
                                            {availableYears.map((yr) => (
                                                <option key={yr} value={yr}>
                                                    {yr}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                                {filters.period === 'month' && (
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-medium text-slate-600">Month</span>
                                        <select
                                            value={selectedMonthNum}
                                            onChange={(e) => {
                                                const mNum = Number(e.target.value);
                                                updateFilter({
                                                    month_num: mNum,
                                                    month: `${filters.year}-${String(mNum).padStart(2, '0')}`,
                                                });
                                            }}
                                            className="rounded-lg border-slate-300 text-xs font-semibold py-1"
                                        >
                                            {MONTH_OPTIONS.map((m) => (
                                                <option key={m.value} value={m.value}>
                                                    {m.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                                {filters.period === 'day' && (
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-medium text-slate-600">Date</span>
                                        <input
                                            type="date"
                                            value={filters.date}
                                            onChange={(e) => updateFilter({ date: e.target.value })}
                                            className="rounded-lg border-slate-300 text-xs font-semibold py-1"
                                        />
                                    </div>
                                )}
                                {filters.period === 'custom' && (
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-medium text-slate-600">From</span>
                                            <input
                                                type="date"
                                                value={filters.date_from || ''}
                                                onChange={(e) => updateFilter({ date_from: e.target.value || null })}
                                                className="rounded-lg border-slate-300 text-xs font-semibold py-1"
                                            />
                                        </div>
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-medium text-slate-600">To</span>
                                            <input
                                                type="date"
                                                value={filters.date_to || ''}
                                                onChange={(e) => updateFilter({ date_to: e.target.value || null })}
                                                className="rounded-lg border-slate-300 text-xs font-semibold py-1"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                ),
            },
        ];

        if (isArchdioceseWide) {
            categories.push(
                {
                    key: 'vicariate_id',
                    label: 'Vicariate',
                    icon: <Building2 className="w-3.5 h-3.5" />,
                    isActive: Boolean(filters.vicariate_id),
                    type: 'options',
                    allLabel: 'All Vicariates',
                    allCount: vicariates.length,
                    value: filters.vicariate_id ? String(filters.vicariate_id) : '',
                    options: vicariates.map((v) => ({ value: String(v.id), label: v.name })),
                    onSelectOption: (val) =>
                        updateFilter({
                            vicariate_id: val ? Number(val) : null,
                            parish_id: null,
                        }),
                },
                {
                    key: 'parish_id',
                    label: 'Parish',
                    icon: <Building2 className="w-3.5 h-3.5" />,
                    isActive: Boolean(filters.parish_id),
                    type: 'options',
                    allLabel: 'All Parishes',
                    allCount: parishes.length,
                    value: filters.parish_id ? String(filters.parish_id) : '',
                    options: parishes.map((p) => ({ value: String(p.id), label: p.name })),
                    onSelectOption: (val) => updateFilter({ parish_id: val ? Number(val) : null }),
                }
            );
        }

        categories.push({
            key: 'compare',
            label: 'Compare',
            icon: <GitCompare className="w-3.5 h-3.5" />,
            isActive: Boolean(filters.compare && filters.compare !== 'none'),
            type: 'options',
            allLabel: 'No Comparison',
            value: filters.compare && filters.compare !== 'none' ? filters.compare : '',
            options: [
                { value: 'previous_period', label: 'Previous Period' },
                { value: 'same_period_last_year', label: 'Same Period Last Year' },
            ],
            onSelectOption: (val) =>
                updateFilter({
                    compare: (val || 'none') as AnalyticsFiltersState['compare'],
                }),
        });

        if (activeTab === 'sacraments') {
            categories.push(
                {
                    key: 'sacrament_type',
                    label: 'Sacrament',
                    icon: <Tag className="w-3.5 h-3.5" />,
                    isActive: Boolean(filters.sacrament_type && filters.sacrament_type !== 'all'),
                    type: 'options',
                    allLabel: 'All Sacraments',
                    value: filters.sacrament_type && filters.sacrament_type !== 'all' ? filters.sacrament_type : '',
                    options: [
                        { value: 'baptism', label: 'Baptismal' },
                        { value: 'confirmation', label: 'Confirmation' },
                        { value: 'marriage', label: 'Marriage' },
                        { value: 'funeral', label: 'Funeral' },
                        { value: 'others', label: 'Others' },
                    ],
                    onSelectOption: (val) =>
                        updateFilter({
                            sacrament_type: (val || 'all') as AnalyticsFiltersState['sacrament_type'],
                        }),
                },
                {
                    key: 'sacrament_status',
                    label: 'Status',
                    icon: <Layers className="w-3.5 h-3.5" />,
                    isActive: Boolean(filters.sacrament_status && filters.sacrament_status !== 'all'),
                    type: 'options',
                    allLabel: 'All Statuses',
                    value: filters.sacrament_status && filters.sacrament_status !== 'all' ? filters.sacrament_status : '',
                    options: [
                        { value: 'upcoming', label: 'Upcoming' },
                        { value: 'completed', label: 'Completed' },
                        { value: 'pending', label: 'Pending' },
                        { value: 'cancelled', label: 'Cancelled' },
                    ],
                    onSelectOption: (val) =>
                        updateFilter({
                            sacrament_status: (val || 'all') as AnalyticsFiltersState['sacrament_status'],
                        }),
                },
                {
                    key: 'clergy_id',
                    label: 'Clergy',
                    icon: <User className="w-3.5 h-3.5" />,
                    isActive: Boolean(filters.clergy_id),
                    type: 'options',
                    allLabel: 'All Officiating Clergy',
                    allCount: clergyList.length,
                    value: filters.clergy_id ? String(filters.clergy_id) : '',
                    options: clergyList.map((c) => ({ value: String(c.id), label: c.name })),
                    onSelectOption: (val) => updateFilter({ clergy_id: val ? Number(val) : null }),
                }
            );
        } else {
            categories.push(
                {
                    key: 'tx_type',
                    label: 'Flow Type',
                    icon: <Coins className="w-3.5 h-3.5" />,
                    isActive: Boolean(filters.tx_type && filters.tx_type !== 'all'),
                    type: 'options',
                    allLabel: 'All Cash Flow',
                    value: filters.tx_type && filters.tx_type !== 'all' ? filters.tx_type : '',
                    options: [
                        { value: 'receipt', label: 'Cash In (Official Receipts)' },
                        { value: 'check', label: 'Cash Out (Check Vouchers)' },
                    ],
                    onSelectOption: (val) =>
                        updateFilter({ tx_type: (val || 'all') as AnalyticsFiltersState['tx_type'] }),
                },
                {
                    key: 'account_category',
                    label: 'Category',
                    icon: <Tag className="w-3.5 h-3.5" />,
                    isActive: Boolean(filters.account_category && filters.account_category !== 'all'),
                    type: 'options',
                    allLabel: 'All Account Categories',
                    value: filters.account_category && filters.account_category !== 'all' ? filters.account_category : '',
                    options: [
                        { value: 'revenue', label: 'Income (Revenue)' },
                        { value: 'expense', label: 'Expense' },
                        { value: 'asset', label: 'Asset' },
                        { value: 'liability', label: 'Liability' },
                    ],
                    onSelectOption: (val) =>
                        updateFilter({
                            account_category: (val || 'all') as AnalyticsFiltersState['account_category'],
                            account_code: '',
                        }),
                },
                {
                    key: 'account_code',
                    label: 'Account Code',
                    icon: <Layers className="w-3.5 h-3.5" />,
                    isActive: Boolean(filters.account_code),
                    type: 'grouped-options',
                    allLabel: 'All Account Codes',
                    allCount: filteredAccountsForSelect.length,
                    value: filters.account_code || '',
                    groups: accountGroupsForPopover,
                    onSelectOption: (val) => updateFilter({ account_code: val }),
                },
                {
                    key: 'expense_category',
                    label: 'Expense Group',
                    icon: <Tag className="w-3.5 h-3.5" />,
                    isActive: Boolean(filters.expense_category && filters.expense_category !== 'all'),
                    type: 'options',
                    allLabel: 'All Expense Groups',
                    value: filters.expense_category && filters.expense_category !== 'all' ? filters.expense_category : '',
                    options: [
                        { value: '51', label: '51xx — Pastoral Expenses' },
                        { value: '52', label: '52xx — Operating Expenses' },
                        { value: '53', label: '53xx — Rectory Disbursements' },
                        { value: '54', label: '54xx — Lay Employee-Related' },
                        { value: '55', label: '55xx — Priest-Related' },
                        { value: '56', label: '56xx — Remittances' },
                    ],
                    onSelectOption: (val) => updateFilter({ expense_category: val || 'all' }),
                },
                {
                    key: 'payment_method',
                    label: 'Method',
                    icon: <CreditCard className="w-3.5 h-3.5" />,
                    isActive: Boolean(filters.payment_method && filters.payment_method !== 'all'),
                    type: 'options',
                    allLabel: 'All Payment Methods',
                    value: filters.payment_method && filters.payment_method !== 'all' ? filters.payment_method : '',
                    options: [
                        { value: 'cash', label: 'Cash / Petty Cash' },
                        { value: 'check', label: 'Check' },
                        { value: 'bank_transfer', label: 'Bank / Transfer' },
                        { value: 'gcash_online', label: 'GCash / Online' },
                    ],
                    onSelectOption: (val) =>
                        updateFilter({
                            payment_method: (val || 'all') as AnalyticsFiltersState['payment_method'],
                        }),
                },
                {
                    key: 'tx_status',
                    label: 'Status',
                    icon: <Layers className="w-3.5 h-3.5" />,
                    isActive: Boolean(filters.tx_status && filters.tx_status !== 'all'),
                    type: 'options',
                    allLabel: 'All Statuses',
                    value: filters.tx_status && filters.tx_status !== 'all' ? filters.tx_status : '',
                    options: [
                        { value: 'posted', label: 'Posted' },
                        { value: 'pending', label: 'Pending' },
                        { value: 'voided', label: 'Voided' },
                        { value: 'cancelled', label: 'Cancelled' },
                    ],
                    onSelectOption: (val) =>
                        updateFilter({
                            tx_status: (val || 'all') as AnalyticsFiltersState['tx_status'],
                        }),
                },
                {
                    key: 'encoded_by',
                    label: 'Encoded By',
                    icon: <User className="w-3.5 h-3.5" />,
                    isActive: Boolean(filters.encoded_by),
                    type: 'options',
                    allLabel: 'All Staff Encoders',
                    allCount: encodersList.length,
                    value: filters.encoded_by ? String(filters.encoded_by) : '',
                    options: encodersList.map((e) => ({ value: String(e.id), label: e.name })),
                    onSelectOption: (val) => updateFilter({ encoded_by: val ? Number(val) : null }),
                },
                {
                    key: 'amount',
                    label: 'Amount',
                    icon: <Coins className="w-3.5 h-3.5" />,
                    isActive:
                        (filters.amount_min !== null && filters.amount_min !== undefined) ||
                        (filters.amount_max !== null && filters.amount_max !== undefined),
                    type: 'custom',
                    renderCustom: (closePopover) => (
                        <div className="space-y-3">
                            <div className="text-xs font-bold text-slate-800">Transaction Amount Range (₱)</div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Min (₱)</label>
                                    <input
                                        type="number"
                                        min="0"
                                        placeholder="0"
                                        value={amountMinInput}
                                        onChange={(e) => setAmountMinInput(e.target.value)}
                                        className="w-full rounded-xl border-slate-300 text-xs py-1.5"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Max (₱)</label>
                                    <input
                                        type="number"
                                        min="0"
                                        placeholder="Any"
                                        value={amountMaxInput}
                                        onChange={(e) => setAmountMaxInput(e.target.value)}
                                        className="w-full rounded-xl border-slate-300 text-xs py-1.5"
                                    />
                                </div>
                            </div>
                            <div className="flex items-center justify-between">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setAmountMinInput('');
                                        setAmountMaxInput('');
                                        updateFilter({ amount_min: null, amount_max: null });
                                    }}
                                    className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                                >
                                    Clear
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        updateFilter({
                                            amount_min: amountMinInput !== '' ? Number(amountMinInput) : null,
                                            amount_max: amountMaxInput !== '' ? Number(amountMaxInput) : null,
                                        });
                                        closePopover();
                                    }}
                                    className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
                                >
                                    Apply
                                </button>
                            </div>
                        </div>
                    ),
                }
            );
        }

        return categories;
    }, [
        filters,
        activeTab,
        isArchdioceseWide,
        vicariates,
        parishes,
        clergyList,
        encodersList,
        availableYears,
        selectedMonthNum,
        filteredAccountsForSelect,
        accountGroupsForPopover,
        amountMinInput,
        amountMaxInput,
    ]);

    const activeFilterCount = useMemo(
        () => filterPopoverCategories.filter((c) => c.isActive).length,
        [filterPopoverCategories]
    );

    return (
        <div>
            {/* ============================================================== */}
            {/* SLIM TOP CONTROL STRIP: TABS + UNIFIED TWO-PANE FILTER POPOVER */}
            {/* ============================================================== */}
            <div className="mb-5 bg-white rounded-2xl border border-slate-200 px-4 py-3 shadow-xs space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    {/* Left: Tab Switcher + Vertical Divider + Filters Popover Button */}
                    <div className="flex flex-wrap items-center gap-3">
                        <nav className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200/80">
                            <button
                                type="button"
                                onClick={() => setActiveTab('sacraments')}
                                className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                                    activeTab === 'sacraments'
                                        ? 'bg-white text-slate-900 shadow-2xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Sacraments &amp; Forecasting
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab('finance')}
                                className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                                    activeTab === 'finance'
                                        ? 'bg-white text-slate-900 shadow-2xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Finance &amp; Account Codes
                            </button>
                        </nav>

                        <span className="hidden sm:inline-block h-6 w-px bg-slate-200" />

                        <FilterPopover
                            label="Filters"
                            categories={filterPopoverCategories}
                            activeCount={activeFilterCount}
                            onResetAll={resetAllFilters}
                            align="left"
                        />
                    </div>

                    {/* Right: Concise Active Window, Scope Readout & Export Report Menu */}
                    <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
                        <span>
                            <strong className="text-slate-800">{activeFilterDescription}</strong>
                            {sacraments.comparison && (
                                <span className="ml-1.5 text-sky-700 font-semibold">
                                    · vs {sacraments.comparison.window.from} – {sacraments.comparison.window.to}
                                </span>
                            )}
                        </span>
                        <span className="text-slate-300">|</span>
                        <span className="font-semibold text-slate-700">
                            {isArchdioceseWide
                                ? filters.parish_id
                                    ? parishes.find((p) => p.id === filters.parish_id)?.name || 'Specific Parish'
                                    : filters.vicariate_id
                                      ? `${vicariates.find((v) => v.id === filters.vicariate_id)?.name || 'Vicariate'} (All)`
                                      : 'All Parishes'
                                : userHomeParish?.name || 'Your Parish'}
                        </span>

                        <div className="relative" ref={exportMenuRef}>
                            <button
                                type="button"
                                onClick={() => setShowExportMenu((v) => !v)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0b1727] hover:bg-slate-800 text-amber-400 text-xs font-bold shadow-2xs transition cursor-pointer"
                            >
                                <Download className="w-3.5 h-3.5" />
                                <span>Export Report</span>
                                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showExportMenu ? 'rotate-180' : ''}`} />
                            </button>

                            {showExportMenu && (
                                <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-slate-200 shadow-2xl p-2 z-50 space-y-1 text-xs">
                                    <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                        Printable / PDF Report
                                    </div>
                                    <a
                                        href={buildExportUrl('/analytics/report', 'all')}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => setShowExportMenu(false)}
                                        className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-semibold"
                                    >
                                        <Printer className="w-3.5 h-3.5 text-sky-600" />
                                        <span>Full Analytics Report (Print / PDF)</span>
                                    </a>
                                    <a
                                        href={buildExportUrl('/analytics/report', activeTab)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => setShowExportMenu(false)}
                                        className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-semibold"
                                    >
                                        <Printer className="w-3.5 h-3.5 text-amber-600" />
                                        <span>
                                            {activeTab === 'sacraments' ? 'Sacraments Only' : 'Finance Only'} (Print / PDF)
                                        </span>
                                    </a>

                                    <div className="border-t border-slate-100 my-1" />

                                    <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                        Excel / Spreadsheet (CSV)
                                    </div>
                                    <a
                                        href={buildExportUrl('/analytics/export/csv', 'all')}
                                        onClick={() => setShowExportMenu(false)}
                                        className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-700 hover:bg-emerald-50 hover:text-emerald-900 font-semibold"
                                    >
                                        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                                        <span>Download Full Report (.csv)</span>
                                    </a>
                                    <a
                                        href={buildExportUrl('/analytics/export/csv', activeTab)}
                                        onClick={() => setShowExportMenu(false)}
                                        className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-700 hover:bg-emerald-50 hover:text-emerald-900 font-semibold"
                                    >
                                        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                                        <span>
                                            Download {activeTab === 'sacraments' ? 'Sacraments' : 'Finance'} (.csv)
                                        </span>
                                    </a>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Active Filter Pills (compact & removable) */}
                {activeFilterCount > 0 && (
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mr-1">Active:</span>
                        {filters.period !== 'all' && (
                            <button
                                type="button"
                                onClick={() => updateFilter({ period: 'all' })}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-900 border border-sky-200 cursor-pointer"
                            >
                                <span>{activeFilterDescription}</span>
                                <X className="w-3 h-3" />
                            </button>
                        )}
                        {isArchdioceseWide && filters.vicariate_id && (
                            <button
                                type="button"
                                onClick={() => updateFilter({ vicariate_id: null, parish_id: null })}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-900 border border-sky-200 cursor-pointer"
                            >
                                <span>
                                    Vicariate: {vicariates.find((v) => v.id === filters.vicariate_id)?.name || filters.vicariate_id}
                                </span>
                                <X className="w-3 h-3" />
                            </button>
                        )}
                        {isArchdioceseWide && filters.parish_id && (
                            <button
                                type="button"
                                onClick={() => updateFilter({ parish_id: null })}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-900 border border-sky-200 cursor-pointer"
                            >
                                <span>
                                    Parish: {parishes.find((p) => p.id === filters.parish_id)?.name || filters.parish_id}
                                </span>
                                <X className="w-3 h-3" />
                            </button>
                        )}
                        {filters.compare && filters.compare !== 'none' && (
                            <button
                                type="button"
                                onClick={() => updateFilter({ compare: 'none' })}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-900 border border-sky-200 cursor-pointer"
                            >
                                <span>Compare: {filters.compare === 'previous_period' ? 'Prev Period' : 'Last Year'}</span>
                                <X className="w-3 h-3" />
                            </button>
                        )}
                        {filters.sacrament_type && filters.sacrament_type !== 'all' && (
                            <button
                                type="button"
                                onClick={() => updateFilter({ sacrament_type: 'all' })}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-900 border border-sky-200 cursor-pointer capitalize"
                            >
                                <span>Sacrament: {filters.sacrament_type}</span>
                                <X className="w-3 h-3" />
                            </button>
                        )}
                        {filters.sacrament_status && filters.sacrament_status !== 'all' && (
                            <button
                                type="button"
                                onClick={() => updateFilter({ sacrament_status: 'all' })}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-900 border border-sky-200 cursor-pointer capitalize"
                            >
                                <span>Status: {filters.sacrament_status}</span>
                                <X className="w-3 h-3" />
                            </button>
                        )}
                        {filters.clergy_id && (
                            <button
                                type="button"
                                onClick={() => updateFilter({ clergy_id: null })}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-900 border border-sky-200 cursor-pointer"
                            >
                                <span>
                                    Clergy: {clergyList.find((c) => c.id === filters.clergy_id)?.name || filters.clergy_id}
                                </span>
                                <X className="w-3 h-3" />
                            </button>
                        )}
                        {filters.tx_type && filters.tx_type !== 'all' && (
                            <button
                                type="button"
                                onClick={() => updateFilter({ tx_type: 'all' })}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-900 border border-sky-200 cursor-pointer"
                            >
                                <span>Flow: {filters.tx_type === 'receipt' ? 'Cash In' : 'Cash Out'}</span>
                                <X className="w-3 h-3" />
                            </button>
                        )}
                        {filters.account_category && filters.account_category !== 'all' && (
                            <button
                                type="button"
                                onClick={() => updateFilter({ account_category: 'all', account_code: '' })}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-900 border border-sky-200 cursor-pointer capitalize"
                            >
                                <span>Category: {filters.account_category}</span>
                                <X className="w-3 h-3" />
                            </button>
                        )}
                        {filters.account_code && (
                            <button
                                type="button"
                                onClick={() => updateFilter({ account_code: '' })}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-900 border border-sky-200 cursor-pointer"
                            >
                                <span>Account: {filters.account_code}</span>
                                <X className="w-3 h-3" />
                            </button>
                        )}
                        {filters.expense_category && filters.expense_category !== 'all' && (
                            <button
                                type="button"
                                onClick={() => updateFilter({ expense_category: 'all' })}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-900 border border-sky-200 cursor-pointer"
                            >
                                <span>Expense: {filters.expense_category}xx</span>
                                <X className="w-3 h-3" />
                            </button>
                        )}
                        {filters.payment_method && filters.payment_method !== 'all' && (
                            <button
                                type="button"
                                onClick={() => updateFilter({ payment_method: 'all' })}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-900 border border-sky-200 cursor-pointer"
                            >
                                <span>Method: {filters.payment_method}</span>
                                <X className="w-3 h-3" />
                            </button>
                        )}
                        {filters.tx_status && filters.tx_status !== 'all' && (
                            <button
                                type="button"
                                onClick={() => updateFilter({ tx_status: 'all' })}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-900 border border-sky-200 cursor-pointer capitalize"
                            >
                                <span>Status: {filters.tx_status}</span>
                                <X className="w-3 h-3" />
                            </button>
                        )}
                        {filters.encoded_by && (
                            <button
                                type="button"
                                onClick={() => updateFilter({ encoded_by: null })}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-900 border border-sky-200 cursor-pointer"
                            >
                                <span>
                                    Encoder: {encodersList.find((e) => e.id === filters.encoded_by)?.name || filters.encoded_by}
                                </span>
                                <X className="w-3 h-3" />
                            </button>
                        )}
                        {((filters.amount_min !== null && filters.amount_min !== undefined) ||
                            (filters.amount_max !== null && filters.amount_max !== undefined)) && (
                            <button
                                type="button"
                                onClick={() => {
                                    setAmountMinInput('');
                                    setAmountMaxInput('');
                                    updateFilter({ amount_min: null, amount_max: null });
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-900 border border-sky-200 cursor-pointer"
                            >
                                <span>
                                    Amount: ₱{filters.amount_min ?? 0} – {filters.amount_max ?? '∞'}
                                </span>
                                <X className="w-3 h-3" />
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={resetAllFilters}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer ml-auto"
                        >
                            <RotateCcw className="w-3 h-3" />
                            <span>Reset all</span>
                        </button>
                    </div>
                )}

                {filters.compare && filters.compare !== 'none' && filters.period === 'all' && (
                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                        Pick a specific Date &amp; Period inside Filters (e.g., This Month, This Quarter, or Custom Range) to view period comparisons.
                    </p>
                )}
            </div>

            {/* All-Parishes Comparison Highlights stays cleanly below the top control strip */}
            {/* ============================================================== */}
            {isArchdioceseWide && !filters.parish_id && allParishesComparison?.highlights && (
                <section className="mb-6 bg-[#0b1727] text-white rounded-2xl p-5 sm:p-6 border border-slate-800 shadow-lg space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <Building2 className="w-5 h-5 text-amber-400" />
                            <div>
                                <h2 className="text-base font-serif font-bold text-white">
                                    All-Parishes Comparison Highlights
                                </h2>
                                <p className="text-xs text-slate-300">
                                    Cross-parish standings within the selected window &amp; vicariate scope.
                                </p>
                            </div>
                        </div>

                        {allParishesComparison.rows.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setShowParishTable((v) => !v)}
                                className="px-3.5 py-1.5 text-xs font-semibold rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-amber-300 transition cursor-pointer"
                            >
                                {showParishTable ? 'Hide Parish Table' : `Compare All ${allParishesComparison.rows.length} Parishes`}
                            </button>
                        )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                        <div className="rounded-xl bg-white/[0.06] border border-white/10 p-4">
                            <div className="flex items-center justify-between text-xs text-emerald-300 font-bold uppercase">
                                <span>Highest Income</span>
                                <TrendingUp className="w-4 h-4" />
                            </div>
                            <p className="mt-1.5 text-sm font-bold text-white truncate">
                                {allParishesComparison.highlights.highest_income?.parish_name || '—'}
                            </p>
                            <p className="mt-1 text-lg font-extrabold text-emerald-400">
                                {formatPeso(allParishesComparison.highlights.highest_income?.income ?? 0)}
                            </p>
                        </div>

                        <div className="rounded-xl bg-white/[0.06] border border-white/10 p-4">
                            <div className="flex items-center justify-between text-xs text-rose-300 font-bold uppercase">
                                <span>Highest Expenses</span>
                                <TrendingDown className="w-4 h-4" />
                            </div>
                            <p className="mt-1.5 text-sm font-bold text-white truncate">
                                {allParishesComparison.highlights.highest_expenses?.parish_name || '—'}
                            </p>
                            <p className="mt-1 text-lg font-extrabold text-rose-400">
                                {formatPeso(allParishesComparison.highlights.highest_expenses?.expenses ?? 0)}
                            </p>
                        </div>

                        <div className="rounded-xl bg-white/[0.06] border border-white/10 p-4">
                            <div className="flex items-center justify-between text-xs text-amber-300 font-bold uppercase">
                                <span>
                                    {(allParishesComparison.highlights.biggest_deficit?.net ?? 0) < 0
                                        ? 'Biggest Deficit'
                                        : 'Lowest Net Standing'}
                                </span>
                                <ArrowDownRight className="w-4 h-4" />
                            </div>
                            <p className="mt-1.5 text-sm font-bold text-white truncate">
                                {allParishesComparison.highlights.biggest_deficit?.parish_name || '—'}
                            </p>
                            <p
                                className={`mt-1 text-lg font-extrabold ${
                                    (allParishesComparison.highlights.biggest_deficit?.net ?? 0) < 0
                                        ? 'text-rose-400'
                                        : 'text-amber-300'
                                }`}
                            >
                                {formatPeso(allParishesComparison.highlights.biggest_deficit?.net ?? 0)}
                            </p>
                        </div>

                        <div className="rounded-xl bg-white/[0.06] border border-white/10 p-4">
                            <div className="flex items-center justify-between text-xs text-sky-300 font-bold uppercase">
                                <span>Most Sacraments</span>
                                <Trophy className="w-4 h-4" />
                            </div>
                            <p className="mt-1.5 text-sm font-bold text-white truncate">
                                {allParishesComparison.highlights.most_sacraments?.parish_name || '—'}
                            </p>
                            <p className="mt-1 text-lg font-extrabold text-sky-300">
                                {allParishesComparison.highlights.most_sacraments?.sacraments_count ?? 0} total
                            </p>
                        </div>
                    </div>

                    {showParishTable && allParishesComparison.rows.length > 0 && (
                        <div className="overflow-x-auto rounded-xl border border-white/10 bg-white/[0.03]">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-white/10 text-slate-300 uppercase">
                                    <tr>
                                        <th className="px-4 py-2.5">Parish</th>
                                        <th className="px-4 py-2.5 text-right">Income</th>
                                        <th className="px-4 py-2.5 text-right">Expenses</th>
                                        <th className="px-4 py-2.5 text-right">Net Standing</th>
                                        <th className="px-4 py-2.5 text-right">Sacraments</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/10">
                                    {allParishesComparison.rows.map((row) => (
                                        <tr key={row.parish_id} className="hover:bg-white/[0.04]">
                                            <td className="px-4 py-2.5 font-semibold text-white">{row.parish_name}</td>
                                            <td className="px-4 py-2.5 text-right text-emerald-300 font-mono">
                                                {formatPeso(row.income)}
                                            </td>
                                            <td className="px-4 py-2.5 text-right text-rose-300 font-mono">
                                                {formatPeso(row.expenses)}
                                            </td>
                                            <td
                                                className={`px-4 py-2.5 text-right font-mono font-bold ${
                                                    row.net >= 0 ? 'text-emerald-300' : 'text-rose-400'
                                                }`}
                                            >
                                                {formatPeso(row.net)}
                                            </td>
                                            <td className="px-4 py-2.5 text-right text-sky-300 font-bold">
                                                {row.sacraments_count}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            )}

            {/* ============================================================== */}
            {/* TAB 1: SACRAMENTS & FORECASTING                                */}
            {/* ============================================================== */}
            {activeTab === 'sacraments' && (
                <div className="space-y-8">
                    {/* Key Operational Insights (Top Placement) */}
                    {sacraments.prescriptive.length > 0 && (
                        <section>
                            <div className="mb-3">
                                <h2 className="text-lg font-bold text-slate-900">Key Operational Insights</h2>
                                <p className="text-sm text-slate-500">
                                    Immediate priorities derived from current booking volume, sacrament mix, and certificate queues.
                                </p>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {sacraments.prescriptive.map((rec, index) => {
                                    const priorityBadge =
                                        rec.priority === 'high'
                                            ? 'bg-rose-100 text-rose-800 border-rose-200'
                                            : rec.priority === 'medium'
                                              ? 'bg-amber-100 text-amber-800 border-amber-200'
                                              : 'bg-emerald-100 text-emerald-800 border-emerald-200';

                                    return (
                                        <div
                                            key={index}
                                            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:border-amber-300 transition-colors"
                                        >
                                            <span
                                                className={`inline-block px-2.5 py-0.5 text-[11px] font-bold uppercase rounded-full border ${priorityBadge}`}
                                            >
                                                {rec.priority} Priority
                                            </span>
                                            <h3 className="mt-2 text-sm font-bold text-slate-900">{rec.title}</h3>
                                            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{rec.insight}</p>
                                            <p className="text-xs font-semibold text-amber-700 mt-2">Action: {rec.action}</p>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    )}

                    {/* Certificate Requests */}
                    <section>
                        <div className="mb-4">
                            <h2 className="text-lg font-bold text-slate-900">
                                Certificate Requests (Baptism &amp; Confirmation)
                            </h2>
                            <p className="text-sm text-slate-500">
                                Tracks requested copies of Baptism and Confirmation certificates in the selected time window.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="bg-white rounded-2xl border border-amber-200 p-6 shadow-sm">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <span className="inline-block px-2.5 py-1 text-xs font-semibold rounded-full bg-amber-100 text-amber-800">
                                            Pending Queue
                                        </span>
                                        <h3 className="mt-2 text-base font-bold text-slate-800">
                                            Total Pending Certificate Requests
                                        </h3>
                                        <p className="text-xs text-slate-500 mt-1">
                                            Requests awaiting record verification, printing, or priest signature.
                                        </p>
                                        <ComparisonBadge
                                            delta={sacraments.comparison?.metrics.pending_certificates}
                                            label={sacraments.comparison?.label}
                                            inverseGood
                                        />
                                    </div>
                                    <span className="text-3xl font-extrabold text-amber-600">
                                        {sacraments.certificates.pending.total}
                                    </span>
                                </div>

                                <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 gap-3">
                                    <div className="bg-slate-50 rounded-xl p-3">
                                        <p className="text-xs text-slate-500">Baptism</p>
                                        <p className="text-xl font-bold text-slate-900">
                                            {sacraments.certificates.pending.baptism}
                                        </p>
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-3">
                                        <p className="text-xs text-slate-500">Confirmation</p>
                                        <p className="text-xl font-bold text-slate-900">
                                            {sacraments.certificates.pending.confirmation}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-white rounded-2xl border border-emerald-200 p-6 shadow-sm">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <span className="inline-block px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-800">
                                            Completed &amp; Released
                                        </span>
                                        <h3 className="mt-2 text-base font-bold text-slate-800">
                                            Total Certificates Processed
                                        </h3>
                                        <p className="text-xs text-slate-500 mt-1">
                                            Official certificates verified, printed, signed, and released.
                                        </p>
                                        <ComparisonBadge
                                            delta={sacraments.comparison?.metrics.processed_certificates}
                                            label={sacraments.comparison?.label}
                                        />
                                    </div>
                                    <span className="text-3xl font-extrabold text-emerald-600">
                                        {sacraments.certificates.processed.total}
                                    </span>
                                </div>

                                <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 gap-3">
                                    <div className="bg-slate-50 rounded-xl p-3">
                                        <p className="text-xs text-slate-500">Baptism</p>
                                        <p className="text-xl font-bold text-slate-900">
                                            {sacraments.certificates.processed.baptism}
                                        </p>
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-3">
                                        <p className="text-xs text-slate-500">Confirmation</p>
                                        <p className="text-xl font-bold text-slate-900">
                                            {sacraments.certificates.processed.confirmation}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Sacrament Appointments */}
                    <section>
                        <div className="mb-4">
                            <h2 className="text-lg font-bold text-slate-900">Sacrament Appointments by Type</h2>
                            <p className="text-sm text-slate-500">
                                Organizes bookings and completed celebrations across Baptism, Confirmation, Marriage, Funeral, and other services.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <span className="inline-block px-2.5 py-1 text-xs font-semibold rounded-full bg-amber-100 text-amber-800">
                                            Upcoming Schedule
                                        </span>
                                        <h3 className="mt-2 text-base font-bold text-slate-800">
                                            Total Pending Sacrament Appointments
                                        </h3>
                                        <p className="text-xs text-slate-500 mt-1">
                                            Scheduled sacraments awaiting celebration or final canonical requirements.
                                        </p>
                                        <ComparisonBadge
                                            delta={sacraments.comparison?.metrics.pending_appointments}
                                            label={sacraments.comparison?.label}
                                        />
                                    </div>
                                    <span className="text-3xl font-extrabold text-amber-600">
                                        {sacraments.appointments.pending.total}
                                    </span>
                                </div>

                                <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-3 sm:grid-cols-5 gap-2 text-center">
                                    <div className="bg-slate-50 rounded-xl p-2.5">
                                        <p className="text-[11px] text-slate-500">Baptism</p>
                                        <p className="text-lg font-bold text-slate-900">{sacraments.appointments.pending.baptism}</p>
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-2.5">
                                        <p className="text-[11px] text-slate-500">Confirmation</p>
                                        <p className="text-lg font-bold text-slate-900">{sacraments.appointments.pending.confirmation}</p>
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-2.5">
                                        <p className="text-[11px] text-slate-500">Marriage</p>
                                        <p className="text-lg font-bold text-slate-900">{sacraments.appointments.pending.marriage}</p>
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-2.5">
                                        <p className="text-[11px] text-slate-500">Funeral</p>
                                        <p className="text-lg font-bold text-slate-900">{sacraments.appointments.pending.funeral}</p>
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-2.5">
                                        <p className="text-[11px] text-slate-500">Others</p>
                                        <p className="text-lg font-bold text-slate-900">{sacraments.appointments.pending.others}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <span className="inline-block px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-800">
                                            Celebrated &amp; Recorded
                                        </span>
                                        <h3 className="mt-2 text-base font-bold text-slate-800">
                                            Total Sacraments Completed
                                        </h3>
                                        <p className="text-xs text-slate-500 mt-1">
                                            Sacraments already celebrated and recorded in parish registers.
                                        </p>
                                        <ComparisonBadge
                                            delta={sacraments.comparison?.metrics.completed_sacraments}
                                            label={sacraments.comparison?.label}
                                        />
                                    </div>
                                    <span className="text-3xl font-extrabold text-emerald-600">
                                        {sacraments.appointments.completed.total}
                                    </span>
                                </div>

                                <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-3 sm:grid-cols-5 gap-2 text-center">
                                    <div className="bg-slate-50 rounded-xl p-2.5">
                                        <p className="text-[11px] text-slate-500">Baptism</p>
                                        <p className="text-lg font-bold text-slate-900">{sacraments.appointments.completed.baptism}</p>
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-2.5">
                                        <p className="text-[11px] text-slate-500">Confirmation</p>
                                        <p className="text-lg font-bold text-slate-900">{sacraments.appointments.completed.confirmation}</p>
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-2.5">
                                        <p className="text-[11px] text-slate-500">Marriage</p>
                                        <p className="text-lg font-bold text-slate-900">{sacraments.appointments.completed.marriage}</p>
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-2.5">
                                        <p className="text-[11px] text-slate-500">Funeral</p>
                                        <p className="text-lg font-bold text-slate-900">{sacraments.appointments.completed.funeral}</p>
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-2.5">
                                        <p className="text-[11px] text-slate-500">Others</p>
                                        <p className="text-lg font-bold text-slate-900">{sacraments.appointments.completed.others}</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Horizontal Stacked Bar Chart with Sort Toggle */}
                        <div className="mt-6 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">
                                        Pending vs. Completed Sacraments by Type
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        Pending bookings appear on the left and completed celebrations on the right.
                                    </p>
                                </div>

                                <div className="inline-flex rounded-full bg-slate-100 p-1 border border-slate-200 self-start">
                                    <button
                                        type="button"
                                        onClick={() => updateFilter({ sacrament_sort: 'total_desc' })}
                                        className={`px-3 py-1 text-xs font-semibold rounded-full transition cursor-pointer ${
                                            sacramentSortMode === 'total_desc'
                                                ? 'bg-[#0b1727] text-amber-400 shadow-2xs'
                                                : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                    >
                                        Total (Highest First)
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => updateFilter({ sacrament_sort: 'fixed' })}
                                        className={`px-3 py-1 text-xs font-semibold rounded-full transition cursor-pointer ${
                                            sacramentSortMode === 'fixed'
                                                ? 'bg-[#0b1727] text-amber-400 shadow-2xs'
                                                : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                    >
                                        Fixed Order (Baptism → Funeral)
                                    </button>
                                </div>
                            </div>

                            {activeSacramentChartData.length === 0 ? (
                                <p className="py-6 text-sm text-slate-500 italic">
                                    No sacrament appointments or completed records exist for the selected filter yet. Categories will appear automatically once data is recorded.
                                </p>
                            ) : (
                                <div
                                    className="w-full"
                                    style={{ height: `${Math.max(170, activeSacramentChartData.length * 52 + 44)}px` }}
                                >
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart
                                            data={activeSacramentChartData}
                                            layout="vertical"
                                            margin={{ top: 4, right: 24, left: 12, bottom: 4 }}
                                            barSize={24}
                                        >
                                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                                            <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                                            <YAxis
                                                type="category"
                                                dataKey="type"
                                                width={100}
                                                tick={{ fontSize: 12, fill: '#0f172a', fontWeight: 600 }}
                                            />
                                            <Tooltip />
                                            <Legend itemSorter={null} />
                                            <Bar dataKey="Pending" stackId="sacraments" fill="#f59e0b" radius={[4, 0, 0, 4]} />
                                            <Bar dataKey="Completed" stackId="sacraments" fill="#10b981" radius={[0, 4, 4, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            )}

                            {activeSacramentChartData.length > 0 && emptySacramentCategories.length > 0 && (
                                <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500">
                                    No records yet for:{' '}
                                    <span className="font-semibold text-slate-700">{emptySacramentCategories.join(', ')}</span>.
                                    These categories will display automatically once records exist.
                                </p>
                            )}
                        </div>
                    </section>

                    {/* Historical & Predictive Forecasting (Bottom Placement) */}
                    <section>
                        <div className="mb-4">
                            <h2 className="text-lg font-bold text-slate-900">
                                Canonical Trends &amp; 3-Month Predictive Forecast
                            </h2>
                            <p className="text-sm text-slate-500">
                                Analyzes inscribed canonical records and projects demand for the next 3 months using linear regression.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                                <p className="text-xs font-semibold text-slate-500 uppercase">Total Canonical Records</p>
                                <p className="mt-1 text-2xl font-extrabold text-slate-900">
                                    {sacraments.descriptive.summary.total_records}
                                </p>
                                <p className="text-xs text-slate-500 mt-1">Inscribed records in registry books.</p>
                                <ComparisonBadge
                                    delta={sacraments.comparison?.metrics.total_records}
                                    label={sacraments.comparison?.label}
                                />
                            </div>
                            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                                <p className="text-xs font-semibold text-slate-500 uppercase">Monthly Average (Mean)</p>
                                <p className="mt-1 text-2xl font-extrabold text-slate-900">
                                    {sacraments.descriptive.summary.monthly_average} / mo
                                </p>
                                <p className="text-xs text-slate-500 mt-1">Average records per monthly period.</p>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                            <h3 className="text-base font-bold text-slate-900">
                                Historical Volume &amp; 6-Month Forecast
                            </h3>
                            <p className="text-xs text-slate-500 mb-4">
                                Solid navy line shows actual historical records grouped by sacrament date; dashed gold line shows linear regression projections when at least 6 months of data exist.
                            </p>
                            {!hasForecast && (
                                <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
                                    <span className="font-bold">
                                        {sacraments.predictive?.message || 'Not enough data to forecast yet.'}
                                    </span>{' '}
                                    At least {sacraments.predictive?.minimum_months_required ?? 6} months of historical records are required to generate projections (currently{' '}
                                    {sacraments.predictive?.months_with_data ?? 0} month(s) with data).
                                </div>
                            )}
                            <div className="h-72 sm:h-80 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={timelineData} margin={{ top: 10, right: 20, left: -10, bottom: 5 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                        <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                                        <Tooltip
                                            contentStyle={{
                                                backgroundColor: '#0f172a',
                                                borderRadius: '12px',
                                                border: '1px solid #334155',
                                                color: '#ffffff',
                                                fontSize: '12px',
                                            }}
                                            itemStyle={{ color: '#ffffff' }}
                                        />
                                        <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                                        <Line
                                            type="monotone"
                                            dataKey="actual"
                                            name="Historical Records"
                                            stroke="#0f172a"
                                            strokeWidth={2.5}
                                            dot={{ r: 4, fill: '#0f172a' }}
                                            activeDot={{ r: 6 }}
                                            connectNulls={false}
                                        />
                                        {hasForecast && (
                                            <Line
                                                type="monotone"
                                                dataKey="predicted"
                                                name="Projected Forecast"
                                                stroke="#d97706"
                                                strokeWidth={2.5}
                                                strokeDasharray="5 5"
                                                dot={{ r: 4, fill: '#d97706' }}
                                                activeDot={{ r: 6 }}
                                                connectNulls={false}
                                            />
                                        )}
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </section>
                </div>
            )}

            {/* ============================================================== */}
            {/* TAB 2: FINANCE & ACCOUNT CODES                                 */}
            {/* ============================================================== */}
            {activeTab === 'finance' && (
                <div className="space-y-8">
                    {/* Concise Grouping & Sort Controls for Finance Charts/Lists */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Group By:</span>
                            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200/80">
                                {(
                                    [
                                        { value: 'month', label: 'Month' },
                                        { value: 'quarter', label: 'Quarter' },
                                        { value: 'account_code', label: 'Account' },
                                        { value: 'parish', label: 'Parish' },
                                    ] as const
                                ).map((g) => (
                                    <button
                                        key={g.value}
                                        type="button"
                                        onClick={() => updateFilter({ group_by: g.value })}
                                        className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer ${
                                            (filters.group_by ?? 'month') === g.value
                                                ? 'bg-[#0b1727] text-amber-400 shadow-2xs'
                                                : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                    >
                                        {g.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <select
                            aria-label="Sort breakdowns"
                            value={filters.finance_sort ?? 'amount_desc'}
                            onChange={(e) =>
                                updateFilter({
                                    finance_sort: e.target.value as AnalyticsFiltersState['finance_sort'],
                                })
                            }
                            className="rounded-xl border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:border-amber-600 focus:ring-amber-600 py-1.5 px-3"
                        >
                            <option value="amount_desc">Sort: Highest Amount</option>
                            <option value="account_code">Sort: Account Code</option>
                            <option value="name_asc">Sort: Name (A–Z)</option>
                        </select>
                    </div>

                    {/* Finance Summary Cards */}
                    <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="bg-white rounded-2xl border border-emerald-200 p-6 shadow-sm">
                            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                                Total Cash In (Incoming Funds)
                            </p>
                            <p className="mt-2 text-3xl font-extrabold text-emerald-600">
                                {formatPeso(finance.summary.total_cash_in)}
                            </p>
                            <p className="mt-2 text-xs text-slate-500">
                                Total money received from Official Receipts, arancel fees, mass offerings, and donations.
                            </p>
                            <ComparisonBadge
                                delta={finance.comparison?.metrics.total_cash_in}
                                label={finance.comparison?.label}
                            />
                        </div>

                        <div className="bg-white rounded-2xl border border-rose-200 p-6 shadow-sm">
                            <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">
                                Total Cash Out (Outgoing Disbursements)
                            </p>
                            <p className="mt-2 text-3xl font-extrabold text-rose-600">
                                {formatPeso(finance.summary.total_cash_out)}
                            </p>
                            <p className="mt-2 text-xs text-slate-500">
                                Total money disbursed via Check Vouchers for operating expenses and capital acquisitions.
                            </p>
                            <ComparisonBadge
                                delta={finance.comparison?.metrics.total_cash_out}
                                label={finance.comparison?.label}
                                inverseGood
                            />
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                            <div className="flex items-center justify-between">
                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Net Total</p>
                                <span
                                    className={`px-2 py-0.5 text-[11px] font-bold rounded-full ${
                                        finance.summary.is_surplus
                                            ? 'bg-emerald-100 text-emerald-800'
                                            : 'bg-rose-100 text-rose-800'
                                    }`}
                                >
                                    {finance.summary.is_surplus ? 'Surplus (+)' : 'Deficit (-)'}
                                </span>
                            </div>
                            <p className="mt-2 text-3xl font-extrabold text-slate-900">
                                {formatPeso(finance.summary.net_total)}
                            </p>
                            <p className="mt-2 text-xs text-slate-500">
                                Net parish standing calculated by subtracting Total Cash Out from Total Cash In.
                            </p>
                            <ComparisonBadge
                                delta={finance.comparison?.metrics.net_total}
                                label={finance.comparison?.label}
                            />
                        </div>
                    </section>

                    {/* Grouped Cash Flow Visual & Summary Table */}
                    <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
                        <div>
                            <h3 className="text-base font-bold text-slate-900">
                                Cash Flow Grouped by {activeGroupByLabel} (Cash In vs. Cash Out)
                            </h3>
                            <p className="text-xs text-slate-500">
                                Compares incoming receipts (emerald) against outgoing disbursements (rose) grouped by {activeGroupByLabel.toLowerCase()}.
                            </p>
                        </div>

                        {!hasCashflowData ? (
                            <p className="py-6 text-sm text-slate-500 italic">
                                No cash flow transactions match the selected filters yet.
                            </p>
                        ) : (
                            <>
                                <div className="h-64 w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={groupedCashflowRows} barSize={20} barGap={6}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                            <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                                            <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={formatCompactPeso} width={72} />
                                            <Tooltip formatter={(value) => formatPeso(Number(value) || 0)} />
                                            <Legend itemSorter={null} />
                                            <Bar dataKey="cash_in" name="Total Cash In" fill="#10b981" maxBarSize={24} radius={[4, 4, 0, 0]} />
                                            <Bar dataKey="cash_out" name="Total Cash Out" fill="#f43f5e" maxBarSize={24} radius={[4, 4, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>

                                <div className="overflow-x-auto border border-slate-100 rounded-xl">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
                                            <tr>
                                                <th className="px-4 py-2.5">{activeGroupByLabel}</th>
                                                <th className="px-4 py-2.5 text-right">Cash In</th>
                                                <th className="px-4 py-2.5 text-right">Cash Out</th>
                                                <th className="px-4 py-2.5 text-right">Net</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {groupedCashflowRows.map((row) => (
                                                <tr key={row.group_key} className="hover:bg-slate-50/70">
                                                    <td className="px-4 py-2 font-semibold text-slate-800">{row.label}</td>
                                                    <td className="px-4 py-2 text-right font-mono text-emerald-700">
                                                        {formatPeso(row.cash_in)}
                                                    </td>
                                                    <td className="px-4 py-2 text-right font-mono text-rose-700">
                                                        {formatPeso(row.cash_out)}
                                                    </td>
                                                    <td
                                                        className={`px-4 py-2 text-right font-mono font-bold ${
                                                            row.net >= 0 ? 'text-emerald-700' : 'text-rose-700'
                                                        }`}
                                                    >
                                                        {formatPeso(row.net)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </>
                        )}
                    </section>

                    <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <AccountBreakdownCard
                            title="Where Funds Come From (Income Account Codes)"
                            subtitle="Breakdown of incoming collections grouped by Chart of Accounts code."
                            emptyText="No incoming collections match the selected filters."
                            items={activeInflowAccounts}
                            totalAmount={totalInflowBreakdown}
                            seriesName="Cash In"
                            barColor="#10b981"
                            badgeClass="bg-emerald-50 text-emerald-700"
                            progressClass="bg-emerald-500"
                        />

                        <AccountBreakdownCard
                            title="Where Funds Are Spent (Expense Account Codes)"
                            subtitle="Breakdown of parish operating expenses grouped by Chart of Accounts code."
                            emptyText="No operating expense disbursements match the selected filters."
                            items={activeOutflowAccounts}
                            totalAmount={totalOutflowBreakdown}
                            seriesName="Cash Out"
                            barColor="#f43f5e"
                            badgeClass="bg-rose-50 text-rose-700"
                            progressClass="bg-rose-500"
                        />
                    </section>

                    {(finance.asset_outflow_by_account?.length ?? 0) > 0 && (
                        <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                            <h3 className="text-base font-bold text-slate-900">
                                Asset Acquisitions &amp; Non-Expense Disbursements
                            </h3>
                            <p className="text-xs text-slate-500 mb-4">
                                Check voucher disbursements posted to Asset or Liability accounts (such as 1xxx Property &amp; Equipment), separated from Operating Expenses.
                            </p>
                            <div className="divide-y divide-slate-100">
                                {finance.asset_outflow_by_account?.map((item) => (
                                    <div key={item.account_code} className="py-2.5 flex items-center justify-between text-sm">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-sky-50 text-sky-700">
                                                {item.account_code}
                                            </span>
                                            <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                                                {item.account_type || 'asset'}
                                            </span>
                                            <span className="text-slate-700 font-medium">{item.account_name}</span>
                                        </div>
                                        <span className="font-bold text-slate-900">{formatPeso(item.total)}</span>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}
                </div>
            )}
        </div>
    );
}
