import React, { useMemo, useState } from 'react';
import { Head, router } from '@inertiajs/react';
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
import { Users as UsersIcon, Trash2, AlertTriangle, X } from 'lucide-react';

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
                    { value: 'curia_admin', label: 'Curia Administrator' },
                    { value: 'chancery_staff', label: 'Chancery Staff' },
                    { value: 'parish_priest', label: 'Parish Priest' },
                    { value: 'parish_staff', label: 'Parish Staff' },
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
                return isSelf ? (
                    <span className="inline-block px-2.5 py-1 rounded bg-slate-100 text-slate-600 text-xs font-semibold border border-slate-200">
                        Your Account
                    </span>
                ) : (
                    <button
                        type="button"
                        onClick={() => setUserToDelete(u)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
                    >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete Account
                    </button>
                );
            },
        },
    ];

    return (
        <PortalLayout
            title="Account Directory Management"
            subtitle="Curia user accounts, diocesan access roles, and account lifecycle management"
            activeTab="users"
        >
            <Head title="Account Directory - RCAL PIMS" />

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
