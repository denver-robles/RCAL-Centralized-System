import React, { useMemo, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import PortalLayout from '@/Layouts/PortalLayout';
import DataTable, {
    DataTableColumn,
    DataTableFilterField,
    DataTableGroupOption,
    DataTableGroupSummary,
    DataTablePagination,
    DataTableState,
} from '@/Components/DataTable';
import { PageProps, Parish, User } from '@/types';
import { Users as UsersIcon, Trash2, AlertTriangle, X, UserPlus, Eye, EyeOff, ShieldCheck } from 'lucide-react';

interface PaginatedData<T> extends DataTablePagination {
    data: T[];
}

interface Props extends PageProps {
    users: PaginatedData<User>;
    parishes?: Parish[];
    filters: {
        search: string;
        role: string;
        parish_id?: string;
        status?: string;
    };
    tableState?: DataTableState;
    groupSummaries?: DataTableGroupSummary[];
    currentUserId: number;
}

export default function Index({ users, parishes = [], filters, tableState, groupSummaries = [], currentUserId }: Props) {
    const [userToDelete, setUserToDelete] = useState<User | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [userToActivate, setUserToActivate] = useState<User | null>(null);
    const [isActivating, setIsActivating] = useState(false);
    const [userToDeactivate, setUserToDeactivate] = useState<User | null>(null);
    const [isDeactivating, setIsDeactivating] = useState(false);
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const createForm = useForm({
        first_name: '',
        middle_name: '',
        last_name: '',
        username: '',
        email: '',
        phone: '',
        role: 'parish_staff',
        home_parish_id: parishes.length > 0 ? String(parishes[0].id) : '',
        password: '',
        password_confirmation: '',
    });

    const handleCreateSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        createForm.post('/users', {
            preserveScroll: true,
            onSuccess: () => {
                setCreateModalOpen(false);
                createForm.reset();
                if (parishes.length > 0) {
                    createForm.setData('home_parish_id', String(parishes[0].id));
                }
            },
        });
    };

    const confirmDelete = () => {
        if (!userToDelete) return;
        setIsDeleting(true);
        router.delete(`/users/${userToDelete.id}`, {
            onFinish: () => {
                setIsDeleting(false);
                setUserToDelete(null);
            },
        });
    };

    const confirmDeactivate = () => {
        if (!userToDeactivate) return;
        setIsDeactivating(true);
        router.post(`/users/${userToDeactivate.id}/deactivate`, {}, {
            onFinish: () => {
                setIsDeactivating(false);
                setUserToDeactivate(null);
            },
        });
    };

    const confirmActivate = () => {
        if (!userToActivate) return;
        setIsActivating(true);
        router.post(`/users/${userToActivate.id}/activate`, {}, {
            onFinish: () => {
                setIsActivating(false);
                setUserToActivate(null);
            },
        });
    };

    const filterFields: DataTableFilterField[] = useMemo(() => {
        const fields: DataTableFilterField[] = [
            {
                key: 'role',
                label: 'Role',
                type: 'select',
                placement: 'inline',
                allValue: 'all',
                allLabel: 'All Access Roles',
                options: [
                    { value: 'admin', label: 'System Administrator' },
                    { value: 'chancery', label: 'Chancery Office' },
                    { value: 'parish_staff', label: 'Parish Staff' },
                    { value: 'clergy', label: 'Clergy' },
                    { value: 'viewer', label: 'Read-only' },
                    { value: 'parishioner', label: 'Parishioner' },
                ],
            },
            {
                key: 'status',
                label: 'Account Status',
                type: 'select',
                placement: 'inline',
                allValue: 'all',
                allLabel: 'All Statuses',
                options: [
                    { value: 'active', label: 'Active' },
                    { value: 'inactive', label: 'Inactive' },
                ],
            },
        ];

        if (parishes.length > 0) {
            fields.push({
                key: 'parish_id',
                label: 'Assigned Parish',
                type: 'select',
                placement: 'advanced',
                allValue: '',
                allLabel: 'All Parishes',
                options: parishes.map((p) => ({
                    value: String(p.id),
                    label: p.name,
                })),
            });
        }

        return fields;
    }, [parishes]);

    const groupOptions: DataTableGroupOption<User>[] = [
        {
            value: 'role',
            label: 'Access Role',
            getGroup: (u) => ({
                key: u.role,
                label: u.role_label || u.role.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
            }),
        },
        {
            value: 'parish',
            label: 'Assigned Parish',
            getGroup: (u) => {
                const p = u.home_parish?.name || 'Archdiocese Curia / Unassigned';
                return { key: p, label: p };
            },
        },
        {
            value: 'status',
            label: 'Account Status',
            getGroup: (u) => ({
                key: u.is_active ? 'active' : 'inactive',
                label: u.is_active ? 'Active Accounts' : 'Inactive Accounts',
            }),
        },
    ];

    const columns: DataTableColumn<User>[] = [
        {
            key: 'display_name',
            label: 'User / Display Name',
            sortable: true,
            render: (u) => (
                <div>
                    <div className="font-semibold text-slate-900">{u.display_name || u.username}</div>
                    <span className="font-mono text-xs text-slate-600 block">@{u.username}</span>
                </div>
            ),
        },
        {
            key: 'role',
            label: 'Role',
            sortable: true,
            render: (u) => {
                const role = String(u.role);
                return (
                    <span
                        className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold tracking-wide ${
                        role === 'curia_admin'
                            ? 'bg-purple-50 text-purple-700 border border-purple-200'
                            : role === 'parish_priest' || role === 'chancery_staff'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : role === 'parish_staff'
                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                    >
                        {u.role_label || u.role}
                    </span>
                );
            },
        },
        {
            key: 'email',
            label: 'Email & Phone',
            sortable: true,
            cellClassName: 'text-slate-700',
            render: (u) => (
                <div>
                    <div>{u.email}</div>
                    {u.phone && <div className="text-xs text-slate-600 font-mono">{u.phone}</div>}
                </div>
            ),
        },
        {
            key: 'parish_name',
            label: 'Assigned Parish',
            sortable: true,
            cellClassName: 'text-slate-700',
            render: (u) => u.home_parish?.name || (u.is_archdiocese_wide ? 'Archdiocese Curia' : 'None Assigned'),
        },
        {
            key: 'is_active',
            label: 'Status',
            sortable: true,
            render: (u) => (
                <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
                        u.is_active
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}
                >
                    {u.is_active ? 'Active' : 'Inactive'}
                </span>
            ),
        },
        {
            key: 'actions',
            label: 'Actions',
            align: 'right',
            hideable: false,
            cellClassName: 'whitespace-nowrap',
            render: (u) => {
                const isSelf = u.id === currentUserId;
                const isActiveParishioner = u.role === 'parishioner' && Boolean(u.is_active);
                const isInactiveParishioner = u.role === 'parishioner' && !u.is_active;

                if (isSelf) {
                    return (
                        <span className="inline-block px-2.5 py-1 rounded bg-slate-100 text-slate-600 text-xs font-semibold border border-slate-200">
                            Your Account
                        </span>
                    );
                }

                if (isActiveParishioner) {
                    return (
                        <div className="inline-flex items-center justify-end gap-2">
                            <span
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 border border-slate-200 text-xs font-medium"
                                title="Deactivate this account before it can be removed"
                            >
                                Active Parishioner
                            </span>
                            <button
                                type="button"
                                onClick={() => setUserToDeactivate(u)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
                            >
                                <ShieldCheck className="w-3.5 h-3.5" />
                                Deactivate
                            </button>
                        </div>
                    );
                }

                if (isInactiveParishioner) {
                    return (
                        <div className="inline-flex items-center justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setUserToActivate(u)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
                            >
                                <ShieldCheck className="w-3.5 h-3.5" />
                                Activate
                            </button>
                            <button
                                type="button"
                                onClick={() => setUserToDelete(u)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                                Remove Inactive
                            </button>
                        </div>
                    );
                }

                return (
                    <button
                        type="button"
                        onClick={() => setUserToDelete(u)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
                    >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove Account
                    </button>
                );
            },
        },
    ];

    return (
        <PortalLayout
            title="Accounts Management"
            subtitle="Register parish staff accounts, manage access roles, deactivate active parishioner accounts, and remove inactive accounts"
            activeTab="users"
        >
            <Head title="Accounts Management - RCAL PIMS" />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                    <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#0b1727]">
                        System Accounts &amp; Parish Staff Directory
                    </h2>
                    <p className="text-sm text-slate-600 mt-0.5">
                        Register parish staff accounts, manage access, deactivate active parishioner accounts, or remove inactive accounts.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => setCreateModalOpen(true)}
                    className="btn-primary inline-flex items-center gap-2 whitespace-nowrap text-sm py-2.5 px-5 cursor-pointer"
                >
                    <UserPlus className="w-4 h-4 text-amber-400" />
                    <span>Register Parish Staff</span>
                </button>
            </div>

            <DataTable<User>
                title={
                    <>
                        <UsersIcon className="w-4 h-4 text-amber-600" />
                        <span>Registered System Accounts</span>
                    </>
                }
                data={users.data}
                rowKey={(u) => u.id}
                columns={columns}
                mode="server"
                endpoint="/users"
                filters={filters}
                tableState={tableState}
                searchPlaceholder="Search by username, name, email, or phone..."
                filterFields={filterFields}
                groupOptions={groupOptions}
                groupSummaries={groupSummaries}
                pagination={users}
                itemLabel="accounts"
                emptyTitle="No accounts found matching current search."
                emptyDescription="Try modifying the search query, access role, or parish filter."
            />

            {/* Modal: Register Parish Staff Account */}
            {createModalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b1727]/75 backdrop-blur-xs overflow-y-auto"
                    onClick={() => setCreateModalOpen(false)}
                >
                    <div
                        className="w-full max-w-xl rounded-3xl bg-[#fcfaf5] border border-amber-500/20 shadow-2xl overflow-hidden text-[#0b1727] animate-auth-step my-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="bg-[#0b1727] px-6 py-4 flex items-center justify-between border-b-2 border-amber-500 text-white">
                            <h3 className="font-serif font-bold text-base sm:text-lg text-white flex items-center gap-2">
                                <UserPlus className="w-5 h-5 text-amber-400" />
                                Register Parish Staff Account
                            </h3>
                            <button
                                type="button"
                                onClick={() => setCreateModalOpen(false)}
                                className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleCreateSubmit} className="p-6 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        First Name <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={createForm.data.first_name}
                                        onChange={(e) => createForm.setData('first_name', e.target.value)}
                                        placeholder="Juan"
                                        className="w-full rounded-xl border-slate-300 text-sm focus:border-amber-500 focus:ring-amber-500"
                                    />
                                    {createForm.errors.first_name && (
                                        <p className="text-rose-600 text-xs mt-1">{createForm.errors.first_name}</p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Middle Name
                                    </label>
                                    <input
                                        type="text"
                                        value={createForm.data.middle_name}
                                        onChange={(e) => createForm.setData('middle_name', e.target.value)}
                                        placeholder="Optional"
                                        className="w-full rounded-xl border-slate-300 text-sm focus:border-amber-500 focus:ring-amber-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Last Name <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={createForm.data.last_name}
                                        onChange={(e) => createForm.setData('last_name', e.target.value)}
                                        placeholder="Dela Cruz"
                                        className="w-full rounded-xl border-slate-300 text-sm focus:border-amber-500 focus:ring-amber-500"
                                    />
                                    {createForm.errors.last_name && (
                                        <p className="text-rose-600 text-xs mt-1">{createForm.errors.last_name}</p>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Email Address <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        type="email"
                                        required
                                        value={createForm.data.email}
                                        onChange={(e) => createForm.setData('email', e.target.value)}
                                        placeholder="staff@parish.rcal.ph"
                                        className="w-full rounded-xl border-slate-300 text-sm focus:border-amber-500 focus:ring-amber-500"
                                    />
                                    {createForm.errors.email && (
                                        <p className="text-rose-600 text-xs mt-1">{createForm.errors.email}</p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Username <span className="text-slate-400 font-normal">(Auto if blank)</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={createForm.data.username}
                                        onChange={(e) => createForm.setData('username', e.target.value)}
                                        placeholder="juan.delacruz"
                                        className="w-full rounded-xl border-slate-300 text-sm focus:border-amber-500 focus:ring-amber-500"
                                    />
                                    {createForm.errors.username && (
                                        <p className="text-rose-600 text-xs mt-1">{createForm.errors.username}</p>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Access Role <span className="text-rose-500">*</span>
                                    </label>
                                    <select
                                        value={createForm.data.role}
                                        onChange={(e) => createForm.setData('role', e.target.value)}
                                        className="w-full rounded-xl border-slate-300 text-sm focus:border-amber-500 focus:ring-amber-500"
                                    >
                                        <option value="parish_staff">Parish Staff</option>
                                        <option value="chancery">Chancery Office</option>
                                        <option value="clergy">Clergy</option>
                                        <option value="viewer">Read-only Viewer</option>
                                    </select>
                                    {createForm.errors.role && (
                                        <p className="text-rose-600 text-xs mt-1">{createForm.errors.role}</p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Assigned Parish {createForm.data.role === 'parish_staff' && <span className="text-rose-500">*</span>}
                                    </label>
                                    <select
                                        required={createForm.data.role === 'parish_staff'}
                                        disabled={createForm.data.role === 'chancery'}
                                        value={createForm.data.role === 'chancery' ? '' : createForm.data.home_parish_id}
                                        onChange={(e) => createForm.setData('home_parish_id', e.target.value)}
                                        className="w-full rounded-xl border-slate-300 text-sm focus:border-amber-500 focus:ring-amber-500 disabled:bg-slate-100"
                                    >
                                        <option value="">
                                            {createForm.data.role === 'chancery' ? 'Archdiocese Curia (All Parishes)' : 'Select assigned parish'}
                                        </option>
                                        {parishes.map((p) => (
                                            <option key={p.id} value={String(p.id)}>
                                                {p.name}
                                            </option>
                                        ))}
                                    </select>
                                    {createForm.errors.home_parish_id && (
                                        <p className="text-rose-600 text-xs mt-1">{createForm.errors.home_parish_id}</p>
                                    )}
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Contact Number
                                </label>
                                <input
                                    type="tel"
                                    value={createForm.data.phone}
                                    onChange={(e) => createForm.setData('phone', e.target.value)}
                                    placeholder="0917 123 4567"
                                    className="w-full rounded-xl border-slate-300 text-sm focus:border-amber-500 focus:ring-amber-500"
                                />
                                {createForm.errors.phone && (
                                    <p className="text-rose-600 text-xs mt-1">{createForm.errors.phone}</p>
                                )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Password (min 8) <span className="text-rose-500">*</span>
                                    </label>
                                    <div className="relative">
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            required
                                            minLength={8}
                                            value={createForm.data.password}
                                            onChange={(e) => createForm.setData('password', e.target.value)}
                                            className="w-full rounded-xl border-slate-300 text-sm pr-9 focus:border-amber-500 focus:ring-amber-500"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700"
                                        >
                                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        </button>
                                    </div>
                                    {createForm.errors.password && (
                                        <p className="text-rose-600 text-xs mt-1">{createForm.errors.password}</p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Confirm Password <span className="text-rose-500">*</span>
                                    </label>
                                    <div className="relative">
                                        <input
                                            type={showConfirmPassword ? 'text' : 'password'}
                                            required
                                            minLength={8}
                                            value={createForm.data.password_confirmation}
                                            onChange={(e) => createForm.setData('password_confirmation', e.target.value)}
                                            className="w-full rounded-xl border-slate-300 text-sm pr-9 focus:border-amber-500 focus:ring-amber-500"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                            className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700"
                                        >
                                            {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2">
                                <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                <span>
                                    The newly registered staff member will immediately be able to sign in with their email or username and assigned parish scope.
                                </span>
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                                <button
                                    type="button"
                                    onClick={() => setCreateModalOpen(false)}
                                    className="btn-cancel"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={createForm.processing}
                                    className="btn-primary px-5 py-2.5 text-sm disabled:opacity-60 cursor-pointer"
                                >
                                    {createForm.processing ? 'Registering...' : 'Register Account'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Deactivate Parishioner Account */}
            {userToDeactivate && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b1727]/75 backdrop-blur-xs"
                    onClick={() => setUserToDeactivate(null)}
                >
                    <div
                        className="w-full max-w-md rounded-3xl bg-[#fcfaf5] border border-amber-500/20 shadow-2xl overflow-hidden text-[#0b1727] animate-auth-step"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="bg-[#0b1727] px-6 py-4 flex items-center justify-between border-b-2 border-amber-500 text-white">
                            <h3 className="font-serif font-bold text-base sm:text-lg text-white flex items-center gap-2">
                                <AlertTriangle className="w-5 h-5 text-amber-400" />
                                Deactivate Parishioner Account
                            </h3>
                            <button
                                type="button"
                                onClick={() => setUserToDeactivate(null)}
                                className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 space-y-4">
                            <p className="text-sm text-slate-700 leading-relaxed">
                                Deactivate the account for{' '}
                                <strong className="text-slate-900">
                                    {userToDeactivate.display_name || userToDeactivate.username}
                                </strong>
                                ? They will no longer be able to sign in. Existing sacramental records and audit history will be preserved.
                            </p>

                            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                                <button
                                    type="button"
                                    onClick={() => setUserToDeactivate(null)}
                                    className="btn-cancel"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={confirmDeactivate}
                                    disabled={isDeactivating}
                                    className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold rounded-full text-sm transition shadow-sm disabled:opacity-60"
                                >
                                    {isDeactivating ? 'Deactivating...' : 'Confirm Deactivation'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal: Activate Parishioner Account */}
            {userToActivate && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b1727]/75 backdrop-blur-xs"
                    onClick={() => setUserToActivate(null)}
                >
                    <div
                        className="w-full max-w-md rounded-3xl bg-[#fcfaf5] border border-emerald-500/20 shadow-2xl overflow-hidden text-[#0b1727] animate-auth-step"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="bg-[#0b1727] px-6 py-4 flex items-center justify-between border-b-2 border-emerald-500 text-white">
                            <h3 className="font-serif font-bold text-base sm:text-lg text-white flex items-center gap-2">
                                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                                Activate Parishioner Account
                            </h3>
                            <button
                                type="button"
                                onClick={() => setUserToActivate(null)}
                                className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 space-y-4">
                            <p className="text-sm text-slate-700 leading-relaxed">
                                Activate the account for{' '}
                                <strong className="text-slate-900">
                                    {userToActivate.display_name || userToActivate.username}
                                </strong>
                                ? The parishioner will be able to sign in again. Existing records and audit history are preserved.
                            </p>

                            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                                <button
                                    type="button"
                                    onClick={() => setUserToActivate(null)}
                                    className="btn-cancel"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={confirmActivate}
                                    disabled={isActivating}
                                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-full text-sm transition shadow-sm disabled:opacity-60"
                                >
                                    {isActivating ? 'Activating...' : 'Confirm Activation'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal: Delete Account Confirmation */}
            {userToDelete && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b1727]/75 backdrop-blur-xs"
                    onClick={() => setUserToDelete(null)}
                >
                    <div
                        className="w-full max-w-md rounded-3xl bg-[#fcfaf5] border border-amber-500/20 shadow-2xl overflow-hidden text-[#0b1727] animate-auth-step"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="bg-[#0b1727] px-6 py-4 flex items-center justify-between border-b-2 border-rose-500 text-white">
                            <h3 className="font-serif font-bold text-base sm:text-lg text-white flex items-center gap-2">
                                <AlertTriangle className="w-5 h-5 text-rose-400" />
                                Confirm Account Deletion
                            </h3>
                            <button
                                type="button"
                                onClick={() => setUserToDelete(null)}
                                className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 space-y-4">
                            <p className="text-sm text-slate-700 leading-relaxed">
                                Are you sure you want to delete the account for{' '}
                                <strong className="text-slate-900">{userToDelete.display_name || userToDelete.username}</strong> (
                                <span className="font-mono text-slate-700">@{userToDelete.username}</span>)?
                            </p>

                            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-900 space-y-1.5">
                                <strong className="block font-bold">Canonical & Audit Integrity Notice:</strong>
                                <p className="text-slate-700 text-xs leading-relaxed">
                                    In accordance with Code of Canon Law Can. 535 and RA 10173, account deletion uses archival soft-deletion. All
                                    canonical inscriptions, marginal annotations, and audit log entries previously authored by this user remain
                                    preserved and tamper-evident.
                                </p>
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                                <button type="button" onClick={() => setUserToDelete(null)} className="btn-cancel">
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={confirmDelete}
                                    disabled={isDeleting}
                                    className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-full text-sm transition shadow-sm disabled:opacity-60"
                                >
                                    {isDeleting ? 'Deleting...' : 'Confirm Soft Delete'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </PortalLayout>
    );
}
