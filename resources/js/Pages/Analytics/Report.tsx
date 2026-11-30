import React, { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
    ArrowLeft,
    Building2,
    Download,
    FileSpreadsheet,
    FileText,
    Printer,
} from 'lucide-react';
import {
    AllParishesComparisonData,
    AnalyticsFiltersState,
    AppointmentBreakdown,
    CertBreakdown,
} from '@/Components/AnalyticsWorkspace';

interface SacramentAnalyticsData {
    certificates: {
        pending: CertBreakdown;
        processed: CertBreakdown;
    };
    appointments: {
        pending: AppointmentBreakdown;
        completed: AppointmentBreakdown;
    };
    predictive: {
        eligible: boolean;
        reason?: string | null;
        series: Array<{ month: string; count: number; is_forecast: boolean }>;
    };
}

interface FinanceAnalyticsData {
    summary: {
        total_cash_in: number;
        total_cash_out: number;
        net_total: number;
        is_surplus: boolean;
    };
    grouped_breakdown?: Array<{
        group_key: string;
        label: string;
        cash_in: number;
        cash_out: number;
        net: number;
    }>;
    monthly_cashflow: Array<{
        month: string;
        cash_in: number;
        cash_out: number;
    }>;
    inflow_by_account: Array<{ account_code: string; account_title: string; total: number }>;
    outflow_by_account: Array<{ account_code: string; account_title: string; total: number }>;
}

interface ReportMeta {
    scopeLabel: string;
    periodLabel: string;
    comparisonLabel: string;
    activeFilters: string[];
    section: 'all' | 'sacraments' | 'finance';
    generatedAt: string;
    generatedBy: string;
}

interface ReportPageProps {
    sacraments: SacramentAnalyticsData;
    finance: FinanceAnalyticsData;
    allParishesComparison?: AllParishesComparisonData | null;
    isArchdioceseWide: boolean;
    filters: AnalyticsFiltersState;
    reportMeta: ReportMeta;
}

const formatPeso = (amount: number) =>
    new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
    }).format(amount);

// Standard PDF Helvetica (WinAnsi) does not include the Unicode '₱' glyph, so format with 'PHP ' cleanly.
const formatPdfPeso = (amount: number) => {
    const abs = Math.abs(amount);
    const formatted = abs.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
    return `${amount < 0 ? '-' : ''}PHP ${formatted}`;
};

const safePdfText = (input: string) =>
    String(input || '')
        .replace(/₱/g, 'PHP ')
        .replace(/[^\x20-\x7E]/g, '-');

