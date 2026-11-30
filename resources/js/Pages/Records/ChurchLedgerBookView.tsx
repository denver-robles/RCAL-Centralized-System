import React, { useState } from 'react';
import { Link } from '@inertiajs/react';
import { SacramentalRecord, Clergy } from '@/types';
import { BookOpen, Edit3, Printer, Search } from 'lucide-react';
import ChurchLedgerBookModal from './ChurchLedgerBookModal';

type BookSacrament = 'baptism' | 'confirmation' | 'matrimony' | 'death';

interface Props {
    records: SacramentalRecord[];
    clergy: Clergy[];
    activeSacrament: BookSacrament;
    onSacramentChange: (sacrament: BookSacrament) => void;
}

const registerNames: Record<BookSacrament, string> = {
    baptism: 'Baptisms (Libro de Bautismos)',
    confirmation: 'Confirmations (Libro de Confirmaciones)',
    matrimony: 'Matrimony (Libro de Matrimonios)',
    death: 'Deaths and Burials (Libro de Defunciones)',
};

const headers: Record<BookSacrament, string[]> = {
    baptism: [
        'No.',
        'Baptism Year',
        'Date of Baptism',
        'Name of Baptized',
        'Birth Year',
        'Date of Birth',
        'Legitimacy',
        'Place of Birth',
        'Parents',
        "Parents' Origin",
        "Parents' Residence",
        'Godparents',
        "Godparents' Residence",
        'Stipend (Pesos)',
        'Stipend (Cts.)',
        'Officiating Minister',
        'Observations',
        'Action',
    ],
    confirmation: [
        'No.',
        'Confirmation Year',
        'Date of Confirmation',
        'Name of Confirmand',
        'Age',
        'Parish of Baptism',
        'Province',
        'Place of Baptism',
        'Parents',
        'Sponsors',
        'Stipend (Pesos)',
        'Stipend (Cts.)',
        'Officiating Minister',
        'Observations',
        'Action',
    ],
    matrimony: [
        'No.',
        'Date and Place of Marriage',
        'Groom',
        'Bride',
        'Witnesses',
        'Officiating Minister',
        'Canonical Notes',
        'Action',
    ],
    death: [
        'No.',
        'Date of Death and Burial',
        'Deceased',
        'Parents and Family',
        'Burial Place',
        'Officiating Minister',
        'Cause and Observations',
        'Action',
    ],
};

const cellClassName = 'border border-amber-900/30 px-3 py-3 align-top text-slate-800';

function getStickyRecordCellClassName(record: SacramentalRecord): string {
    const backgroundClassName =
        record.status === 'voided' ? 'bg-rose-50/50' : 'bg-white group-hover:bg-amber-50/40';

    return `sticky left-0 z-10 shadow-[2px_0_4px_rgba(15,23,42,0.12)] ${backgroundClassName}`;
}

function formatLedgerDate(date?: string | null): string {
    if (!date) {
        return '—';
    }

    const datePart = date.slice(0, 10);
    const parsedDate = new Date(`${datePart}T00:00:00`);

    if (Number.isNaN(parsedDate.getTime())) {
        return date;
    }

    return parsedDate.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
    });
}

function getPersonName(record: SacramentalRecord['person'] | SacramentalRecord['spouse']): string {
    if (!record) {
        return '—';
    }

    return record.full_name ||
        [record.first_name, record.middle_name, record.last_name, record.suffix].filter(Boolean).join(' ') ||
        '—';
}

