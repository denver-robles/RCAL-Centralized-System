import React, { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import PortalLayout from '@/Layouts/PortalLayout';
import StatusBadge from '@/Components/StatusBadge';
import DataTable, {
    DataTableColumn,
    DataTableFilterField,
    DataTableGroupOption,
    DataTableGroupSummary,
    DataTablePagination,
    DataTableState,
} from '@/Components/DataTable';
import { CertificateRequest, DocumentRequest, PageProps, Parish, SacramentalRecord } from '@/types';
import { Award, FileText, CheckCircle2, Clock, AlertCircle, Search, X, Link as LinkIcon } from 'lucide-react';

interface PaginatedData<T> extends DataTablePagination {
    data: T[];
}

interface Props extends PageProps {
    certificateRequests: PaginatedData<CertificateRequest>;
    documentRequests: PaginatedData<DocumentRequest>;
    availableRecords?: SacramentalRecord[];
    parishes?: Parish[];
    filters: {
        tab: string;
        cert_search?: string;
        cert_status?: string;
        cert_sacrament_type?: string;
        cert_parish_id?: string;
        cert_date_from?: string;
        cert_date_to?: string;
        doc_search?: string;
        doc_status?: string;
        doc_sacrament_type?: string;
        doc_parish_id?: string;
        doc_date_from?: string;
        doc_date_to?: string;
        status: string;
        search: string;
    };
    certTableState?: DataTableState;
    docTableState?: DataTableState;
    certGroupSummaries?: DataTableGroupSummary[];
    docGroupSummaries?: DataTableGroupSummary[];
    stats: {
        open: number;
        issued: number;
        pending: number;
        rejected: number;
        total: number;
        cert_total: number;
        doc_total: number;
    };
}

export default function Index({
    certificateRequests,
    documentRequests,
    availableRecords = [],
    parishes = [],
    filters,
    certTableState,
    docTableState,
    certGroupSummaries = [],
    docGroupSummaries = [],
    stats,
}: Props) {
    const [currentTab, setCurrentTab] = useState<'all' | 'internal' | 'parishioner'>(
        (filters.tab as any) || 'all'
    );
    const [matchModalDoc, setMatchModalDoc] = useState<DocumentRequest | null>(null);
    const [selectedRecordId, setSelectedRecordId] = useState<string>('');
    const [recordSearch, setRecordSearch] = useState<string>('');
    const [isMatching, setIsMatching] = useState(false);

    const handleMatchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!matchModalDoc || !selectedRecordId) return;

        setIsMatching(true);
        router.post(
            '/certificates/match-claim',
            {
                document_request_id: matchModalDoc.id,
                record_id: parseInt(selectedRecordId),
            },
            {
                onFinish: () => {
                    setIsMatching(false);
                    setMatchModalDoc(null);
                },
            }
        );
    };

    const renderWorkflowProgress = (status: string) => {
        const stages = ['pending', 'verified', 'approved', 'ready', 'issued'];
        const idx = stages.indexOf(status);
        if (status === 'rejected' || status === 'cancelled') {
            return (
                <div className="flex items-center gap-1.5">
                    <StatusBadge status={status} />
                </div>
            );
        }
        const currentStep = idx >= 0 ? idx + 1 : 1;
        return (
            <div className="space-y-1">
                <div className="flex items-center gap-1.5">
                    <StatusBadge status={status} />
                    <span className="text-xs font-mono font-bold text-slate-600">({currentStep}/5)</span>
                </div>
                <div className="flex items-center gap-1 w-20">
                    {[1, 2, 3, 4, 5].map((step) => (
                        <div
                            key={step}
                            className={`h-1 flex-1 rounded-full transition-all duration-200 ${
                                step < currentStep
                                    ? 'bg-emerald-500'
                                    : step === currentStep
                                    ? 'bg-amber-500 animate-pulse'
                                    : 'bg-slate-200'
                            }`}
                            title={`Stage ${step} of 5`}
                        />
                    ))}
                </div>
            </div>
        );
    };

    const statusOptions = [
        { value: 'pending', label: 'Pending' },
        { value: 'verified', label: 'Verified' },
        { value: 'approved', label: 'Approved' },
        { value: 'processing', label: 'Processing' },
        { value: 'ready', label: 'Ready' },
        { value: 'issued', label: 'Issued' },
        { value: 'rejected', label: 'Rejected' },
    ];

    const sacramentOptions = [
        { value: 'baptism', label: 'Baptism' },
        { value: 'confirmation', label: 'Confirmation' },
        { value: 'marriage', label: 'Marriage' },
        { value: 'death', label: 'Death / Burial' },
    ];

    const certFilterFields: DataTableFilterField[] = useMemo(() => {
        const fields: DataTableFilterField[] = [
            {
                key: 'cert_status',
                label: 'Status',
                type: 'select',
                placement: 'inline',
                allValue: 'all',
                allLabel: 'All Statuses',
                options: statusOptions,
            },
            {
                key: 'cert_sacrament_type',
                label: 'Sacrament',
                type: 'select',
                placement: 'inline',
                allValue: 'all',
                allLabel: 'All Sacraments',
                options: sacramentOptions,
            },
            {
                key: 'cert_date_from',
                label: 'From',
                type: 'date',
                placement: 'advanced',
                groupKey: 'cert_date_range',
                groupLabel: 'Date Filed',
            },
            {
                key: 'cert_date_to',
                label: 'To',
                type: 'date',
                placement: 'advanced',
                groupKey: 'cert_date_range',
                groupLabel: 'Date Filed',
            },
        ];

        if (parishes.length > 0) {
            fields.push({
                key: 'cert_parish_id',
                label: 'Parish Jurisdiction',
                type: 'select',
                placement: 'advanced',
                allValue: '',
                allLabel: 'All Parishes',
                options: parishes.map((p) => ({ value: String(p.id), label: p.name })),
            });
        }

        return fields;
    }, [parishes]);

    const docStatusOptions = [
        { value: 'submitted', label: 'Submitted' },
        { value: 'under_review', label: 'Being Verified' },
        { value: 'processing', label: 'Processing' },
        { value: 'ready', label: 'Ready for Pickup' },
        { value: 'completed', label: 'Completed' },
        { value: 'rejected', label: 'Rejected' },
        { value: 'cancelled', label: 'Cancelled' },
    ];

    const docFilterFields: DataTableFilterField[] = useMemo(() => {
        const fields: DataTableFilterField[] = [
            {
                key: 'doc_status',
                label: 'Status',
                type: 'select',
                placement: 'inline',
                allValue: 'all',
                allLabel: 'All Statuses',
                options: docStatusOptions,
            },
            {
                key: 'doc_sacrament_type',
                label: 'Sacrament',
                type: 'select',
                placement: 'inline',
                allValue: 'all',
                allLabel: 'All Sacraments',
                options: sacramentOptions,
            },
            {
                key: 'doc_date_from',
                label: 'From',
                type: 'date',
                placement: 'advanced',
                groupKey: 'doc_date_range',
                groupLabel: 'Date Filed',
            },
            {
                key: 'doc_date_to',
                label: 'To',
                type: 'date',
                placement: 'advanced',
                groupKey: 'doc_date_range',
                groupLabel: 'Date Filed',
            },
        ];

        if (parishes.length > 0) {
            fields.push({
                key: 'doc_parish_id',
                label: 'Target Parish',
                type: 'select',
                placement: 'advanced',
                allValue: '',
                allLabel: 'All Parishes',
                options: parishes.map((p) => ({ value: String(p.id), label: p.name })),
            });
        }

        return fields;
    }, [parishes]);

    const certColumns: DataTableColumn<CertificateRequest>[] = [
        {
            key: 'certificate_number',
            label: 'Cert / Order #',
            sortable: true,
            cellClassName: 'font-mono font-bold text-amber-800 text-xs whitespace-nowrap',
            render: (cert) => cert.certificate_number || `#ORD-${cert.id}`,
        },
        {
            key: 'person_name',
            label: 'Subject Person',
            sortable: true,
            cellClassName: 'font-bold text-slate-900 text-sm',
            render: (cert) => cert.record?.person?.full_name || 'N/A',
        },
        {
            key: 'sacrament_type',
            label: 'Sacrament',
            sortable: true,
            render: (cert) => (
                <span className="inline-block capitalize px-2 py-0.5 rounded text-2xs font-semibold bg-slate-100 border border-slate-200 text-slate-700">
                    {cert.record?.sacrament_type || 'N/A'}
                </span>
            ),
        },
        {
            key: 'requester_name',
            label: 'Requester',
            sortable: true,
            cellClassName: 'text-xs text-slate-700',
            render: (cert) => cert.requester_name,
        },
        {
            key: 'parish_name',
            label: 'Parish Jurisdiction',
            sortable: true,
            cellClassName: 'text-xs text-slate-700 max-w-[200px] truncate',
            render: (cert) => (
                <span title={cert.record?.originating_parish?.name}>{cert.record?.originating_parish?.name || 'N/A'}</span>
            ),
        },
        {
            key: 'created_at',
            label: 'Ordered Date',
            sortable: true,
            defaultVisible: false,
            cellClassName: 'text-xs text-slate-600 whitespace-nowrap font-mono',
            render: (cert) => (cert.created_at ? cert.created_at.slice(0, 10) : '—'),
        },
        {
            key: 'status',
            label: 'Status',
            sortable: true,
            cellClassName: 'whitespace-nowrap',
            render: (cert) => <StatusBadge status={cert.status} />,
        },
        {
            key: 'actions',
            label: 'Actions',
            align: 'right',
            hideable: false,
            cellClassName: 'whitespace-nowrap',
            render: (cert) => (
                <Link
                    href={`/certificates/${cert.id}`}
                    className="inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-amber-400 hover:text-slate-950 text-slate-800 text-xs font-bold transition-colors border border-slate-200 shadow-2xs"
                >
                    Inspect
                </Link>
            ),
        },
    ];

    const docColumns: DataTableColumn<DocumentRequest>[] = [
        {
            key: 'tracking_code',
            label: 'Tracking Code',
            sortable: true,
            cellClassName: 'font-mono font-bold text-amber-800 text-xs whitespace-nowrap',
            render: (doc) => doc.tracking_code,
        },
        {
            key: 'name_on_record',
            label: 'Name on Record',
            sortable: true,
            cellClassName: 'font-bold text-slate-900 text-sm',
            render: (doc) => doc.name_on_record,
        },
        {
            key: 'sacrament_type',
            label: 'Sacrament',
            sortable: true,
            render: (doc) => (
                <span className="inline-block capitalize px-2 py-0.5 rounded text-2xs font-semibold bg-slate-100 border border-slate-200 text-slate-700">
                    {doc.sacrament_type}
                </span>
            ),
        },
        {
            key: 'parish_name',
            label: 'Target Parish',
            sortable: true,
            cellClassName: 'text-xs text-slate-700 max-w-[200px] truncate',
            render: (doc) => (
                <span title={doc.targeted_parish?.name}>{doc.targeted_parish?.name || 'Curia Chancery'}</span>
            ),
        },
        {
            key: 'created_at',
            label: 'Date Filed',
            sortable: true,
            cellClassName: 'text-xs text-slate-600 whitespace-nowrap font-mono',
            render: (doc) => doc.created_at.slice(0, 10),
        },
        {
            key: 'status',
            label: 'Status',
            sortable: true,
            cellClassName: 'whitespace-nowrap',
            render: (doc) => renderWorkflowProgress(doc.status),
        },
        {
            key: 'actions',
            label: 'Actions',
            align: 'right',
            hideable: false,
            cellClassName: 'whitespace-nowrap',
            render: (doc) =>
                doc.certificate_request_id ? (
                    <div className="flex items-center gap-2 justify-end">
                        <Link
                            href={`/certificates/${doc.certificate_request_id}`}
                            className="inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors border border-slate-200 shadow-2xs"
                        >
                            View Order
                        </Link>
                        {doc.matched_record_id && (
                            <Link
                                href={`/certificate-templates/preview?record_id=${doc.matched_record_id}&document_request_id=${doc.id}&sacrament_type=${doc.sacrament_type}`}
                                target="_blank"
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-bold transition-colors shadow-2xs"
                                title="Generate official certificate with parish template"
                            >
                                <Award className="w-3.5 h-3.5" />
                                Generate Cert
                            </Link>
                        )}
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={() => {
                            setMatchModalDoc(doc);
                            setSelectedRecordId('');
                            setRecordSearch(doc.name_on_record || '');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold text-xs transition shadow-2xs cursor-pointer"
                    >
                        <LinkIcon className="w-3.5 h-3.5 text-slate-950" />
                        Match &amp; Order
                    </button>
                ),
        },
    ];

    const certGroupOptions: DataTableGroupOption<CertificateRequest>[] = [
        {
            value: 'status',
            label: 'Workflow Status',
            getGroup: (c) => ({ key: c.status, label: c.status.toUpperCase() }),
        },
        {
            value: 'sacrament_type',
            label: 'Sacrament',
            getGroup: (c) => {
                const st = c.record?.sacrament_type || 'unknown';
                return { key: st, label: st.toUpperCase() };
            },
        },
        {
            value: 'parish',
            label: 'Parish Jurisdiction',
            getGroup: (c) => {
                const p = c.record?.originating_parish?.name || 'Unknown Parish';
                return { key: p, label: p };
            },
        },
    ];

    const docGroupOptions: DataTableGroupOption<DocumentRequest>[] = [
        {
            value: 'status',
            label: 'Claim Status',
            getGroup: (d) => ({ key: d.status, label: d.status.toUpperCase() }),
        },
        {
            value: 'sacrament_type',
            label: 'Sacrament',
            getGroup: (d) => ({ key: d.sacrament_type || 'unknown', label: (d.sacrament_type || 'unknown').toUpperCase() }),
        },
        {
            value: 'parish',
            label: 'Target Parish',
            getGroup: (d) => {
                const p = d.targeted_parish?.name || 'Curia Chancery';
                return { key: p, label: p };
            },
        },
        {
            value: 'month',
            label: 'Month Filed',
            getGroup: (d) => {
                const m = d.created_at ? d.created_at.slice(0, 7) : '__none__';
                return { key: m, label: m === '__none__' ? 'Undated' : m };
            },
        },
    ];

    return (
        <PortalLayout
            title="Certificate Orders & Document Claims"
            subtitle="Processing queue for canonical certificates, public claims, and Archdiocesan seal issuance"
            activeTab="certificates"
        >
            <Head title="Certificate Orders & Claims - RCAL PIMS" />

            {/* Metric KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-3.5 shadow-xs">
                    <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                        <Clock className="w-6 h-6" />
                    </div>
                    <div>
                        <div className="text-2xl font-serif font-bold text-slate-900">{stats.open}</div>
                        <div className="text-xs text-slate-600 font-semibold">Open In-Flight</div>
                    </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-3.5 shadow-xs">
                    <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                        <AlertCircle className="w-6 h-6" />
                    </div>
                    <div>
                        <div className="text-2xl font-serif font-bold text-slate-900">{stats.pending}</div>
                        <div className="text-xs text-slate-600 font-semibold">Pending Review</div>
                    </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-3.5 shadow-xs">
                    <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                        <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <div>
                        <div className="text-2xl font-serif font-bold text-slate-900">{stats.issued}</div>
                        <div className="text-xs text-slate-600 font-semibold">Issued & Released</div>
                    </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-3.5 shadow-xs">
                    <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
                        <FileText className="w-6 h-6" />
                    </div>
                    <div>
                        <div className="text-2xl font-serif font-bold text-slate-900">{stats.rejected}</div>
                        <div className="text-xs text-slate-600 font-semibold">Rejected / Cancelled</div>
                    </div>
                </div>
            </div>

            {/* Instant Queue Tabs */}
            <div className="mb-6 flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200/80">
                    <button
                        type="button"
                        onClick={() => setCurrentTab('all')}
                        className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 cursor-pointer ${
                            currentTab === 'all'
                                ? 'bg-amber-500 text-slate-950 shadow-xs font-bold'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        All Orders ({stats.total})
                    </button>
                    <button
                        type="button"
                        onClick={() => setCurrentTab('internal')}
                        className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 cursor-pointer ${
                            currentTab === 'internal'
                                ? 'bg-amber-500 text-slate-950 shadow-xs font-bold'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        Staff Orders ({stats.cert_total})
                    </button>
                    <button
                        type="button"
                        onClick={() => setCurrentTab('parishioner')}
                        className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 cursor-pointer ${
                            currentTab === 'parishioner'
                                ? 'bg-amber-500 text-slate-950 shadow-xs font-bold'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        Parishioner Claims ({stats.doc_total})
                    </button>
                </div>
            </div>

            <div className="space-y-8">
                {/* Staff Certificate Orders Table */}
                {(currentTab === 'all' || currentTab === 'internal') && (
                    <DataTable<CertificateRequest>
                        title={
                            <>
                                <Award className="w-4 h-4 text-amber-600" />
                                <span>Official Certificate Orders (Staff Queue)</span>
                            </>
                        }
                        data={certificateRequests.data}
                        rowKey={(c) => c.id}
                        columns={certColumns}
                        mode="server"
                        endpoint="/certificates"
                        paramPrefix="cert_"
                        pageName="cert_page"
                        searchKey="cert_search"
                        filters={filters}
                        tableState={certTableState}
                        extraParams={{ tab: currentTab }}
                        searchPlaceholder="Search order #, requester, or subject name..."
                        filterFields={certFilterFields}
                        groupOptions={certGroupOptions}
                        groupSummaries={certGroupSummaries}
                        pagination={certificateRequests}
                        perPageOptions={[15, 25, 50, 100]}
                        itemLabel="orders"
                        emptyIcon={<Award className="w-9 h-9 text-slate-300" />}
                        emptyTitle="No certificate orders matching current filters."
                    />
                )}

                {/* Parishioner Document Claims Table */}
                {(currentTab === 'all' || currentTab === 'parishioner') && (
                    <DataTable<DocumentRequest>
                        title={
                            <>
                                <FileText className="w-4 h-4 text-blue-600" />
                                <span>Parishioner Document Claims (Public Portal)</span>
                            </>
                        }
                        data={documentRequests.data}
                        rowKey={(d) => d.id}
                        columns={docColumns}
                        mode="server"
                        endpoint="/certificates"
                        paramPrefix="doc_"
                        pageName="doc_page"
                        searchKey="doc_search"
                        filters={filters}
                        tableState={docTableState}
                        extraParams={{ tab: currentTab }}
                        searchPlaceholder="Search tracking code or name on record..."
                        filterFields={docFilterFields}
                        groupOptions={docGroupOptions}
                        groupSummaries={docGroupSummaries}
                        pagination={documentRequests}
                        perPageOptions={[15, 25, 50, 100]}
                        itemLabel="claims"
                        emptyIcon={<FileText className="w-9 h-9 text-slate-300" />}
                        emptyTitle="No parishioner claims matching current filters."
                    />
                )}
            </div>

            {/* Modal: Match Parishioner Claim to Canonical Record */}
            {matchModalDoc && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b1727]/75 backdrop-blur-xs"
                    onClick={() => setMatchModalDoc(null)}
                >
                    <div
                        className="w-full max-w-xl rounded-3xl bg-[#fcfaf5] border border-amber-500/20 shadow-2xl overflow-hidden text-[#0b1727] animate-auth-step"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="bg-[#0b1727] px-6 sm:px-7 py-5 flex items-center justify-between border-b-2 border-amber-500 text-white">
                            <div>
                                <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-400">
                                    Canonical Matching
                                </span>
                                <h3 className="font-serif font-bold text-base sm:text-lg text-white flex items-center gap-2 mt-0.5">
                                    <LinkIcon className="w-4 h-4 text-amber-400" />
                                    <span>Match Claim &amp; Initialize Certificate Order</span>
                                </h3>
                                <p className="text-xs text-slate-300 mt-0.5">
                                    Claim <span className="font-mono font-bold text-amber-300">{matchModalDoc.tracking_code}</span> ➔ certified ledger entry
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setMatchModalDoc(null)}
                                className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 sm:p-7 space-y-5">
                            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-2 gap-3 text-sm">
                                <div>
                                    <span className="text-slate-600 block text-xs font-medium">Subject Name:</span>
                                    <strong className="text-slate-900 text-sm">{matchModalDoc.name_on_record}</strong>
                                </div>
                                <div>
                                    <span className="text-slate-600 block text-xs font-medium">Sacrament:</span>
                                    <strong className="text-slate-900 capitalize text-sm">{matchModalDoc.sacrament_type}</strong>
                                </div>
                                <div>
                                    <span className="text-slate-600 block text-xs font-medium">Date of Birth:</span>
                                    <span className="text-slate-800 text-sm">{matchModalDoc.date_of_birth || 'Not specified'}</span>
                                </div>
                                <div>
                                    <span className="text-slate-600 block text-xs font-medium">Parishioner User:</span>
                                    <span className="text-slate-800 text-sm">
                                        {matchModalDoc.parishioner?.display_name || matchModalDoc.parishioner?.username || 'Guest'}
                                    </span>
                                </div>
                            </div>

                            <form onSubmit={handleMatchSubmit} className="space-y-4 text-sm">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1.5 text-sm">
                                        Select Canonical Register Entry to Link <span className="text-rose-600">*</span>
                                    </label>
                                    <div className="space-y-2.5">
                                        <div className="relative">
                                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                                            <input
                                                type="text"
                                                value={recordSearch}
                                                onChange={(e) => setRecordSearch(e.target.value)}
                                                placeholder="Filter candidate records by person name or citation..."
                                                className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 shadow-2xs text-sm"
                                            />
                                        </div>

                                        <select
                                            required
                                            size={5}
                                            value={selectedRecordId}
                                            onChange={(e) => setSelectedRecordId(e.target.value)}
                                            className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 shadow-2xs font-mono text-xs"
                                        >
                                            <option value="" disabled>
                                                -- Select matching ledger record below --
                                            </option>
                                            {availableRecords
                                                .filter((r) => {
                                                    if (!recordSearch) return true;
                                                    const s = recordSearch.toLowerCase();
                                                    const name = (
                                                        r.person?.full_name || `${r.person?.first_name} ${r.person?.last_name}`
                                                    ).toLowerCase();
                                                    const citation = `book ${r.book_number} page ${r.page_number} entry ${r.entry_number}`.toLowerCase();
                                                    return name.includes(s) || citation.includes(s);
                                                })
                                                .map((r) => (
                                                    <option key={r.id} value={r.id}>
                                                        #{r.id} • {r.person?.first_name} {r.person?.last_name} — {r.sacrament_type?.toUpperCase()} (Bk{' '}
                                                        {r.book_number}, Pg {r.page_number}, Entry {r.entry_number})
                                                    </option>
                                                ))}
                                        </select>
                                    </div>
                                    <span className="text-xs text-slate-600 mt-1.5 block">
                                        Matching links this claim directly to the canonical inscription and generates an active Certificate Order in the staff pipeline.
                                    </span>
                                </div>

                                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                                    <button type="button" onClick={() => setMatchModalDoc(null)} className="btn-cancel">
                                        Cancel
                                    </button>
                                    <button type="submit" disabled={!selectedRecordId || isMatching} className="btn-primary disabled:opacity-50">
                                        {isMatching ? 'Linking Order...' : 'Confirm Match & Initialize Certificate'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </PortalLayout>
    );
}
