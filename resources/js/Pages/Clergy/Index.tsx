import React, { useMemo, useState } from 'react';
import { Head, useForm } from '@inertiajs/react';
import PortalLayout from '@/Layouts/PortalLayout';
import DataTable, {
    DataTableColumn,
    DataTableFilterField,
    DataTableGroupOption,
    DataTableGroupSummary,
    DataTablePagination,
    DataTableState,
} from '@/Components/DataTable';
import { Clergy, PageProps, Parish } from '@/types';
import { Users, Plus, Church, X } from 'lucide-react';

interface PaginatedData<T> extends DataTablePagination {
    data: T[];
}

interface Props extends PageProps {
    clergy: PaginatedData<Clergy>;
    parishes: Parish[];
    filters: {
        search: string;
        title: string;
        parish_id?: string;
        status?: string;
    };
    tableState?: DataTableState;
    groupSummaries?: DataTableGroupSummary[];
}

export default function Index({ clergy, parishes, filters, tableState, groupSummaries = [] }: Props) {
    const [addModalOpen, setAddModalOpen] = useState(false);
    const today = new Date().toISOString().split('T')[0];

    const { data, setData, post, processing, errors, reset } = useForm({
        first_name: '',
        middle_name: '',
        last_name: '',
        suffix: '',
        title: 'father',
        ordination_date: '',
        date_of_birth: '',
        status: 'Active Ministry',
        parish_id: '',
        assignment_role: 'parish_priest',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/clergy', {
            onSuccess: () => {
                setAddModalOpen(false);
                reset();
            },
        });
    };

    const filterFields: DataTableFilterField[] = useMemo(
        () => [
            {
                key: 'title',
                label: 'Ecclesiastical Title',
                type: 'select',
                placement: 'inline',
                allValue: 'all',
                allLabel: 'All Ecclesiastical Titles',
                options: [
                    { value: 'archbishop', label: 'Archbishops (Most Rev.)' },
                    { value: 'bishop', label: 'Bishops (Most Rev.)' },
                    { value: 'monsignor', label: 'Monsignors (Msgr.)' },
                    { value: 'father', label: 'Priests (Rev. Fr.)' },
                    { value: 'deacon', label: 'Deacons (Rev. Mr.)' },
                ],
            },
            {
                key: 'parish_id',
                label: 'Current Parish',
                type: 'select',
                placement: 'advanced',
                allValue: '',
                allLabel: 'All Assigned Parishes',
                options: parishes.map((p) => ({
                    value: String(p.id),
                    label: `${p.name}${p.city_municipality ? ` (${p.city_municipality})` : ''}`,
                })),
            },
            {
                key: 'status',
                label: 'Ministry Status',
                type: 'select',
                placement: 'advanced',
                allValue: 'all',
                allLabel: 'All Statuses',
                options: [
                    { value: 'Active Ministry', label: 'Active Ministry' },
                    { value: 'Retired', label: 'Retired' },
                    { value: 'Sabbatical / Leave', label: 'Sabbatical / Leave' },
                ],
            },
        ],
        [parishes]
    );

    const groupOptions: DataTableGroupOption<Clergy>[] = [
        {
            value: 'title',
            label: 'Canonical Dignity',
            getGroup: (c) => ({
                key: c.title || 'father',
                label: (c.title || 'Priest').toUpperCase(),
            }),
        },
        {
            value: 'parish',
            label: 'Current Parish',
            getGroup: (c) => {
                const currentAssignment = c.assignments?.find((a: any) => a.is_current);
                const name = currentAssignment?.parish?.name || 'Archdiocesan Curia';
                return { key: name, label: name };
            },
        },
        {
            value: 'status',
            label: 'Ministry Status',
            getGroup: (c) => ({
                key: c.status || 'Active Ministry',
                label: c.status || 'Active Ministry',
            }),
        },
    ];

    const columns: DataTableColumn<Clergy>[] = [
        {
            key: 'last_name',
            label: 'Title & Name',
            sortable: true,
            render: (c) => (
                <div>
                    <div className="font-serif font-bold text-slate-900 text-sm">
                        {c.title
                            ? c.title === 'archbishop' || c.title === 'bishop'
                                ? 'Most Rev.'
                                : c.title === 'monsignor'
                                ? 'Msgr.'
                                : c.title === 'deacon'
                                ? 'Rev. Mr.'
                                : 'Rev. Fr.'
                            : 'Rev. Fr.'}{' '}
                        {c.first_name} {c.middle_name ? `${c.middle_name} ` : ''}
                        {c.last_name} {c.suffix || ''}
                    </div>
                    <span className="font-mono text-xs text-slate-500">#CLG-{c.id}</span>
                </div>
            ),
        },
        {
            key: 'title',
            label: 'Canonical Dignity',
            sortable: true,
            render: (c) => (
                <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wide bg-amber-50 text-amber-900 border border-amber-200">
                    {c.title || 'Priest'}
                </span>
            ),
        },
        {
            key: 'parish_name',
            label: 'Current Parish Assignment',
            sortable: true,
            cellClassName: 'text-slate-800',
            render: (c) => {
                const currentAssignment = c.assignments?.find((a: any) => a.is_current);
                return currentAssignment?.parish?.name ? (
                    <div>
                        <strong className="block text-slate-900 text-sm">{currentAssignment.parish.name}</strong>
                        <span className="text-xs text-slate-600 capitalize">{currentAssignment.role?.replace(/_/g, ' ')}</span>
                    </div>
                ) : (
                    <span className="text-slate-500 italic text-xs">Archdiocesan Curia / Unassigned</span>
                );
            },
        },
        {
            key: 'ordination_date',
            label: 'Ordination Date',
            sortable: true,
            cellClassName: 'text-slate-600 font-mono text-xs whitespace-nowrap',
            render: (c) => (c.ordination_date ? c.ordination_date.slice(0, 10) : 'Not recorded'),
        },
        {
            key: 'status',
            label: 'Status',
            sortable: true,
            render: (c) => (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {c.status || 'Active Ministry'}
                </span>
            ),
        },
    ];

    return (
        <PortalLayout
            title="Archdiocesan Clergy Directory"
            subtitle="Register of the ordained presbyterate, ecclesiastical titles, and canonical parish assignments"
            activeTab="clergy"
        >
            <Head title="Clergy Directory - RCAL PIMS" />

            <div className="space-y-6">
                <div className="flex justify-end">
                    <button
                        type="button"
                        onClick={() => setAddModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-sm shadow-xs transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
                    >
                        <Plus className="w-4 h-4" />
                        Inscribe Clergy Member
                    </button>
                </div>

                <DataTable<Clergy>
                    title={
                        <>
                            <Church className="w-4 h-4 text-amber-600" />
                            <span>Presbyterate of the Archdiocese of Lipa</span>
                        </>
                    }
                    data={clergy.data}
                    rowKey={(c) => c.id}
                    columns={columns}
                    mode="server"
                    endpoint="/clergy"
                    filters={filters}
                    tableState={tableState}
                    searchPlaceholder="Search clergy by first, middle, or last name..."
                    filterFields={filterFields}
                    groupOptions={groupOptions}
                    groupSummaries={groupSummaries}
                    pagination={clergy}
                    itemLabel="ordained ministers"
                    emptyIcon={<Users className="w-10 h-10 text-slate-300" />}
                    emptyTitle="No clergy members found."
                    emptyDescription="Try adjusting your search query, ecclesiastical title, or parish assignment filter."
                />
            </div>

            {/* Modal: Inscribe New Clergy */}
            {addModalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b1727]/75 backdrop-blur-xs"
                    onClick={() => setAddModalOpen(false)}
                >
                    <div
                        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-3xl bg-[#fcfaf5] border border-amber-500/20 shadow-2xl overflow-hidden text-[#0b1727] animate-auth-step"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="bg-[#0b1727] px-6 py-5 flex items-center justify-between border-b-2 border-amber-500 text-white shrink-0">
                            <div>
                                <h3 className="font-serif font-bold text-lg text-white flex items-center gap-2">
                                    <Church className="w-5 h-5 text-amber-400" />
                                    Inscribe New Clergy Member
                                </h3>
                                <p className="text-xs text-slate-300 mt-0.5">
                                    Register ordained presbyter / deacon into the Archdiocesan directory
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setAddModalOpen(false)}
                                className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-sm">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">
                                        Ecclesiastical Title <span className="text-rose-600">*</span>
                                    </label>
                                    <select
                                        required
                                        value={data.title}
                                        onChange={(e) => setData('title', e.target.value)}
                                        className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                    >
                                        <option value="father">Rev. Fr. (Priest)</option>
                                        <option value="monsignor">Msgr. (Monsignor)</option>
                                        <option value="bishop">Most Rev. (Bishop)</option>
                                        <option value="archbishop">Most Rev. (Archbishop)</option>
                                        <option value="deacon">Rev. Mr. (Deacon)</option>
                                    </select>
                                    {errors.title && <p className="text-rose-600 text-xs mt-1 font-medium">{errors.title}</p>}
                                </div>

                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">
                                        First Name <span className="text-rose-600">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={data.first_name}
                                        onChange={(e) => setData('first_name', e.target.value)}
                                        placeholder="e.g. Juan"
                                        className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                    />
                                    {errors.first_name && <p className="text-rose-600 text-xs mt-1 font-medium">{errors.first_name}</p>}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Middle Name</label>
                                    <input
                                        type="text"
                                        value={data.middle_name}
                                        onChange={(e) => setData('middle_name', e.target.value)}
                                        placeholder="e.g. Alcantara"
                                        className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                    />
                                </div>

                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">
                                        Last Name <span className="text-rose-600">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={data.last_name}
                                        onChange={(e) => setData('last_name', e.target.value)}
                                        placeholder="e.g. Reyes"
                                        className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                    />
                                    {errors.last_name && <p className="text-rose-600 text-xs mt-1 font-medium">{errors.last_name}</p>}
                                </div>

                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Suffix (Optional)</label>
                                    <select
                                        value={data.suffix}
                                        onChange={(e) => setData('suffix', e.target.value)}
                                        className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                    >
                                        <option value="">None</option>
                                        <option value="Jr.">Jr.</option>
                                        <option value="Sr.">Sr.</option>
                                        <option value="II">II</option>
                                        <option value="III">III</option>
                                        <option value="IV">IV</option>
                                        <option value="V">V</option>
                                        <option value="VI">VI</option>
                                    </select>
                                    {errors.suffix && <p className="text-rose-600 text-xs mt-1 font-medium">{errors.suffix}</p>}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Date of Ordination</label>
                                    <input
                                        type="date"
                                        max={today}
                                        value={data.ordination_date}
                                        onChange={(e) => setData('ordination_date', e.target.value)}
                                        className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                    />
                                </div>

                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Date of Birth</label>
                                    <input
                                        type="date"
                                        max={today}
                                        value={data.date_of_birth}
                                        onChange={(e) => setData('date_of_birth', e.target.value)}
                                        className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Initial Parish Assignment</label>
                                    <select
                                        value={data.parish_id}
                                        onChange={(e) => setData('parish_id', e.target.value)}
                                        className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                    >
                                        <option value="">-- Archdiocesan Curia / Unassigned --</option>
                                        {parishes.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.name} {p.city_municipality ? `(${p.city_municipality})` : ''}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Assignment Role</label>
                                    <select
                                        value={data.assignment_role}
                                        onChange={(e) => setData('assignment_role', e.target.value)}
                                        className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                    >
                                        <option value="parish_priest">Parish Priest</option>
                                        <option value="parochial_vicar">Parochial Vicar / Assistant Priest</option>
                                        <option value="parish_administrator">Parish Administrator</option>
                                        <option value="guest_priest">Guest Priest / Sacramental Minister</option>
                                        <option value="assistant_priest">Assistant Priest</option>
                                        <option value="chaplain">Chaplain</option>
                                        <option value="deacon">Deacon</option>
                                        <option value="retired">Retired</option>
                                    </select>
                                    {errors.assignment_role && <p className="text-rose-600 text-xs mt-1 font-medium">{errors.assignment_role}</p>}
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                                <button type="button" onClick={() => setAddModalOpen(false)} className="btn-cancel">
                                    Cancel
                                </button>
                                <button type="submit" disabled={processing} className="btn-primary disabled:opacity-60">
                                    {processing ? 'Inscribing...' : 'Inscribe Clergy Member'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </PortalLayout>
    );
}
