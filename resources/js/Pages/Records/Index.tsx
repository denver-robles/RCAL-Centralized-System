import React, { useMemo, useState, useRef } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import PortalLayout from '@/Layouts/PortalLayout';
import DataTable, {
    DataTableColumn,
    DataTableFilterField,
    DataTableGroupOption,
    DataTableGroupSummary,
    DataTablePagination,
    DataTableState,
} from '@/Components/DataTable';
import TableRowActions from '@/Components/TableRowActions';
import type { TableRowOverflowItem } from '@/Components/TableRowActions';
import StatusBadge from '@/Components/StatusBadge';
import { SacramentalRecord, Parish, Clergy, PageProps } from '@/types';
import {
    BookOpen,
    Plus,
    ShieldCheck,
    ChevronDown,
    ChevronRight,
    Sparkles,
    Flame,
    Heart,
    Church,
    User,
    X,
    FileText,
    List,
    Edit3,
    Printer,
    Upload,
    Download,
    Eye,
    Layers,
    BookMarked,
    CheckCircle2,
    AlertCircle,
    Loader2,
    FileSpreadsheet,
    Globe,
    Search,
} from 'lucide-react';
import ChurchLedgerBookView from './ChurchLedgerBookView';
import ChurchLedgerBookModal from './ChurchLedgerBookModal';

interface PaginatedRecords extends DataTablePagination {
    data: SacramentalRecord[];
    current_page: number;
    last_page: number;
    total: number;
    prev_page_url: string | null;
    next_page_url: string | null;
    links: { url: string | null; label: string; active: boolean }[];
}

interface RecordsIndexProps {
    records: PaginatedRecords;
    ledgerRecords?: SacramentalRecord[];
    parishes?: Parish[];
    clergy?: Clergy[];
    filters: {
        search?: string;
        name?: string;
        sacrament_type?: string;
        parish_id?: string;
        clergy_id?: string;
        status?: string;
        year?: string;
        book?: string;
        page?: string;
        date_from?: string;
        date_to?: string;
        page_number?: string;
        entry?: string;
    };
    tableState?: DataTableState;
    groupSummaries?: DataTableGroupSummary[];
}

const SACRAMENT_CONFIG = {
    baptism: {
        label: 'Baptism',
        badgeClass: 'bg-sky-50 text-sky-800 border-sky-300',
        icon: Sparkles,
    },
    confirmation: {
        label: 'Confirmation',
        badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-300',
        icon: Flame,
    },
    marriage: {
        label: 'Holy Matrimony',
        badgeClass: 'bg-rose-50 text-rose-800 border-rose-300',
        icon: Heart,
    },
    death: {
        label: 'Death / Burial',
        badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
        icon: ShieldCheck,
    },
};

const CSV_TEMPLATE_HEADERS = [
    'sacrament_type',
    'book_number',
    'page_number',
    'entry_number',
    'event_date',
    'first_name',
    'middle_name',
    'last_name',
    'suffix',
    'sex',
    'date_of_birth',
    'place_of_birth',
    'date_of_death',
    'father_name',
    'mother_name',
    'spouse_first_name',
    'spouse_last_name',
    'legitimacy',
    'godparents',
    'witnesses',
    'place_of_event',
    'register_notes',
];

// Robust CSV line parser handling quoted fields containing commas
function parseCsvContent(text: string): Record<string, string>[] {
    const lines = text
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .split('\n')
        .filter((l) => l.trim().length > 0);
    if (lines.length < 2) return [];

    const splitCsvLine = (line: string): string[] => {
        const result: string[] = [];
        let current = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (ch === '"') {
                if (inQuotes && line[i + 1] === '"') {
                    current += '"';
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (ch === ',' && !inQuotes) {
                result.push(current.trim());
                current = '';
            } else {
                current += ch;
            }
        }
        result.push(current.trim());
        return result;
    };

    const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, '_'));
    const rows: Record<string, string>[] = [];

    for (let i = 1; i < lines.length; i++) {
        const vals = splitCsvLine(lines[i]);
        if (vals.every((v) => v === '')) continue;
        const rowObj: Record<string, string> = {};
        headers.forEach((h, idx) => {
            rowObj[h] = vals[idx] ?? '';
        });
        rows.push(rowObj);
    }

    return rows;
}

