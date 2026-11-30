import React, { useMemo, useState } from 'react';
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
import StatusBadge from '@/Components/StatusBadge';
import { SacramentalRecord, Parish, Clergy, PageProps } from '@/types';
import {
    BookOpen,
    Plus,
    ShieldCheck,
    ChevronRight,
    Sparkles,
    Flame,
    Heart,
    List,
    Edit3,
} from 'lucide-react';
import ChurchLedgerBookView from './ChurchLedgerBookView';
import ChurchLedgerBookModal from './ChurchLedgerBookModal';

interface PaginatedRecords extends DataTablePagination {
    data: SacramentalRecord[];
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
        date_from?: string;
        date_to?: string;
        book?: string;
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
    const [ledgerSacrament, setLedgerSacrament] = useState<'baptism' | 'confirmation'>('baptism');
    const [editingRecord, setEditingRecord] = useState<SacramentalRecord | null>(null);

    const sacramentType = filters.sacrament_type || '';
    const safeParishes = parishes || [];
    const safeClergy = clergy || [];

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
                    const key = r.sacrament_type || '__none__';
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
            render: (record) => (
                <div className="inline-flex items-center justify-end gap-2 whitespace-nowrap">
                    {!isAdmin && (
                        <button
                            type="button"
                            onClick={() => setEditingRecord(record)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition shadow-2xs cursor-pointer"
                            title="Record to Physical Book / Edit Coordinates"
                        >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Record</span>
                        </button>
                    )}

                    <Link
                        href={`/records/${record.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold border border-slate-200 transition shadow-2xs"
                    >
                        <span>View Folio</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                </div>
            ),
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
        <PortalLayout activeTab="records" title="Canonical Registers">
            <Head title="Canonical Registers — RCAL PIMS" />

            {/* Header Action Bar */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
                <div>
                    <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#0b1727]">
                        Parish Canonical Registers
                    </h2>
                    <p className="text-sm text-slate-600 mt-0.5">
                        High-capacity archival ledger of sacramental folios protected under Code of Canon Law Can. 535 immutability.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                    {/* View Switcher: Church Ledger Book View vs Standard List */}
                    <div className="inline-flex items-center p-1 bg-white rounded-full border border-slate-300/90 shadow-2xs">
                        <button
                            type="button"
                            onClick={() => setViewMode('ledger')}
                            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                                viewMode === 'ledger'
                                    ? 'bg-[#0b1727] text-amber-400 shadow-xs'
                                    : 'text-slate-600 hover:text-[#0b1727]'
                            }`}
                        >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>Church Ledger (Libro View)</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setViewMode('standard')}
                            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                                viewMode === 'standard'
                                    ? 'bg-[#0b1727] text-amber-400 shadow-xs'
                                    : 'text-slate-600 hover:text-[#0b1727]'
                            }`}
                        >
                            <List className="w-3.5 h-3.5" />
                            <span>Standard List</span>
                        </button>
                    </div>

                    {!isAdmin ? (
                        <Link href="/records/create" className="btn-primary flex items-center gap-1.5 whitespace-nowrap text-sm py-2 px-5">
                            <Plus className="w-4 h-4 text-amber-400" />
                            <span>Transcribe Entry</span>
                        </Link>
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
            )}

            {/* Modal for Editing & Inscribing Book No., Page No., Line No. */}
            <ChurchLedgerBookModal
                isOpen={Boolean(editingRecord)}
                record={editingRecord}
                clergy={clergy || []}
                onClose={() => setEditingRecord(null)}
            />
        </PortalLayout>
    );
}