export default function AnalyticsReport({
    sacraments,
    finance,
    allParishesComparison,
    isArchdioceseWide,
    filters,
    reportMeta,
}: ReportPageProps) {
    const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

    const buildQueryParams = (overrideSection?: string) => {
        const params = new URLSearchParams();
        Object.entries(filters).forEach(([k, v]) => {
            if (v !== null && v !== undefined && v !== '' && v !== 'all' && v !== 'none') {
                params.set(k, String(v));
            }
        });
        params.set('section', overrideSection || reportMeta.section || 'all');
        return params.toString();
    };

    const csvDownloadUrl = useMemo(() => `/analytics/export/csv?${buildQueryParams()}`, [filters, reportMeta.section]);

    const switchSection = (nextSection: 'all' | 'sacraments' | 'finance') => {
        router.get(`/analytics/report?${buildQueryParams(nextSection)}`, {}, { preserveState: false });
    };

    const showSacraments = reportMeta.section === 'all' || reportMeta.section === 'sacraments';
    const showFinance = reportMeta.section === 'all' || reportMeta.section === 'finance';

    const groupedCashflowRows = useMemo(() => {
        if (finance.grouped_breakdown && finance.grouped_breakdown.length > 0) {
            return finance.grouped_breakdown;
        }
        return finance.monthly_cashflow.map((m) => ({
            group_key: m.month,
            label: m.month,
            cash_in: m.cash_in,
            cash_out: m.cash_out,
            net: m.cash_in - m.cash_out,
        }));
    }, [finance.grouped_breakdown, finance.monthly_cashflow]);

    const handleDownloadPdf = async () => {
        setIsGeneratingPdf(true);
        try {
            const pdfDoc = await PDFDocument.create();
            const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
            const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

            const pageWidth = 595.28; // A4
            const pageHeight = 841.89;
            const margin = 42;
            const contentWidth = pageWidth - margin * 2;

            let page = pdfDoc.addPage([pageWidth, pageHeight]);
            let y = pageHeight - margin;

            const ensureSpace = (neededHeight: number) => {
                if (y - neededHeight < margin + 30) {
                    page = pdfDoc.addPage([pageWidth, pageHeight]);
                    y = pageHeight - margin;
                }
            };

            const drawHeading = (text: string) => {
                ensureSpace(28);
                y -= 8;
                page.drawRectangle({
                    x: margin,
                    y: y - 4,
                    width: contentWidth,
                    height: 18,
                    color: rgb(0.96, 0.96, 0.97),
                });
                page.drawText(safePdfText(text), {
                    x: margin + 6,
                    y,
                    size: 10,
                    font: fontBold,
                    color: rgb(0.05, 0.09, 0.16),
                });
                y -= 20;
            };

            const drawKeyValue = (label: string, value: string, boldVal = false) => {
                ensureSpace(16);
                page.drawText(safePdfText(label), {
                    x: margin + 6,
                    y,
                    size: 9,
                    font: fontRegular,
                    color: rgb(0.32, 0.36, 0.42),
                });
                page.drawText(safePdfText(value), {
                    x: margin + 170,
                    y,
                    size: 9,
                    font: boldVal ? fontBold : fontRegular,
                    color: rgb(0.08, 0.1, 0.15),
                });
                y -= 14;
            };

            const drawTableRow = (cols: string[], widths: number[], isHeader = false) => {
                ensureSpace(16);
                if (isHeader) {
                    page.drawLine({
                        start: { x: margin, y: y - 3 },
                        end: { x: pageWidth - margin, y: y - 3 },
                        thickness: 0.75,
                        color: rgb(0.8, 0.82, 0.86),
                    });
                }
                let x = margin + 4;
                cols.forEach((col, i) => {
                    const maxChars = Math.max(8, Math.floor((widths[i] - 6) / 4.8));
                    const txt = safePdfText(col);
                    const clipped = txt.length > maxChars ? `${txt.slice(0, maxChars - 3)}...` : txt;
                    page.drawText(clipped, {
                        x,
                        y,
                        size: 8.5,
                        font: isHeader ? fontBold : fontRegular,
                        color: isHeader ? rgb(0.15, 0.18, 0.25) : rgb(0.2, 0.24, 0.3),
                    });
                    x += widths[i];
                });
                y -= 14;
            };

            // Header Banner
            page.drawRectangle({
                x: margin,
                y: y - 42,
                width: contentWidth,
                height: 50,
                color: rgb(0.043, 0.09, 0.153),
            });
            page.drawText('ARCHDIOCESE OF LIPA - RCAL PIMS', {
                x: margin + 14,
                y: y - 14,
                size: 12,
                font: fontBold,
                color: rgb(0.96, 0.74, 0.22),
            });
            page.drawText('ANALYTICS & GOVERNANCE SUMMARY REPORT', {
                x: margin + 14,
                y: y - 30,
                size: 9.5,
                font: fontRegular,
                color: rgb(0.92, 0.94, 0.96),
            });
            y -= 58;

            drawKeyValue('Jurisdiction Scope:', reportMeta.scopeLabel, true);
            drawKeyValue('Active Time Window:', reportMeta.periodLabel, true);
            drawKeyValue('Period Comparison:', reportMeta.comparisonLabel);
            drawKeyValue(
                'Applied Filters:',
                reportMeta.activeFilters.length > 0 ? reportMeta.activeFilters.join(' | ') : 'None (Default View)'
            );
            drawKeyValue('Generated By / At:', `${reportMeta.generatedBy} on ${reportMeta.generatedAt}`);
            y -= 6;

            if (showSacraments) {
                drawHeading('1. SACRAMENTS & FORECASTING SUMMARY');
                drawTableRow(['Metric / Category', 'Pending', 'Completed', 'Total'], [220, 90, 100, 90], true);
                drawTableRow(
                    [
                        'Certificate Requests',
                        String(sacraments.certificates.pending.total),
                        String(sacraments.certificates.processed.total),
                        String(sacraments.certificates.pending.total + sacraments.certificates.processed.total),
                    ],
                    [220, 90, 100, 90]
                );
                (['baptism', 'confirmation', 'marriage', 'funeral', 'others'] as const).forEach((k) => {
                    const p = sacraments.appointments.pending[k] ?? 0;
                    const c = sacraments.appointments.completed[k] ?? 0;
                    drawTableRow(
                        [k.charAt(0).toUpperCase() + k.slice(1), String(p), String(c), String(p + c)],
                        [220, 90, 100, 90]
                    );
                });
                y -= 6;

                if (sacraments.predictive.eligible && sacraments.predictive.series.length > 0) {
                    drawTableRow(['Baseline & 3-Month Forecast Month', 'Mode', 'Sacraments'], [240, 150, 110], true);
                    sacraments.predictive.series.forEach((pt) => {
                        drawTableRow(
                            [pt.month, pt.is_forecast ? 'Projected Forecast' : 'Historical', String(pt.count)],
                            [240, 150, 110]
                        );
                    });
                    y -= 6;
                } else {
                    drawKeyValue('Demand Forecast:', sacraments.predictive.reason || 'Not enough data to forecast yet.');
                }
            }

            if (showFinance) {
                drawHeading('2. FINANCE & ACCOUNT CODES SUMMARY');
                drawKeyValue('Total Cash In (Receipts):', formatPdfPeso(finance.summary.total_cash_in), true);
                drawKeyValue('Total Cash Out (Disbursements):', formatPdfPeso(finance.summary.total_cash_out), true);
                drawKeyValue('Net Cash Position:', formatPdfPeso(finance.summary.net_total), true);
                y -= 6;

                if (groupedCashflowRows.length > 0) {
                    drawTableRow(
                        [`Group (${filters.group_by || 'month'})`, 'Cash In', 'Cash Out', 'Net'],
                        [180, 110, 110, 110],
                        true
                    );
                    groupedCashflowRows.forEach((r) => {
                        drawTableRow(
                            [r.label, formatPdfPeso(r.cash_in), formatPdfPeso(r.cash_out), formatPdfPeso(r.net)],
                            [180, 110, 110, 110]
                        );
                    });
                    y -= 6;
                }

                if (finance.inflow_by_account.length > 0) {
                    drawTableRow(['Inflow Account', 'Account Title', 'Amount'], [100, 290, 120], true);
                    finance.inflow_by_account.slice(0, 12).forEach((acc) => {
                        drawTableRow([acc.account_code, acc.account_title, formatPdfPeso(acc.total)], [100, 290, 120]);
                    });
                    y -= 6;
                }

                if (finance.outflow_by_account.length > 0) {
                    drawTableRow(['Expense Account', 'Account Title', 'Amount'], [100, 290, 120], true);
                    finance.outflow_by_account.slice(0, 12).forEach((acc) => {
                        drawTableRow([acc.account_code, acc.account_title, formatPdfPeso(acc.total)], [100, 290, 120]);
                    });
                    y -= 6;
                }
            }

            if (isArchdioceseWide && allParishesComparison && allParishesComparison.rows.length > 0) {
                drawHeading('3. ALL-PARISHES COMPARISON');
                drawTableRow(['Parish', 'Income', 'Expenses', 'Net', 'Sacraments'], [185, 95, 95, 95, 45], true);
                allParishesComparison.rows.forEach((p) => {
                    drawTableRow(
                        [
                            p.parish_name,
                            formatPdfPeso(p.income),
                            formatPdfPeso(p.expenses),
                            formatPdfPeso(p.net),
                            String(p.sacraments_count),
                        ],
                        [185, 95, 95, 95, 45]
                    );
                });
            }

            const pdfBytes = await pdfDoc.save();
            const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `rcal-pims-analytics-${reportMeta.section}-${new Date().toISOString().slice(0, 10)}.pdf`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
        } finally {
            setIsGeneratingPdf(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-100 print:bg-white print:min-h-0 text-slate-900 py-6 px-4 sm:px-6 print:p-0">
            <Head title={`Analytics Report — ${reportMeta.scopeLabel}`} />

            {/* Print-Hidden Action Bar */}
            <div className="max-w-[820px] mx-auto mb-5 bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3 print:hidden">
                <div className="flex flex-wrap items-center gap-3">
                    <Link
                        href="/dashboard"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Back to Dashboard</span>
                    </Link>

                    <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                        {(
                            [
                                { value: 'all', label: 'Full Report' },
                                { value: 'sacraments', label: 'Sacraments Only' },
                                { value: 'finance', label: 'Finance Only' },
                            ] as const
                        ).map((opt) => (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => switchSection(opt.value)}
                                className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer ${
                                    reportMeta.section === opt.value
                                        ? 'bg-[#0b1727] text-amber-400 shadow-2xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <a
                        href={csvDownloadUrl}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold transition"
                    >
                        <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                        <span>Download CSV</span>
                    </a>

                    <button
                        type="button"
                        onClick={handleDownloadPdf}
                        disabled={isGeneratingPdf}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-900 text-xs font-bold transition cursor-pointer disabled:opacity-60"
                    >
                        <Download className="w-4 h-4 text-sky-700" />
                        <span>{isGeneratingPdf ? 'Building PDF...' : 'Download PDF'}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0b1727] hover:bg-slate-800 text-amber-400 text-xs font-bold transition cursor-pointer shadow-xs"
                    >
                        <Printer className="w-4 h-4" />
                        <span>Print Report</span>
                    </button>
                </div>
            </div>

            {/* Formal A4 Printable Document Sheet */}
            <div className="report-sheet max-w-[820px] mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-10 print:max-w-none print:w-full print:border-0 print:shadow-none print:rounded-none print:p-0 space-y-6 print:space-y-5">
                {/* Report Header */}
                <header className="report-avoid-break border-b-2 border-[#0b1727] pb-4 space-y-3">
                    <div className="flex flex-col sm:flex-row print:flex-row sm:items-start print:items-start justify-between gap-3">
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-700">
                                Roman Catholic Archdiocese of Lipa &bull; RCAL PIMS
                            </p>
                            <h1 className="text-2xl print:text-xl font-serif font-bold text-[#0b1727] mt-0.5">
                                Archdiocesan Analytics Report
                            </h1>
                        </div>
                        <div className="text-left sm:text-right print:text-right text-[11px] text-slate-600 space-y-0.5 shrink-0">
                            <p className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                                <FileText className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                <span>
                                    {reportMeta.section === 'all'
                                        ? 'Comprehensive Sacraments & Finance Report'
                                        : reportMeta.section === 'sacraments'
                                          ? 'Sacraments & Forecasting Report'
                                          : 'Finance & Account Codes Report'}
                                </span>
                            </p>
                            <p>Generated: {reportMeta.generatedAt}</p>
                            <p>Prepared by: {reportMeta.generatedBy}</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 print:grid-cols-3 gap-3 bg-slate-50 border border-slate-300 rounded-xl print:rounded-md p-3 text-xs">
                        <div>
                            <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-500">
                                Jurisdiction Scope
                            </span>
                            <strong className="text-slate-900 mt-0.5 block">{reportMeta.scopeLabel}</strong>
                        </div>
                        <div>
                            <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-500">
                                Active Period
                            </span>
                            <strong className="text-slate-900 mt-0.5 block">{reportMeta.periodLabel}</strong>
                        </div>
                        <div>
                            <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-500">
                                Comparison Window
                            </span>
                            <strong className="text-slate-900 mt-0.5 block">{reportMeta.comparisonLabel}</strong>
                        </div>
                        {reportMeta.activeFilters.length > 0 && (
                            <div className="sm:col-span-3 print:col-span-3 pt-2 border-t border-slate-200">
                                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500 mr-2">
                                    Filters Applied:
                                </span>
                                <span className="text-slate-800 font-medium">
                                    {reportMeta.activeFilters.join(' • ')}
                                </span>
                            </div>
                        )}
                    </div>
                </header>

                {/* SECTION 1: SACRAMENTS & FORECASTING */}
                {showSacraments && (
                    <section className="space-y-4">
                        <h2 className="report-section-title text-base font-serif font-bold text-[#0b1727] border-l-4 border-amber-500 pl-3">
                            1. Sacraments &amp; Demand Forecasting
                        </h2>

                        <div className="report-avoid-break grid grid-cols-2 sm:grid-cols-4 print:grid-cols-4 gap-2.5">
                            <div className="rounded-lg border border-slate-300 p-3 print:p-2.5 bg-slate-50/70">
                                <p className="text-[10px] font-bold uppercase text-slate-500">Pending Certificates</p>
                                <p className="text-xl print:text-lg font-extrabold text-amber-700 mt-0.5 tabular-nums">
                                    {sacraments.certificates.pending.total}
                                </p>
                            </div>
                            <div className="rounded-lg border border-slate-300 p-3 print:p-2.5 bg-slate-50/70">
                                <p className="text-[10px] font-bold uppercase text-slate-500">Issued Certificates</p>
                                <p className="text-xl print:text-lg font-extrabold text-emerald-700 mt-0.5 tabular-nums">
                                    {sacraments.certificates.processed.total}
                                </p>
                            </div>
                            <div className="rounded-lg border border-slate-300 p-3 print:p-2.5 bg-slate-50/70">
                                <p className="text-[10px] font-bold uppercase text-slate-500">Pending Appointments</p>
                                <p className="text-xl print:text-lg font-extrabold text-sky-700 mt-0.5 tabular-nums">
                                    {sacraments.appointments.pending.total}
                                </p>
                            </div>
                            <div className="rounded-lg border border-slate-300 p-3 print:p-2.5 bg-slate-50/70">
                                <p className="text-[10px] font-bold uppercase text-slate-500">Completed Sacraments</p>
                                <p className="text-xl print:text-lg font-extrabold text-[#0b1727] mt-0.5 tabular-nums">
                                    {sacraments.appointments.completed.total}
                                </p>
                            </div>
                        </div>

                        {/* Sacrament Breakdown (Full-width print-safe table) */}
                        <div className="report-avoid-break border border-slate-300 rounded-xl print:rounded-md">
                            <div className="px-4 py-2 bg-slate-100 border-b border-slate-300 text-[11px] font-bold uppercase tracking-wide text-slate-700">
                                Sacrament Breakdown
                            </div>
                            <table className="w-full text-xs text-left border-collapse">
                                <thead className="border-b border-slate-300 text-slate-600 uppercase bg-slate-50">
                                    <tr>
                                        <th className="py-2 px-4 font-semibold">Sacrament</th>
                                        <th className="py-2 px-4 text-right font-semibold">Pending</th>
                                        <th className="py-2 px-4 text-right font-semibold">Completed</th>
                                        <th className="py-2 px-4 text-right font-semibold">Total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {(['baptism', 'confirmation', 'marriage', 'funeral', 'others'] as const).map((k) => {
                                        const p = sacraments.appointments.pending[k] ?? 0;
                                        const c = sacraments.appointments.completed[k] ?? 0;
                                        return (
                                            <tr key={k}>
                                                <td className="py-1.5 px-4 font-semibold capitalize text-slate-800">{k}</td>
                                                <td className="py-1.5 px-4 text-right font-mono tabular-nums">{p}</td>
                                                <td className="py-1.5 px-4 text-right font-mono tabular-nums">{c}</td>
                                                <td className="py-1.5 px-4 text-right font-mono tabular-nums font-bold">
                                                    {p + c}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Forecast Baseline Table */}
                        <div className="report-avoid-break border border-slate-300 rounded-xl print:rounded-md">
                            <div className="px-4 py-2 bg-slate-100 border-b border-slate-300 text-[11px] font-bold uppercase tracking-wide text-slate-700">
                                Demand Trend &amp; 3-Month Forecast
                            </div>
                            {!sacraments.predictive.eligible ? (
                                <div className="p-4 text-xs text-amber-800 bg-amber-50/50">
                                    {sacraments.predictive.reason || 'Not enough data to forecast yet.'}
                                </div>
                            ) : (
                                <table className="w-full text-xs text-left border-collapse">
                                    <thead className="border-b border-slate-300 text-slate-600 uppercase bg-slate-50">
                                        <tr>
                                            <th className="py-2 px-4 font-semibold">Month</th>
                                            <th className="py-2 px-4 font-semibold">Mode</th>
                                            <th className="py-2 px-4 text-right font-semibold">Records</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {sacraments.predictive.series.slice(-9).map((pt) => (
                                            <tr key={pt.month} className={pt.is_forecast ? 'bg-amber-50/60 font-semibold' : ''}>
                                                <td className="py-1.5 px-4 font-mono whitespace-nowrap">{pt.month}</td>
                                                <td className="py-1.5 px-4">
                                                    {pt.is_forecast ? 'Projected Forecast' : 'Historical Settled'}
                                                </td>
                                                <td className="py-1.5 px-4 text-right font-mono tabular-nums">{pt.count}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </section>
                )}

                {/* SECTION 2: FINANCE & ACCOUNT CODES */}
                {showFinance && (
                    <section className="space-y-4 pt-2">
                        <h2 className="report-section-title text-base font-serif font-bold text-[#0b1727] border-l-4 border-emerald-600 pl-3">
                            2. Finance &amp; Account Codes Summary
                        </h2>

                        <div className="report-avoid-break grid grid-cols-1 sm:grid-cols-3 print:grid-cols-3 gap-3">
                            <div className="rounded-lg border border-emerald-300 bg-emerald-50/40 p-3 print:p-2.5">
                                <p className="text-[10px] font-bold uppercase text-emerald-800">Total Cash In</p>
                                <p className="text-xl print:text-lg font-extrabold text-emerald-700 mt-0.5 tabular-nums whitespace-nowrap">
                                    {formatPeso(finance.summary.total_cash_in)}
                                </p>
                            </div>
                            <div className="rounded-lg border border-rose-300 bg-rose-50/40 p-3 print:p-2.5">
                                <p className="text-[10px] font-bold uppercase text-rose-800">Total Cash Out</p>
                                <p className="text-xl print:text-lg font-extrabold text-rose-700 mt-0.5 tabular-nums whitespace-nowrap">
                                    {formatPeso(finance.summary.total_cash_out)}
                                </p>
                            </div>
                            <div className="rounded-lg border border-slate-300 bg-slate-50 p-3 print:p-2.5">
                                <p className="text-[10px] font-bold uppercase text-slate-600">
                                    {finance.summary.is_surplus ? 'Net Surplus' : 'Net Deficit'}
                                </p>
                                <p
                                    className={`text-xl print:text-lg font-extrabold mt-0.5 tabular-nums whitespace-nowrap ${
                                        finance.summary.is_surplus ? 'text-emerald-700' : 'text-rose-700'
                                    }`}
                                >
                                    {formatPeso(finance.summary.net_total)}
                                </p>
                            </div>
                        </div>

                        {/* Grouped Cash Flow */}
                        {groupedCashflowRows.length > 0 && (
                            <div className="border border-slate-300 rounded-xl print:rounded-md">
                                <div className="px-4 py-2 bg-slate-100 border-b border-slate-300 text-[11px] font-bold uppercase tracking-wide text-slate-700">
                                    Cash Flow Breakdown (Grouped by {filters.group_by || 'month'})
                                </div>
                                <table className="w-full text-xs text-left border-collapse">
                                    <thead className="border-b border-slate-300 text-slate-600 uppercase bg-slate-50">
                                        <tr>
                                            <th className="py-2 px-4 font-semibold">Group</th>
                                            <th className="py-2 px-4 text-right font-semibold">Cash In</th>
                                            <th className="py-2 px-4 text-right font-semibold">Cash Out</th>
                                            <th className="py-2 px-4 text-right font-semibold">Net</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {groupedCashflowRows.map((r) => (
                                            <tr key={r.group_key}>
                                                <td className="py-1.5 px-4 font-semibold text-slate-900">{r.label}</td>
                                                <td className="py-1.5 px-4 text-right font-mono tabular-nums whitespace-nowrap text-emerald-700">
                                                    {formatPeso(r.cash_in)}
                                                </td>
                                                <td className="py-1.5 px-4 text-right font-mono tabular-nums whitespace-nowrap text-rose-700">
                                                    {formatPeso(r.cash_out)}
                                                </td>
                                                <td
                                                    className={`py-1.5 px-4 text-right font-mono tabular-nums whitespace-nowrap font-bold ${
                                                        r.net >= 0 ? 'text-emerald-700' : 'text-rose-700'
                                                    }`}
                                                >
                                                    {formatPeso(r.net)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Inflows (Full width so titles & Peso values never squash in print) */}
                        <div className="border border-slate-300 rounded-xl print:rounded-md">
                            <div className="px-4 py-2 bg-slate-100 border-b border-slate-300 text-[11px] font-bold uppercase tracking-wide text-slate-700">
                                Where Funds Come From (Inflows by Account Code)
                            </div>
                            {finance.inflow_by_account.length === 0 ? (
                                <p className="p-4 text-xs text-slate-500">No inflow records matched the active filters.</p>
                            ) : (
                                <table className="w-full text-xs text-left border-collapse">
                                    <thead className="border-b border-slate-300 text-slate-600 uppercase bg-slate-50">
                                        <tr>
                                            <th className="py-2 px-4 w-28 font-semibold">Account Code</th>
                                            <th className="py-2 px-4 font-semibold">Account Title</th>
                                            <th className="py-2 px-4 text-right font-semibold">Total Receipts</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {finance.inflow_by_account.map((acc) => (
                                            <tr key={acc.account_code}>
                                                <td className="py-1.5 px-4 font-mono font-bold text-slate-700 whitespace-nowrap">
                                                    {acc.account_code}
                                                </td>
                                                <td className="py-1.5 px-4 text-slate-800">{acc.account_title}</td>
                                                <td className="py-1.5 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap text-emerald-700">
                                                    {formatPeso(acc.total)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>

                        {/* Outflows (Full width for clean print legibility) */}
                        <div className="border border-slate-300 rounded-xl print:rounded-md">
                            <div className="px-4 py-2 bg-slate-100 border-b border-slate-300 text-[11px] font-bold uppercase tracking-wide text-slate-700">
                                Where Funds Are Spent (Disbursements by Account Code)
                            </div>
                            {finance.outflow_by_account.length === 0 ? (
                                <p className="p-4 text-xs text-slate-500">
                                    No expense disbursements matched the active filters.
                                </p>
                            ) : (
                                <table className="w-full text-xs text-left border-collapse">
                                    <thead className="border-b border-slate-300 text-slate-600 uppercase bg-slate-50">
                                        <tr>
                                            <th className="py-2 px-4 w-28 font-semibold">Account Code</th>
                                            <th className="py-2 px-4 font-semibold">Account Title</th>
                                            <th className="py-2 px-4 text-right font-semibold">Total Disbursed</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {finance.outflow_by_account.map((acc) => (
                                            <tr key={acc.account_code}>
                                                <td className="py-1.5 px-4 font-mono font-bold text-slate-700 whitespace-nowrap">
                                                    {acc.account_code}
                                                </td>
                                                <td className="py-1.5 px-4 text-slate-800">{acc.account_title}</td>
                                                <td className="py-1.5 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap text-rose-700">
                                                    {formatPeso(acc.total)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </section>
                )}

                {/* SECTION 3: ALL-PARISHES COMPARISON (Archdiocese-Wide when viewing All Parishes) */}
                {isArchdioceseWide && allParishesComparison && allParishesComparison.rows.length > 0 && (
                    <section className="space-y-4 pt-2">
                        <h2 className="report-section-title text-base font-serif font-bold text-[#0b1727] border-l-4 border-sky-600 pl-3 flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-sky-600 shrink-0" />
                            <span>3. All-Parishes Comparison</span>
                        </h2>

                        <div className="border border-slate-300 rounded-xl print:rounded-md">
                            <table className="w-full text-xs text-left border-collapse">
                                <thead className="bg-slate-100 border-b border-slate-300 text-slate-700 uppercase">
                                    <tr>
                                        <th className="py-2 px-4 font-semibold">Parish</th>
                                        <th className="py-2 px-4 text-right font-semibold">Income</th>
                                        <th className="py-2 px-4 text-right font-semibold">Expenses</th>
                                        <th className="py-2 px-4 text-right font-semibold">Net Standing</th>
                                        <th className="py-2 px-4 text-right font-semibold">Sacraments</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {allParishesComparison.rows.map((p) => (
                                        <tr key={p.parish_id}>
                                            <td className="py-1.5 px-4 font-semibold text-slate-900">{p.parish_name}</td>
                                            <td className="py-1.5 px-4 text-right font-mono tabular-nums whitespace-nowrap text-emerald-700">
                                                {formatPeso(p.income)}
                                            </td>
                                            <td className="py-1.5 px-4 text-right font-mono tabular-nums whitespace-nowrap text-rose-700">
                                                {formatPeso(p.expenses)}
                                            </td>
                                            <td
                                                className={`py-1.5 px-4 text-right font-mono tabular-nums whitespace-nowrap font-bold ${
                                                    p.net >= 0 ? 'text-emerald-700' : 'text-rose-700'
                                                }`}
                                            >
                                                {formatPeso(p.net)}
                                            </td>
                                            <td className="py-1.5 px-4 text-right font-mono tabular-nums whitespace-nowrap font-bold text-slate-800">
                                                {p.sacraments_count}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                )}

                {/* Signatory Footer for Archival Submission */}
                <footer className="report-avoid-break pt-6 border-t border-slate-300 grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-8 text-xs text-slate-600">
                    <div>
                        <p className="uppercase tracking-wider text-[10px] font-bold text-slate-500">Prepared By</p>
                        <div className="mt-8 border-t border-slate-400 pt-1.5 w-64 font-semibold text-slate-800">
                            {reportMeta.generatedBy}
                        </div>
                    </div>
                    <div>
                        <p className="uppercase tracking-wider text-[10px] font-bold text-slate-500">
                            Attested / Noted By (Parish Priest / Chancery)
                        </p>
                        <div className="mt-8 border-t border-slate-400 pt-1.5 w-64 font-semibold text-slate-800">
                            Signature Over Printed Name &amp; Date
                        </div>
                    </div>
                </footer>
            </div>

            {/* Dedicated Print Rules (A4 portrait, crisp page breaks, zero clipped tables) */}
            <style>{`
                @page {
                    size: A4 portrait;
                    margin: 12mm 14mm;
                }
                @media print {
                    html, body {
                        background: #ffffff !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        font-size: 11px !important;
                        line-height: 1.35 !important;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }
                    .report-sheet {
                        width: 100% !important;
                        max-width: none !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        border: none !important;
                        box-shadow: none !important;
                        border-radius: 0 !important;
                    }
                    .report-avoid-break {
                        break-inside: avoid;
                        page-break-inside: avoid;
                    }
                    .report-section-title, h1, h2, h3 {
                        break-after: avoid;
                        page-break-after: avoid;
                    }
                    table {
                        width: 100%;
                        border-collapse: collapse;
                        break-inside: auto;
                        page-break-inside: auto;
                    }
                    thead {
                        display: table-header-group;
                    }
                    tr {
                        break-inside: avoid;
                        page-break-inside: avoid;
                    }
                }
            `}</style>
        </div>
    );
}