export default function Index({
    records,
    ledgerRecords = [],
    parishes = [],
    clergy = [],
    filters,
    tableState,
    groupSummaries = [],
}: RecordsIndexProps) {
    const { auth } = usePage<PageProps>().props;
    const isAdmin = auth.user?.is_admin || auth.user?.role === 'admin';
    const [viewMode, setViewMode] = useState<'standard' | 'ledger'>('standard');
    const [ledgerSacrament, setLedgerSacrament] = useState<
        'baptism' | 'confirmation' | 'matrimony' | 'death'
    >('baptism');
    const [editingRecord, setEditingRecord] = useState<SacramentalRecord | null>(null);
    const [selectedRecordIds, setSelectedRecordIds] = useState<number[]>([]);
    const [shareModalOpen, setShareModalOpen] = useState(false);
    const [shareSearch, setShareSearch] = useState(filters.search || filters.name || '');
    const [shareError, setShareError] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState(filters.search || filters.name || '');
    const [sacramentType, setSacramentType] = useState(filters.sacrament_type || '');
    const [parishId, setParishId] = useState(filters.parish_id || '');
    const [year, setYear] = useState(filters.year || '');
    const [bookFilter, setBookFilter] = useState(filters.book || '');
    const [pageFilter, setPageFilter] = useState(filters.page || '');
    const [showAdvanced, setShowAdvanced] = useState(Boolean(parishId || year || bookFilter || pageFilter));
    const shareableRecordIds = useMemo(
        () => records.data.filter((record) => !record.is_shared_globally).map((record) => record.id),
        [records.data],
    );
    const allVisibleShareableRecordsSelected =
        shareableRecordIds.length > 0 && shareableRecordIds.every((recordId) => selectedRecordIds.includes(recordId));

    // Global Search Quick View Modal
    const [quickViewRecord, setQuickViewRecord] = useState<SacramentalRecord | null>(null);

    // Batch Upload Modal state
    const [uploadModalOpen, setUploadModalOpen] = useState(false);
    const [uploadTab, setUploadTab] = useState<'file' | 'paste'>('file');
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [pastedCsv, setPastedCsv] = useState('');
    const [parsedRows, setParsedRows] = useState<Record<string, string>[]>([]);
    const [uploadParishId, setUploadParishId] = useState(parishId || (parishes[0]?.id ? String(parishes[0].id) : ''));
    const [isUploading, setIsUploading] = useState(false);
    const [uploadFeedback, setUploadFeedback] = useState<{
        type: 'success' | 'error';
        message: string;
        errors?: string[];
    } | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const executeSearch = (overrideType?: string) => {
        const typeToUse = overrideType !== undefined ? overrideType : sacramentType;
        router.get(
            '/records',
            {
                search: searchTerm,
                sacrament_type: typeToUse,
                parish_id: parishId,
                year,
                book: bookFilter,
                page: pageFilter,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleFormSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        executeSearch();
    };

    const handleSacramentSelect = (type: string) => {
        const currentParams: Record<string, any> = {};
        Object.entries(filters).forEach(([k, v]) => {
            if (v && k !== 'name') {
                currentParams[k] = v;
            }
        });
        if (type) {
            currentParams.sacrament_type = type;
        } else {
            delete currentParams.sacrament_type;
        }
        if (tableState?.sort) currentParams.sort = tableState.sort;
        if (tableState?.direction) currentParams.direction = tableState.direction;
        if (tableState?.group_by) currentParams.group_by = tableState.group_by;
        if (tableState?.per_page) currentParams.per_page = tableState.per_page;

        router.get('/records', currentParams, { preserveState: true, preserveScroll: true, replace: true });
    };

    const handleReset = () => {
        setSearchTerm('');
        setSacramentType('');
        setParishId('');
        setYear('');
        setBookFilter('');
        setPageFilter('');
        setShowAdvanced(false);
        router.get('/records', {}, { preserveState: true, replace: true });
    };

    const handleToggleShareGlobal = (record: SacramentalRecord) => {
        if (record.is_shared_globally) {
            if (confirm(`Remove record #${record.id} (${record.person?.full_name || 'entry'}) from Global Search?`)) {
                setShareError(null);
                router.post(`/global-search/unshare-record/${record.id}`, {}, {
                    preserveScroll: true,
                    onHttpException: () => {
                        setShareError('The record could not be removed from Global Search. Refresh and verify your parish access.');
                        return false;
                    },
                    onNetworkError: () => {
                        setShareError('Unable to reach the server. Check your connection and try again.');
                        return false;
                    },
                });
            }
        }
    };

    const toggleRecordSelection = (recordId: number) => {
        setSelectedRecordIds((current) =>
            current.includes(recordId) ? current.filter((id) => id !== recordId) : [...current, recordId],
        );
    };

    const openShareModal = () => {
        setSelectedRecordIds([]);
        setShareSearch(filters.search || filters.name || '');
        setShareModalOpen(true);
        setShareError(null);
    };

    const closeShareModal = () => {
        setSelectedRecordIds([]);
        setShareModalOpen(false);
        setShareError(null);
    };

    const applyShareSearch = (searchValue: string) => {
        const query: Record<string, string> = {};
        new URLSearchParams(window.location.search).forEach((value, key) => {
            query[key] = value;
        });

        const normalizedSearch = searchValue.trim();
        query.search = normalizedSearch;
        query.name = normalizedSearch;
        query.page = '1';
        setSearchTerm(normalizedSearch);
        router.get('/records', query, { preserveState: true, preserveScroll: true, replace: true });
    };

    const toggleVisibleRecordSelection = () => {
        setSelectedRecordIds((current) => {
            const next = new Set(current);
            if (allVisibleShareableRecordsSelected) {
                shareableRecordIds.forEach((recordId) => next.delete(recordId));
            } else {
                shareableRecordIds.forEach((recordId) => next.add(recordId));
            }
            return Array.from(next);
        });
    };

    const shareSelectedRecords = () => {
        if (selectedRecordIds.length === 0) {
            return;
        }

        setShareError(null);
        router.post(
            '/global-search/share-multiple-records',
            { record_ids: selectedRecordIds },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSelectedRecordIds([]);
                    setShareModalOpen(false);
                },
                onError: (errors) => {
                    const firstError = Object.values(errors).find((message) => typeof message === 'string');
                    setShareError(firstError || 'The selected records could not be shared. Please try again.');
                },
                onHttpException: () => {
                    setShareError('The selected records were rejected. Refresh and verify that they belong to your parish.');
                    return false;
                },
                onNetworkError: () => {
                    setShareError('Unable to reach the server. Check your connection and try again.');
                    return false;
                },
            },
        );
    };

    // Highlight matching search substring
    const highlightText = (text?: string | null) => {
        if (!text) return '—';
        const q = searchTerm.trim();
        if (!q) return text;
        const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`(${escaped})`, 'gi');
        const parts = text.split(regex);
        return (
            <>
                {parts.map((part, i) =>
                    regex.test(part) ? (
                        <mark key={i} className="bg-amber-200/80 text-slate-950 rounded px-0.5 font-semibold">
                            {part}
                        </mark>
                    ) : (
                        <React.Fragment key={i}>{part}</React.Fragment>
                    )
                )}
            </>
        );
    };

    // Handle CSV file drop / selection
    const handleFileSelect = (file: File | null) => {
        setUploadFeedback(null);
        setSelectedFile(file);
        if (!file) {
            setParsedRows([]);
            return;
        }
        const reader = new FileReader();
        reader.onload = (ev) => {
            const content = String(ev.target?.result || '');
            const rows = parseCsvContent(content);
            setParsedRows(rows);
        };
        reader.readAsText(file);
    };

    const handlePastedCsvChange = (text: string) => {
        setUploadFeedback(null);
        setPastedCsv(text);
        setParsedRows(parseCsvContent(text));
    };

    const downloadCsvTemplate = () => {
        const sampleRows = [
            [
                'baptism', '1', '12', '1', '2026-11-15',
                'Juan', 'Santos', 'Dela Cruz', '', 'male',
                '2026-06-10', 'Lipa City, Batangas', '',
                'Pedro Dela Cruz', 'Elena Santos', '', '',
                'legitimate', 'Jose Rizal; Maria Clara', '', 'Cathedral of San Sebastian', 'Morning batch 9:00 AM',
            ],
            [
                'marriage', '3', '5', '1', '2026-11-20',
                'Gabriel', 'Reyes', 'Mendoza', '', 'male',
                '1998-04-12', 'Tanauan, Batangas', '',
                'Roberto Mendoza', 'Lucia Reyes', 'Teresa', 'Villanueva',
                '', '', 'Atty. Marco Bautista; Dr. Ana Ramos', 'Parish Main Sanctuary', 'Canonical Banns completed',
            ],
            [
                'death', '2', '8', '1', '2026-11-18',
                'Mateo', 'Garcia', 'Castillo', 'Sr.', 'male',
                '1945-01-22', 'Rosario, Batangas', '2026-11-15',
                'Antonio Castillo', 'Carmen Garcia', '', '',
                '', '', '', 'Catholic Municipal Cemetery', 'Anointing of the Sick & Viaticum administered',
            ],
        ];

        const csvLines = [
            CSV_TEMPLATE_HEADERS.join(','),
            ...sampleRows.map((row) =>
                row.map((val) => (val.includes(',') || val.includes(';') ? `"${val}"` : val)).join(',')
            ),
        ];

        const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', 'rcal_batch_records_template.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const handleBatchUploadSubmit = async () => {
        if (parsedRows.length === 0 && !selectedFile) return;

        setIsUploading(true);
        setUploadFeedback(null);

        try {
            let response;
            if (uploadTab === 'file' && selectedFile) {
                const formData = new FormData();
                formData.append('file', selectedFile);
                if (uploadParishId) {
                    formData.append('originating_parish_id', uploadParishId);
                }
                response = await window.axios.post('/records/batch-upload', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });
            } else {
                response = await window.axios.post('/records/batch-upload', {
                    records: parsedRows,
                    originating_parish_id: uploadParishId || undefined,
                });
            }

            setUploadFeedback({
                type: 'success',
                message: response.data?.message || 'Batch records uploaded successfully.',
                errors: response.data?.errors || [],
            });
            setSelectedFile(null);
            setPastedCsv('');
            setParsedRows([]);
            router.reload({ only: ['records'] });
        } catch (err: any) {
            const msg =
                err?.response?.data?.message ||
                err?.message ||
                'Batch upload encountered an error. Check row formats and duplicate citations.';
            setUploadFeedback({
                type: 'error',
                message: msg,
                errors: err?.response?.data?.errors || [],
            });
        } finally {
            setIsUploading(false);
        }
    };

    const safeParishes = parishes || [];
    const safeClergy = clergy || [];
    const filterFields: DataTableFilterField[] = useMemo(() => {
        const fields: DataTableFilterField[] = [
            {
                key: 'status',
                label: 'Status',
                type: 'select',
                placement: 'inline',
                allValue: '',
                allLabel: 'All Statuses',
                options: [
                    { value: 'registered', label: 'Registered' },
                    { value: 'annotated', label: 'Annotated' },
                    { value: 'archived', label: 'Archived' },
                    { value: 'pending', label: 'Pending' },
                ],
            },
        ];

        if (safeParishes.length > 0) {
            fields.push({
                key: 'parish_id',
                label: 'Originating Parish',
                type: 'select',
                placement: 'advanced',
                allValue: '',
                allLabel: 'All Parishes (Archdiocese-Wide)',
                options: safeParishes.map((p) => ({
                    value: String(p.id),
                    label: `${p.name}${p.city_municipality ? ` (${p.city_municipality})` : ''}`,
                })),
            });
        }

        if (safeClergy.length > 0) {
            fields.push({
                key: 'clergy_id',
                label: 'Officiating Clergy',
                type: 'select',
                placement: 'advanced',
                allValue: '',
                allLabel: 'All Clergy',
                options: safeClergy.map((c) => ({
                    value: String(c.id),
                    label: c.titled_name || `${c.first_name} ${c.last_name}`,
                })),
            });
        }

        fields.push(
            {
                key: 'year',
                label: 'Event Year',
                type: 'number',
                placement: 'advanced',
                placeholder: 'e.g. 2024',
            },
            {
                key: 'date_from',
                label: 'From',
                type: 'date',
                placement: 'advanced',
                groupKey: 'event_date_range',
                groupLabel: 'Event Date Range',
            },
            {
                key: 'date_to',
                label: 'To',
                type: 'date',
                placement: 'advanced',
                groupKey: 'event_date_range',
                groupLabel: 'Event Date Range',
            },
            {
                key: 'book',
                label: 'Book #',
                type: 'number',
                placement: 'advanced',
                placeholder: 'Book',
                groupKey: 'citation',
                groupLabel: 'Book / Page / Entry',
            },
            {
                key: 'page_number',
                label: 'Page #',
                type: 'number',
                placement: 'advanced',
                placeholder: 'Page',
                groupKey: 'citation',
                groupLabel: 'Book / Page / Entry',
            },
            {
                key: 'entry',
                label: 'Entry #',
                type: 'number',
                placement: 'advanced',
                placeholder: 'Entry',
                groupKey: 'citation',
                groupLabel: 'Book / Page / Entry',
            }
        );

        return fields;
    }, [safeParishes, safeClergy]);

    const groupOptions: DataTableGroupOption<SacramentalRecord>[] = useMemo(
        () => [
            {
                value: 'sacrament_type',
                label: 'Sacrament Register',
                getGroup: (r) => {
                        const key: string = r.sacrament_type ? String(r.sacrament_type) : '__none__';
                    const cfg = SACRAMENT_CONFIG[key as keyof typeof SACRAMENT_CONFIG];
                    return { key, label: cfg?.label || (key === '__none__' ? 'Uncategorized' : key) };
                },
            },
            {
                value: 'year',
                label: 'Event Year',
                getGroup: (r) => {
                    const yr = r.event_date ? String(r.event_date).slice(0, 4) : '';
                    return yr ? { key: yr, label: `Year ${yr}` } : { key: '__none__', label: 'Undated' };
                },
            },
            {
                value: 'parish',
                label: 'Originating Parish',
                getGroup: (r) => {
                    const name = r.originating_parish?.name || 'Unknown Parish';
                    return { key: name, label: name };
                },
            },
            {
                value: 'book_number',
                label: 'Book Number',
                getGroup: (r) =>
                    r.book_number
                        ? { key: String(r.book_number), label: `Register Book #${r.book_number}` }
                        : { key: '__none__', label: 'Unassigned Book' },
            },
            {
                value: 'clergy',
                label: 'Officiating Clergy',
                getGroup: (r) => {
                    const c = r.performed_by_clergy;
                    if (!c) {
                        return { key: 'Unassigned Clergy', label: 'Unassigned Clergy' };
                    }
                    const key = `${c.last_name}, ${c.first_name}`;
                    return { key, label: c.titled_name || key };
                },
            },
        ],
        []
    );

    const columns: DataTableColumn<SacramentalRecord>[] = [
        {
            key: 'global_search',
            label: 'Global Search',
            align: 'center',
            sortable: false,
            cellClassName: 'whitespace-nowrap',
            render: (record) =>
                record.is_shared_globally ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-800">
                        <Globe className="h-3 w-3" />
                        Shared
                    </span>
                ) : (
                    <span className="text-xs text-slate-400">Not shared</span>
                ),
        },
        {
            key: 'person_name',
            label: 'Subject & Family Lineage',
            sortable: true,
            render: (record) => {
                const personName =
                    record.person?.full_name ||
                    [record.person?.first_name, record.person?.middle_name, record.person?.last_name, record.person?.suffix]
                        .filter(Boolean)
                        .join(' ') ||
                    'N/A';

                return (
                    <div>
                        <div className="font-serif font-bold text-slate-900 text-sm">{personName}</div>
                        {record.spouse ? (
                            <div className="text-2xs text-rose-700 font-medium mt-0.5 flex items-center gap-1">
                                <Heart className="w-3 h-3 text-rose-500 shrink-0" />
                                <span>
                                    Spouse: {record.spouse.full_name || `${record.spouse.first_name} ${record.spouse.last_name}`}
                                </span>
                            </div>
                        ) : record.person?.date_of_birth ? (
                            <div className="text-2xs text-slate-500 mt-0.5">
                                Born {record.person.date_of_birth} {record.person.sex ? `• ${record.person.sex}` : ''}
                            </div>
                        ) : null}
                    </div>
                );
            },
        },
        {
            key: 'sacrament_type',
            label: 'Register',
            sortable: true,
            render: (record) => {
                const cfg = SACRAMENT_CONFIG[record.sacrament_type as keyof typeof SACRAMENT_CONFIG] || {
                    label: record.sacrament_type,
                    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
                };
                return (
                    <span className={`inline-block capitalize px-2.5 py-0.5 rounded-full text-2xs font-bold border ${cfg.badgeClass}`}>
                        {cfg.label}
                    </span>
                );
            },
        },
        {
            key: 'citation',
            label: 'Canon 535 Citation',
            sortable: true,
            render: (record) => {
                const citation =
                    record.citation || `Book ${record.book_number}, Page ${record.page_number}, Entry ${record.entry_number}`;
                return (
                    <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-amber-50/80 text-amber-900 border border-amber-200/70 inline-block">
                        {citation}
                    </span>
                );
            },
        },
        {
            key: 'event_date',
            label: 'Event Date',
            sortable: true,
            cellClassName: 'text-xs text-slate-700 font-medium whitespace-nowrap',
            render: (record) => record.event_date || '—',
        },
        {
            key: 'parish_name',
            label: 'Originating Parish',
            sortable: true,
            cellClassName: 'text-xs text-slate-700 max-w-[200px] truncate',
            render: (record) => (
                <span title={record.originating_parish?.name}>
                    {record.originating_parish?.name || `Parish #${record.originating_parish_id}`}
                </span>
            ),
        },
        {
            key: 'clergy',
            label: 'Officiating Clergy',
            defaultVisible: false,
            cellClassName: 'text-xs text-slate-700 whitespace-nowrap',
            render: (record) =>
                record.performed_by_clergy?.titled_name ||
                (record.performed_by_clergy
                    ? `${record.performed_by_clergy.first_name} ${record.performed_by_clergy.last_name}`
                    : '—'),
        },
        {
            key: 'status',
            label: 'Status',
            sortable: true,
            defaultVisible: false,
            render: (record) => <StatusBadge status={record.status || 'registered'} />,
        },
        {
            key: 'annotations_count',
            label: 'Annotations',
            sortable: true,
            align: 'center',
            cellClassName: 'whitespace-nowrap',
            render: (record) =>
                record.annotations && record.annotations.length > 0 ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-2xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                        {record.annotations.length} Note{record.annotations.length > 1 ? 's' : ''}
                    </span>
                ) : (
                    <span className="text-2xs text-slate-400">—</span>
                ),
        },
        {
            key: 'actions',
            label: 'Actions',
            align: 'right',
            hideable: false,
            cellClassName: 'whitespace-nowrap',
render: (record) => {
                const actions: TableRowOverflowItem[] = [];

                if (!isAdmin) {
                    actions.push({
                        key: 'record',
                        label: 'Record',
                        icon: <Edit3 className="h-3.5 w-3.5" />,
                        onClick: () => setEditingRecord(record),
                    });
                }

                actions.push({
                    key: 'quick-view',
                    label: 'Quick View',
                    icon: <Eye className="h-3.5 w-3.5" />,
                    onClick: () => setQuickViewRecord(record),
                });
                if (record.is_shared_globally) {
                    actions.push({
                        key: 'unshare',
                        label: 'Remove from Global Search',
                        icon: <Globe className="h-3.5 w-3.5" />,
                        onClick: () => handleToggleShareGlobal(record),
                        tone: 'warning',
                    });
                }

                actions.push({
                    key: 'view-folio',
                    label: 'View Folio',
                    icon: <ChevronRight className="h-3.5 w-3.5" />,
                    onClick: () => router.get(`/records/${record.id}`),
                });

                return (
                    <TableRowActions overflowItems={actions} overflowLabel={`Actions for record ${record.id}`}>
                        <span className="sr-only">Actions</span>
                    </TableRowActions>
                );
            },
        },
    ];

    const quickRegisterPills = (
        <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-100">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wide shrink-0 mr-1">
                Registers:
            </span>

            <button
                type="button"
                onClick={() => handleSacramentSelect('')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer shrink-0 ${
                    sacramentType === ''
                        ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
            >
                All Folios ({records.total})
            </button>

            {(['baptism', 'confirmation', 'marriage', 'death'] as const).map((type) => {
                const cfg = SACRAMENT_CONFIG[type];
                const Icon = cfg.icon;
                const isSelected = sacramentType === type;
                return (
                    <button
                        key={type}
                        type="button"
                        onClick={() => handleSacramentSelect(isSelected ? '' : type)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold border flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                            isSelected
                                ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-xs'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                    >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{cfg.label}</span>
                    </button>
                );
            })}
        </div>
    );

    return (
        <PortalLayout
            activeTab="records"
            title="Parish Records"
            subtitle="Manage sacramental register folios and choose which records to share with Global Search."
        >
            <Head title="Parish Records — RCAL PIMS" />

            <div className="mb-6">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex max-w-full items-center rounded-full border border-slate-300/90 bg-white p-1 shadow-2xs">
                            <button
                                type="button"
                                onClick={() => setViewMode('ledger')}
                                className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                                    viewMode === 'ledger'
                                        ? 'bg-[#0b1727] text-amber-400 shadow-xs'
                                        : 'text-slate-600 hover:text-[#0b1727]'
                                }`}
                            >
                                <BookOpen className="w-3.5 h-3.5" />
                                <span>Church Ledger</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setViewMode('standard')}
                                className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                                    viewMode === 'standard'
                                        ? 'bg-[#0b1727] text-amber-400 shadow-xs'
                                        : 'text-slate-600 hover:text-[#0b1727]'
                                }`}
                            >
                                <List className="w-3.5 h-3.5" />
                                <span>Standard List</span>
                            </button>
                        </div>

                        <Link
                            href="/records/archive"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-3.5 py-2 text-xs font-bold text-sky-950 shadow-2xs transition hover:bg-sky-100"
                            title="Search records and certificate files shared across parishes"
                        >
                            <Globe className="w-3.5 h-3.5 text-sky-600" />
                            <span>Global Search</span>
                        </Link>
                    </div>

{!isAdmin ? (
                        <div className="flex flex-wrap items-center gap-2">
                            <details className="group relative">
                                <summary className="inline-flex list-none cursor-pointer select-none items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-2xs transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500">
                                    <Plus className="h-3.5 w-3.5 text-amber-600" />
                                    <span>Add record</span>
                                    <ChevronDown className="h-3.5 w-3.5 text-slate-500 transition-transform group-open:rotate-180" />
                                </summary>
                                <div className="absolute left-0 top-full z-30 mt-2 min-w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                                    <button
                                        type="button"
                                        onClick={(event) => {
                                            event.currentTarget.closest('details')?.removeAttribute('open');
                                            setUploadFeedback(null);
                                            setUploadModalOpen(true);
                                        }}
                                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                    >
                                        <Upload className="h-3.5 w-3.5 text-amber-600" />
                                        Batch Upload (CSV)
                                    </button>
                                    <Link
                                        href={`/records/batch-create${sacramentType ? `?sacrament_type=${sacramentType}` : ''}`}
                                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                    >
                                        <Layers className="h-3.5 w-3.5 text-slate-600" />
                                        Batch Entry
                                    </Link>
                                    <Link
                                        href="/records/create"
                                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                    >
                                        <FileText className="h-3.5 w-3.5 text-slate-600" />
                                        Transcribe Entry
                                    </Link>
                                </div>
                            </details>

                            {viewMode === 'standard' && (
                                <button
                                    type="button"
                                    onClick={openShareModal}
                                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-700 bg-white px-4 py-2 text-sm font-bold text-emerald-800 transition hover:bg-emerald-50"
                                >
                                    <Globe className="h-4 w-4" />
                                    Share records to Global Search
                                </button>
                            )}
                        </div>
                    ) : (
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold">
                            <ShieldCheck className="w-4 h-4 text-amber-600" />
                            <span>View-Only • Organized by Parish</span>
                        </span>
                    )}
                </div>
            </div>

            {viewMode === 'ledger' ? (
                <ChurchLedgerBookView
                    records={ledgerRecords.length > 0 ? ledgerRecords : records.data}
                    clergy={clergy}
                    activeSacrament={ledgerSacrament}
                    onSacramentChange={setLedgerSacrament}
                />
            ) : (
                <>
                    {shareError && !shareModalOpen && (
                        <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                            {shareError}
                        </p>
                    )}
                    <DataTable<SacramentalRecord>
                        title={
                            <>
                                <BookOpen className="w-4 h-4 text-amber-600" />
                                <span>Canonical Sacramental Register Folios</span>
                            </>
                        }
                        toolbarTopSlot={quickRegisterPills}
                        data={records?.data || []}
                        rowKey={(r) => r.id}
                        columns={columns}
                        mode="server"
                        endpoint="/records"
                        filters={filters}
                        tableState={tableState}
                        searchPlaceholder="Search by subject name, spouse, book/page citation..."
                        filterFields={filterFields}
                        groupOptions={groupOptions}
                        groupSummaries={groupSummaries}
                        pagination={records}
                        itemLabel="folios"
                        emptyIcon={<BookOpen className="w-10 h-10 text-slate-300" />}
                        emptyTitle="No canonical records match the current filter criteria."
                        emptyDescription="Try modifying your search term, parish jurisdiction, clergy, date range, or sacrament type."
                        onResetAll={() => router.get('/records', {}, { preserveState: true, replace: true })}
                    />
                    {shareModalOpen && (
                        <div
                            className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4"
                            onClick={closeShareModal}
                        >
                            <div
                                role="dialog"
                                aria-modal="true"
                                aria-labelledby="share-global-search-title"
                                className="my-auto flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
                                onClick={(event) => event.stopPropagation()}
                            >
                                <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-5">
                                    <div>
                                        <h2 id="share-global-search-title" className="font-serif text-xl font-bold text-slate-900">
                                            Share records to Global Search
                                        </h2>
                                        <p className="mt-1 text-sm text-slate-600">
                                            Select unshared records to make them available to authorized staff across parishes.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={closeShareModal}
                                        aria-label="Close Global Search sharing dialog"
                                        className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                                    >
                                        <X className="h-5 w-5" />
                                    </button>
                                </div>

                                {shareError && (
                                    <p role="alert" className="mx-5 mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                                        {shareError}
                                    </p>
                                )}

                                <form
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        applyShareSearch(shareSearch);
                                    }}
                                    className="flex flex-col gap-2 border-b border-slate-200 p-5 sm:flex-row"
                                >
                                    <label className="relative min-w-0 flex-1">
                                        <span className="sr-only">Search records to share</span>
                                        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                                        <input
                                            type="search"
                                            value={shareSearch}
                                            onChange={(event) => setShareSearch(event.target.value)}
                                            placeholder="Search by name, citation, clergy, or parish..."
                                            aria-label="Search records to share"
                                            className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                                        />
                                    </label>
                                    <button
                                        type="submit"
                                        className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-700"
                                    >
                                        Search
                                    </button>
                                    {shareSearch && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setShareSearch('');
                                                applyShareSearch('');
                                            }}
                                            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                                        >
                                            Clear
                                        </button>
                                    )}
                                </form>

                                <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                                        <input
                                            type="checkbox"
                                            checked={allVisibleShareableRecordsSelected}
                                            disabled={shareableRecordIds.length === 0}
                                            onChange={toggleVisibleRecordSelection}
                                            aria-label="Select all unshared records on this page"
                                            className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600 disabled:opacity-50"
                                        />
                                        Select all unshared records on this page ({shareableRecordIds.length})
                                    </label>
                                    <span className="text-xs font-semibold text-slate-600">
                                        {records.total} matching records · {selectedRecordIds.length} selected across pages
                                    </span>
                                </div>

                                <div className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto">
                                    {records.total === 0 ? (
                                        <p className="px-5 py-10 text-center text-sm text-slate-500">
                                            No records match your search. Try another name, citation, clergy member, or parish.
                                        </p>
                                    ) : shareableRecordIds.length === 0 ? (
                                        <p className="px-5 py-10 text-center text-sm text-slate-500">
                                            No unshared records are available on this page. Use the page controls below to check other results.
                                        </p>
                                    ) : (
                                        records.data
                                            .filter((record) => !record.is_shared_globally)
                                            .map((record) => {
                                                const personName =
                                                    record.person?.full_name ||
                                                    [record.person?.first_name, record.person?.middle_name, record.person?.last_name]
                                                        .filter(Boolean)
                                                        .join(' ') ||
                                                    `Record #${record.id}`;

                                                return (
                                                    <label
                                                        key={record.id}
                                                        className="flex cursor-pointer items-start gap-3 px-5 py-3 transition hover:bg-slate-50"
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedRecordIds.includes(record.id)}
                                                            onChange={() => toggleRecordSelection(record.id)}
                                                            aria-label={`Select ${personName} for Global Search`}
                                                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                                                        />
                                                        <span className="min-w-0 flex-1">
                                                            <span className="block truncate text-sm font-semibold text-slate-900">{personName}</span>
                                                            <span className="mt-0.5 block text-xs text-slate-500">
                                                                <span className="capitalize">{record.sacrament_type}</span>
                                                                {' · '}{record.event_date}
                                                                {' · '}{record.originating_parish?.name || 'Parish'}
                                                                {' · '}{record.citation}
                                                            </span>
                                                        </span>
                                                    </label>
                                                );
                                            })
                                    )}
                                </div>

                                <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                                    <span className="text-xs font-semibold text-slate-600">
                                        Page {records.current_page} of {records.last_page}
                                    </span>
                                    <nav className="flex items-center gap-2" aria-label="Sharing records pagination">
                                        {records.prev_page_url ? (
                                            <Link
                                                href={records.prev_page_url}
                                                preserveState
                                                preserveScroll
                                                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                            >
                                                Previous
                                            </Link>
                                        ) : (
                                            <span className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-400">
                                                Previous
                                            </span>
                                        )}
                                        {records.next_page_url ? (
                                            <Link
                                                href={records.next_page_url}
                                                preserveState
                                                preserveScroll
                                                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                            >
                                                Next
                                            </Link>
                                        ) : (
                                            <span className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-400">
                                                Next
                                            </span>
                                        )}
                                    </nav>
                                    <div className="flex items-center justify-end gap-2">
                                        <button
                                            type="button"
                                            onClick={closeShareModal}
                                            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="button"
                                            onClick={shareSelectedRecords}
                                            disabled={selectedRecordIds.length === 0}
                                            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            <Globe className="h-4 w-4" />
                                            Upload selected ({selectedRecordIds.length})
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* Modal for Editing & Inscribing Book No., Page No., Line No. */}
            <ChurchLedgerBookModal
                isOpen={Boolean(editingRecord)}
                record={editingRecord}
                clergy={clergy || []}
                onClose={() => setEditingRecord(null)}
            />

            {/* QUICK FOLIO VIEW MODAL (Improved Global Search Viewing) */}
            {quickViewRecord && (
                <div
                    className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
                    onClick={() => setQuickViewRecord(null)}
                >
                    <div
                        className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                            <div>
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="capitalize px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                                        {quickViewRecord.sacrament_type}
                                    </span>
                                    <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                                        {quickViewRecord.citation}
                                    </span>
                                </div>
                                <h3 className="font-serif text-xl font-bold text-slate-900">
                                    {quickViewRecord.person?.full_name ||
                                        `${quickViewRecord.person?.first_name} ${quickViewRecord.person?.last_name}`}
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                                    <Church className="w-3.5 h-3.5 text-amber-600" />
                                    <span>{quickViewRecord.originating_parish?.name || 'Parish Register'}</span>
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setQuickViewRecord(null)}
                                className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50 p-4 rounded-2xl border border-slate-200">
                            <div>
                                <span className="text-slate-500 block">Event Date</span>
                                <strong className="text-slate-900">{quickViewRecord.event_date}</strong>
                            </div>
                            <div>
                                <span className="text-slate-500 block">Officiating Minister</span>
                                <strong className="text-slate-900">
                                    {quickViewRecord.performed_by_clergy
                                        ? quickViewRecord.performed_by_clergy.titled_name ||
                                          `${quickViewRecord.performed_by_clergy.title} ${quickViewRecord.performed_by_clergy.first_name} ${quickViewRecord.performed_by_clergy.last_name}`
                                        : 'Not specified'}
                                </strong>
                            </div>
                            <div>
                                <span className="text-slate-500 block">Date of Birth / Sex</span>
                                <strong className="text-slate-900 capitalize">
                                    {quickViewRecord.person?.date_of_birth || 'N/A'} • {quickViewRecord.person?.sex || 'N/A'}
                                </strong>
                            </div>
                            <div>
                                <span className="text-slate-500 block">Place of Event</span>
                                <strong className="text-slate-900">{quickViewRecord.place_of_event || 'Parish Church'}</strong>
                            </div>
                            <div>
                                <span className="text-slate-500 block">Father&apos;s Name</span>
                                <strong className="text-slate-900">{quickViewRecord.person?.father_name || 'N/A'}</strong>
                            </div>
                            <div>
                                <span className="text-slate-500 block">Mother&apos;s Maiden Name</span>
                                <strong className="text-slate-900">{quickViewRecord.person?.mother_name || 'N/A'}</strong>
                            </div>
                            {quickViewRecord.spouse && (
                                <div className="sm:col-span-2 pt-2 border-t border-slate-200">
                                    <span className="text-slate-500 block">Spouse / Contracting Party</span>
                                    <strong className="text-rose-800 text-sm">
                                        {quickViewRecord.spouse.full_name ||
                                            `${quickViewRecord.spouse.first_name} ${quickViewRecord.spouse.last_name}`}
                                    </strong>
                                </div>
                            )}
                            {(quickViewRecord.godparents || quickViewRecord.witnesses) && (
                                <div className="sm:col-span-2 pt-2 border-t border-slate-200">
                                    <span className="text-slate-500 block">Godparents / Witnesses</span>
                                    <strong className="text-slate-900">{quickViewRecord.godparents || quickViewRecord.witnesses}</strong>
                                </div>
                            )}
                            {quickViewRecord.register_notes && (
                                <div className="sm:col-span-2 pt-2 border-t border-slate-200">
                                    <span className="text-slate-500 block">Register Notes</span>
                                    <p className="text-slate-800 italic mt-0.5">{quickViewRecord.register_notes}</p>
                                </div>
                            )}
                        </div>

                        {quickViewRecord.annotations && quickViewRecord.annotations.length > 0 && (
                            <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 space-y-2 text-xs">
                                <span className="font-bold text-amber-900 block uppercase tracking-wide">
                                    Canonical Marginal Annotations ({quickViewRecord.annotations.length})
                                </span>
                                {quickViewRecord.annotations.map((ann) => (
                                    <div key={ann.id} className="bg-white/90 p-2.5 rounded-xl border border-amber-200">
                                        <span className="font-bold capitalize text-amber-800">
                                            {ann.annotation_type.replace('_', ' ')}:
                                        </span>{' '}
                                        <span className="text-slate-800">{ann.note_text}</span>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                            <div className="flex items-center gap-2">
                                {(quickViewRecord.sacrament_type === 'marriage' || quickViewRecord.sacrament_type === 'death') && (
                                    <Link
                                        href={`/records/book-view?sacrament_type=${quickViewRecord.sacrament_type}&book=${quickViewRecord.book_number}&page=${quickViewRecord.page_number}`}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold transition"
                                    >
                                        <BookMarked className="w-3.5 h-3.5" />
                                        <span>View in Book Layout</span>
                                    </Link>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setQuickViewRecord(null)}
                                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition cursor-pointer"
                                >
                                    Close
                                </button>
                                <Link
                                    href={`/records/${quickViewRecord.id}`}
                                    className="btn-primary py-2 px-4 text-xs"
                                >
                                    Open Full Folio &amp; Annotations →
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* BATCH UPLOAD MODAL (Global Search Batch Uploading & Preview) */}
            {uploadModalOpen && (
                <div
                    className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
                    onClick={() => setUploadModalOpen(false)}
                >
                    <div
                        className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                            <div>
                                <div className="flex items-center gap-2 text-amber-700 mb-1">
                                    <FileSpreadsheet className="w-5 h-5" />
                                    <span className="text-xs font-bold uppercase tracking-wider">
                                        Batch Register Ingestion (Can. 535)
                                    </span>
                                </div>
                                <h3 className="font-serif text-xl font-bold text-slate-900">
                                    Batch Upload Canonical Records
                                </h3>
                                <p className="text-xs text-slate-600 mt-0.5">
                                    Upload a CSV file or paste spreadsheet rows to preview and transcribe multiple records in one batch.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setUploadModalOpen(false)}
                                className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Template Download & Parish Scope Selector */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-50/70 border border-amber-200 rounded-2xl p-4 text-xs">
                            <div className="flex items-center gap-2.5">
                                <button
                                    type="button"
                                    onClick={downloadCsvTemplate}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-amber-300 hover:bg-amber-100 text-amber-950 font-bold transition shadow-2xs cursor-pointer"
                                >
                                    <Download className="w-3.5 h-3.5 text-amber-700" />
                                    <span>Download CSV Template</span>
                                </button>
                                <span className="text-amber-900">
                                    Includes Baptism, Matrimony &amp; Death examples.
                                </span>
                            </div>

                            {safeParishes.length > 0 && (
                                <div className="flex items-center gap-2">
                                    <span className="font-bold text-slate-700 shrink-0">Default Parish:</span>
                                    <select
                                        value={uploadParishId}
                                        onChange={(e) => setUploadParishId(e.target.value)}
                                        className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800 max-w-[210px]"
                                    >
                                        {safeParishes.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </div>

                        {/* Upload Method Tabs */}
                        <div className="flex items-center gap-2 border-b border-slate-200 pb-2 text-xs">
                            <button
                                type="button"
                                onClick={() => setUploadTab('file')}
                                className={`px-4 py-2 rounded-xl font-bold transition cursor-pointer ${
                                    uploadTab === 'file'
                                        ? 'bg-slate-900 text-white'
                                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                }`}
                            >
                                Upload CSV File
                            </button>
                            <button
                                type="button"
                                onClick={() => setUploadTab('paste')}
                                className={`px-4 py-2 rounded-xl font-bold transition cursor-pointer ${
                                    uploadTab === 'paste'
                                        ? 'bg-slate-900 text-white'
                                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                }`}
                            >
                                Paste CSV / Spreadsheet Text
                            </button>
                        </div>

                        {uploadTab === 'file' ? (
                            <div
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    const file = e.dataTransfer.files?.[0] || null;
                                    handleFileSelect(file);
                                }}
                                onClick={() => fileInputRef.current?.click()}
                                className="border-2 border-dashed border-slate-300 hover:border-amber-500 rounded-2xl p-8 text-center bg-slate-50/70 hover:bg-amber-50/30 transition cursor-pointer space-y-2"
                            >
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".csv,.txt"
                                    className="hidden"
                                    onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
                                />
                                <Upload className="w-8 h-8 text-amber-600 mx-auto" />
                                <p className="text-sm font-bold text-slate-800">
                                    {selectedFile ? selectedFile.name : 'Click to select or drag & drop a CSV file here'}
                                </p>
                                <p className="text-xs text-slate-500">
                                    Accepts .csv or .txt files up to 5MB. Rows will be previewed below before inscribing.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                <label className="block text-xs font-bold text-slate-700">
                                    Paste CSV lines (first line must contain headers like sacrament_type, book_number, page_number, entry_number, event_date, first_name, last_name, sex):
                                </label>
                                <textarea
                                    rows={6}
                                    value={pastedCsv}
                                    onChange={(e) => handlePastedCsvChange(e.target.value)}
                                    placeholder="sacrament_type,book_number,page_number,entry_number,event_date,first_name,last_name,sex&#10;baptism,1,1,1,2026-11-20,Juan,Dela Cruz,male"
                                    className="w-full font-mono text-xs bg-slate-50 border border-slate-300 rounded-xl p-3 focus:bg-white focus:border-amber-500 outline-none"
                                />
                            </div>
                        )}

                        {/* Feedback Banner */}
                        {uploadFeedback && (
                            <div
                                className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
                                    uploadFeedback.type === 'success'
                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                        : 'bg-rose-50 border-rose-200 text-rose-900'
                                }`}
                            >
                                <div className="flex items-center gap-2 font-bold">
                                    {uploadFeedback.type === 'success' ? (
                                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                    ) : (
                                        <AlertCircle className="w-4 h-4 text-rose-600" />
                                    )}
                                    <span>{uploadFeedback.message}</span>
                                </div>
                                {uploadFeedback.errors && uploadFeedback.errors.length > 0 && (
                                    <ul className="list-disc pl-6 text-[11px] space-y-0.5 max-h-24 overflow-y-auto">
                                        {uploadFeedback.errors.map((errStr, i) => (
                                            <li key={i}>{errStr}</li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        )}

                        {/* Live Client-Side Preview Table */}
                        {parsedRows.length > 0 && (
                            <div className="space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="font-bold text-slate-800">
                                        Preview Parsed Records ({parsedRows.length} rows ready)
                                    </span>
                                    <span className="text-slate-500">Scroll horizontally/vertically to inspect</span>
                                </div>
                                <div className="dual-scroll-table overflow-x-auto overflow-y-auto max-h-52 border border-slate-200 rounded-xl">
                                    <table className="w-full min-w-[750px] text-left text-xs border-collapse">
                                        <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 text-2xs uppercase text-slate-600 font-bold">
                                            <tr>
                                                <th className="px-3 py-2">#</th>
                                                <th className="px-3 py-2">Sacrament</th>
                                                <th className="px-3 py-2">Citation (Bk-Pg-Ent)</th>
                                                <th className="px-3 py-2">Date</th>
                                                <th className="px-3 py-2">Subject Name</th>
                                                <th className="px-3 py-2">Sex</th>
                                                <th className="px-3 py-2">Parents / Spouse</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {parsedRows.slice(0, 50).map((r, i) => (
                                                <tr key={i} className="hover:bg-slate-50">
                                                    <td className="px-3 py-2 font-mono text-slate-500">{i + 1}</td>
                                                    <td className="px-3 py-2 capitalize font-semibold">{r.sacrament_type || 'baptism'}</td>
                                                    <td className="px-3 py-2 font-mono">
                                                        B{r.book_number || 1}-P{r.page_number || 1}-E{r.entry_number || i + 1}
                                                    </td>
                                                    <td className="px-3 py-2">{r.event_date || '—'}</td>
                                                    <td className="px-3 py-2 font-bold text-slate-900">
                                                        {[r.first_name, r.middle_name, r.last_name].filter(Boolean).join(' ') || '—'}
                                                    </td>
                                                    <td className="px-3 py-2 capitalize">{r.sex || 'male'}</td>
                                                    <td className="px-3 py-2 text-slate-600 truncate max-w-[200px]">
                                                        {r.spouse_first_name
                                                            ? `Spouse: ${r.spouse_first_name} ${r.spouse_last_name || ''}`
                                                            : [r.father_name, r.mother_name].filter(Boolean).join(' / ') || '—'}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={() => setUploadModalOpen(false)}
                                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                            >
                                Close
                            </button>
                            <button
                                type="button"
                                disabled={isUploading || (parsedRows.length === 0 && !selectedFile)}
                                onClick={handleBatchUploadSubmit}
                                className="btn-primary py-2 px-5 text-xs disabled:opacity-50 cursor-pointer"
                            >
                                {isUploading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>Inscribing Records...</span>
                                    </>
                                ) : (
                                    <>
                                        <Upload className="w-4 h-4" />
                                        <span>Confirm &amp; Batch Upload ({parsedRows.length} rows)</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </PortalLayout>
    );
}
