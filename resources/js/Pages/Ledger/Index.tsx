import React, { useMemo, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { PortalLayout } from '@/Layouts/PortalLayout';
import DataTable, {
    DataTableColumn,
    DataTableFilterField,
    DataTableGroupOption,
    DataTableGroupSummary,
    DataTablePagination,
    DataTableState,
} from '@/Components/DataTable';
import OfficialReceiptForm from './OfficialReceiptForm';
import CheckVoucherForm from './CheckVoucherForm';
import {
    Receipt,
    Plus,
    CheckCircle2,
    Coins,
    X,
    Eye,
    TrendingUp,
    BookmarkCheck,
    CreditCard,
    ArrowUpRight,
    ArrowDownRight,
    Wallet,
} from 'lucide-react';
import { ChartOfAccount, Transaction, PageProps, Parish } from '@/types';

interface EncoderOption {
    id: number;
    display_name?: string | null;
    username: string;
}

interface Props extends PageProps {
    transactions: DataTablePagination & {
        data: Transaction[];
    };
    accounts: ChartOfAccount[];
    encoders?: EncoderOption[];
    suggestedOr: string;
    suggestedCv: string;
    filters: {
        search: string;
        type: string;
        status?: string;
        account_id?: string;
        prepared_by?: string;
        date_from?: string;
        date_to?: string;
        amount_min?: string;
        amount_max?: string;
    };
    tableState?: DataTableState;
    groupSummaries?: DataTableGroupSummary[];
    kpis: {
        totalReceipts: number;
        totalExpenses: number;
        totalTransactions: number;
        totalReceiptsCount: number;
        totalChecksCount: number;
        thisMonthInflows: number;
        thisMonthOutflows: number;
        netCashFlow: number;
    };
    currentParish?: Parish | null;
}

export default function LedgerIndex({
    transactions,
    accounts,
    encoders = [],
    suggestedOr,
    suggestedCv,
    filters,
    tableState,
    groupSummaries = [],
    kpis,
    currentParish,
}: Props) {
    // Auto-open receipt form when redirected from schedules with ?open=receipt
    const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const prefillContactName = urlParams?.get('contact_name') ?? '';
    const prefillDescription = urlParams?.get('description') ?? '';
    const prefillAmount = urlParams?.get('amount') ?? '';
    const shouldAutoOpenReceipt = urlParams?.get('open') === 'receipt';

    const [activeForm, setActiveForm] = useState<'receipt' | 'check' | null>(shouldAutoOpenReceipt ? 'receipt' : null);
    const [viewingTransaction, setViewingTransaction] = useState<Transaction | null>(null);

    const formatCurrency = (amount: number | string | undefined) => {
        const val = Number(amount) || 0;
        return (
            '₱ ' +
            val.toLocaleString('en-PH', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            })
        );
    };

    const getTransactionTotal = (txn: Transaction): number => {
        if (txn.total_amount !== undefined && txn.total_amount !== null) {
            return Number(txn.total_amount);
        }
        if (!txn.lines || txn.lines.length === 0) return 0;
        return txn.lines.reduce((sum, line) => sum + (Number(line.credit_amount) || Number(line.debit_amount) || 0), 0);
    };

    const filterFields: DataTableFilterField[] = useMemo(
        () => [
            {
                key: 'type',
                label: 'Type',
                type: 'select',
                placement: 'inline',
                allValue: 'all',
                allLabel: 'All Types',
                options: [
                    { value: 'receipt', label: 'Official Receipt (Inflow)' },
                    { value: 'check', label: 'Check Voucher (Expense)' },
                    { value: 'deposit', label: 'Deposit' },
                ],
            },
            {
                key: 'status',
                label: 'Status',
                type: 'select',
                placement: 'inline',
                allValue: 'all',
                allLabel: 'All Statuses',
                options: [
                    { value: 'posted', label: 'Posted' },
                    { value: 'pending', label: 'Pending' },
                    { value: 'voided', label: 'Voided' },
                ],
            },
            {
                key: 'account_id',
                label: 'Account Code',
                type: 'select',
                placement: 'advanced',
                allValue: '',
                allLabel: 'All Accounts',
                options: accounts.map((a) => ({
                    value: String(a.id),
                    label: `${a.code} — ${a.title}`,
                })),
            },
            {
                key: 'prepared_by',
                label: 'Recorded By',
                type: 'select',
                placement: 'advanced',
                allValue: '',
                allLabel: 'All Encoders',
                options: encoders.map((u) => ({
                    value: String(u.id),
                    label: u.display_name || u.username,
                })),
            },
            {
                key: 'date_from',
                label: 'From',
                type: 'date',
                placement: 'advanced',
                groupKey: 'date_range',
                groupLabel: 'Date Range',
            },
            {
                key: 'date_to',
                label: 'To',
                type: 'date',
                placement: 'advanced',
                groupKey: 'date_range',
                groupLabel: 'Date Range',
            },
            {
                key: 'amount_min',
                label: 'Min (₱)',
                type: 'number',
                placement: 'advanced',
                placeholder: 'e.g. 500',
                groupKey: 'amount_range',
                groupLabel: 'Amount Range (₱)',
            },
            {
                key: 'amount_max',
                label: 'Max (₱)',
                type: 'number',
                placement: 'advanced',
                placeholder: 'e.g. 50000',
                groupKey: 'amount_range',
                groupLabel: 'Amount Range (₱)',
            },
        ],
        [accounts, encoders]
    );

    const groupOptions: DataTableGroupOption<Transaction>[] = useMemo(
        () => [
            {
                value: 'month',
                label: 'Month (YYYY-MM)',
                getGroup: (t) => {
                    const m = t.transaction_date ? String(t.transaction_date).slice(0, 7) : '';
                    return m ? { key: m, label: m } : { key: '__none__', label: 'Undated' };
                },
            },
            {
                value: 'type',
                label: 'Transaction Type',
                getGroup: (t) => {
                    const labels: Record<string, string> = {
                        receipt: 'Official Receipts (Inflow)',
                        check: 'Check Vouchers (Outflow)',
                        deposit: 'Bank Deposits',
                    };
                    return { key: t.type, label: labels[t.type] || t.type.toUpperCase() };
                },
            },
            {
                value: 'status',
                label: 'Status',
                getGroup: (t) => {
                    const st = t.status || 'posted';
                    return { key: st, label: st.toUpperCase() };
                },
            },
            {
                value: 'encoder',
                label: 'Recorded By',
                getGroup: (t) => {
                    const name = t.preparer?.display_name || t.preparer?.username || 'Parish Secretariat';
                    return { key: name, label: name };
                },
            },
        ],
        []
    );

    const columns: DataTableColumn<Transaction>[] = [
        {
            key: 'transaction_date',
            label: 'Date',
            sortable: true,
            cellClassName: 'whitespace-nowrap text-sm text-slate-900 font-medium',
            render: (trx) => (trx.transaction_date ? String(trx.transaction_date).slice(0, 10) : '—'),
        },
        {
            key: 'reference_no',
            label: 'Ref No',
            sortable: true,
            cellClassName: 'whitespace-nowrap text-sm font-mono font-bold text-slate-900',
            render: (trx) => trx.reference_no,
        },
        {
            key: 'type',
            label: 'Type',
            sortable: true,
            cellClassName: 'whitespace-nowrap',
            render: (trx) => {
                const isCheck = trx.type === 'check';
                const isReceipt = trx.type === 'receipt';
                return (
                    <span
                        className={`px-2.5 py-0.5 inline-flex items-center gap-1 text-2xs font-bold rounded-full ${
                            isReceipt
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : isCheck
                                ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                : 'bg-blue-100 text-blue-800 border border-blue-200'
                        }`}
                    >
                        {isReceipt && <ArrowDownRight className="w-3 h-3" />}
                        {isCheck && <ArrowUpRight className="w-3 h-3" />}
                        {trx.type.toUpperCase()}
                    </span>
                );
            },
        },
        {
            key: 'contact_name',
            label: 'Entity / Payee',
            sortable: true,
            render: (trx) => (
                <div>
                    <span className="font-semibold block text-slate-900">{trx.contact_name || '—'}</span>
                    {trx.description && <div className="text-xs text-slate-500 truncate max-w-xs">{trx.description}</div>}
                </div>
            ),
        },
        {
            key: 'total_amount',
            label: 'Amount',
            sortable: true,
            align: 'right',
            cellClassName: 'font-mono font-bold text-sm whitespace-nowrap',
            render: (trx) => {
                const total = getTransactionTotal(trx);
                const isCheck = trx.type === 'check';
                return isCheck ? (
                    <span className="text-rose-700">- {formatCurrency(total)}</span>
                ) : (
                    <span className="text-emerald-700">+ {formatCurrency(total)}</span>
                );
            },
        },
        {
            key: 'status',
            label: 'Status',
            sortable: true,
            align: 'center',
            cellClassName: 'whitespace-nowrap',
            render: (trx) => (
                <span className="px-2.5 py-0.5 inline-flex items-center gap-1 text-2xs font-bold rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    {(trx.status || 'POSTED').toUpperCase()}
                </span>
            ),
        },
        {
            key: 'prepared_by',
            label: 'Recorded By',
            sortable: true,
            cellClassName: 'text-xs text-slate-600 whitespace-nowrap',
            render: (trx) => (
                <div>
                    <span className="font-medium text-slate-800 block">
                        {trx.preparer?.display_name || trx.preparer?.username || 'Parish Secretariat'}
                    </span>
                    <span className="text-2xs text-slate-400">
                        {trx.created_at ? new Date(trx.created_at).toLocaleDateString() : ''}
                    </span>
                </div>
            ),
        },
        {
            key: 'actions',
            label: 'Cross-Check',
            align: 'right',
            hideable: false,
            cellClassName: 'whitespace-nowrap',
            render: (trx) => (
                <button
                    type="button"
                    onClick={() => setViewingTransaction(trx)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-amber-100 hover:text-amber-900 transition-colors cursor-pointer"
                    title="Cross-check debit and credit accounts"
                >
                    <Eye className="w-3.5 h-3.5" /> Details
                </button>
            ),
        },
    ];

    const renderGroupMetrics = (summary: DataTableGroupSummary | undefined, groupRows: Transaction[]) => {
        const inflow =
            summary?.metrics?.inflow !== undefined
                ? summary.metrics.inflow
                : groupRows
                      .filter((r) => r.type !== 'check')
                      .reduce((s, r) => s + getTransactionTotal(r), 0);
        const outflow =
            summary?.metrics?.outflow !== undefined
                ? summary.metrics.outflow
                : groupRows
                      .filter((r) => r.type === 'check')
                      .reduce((s, r) => s + getTransactionTotal(r), 0);
        const net = inflow - outflow;

        return (
            <div className="inline-flex flex-wrap items-center gap-2 font-mono text-[11px]">
                {inflow > 0 && <span className="text-emerald-700 font-bold">In: +{formatCurrency(inflow)}</span>}
                {outflow > 0 && <span className="text-rose-700 font-bold">Out: -{formatCurrency(outflow)}</span>}
                <span className={net >= 0 ? 'text-slate-800 font-bold' : 'text-rose-700 font-bold'}>
                    Net: {formatCurrency(net)}
                </span>
            </div>
        );
    };

    return (
        <PortalLayout
            activeTab="ledger"
            title="Parish Financial Ledger"
            subtitle={`${currentParish?.name || 'Parish'} Reference & Cross-Checking Register`}
        >
            <Head title="Parish Financial Ledger - RCAL PIMS" />

            <div className="max-w-7xl mx-auto space-y-6">
                {/* ── TOP KPI OVERVIEW CARDS ── */}
                {kpis && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center justify-between">
                            <div>
                                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Recorded Inflow</p>
                                <p className="text-2xl font-bold font-serif text-slate-900 mt-1">
                                    {formatCurrency(kpis.totalReceipts)}
                                </p>
                                <p className="text-2xs text-emerald-600 font-medium mt-1 flex items-center gap-1">
                                    <ArrowDownRight className="w-3 h-3" /> {kpis.totalReceiptsCount} O.R. collections
                                </p>
                            </div>
                            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                                <Coins className="w-6 h-6" />
                            </div>
                        </div>

                        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center justify-between">
                            <div>
                                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Recorded Outflow</p>
                                <p className="text-2xl font-bold font-serif text-slate-900 mt-1">
                                    {formatCurrency(kpis.totalExpenses)}
                                </p>
                                <p className="text-2xs text-rose-600 font-medium mt-1 flex items-center gap-1">
                                    <ArrowUpRight className="w-3 h-3" /> {kpis.totalChecksCount} C.V. disbursements
                                </p>
                            </div>
                            <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
                                <CreditCard className="w-6 h-6" />
                            </div>
                        </div>

                        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center justify-between">
                            <div>
                                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Net Cash Position</p>
                                <p className={`text-2xl font-bold font-serif mt-1 ${kpis.netCashFlow >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                                    {formatCurrency(kpis.netCashFlow)}
                                </p>
                                <p className="text-2xs text-slate-500 font-medium mt-1 flex items-center gap-1">
                                    <TrendingUp className="w-3 h-3 text-amber-600" />
                                    Mo: +{formatCurrency(kpis.thisMonthInflows)} / -{formatCurrency(kpis.thisMonthOutflows)}
                                </p>
                            </div>
                            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                                <Wallet className="w-6 h-6" />
                            </div>
                        </div>

                        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center justify-between">
                            <div>
                                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Folio Records</p>
                                <p className="text-2xl font-bold font-serif text-slate-900 mt-1">
                                    {transactions.total}
                                </p>
                                <p className="text-2xs text-slate-500 font-medium mt-1 flex items-center gap-1">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Permanent &amp; immutable
                                </p>
                            </div>
                            <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold">
                                <BookmarkCheck className="w-6 h-6" />
                            </div>
                        </div>
                    </div>
                )}

                {/* ── ACTION BUTTONS BAR ── */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h3 className="font-serif font-bold text-lg text-slate-900">Double-Entry Transaction Register</h3>
                        <p className="text-xs text-slate-500">Filter, sort, group by month/type/encoder, and inspect debit/credit folios.</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                        <button
                            type="button"
                            onClick={() => setActiveForm('receipt')}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-xs transition-all cursor-pointer"
                            title="Record Cash Inflow (Revenues / Assets)"
                        >
                            <Plus className="w-4 h-4" /> New Official Receipt
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveForm('check')}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs sm:text-sm shadow-xs transition-all cursor-pointer"
                            title="Record Check Disbursement (Bank / Expenses)"
                        >
                            <CreditCard className="w-4 h-4" /> New Check Voucher
                        </button>
                    </div>
                </div>

                {/* ── DYNAMIC LEDGER TABLE ── */}
                <DataTable<Transaction>
                    title={
                        <>
                            <Receipt className="w-4 h-4 text-amber-600" />
                            <span>Official Receipts &amp; Check Vouchers</span>
                        </>
                    }
                    data={transactions.data}
                    rowKey={(t) => t.id}
                    columns={columns}
                    mode="server"
                    endpoint="/ledger"
                    filters={filters}
                    tableState={tableState}
                    searchPlaceholder="Search Ref No, Payee, Particulars..."
                    filterFields={filterFields}
                    groupOptions={groupOptions}
                    groupSummaries={groupSummaries}
                    renderGroupMetrics={renderGroupMetrics}
                    pagination={transactions}
                    itemLabel="transactions"
                    emptyIcon={<Receipt className="w-10 h-10 text-slate-300" />}
                    emptyTitle="No ledger entries match the selected filters"
                    emptyDescription="Click '+ New Official Receipt' or '+ New Check Voucher' above or clear filters."
                    onResetAll={() => router.get('/ledger', {}, { preserveState: true, replace: true })}
                />
            </div>

            {/* ── ACTIVE FORM MODALS ── */}
            {activeForm === 'receipt' && (
                <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs overflow-y-auto p-3 sm:p-6 flex justify-center items-start">
                    <div className="relative w-full max-w-4xl my-3 sm:my-8">
                        <OfficialReceiptForm
                            accounts={accounts}
                            initialReferenceNo={suggestedOr}
                            initialContactName={prefillContactName}
                            initialDescription={prefillDescription}
                            initialAmount={prefillAmount}
                            submitUrl="/ledger/transactions"
                            onCancel={() => setActiveForm(null)}
                            onSuccess={() => setActiveForm(null)}
                        />
                    </div>
                </div>
            )}

            {activeForm === 'check' && (
                <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs overflow-y-auto p-3 sm:p-6 flex justify-center items-start">
                    <div className="relative w-full max-w-4xl my-3 sm:my-8">
                        <CheckVoucherForm
                            accounts={accounts}
                            initialReferenceNo={suggestedCv}
                            submitUrl="/ledger/transactions"
                            onCancel={() => setActiveForm(null)}
                            onSuccess={() => setActiveForm(null)}
                        />
                    </div>
                </div>
            )}

            {/* ── MODAL: CROSS-CHECKING & DOUBLE-ENTRY BREAKDOWN ── */}
            {viewingTransaction && (
                <div className="fixed inset-0 z-50 bg-[#0b1727]/75 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-[#fcfaf5] rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl border border-amber-500/20 text-[#0b1727] animate-auth-step">
                        <div className="bg-[#0b1727] px-6 sm:px-7 py-5 flex items-center justify-between border-b-2 border-amber-500 text-white">
                            <div>
                                <div className="flex items-center gap-2.5">
                                    <h3 className="text-lg font-bold text-white font-serif">
                                        Cross-Check Folio: {viewingTransaction.reference_no}
                                    </h3>
                                    <span
                                        className={`px-2.5 py-0.5 rounded-full text-2xs font-bold border ${
                                            viewingTransaction.type === 'check'
                                                ? 'bg-rose-500/20 text-rose-200 border-rose-400/30'
                                                : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
                                        }`}
                                    >
                                        {viewingTransaction.type === 'check' ? 'Check Voucher' : 'Official Receipt'} &bull; Permanent
                                    </span>
                                </div>
                                <p className="text-xs text-slate-300 mt-1">
                                    {viewingTransaction.transaction_date ? String(viewingTransaction.transaction_date).slice(0, 10) : ''} &bull;{' '}
                                    {viewingTransaction.type === 'check' ? 'Payee:' : 'Received from:'}{' '}
                                    <strong className="text-amber-300">{viewingTransaction.contact_name}</strong>
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setViewingTransaction(null)}
                                className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-full cursor-pointer transition"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 space-y-5">
                            {viewingTransaction.description && (
                                <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                                    <span className="font-semibold text-slate-800">Particulars:</span> {viewingTransaction.description}
                                </div>
                            )}

                            <div className="overflow-hidden rounded-xl border border-slate-200">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-100 uppercase tracking-wider text-slate-600 font-bold border-b border-slate-200">
                                        <tr>
                                            <th className="p-3">Account Code &amp; Title</th>
                                            <th className="p-3">Reference / Notes</th>
                                            <th className="p-3 text-right">Debit (Payment Mode / Expense)</th>
                                            <th className="p-3 text-right">Credit (Payment For / Bank Disbursed)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {viewingTransaction.lines?.map((line) => (
                                            <tr key={line.id}>
                                                <td className="p-3 font-medium text-slate-900">
                                                    {line.account?.code} - {line.account?.title}
                                                </td>
                                                <td className="p-3 text-slate-500">{line.notes || '—'}</td>
                                                <td className="p-3 text-right font-mono text-blue-700 font-semibold">
                                                    {Number(line.debit_amount) > 0 ? formatCurrency(line.debit_amount) : '—'}
                                                </td>
                                                <td className="p-3 text-right font-mono text-emerald-700 font-semibold">
                                                    {Number(line.credit_amount) > 0 ? formatCurrency(line.credit_amount) : '—'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <div className="flex justify-between items-center pt-2">
                                <span className="text-2xs text-slate-500">
                                    Recorded by {viewingTransaction.preparer?.display_name || viewingTransaction.preparer?.username || 'Staff'}
                                </span>
                                <button type="button" onClick={() => setViewingTransaction(null)} className="btn-cancel">
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </PortalLayout>
    );
}