function RecordDetails({ record, sacrament }: { record: SacramentalRecord; sacrament: BookSacrament }) {
    const bookData = record.book_data || {};
    const person = record.person;
    const spouse = record.spouse;
    const minister = record.performed_by_clergy?.titled_name || '—';
    const parents = [person?.father_name, person?.mother_name].filter(Boolean).join(' / ') || '—';
    const empty = <span className="italic text-slate-400">—</span>;

    if (sacrament === 'baptism') {
        const legitimacy = String(bookData.nativitatis_legitimitas || record.legitimacy || 'LEG.');
        const cells = [
            bookData.no || record.entry_number,
            bookData.baptismi_annus || record.event_date?.slice(0, 4) || '—',
            bookData.baptismi_mensis_et_dies || formatLedgerDate(record.event_date),
            bookData.baptizatorum_nomina_et_cognomina || getPersonName(person),
            bookData.nativitatis_annus || person?.date_of_birth?.slice(0, 4) || '—',
            bookData.nativitatis_mensis_et_dies || formatLedgerDate(person?.date_of_birth),
            <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                legitimacy.includes('LEG')
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-amber-100 text-amber-900'
            }`}>{legitimacy}</span>,
            bookData.nativitatis_locus || person?.place_of_birth || '—',
            bookData.parentum_nomina_et_cognomina || parents,
            bookData.parentum_originis_locus || '—',
            bookData.parentum_habitationis_locus || '—',
            bookData.patrinorum_nomina_et_cognomina || record.godparents || '—',
            bookData.patrinorum_habitationis_locus || '—',
            bookData.stipendium_pesos ?? '0',
            bookData.stipendium_cts ?? '00',
            bookData.nomen_ministri || minister,
            bookData.observanda || record.register_notes || '—',
        ];

        return cells.map((cell, index) => (
            <td
                key={index}
                className={`${cellClassName} ${
                index === 0
                    ? `${getStickyRecordCellClassName(record)} text-center font-mono`
                    : index === 1 || index === 13 || index === 14
                    ? 'text-center font-mono'
                    : ''
                } ${index === 3 ? 'font-bold text-slate-950' : ''}`}
            >
                {cell === '' || cell === null || cell === undefined ? empty : cell}
            </td>
        ));
    }

    if (sacrament === 'confirmation') {
        const cells = [
            bookData.no || record.entry_number,
            bookData.annus || record.event_date?.slice(0, 4) || '—',
            bookData.mensis_et_dies || formatLedgerDate(record.event_date),
            bookData.confirmatorum || getPersonName(person),
            bookData.aetas ? `${bookData.aetas} yrs` : formatLedgerDate(person?.date_of_birth),
            bookData.parochia || '—',
            bookData.provincia || '—',
            bookData.locus_baptismi || '—',
            bookData.parentum || parents,
            bookData.patrinorum || record.godparents || '—',
            bookData.stipendium_pesos ?? '0',
            bookData.stipendium_cts ?? '00',
            bookData.nomen_ministri || minister,
            bookData.observanda || record.register_notes || '—',
        ];

        return cells.map((cell, index) => (
            <td
                key={index}
                className={`${cellClassName} ${
                index === 0
                    ? `${getStickyRecordCellClassName(record)} text-center font-mono`
                    : index === 1 || index === 4 || index === 10 || index === 11
                    ? 'text-center font-mono'
                    : ''
                } ${index === 3 ? 'font-bold text-slate-950' : ''}`}
            >
                {cell === '' || cell === null || cell === undefined ? empty : cell}
            </td>
        ));
    }

    if (sacrament === 'matrimony') {
        const spouseParents = [spouse?.father_name, spouse?.mother_name].filter(Boolean).join(' & ');
        const personParents = [person?.father_name, person?.mother_name].filter(Boolean).join(' & ');
        const cells = [
            record.entry_number,
            <div className="space-y-1">
                <div className="font-bold text-slate-950">{formatLedgerDate(record.event_date)}</div>
                <div>{record.place_of_event || empty}</div>
                <div className="text-[11px] text-slate-500">{record.originating_parish?.name || ''}</div>
            </div>,
            <div className="space-y-1">
                <div className="font-bold text-slate-950">{getPersonName(person)}</div>
                {person?.date_of_birth && <div className="text-[11px]">Born: {formatLedgerDate(person.date_of_birth)}</div>}
                {person?.place_of_birth && <div className="text-[11px]">Native of: {person.place_of_birth}</div>}
                {personParents && <div className="border-t border-amber-900/15 pt-1 text-[11px]">Son of: {personParents}</div>}
            </div>,
            <div className="space-y-1">
                <div className="font-bold text-slate-950">{getPersonName(spouse)}</div>
                {spouse?.date_of_birth && <div className="text-[11px]">Born: {formatLedgerDate(spouse.date_of_birth)}</div>}
                {spouseParents && <div className="border-t border-amber-900/15 pt-1 text-[11px]">Daughter of: {spouseParents}</div>}
            </div>,
            record.witnesses || record.godparents || empty,
            minister,
            record.register_notes || record.annotations?.map((annotation) => annotation.note_text).join('; ') || empty,
        ];

        return cells.map((cell, index) => (
            <td
                key={index}
                className={`${cellClassName} ${
                    index === 0
                        ? `${getStickyRecordCellClassName(record)} text-center font-mono font-bold`
                        : ''
                }`}
            >
                {cell === '' || cell === null || cell === undefined ? empty : cell}
            </td>
        ));
    }

    const cells = [
        record.entry_number,
        <div className="space-y-1">
            <div><span className="text-[10px] uppercase text-slate-500">Burial / Rite:</span><br />{formatLedgerDate(record.event_date)}</div>
            {person?.date_of_death && (
                <div className="border-t border-amber-900/15 pt-1">
                    <span className="text-[10px] uppercase text-slate-500">Died:</span><br />{formatLedgerDate(person.date_of_death)}
                </div>
            )}
        </div>,
        <div className="space-y-1">
            <div className="font-bold text-slate-950">{getPersonName(person)}</div>
            <div className="text-[11px] capitalize">Sex: {person?.sex || '—'}</div>
            {person?.date_of_birth && <div className="text-[11px]">Born: {formatLedgerDate(person.date_of_birth)}</div>}
            {spouse && <div className="text-[11px]">Spouse: {getPersonName(spouse)}</div>}
        </div>,
        <div className="space-y-1">
            {person?.father_name && <div>Father: {person.father_name}</div>}
            {person?.mother_name && <div>Mother: {person.mother_name}</div>}
            {person?.place_of_birth && <div className="text-[11px]">Native of: {person.place_of_birth}</div>}
            {!person?.father_name && !person?.mother_name && !person?.place_of_birth ? empty : null}
        </div>,
        <div className="space-y-1">
            <div>{record.place_of_event || 'Catholic Parish Cemetery'}</div>
            <div className="text-[11px] text-slate-500">{record.originating_parish?.name || ''}</div>
        </div>,
        minister,
        record.book_data?.cause_of_death || record.register_notes || record.annotations?.map((annotation) => annotation.note_text).join('; ') || empty,
    ];

    return cells.map((cell, index) => (
        <td
            key={index}
            className={`${cellClassName} ${
                index === 0
                    ? `${getStickyRecordCellClassName(record)} text-center font-mono font-bold`
                    : ''
            }`}
        >
            {cell || empty}
        </td>
    ));
}

export default function ChurchLedgerBookView({ records, clergy, activeSacrament, onSacramentChange }: Props) {
    const [selectedRecordForEdit, setSelectedRecordForEdit] = useState<SacramentalRecord | null>(null);
    const [bookFilter, setBookFilter] = useState('');
    const [pageFilter, setPageFilter] = useState('');
    const [searchFilter, setSearchFilter] = useState('');

    const filteredRecords = records.filter((record) => {
        if (record.sacrament_type !== activeSacrament) {
            return false;
        }

        if (bookFilter && String(record.book_number) !== bookFilter) {
            return false;
        }

        if (pageFilter && String(record.page_number) !== pageFilter) {
            return false;
        }

        if (searchFilter) {
            const query = searchFilter.toLowerCase();
            const fullName = record.person?.full_name?.toLowerCase() || '';
            const spouseName = record.spouse?.full_name?.toLowerCase() || '';
            const bookData = JSON.stringify(record.book_data || {}).toLowerCase();

            if (
                !fullName.includes(query) &&
                !spouseName.includes(query) &&
                !record.citation.toLowerCase().includes(query) &&
                !bookData.includes(query)
            ) {
                return false;
            }
        }

        return true;
    });

    const availableBooks = Array.from(
        new Set(records.filter((record) => record.sacrament_type === activeSacrament).map((record) => record.book_number))
    ).sort((first, second) => first - second);
    const isCertificateAvailable = activeSacrament === 'baptism' || activeSacrament === 'confirmation';

    return (
        <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                    <div className="grid min-w-0 grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 sm:grid-cols-4 xl:flex-1">
                        {([
                            ['baptism', 'Book of Baptisms'],
                            ['confirmation', 'Book of Confirmations'],
                            ['matrimony', 'Book of Matrimony'],
                            ['death', 'Book of Death and Burial'],
                        ] as const).map(([sacrament, label]) => (
                            <button
                                key={sacrament}
                                type="button"
                                onClick={() => {
                                    setBookFilter('');
                                    setPageFilter('');
                                    onSacramentChange(sacrament);
                                }}
                                aria-pressed={activeSacrament === sacrament}
                                className={`flex min-w-0 items-center justify-center rounded-lg px-1.5 py-2 text-center text-[13px] font-bold leading-tight transition ${
                                    activeSacrament === sacrament
                                        ? 'bg-amber-500 text-slate-950 shadow-xs'
                                        : 'text-slate-600 hover:bg-white hover:text-slate-900'
                                }`}
                            >
                                <span>{label}</span>
                            </button>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                            Book
                            <select
                                value={bookFilter}
                                onChange={(event) => setBookFilter(event.target.value)}
                                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm font-semibold normal-case tracking-normal text-slate-800"
                            >
                                <option value="">All Books</option>
                                {availableBooks.map((book) => <option key={book} value={book}>Book {book}</option>)}
                            </select>
                        </label>

                        <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                            Page
                            <input
                                type="number"
                                min="1"
                                placeholder="Page #"
                                value={pageFilter}
                                onChange={(event) => setPageFilter(event.target.value)}
                                className="w-20 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm font-medium normal-case tracking-normal text-slate-800"
                            />
                        </label>

                        <label className="relative">
                            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                            <input
                                type="search"
                                aria-label="Search ledger entries"
                                placeholder="Search ledger entries..."
                                value={searchFilter}
                                onChange={(event) => setSearchFilter(event.target.value)}
                                className="w-44 rounded-lg border border-slate-300 bg-slate-50 py-1.5 pl-8 pr-3 text-xs font-medium text-slate-800 sm:w-56"
                            />
                        </label>
                    </div>
                </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <div className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900">
                            <BookOpen className="h-5 w-5 shrink-0 text-amber-600" />
                            <span>ST. JOSEPH THE WORKER PARISH — {registerNames[activeSacrament]}</span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                            Official canonical format recorded according to the physical parish registers • Canon 535 §1
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <span className="rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800">
                            {filteredRecords.length} {filteredRecords.length === 1 ? 'Entry Recorded' : 'Entries Recorded'}
                        </span>
                        {isCertificateAvailable && (
                            <Link
                                href={`/certificate-templates/preview?sacrament_type=${activeSacrament}`}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-xs transition hover:bg-amber-400"
                            >
                                <Printer className="h-3.5 w-3.5" />
                                Certificate Generator
                            </Link>
                        )}
                    </div>
                </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="max-w-full overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs whitespace-nowrap">
                        <thead className="border-b border-slate-200 bg-amber-50 text-2xs font-semibold uppercase tracking-wider text-amber-950">
                            <tr>
                                {headers[activeSacrament].map((header, index) => (
                                    <th
                                        key={header}
                                        className={`border-r border-amber-900/20 px-3 py-3 ${
                                            index === 0
                                                ? 'sticky left-0 z-20 w-12 bg-amber-50 text-center shadow-[2px_0_4px_rgba(15,23,42,0.12)]'
                                                : ''
                                        } ${index === headers[activeSacrament].length - 1 ? 'sticky right-0 z-20 bg-amber-50 text-center' : ''}`}
                                    >
                                        {header}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-800">
                            {filteredRecords.length === 0 ? (
                                <tr>
                                    <td colSpan={headers[activeSacrament].length} className="px-6 py-12 text-center text-slate-500">
                                        <BookOpen className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                                        <p className="text-sm font-semibold text-slate-700">
                                            No canonical records match the current filter criteria in this book.
                                        </p>
                                        <p className="text-xs text-slate-400">Try adjusting the search, book, or page filter.</p>
                                    </td>
                                </tr>
                            ) : filteredRecords.map((record) => (
                                <tr
                                    key={record.id}
                                    className={`group align-top transition-colors hover:bg-amber-50/40 ${
                                        record.status === 'voided' ? 'bg-rose-50/50 text-slate-500 line-through' : ''
                                    }`}
                                >
                                    <RecordDetails record={record} sacrament={activeSacrament} />
                                    <td className={`${cellClassName} sticky right-0 space-y-2 bg-white text-center`}>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedRecordForEdit(record)}
                                            className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400"
                                            title="Edit ledger entry"
                                        >
                                            <Edit3 className="h-3.5 w-3.5" />
                                            Record
                                        </button>
                                        {isCertificateAvailable && (
                                            <Link
                                                href={`/certificate-templates/preview?sacrament_type=${activeSacrament}&record_id=${record.id}`}
                                                className="mx-auto flex w-fit items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-200"
                                                title={`Generate ${activeSacrament} certificate`}
                                            >
                                                <Printer className="h-3.5 w-3.5" />
                                                Certificate
                                            </Link>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <ChurchLedgerBookModal
                isOpen={Boolean(selectedRecordForEdit)}
                record={selectedRecordForEdit}
                clergy={clergy}
                onClose={() => setSelectedRecordForEdit(null)}
            />
        </div>
    );
}
