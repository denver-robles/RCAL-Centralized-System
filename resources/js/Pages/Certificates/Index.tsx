import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import PortalLayout from '@/Layouts/PortalLayout';
import StatusBadge from '@/Components/StatusBadge';
import { CertificateRequest, DocumentRequest, PageProps, SacramentalRecord } from '@/types';
import { Award, FileText, CheckCircle2, Clock, AlertCircle, Search, Filter, X, Link as LinkIcon, ArrowRight, Church, Calendar, User } from 'lucide-react';

interface PaginatedData<T> {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    links: { url: string | null; label: string; active: boolean }[];
}

interface Props extends PageProps {
    certificateRequests: PaginatedData<CertificateRequest>;
    documentRequests: PaginatedData<DocumentRequest>;
    availableRecords?: SacramentalRecord[];
    filters: {
        tab: string;
        status: string;
        search: string;
    };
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

export default function Index({ certificateRequests, documentRequests, availableRecords = [], filters, stats }: Props) {
    const [currentTab, setCurrentTab] = useState<'all' | 'internal' | 'parishioner'>(
        (filters.tab as any) || 'all'
    );
    const [matchModalDoc, setMatchModalDoc] = useState<DocumentRequest | null>(null);
    const [selectedRecordId, setSelectedRecordId] = useState<string>('');
    const [recordSearch, setRecordSearch] = useState<string>('');
    const [isMatching, setIsMatching] = useState(false);

    const handleFilter = (updates: Partial<typeof filters>) => {
        router.get('/certificates', { ...filters, tab: currentTab, ...updates }, { preserveState: true, preserveScroll: true, replace: true });
    };

    const handleMatchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!matchModalDoc || !selectedRecordId) return;

        setIsMatching(true);
        router.post('/certificates/match-claim', {
            document_request_id: matchModalDoc.id,
            record_id: parseInt(selectedRecordId),
        }, {
            onFinish: () => {
                setIsMatching(false);
                setMatchModalDoc(null);
            },
        });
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
                    <span className="text-xs font-mono font-bold text-slate-600">
                        ({currentStep}/5)
                    </span>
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

    return (
        <PortalLayout
            title="Certificate Orders & Document Claims"
            subtitle="Processing queue for canonical certificates, public claims, and Archdiocesan seal issuance"
            activeTab="certificates"
        >
            <Head title="Certificate Orders & Claims - RCAL PIMS" />

            {/* Metric KPI Cards (Crisp White) */}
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

            {/* Filter controls and Instant Client-side Tabs */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 mb-6 shadow-xs space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    {/* Instant Tabs */}
                    <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200/80">
                        <button
                            type="button"
                            onClick={() => setCurrentTab('all')}
                            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${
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
                            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${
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
                            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${
                                currentTab === 'parishioner'
                                    ? 'bg-amber-500 text-slate-950 shadow-xs font-bold'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            Parishioner Claims ({stats.doc_total})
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
                            <option value="verified">Verified</option>
                            <option value="approved">Approved</option>
                            <option value="processing">Processing</option>
                            <option value="ready">Ready</option>
                            <option value="issued">Issued</option>
                            <option value="rejected">Rejected</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* List Table: Staff Certificate Orders */}
            {(currentTab === 'all' || currentTab === 'internal') && (
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs mb-6">
                    <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/80">
                        <div className="flex items-center gap-2 text-slate-800 text-xs font-bold uppercase tracking-wide">
                            <Award className="w-4 h-4 text-amber-600" />
                            Official Certificate Orders (Staff Queue)
                        </div>
                        <span className="text-xs text-slate-600 font-semibold">Total: {certificateRequests.total}</span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50/90 text-2xs uppercase tracking-wider font-bold text-slate-500 border-b border-slate-200">
                                <tr>
                                    <th className="py-3 px-5">Cert / Order #</th>
                                    <th className="py-3 px-4">Subject Person</th>
                                    <th className="py-3 px-4">Sacrament</th>
                                    <th className="py-3 px-4">Requester</th>
                                    <th className="py-3 px-4">Parish Jurisdiction</th>
                                    <th className="py-3 px-4">Status</th>
                                    <th className="py-3 px-5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {certificateRequests.data.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="text-center py-8 text-slate-500 text-sm">
                                            No certificate orders matching current filters.
                                        </td>
                                    </tr>
                                ) : (
                                    certificateRequests.data.map((cert) => (
                                        <tr key={cert.id} className="hover:bg-amber-50/20 transition-colors">
                                            <td className="py-3 px-5 font-mono font-bold text-amber-800 text-xs">
                                                {cert.certificate_number || `#ORD-${cert.id}`}
                                            </td>
                                            <td className="py-3 px-4 font-bold text-slate-900 text-sm">
                                                {cert.record?.person?.full_name || 'N/A'}
                                            </td>
                                            <td className="py-3 px-4 capitalize text-slate-700 text-xs">
                                                <span className="inline-block px-2 py-0.5 rounded text-2xs font-semibold bg-slate-100 border border-slate-200">
                                                    {cert.record?.sacrament_type || 'N/A'}
                                                </span>
                                            </td>
                                            <td className="py-3 px-4 text-xs text-slate-700">
                                                {cert.requester_name}
                                            </td>
                                            <td className="py-3 px-4 text-xs text-slate-700 max-w-[200px] truncate" title={cert.record?.originating_parish?.name}>
                                                {cert.record?.originating_parish?.name || 'N/A'}
                                            </td>
                                            <td className="py-3 px-4 whitespace-nowrap">
                                                <StatusBadge status={cert.status} />
                                            </td>
                                            <td className="py-3 px-5 text-right whitespace-nowrap">
                                                <Link
                                                    href={`/certificates/${cert.id}`}
                                                    className="inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-amber-400 hover:text-slate-950 text-slate-800 text-xs font-bold transition-colors border border-slate-200 shadow-2xs"
                                                >
                                                    Inspect
                                                </Link>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* List Table: Public Parishioner Document Claims */}
            {(currentTab === 'all' || currentTab === 'parishioner') && (
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs mb-6">
                    <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/80">
                        <div className="flex items-center gap-2 text-slate-800 text-xs font-bold uppercase tracking-wide">
                            <FileText className="w-4 h-4 text-blue-600" />
                            Parishioner Document Claims (Public Portal)
                        </div>
                        <span className="text-xs text-slate-600 font-semibold">Total: {documentRequests.total}</span>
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
                                {documentRequests.data.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="text-center py-8 text-slate-500 text-sm">
                                            No parishioner claims matching current filters.
                                        </td>
                                    </tr>
                                ) : (
                                    documentRequests.data.map((doc) => (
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
                                                {renderWorkflowProgress(doc.status)}
                                            </td>
                                            <td className="py-3 px-5 text-right whitespace-nowrap">
                                                {doc.certificate_request_id ? (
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
                                                                title="Generate official certificate with St. Joseph parish template"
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
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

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
                                <span className="text-slate-600 block text-xs font-medium">Parishioner User:</span>
                                <span className="text-slate-800 text-sm">{matchModalDoc.parishioner?.display_name || matchModalDoc.parishioner?.username || 'Guest'}</span>
                            </div>
                        </div>

                        {/* Select or Search Canonical Register Record */}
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
                                    Matching links this claim directly to the canonical inscription and generates an active Certificate Order in the staff pipeline.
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
