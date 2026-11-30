import React, { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import PortalLayout from '@/Layouts/PortalLayout';
import StatusBadge from '@/Components/StatusBadge';
import {
    DataTableColumn,
    DataTableFilterField,
    DataTableGroupOption,
    DataTableGroupSummary,
    DataTablePagination,
    DataTableState,
} from '@/Components/DataTable';
import { CertificateRequest, DocumentRequest, PageProps, Parish, SacramentalRecord } from '@/types';
import {
    Award,
    FileText,
    CheckCircle2,
    Clock,
    AlertCircle,
    Search,
    Filter,
    X,
    Link as LinkIcon,
    ArrowRight,
    ArrowLeft,
    Printer,
    Church,
    Calendar,
    User,
    XCircle,
    AlertTriangle,
} from 'lucide-react';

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
        doc_completed?: number;
        doc_pending?: number;
    };
}

export default function Index({ certificateRequests, documentRequests, availableRecords = [], parishes = [], filters, stats }: Props) {
    const [currentTab, setCurrentTab] = useState<'all' | 'pending' | 'completed'>(
        (filters.tab as any) === 'pending' ? 'pending' : (filters.tab as any) === 'completed' ? 'completed' : 'all'
    );
    const [matchModalDoc, setMatchModalDoc] = useState<DocumentRequest | null>(null);
    const [selectedRecordId, setSelectedRecordId] = useState<string>('');
    const [recordSearch, setRecordSearch] = useState<string>('');
    const [isMatching, setIsMatching] = useState(false);

    const [rejectModalDoc, setRejectModalDoc] = useState<DocumentRequest | null>(null);
    const [rejectReason, setRejectReason] = useState<string>('');
    const [isRejecting, setIsRejecting] = useState(false);

    const handleFilter = (updates: Partial<typeof filters>) => {
        router.get('/certificates', { ...filters, tab: currentTab, ...updates }, { preserveState: true, preserveScroll: true, replace: true });
    };

    const switchTab = (tab: 'all' | 'pending' | 'completed') => {
        setCurrentTab(tab);
        router.get('/certificates', { ...filters, tab }, { preserveState: true, preserveScroll: true, replace: true });
    };

    const isPendingDoc = (status: string) => !['completed', 'rejected', 'cancelled'].includes(status);

    const displayedDocs = currentTab === 'pending'
        ? documentRequests.data.filter((d) => isPendingDoc(d.status))
        : currentTab === 'completed'
        ? documentRequests.data.filter((d) => d.status === 'completed')
        : documentRequests.data;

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

    const handleRejectSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!rejectModalDoc || !rejectReason.trim()) return;

        setIsRejecting(true);
        router.post('/certificates/reject-claim', {
            document_request_id: rejectModalDoc.id,
            reason: rejectReason.trim(),
        }, {
            onFinish: () => {
                setIsRejecting(false);
                setRejectModalDoc(null);
                setRejectReason('');
            },
        });
    };

    const renderWorkflowProgress = (status: string, reason?: string | null) => {
        const stages = ['pending', 'verified', 'approved', 'ready', 'issued'];
        const idx = stages.indexOf(status);
        if (status === 'completed' || status === 'issued' || status === 'rejected' || status === 'cancelled') {
            return (
                <div className="flex flex-col gap-1 items-start">
                    <StatusBadge status={status} />
                    {reason && (
                        <span className="text-[11px] text-rose-700 max-w-[200px] truncate" title={reason}>
                            Reason: {reason}
                        </span>
                    )}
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
            title="Parishioner Document Claims"
            subtitle="Processing and fulfillment queue for sacramental certificate claims submitted by parishioners"
            activeTab="certificates"
        >
            <Head title="Parishioner Document Claims — RCAL PIMS" />

            {/* Certificate Services Navigation Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 bg-white border border-slate-200 rounded-2xl px-5 py-3 shadow-xs">
                <div className="flex items-center gap-2">
                    <Link
                        href="/certificate-templates"
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100/80 border border-amber-200 transition-colors"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Back to Certificate Generator &amp; Templates</span>
                    </Link>
                </div>

                <div className="flex items-center gap-2">
                    <Link
                        href="/certificate-templates/preview?sacrament_type=baptism"
                        className="btn-cancel text-xs !py-1.5 !px-3.5"
                    >
                        <Printer className="w-3.5 h-3.5 text-amber-600" />
                        <span>Open Certificate Generator</span>
                    </Link>
                </div>
            </div>

            {/* Filter controls and Instant Client-side Tabs */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 mb-6 shadow-xs space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    {/* Instant Tabs */}
                    <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200/80">
                        <button
                            type="button"
                            onClick={() => switchTab('all')}
                            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${
                                currentTab === 'all'
                                    ? 'bg-amber-500 text-slate-950 shadow-xs font-bold'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            All Claims ({stats.doc_total || documentRequests.total})
                        </button>
                        <button
                            type="button"
                            onClick={() => switchTab('pending')}
                            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${
                                currentTab === 'pending'
                                    ? 'bg-amber-500 text-slate-950 shadow-xs font-bold'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            <span>Pending Review</span>
                            <span
                                className={`px-2 py-0.5 rounded-full text-xs font-bold transition-colors ${
                                    currentTab === 'pending'
                                        ? 'bg-slate-950 text-amber-300'
                                        : (stats.doc_pending ?? stats.pending) > 0
                                        ? 'bg-amber-200 text-amber-900'
                                        : 'bg-slate-200 text-slate-700'
                                }`}
                            >
                                {stats.doc_pending ?? stats.pending}
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={() => switchTab('completed')}
                            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${
                                currentTab === 'completed'
                                    ? 'bg-amber-500 text-slate-950 shadow-xs font-bold'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            Completed ({stats.doc_completed ?? stats.issued})
                        </button>
                    </div>

                    {/* Search, Filter & View Toggle */}
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="relative">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                            <input
                                type="text"
                                placeholder="Search by name or tracking #..."
                                defaultValue={filters.search}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        handleFilter({ search: (e.target as HTMLInputElement).value });
                                    }
                                }}
                                className="bg-white border border-slate-300 text-slate-900 rounded-lg pl-9 pr-3 py-2 text-sm w-64 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none transition-colors"
                            />
                        </div>

                        <select
                            value={filters.status}
                            onChange={(e) => handleFilter({ status: e.target.value })}
                            className="bg-white border border-slate-300 text-slate-800 rounded-lg px-3 py-2 text-sm focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none transition-colors"
                        >
                            <option value="all">All Statuses</option>
                            <option value="pending">Pending</option>
                            <option value="under_review">Under Review</option>
                            <option value="processing">Processing</option>
                            <option value="ready">Ready</option>
                            <option value="completed">Completed</option>
                            <option value="rejected">Rejected</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* List Table: Parishioner Document Claims */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs mb-6">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/80">
                    <div className="flex items-center gap-2 text-slate-800 text-xs font-bold uppercase tracking-wide">
                        <FileText className="w-4 h-4 text-amber-600" />
                        <span>
                            {currentTab === 'pending'
                                ? 'Pending Parishioner Claims Awaiting Review'
                                : currentTab === 'completed'
                                ? 'Completed & Released Parishioner Claims'
                                : 'Parishioner Document Claims Queue'}
                        </span>
                    </div>
                    <span className="text-xs text-slate-600 font-semibold">
                        Total: {currentTab === 'pending' ? (stats.doc_pending ?? displayedDocs.length) : currentTab === 'completed' ? (stats.doc_completed ?? displayedDocs.length) : (stats.doc_total || documentRequests.total)}
                    </span>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50/90 text-2xs uppercase tracking-wider font-bold text-slate-500 border-b border-slate-200">
                            <tr>
                                <th className="py-3 px-5">Tracking Code</th>
                                <th className="py-3 px-4">Name on Record</th>
                                <th className="py-3 px-4">Sacrament</th>
                                <th className="py-3 px-4">Target Parish</th>
                                <th className="py-3 px-4">Date Filed</th>
                                <th className="py-3 px-4">Status</th>
                                <th className="py-3 px-5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {displayedDocs.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="text-center py-8 text-slate-500 text-sm">
                                        {currentTab === 'pending'
                                            ? 'No pending parishioner claims awaiting review.'
                                            : currentTab === 'completed'
                                            ? 'No completed claims found.'
                                            : 'No parishioner claims matching current filters.'}
                                    </td>
                                </tr>
                            ) : (
                                displayedDocs.map((doc) => (
                                    <tr key={doc.id} className="hover:bg-amber-50/20 transition-colors">
                                        <td className="py-3 px-5 font-mono font-bold text-amber-800 text-xs">
                                            {doc.tracking_code}
                                        </td>
                                        <td className="py-3 px-4 font-bold text-slate-900 text-sm">{doc.name_on_record}</td>
                                        <td className="py-3 px-4 capitalize text-slate-700 text-xs">
                                            <span className="inline-block px-2 py-0.5 rounded text-2xs font-semibold bg-slate-100 border border-slate-200">
                                                {doc.sacrament_type}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4 text-xs text-slate-700 max-w-[200px] truncate" title={doc.targeted_parish?.name}>
                                            {doc.targeted_parish?.name || 'Curia Chancery'}
                                        </td>
                                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                                            {doc.created_at.slice(0, 10)}
                                        </td>
                                        <td className="py-3 px-4 whitespace-nowrap">
                                            {renderWorkflowProgress(doc.status, doc.rejection_reason)}
                                        </td>
                                        <td className="py-3 px-5 text-right whitespace-nowrap">
                                            <div className="flex items-center gap-2 justify-end">
                                                {doc.certificate_request_id ? (
                                                    <>
                                                        <Link
                                                            href={`/certificates/${doc.certificate_request_id}`}
                                                            className="inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors border border-slate-200 shadow-2xs"
                                                        >
                                                            View Claim
                                                        </Link>
                                                        {doc.matched_record_id && (
                                                            <Link
                                                                href={`/certificate-templates/preview?record_id=${doc.matched_record_id}&document_request_id=${doc.id}&sacrament_type=${doc.sacrament_type}`}
                                                                target="_blank"
                                                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-bold transition-colors shadow-2xs"
                                                                title="Generate official certificate with St. Joseph parish template"
                                                            >
                                                                <Award className="w-3.5 h-3.5" />
                                                                Generate Cert
                                                            </Link>
                                                        )}
                                                    </>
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
                                                        Match to Record
                                                    </button>
                                                )}

                                                {!['completed', 'rejected', 'cancelled'].includes(doc.status) && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setRejectModalDoc(doc);
                                                            setRejectReason('');
                                                        }}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-800 border border-rose-200 text-xs font-semibold transition shadow-2xs cursor-pointer"
                                                        title="Reject this document claim"
                                                    >
                                                        <XCircle className="w-3.5 h-3.5 text-rose-600" />
                                                        <span>Reject</span>
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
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
                                    <span>Match Claim to Canonical Register Record</span>
                                </h3>
                                <p className="text-xs text-slate-300 mt-0.5">
                                    Claim <span className="font-mono font-bold text-amber-300">{matchModalDoc.tracking_code}</span> ➔ certified ledger entry
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setMatchModalDoc(null)}
                                className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 sm:p-7 space-y-5">
                            {/* Claim Summary */}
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
                                    <span className="text-slate-600 block text-xs font-medium">Father:</span>
                                    <span className="text-slate-800 text-sm">{matchModalDoc.father_name || 'Not specified'}</span>
                                </div>
                                <div>
                                    <span className="text-slate-600 block text-xs font-medium">Mother:</span>
                                    <span className="text-slate-800 text-sm">{matchModalDoc.mother_name || 'Not specified'}</span>
                                </div>
                                <div>
                                    <span className="text-slate-600 block text-xs font-medium">Target Parish:</span>
                                    <span className="text-slate-800 text-sm">{matchModalDoc.targeted_parish?.name || 'Curia Chancery'}</span>
                                </div>
                            </div>

                            <form onSubmit={handleMatchSubmit} className="space-y-4">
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
                                            <option value="" disabled>-- Select matching ledger record below --</option>
                                            {availableRecords
                                                .filter((r) => {
                                                    if (!recordSearch) return true;
                                                    const s = recordSearch.toLowerCase();
                                                    const name = (r.person?.full_name || `${r.person?.first_name} ${r.person?.last_name}`).toLowerCase();
                                                    const citation = `book ${r.book_number} page ${r.page_number} entry ${r.entry_number}`.toLowerCase();
                                                    return name.includes(s) || citation.includes(s);
                                                })
                                                .map((r) => (
                                                    <option key={r.id} value={r.id}>
                                                        #{r.id} • {r.person?.first_name} {r.person?.last_name} — {r.sacrament_type?.toUpperCase()} (Bk {r.book_number}, Pg {r.page_number}, Entry {r.entry_number})
                                                    </option>
                                                ))}
                                        </select>
                                    </div>
                                    <span className="text-xs text-slate-600 mt-1.5 block">
                                        Matching links this claim directly to the verified canonical inscription in the parish register.
                                    </span>
                                </div>

                                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                                    <button
                                        type="button"
                                        onClick={() => setMatchModalDoc(null)}
                                        className="btn-cancel"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={!selectedRecordId || isMatching}
                                        className="btn-primary disabled:opacity-50"
                                    >
                                        {isMatching ? 'Linking Record...' : 'Confirm Match to Record'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal: Reject Parishioner Document Claim */}
            {rejectModalDoc && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b1727]/75 backdrop-blur-xs"
                    onClick={() => setRejectModalDoc(null)}
                >
                    <div
                        className="w-full max-w-lg rounded-3xl bg-[#fcfaf5] border border-rose-500/20 shadow-2xl overflow-hidden text-[#0b1727] animate-auth-step"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="bg-[#0b1727] px-6 sm:px-7 py-5 flex items-center justify-between border-b-2 border-rose-500 text-white">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-rose-300">
                                    <AlertTriangle className="w-5 h-5 text-rose-400" />
                                </div>
                                <div>
                                    <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-rose-400">
                                        Document Claim Disapproval
                                    </span>
                                    <h3 className="font-serif font-bold text-base sm:text-lg text-white">
                                        Reject Document Claim
                                    </h3>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setRejectModalDoc(null)}
                                className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 sm:p-7 space-y-4">
                            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-xs text-slate-700">
                                <div className="flex justify-between">
                                    <span className="text-slate-500 font-semibold">Tracking Code:</span>
                                    <span className="font-mono font-bold text-slate-900">{rejectModalDoc.tracking_code}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500 font-semibold">Subject Name:</span>
                                    <span className="font-bold text-slate-900">{rejectModalDoc.name_on_record}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500 font-semibold">Sacrament:</span>
                                    <span className="capitalize font-semibold text-slate-900">{rejectModalDoc.sacrament_type}</span>
                                </div>
                            </div>

                            <form onSubmit={handleRejectSubmit} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                        Mandatory Rejection Reason <span className="text-rose-600">*</span>
                                    </label>
                                    <p className="text-xs text-slate-500 mb-2">
                                        Please explain why this claim cannot be fulfilled. This message will be displayed directly to the parishioner on their portal tracker.
                                    </p>
                                    <textarea
                                        rows={4}
                                        value={rejectReason}
                                        onChange={(e) => setRejectReason(e.target.value)}
                                        placeholder="e.g., The date of sacrament provided does not match our parish register entries, or valid government-issued identification was not attached."
                                        required
                                        className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl p-3 text-sm focus:border-rose-500 focus:ring-1 focus:ring-rose-500 outline-none transition-colors"
                                    />
                                </div>

                                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                                    <button
                                        type="button"
                                        onClick={() => setRejectModalDoc(null)}
                                        className="btn-cancel"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isRejecting || !rejectReason.trim()}
                                        className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 shadow-sm cursor-pointer"
                                    >
                                        {isRejecting ? 'Rejecting...' : 'Confirm Rejection'}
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
