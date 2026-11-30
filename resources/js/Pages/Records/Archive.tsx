import React, { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import PortalLayout from '@/Layouts/PortalLayout';
import { PageProps, Parish, ParishionerCertificate, SacramentalRecord } from '@/types';
import {
    BookOpen,
    Check,
    Download,
    FileText,
    Globe,
    Search,
    ShieldCheck,
    Trash2,
    Upload,
    X,
} from 'lucide-react';

interface PaginatedData<T> {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    links: { url: string | null; label: string; active: boolean }[];
}

interface Props extends PageProps {
    records: PaginatedData<SacramentalRecord> | null;
    certificates: PaginatedData<ParishionerCertificate> | null;
    myParishRecords: PaginatedData<SacramentalRecord>;
    parishes: Parish[];
    totalSharedRecords: number;
    totalStoredCertificates: number;
    filters: {
        search: string;
        sacrament_type: string;
        parish_id: string;
        category: string;
        year: string;
        upload_search: string;
    };
}

const sacramentOptions = [
    { value: 'all', label: 'All sacraments' },
    { value: 'baptism', label: 'Baptism' },
    { value: 'confirmation', label: 'Confirmation' },
    { value: 'marriage', label: 'Matrimony' },
    { value: 'death', label: 'Death / Burial' },
    { value: 'first_communion', label: 'First Communion' },
    { value: 'other', label: 'Other' },
];

export default function Index({
    auth,
    records,
    certificates,
    myParishRecords,
    parishes,
    totalSharedRecords,
    totalStoredCertificates,
    filters,
}: Props) {
    const [uploadOpen, setUploadOpen] = useState(false);
    const [selectedRecord, setSelectedRecord] = useState<SacramentalRecord | null>(null);
    const [selectedRecordIds, setSelectedRecordIds] = useState<number[]>([]);
    const [search, setSearch] = useState(filters.search);
    const [sacramentType, setSacramentType] = useState(filters.sacrament_type);
    const [parishId, setParishId] = useState(filters.parish_id);
    const [category, setCategory] = useState(filters.category);
    const [year, setYear] = useState(filters.year);
    const [uploadSearch, setUploadSearch] = useState(filters.upload_search);
    const user = auth.user;

    const uploadForm = useForm({
        certificate_files: [] as File[],
        parishioner_name: '',
        sacrament_type: 'baptism',
        parish_id: user?.home_parish_id ? String(user.home_parish_id) : '',
        sacramental_record_id: '',
        event_date: '',
        citation: '',
        certificate_number: '',
        father_name: '',
        mother_name: '',
        spouse_name: '',
        remarks: '',
    });

    const applyFilters = (event: React.FormEvent) => {
        event.preventDefault();
        router.get(
            '/records/archive',
            {
                search,
                sacrament_type: sacramentType,
                parish_id: parishId,
                category,
                year,
                upload_search: uploadSearch,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const applyUploadSearch = (event: React.FormEvent) => {
        event.preventDefault();
        router.get(
            '/records/archive',
            { ...filters, upload_search: uploadSearch },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const toggleRecord = (recordId: number) => {
        setSelectedRecordIds((current) =>
            current.includes(recordId) ? current.filter((id) => id !== recordId) : [...current, recordId],
        );
    };

    const shareSelectedRecords = () => {
        if (selectedRecordIds.length === 0) {
            return;
        }

        router.post(
            '/global-search/share-multiple-records',
            { record_ids: selectedRecordIds },
            {
                preserveScroll: true,
                onSuccess: () => setSelectedRecordIds([]),
            },
        );
    };

    const submitUploads = (event: React.FormEvent) => {
        event.preventDefault();
        uploadForm.post('/global-search/batch-upload', {
            forceFormData: true,
            onSuccess: () => {
                uploadForm.reset();
                setUploadOpen(false);
            },
        });
    };

    const canManageParish = (targetParishId: number) =>
        Boolean(user?.is_archdiocese_wide || user?.home_parish_id === targetParishId);

    const formatName = (record: SacramentalRecord) =>
        record.person?.full_name ||
        [record.person?.first_name, record.person?.middle_name, record.person?.last_name].filter(Boolean).join(' ');

    const formatSize = (bytes: number) => {
        if (bytes >= 1024 * 1024) {
            return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
        }
        if (bytes >= 1024) {
            return `${(bytes / 1024).toFixed(1)} KB`;
        }
        return `${bytes} B`;
    };

    const renderPagination = <T,>(page: PaginatedData<T> | null) => {
        if (!page || page.last_page <= 1) {
            return null;
        }

        const formatPageLabel = (label: string) =>
            label.replace(/&laquo;/g, '‹').replace(/&raquo;/g, '›');

        return (
            <nav className="flex flex-wrap justify-end gap-1" aria-label="Pagination">
                {page.links.map((link, index) =>
                    link.url ? (
                        <Link
                            key={`${link.label}-${index}`}
                            href={link.url}
                            preserveScroll
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                                link.active
                                    ? 'bg-amber-500 text-slate-950'
                                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                        >
                            {formatPageLabel(link.label)}
                        </Link>
                    ) : (
                        <span
                            key={`${link.label}-${index}`}
                            className="rounded-lg border border-slate-100 px-3 py-1.5 text-xs text-slate-400"
                        >
                            {formatPageLabel(link.label)}
                        </span>
                    ),
                )}
            </nav>
        );
    };

    return (
        <PortalLayout
            title="Archdiocesan Archive"
            subtitle="Records and certificate files shared by authorized staff across parishes"
            activeTab="records"
        >
            <Head title="Archdiocesan Archive - RCAL PIMS" />

            <div className="space-y-6">
                <nav aria-label="Records views" className="inline-flex rounded-xl border border-slate-300 bg-slate-200/80 p-1">
                    <Link
                        href="/records"
                        className="rounded-lg px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-white hover:text-slate-900"
                    >
                        Parish Records
                    </Link>
                    <Link
                        href="/records/archive"
                        aria-current="page"
                        className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-xs"
                    >
                        Archdiocesan Archive
                    </Link>
                </nav>

                <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                            <Globe className="h-6 w-6" />
                        </div>
                        <div>
                            <h1 className="font-serif text-xl font-bold text-slate-900">Archdiocesan Archive</h1>
                            <p className="mt-1 text-sm text-slate-600">
                                Search records and certificate files explicitly shared by parishes across the archdiocese.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setUploadOpen(true)}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-xs transition hover:bg-amber-400"
                    >
                        <Upload className="h-4 w-4" />
                        Upload to Archive
                    </button>
                </section>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                        <div className="flex items-center gap-3">
                            <BookOpen className="h-5 w-5 text-amber-600" />
                            <div>
                                <div className="text-2xl font-bold text-slate-900">{totalSharedRecords}</div>
                                <div className="text-xs font-semibold text-slate-500">Shared sacramental records</div>
                            </div>
                        </div>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                        <div className="flex items-center gap-3">
                            <FileText className="h-5 w-5 text-sky-600" />
                            <div>
                                <div className="text-2xl font-bold text-slate-900">{totalStoredCertificates}</div>
                                <div className="text-xs font-semibold text-slate-500">Shared certificate files</div>
                            </div>
                        </div>
                    </div>
                </div>

                <form onSubmit={applyFilters} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs md:grid-cols-6">
                    <label className="relative md:col-span-2">
                        <span className="sr-only">Search names and record details</span>
                        <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                        <input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search names, citations, files..."
                            className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                        />
                    </label>
                    <select
                        value={sacramentType}
                        onChange={(event) => setSacramentType(event.target.value)}
                        className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                        aria-label="Filter by sacrament"
                    >
                        {sacramentOptions.map((option) => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                    </select>
                    <select
                        value={parishId}
                        onChange={(event) => setParishId(event.target.value)}
                        className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                        aria-label="Filter by parish"
                    >
                        <option value="all">All parishes</option>
                        {parishes.map((parish) => (
                            <option key={parish.id} value={parish.id}>{parish.name}</option>
                        ))}
                    </select>
                    <select
                        value={category}
                        onChange={(event) => setCategory(event.target.value)}
                        className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                        aria-label="Filter by category"
                    >
                        <option value="all">Records &amp; files</option>
                        <option value="records">Records only</option>
                        <option value="certificates">Files only</option>
                    </select>
                    <div className="flex gap-2 md:col-span-6">
                        <input
                            type="number"
                            min="1000"
                            max="9999"
                            value={year}
                            onChange={(event) => setYear(event.target.value)}
                            placeholder="Year"
                            aria-label="Filter by year"
                            className="w-32 rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                        />
                        <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-700">
                            Search
                        </button>
                    </div>
                </form>

                {records && (
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-4">
                            <div>
                                <h2 className="font-serif text-lg font-bold text-slate-900">Shared sacramental records</h2>
                                <p className="text-xs text-slate-500">{records.total} matching records</p>
                            </div>
                        </div>
                        <div className="divide-y divide-slate-100">
                            {records.data.length === 0 ? (
                                <p className="px-5 py-10 text-center text-sm text-slate-500">No shared records match these filters.</p>
                            ) : records.data.map((record) => (
                                <div key={record.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold capitalize text-amber-900">
                                                {record.sacrament_type}
                                            </span>
                                            <span className="text-xs font-mono text-slate-500">{record.citation}</span>
                                        </div>
                                        <h3 className="mt-1 font-semibold text-slate-900">{formatName(record) || 'Unnamed record'}</h3>
                                        <p className="mt-0.5 text-xs text-slate-600">
                                            {record.originating_parish?.name || 'Parish'} · {record.event_date}
                                        </p>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setSelectedRecord(record)}
                                            className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                        >
                                            View details
                                        </button>
                                        {record.originating_parish_id && canManageParish(record.originating_parish_id) && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (window.confirm('Remove this record from Global Search?')) {
                                                        router.post(`/global-search/unshare-record/${record.id}`, {}, { preserveScroll: true });
                                                    }
                                                }}
                                                className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
                                            >
                                                Unshare
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="border-t border-slate-200 p-4">{renderPagination(records)}</div>
                    </section>
                )}

                {certificates && (
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                        <div className="border-b border-slate-200 bg-slate-50 px-5 py-4">
                            <h2 className="font-serif text-lg font-bold text-slate-900">Parishioner certificate files</h2>
                            <p className="text-xs text-slate-500">{certificates.total} matching files</p>
                        </div>
                        <div className="divide-y divide-slate-100">
                            {certificates.data.length === 0 ? (
                                <p className="px-5 py-10 text-center text-sm text-slate-500">No shared certificate files match these filters.</p>
                            ) : certificates.data.map((certificate) => (
                                <div key={certificate.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="flex min-w-0 items-start gap-3">
                                        <FileText className="mt-1 h-5 w-5 shrink-0 text-sky-600" />
                                        <div className="min-w-0">
                                            <h3 className="truncate font-semibold text-slate-900">{certificate.parishioner_name}</h3>
                                            <p className="text-xs capitalize text-slate-600">
                                                {certificate.sacrament_type.replace('_', ' ')}
                                                {certificate.event_date ? ` · ${certificate.event_date}` : ''}
                                                {certificate.citation ? ` · ${certificate.citation}` : ''}
                                            </p>
                                            <p className="mt-1 truncate text-xs text-slate-500">
                                                {certificate.file_name} · {formatSize(certificate.file_size)} · {certificate.parish?.name || 'Parish'}
                                            </p>
                                            {certificate.remarks && <p className="mt-1 text-xs text-slate-500">{certificate.remarks}</p>}
                                        </div>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-2">
                                        {(certificate.mime_type === 'application/pdf' || certificate.mime_type.startsWith('image/')) && (
                                            <a
                                                href={`/global-search/certificates/${certificate.id}/download?inline=1`}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                            >
                                                View
                                            </a>
                                        )}
                                        <a
                                            href={`/global-search/certificates/${certificate.id}/download`}
                                            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700"
                                        >
                                            <Download className="h-3.5 w-3.5" />
                                            Download
                                        </a>
                                        {canManageParish(certificate.parish_id) && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (window.confirm(`Permanently delete ${certificate.file_name}?`)) {
                                                        router.delete(`/global-search/certificates/${certificate.id}`, { preserveScroll: true });
                                                    }
                                                }}
                                                className="rounded-lg border border-rose-200 p-2 text-rose-700 hover:bg-rose-50"
                                                aria-label={`Delete ${certificate.file_name}`}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="border-t border-slate-200 p-4">{renderPagination(certificates)}</div>
                    </section>
                )}

                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                    <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h2 className="font-serif text-lg font-bold text-slate-900">Share your parish records</h2>
                            <p className="text-xs text-slate-500">Select records to make them viewable to authorized staff across parishes.</p>
                        </div>
                        <button
                            type="button"
                            onClick={shareSelectedRecords}
                            disabled={selectedRecordIds.length === 0}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            <ShieldCheck className="h-4 w-4" />
                            Share selected ({selectedRecordIds.length})
                        </button>
                    </div>
                    <form onSubmit={applyUploadSearch} className="flex gap-2 border-b border-slate-100 p-4">
                        <input
                            value={uploadSearch}
                            onChange={(event) => setUploadSearch(event.target.value)}
                            placeholder="Find an unshared record by name..."
                            aria-label="Search unshared parish records"
                            className="w-full max-w-sm rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                        <button type="submit" className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                            Find
                        </button>
                    </form>
                    <div className="divide-y divide-slate-100">
                        {myParishRecords.data.length === 0 ? (
                            <p className="px-5 py-8 text-center text-sm text-slate-500">No unshared records found for your search.</p>
                        ) : myParishRecords.data.map((record) => (
                            <label key={record.id} className="flex cursor-pointer items-center gap-3 px-5 py-3 hover:bg-slate-50">
                                <input
                                    type="checkbox"
                                    checked={selectedRecordIds.includes(record.id)}
                                    onChange={() => toggleRecord(record.id)}
                                    className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                                />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm font-semibold text-slate-900">{formatName(record) || 'Unnamed record'}</span>
                                    <span className="block text-xs capitalize text-slate-500">
                                        {record.sacrament_type} · {record.event_date} · {record.citation}
                                    </span>
                                </span>
                                <span className="hidden text-xs text-slate-500 sm:block">{record.originating_parish?.name}</span>
                                {selectedRecordIds.includes(record.id) && <Check className="h-4 w-4 text-emerald-700" />}
                            </label>
                        ))}
                    </div>
                    <div className="flex flex-col gap-3 border-t border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <span className="text-xs text-slate-500">{myParishRecords.total} records available to share</span>
                        {renderPagination(myParishRecords)}
                    </div>
                </section>
            </div>

            {uploadOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
                    <form onSubmit={submitUploads} className="my-auto w-full max-w-3xl space-y-4 rounded-2xl bg-white p-5 shadow-2xl sm:p-7">
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <h2 className="font-serif text-xl font-bold text-slate-900">Upload certificate files</h2>
                                <p className="mt-1 text-sm text-slate-600">Files are stored privately and made available to authorized parish staff.</p>
                            </div>
                            <button type="button" onClick={() => setUploadOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close upload dialog">
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {Object.values(uploadForm.errors).some(Boolean) && (
                            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                                {Object.values(uploadForm.errors).filter(Boolean).map((error, index) => (
                                    <p key={`${error}-${index}`}>{error}</p>
                                ))}
                            </div>
                        )}

                        <div className="grid gap-3 sm:grid-cols-2">
                            <label className="sm:col-span-2">
                                <span className="mb-1 block text-xs font-bold text-slate-700">Certificate files (up to 10, 15 MB each)</span>
                                <input
                                    type="file"
                                    multiple
                                    accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"
                                    onChange={(event) => uploadForm.setData('certificate_files', Array.from(event.target.files || []))}
                                    className="block w-full rounded-xl border border-slate-300 p-2 text-sm"
                                />
                                {uploadForm.errors.certificate_files && <span className="mt-1 block text-xs text-rose-700">{uploadForm.errors.certificate_files}</span>}
                                {uploadForm.data.certificate_files.length > 0 && (
                                    <span className="mt-1 block text-xs text-slate-500">{uploadForm.data.certificate_files.length} file(s) selected</span>
                                )}
                            </label>
                            <label>
                                <span className="mb-1 block text-xs font-bold text-slate-700">Parishioner name *</span>
                                <input
                                    required
                                    value={uploadForm.data.parishioner_name}
                                    onChange={(event) => uploadForm.setData('parishioner_name', event.target.value)}
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>
                            <label>
                                <span className="mb-1 block text-xs font-bold text-slate-700">Sacrament *</span>
                                <select
                                    value={uploadForm.data.sacrament_type}
                                    onChange={(event) => uploadForm.setData('sacrament_type', event.target.value)}
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                >
                                    {sacramentOptions.filter((option) => option.value !== 'all').map((option) => (
                                        <option key={option.value} value={option.value}>{option.label}</option>
                                    ))}
                                </select>
                            </label>
                            {user?.is_archdiocese_wide && (
                                <label>
                                    <span className="mb-1 block text-xs font-bold text-slate-700">Parish *</span>
                                    <select
                                        required
                                        value={uploadForm.data.parish_id}
                                        onChange={(event) => uploadForm.setData('parish_id', event.target.value)}
                                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                    >
                                        <option value="">Select parish</option>
                                        {parishes.map((parish) => <option key={parish.id} value={parish.id}>{parish.name}</option>)}
                                    </select>
                                </label>
                            )}
                            <label>
                                <span className="mb-1 block text-xs font-bold text-slate-700">Event date</span>
                                <input
                                    type="date"
                                    value={uploadForm.data.event_date}
                                    onChange={(event) => uploadForm.setData('event_date', event.target.value)}
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>
                            <label>
                                <span className="mb-1 block text-xs font-bold text-slate-700">Certificate number</span>
                                <input
                                    value={uploadForm.data.certificate_number}
                                    onChange={(event) => uploadForm.setData('certificate_number', event.target.value)}
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>
                            <label>
                                <span className="mb-1 block text-xs font-bold text-slate-700">Book citation</span>
                                <input
                                    value={uploadForm.data.citation}
                                    onChange={(event) => uploadForm.setData('citation', event.target.value)}
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>
                            <label>
                                <span className="mb-1 block text-xs font-bold text-slate-700">Father&apos;s name</span>
                                <input
                                    value={uploadForm.data.father_name}
                                    onChange={(event) => uploadForm.setData('father_name', event.target.value)}
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>
                            <label>
                                <span className="mb-1 block text-xs font-bold text-slate-700">Mother&apos;s name</span>
                                <input
                                    value={uploadForm.data.mother_name}
                                    onChange={(event) => uploadForm.setData('mother_name', event.target.value)}
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>
                            <label>
                                <span className="mb-1 block text-xs font-bold text-slate-700">Spouse&apos;s name</span>
                                <input
                                    value={uploadForm.data.spouse_name}
                                    onChange={(event) => uploadForm.setData('spouse_name', event.target.value)}
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>
                            <label className="sm:col-span-2">
                                <span className="mb-1 block text-xs font-bold text-slate-700">Remarks</span>
                                <textarea
                                    rows={2}
                                    value={uploadForm.data.remarks}
                                    onChange={(event) => uploadForm.setData('remarks', event.target.value)}
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                />
                            </label>
                        </div>

                        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                            <button type="button" onClick={() => setUploadOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={uploadForm.processing || uploadForm.data.certificate_files.length === 0}
                                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                            >
                                <Upload className="h-4 w-4" />
                                {uploadForm.processing ? 'Uploading...' : 'Upload and share'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {selectedRecord && (
                <div
                    className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4"
                    onClick={() => setSelectedRecord(null)}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="global-record-title"
                        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wide text-amber-700">{selectedRecord.sacrament_type}</p>
                                <h2 id="global-record-title" className="mt-1 font-serif text-xl font-bold text-slate-900">
                                    {formatName(selectedRecord) || 'Unnamed record'}
                                </h2>
                                <p className="mt-1 text-xs text-slate-500">
                                    {selectedRecord.originating_parish?.name} · {selectedRecord.citation}
                                </p>
                            </div>
                            <button type="button" onClick={() => setSelectedRecord(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close record details">
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                            <div><dt className="text-xs text-slate-500">Event date</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{selectedRecord.event_date}</dd></div>
                            <div><dt className="text-xs text-slate-500">Officiating clergy</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{selectedRecord.performed_by_clergy?.titled_name || selectedRecord.performed_by_clergy?.full_name || 'Not specified'}</dd></div>
                            <div><dt className="text-xs text-slate-500">Book / Page / Entry</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{selectedRecord.book_number} / {selectedRecord.page_number} / {selectedRecord.entry_number}</dd></div>
                            <div><dt className="text-xs text-slate-500">Place of event</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{selectedRecord.place_of_event || 'Not specified'}</dd></div>
                            <div><dt className="text-xs text-slate-500">Father</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{selectedRecord.person?.father_name || 'Not specified'}</dd></div>
                            <div><dt className="text-xs text-slate-500">Mother</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{selectedRecord.person?.mother_name || 'Not specified'}</dd></div>
                            {selectedRecord.spouse && <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Spouse</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{selectedRecord.spouse.full_name}</dd></div>}
                            {(selectedRecord.godparents || selectedRecord.witnesses) && (
                                <div className="sm:col-span-2">
                                    <dt className="text-xs text-slate-500">Godparents / witnesses</dt>
                                    <dd className="mt-1 text-sm font-semibold text-slate-900">{selectedRecord.godparents || selectedRecord.witnesses}</dd>
                                </div>
                            )}
                            {selectedRecord.register_notes && <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Register notes</dt><dd className="mt-1 text-sm text-slate-800">{selectedRecord.register_notes}</dd></div>}
                        </dl>
                        <div className="mt-5 flex justify-end">
                            <button type="button" onClick={() => setSelectedRecord(null)} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-slate-700">Close</button>
                        </div>
                    </section>
                </div>
            )}
        </PortalLayout>
    );
}
