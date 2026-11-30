import React, { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import PortalLayout from '@/Layouts/PortalLayout';
import FilterPopover from '@/Components/FilterPopover';
import type { FilterPopoverCategory } from '@/Components/FilterPopover';
import { Clergy, PageProps, Parish, ParishionerCertificate, SacramentalRecord } from '@/types';
import {
    ArrowLeft,
    BookOpen,
    Calendar,
    Download,
    FileText,
    Hash,
    Search,
    Tag,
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
    parishes: Parish[];
    clergy: Clergy[];
    totalSharedRecords: number;
    totalStoredCertificates: number;
    filters: {
        search: string;
        sacrament_type: string;
        parish_id: string;
        category: string;
        year: string;
        status: string;
        clergy_id: string;
        book: string;
        page_number: string;
        entry: string;
        date_from: string;
        date_to: string;
        sort_by: string;
        sort_direction: string;
    };
}

type SelectableFilterKey =
    | 'sacrament_type'
    | 'parish_id'
    | 'category'
    | 'status'
    | 'clergy_id'
    | 'sort_by'
    | 'sort_direction';

const sacramentOptions = [
    { value: 'all', label: 'All sacraments' },
    { value: 'baptism', label: 'Baptism' },
    { value: 'confirmation', label: 'Confirmation' },
    { value: 'marriage', label: 'Matrimony' },
    { value: 'death', label: 'Death / Burial' },
    { value: 'first_communion', label: 'First Communion' },
    { value: 'other', label: 'Other' },
];

const sacramentLabel = (type: string) =>
    sacramentOptions.find((option) => option.value === type)?.label || type.replace(/_/g, ' ');

export default function Index({
    auth,
    records,
    certificates,
    parishes,
    clergy,
    totalSharedRecords,
    totalStoredCertificates,
    filters,
}: Props) {
    const [uploadOpen, setUploadOpen] = useState(false);
    const [selectedRecord, setSelectedRecord] = useState<SacramentalRecord | null>(null);
    const [search, setSearch] = useState(filters.search);
    const [sacramentType, setSacramentType] = useState(filters.sacrament_type);
    const [parishId, setParishId] = useState(filters.parish_id);
    const [category, setCategory] = useState(filters.category);
    const [year, setYear] = useState(filters.year);
    const [status, setStatus] = useState(filters.status);
    const [clergyId, setClergyId] = useState(filters.clergy_id);
    const [book, setBook] = useState(filters.book);
    const [pageNumber, setPageNumber] = useState(filters.page_number);
    const [entry, setEntry] = useState(filters.entry);
    const [dateFrom, setDateFrom] = useState(filters.date_from);
    const [dateTo, setDateTo] = useState(filters.date_to);
    const [sortBy, setSortBy] = useState(filters.sort_by);
    const [sortDirection, setSortDirection] = useState(filters.sort_direction);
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

    const applyFilterQuery = (overrides: Record<string, string> = {}) => {
        router.get(
            '/records/archive',
            {
                search,
                sacrament_type: sacramentType,
                parish_id: parishId,
                category,
                year,
                status,
                clergy_id: clergyId,
                book,
                page_number: pageNumber,
                entry,
                date_from: dateFrom,
                date_to: dateTo,
                sort_by: sortBy,
                sort_direction: sortDirection,
                ...overrides,
                records_page: 1,
                certificates_page: 1,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const applyFilters = (event: React.FormEvent) => {
        event.preventDefault();
        applyFilterQuery();
    };

    const updateSelectableFilter = (key: SelectableFilterKey, value: string, defaultValue: string) => {
        const nextValue = value || defaultValue;

        switch (key) {
            case 'sacrament_type':
                setSacramentType(nextValue);
                break;
            case 'parish_id':
                setParishId(nextValue);
                break;
            case 'category':
                setCategory(nextValue);
                break;
            case 'status':
                setStatus(nextValue);
                break;
            case 'clergy_id':
                setClergyId(nextValue);
                break;
            case 'sort_by':
                setSortBy(nextValue);
                break;
            case 'sort_direction':
                setSortDirection(nextValue);
                break;
        }

        applyFilterQuery({ [key]: nextValue });
    };

    const clearFilters = () => {
        setSearch('');
        setSacramentType('all');
        setParishId('all');
        setCategory('all');
        setYear('');
        setStatus('all');
        setClergyId('');
        setBook('');
        setPageNumber('');
        setEntry('');
        setDateFrom('');
        setDateTo('');
        setSortBy('recent');
        setSortDirection('desc');
        router.get('/records/archive', {}, { preserveState: true, preserveScroll: true, replace: true });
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

    const recordsBySacrament = (records?.data || []).reduce<Record<string, SacramentalRecord[]>>((groups, record) => {
        groups[record.sacrament_type] ??= [];
        groups[record.sacrament_type].push(record);
        return groups;
    }, {});
    const groupedRecords = Object.entries(recordsBySacrament).sort(
        ([firstType], [secondType]) =>
            sacramentOptions.findIndex((option) => option.value === firstType) -
            sacramentOptions.findIndex((option) => option.value === secondType),
    );
    const filterInputClassName =
        'w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500';
    const commonFilterCategories: FilterPopoverCategory[] = [
        {
            key: 'sacrament_type',
            label: 'Sacrament Type',
            icon: <BookOpen className="h-3.5 w-3.5" />,
            isActive: sacramentType !== 'all',
            type: 'options',
            allLabel: 'All Sacraments',
            value: sacramentType === 'all' ? '' : sacramentType,
            options: sacramentOptions.slice(1),
            onSelectOption: (value) => updateSelectableFilter('sacrament_type', value, 'all'),
        },
        {
            key: 'parish_id',
            label: 'Originating Parish',
            icon: <Tag className="h-3.5 w-3.5" />,
            isActive: parishId !== 'all',
            type: 'options',
            allLabel: 'All Parishes',
            value: parishId === 'all' ? '' : parishId,
            options: parishes.map((parish) => ({
                value: String(parish.id),
                label: `${parish.name}${parish.city_municipality ? ` (${parish.city_municipality})` : ''}`,
            })),
            onSelectOption: (value) => updateSelectableFilter('parish_id', value, 'all'),
        },
        {
            key: 'category',
            label: 'Content Type',
            icon: <FileText className="h-3.5 w-3.5" />,
            isActive: category !== 'all',
            type: 'options',
            allLabel: 'Records & Files',
            value: category === 'all' ? '' : category,
            options: [
                { value: 'records', label: 'Records Only' },
                { value: 'certificates', label: 'Files Only' },
            ],
            onSelectOption: (value) => updateSelectableFilter('category', value, 'all'),
        },
        {
            key: 'year',
            label: 'Event Year',
            icon: <Hash className="h-3.5 w-3.5" />,
            isActive: year !== '',
            type: 'custom',
            renderCustom: (closePopover) => (
                <div className="space-y-3">
                    <label className="block text-xs font-bold text-slate-800">
                        Event Year
                        <input
                            type="number"
                            min="1000"
                            max="9999"
                            value={year}
                            onChange={(event) => setYear(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                    applyFilterQuery({ year });
                                    closePopover();
                                }
                            }}
                            placeholder="e.g. 2024"
                            className={`${filterInputClassName} mt-1`}
                        />
                    </label>
                    <div className="flex items-center justify-between gap-2">
                        {year ? (
                            <button
                                type="button"
                                onClick={() => {
                                    setYear('');
                                    applyFilterQuery({ year: '' });
                                    closePopover();
                                }}
                                className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                            >
                                Clear
                            </button>
                        ) : <span />}
                        <button
                            type="button"
                            onClick={() => {
                                applyFilterQuery({ year });
                                closePopover();
                            }}
                            className="rounded-lg bg-sky-600 px-3 py-1 text-xs font-semibold text-white hover:bg-sky-700"
                        >
                            Apply
                        </button>
                    </div>
                </div>
            ),
        },
        {
            key: 'event_date_range',
            label: 'Event Date Range',
            icon: <Calendar className="h-3.5 w-3.5" />,
            isActive: dateFrom !== '' || dateTo !== '',
            type: 'custom',
            renderCustom: (closePopover) => (
                <div className="space-y-3">
                    <div className="grid gap-2 sm:grid-cols-2">
                        <label className="block text-[11px] font-semibold text-slate-500">
                            From
                            <input
                                type="date"
                                value={dateFrom}
                                max={dateTo || undefined}
                                onChange={(event) => setDateFrom(event.target.value)}
                                className={`${filterInputClassName} mt-1`}
                            />
                        </label>
                        <label className="block text-[11px] font-semibold text-slate-500">
                            To
                            <input
                                type="date"
                                value={dateTo}
                                min={dateFrom || undefined}
                                onChange={(event) => setDateTo(event.target.value)}
                                className={`${filterInputClassName} mt-1`}
                            />
                        </label>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                        {dateFrom || dateTo ? (
                            <button
                                type="button"
                                onClick={() => {
                                    setDateFrom('');
                                    setDateTo('');
                                    applyFilterQuery({ date_from: '', date_to: '' });
                                    closePopover();
                                }}
                                className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                            >
                                Clear range
                            </button>
                        ) : <span />}
                        <button
                            type="button"
                            onClick={() => {
                                applyFilterQuery({ date_from: dateFrom, date_to: dateTo });
                                closePopover();
                            }}
                            className="rounded-lg bg-sky-600 px-3 py-1 text-xs font-semibold text-white hover:bg-sky-700"
                        >
                            Apply
                        </button>
                    </div>
                </div>
            ),
        },
        {
            key: 'sort_by',
            label: 'Sort By',
            icon: <Tag className="h-3.5 w-3.5" />,
            isActive: sortBy !== 'recent',
            type: 'options',
            allLabel: 'Recently Shared',
            value: sortBy === 'recent' ? '' : sortBy,
            options: [
                { value: 'event_date', label: 'Event Date' },
                { value: 'name', label: 'Name' },
                { value: 'parish', label: 'Parish' },
                { value: 'sacrament_type', label: 'Sacrament' },
            ],
            onSelectOption: (value) => updateSelectableFilter('sort_by', value, 'recent'),
        },
        {
            key: 'sort_direction',
            label: 'Sort Direction',
            icon: <Tag className="h-3.5 w-3.5" />,
            isActive: sortDirection !== 'desc',
            type: 'options',
            allLabel: 'Descending',
            value: sortDirection === 'desc' ? '' : sortDirection,
            options: [{ value: 'asc', label: 'Ascending' }],
            onSelectOption: (value) => updateSelectableFilter('sort_direction', value, 'desc'),
        },
    ];
    const recordSpecificFilterCategories: FilterPopoverCategory[] = [
        {
            key: 'status',
            label: 'Status',
            icon: <Tag className="h-3.5 w-3.5" />,
            isActive: status !== 'all',
            type: 'options',
            allLabel: 'All Statuses',
            value: status === 'all' ? '' : status,
            options: [
                { value: 'registered', label: 'Registered' },
                { value: 'annotated', label: 'Annotated' },
                { value: 'archived', label: 'Archived' },
                { value: 'pending', label: 'Pending' },
                { value: 'voided', label: 'Voided' },
            ],
            onSelectOption: (value) => updateSelectableFilter('status', value, 'all'),
        },
        {
            key: 'clergy_id',
            label: 'Officiating Clergy',
            icon: <Tag className="h-3.5 w-3.5" />,
            isActive: clergyId !== '',
            type: 'options',
            allLabel: 'All Clergy',
            value: clergyId,
            options: clergy.map((minister) => ({
                value: String(minister.id),
                label: minister.titled_name || `${minister.first_name} ${minister.last_name}`,
            })),
            onSelectOption: (value) => updateSelectableFilter('clergy_id', value, ''),
        },
        {
            key: 'citation',
            label: 'Book / Page / Entry',
            icon: <Hash className="h-3.5 w-3.5" />,
            isActive: book !== '' || pageNumber !== '' || entry !== '',
            type: 'custom',
            renderCustom: (closePopover) => (
                <div className="space-y-3">
                    <div className="grid gap-2 sm:grid-cols-3">
                        <label className="block text-[11px] font-semibold text-slate-500">
                            Book #
                            <input
                                type="number"
                                min="1"
                                value={book}
                                onChange={(event) => setBook(event.target.value)}
                                className={`${filterInputClassName} mt-1`}
                            />
                        </label>
                        <label className="block text-[11px] font-semibold text-slate-500">
                            Page #
                            <input
                                type="number"
                                min="1"
                                value={pageNumber}
                                onChange={(event) => setPageNumber(event.target.value)}
                                className={`${filterInputClassName} mt-1`}
                            />
                        </label>
                        <label className="block text-[11px] font-semibold text-slate-500">
                            Entry #
                            <input
                                type="number"
                                min="1"
                                value={entry}
                                onChange={(event) => setEntry(event.target.value)}
                                className={`${filterInputClassName} mt-1`}
                            />
                        </label>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                        {book || pageNumber || entry ? (
                            <button
                                type="button"
                                onClick={() => {
                                    setBook('');
                                    setPageNumber('');
                                    setEntry('');
                                    applyFilterQuery({ book: '', page_number: '', entry: '' });
                                    closePopover();
                                }}
                                className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                            >
                                Clear citation
                            </button>
                        ) : <span />}
                        <button
                            type="button"
                            onClick={() => {
                                applyFilterQuery({ book, page_number: pageNumber, entry });
                                closePopover();
                            }}
                            className="rounded-lg bg-sky-600 px-3 py-1 text-xs font-semibold text-white hover:bg-sky-700"
                        >
                            Apply
                        </button>
                    </div>
                </div>
            ),
        },
    ];
    const recordFilterOrder = [
        'status',
        'parish_id',
        'clergy_id',
        'sacrament_type',
        'category',
        'year',
        'event_date_range',
        'citation',
        'sort_by',
        'sort_direction',
    ];
    const recordFilterCategories = [...commonFilterCategories, ...recordSpecificFilterCategories].sort(
        (first, second) => recordFilterOrder.indexOf(first.key) - recordFilterOrder.indexOf(second.key),
    );
    const commonActiveFilterCount = [
        search !== '',
        sacramentType !== 'all',
        parishId !== 'all',
        category !== 'all',
        year !== '',
        dateFrom !== '',
        dateTo !== '',
        sortBy !== 'recent',
        sortDirection !== 'desc',
    ].filter(Boolean).length;
    const recordActiveFilterCount =
        commonActiveFilterCount +
        [status !== 'all', clergyId !== '', book !== '', pageNumber !== '', entry !== ''].filter(Boolean).length;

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
            title="Global Search"
            subtitle="Records and certificate files shared by authorized staff across parishes"
            activeTab="records"
        >
            <Head title="Global Search - RCAL PIMS" />

            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                        href="/records"
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Back to Parish Records
                    </Link>
                    <button
                        type="button"
                        onClick={() => setUploadOpen(true)}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-xs transition hover:bg-amber-400"
                    >
                        <Upload className="h-4 w-4" />
                        Upload certificate files
                    </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="relative overflow-hidden rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50 via-white to-white p-5 shadow-xs">
                        <div aria-hidden="true" className="absolute -right-6 -top-8 h-28 w-28 rounded-full bg-amber-100/70" />
                        <div className="relative flex items-center justify-between gap-4">
                            <div>
                                <div className="text-3xl font-bold tracking-tight text-slate-900">{totalSharedRecords.toLocaleString()}</div>
                                <div className="mt-1 text-xs font-bold uppercase tracking-wide text-slate-600">Shared sacramental records</div>
                                <div className="mt-2 text-[11px] font-medium text-amber-800">Available across authorized parishes</div>
                            </div>
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-800 ring-1 ring-amber-200">
                                <BookOpen className="h-5 w-5" />
                            </div>
                        </div>
                    </div>
                    <div className="relative overflow-hidden rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50 via-white to-white p-5 shadow-xs">
                        <div aria-hidden="true" className="absolute -right-6 -top-8 h-28 w-28 rounded-full bg-sky-100/70" />
                        <div className="relative flex items-center justify-between gap-4">
                            <div>
                                <div className="text-3xl font-bold tracking-tight text-slate-900">{totalStoredCertificates.toLocaleString()}</div>
                                <div className="mt-1 text-xs font-bold uppercase tracking-wide text-slate-600">Shared certificate files</div>
                                <div className="mt-2 text-[11px] font-medium text-sky-800">Parish uploads in the shared archive</div>
                            </div>
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-sky-800 ring-1 ring-sky-200">
                                <FileText className="h-5 w-5" />
                            </div>
                        </div>
                    </div>
                </div>

                <section className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/70 via-white to-white p-4 shadow-xs sm:p-5">
                    <div className="mb-3 flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-amber-400">
                            <Search className="h-4 w-4" />
                        </div>
                        <div>
                            <h2 className="text-sm font-bold text-slate-900">Find a record or certificate</h2>
                            <p className="text-xs text-slate-500">Search the items shared with authorized parish staff.</p>
                        </div>
                    </div>
                    <form onSubmit={applyFilters} className="flex flex-col gap-3 sm:flex-row">
                        <label className="relative flex-1">
                            <span className="sr-only">Search names and record details</span>
                            <Search className="absolute left-3 top-3 h-4 w-4 text-amber-600" />
                            <input
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Search names, citations, files..."
                                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm shadow-2xs transition placeholder:text-slate-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                            />
                        </label>
                        <button
                            type="submit"
                            className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-xs transition hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
                        >
                            Search
                        </button>
                    </form>
                </section>

                {records && (
                    <section className="rounded-2xl border border-amber-200/70 bg-white shadow-xs">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-100 bg-gradient-to-r from-amber-50/80 to-white px-5 py-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800 ring-1 ring-amber-200">
                                    <BookOpen className="h-4 w-4" />
                                </div>
                                <div>
                                    <h2 className="font-serif text-lg font-bold text-slate-900">Shared sacramental records</h2>
                                    <p className="mt-0.5 text-xs text-slate-600">
                                        <span className="font-semibold text-slate-800">{records.total.toLocaleString()}</span> matching records
                                    </p>
                                </div>
                            </div>
                            <FilterPopover
                                categories={recordFilterCategories}
                                activeCount={recordActiveFilterCount}
                                onResetAll={clearFilters}
                                align="right"
                            />
                        </div>
                        <div className="divide-y divide-slate-100">
                            {records.data.length === 0 ? (
                                <p className="px-5 py-10 text-center text-sm text-slate-500">No shared records match these filters.</p>
                            ) : groupedRecords.map(([type, group]) => (
                                <div key={type}>
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-l-4 border-amber-400 bg-amber-50/50 px-5 py-3">
                                        <h3 className="text-sm font-bold text-amber-950">{sacramentLabel(type)}</h3>
                                        <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-amber-100">
                                            {group.length} {group.length === 1 ? 'record' : 'records'} on this page
                                        </span>
                                    </div>
                                    <div className="w-full overflow-x-auto">
                                        <table className="w-full min-w-[960px] table-fixed text-left text-sm">
                                            <thead className="border-b border-amber-100 bg-amber-50/40 text-[11px] uppercase tracking-wide text-amber-900/80">
                                                <tr>
                                                    <th scope="col" className="w-40 px-4 py-3 font-bold">Citation</th>
                                                    <th scope="col" className="w-56 px-4 py-3 font-bold">Name</th>
                                                    <th scope="col" className="w-32 px-4 py-3 font-bold">Event date</th>
                                                    <th scope="col" className="w-48 px-4 py-3 font-bold">Parish</th>
                                                    <th scope="col" className="w-44 px-4 py-3 font-bold">Officiating clergy</th>
                                                    <th scope="col" className="w-28 px-4 py-3 font-bold">Status</th>
                                                    <th scope="col" className="w-40 px-4 py-3 text-right font-bold">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {group.map((record) => (
                                                    <tr key={record.id} className="transition-colors hover:bg-amber-50/40">
                                                        <td className="truncate px-4 py-3 font-mono text-xs text-slate-600" title={record.citation}>
                                                            {record.citation || '—'}
                                                        </td>
                                                        <td className="truncate px-4 py-3 font-semibold text-slate-900" title={formatName(record) || 'Unnamed record'}>
                                                            {formatName(record) || 'Unnamed record'}
                                                        </td>
                                                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">{record.event_date || '—'}</td>
                                                        <td className="truncate px-4 py-3 text-xs text-slate-700" title={record.originating_parish?.name || 'Parish'}>
                                                            {record.originating_parish?.name || 'Parish'}
                                                        </td>
                                                        <td className="truncate px-4 py-3 text-xs text-slate-700" title={record.performed_by_clergy?.titled_name || 'Not specified'}>
                                                            {record.performed_by_clergy?.titled_name || 'Not specified'}
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <span className={`inline-flex rounded-full px-2 py-1 text-[11px] font-semibold capitalize ${
                                                                record.status === 'voided'
                                                                    ? 'bg-rose-50 text-rose-700'
                                                                    : record.status === 'annotated'
                                                                    ? 'bg-sky-50 text-sky-700'
                                                                    : record.status === 'registered'
                                                                    ? 'bg-emerald-50 text-emerald-700'
                                                                    : 'bg-slate-100 text-slate-700'
                                                            }`}>
                                                                {record.status.replace(/_/g, ' ')}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <div className="flex justify-end gap-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setSelectedRecord(record)}
                                                                    className="whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
                                                                >
                                                                    View
                                                                </button>
                                                                {record.originating_parish_id && canManageParish(record.originating_parish_id) && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            if (window.confirm('Remove this record from Global Search?')) {
                                                                                router.post(`/global-search/unshare-record/${record.id}`, {}, { preserveScroll: true });
                                                                            }
                                                                        }}
                                                                        className="whitespace-nowrap rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
                                                                    >
                                                                        Unshare
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="border-t border-slate-200 p-4">{renderPagination(records)}</div>
                    </section>
                )}

                {certificates && (
                    <section className="rounded-2xl border border-sky-200/70 bg-white shadow-xs">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-100 bg-gradient-to-r from-sky-50/80 to-white px-5 py-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-800 ring-1 ring-sky-200">
                                    <FileText className="h-4 w-4" />
                                </div>
                                <div>
                                    <h2 className="font-serif text-lg font-bold text-slate-900">Parishioner certificate files</h2>
                                    <p className="mt-0.5 text-xs text-slate-600">
                                        <span className="font-semibold text-slate-800">{certificates.total.toLocaleString()}</span> matching files
                                    </p>
                                </div>
                            </div>
                            <FilterPopover
                                categories={commonFilterCategories}
                                activeCount={commonActiveFilterCount}
                                onResetAll={clearFilters}
                                align="right"
                            />
                        </div>
                        <div className="w-full overflow-x-auto">
                            {certificates.data.length === 0 ? (
                                <p className="px-5 py-10 text-center text-sm text-slate-500">No shared certificate files match these filters.</p>
                            ) : (
                                <table className="w-full min-w-[1050px] table-fixed text-left text-sm">
                                    <thead className="border-b border-sky-100 bg-sky-50/60 text-[11px] uppercase tracking-wide text-sky-900/80">
                                        <tr>
                                            <th scope="col" className="w-48 px-4 py-3 font-bold">Parishioner</th>
                                            <th scope="col" className="w-36 px-4 py-3 font-bold">Sacrament</th>
                                            <th scope="col" className="w-32 px-4 py-3 font-bold">Event date</th>
                                            <th scope="col" className="w-48 px-4 py-3 font-bold">Certificate / citation</th>
                                            <th scope="col" className="w-56 px-4 py-3 font-bold">File</th>
                                            <th scope="col" className="w-40 px-4 py-3 font-bold">Parish</th>
                                            <th scope="col" className="w-44 px-4 py-3 text-right font-bold">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {certificates.data.map((certificate) => (
                                            <tr key={certificate.id} className="transition-colors hover:bg-sky-50/40">
                                                <td className="truncate px-4 py-3 font-semibold text-slate-900" title={certificate.parishioner_name}>
                                                    {certificate.parishioner_name}
                                                </td>
                                                <td className="truncate px-4 py-3 text-xs capitalize text-slate-700" title={certificate.sacrament_type.replace(/_/g, ' ')}>
                                                    {certificate.sacrament_type.replace(/_/g, ' ')}
                                                </td>
                                                <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">{certificate.event_date || '—'}</td>
                                                <td className="truncate px-4 py-3 text-xs text-slate-700" title={[certificate.certificate_number, certificate.citation].filter(Boolean).join(' · ')}>
                                                    {certificate.certificate_number || certificate.citation || '—'}
                                                    {certificate.certificate_number && certificate.citation && (
                                                        <span className="block truncate text-[11px] text-slate-500">{certificate.citation}</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="truncate text-xs font-medium text-slate-800" title={certificate.file_name}>{certificate.file_name}</div>
                                                    <div className="text-[11px] text-slate-500">{formatSize(certificate.file_size)}</div>
                                                    {certificate.remarks && (
                                                        <div className="truncate text-[11px] text-slate-500" title={certificate.remarks}>{certificate.remarks}</div>
                                                    )}
                                                </td>
                                                <td className="truncate px-4 py-3 text-xs text-slate-700" title={certificate.parish?.name || 'Parish'}>
                                                    {certificate.parish?.name || 'Parish'}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex justify-end gap-2">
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
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                        <div className="border-t border-slate-200 p-4">{renderPagination(certificates)}</div>
                    </section>
                )}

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
