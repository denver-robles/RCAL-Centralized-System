import React, { useState } from 'react';
import { Head, useForm, Link } from '@inertiajs/react';
import PortalLayout from '@/Layouts/PortalLayout';
import FormActions from '@/Components/FormActions';
import { Clergy, PageProps, Parish, SacramentType } from '@/types';
import {
    BookOpen,
    Calendar,
    Users,
    Plus,
    Trash2,
    Copy,
    FileText,
    CheckCircle2,
    ArrowLeft,
    Church,
    AlertCircle,
    ShieldAlert,
    Hash,
    Sparkles,
} from 'lucide-react';

interface Props extends PageProps {
    parishes: Parish[];
    clergy: Clergy[];
    initialSacrament?: SacramentType;
    defaultDate?: string;
}

interface BatchRow {
    id: string;
    page_number: number;
    entry_number: number;
    first_name: string;
    middle_name: string;
    last_name: string;
    suffix: string;
    sex: 'male' | 'female';
    date_of_birth: string;
    place_of_birth: string;
    date_of_death: string;
    father_name: string;
    mother_name: string;
    spouse_first_name: string;
    spouse_last_name: string;
    legitimacy: string;
    godparents: string;
    witnesses: string;
    register_notes: string;
}

const createEmptyRow = (entryNum = 1, pageNum = 1): BatchRow => ({
    id: Math.random().toString(36).substring(2, 9),
    page_number: pageNum,
    entry_number: entryNum,
    first_name: '',
    middle_name: '',
    last_name: '',
    suffix: '',
    sex: 'male',
    date_of_birth: '',
    place_of_birth: '',
    date_of_death: '',
    father_name: '',
    mother_name: '',
    spouse_first_name: '',
    spouse_last_name: '',
    legitimacy: 'legitimate',
    godparents: '',
    witnesses: '',
    register_notes: '',
});

