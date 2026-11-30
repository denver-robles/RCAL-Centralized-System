import React, { useState, useRef } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { PortalLayout } from '@/Layouts/PortalLayout';
import { SacramentalRecord, Parish, Clergy } from '@/types';
import {
    BookOpen,
    Search,
    Filter,
    Plus,
    Calendar,
    ShieldCheck,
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
} from 'lucide-react';
import ChurchLedgerBookView from './ChurchLedgerBookView';
import ChurchLedgerBookModal from './ChurchLedgerBookModal';

interface PaginatedRecords {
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
        year?: string;
        book?: string;
        page?: string;
    };
}

const SACRAMENT_CONFIG = {
    baptism: {
        label: 'Baptism',
        badgeClass: 'bg-sky-50 text-sky-800 border-sky-300',
        accentBar: 'bg-sky-500',
        icon: Sparkles,
    },
    confirmation: {
        label: 'Confirmation',
        badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-300',
        accentBar: 'bg-emerald-500',
        icon: Flame,
    },
    marriage: {
        label: 'Holy Matrimony',
        badgeClass: 'bg-rose-50 text-rose-800 border-rose-300',
        accentBar: 'bg-rose-500',
        icon: Heart,
    },
    death: {
        label: 'Death / Burial',
        badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
        accentBar: 'bg-slate-500',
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

export default function Index({ records, ledgerRecords = [], parishes = [], clergy = [], filters }: RecordsIndexProps) {
    const [viewMode, setViewMode] = useState<'standard' | 'ledger'>('standard');
    const [ledgerSacrament, setLedgerSacrament] = useState<
        'baptism' | 'confirmation' | 'matrimony' | 'death'
    >('baptism');
    const [editingRecord, setEditingRecord] = useState<SacramentalRecord | null>(null);
    const [searchTerm, setSearchTerm] = useState(filters.search || filters.name || '');
    const [sacramentType, setSacramentType] = useState(filters.sacrament_type || '');
    const [parishId, setParishId] = useState(filters.parish_id || '');
    const [year, setYear] = useState(filters.year || '');
    const [bookFilter, setBookFilter] = useState(filters.book || '');
    const [pageFilter, setPageFilter] = useState(filters.page || '');
    const [showAdvanced, setShowAdvanced] = useState(Boolean(parishId || year || bookFilter || pageFilter));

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
        setSacramentType(type);
        executeSearch(type);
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
                router.post(`/global-search/unshare-record/${record.id}`, {}, { preserveScroll: true });
            }
        } else {
            router.post(`/global-search/share-record/${record.id}`, {}, { preserveScroll: true });
        }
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

    return (
        <PortalLayout activeTab="records" title="Canonical Registers">
            <Head title="Canonical Registers — RCAL PIMS" />

            {/* Header Action Bar */}
            <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4 mb-6">
                <div>
                    <h2 className="text-xl sm:text-2xl font-serif font-bold text-slate-900">
                        Canonical Registers
                    </h2>
                    <p className="text-sm text-slate-600 mt-0.5">
                        Archdiocesan archival ledger protected under Code of Canon Law Can. 535 immutability.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 w-full xl:w-auto">
                    {/* View Switcher: Church Ledger Book View vs Standard List */}
                    <div className="inline-flex items-center p-1 bg-slate-200/80 rounded-xl border border-slate-300">
                        <button
                            type="button"
                            onClick={() => setViewMode('ledger')}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                                viewMode === 'ledger'
                                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                                    : 'text-slate-700 hover:text-slate-900'
                            }`}
                        >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>Church Ledger (Libro View)</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setViewMode('standard')}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                                viewMode === 'standard'
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-700 hover:text-slate-900'
                            }`}
                        >
                            <List className="w-3.5 h-3.5" />
                            <span>Standard List</span>
                        </button>
                    </div>

                    <Link
                        href="/records/archive"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-950 font-bold text-xs transition shadow-2xs whitespace-nowrap"
                        title="Search records and certificates shared across the archdiocese"
                    >
                        <Globe className="w-3.5 h-3.5 text-sky-600" />
                        <span>Archdiocesan Archive</span>
                    </Link>

                    <button
                        type="button"
                        onClick={() => {
                            setUploadFeedback(null);
                            setUploadModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs transition shadow-2xs cursor-pointer whitespace-nowrap"
                    >
                        <Upload className="w-3.5 h-3.5 text-amber-600" />
                        <span>Batch Upload (CSV)</span>
                    </button>

                    <Link
                        href={`/records/batch-create${sacramentType ? `?sacrament_type=${sacramentType}` : ''}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-800 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition shadow-2xs whitespace-nowrap"
                    >
                        <Layers className="w-3.5 h-3.5 text-amber-400" />
                        <span>Batch Entry</span>
                    </Link>

                    <Link href="/records/create" className="btn-primary py-2 px-3.5 text-xs flex items-center gap-1.5 whitespace-nowrap">
                        <Plus className="w-4 h-4" />
                        <span>Transcribe Entry</span>
                    </Link>
                </div>
            </div>

            {viewMode === 'ledger' ? (
                /* ── Church Ledger Book View (Matching Physical Church Books) ── */
                <ChurchLedgerBookView
                    records={ledgerRecords.length > 0 ? ledgerRecords : records.data}
                    clergy={clergy}
                    activeSacrament={ledgerSacrament}
                    onSacramentChange={setLedgerSacrament}
                />
            ) : (
                /* ── Standard Archival List View ── */
                <>
                    {/* Search & Quick Sacrament Filters */}
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 mb-6 shadow-xs space-y-4">
                {/* Search Bar Row */}
                <form onSubmit={handleFormSubmit} className="flex flex-col sm:flex-row items-center gap-3">
                    <div className="relative flex-1 w-full">
                        <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-amber-600" />
                        <input
                            type="text"
                            placeholder="Search: subject name, parents, spouse, officiating clergy, parish, citation, sponsors, or notes..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-9 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition"
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchTerm('');
                                    router.get(
                                        '/records',
                                        { sacrament_type: sacramentType, parish_id: parishId, year, book: bookFilter, page: pageFilter },
                                        { preserveState: true, replace: true }
                                    );
                                }}
                                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        )}
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <button type="submit" className="btn-primary py-2.5 px-5 text-sm flex items-center gap-1.5 cursor-pointer">
                            <Search className="w-4 h-4" />
                            <span>Search</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setShowAdvanced(!showAdvanced)}
                            className={`px-3.5 py-2.5 rounded-xl border text-sm font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                                showAdvanced || parishId || year || bookFilter || pageFilter
                                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                            }`}
                        >
                            <Filter className="w-4 h-4" />
                            <span>Filters</span>
                            {(parishId || year || bookFilter || pageFilter) && (
                                <span className="w-2 h-2 rounded-full bg-amber-500" />
                            )}
                        </button>

                        {(searchTerm || sacramentType || parishId || year || bookFilter || pageFilter) && (
                            <button
                                type="button"
                                onClick={handleReset}
                                className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 text-sm font-medium transition cursor-pointer"
                            >
                                Reset
                            </button>
                        )}
                    </div>
                </form>

                {/* Collapsible Advanced Filters */}
                {showAdvanced && (
                    <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 animate-in fade-in">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                                Originating Parish Jurisdiction
                            </label>
                            <select
                                value={parishId}
                                onChange={(e) => {
                                    setParishId(e.target.value);
                                    router.get(
                                        '/records',
                                        {
                                            search: searchTerm,
                                            sacrament_type: sacramentType,
                                            parish_id: e.target.value,
                                            year,
                                            book: bookFilter,
                                            page: pageFilter,
                                        },
                                        { preserveState: true, replace: true }
                                    );
                                }}
                                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                            >
                                <option value="">All Parishes (Archdiocese-Wide)</option>
                                {safeParishes.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.name} {p.city_municipality ? `(${p.city_municipality})` : ''}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                                Event Year
                            </label>
                            <input
                                type="number"
                                placeholder="e.g. 2026"
                                value={year}
                                onChange={(e) => setYear(e.target.value)}
                                onBlur={() => executeSearch()}
                                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                                Book / Volume No.
                            </label>
                            <input
                                type="number"
                                min="1"
                                placeholder="e.g. 1"
                                value={bookFilter}
                                onChange={(e) => setBookFilter(e.target.value)}
                                onBlur={() => executeSearch()}
                                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                                Page / Folio No.
                            </label>
                            <input
                                type="number"
                                min="1"
                                placeholder="e.g. 12"
                                value={pageFilter}
                                onChange={(e) => setPageFilter(e.target.value)}
                                onBlur={() => executeSearch()}
                                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                            />
                        </div>
                    </div>
                )}

                {/* Quick 1-Click Sacrament Filter Pills */}
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 pb-1">
                    <div className="flex items-center gap-2 overflow-x-auto">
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
                </div>

                {searchTerm && (
                    <div className="flex items-center justify-between text-xs bg-amber-50/70 border border-amber-200 rounded-xl px-3.5 py-2 text-amber-900">
                        <span>
                            Search active for <strong className="font-bold">&ldquo;{searchTerm}&rdquo;</strong> — matched{' '}
                            <strong>{records.total}</strong> canonical folio(s).
                        </span>
                        <span className="text-[11px] text-amber-700 hidden sm:inline">
                            Matches highlighted in yellow
                        </span>
                    </div>
                )}
            </div>

            {/* High-Capacity Archival Data Table with FROZEN HEADER ROWS and BOTH Vertical + Horizontal Scrollbars */}
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[11px] text-slate-500 font-medium">
                    <span>
                        Scroll horizontally &amp; vertically — column headers remain frozen at the top.
                    </span>
                    <span className="font-mono">
                        Showing {records?.data?.length || 0} of {records.total} records
                    </span>
                </div>

                <div className="dual-scroll-table overflow-x-scroll overflow-y-scroll max-h-[62vh]">
                    <table className="w-full min-w-[1300px] text-left text-sm border-collapse">
                        <thead className="sticky top-0 z-20 bg-slate-100 border-b-2 border-slate-300 shadow-[0_2px_4px_rgba(0,0,0,0.06)] text-2xs uppercase tracking-wider font-bold text-slate-700">
                            <tr>
                                <th className="sticky left-0 top-0 z-30 bg-slate-100 px-5 py-3.5 border-r border-slate-200 whitespace-nowrap">
                                    Subject &amp; Family Lineage
                                </th>
                                <th className="sticky top-0 bg-slate-100 px-4 py-3.5 whitespace-nowrap">
                                    Register
                                </th>
                                <th className="sticky top-0 bg-slate-100 px-4 py-3.5 whitespace-nowrap">
                                    Canon 535 Citation
                                </th>
                                <th className="sticky top-0 bg-slate-100 px-4 py-3.5 whitespace-nowrap">
                                    Event Date
                                </th>
                                <th className="sticky top-0 bg-slate-100 px-4 py-3.5 whitespace-nowrap">
                                    Parents (Father &amp; Mother)
                                </th>
                                <th className="sticky top-0 bg-slate-100 px-4 py-3.5 whitespace-nowrap">
                                    Godparents / Witnesses
                                </th>
                                <th className="sticky top-0 bg-slate-100 px-4 py-3.5 whitespace-nowrap">
                                    Officiating Clergy
                                </th>
                                <th className="sticky top-0 bg-slate-100 px-4 py-3.5 whitespace-nowrap">
                                    Originating Parish
                                </th>
                                <th className="sticky top-0 bg-slate-100 px-3 py-3.5 text-center whitespace-nowrap">
                                    Annotations
                                </th>
                                <th className="sticky top-0 bg-slate-100 px-5 py-3.5 text-right whitespace-nowrap">
                                    Viewing &amp; Action
                                </th>
                            </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100 text-slate-800">
                            {!records?.data || records.data.length === 0 ? (
                                <tr>
                                    <td colSpan={10} className="px-5 py-12 text-center text-slate-500 space-y-2">
                                        <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
                                        <p className="font-semibold text-slate-700 text-sm">
                                            No canonical records match the current search or filter criteria.
                                        </p>
                                        <p className="text-xs text-slate-400">
                                            Try modifying your search term, parish jurisdiction, or sacrament type.
                                        </p>
                                    </td>
                                </tr>
                            ) : (
                                records.data.map((record) => {
                                    const personName =
                                        record.person?.full_name ||
                                        [record.person?.first_name, record.person?.middle_name, record.person?.last_name, record.person?.suffix]
                                            .filter(Boolean)
                                            .join(' ') ||
                                        'N/A';
                                    const citation =
                                        record.citation ||
                                        `Book ${record.book_number}, Page ${record.page_number}, Entry ${record.entry_number}`;

                                    const cfg = SACRAMENT_CONFIG[record.sacrament_type as keyof typeof SACRAMENT_CONFIG] || {
                                        label: record.sacrament_type,
                                        badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
                                        accentBar: 'bg-slate-400',
                                        icon: BookOpen,
                                    };

                                    const clergyName = record.performed_by_clergy
                                        ? record.performed_by_clergy.titled_name ||
                                          `${record.performed_by_clergy.title} ${record.performed_by_clergy.first_name} ${record.performed_by_clergy.last_name}`
                                        : '—';

                                    const spouseName = record.spouse
                                        ? record.spouse.full_name || `${record.spouse.first_name} ${record.spouse.last_name}`
                                        : null;

                                    return (
                                        <tr key={record.id} className="hover:bg-amber-50/30 transition-colors group">
                                            {/* Frozen Left Subject Column */}
                                            <td className="sticky left-0 z-10 bg-white group-hover:bg-amber-50/60 px-5 py-3 border-r border-slate-100 min-w-[230px]">
                                                <div className="font-serif font-bold text-slate-900 text-sm group-hover:text-amber-900 transition">
                                                    {highlightText(personName)}
                                                </div>
                                                {spouseName ? (
                                                    <div className="text-2xs text-rose-700 font-medium mt-0.5 flex items-center gap-1">
                                                        <Heart className="w-3 h-3 text-rose-500 shrink-0" />
                                                        <span>Spouse: {highlightText(spouseName)}</span>
                                                    </div>
                                                ) : record.person?.date_of_birth ? (
                                                    <div className="text-2xs text-slate-500 mt-0.5">
                                                        Born {record.person.date_of_birth} {record.person.sex ? `• ${record.person.sex}` : ''}
                                                    </div>
                                                ) : null}
                                            </td>

                                            <td className="px-4 py-3 whitespace-nowrap">
                                                <span
                                                    className={`inline-block capitalize px-2.5 py-0.5 rounded-full text-2xs font-bold border ${cfg.badgeClass}`}
                                                >
                                                    {cfg.label}
                                                </span>
                                            </td>

                                            <td className="px-4 py-3 whitespace-nowrap">
                                                <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-amber-50/80 text-amber-900 border border-amber-200/70 inline-block">
                                                    {highlightText(citation)}
                                                </span>
                                            </td>

                                            <td className="px-4 py-3 text-xs text-slate-700 font-medium whitespace-nowrap">
                                                {record.event_date}
                                            </td>

                                            <td className="px-4 py-3 text-xs text-slate-700 max-w-[240px]">
                                                {record.person?.father_name || record.person?.mother_name ? (
                                                    <div className="space-y-0.5 truncate">
                                                        {record.person.father_name && (
                                                            <div className="truncate" title={record.person.father_name}>
                                                                <span className="text-slate-400">F:</span> {highlightText(record.person.father_name)}
                                                            </div>
                                                        )}
                                                        {record.person.mother_name && (
                                                            <div className="truncate" title={record.person.mother_name}>
                                                                <span className="text-slate-400">M:</span> {highlightText(record.person.mother_name)}
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-slate-400">—</span>
                                                )}
                                            </td>

                                            <td className="px-4 py-3 text-xs text-slate-600 max-w-[220px] truncate" title={record.godparents || record.witnesses || ''}>
                                                {record.godparents || record.witnesses ? (
                                                    highlightText(record.godparents || record.witnesses)
                                                ) : (
                                                    <span className="text-slate-400">—</span>
                                                )}
                                            </td>

                                            <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                                                {highlightText(clergyName)}
                                            </td>

                                            <td
                                                className="px-4 py-3 text-xs text-slate-700 max-w-[200px] truncate"
                                                title={record.originating_parish?.name}
                                            >
                                                {highlightText(record.originating_parish?.name || `Parish #${record.originating_parish_id}`)}
                                            </td>

                                            <td className="px-3 py-3 text-center whitespace-nowrap">
                                                {record.annotations && record.annotations.length > 0 ? (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-2xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                                                        {record.annotations.length} Note{record.annotations.length > 1 ? 's' : ''}
                                                    </span>
                                                ) : (
                                                    <span className="text-2xs text-slate-400">—</span>
                                                )}
                                            </td>

                                            <td className="px-5 py-3 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => setEditingRecord(record)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition shadow-2xs cursor-pointer"
                                                        title="Record to Physical Book / Edit Coordinates"
                                                    >
                                                        <Edit3 className="w-3.5 h-3.5" />
                                                        <span>Record</span>
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => setQuickViewRecord(record)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-300 transition shadow-2xs cursor-pointer"
                                                        title="Quick View Folio Details"
                                                    >
                                                        <Eye className="w-3.5 h-3.5 text-amber-600" />
                                                        <span>Quick View</span>
                                                    </button>

                                                    <Link
                                                        href={`/records/${record.id}`}
                                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-amber-400 hover:text-slate-950 text-slate-800 text-xs font-bold border border-slate-200 hover:border-amber-400 transition shadow-2xs group-hover:bg-amber-400 group-hover:text-slate-950"
                                                    >
                                                        <span>Folio</span>
                                                        <ChevronRight className="w-3.5 h-3.5" />
                                                    </Link>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Pagination Controls */}
            {records && records.last_page > 1 && (
                <div className="mt-6 px-5 py-4 rounded-2xl bg-white border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-slate-700 shadow-2xs">
                    <div>
                        Showing page <span className="font-bold text-slate-900">{records.current_page}</span> of{' '}
                        <span className="font-bold text-slate-900">{records.last_page}</span> (
                        <span className="font-bold text-slate-900">{records.total}</span> records total)
                    </div>
                    <div className="flex gap-2">
                        {records.prev_page_url && (
                            <Link href={records.prev_page_url} preserveScroll preserveState className="btn-cancel py-2 px-4 text-sm font-semibold">
                                ← Previous
                            </Link>
                        )}
                        <nav className="flex items-center gap-1" aria-label="Records pages">
                            {records.links
                                .filter((link) => /^\d+$/.test(link.label))
                                .map((link) =>
                                    link.url ? (
                                        <Link
                                            key={link.label}
                                            href={link.url}
                                            preserveScroll
                                            preserveState
                                            aria-current={link.active ? 'page' : undefined}
                                            className={`min-w-9 rounded-lg border px-3 py-2 text-sm font-semibold ${
                                                link.active
                                                    ? 'border-amber-500 bg-amber-500 text-slate-950'
                                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                            }`}
                                        >
                                            {link.label}
                                        </Link>
                                    ) : (
                                        <span
                                            key={link.label}
                                            aria-current={link.active ? 'page' : undefined}
                                            className="min-w-9 rounded-lg border border-amber-500 bg-amber-500 px-3 py-2 text-center text-sm font-semibold text-slate-950"
                                        >
                                            {link.label}
                                        </span>
                                    ),
                                )}
                        </nav>
                        {records.next_page_url && (
                            <Link href={records.next_page_url} preserveScroll preserveState className="btn-cancel py-2 px-4 text-sm font-semibold">
                                Next →
                            </Link>
                        )}
                    </div>
                </div>
            )}
            </>
            )}

            {/* ── Modal for Editing & Inscribing Book No., Page No., Line No. ── */}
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
