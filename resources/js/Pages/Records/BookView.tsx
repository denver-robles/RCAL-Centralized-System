import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { PortalLayout } from '@/Layouts/PortalLayout';
import { PageProps, Parish, SacramentalRecord } from '@/types';
import BatchEntryModal from '@/Components/BatchEntryModal';
import {
    BookOpen,
    ChevronLeft,
    ChevronRight,
    Printer,
    Table as TableIcon,
    Heart,
    ShieldCheck,
    Church,
    Plus,
    Layers,
    Eye,
    FileText,
} from 'lucide-react';

interface BookViewProps extends PageProps {
    records: SacramentalRecord[];
    sacramentType: 'baptism' | 'confirmation' | 'marriage' | 'death';
    currentBook: number;
    currentPage: number;
    availableBooks: number[];
    availablePages: number[];
    prevPage: number | null;
    nextPage: number | null;
    totalInRegister: number;
    parishes: Parish[];
    currentParish?: Parish | null;
    filters: {
        sacrament_type: string;
        parish_id: string;
        book: string;
        page: string;
    };
}

export default function BookView({
    records,
    sacramentType,
    currentBook,
    currentPage,
    availableBooks,
    availablePages,
    prevPage,
    nextPage,
    totalInRegister,
    parishes,
    currentParish,
    filters,
}: BookViewProps) {
    const isMarriage = sacramentType === 'marriage';
    const isBaptism = sacramentType === 'baptism';
    const isConfirmation = sacramentType === 'confirmation';

    const registerTitle = isBaptism
        ? 'LIBRO DE BAUTISMOS'
        : isConfirmation
        ? 'LIBRO DE CONFIRMACIONES'
        : isMarriage
        ? 'LIBRO DE MATRIMONIOS'
        : 'LIBRO DE DIFUNTOS (DEFUNCTORUM)';

    const registerSubtitle = isBaptism
        ? 'Canonical Register of Holy Baptism — Canon 877 & Canon 535 §1'
        : isConfirmation
        ? 'Canonical Register of Confirmation — Canon 895 & Canon 535 §1'
        : isMarriage
        ? 'Canonical Register of Holy Matrimony — Canon 1121 & Canon 535 §1'
        : 'Canonical Register of Deaths & Christian Burials — Canon 1182 & Canon 535 §1';

    const pageTitleLabel = isBaptism
        ? 'Baptism'
        : isConfirmation
        ? 'Confirmation'
        : isMarriage
        ? 'Matrimony'
        : 'Death';

    const [batchOpen, setBatchOpen] = useState(false);
    const navigateBook = (updates: Partial<typeof filters>) => {
        router.get(
            '/records/book-view',
            {
                ...filters,
                ...updates,
            },
            { preserveState: true, preserveScroll: true }
        );
    };



    const formatFullDate = (dateStr?: string | null) => {
        if (!dateStr) return '—';
        try {
            const parsed = new Date(dateStr);
            if (Number.isNaN(parsed.getTime())) return dateStr;
            return parsed.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: '2-digit',
            });
        } catch {
            return dateStr;
        }
    };

    const getFullName = (p?: SacramentalRecord['person'] | null) => {
        if (!p) return '—';
        return (
            p.full_name ||
            [p.first_name, p.middle_name, p.last_name, p.suffix].filter(Boolean).join(' ') ||
            '—'
        );
    };

    // Canon 535 standard: 5 entries per physical register page
    const minLedgerRows = 5;
    const blankRowsCount = Math.max(0, minLedgerRows - records.length);
    const maxExistingEntry = records.reduce((max, r) => Math.max(max, Number(r.entry_number || 0)), 0);

    return (
        <PortalLayout
            activeTab="records"
            title={`${registerTitle} (Book View)`}
            subtitle="Authentic folio replication of physical parish sacramental registers (Can. 535 §1)"
        >
            <Head
                title={`${pageTitleLabel} Register Book ${currentBook} Folio ${currentPage} — RCAL PIMS`}
            />

            <div className="space-y-5">
                {/* Top Controls Toolbar (hidden during print) */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
                    <div className="flex flex-wrap items-center gap-2.5">
                        {/* Batch Entry Button */}
                        <button type="button" onClick={() => setBatchOpen(true)} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700">Batch Entry</button>
                        {/* End Batch Entry Button */}
                        {/* Register Type Switcher: Baptism, Confirmation, Matrimony, Death */}
                        <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                            <button
                                type="button"
                                onClick={() => navigateBook({ sacrament_type: 'baptism', book: '', page: '' })}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                                    filters.sacrament_type === 'baptism'
                                        ? 'bg-rose-600 text-white shadow-xs'
                                        : 'text-slate-700 hover:bg-white'
                                }`}
                            >
                                <BookOpen className="w-4 h-4" />
                                <span>Baptism Register</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => navigateBook({ sacrament_type: 'confirmation', book: '', page: '' })}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                                    filters.sacrament_type === 'confirmation'
                                        ? 'bg-rose-600 text-white shadow-xs'
                                        : 'text-slate-700 hover:bg-white'
                                }`}
                            >
                                <Layers className="w-4 h-4" />
                                <span>Confirmation Register</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => navigateBook({ sacrament_type: 'marriage', book: '', page: '' })}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                                    filters.sacrament_type === 'marriage'
                                        ? 'bg-rose-600 text-white shadow-xs'
                                        : 'text-slate-700 hover:bg-white'
                                }`}
                            >
                                <Heart className="w-4 h-4" />
                                <span>Matrimony Register</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => navigateBook({ sacrament_type: 'death', book: '' , page: '' })}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                                    filters.sacrament_type === 'death'
                                        ? 'bg-rose-600 text-white shadow-xs'
                                        : 'text-slate-700 hover:bg-white'
                                }`}
                            >
                                <ShieldCheck className="w-4 h-4" />
                                <span>Death / Burial Register</span>
                            </button>
                        </div>

                        {/* Parish Selector (if multiple) */}
                        {parishes.length > 1 && (
                            <select
                                value={filters.parish_id || ''}
                                onChange={(e) => navigateBook({ parish_id: e.target.value, book: '', page: '' })}
                                className="bg-white border border-slate-300 text-slate-800 rounded-xl px-3 py-1.5 text-xs font-semibold focus:ring-1 focus:ring-amber-500 outline-none"
                            >
                                <option value="">All Accessible Parishes</option>
                                {parishes.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.name}
                                    </option>
                                ))}
                            </select>
                        )}

                        {/* Book Volume Picker */}
                        <div className="flex items-center gap-1.5 bg-amber-50/80 border border-amber-200 rounded-xl px-2.5 py-1 text-xs">
                            <span className="font-bold text-amber-900">Book:</span>
                            <select
                                value={currentBook}
                                onChange={(e) => navigateBook({ book: e.target.value, page: '' })}
                                className="bg-transparent font-mono font-bold text-slate-900 outline-none cursor-pointer"
                            >
                                {availableBooks.length > 0 ? (
                                    availableBooks.map((b) => (
                                        <option key={b} value={b}>
                                            Vol. {b}
                                        </option>
                                    ))
                                ) : (
                                    <option value={1}>Vol. 1</option>
                                )}
                            </select>
                        </div>

                        {/* Page / Folio Picker & Flip Controls */}
                        <div className="flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-xl p-1 text-xs">
                            <button
                                type="button"
                                disabled={!prevPage}
                                onClick={() => prevPage && navigateBook({ page: String(prevPage) })}
                                className="p-1 rounded-lg hover:bg-white text-slate-700 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
                                title="Previous Folio Page"
                            >
                                <ChevronLeft className="w-4 h-4" />
                            </button>

                            <div className="flex items-center gap-1 px-2">
                                <span className="font-semibold text-slate-600">Folio / Page</span>
                                <select
                                    value={currentPage}
                                    onChange={(e) => navigateBook({ page: e.target.value })}
                                    className="bg-transparent font-mono font-bold text-slate-900 outline-none cursor-pointer"
                                >
                                    {availablePages.length > 0 ? (
                                        availablePages.map((p) => (
                                            <option key={p} value={p}>
                                                {p}
                                            </option>
                                        ))
                                    ) : (
                                        <option value={1}>1</option>
                                    )}
                                </select>
                            </div>

                            <button
                                type="button"
                                disabled={!nextPage}
                                onClick={() => nextPage && navigateBook({ page: String(nextPage) })}
                                className="p-1 rounded-lg hover:bg-white text-slate-700 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
                                title="Next Folio Page"
                            >
                                <ChevronRight className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    {/* Right Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href={`/records?sacrament_type=${sacramentType}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
                        >
                            <TableIcon className="w-3.5 h-3.5" />
                            <span>Table View</span>
                        </Link>

                        <Link
                            href={`/records/batch-create?sacrament_type=${sacramentType}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold transition"
                        >
                            <Layers className="w-3.5 h-3.5" />
                            <span>Batch Inscribe</span>
                        </Link>

                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                        >
                            <Printer className="w-3.5 h-3.5 text-amber-400" />
                            <span>Print Register Folio</span>
                        </button>
                    </div>
                </div>

                {/* PHYSICAL BOOK LEDGER CONTAINER */}
                <div className="bg-amber-950/90 p-2 sm:p-4 rounded-2xl shadow-2xl print:bg-white print:p-0 print:shadow-none">
                    {/* Parchment / Archival Ledger Sheet */}
                    <div className="bg-[#fdf9ef] text-slate-900 border-4 border-double border-amber-900/60 rounded-lg shadow-inner relative overflow-hidden print:border-2 print:bg-white">
                        {/* Center Book Spine Shadow Overlay (desktop aesthetic) */}
                        <div className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-amber-900/15 to-transparent print:hidden" />

                        {/* Register Book Page Header */}
                        <div className="px-6 sm:px-10 pt-7 pb-5 border-b-2 border-amber-900/50 bg-gradient-to-b from-amber-100/40 to-transparent">
                            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                                <div className="space-y-1">
                                    <div className="text-[11px] font-serif uppercase tracking-[0.2em] text-amber-900 font-bold">
                                        Archidioecesis Lipensis • Roman Catholic Archdiocese of Lipa
                                    </div>
                                    <h1 className="font-serif text-2xl sm:text-3xl font-black tracking-wide text-slate-950 uppercase">
                                        {registerTitle}
                                    </h1>
                                    <p className="font-serif italic text-sm text-amber-950/80">
                                        {registerSubtitle}
                                    </p>
                                </div>

                                <div className="flex flex-col sm:items-end gap-1 text-xs font-serif">
                                    <div className="flex items-center gap-1.5 font-bold text-slate-900">
                                        <Church className="w-3.5 h-3.5 text-amber-800" />
                                        <span>{currentParish?.name || 'All Archdiocesan Parishes'}</span>
                                    </div>
                                    <div className="flex items-center gap-3 bg-amber-100/70 border border-amber-800/30 px-3 py-1 rounded font-mono text-xs font-bold text-amber-950">
                                        <span>TOMO / BOOK: {currentBook}</span>
                                        <span className="text-amber-700">|</span>
                                        <span>FOLIO / PAGE: {currentPage}</span>
                                    </div>
                                    <span className="text-[11px] text-slate-600 font-sans">
                                        Showing {records.length} {records.length === 1 ? 'entry' : 'entries'} on this folio ({totalInRegister} total in register)
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Horizontal & Vertical Scrollable Physical Ledger Table */}
                        <div className="overflow-x-auto dual-scroll-table px-4 sm:px-8 py-6">
                            <table className="w-full min-w-[1150px] border-collapse border-2 border-amber-900/60 font-serif text-xs">
                                <thead>
                                    {isMarriage ? (
                                        <tr className="bg-amber-900/10 text-amber-950 border-b-2 border-amber-900/60 uppercase tracking-wider text-[11px]">
                                            <th className="sticky left-0 z-20 w-20 border border-amber-900/40 bg-amber-900/10 px-2.5 py-3 text-center shadow-[2px_0_4px_rgba(120,53,15,0.18)]">
                                                No. / Partida
                                            </th>
                                            <th className="border border-amber-900/40 px-3 py-3 text-left w-32">
                                                Fecha de Matrimonio
                                                <span className="block font-sans text-[9px] font-normal normal-case text-slate-600">
                                                    (Date &amp; Place)
                                                </span>
                                            </th>
                                            <th className="border border-amber-900/40 px-3 py-3 text-left w-60">
                                                El Esposo (Groom)
                                                <span className="block font-sans text-[9px] font-normal normal-case text-slate-600">
                                                    Name, Birth, Origin &amp; Parents
                                                </span>
                                            </th>
                                            <th className="border border-amber-900/40 px-3 py-3 text-left w-56">
                                                La Esposa (Bride)
                                                <span className="block font-sans text-[9px] font-normal normal-case text-slate-600">
                                                    Maiden Name &amp; Lineage
                                                </span>
                                            </th>
                                            <th className="border border-amber-900/40 px-3 py-3 text-left w-48">
                                                Testigos / Padrinos
                                                <span className="block font-sans text-[9px] font-normal normal-case text-slate-600">
                                                    (Principal Witnesses)
                                                </span>
                                            </th>
                                            <th className="border border-amber-900/40 px-3 py-3 text-left w-44">
                                                Ministro Asistente
                                                <span className="block font-sans text-[9px] font-normal normal-case text-slate-600">
                                                    (Officiating Clergy)
                                                </span>
                                            </th>
                                            <th className="border border-amber-900/40 px-3 py-3 text-left">
                                                Observaciones y Notas Marginales
                                                <span className="block font-sans text-[9px] font-normal normal-case text-slate-600">
                                                    (Canonical Notes &amp; Can. 535 §2)
                                                </span>
                                            </th>
                                        </tr>
                                    ) : (
                                        <tr className="bg-amber-900/10 text-amber-950 border-b-2 border-amber-900/60 uppercase tracking-wider text-[11px]">
                                            <th className="sticky left-0 z-20 w-20 border border-amber-900/40 bg-amber-900/10 px-2.5 py-3 text-center shadow-[2px_0_4px_rgba(120,53,15,0.18)]">
                                                No. / Partida
                                            </th>
                                            <th className="border border-amber-900/40 px-3 py-3 text-left w-36">
                                                Fecha de Defunción y Entierro
                                                <span className="block font-sans text-[9px] font-normal normal-case text-slate-600">
                                                    (Death &amp; Burial Date)
                                                </span>
                                            </th>
                                            <th className="border border-amber-900/40 px-3 py-3 text-left w-56">
                                                Nombre del Difunto
                                                <span className="block font-sans text-[9px] font-normal normal-case text-slate-600">
                                                    (Deceased Name, Sex &amp; Birth)
                                                </span>
                                            </th>
                                            <th className="border border-amber-900/40 px-3 py-3 text-left w-52">
                                                Padres / Familia
                                                <span className="block font-sans text-[9px] font-normal normal-case text-slate-600">
                                                    (Parents &amp; Origin)
                                                </span>
                                            </th>
                                            <th className="border border-amber-900/40 px-3 py-3 text-left w-44">
                                                Lugar de Sepultura
                                                <span className="block font-sans text-[9px] font-normal normal-case text-slate-600">
                                                    (Cemetery / Place of Rite)
                                                </span>
                                            </th>
                                            <th className="border border-amber-900/40 px-3 py-3 text-left w-44">
                                                Ministro Asistente
                                                <span className="block font-sans text-[9px] font-normal normal-case text-slate-600">
                                                    (Officiating Clergy)
                                                </span>
                                            </th>
                                            <th className="border border-amber-900/40 px-3 py-3 text-left">
                                                Causa, Sacramentos y Notas Marginales
                                                <span className="block font-sans text-[9px] font-normal normal-case text-slate-600">
                                                    (Remarks &amp; Can. 535 §2)
                                                </span>
                                            </th>
                                        </tr>
                                    )}
                                </thead>

                                <tbody>
                                    {records.map((rec) => {
                                        const isVoided = rec.status === 'voided';
                                        const clergyLabel = rec.performed_by_clergy
                                            ? rec.performed_by_clergy.titled_name ||
                                              `${rec.performed_by_clergy.title} ${rec.performed_by_clergy.first_name} ${rec.performed_by_clergy.last_name}`
                                            : '—';

                                        return (
                                            <tr
                                                key={rec.id}
                                                className={`group hover:bg-amber-100/40 transition-colors align-top ${
                                                    isVoided ? 'bg-rose-50/40 line-through opacity-75' : ''
                                                }`}
                                            >
                                                {/* Col 1: Entry Number */}
                                                <td className={`sticky left-0 z-10 border border-amber-900/40 px-2.5 py-3.5 text-center shadow-[2px_0_4px_rgba(120,53,15,0.18)] ${
                                                    isVoided ? 'bg-rose-50/40' : 'bg-[#fdf9ef] group-hover:bg-amber-100/40'
                                                }`}>
                                                    <div className="font-mono font-bold text-sm text-amber-950">
                                                        No. {rec.entry_number}
                                                    </div>
                                                    <span className="inline-block font-sans text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-900/10 text-amber-900 font-bold mt-1">
                                                        {rec.status}
                                                    </span>
                                                    <div className="mt-2 print:hidden">
                                                        <Link
                                                            href={`/records/${rec.id}`}
                                                            className="inline-flex items-center gap-1 font-sans text-[10px] font-bold text-amber-800 hover:text-amber-950 underline"
                                                        >
                                                            <Eye className="w-3 h-3" />
                                                            Folio
                                                        </Link>
                                                    </div>
                                                </td>

                                                {isMarriage ? (
                                                    <>
                                                        {/* Col 2: Date of Marriage */}
                                                        <td className="border border-amber-900/40 px-3 py-3.5">
                                                            <div className="font-bold text-slate-900 text-xs">
                                                                {formatFullDate(rec.event_date)}
                                                            </div>
                                                            {rec.place_of_event && (
                                                                <div className="text-[11px] italic text-slate-700 mt-1">
                                                                    {rec.place_of_event}
                                                                </div>
                                                            )}
                                                            {rec.originating_parish && (
                                                                <div className="font-sans text-[10px] text-slate-500 mt-1">
                                                                    {rec.originating_parish.name}
                                                                </div>
                                                            )}
                                                        </td>

                                                        {/* Col 3: Groom */}
                                                        <td className="border border-amber-900/40 px-3 py-3.5 space-y-1">
                                                            <div className="font-bold text-sm text-slate-950 underline decoration-amber-800/30">
                                                                {getFullName(rec.person)}
                                                            </div>
                                                            {rec.person?.date_of_birth && (
                                                                <div className="text-[11px] text-slate-700">
                                                                    Born: {formatFullDate(rec.person.date_of_birth)}
                                                                </div>
                                                            )}
                                                            {rec.person?.place_of_birth && (
                                                                <div className="text-[11px] text-slate-700">
                                                                    Native of: {rec.person.place_of_birth}
                                                                </div>
                                                            )}
                                                            {(rec.person?.father_name || rec.person?.mother_name) && (
                                                                <div className="text-[11px] text-slate-800 pt-1 border-t border-amber-900/15">
                                                                    <span className="italic text-slate-600">Son of: </span>
                                                                    {[rec.person?.father_name, rec.person?.mother_name]
                                                                        .filter(Boolean)
                                                                        .join(' & ')}
                                                                </div>
                                                            )}
                                                        </td>

                                                        {/* Col 4: Bride */}
                                                        <td className="border border-amber-900/40 px-3 py-3.5 space-y-1">
                                                            <div className="font-bold text-sm text-slate-950 underline decoration-amber-800/30">
                                                                {rec.spouse ? getFullName(rec.spouse) : '—'}
                                                            </div>
                                                            {rec.spouse?.date_of_birth && (
                                                                <div className="text-[11px] text-slate-700">
                                                                    Born: {formatFullDate(rec.spouse.date_of_birth)}
                                                                </div>
                                                            )}
                                                            {(rec.spouse?.father_name || rec.spouse?.mother_name) && (
                                                                <div className="text-[11px] text-slate-800 pt-1 border-t border-amber-900/15">
                                                                    <span className="italic text-slate-600">Daughter of: </span>
                                                                    {[rec.spouse?.father_name, rec.spouse?.mother_name]
                                                                        .filter(Boolean)
                                                                        .join(' & ')}
                                                                </div>
                                                            )}
                                                        </td>

                                                        {/* Col 5: Witnesses / Padrinos */}
                                                        <td className="border border-amber-900/40 px-3 py-3.5 leading-relaxed text-slate-800">
                                                            {rec.witnesses || rec.godparents || (
                                                                <span className="italic text-slate-400">Not specified</span>
                                                            )}
                                                        </td>
                                                    </>
                                                ) : (
                                                    <>
                                                        {/* DEATH REGISTER COLUMNS */}
                                                        {/* Col 2: Death & Burial Date */}
                                                        <td className="border border-amber-900/40 px-3 py-3.5 space-y-1">
                                                            <div>
                                                                <span className="font-sans text-[10px] uppercase text-slate-500 block">
                                                                    Burial / Rite:
                                                                </span>
                                                                <span className="font-bold text-slate-900">
                                                                    {formatFullDate(rec.event_date)}
                                                                </span>
                                                            </div>
                                                            {rec.person?.date_of_death && (
                                                                <div className="pt-1 border-t border-amber-900/15">
                                                                    <span className="font-sans text-[10px] uppercase text-slate-500 block">
                                                                        Died on:
                                                                    </span>
                                                                    <span className="font-bold text-slate-900">
                                                                        {formatFullDate(rec.person.date_of_death)}
                                                                    </span>
                                                                </div>
                                                            )}
                                                        </td>

                                                        {/* Col 3: Deceased */}
                                                        <td className="border border-amber-900/40 px-3 py-3.5 space-y-1">
                                                            <div className="font-bold text-sm text-slate-950 underline decoration-amber-800/30">
                                                                {getFullName(rec.person)}
                                                            </div>
                                                            <div className="text-[11px] text-slate-700 capitalize">
                                                                Sex: {rec.person?.sex || '—'}
                                                            </div>
                                                            {rec.person?.date_of_birth && (
                                                                <div className="text-[11px] text-slate-700">
                                                                    Born: {formatFullDate(rec.person.date_of_birth)}
                                                                </div>
                                                            )}
                                                            {rec.spouse && (
                                                                <div className="text-[11px] text-slate-700">
                                                                    Spouse: {getFullName(rec.spouse)}
                                                                </div>
                                                            )}
                                                        </td>

                                                        {/* Col 4: Parents / Lineage */}
                                                        <td className="border border-amber-900/40 px-3 py-3.5 space-y-1">
                                                            {rec.person?.father_name && (
                                                                <div>
                                                                    <span className="italic text-slate-600">Father: </span>
                                                                    <span className="font-medium text-slate-900">
                                                                        {rec.person.father_name}
                                                                    </span>
                                                                </div>
                                                            )}
                                                            {rec.person?.mother_name && (
                                                                <div>
                                                                    <span className="italic text-slate-600">Mother: </span>
                                                                    <span className="font-medium text-slate-900">
                                                                        {rec.person.mother_name}
                                                                    </span>
                                                                </div>
                                                            )}
                                                            {rec.person?.place_of_birth && (
                                                                <div className="text-[11px] text-slate-600">
                                                                    Native/Origin: {rec.person.place_of_birth}
                                                                </div>
                                                            )}
                                                            {!rec.person?.father_name &&
                                                                !rec.person?.mother_name &&
                                                                !rec.person?.place_of_birth && (
                                                                    <span className="italic text-slate-400">—</span>
                                                                )}
                                                        </td>

                                                        {/* Col 5: Burial Location */}
                                                        <td className="border border-amber-900/40 px-3 py-3.5 leading-relaxed text-slate-800">
                                                            {rec.place_of_event || 'Catholic Parish Cemetery'}
                                                            {rec.originating_parish && (
                                                                <div className="font-sans text-[10px] text-slate-500 mt-1">
                                                                    {rec.originating_parish.name}
                                                                </div>
                                                            )}
                                                        </td>
                                                    </>
                                                )}

                                                {/* Col 6: Officiating Priest */}
                                                <td className="border border-amber-900/40 px-3 py-3.5 font-medium text-slate-900">
                                                    {clergyLabel}
                                                </td>

                                                {/* Col 7: Register Notes & Marginal Annotations */}
                                                <td className="border border-amber-900/40 px-3 py-3.5 space-y-2">
                                                    {rec.register_notes ? (
                                                        <p className="text-slate-800 leading-relaxed">
                                                            {rec.register_notes}
                                                        </p>
                                                    ) : (
                                                        <span className="italic text-slate-400">No special remarks</span>
                                                    )}

                                                    {rec.annotations && rec.annotations.length > 0 && (
                                                        <div className="pt-2 border-t border-dashed border-amber-900/30 space-y-1.5">
                                                            <span className="font-sans text-[10px] uppercase font-bold text-amber-800 block">
                                                                Marginal Annotations (Can. 535 §2):
                                                            </span>
                                                            {rec.annotations.map((ann) => (
                                                                <div
                                                                    key={ann.id}
                                                                    className="bg-amber-100/60 border-l-2 border-amber-700 pl-2 py-1 text-[11px] text-slate-800"
                                                                >
                                                                    <span className="font-bold capitalize">
                                                                        [{ann.annotation_type.replace('_', ' ')}]
                                                                    </span>{' '}
                                                                    {ann.note_text}
                                                                    {ann.decree_reference && (
                                                                        <span className="block font-mono text-[10px] text-amber-900">
                                                                            Ref: {ann.decree_reference}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}

                                    {/* Empty Ruled Ledger Rows to replicate actual physical register folio */}
                                    {Array.from({ length: blankRowsCount }).map((_, i) => (
                                        <tr key={`blank-${i}`} className="h-16 bg-transparent">
                                            <td className="border border-amber-900/30 px-2.5 py-3 text-center font-mono text-xs text-slate-400 italic">
                                                No. {maxExistingEntry + i + 1}
                                            </td>
                                            <td className="border border-amber-900/30 px-3 py-3" />
                                            <td className="border border-amber-900/30 px-3 py-3" />
                                            <td className="border border-amber-900/30 px-3 py-3" />
                                            <td className="border border-amber-900/30 px-3 py-3" />
                                            <td className="border border-amber-900/30 px-3 py-3" />
                                            <td className="border border-amber-900/30 px-3 py-3" />
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Book Folio Footer Seal & Attestation */}
                        <div className="px-6 sm:px-10 py-5 border-t border-amber-900/40 bg-amber-100/30 flex flex-col sm:flex-row items-center justify-between gap-4 font-serif text-xs text-amber-950/80">
                            <div className="italic">
                                &ldquo;Ad perpetuam rei memoriam&rdquo; — In accordance with Canon 535 of the Code of Canon Law.
                            </div>
                            <div className="flex items-center gap-6">
                                <div className="text-center">
                                    <div className="w-40 border-b border-amber-900/60 mb-1 h-5" />
                                    <span className="text-[10px] uppercase tracking-wider font-sans font-bold">
                                        Parochus / Parish Priest Signature
                                    </span>
                                </div>
                                <div className="font-mono font-bold text-xs px-2.5 py-1 border border-amber-900/40 rounded">
                                    FOLIO {currentPage}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <BatchEntryModal
                open={batchOpen}
                onClose={() => setBatchOpen(false)}
                initialSacrament={sacramentType}
            />
        </PortalLayout>
    );
}