export default function BatchCreate({ auth, parishes, clergy, initialSacrament = 'baptism', defaultDate }: Props) {
    const defaultParishId = auth.user?.home_parish_id || (parishes.length > 0 ? parishes[0].id : 1);

    const [rows, setRows] = useState<BatchRow[]>([
        createEmptyRow(1, 1),
        createEmptyRow(2, 1),
        createEmptyRow(3, 1),
    ]);

    const { data, setData, post, processing, errors } = useForm({
        originating_parish_id: defaultParishId,
        sacrament_type: initialSacrament,
        event_date: defaultDate || new Date().toISOString().slice(0, 10),
        event_time: '09:00',
        book_number: 1,
        performed_by_clergy_id: '' as string | number,
        place_of_event: '',
        entries: rows,
    });

    const updateShared = (field: string, value: any) => {
        setData(field as any, value);
    };

    const updateRow = (index: number, field: keyof BatchRow, value: any) => {
        const next = [...rows];
        next[index] = { ...next[index], [field]: value };
        setRows(next);
        setData('entries', next);
    };

    const addRow = () => {
        const lastRow = rows[rows.length - 1];
        const nextEntry = lastRow ? Number(lastRow.entry_number) + 1 : 1;
        const nextPage = lastRow ? Number(lastRow.page_number) : 1;
        const newRow = createEmptyRow(nextEntry, nextPage);
        const updated = [...rows, newRow];
        setRows(updated);
        setData('entries', updated);
    };

    const duplicateRow = (index: number) => {
        const source = rows[index];
        const nextEntry = rows.length > 0 ? Math.max(...rows.map((r) => Number(r.entry_number) || 0)) + 1 : 1;
        const clone: BatchRow = {
            ...source,
            id: Math.random().toString(36).substring(2, 9),
            entry_number: nextEntry,
            first_name: '',
            middle_name: '',
            last_name: source.last_name, // keep family name for siblings
        };
        const updated = [...rows.slice(0, index + 1), clone, ...rows.slice(index + 1)];
        setRows(updated);
        setData('entries', updated);
    };

    const removeRow = (index: number) => {
        if (rows.length <= 1) return;
        const updated = rows.filter((_, i) => i !== index);
        setRows(updated);
        setData('entries', updated);
    };

    const autoNumberEntries = () => {
        const startingNum = rows[0]?.entry_number || 1;
        const startingPage = rows[0]?.page_number || 1;
        const updated = rows.map((r, i) => ({
            ...r,
            entry_number: Number(startingNum) + i,
            page_number: Number(startingPage),
        }));
        setRows(updated);
        setData('entries', updated);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/records/batch');
    };

    const isMarriage = data.sacrament_type === 'marriage';
    const isDeath = data.sacrament_type === 'death';
    const isBaptism = data.sacrament_type === 'baptism';

    return (
        <PortalLayout
            title="Batch Inscribe Canonical Entries"
            subtitle="Mass inscription for sacramental rites sharing identical ceremony date, minister, and volume (Can. 535 §1)"
            activeTab="records"
        >
            <Head title="Batch Inscribe Canonical Register - RCAL PIMS" />

            <div className="max-w-7xl mx-auto space-y-6">
                {/* Navigation Back */}
                <div className="flex items-center justify-between">
                    <Link
                        href="/records"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Back to Canonical Registers</span>
                    </Link>
                    <div className="flex items-center gap-2">
                        <Link
                            href="/records/create"
                            className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                        >
                            Single Entry Mode
                        </Link>
                    </div>
                </div>

                {/* Canonical Instruction Banner */}
                <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-amber-900 shadow-xs">
                    <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-xs space-y-1">
                        <strong className="font-bold text-amber-950 block">Canon 535 §1 Batch Inscription Guidelines:</strong>
                        <p className="text-amber-900/90 leading-relaxed">
                            Use this workflow when recording communal baptisms, mass confirmations, or registers where ceremonies share the same parish, event date, and solemnizing minister. Each row creates an individual permanent legal canonical record in the parish register ledger.
                        </p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* SECTION 1: Shared Ceremony Metadata */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
                        <div className="flex items-center gap-2 text-amber-700 border-b border-slate-200 pb-3">
                            <BookOpen className="w-5 h-5 text-amber-600" />
                            <h2 className="font-serif text-base sm:text-lg font-bold text-slate-900">
                                1. Shared Ceremony &amp; Registry Metadata
                            </h2>
                            <span className="text-xs bg-amber-100 text-amber-800 font-bold px-2.5 py-0.5 rounded-full ml-auto">
                                Applies to all {rows.length} entries
                            </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
                            {/* Sacrament Type */}
                            <div className="lg:col-span-2">
                                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                                    Sacrament Register <span className="text-rose-600">*</span>
                                </label>
                                <select
                                    value={data.sacrament_type}
                                    onChange={(e) => updateShared('sacrament_type', e.target.value as SacramentType)}
                                    className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2 text-xs font-semibold focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none shadow-2xs"
                                >
                                    <option value="baptism">Baptism (Baptismus)</option>
                                    <option value="confirmation">Confirmation (Confirmatio)</option>
                                    <option value="marriage">Marriage (Matrimonium)</option>
                                    <option value="death">Death / Burial (Defunctis)</option>
                                </select>
                                {errors.sacrament_type && (
                                    <p className="text-rose-600 text-2xs mt-1 font-medium">{errors.sacrament_type}</p>
                                )}
                            </div>

                            {/* Originating Parish */}
                            <div className="lg:col-span-2">
                                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                                    Originating Parish <span className="text-rose-600">*</span>
                                </label>
                                <select
                                    value={data.originating_parish_id}
                                    disabled={!auth.user?.is_archdiocese_wide}
                                    onChange={(e) => updateShared('originating_parish_id', parseInt(e.target.value))}
                                    className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2 text-xs font-semibold focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none shadow-2xs disabled:opacity-60 truncate"
                                >
                                    {parishes.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.name} {p.city_municipality ? `(${p.city_municipality})` : ''}
                                        </option>
                                    ))}
                                </select>
                                {errors.originating_parish_id && (
                                    <p className="text-rose-600 text-2xs mt-1 font-medium">{errors.originating_parish_id}</p>
                                )}
                            </div>

                            {/* Ceremony Event Date */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                                    Event Date <span className="text-rose-600">*</span>
                                </label>
                                <input
                                    type="date"
                                    value={data.event_date}
                                    onChange={(e) => updateShared('event_date', e.target.value)}
                                    className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2 text-xs font-semibold focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none shadow-2xs"
                                />
                                {errors.event_date && (
                                    <p className="text-rose-600 text-2xs mt-1 font-medium">{errors.event_date}</p>
                                )}
                            </div>

                            {/* Ceremony Event Time */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                                    Same Time
                                </label>
                                <input
                                    type="time"
                                    value={data.event_time}
                                    onChange={(e) => updateShared('event_time', e.target.value)}
                                    className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2 text-xs font-semibold focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none shadow-2xs"
                                />
                            </div>

                            {/* Book / Volume No. */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                                    Book / Volume <span className="text-rose-600">*</span>
                                </label>
                                <input
                                    type="number"
                                    min="1"
                                    value={data.book_number}
                                    onChange={(e) => updateShared('book_number', parseInt(e.target.value) || 1)}
                                    className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2 text-xs font-semibold focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none shadow-2xs"
                                />
                                {errors.book_number && (
                                    <p className="text-rose-600 text-2xs mt-1 font-medium">{errors.book_number}</p>
                                )}
                            </div>

                            {/* Officiating Minister */}
                            <div className="lg:col-span-2">
                                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                                    Officiating Minister (Priest / Deacon)
                                </label>
                                <select
                                    value={data.performed_by_clergy_id}
                                    onChange={(e) =>
                                        updateShared('performed_by_clergy_id', e.target.value ? parseInt(e.target.value) : '')
                                    }
                                    className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2 text-xs font-semibold focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none shadow-2xs"
                                >
                                    <option value="">-- Select Officiating Clergy --</option>
                                    {clergy.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.titled_name || `${c.title} ${c.first_name} ${c.last_name}`}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Place of Event */}
                            <div className="lg:col-span-3">
                                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                                    Place of Event / Chapel
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Parish Main Church, St. Jude Chapel"
                                    value={data.place_of_event}
                                    onChange={(e) => updateShared('place_of_event', e.target.value)}
                                    className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-2 text-xs font-semibold focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none shadow-2xs"
                                />
                            </div>
                        </div>
                    </div>

                    {/* SECTION 2: Dynamic Multi-Row Entries Grid */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
                            <div className="flex items-center gap-2">
                                <Users className="w-5 h-5 text-amber-600" />
                                <h2 className="font-serif text-base sm:text-lg font-bold text-slate-900">
                                    2. Individual Candidate &amp; Folio Entries ({rows.length})
                                </h2>
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={autoNumberEntries}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-2xs"
                                    title="Auto-sequence Entry numbers from row 1 downwards"
                                >
                                    <Hash className="w-3.5 h-3.5 text-slate-500" />
                                    <span>Auto-number Entries</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={addRow}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition shadow-2xs cursor-pointer"
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Add Row</span>
                                </button>
                            </div>
                        </div>

                        {/* Individual Rows List */}
                        <div className="space-y-4">
                            {rows.map((row, idx) => {
                                const rowErrorPrefix = `entries.${idx}.`;
                                const hasRowErrors = Object.keys(errors).some((k) => k.startsWith(rowErrorPrefix));

                                return (
                                    <div
                                        key={row.id}
                                        className={`rounded-xl border p-4 transition-colors ${
                                            hasRowErrors
                                                ? 'border-rose-300 bg-rose-50/30'
                                                : idx % 2 === 0
                                                ? 'border-slate-200 bg-white'
                                                : 'border-slate-200 bg-slate-50/60'
                                        }`}
                                    >
                                        {/* Row Header with numbering and row actions */}
                                        <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 text-xs">
                                            <div className="flex items-center gap-2">
                                                <span className="w-6 h-6 rounded-full bg-slate-900 text-white font-bold inline-flex items-center justify-center text-xs">
                                                    {idx + 1}
                                                </span>
                                                <span className="font-bold text-slate-900">
                                                    Folio {row.page_number}, Entry #{row.entry_number}
                                                </span>
                                                {row.first_name && (
                                                    <span className="text-slate-600 font-semibold truncate max-w-xs">
                                                        — {row.first_name} {row.last_name}
                                                    </span>
                                                )}
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => duplicateRow(idx)}
                                                    className="p-1.5 text-slate-500 hover:text-amber-800 hover:bg-amber-50 rounded-lg transition"
                                                    title="Duplicate row structure for sibling"
                                                >
                                                    <Copy className="w-3.5 h-3.5" />
                                                </button>
                                                {rows.length > 1 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => removeRow(idx)}
                                                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                                        title="Remove this row"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        {/* Citation & Subject Name Grid */}
                                        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-3 text-xs mb-3">
                                            {/* Page No */}
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                                                    Page <span className="text-rose-600">*</span>
                                                </label>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    value={row.page_number}
                                                    onChange={(e) =>
                                                        updateRow(idx, 'page_number', parseInt(e.target.value) || 1)
                                                    }
                                                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:border-amber-500 outline-none"
                                                />
                                            </div>

                                            {/* Entry No */}
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                                                    Entry # <span className="text-rose-600">*</span>
                                                </label>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    value={row.entry_number}
                                                    onChange={(e) =>
                                                        updateRow(idx, 'entry_number', parseInt(e.target.value) || 1)
                                                    }
                                                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:border-amber-500 outline-none"
                                                />
                                            </div>

                                            {/* First Name */}
                                            <div className="col-span-2">
                                                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                                                    First Name <span className="text-rose-600">*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    placeholder="e.g. Maria Clara"
                                                    value={row.first_name}
                                                    onChange={(e) => updateRow(idx, 'first_name', e.target.value)}
                                                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:border-amber-500 outline-none"
                                                />
                                            </div>

                                            {/* Middle Name */}
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                                                    Middle Name
                                                </label>
                                                <input
                                                    type="text"
                                                    placeholder="Santos"
                                                    value={row.middle_name}
                                                    onChange={(e) => updateRow(idx, 'middle_name', e.target.value)}
                                                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:border-amber-500 outline-none"
                                                />
                                            </div>

                                            {/* Last Name */}
                                            <div className="col-span-2">
                                                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                                                    Last Name <span className="text-rose-600">*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    placeholder="Dela Cruz"
                                                    value={row.last_name}
                                                    onChange={(e) => updateRow(idx, 'last_name', e.target.value)}
                                                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:border-amber-500 outline-none"
                                                />
                                            </div>

                                            {/* Sex */}
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                                                    Sex <span className="text-rose-600">*</span>
                                                </label>
                                                <select
                                                    value={row.sex}
                                                    onChange={(e) => updateRow(idx, 'sex', e.target.value)}
                                                    className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs text-slate-900 focus:border-amber-500 outline-none"
                                                >
                                                    <option value="male">Male</option>
                                                    <option value="female">Female</option>
                                                </select>
                                            </div>
                                        </div>

                                        {/* Secondary Row: Birth, Parents, Marriage/Death specific */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 text-xs">
                                            {/* Date of Birth */}
                                            <div>
                                                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                                                    Date of Birth
                                                </label>
                                                <input
                                                    type="date"
                                                    value={row.date_of_birth}
                                                    onChange={(e) => updateRow(idx, 'date_of_birth', e.target.value)}
                                                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs text-slate-900 focus:border-amber-500 outline-none"
                                                />
                                            </div>

                                            {/* Place of Birth */}
                                            <div>
                                                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                                                    Birthplace
                                                </label>
                                                <input
                                                    type="text"
                                                    placeholder="City, Province"
                                                    value={row.place_of_birth}
                                                    onChange={(e) => updateRow(idx, 'place_of_birth', e.target.value)}
                                                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs text-slate-900 focus:border-amber-500 outline-none"
                                                />
                                            </div>

                                            {/* Father */}
                                            <div>
                                                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                                                    Father's Name
                                                </label>
                                                <input
                                                    type="text"
                                                    placeholder="Full Name"
                                                    value={row.father_name}
                                                    onChange={(e) => updateRow(idx, 'father_name', e.target.value)}
                                                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs text-slate-900 focus:border-amber-500 outline-none"
                                                />
                                            </div>

                                            {/* Mother */}
                                            <div>
                                                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                                                    Mother's Maiden Name
                                                </label>
                                                <input
                                                    type="text"
                                                    placeholder="Full Maiden Name"
                                                    value={row.mother_name}
                                                    onChange={(e) => updateRow(idx, 'mother_name', e.target.value)}
                                                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs text-slate-900 focus:border-amber-500 outline-none"
                                                />
                                            </div>

                                            {/* If Marriage: Spouse Name */}
                                            {isMarriage && (
                                                <>
                                                    <div>
                                                        <label className="block text-[11px] font-bold text-rose-800 mb-0.5">
                                                            Bride First Name
                                                        </label>
                                                        <input
                                                            type="text"
                                                            placeholder="Bride First"
                                                            value={row.spouse_first_name}
                                                            onChange={(e) =>
                                                                updateRow(idx, 'spouse_first_name', e.target.value)
                                                            }
                                                            className="w-full bg-white border border-rose-300 rounded-lg px-2.5 py-1 text-xs text-slate-900 focus:border-rose-500 outline-none"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-[11px] font-bold text-rose-800 mb-0.5">
                                                            Bride Maiden Last
                                                        </label>
                                                        <input
                                                            type="text"
                                                            placeholder="Maiden Last"
                                                            value={row.spouse_last_name}
                                                            onChange={(e) =>
                                                                updateRow(idx, 'spouse_last_name', e.target.value)
                                                            }
                                                            className="w-full bg-white border border-rose-300 rounded-lg px-2.5 py-1 text-xs text-slate-900 focus:border-rose-500 outline-none"
                                                        />
                                                    </div>
                                                </>
                                            )}

                                            {/* If Death: Date of Death */}
                                            {isDeath && (
                                                <div>
                                                    <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                                                        Date of Death
                                                    </label>
                                                    <input
                                                        type="date"
                                                        value={row.date_of_death}
                                                        onChange={(e) => updateRow(idx, 'date_of_death', e.target.value)}
                                                        className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs text-slate-900 focus:border-amber-500 outline-none"
                                                    />
                                                </div>
                                            )}

                                            {/* Godparents / Witnesses */}
                                            <div className={isMarriage ? 'lg:col-span-6' : 'lg:col-span-2'}>
                                                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                                                    {isMarriage ? 'Principal Witnesses (Padrinos)' : 'Godparents (Patrini / Ninong-Ninang)'}
                                                </label>
                                                <input
                                                    type="text"
                                                    placeholder="Sponsors separated by commas"
                                                    value={row.godparents || row.witnesses}
                                                    onChange={(e) => {
                                                        updateRow(idx, 'godparents', e.target.value);
                                                        updateRow(idx, 'witnesses', e.target.value);
                                                    }}
                                                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs text-slate-900 focus:border-amber-500 outline-none"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Bottom Add Row Bar */}
                        <div className="flex items-center justify-between pt-2">
                            <button
                                type="button"
                                onClick={addRow}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition"
                            >
                                <Plus className="w-4 h-4 text-amber-600" />
                                <span>Add Another Candidate Entry</span>
                            </button>

                            <span className="text-xs text-slate-500">
                                Total entries in this batch: <strong className="text-slate-900">{rows.length}</strong>
                            </span>
                        </div>
                    </div>

                    <FormActions
                        submitLabel={`Inscribe All ${rows.length} Canonical Records`}
                        cancelHref="/records"
                        processing={processing}
                    />
                </form>
            </div>
        </PortalLayout>
    );
}
