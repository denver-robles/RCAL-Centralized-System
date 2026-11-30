import React, { useState, useEffect } from 'react';
import { Head, router } from '@inertiajs/react';
import PortalLayout from '@/Layouts/PortalLayout';
import DataTable, {
    DataTableColumn,
    DataTableFilterField,
    DataTableGroupOption,
    DataTableGroupSummary,
    DataTablePagination,
    DataTableState,
} from '@/Components/DataTable';
import { AuditLog, PageProps, User } from '@/types';
import { ShieldCheck, Database, X, Trash2, AlertTriangle, Clock } from 'lucide-react';

interface PaginatedData<T> extends DataTablePagination {
    data: T[];
}

interface AccessLogItem {
    id: number;
    user_id?: number | null;
    user?: User | null;
    resource_type?: string;
    resource_id?: number | null;
    resource_identifier?: string | null;
    ip_address?: string | null;
    user_agent?: string | null;
    accessed_at?: string;
    created_at?: string;
    action?: string;
    record_id?: number | null;
    record?: { citation?: string } | null;
}

interface Props extends PageProps {
    auditLogs?: PaginatedData<AuditLog> | null;
    accessLogs?: PaginatedData<AccessLogItem> | null;
    filters: {
        tab: string;
        audit_search?: string;
        audit_action?: string;
        audit_date_from?: string;
        audit_date_to?: string;
        access_search?: string;
        access_date_from?: string;
        access_date_to?: string;
        action: string;
        search: string;
    };
    auditTableState?: DataTableState;
    accessTableState?: DataTableState;
    auditGroupSummaries?: DataTableGroupSummary[];
    accessGroupSummaries?: DataTableGroupSummary[];
}

export default function Index({
    auditLogs,
    accessLogs,
    filters,
    auditTableState,
    accessTableState,
    auditGroupSummaries = [],
    accessGroupSummaries = [],
    auth,
}: Props) {
    const [activeTab, setActiveTab] = useState<'audit' | 'access'>(
        filters.tab === 'access' ? 'access' : 'audit'
    );
    const [selectedAuditLog, setSelectedAuditLog] = useState<AuditLog | null>(null);
    const [pruneModalOpen, setPruneModalOpen] = useState(false);
    const [isPruning, setIsPruning] = useState(false);

    const handlePrune = () => {
        setIsPruning(true);
        router.post(
            '/audit/prune',
            {},
            {
                preserveScroll: true,
                onFinish: () => {
                    setIsPruning(false);
                    setPruneModalOpen(false);
                },
            }
        );
    };

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setSelectedAuditLog(null);
                setPruneModalOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    const getActionBadgeClass = (action: string) => {
        switch ((action || '').toUpperCase()) {
            case 'CREATE':
                return 'bg-emerald-50 border-emerald-200 text-emerald-800';
            case 'ANNOTATE':
                return 'bg-amber-50 border-amber-200 text-amber-800';
            case 'STATUS_CHANGE':
                return 'bg-blue-50 border-blue-200 text-blue-800';
            case 'LOGIN_FAILED':
                return 'bg-rose-50 border-rose-200 text-rose-800';
            case 'PRINT':
                return 'bg-purple-50 border-purple-200 text-purple-800';
            default:
                return 'bg-slate-100 border-slate-200 text-slate-700';
        }
    };

    const auditFilterFields: DataTableFilterField[] = [
        {
            key: 'audit_action',
            label: 'Action',
            type: 'select',
            placement: 'inline',
            allValue: 'all',
            allLabel: 'All Actions',
            options: [
                { value: 'create', label: 'CREATE' },
                { value: 'update', label: 'UPDATE' },
                { value: 'annotate', label: 'ANNOTATE' },
                { value: 'status_change', label: 'STATUS_CHANGE' },
                { value: 'login', label: 'LOGIN' },
                { value: 'login_failed', label: 'LOGIN_FAILED' },
                { value: 'print', label: 'PRINT' },
                { value: 'delete', label: 'DELETE' },
            ],
        },
        {
            key: 'audit_date_from',
            label: 'From',
            type: 'date',
            placement: 'advanced',
            groupKey: 'audit_date_range',
            groupLabel: 'Date Range',
        },
        {
            key: 'audit_date_to',
            label: 'To',
            type: 'date',
            placement: 'advanced',
            groupKey: 'audit_date_range',
            groupLabel: 'Date Range',
        },
    ];

    const auditGroupOptions: DataTableGroupOption<AuditLog>[] = [
        {
            value: 'action',
            label: 'Event Action',
            getGroup: (log) => ({ key: log.action, label: log.action }),
        },
        {
            value: 'actor',
            label: 'Actor Username',
            getGroup: (log) => {
                const a = log.actor_username || 'System / Guest';
                return { key: a, label: a };
            },
        },
        {
            value: 'date',
            label: 'Event Date',
            getGroup: (log) => {
                const d = log.created_at ? log.created_at.slice(0, 10) : 'Undated';
                return { key: d, label: d };
            },
        },
    ];

    const auditColumns: DataTableColumn<AuditLog>[] = [
        {
            key: 'created_at',
            label: 'Timestamp',
            sortable: true,
            cellClassName: 'text-slate-600 font-mono text-xs whitespace-nowrap',
            render: (log) => log.created_at.slice(0, 19).replace('T', ' '),
        },
        {
            key: 'action',
            label: 'Action',
            sortable: true,
            render: (log) => (
                <span className={`inline-block border px-2.5 py-1 rounded text-xs font-bold ${getActionBadgeClass(log.action)}`}>
                    {log.action}
                </span>
            ),
        },
        {
            key: 'actor_username',
            label: 'Actor',
            sortable: true,
            cellClassName: 'text-slate-900 font-semibold',
            render: (log) => log.actor_username || 'System / Guest',
        },
        {
            key: 'subject_type',
            label: 'Target Resource',
            sortable: true,
            cellClassName: 'text-slate-700 font-mono text-xs',
            render: (log) => (log.subject_type ? `${log.subject_type} #${log.subject_id}` : '—'),
        },
        {
            key: 'note',
            label: 'Description',
            cellClassName: 'text-slate-800 max-w-xs truncate',
            render: (log) => log.note || '—',
        },
        {
            key: 'ip_address',
            label: 'IP Address',
            sortable: true,
            cellClassName: 'text-slate-600 font-mono text-xs whitespace-nowrap',
            render: (log) => log.ip_address || '—',
        },
        {
            key: 'actions',
            label: 'Payload',
            align: 'right',
            hideable: false,
            cellClassName: 'whitespace-nowrap',
            render: (log) =>
                log.old_values || log.new_values ? (
                    <button
                        type="button"
                        onClick={() => setSelectedAuditLog(log)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold transition-all duration-150 cursor-pointer"
                    >
                        <Database className="w-3.5 h-3.5 text-amber-600" />
                        Diff
                    </button>
                ) : (
                    <span className="text-xs text-slate-300">—</span>
                ),
        },
    ];

    const accessFilterFields: DataTableFilterField[] = [
        {
            key: 'access_date_from',
            label: 'From',
            type: 'date',
            placement: 'advanced',
            groupKey: 'access_date_range',
            groupLabel: 'Date Range',
        },
        {
            key: 'access_date_to',
            label: 'To',
            type: 'date',
            placement: 'advanced',
            groupKey: 'access_date_range',
            groupLabel: 'Date Range',
        },
    ];

    const accessGroupOptions: DataTableGroupOption<AccessLogItem>[] = [
        {
            value: 'user',
            label: 'Authorized User',
            getGroup: (log) => {
                const name = log.user?.display_name || log.user?.username || 'Unknown User';
                return { key: name, label: name };
            },
        },
        {
            value: 'action',
            label: 'Access Action',
            getGroup: (log) => ({
                key: log.action || 'view',
                label: (log.action || 'view').toUpperCase(),
            }),
        },
        {
            value: 'date',
            label: 'Access Date',
            getGroup: (log) => {
                const ts = log.accessed_at || log.created_at || '';
                const d = ts ? ts.slice(0, 10) : 'Undated';
                return { key: d, label: d };
            },
        },
    ];

    const accessColumns: DataTableColumn<AccessLogItem>[] = [
        {
            key: 'created_at',
            label: 'Access Timestamp',
            sortable: true,
            cellClassName: 'text-slate-600 font-mono text-xs whitespace-nowrap',
            render: (log) => (log.accessed_at || log.created_at || '').slice(0, 19).replace('T', ' '),
        },
        {
            key: 'user_name',
            label: 'Authorized User',
            sortable: true,
            cellClassName: 'text-slate-900 font-semibold',
            render: (log) => log.user?.display_name || log.user?.username || `User #${log.user_id}`,
        },
        {
            key: 'action',
            label: 'Resource Accessed',
            sortable: true,
            cellClassName: 'text-slate-700 capitalize',
            render: (log) =>
                `${(log.resource_type || log.action || 'sacramental_record').replace('_', ' ')} #${log.resource_id || log.record_id}`,
        },
        {
            key: 'citation',
            label: 'Legal Citation Identifier',
            cellClassName: 'font-mono font-medium text-amber-800',
            render: (log) => log.resource_identifier || log.record?.citation || `Record #${log.record_id || ''}`,
        },
        {
            key: 'ip_address',
            label: 'Client IP Address',
            sortable: true,
            cellClassName: 'text-slate-600 font-mono text-xs whitespace-nowrap',
            render: (log) => log.ip_address || '—',
        },
        {
            key: 'user_agent',
            label: 'Browser User Agent',
            cellClassName: 'text-slate-600 text-xs max-w-xs truncate',
            render: (log) => log.user_agent || '—',
        },
    ];

    return (
        <PortalLayout
            title="Chancery Curia Audit & Privacy Trail"
            subtitle="Immutable event logs and Data Privacy Act of 2012 (RA 10173) telemetry monitoring"
        >
            <Head title="Audit Trail - RCAL PIMS" />

            {/* Top Tab Switcher & Prune Button */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div className="inline-flex items-center gap-1.5 p-1 bg-slate-100/90 rounded-xl border border-slate-200/80">
                    <button
                        type="button"
                        onClick={() => setActiveTab('audit')}
                        className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 cursor-pointer ${
                            activeTab === 'audit'
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                        }`}
                    >
                        System Events &amp; Mutations
                        {auditLogs && (
                            <span className="ml-1.5 px-2 py-0.5 rounded-full text-xs bg-slate-100 text-slate-700 font-mono">
                                {auditLogs.total}
                            </span>
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('access')}
                        className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 cursor-pointer ${
                            activeTab === 'access'
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                        }`}
                    >
                        Confidential Record Access (RA 10173)
                        {accessLogs && (
                            <span className="ml-1.5 px-2 py-0.5 rounded-full text-xs bg-slate-100 text-slate-700 font-mono">
                                {accessLogs.total}
                            </span>
                        )}
                    </button>
                </div>

                {auth?.user?.is_archdiocese_wide && (
                    <button
                        type="button"
                        onClick={() => setPruneModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-sm font-semibold transition shadow-sm cursor-pointer self-start md:self-auto"
                        title="Prune audit records older than 30 days to optimize storage"
                    >
                        <Trash2 className="w-4 h-4 text-rose-600" />
                        Prune Logs (&gt; 30d)
                    </button>
                )}
            </div>

            {activeTab === 'audit' && auditLogs && (
                <DataTable<AuditLog>
                    title={
                        <>
                            <ShieldCheck className="w-4 h-4 text-amber-600" />
                            <span>Chancery Curia Immutable Event Trail</span>
                        </>
                    }
                    data={auditLogs.data}
                    rowKey={(l) => l.id}
                    columns={auditColumns}
                    mode="server"
                    endpoint="/audit"
                    paramPrefix="audit_"
                    pageName="audit_page"
                    searchKey="audit_search"
                    filters={filters}
                    tableState={auditTableState}
                    extraParams={{ tab: 'audit' }}
                    searchPlaceholder="Search by user, IP, subject, or notes..."
                    filterFields={auditFilterFields}
                    groupOptions={auditGroupOptions}
                    groupSummaries={auditGroupSummaries}
                    pagination={auditLogs}
                    perPageOptions={[15, 25, 50, 100]}
                    itemLabel="events"
                    emptyTitle="No audit log entries match your filter."
                />
            )}

            {activeTab === 'access' && accessLogs && (
                <DataTable<AccessLogItem>
                    title={
                        <>
                            <ShieldCheck className="w-4 h-4 text-blue-600" />
                            <span>Confidential Record Access Logs (RA 10173)</span>
                        </>
                    }
                    data={accessLogs.data}
                    rowKey={(l) => l.id}
                    columns={accessColumns}
                    mode="server"
                    endpoint="/audit"
                    paramPrefix="access_"
                    pageName="access_page"
                    searchKey="access_search"
                    filters={filters}
                    tableState={accessTableState}
                    extraParams={{ tab: 'access' }}
                    searchPlaceholder="Search by authorized user, action, or IP..."
                    filterFields={accessFilterFields}
                    groupOptions={accessGroupOptions}
                    groupSummaries={accessGroupSummaries}
                    pagination={accessLogs}
                    perPageOptions={[15, 25, 50, 100]}
                    itemLabel="access logs"
                    emptyTitle="No confidential access entries found."
                />
            )}

            {/* Accessible Diff Modal */}
            {selectedAuditLog && (
                <div
                    className="fixed inset-0 z-50 bg-[#0b1727]/75 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setSelectedAuditLog(null)}
                >
                    <div
                        className="bg-[#fcfaf5] border border-amber-500/20 rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl animate-auth-step text-[#0b1727]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="bg-[#0b1727] px-6 py-4 flex items-center justify-between border-b-2 border-amber-500 text-white">
                            <h3 className="font-serif font-bold text-lg text-white flex items-center gap-2">
                                <Database className="w-5 h-5 text-amber-400" />
                                Audit Log Payload #{selectedAuditLog.id}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setSelectedAuditLog(null)}
                                className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-4 text-sm">
                                <div>
                                    <span className="font-semibold text-slate-800 block mb-1.5">Old Values (Previous State)</span>
                                    <pre className="bg-white border border-slate-200 p-3 rounded-xl text-xs font-mono text-slate-800 overflow-x-auto max-h-60">
                                        {JSON.stringify(selectedAuditLog.old_values, null, 2) || 'null'}
                                    </pre>
                                </div>

                                <div>
                                    <span className="font-semibold text-slate-800 block mb-1.5">New Values (Mutated State)</span>
                                    <pre className="bg-emerald-50/50 border border-emerald-200 p-3 rounded-xl text-xs font-mono text-emerald-950 overflow-x-auto max-h-60">
                                        {JSON.stringify(selectedAuditLog.new_values, null, 2) || 'null'}
                                    </pre>
                                </div>
                            </div>

                            <div className="flex justify-end pt-3">
                                <button type="button" onClick={() => setSelectedAuditLog(null)} className="btn-primary">
                                    Done
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Prune Confirmation Modal */}
            {pruneModalOpen && (
                <div
                    className="fixed inset-0 z-50 bg-[#0b1727]/75 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => !isPruning && setPruneModalOpen(false)}
                >
                    <div
                        className="bg-[#fcfaf5] border border-amber-500/20 rounded-3xl max-w-md w-full overflow-hidden shadow-2xl animate-auth-step text-[#0b1727]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="bg-[#0b1727] px-6 py-4 flex items-start gap-3 border-b-2 border-rose-500 text-white">
                            <div className="w-10 h-10 rounded-full bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-rose-300 flex-shrink-0">
                                <AlertTriangle className="w-5 h-5" />
                            </div>
                            <div className="space-y-0.5">
                                <h3 className="font-serif font-bold text-base text-white">Prune Audit Trail Retention (&gt; 30 Days)</h3>
                                <p className="text-xs text-slate-300">Archdiocesan Data Retention Policy</p>
                            </div>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="p-4 bg-amber-50/70 border border-amber-200/80 rounded-xl space-y-2 text-sm text-amber-950">
                                <p className="leading-relaxed">
                                    This action permanently purges all immutable system event and mutation audit records older than{' '}
                                    <strong>30 days</strong> to prevent database storage bloat.
                                </p>
                                <p className="text-xs text-amber-800 font-medium flex items-center gap-1.5">
                                    <Clock className="w-4 h-4 flex-shrink-0" />
                                    Confidential access trail logs (RA 10173) are retained and will not be affected.
                                </p>
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-3">
                                <button
                                    type="button"
                                    disabled={isPruning}
                                    onClick={() => setPruneModalOpen(false)}
                                    className="btn-cancel disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    disabled={isPruning}
                                    onClick={handlePrune}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-full text-sm transition shadow-sm disabled:opacity-50"
                                >
                                    <Trash2 className="w-4 h-4" />
                                    {isPruning ? 'Pruning Records...' : 'Execute 30-Day Retention Prune'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </PortalLayout>
    );
}
