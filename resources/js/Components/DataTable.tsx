import React, { useEffect, useMemo, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import FilterPopover, { FilterPopoverCategory } from '@/Components/FilterPopover';
import {
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    Calendar,
    ChevronDown,
    ChevronRight,
    Columns3,
    Hash,
    Layers,
    RotateCcw,
    Search,
    Tag,
    X,
} from 'lucide-react';

export interface DataTableColumn<T> {
    key: string;
    label: string;
    sortable?: boolean;
    sortKey?: string;
    sortAccessor?: (row: T) => string | number | null | undefined;
    align?: 'left' | 'center' | 'right';
    headerClassName?: string;
    cellClassName?: string;
    hideable?: boolean;
    defaultVisible?: boolean;
    render: (row: T) => React.ReactNode;
}

export interface DataTableFilterOption {
    value: string;
    label: string;
}

export interface DataTableFilterField {
    key: string;
    label: string;
    type: 'select' | 'date' | 'number' | 'text';
    options?: DataTableFilterOption[];
    placeholder?: string;
    placement?: 'inline' | 'advanced';
    allValue?: string;
    allLabel?: string;
    groupKey?: string;
    groupLabel?: string;
}

export interface DataTableGroupSummary {
    key: string;
    label: string;
    count: number;
    metrics?: Record<string, number>;
}

export interface DataTableGroupOption<T> {
    value: string;
    label: string;
    getGroup: (row: T) => { key: string; label: string };
}

export interface DataTableState {
    sort: string;
    direction: 'asc' | 'desc';
    group_by: string;
    per_page: number;
}

export interface DataTablePagination {
    current_page: number;
    last_page: number;
    total: number;
    prev_page_url?: string | null;
    next_page_url?: string | null;
    links?: { url: string | null; label: string; active: boolean }[];
}

interface DataTableProps<T> {
    title?: React.ReactNode;
    subtitle?: string;
    headerRight?: React.ReactNode;
    toolbarTopSlot?: React.ReactNode;
    data: T[];
    rowKey: (row: T) => string | number;
    columns: DataTableColumn<T>[];
    mode?: 'server' | 'client';
    endpoint?: string;
    paramPrefix?: string;
    pageName?: string;
    filters?: Record<string, any>;
    tableState?: Partial<DataTableState>;
    extraParams?: Record<string, any>;
    showSearch?: boolean;
    searchKey?: string;
    searchPlaceholder?: string;
    filterFields?: DataTableFilterField[];
    groupOptions?: DataTableGroupOption<T>[];
    groupSummaries?: DataTableGroupSummary[];
    renderGroupMetrics?: (
        summary: DataTableGroupSummary | undefined,
        groupRows: T[],
        groupKey: string
    ) => React.ReactNode;
    pagination?: DataTablePagination | null;
    perPageOptions?: number[];
    itemLabel?: string;
    emptyIcon?: React.ReactNode;
    emptyTitle?: string;
    emptyDescription?: string;
    emptyAction?: React.ReactNode;
    rowClassName?: (row: T) => string;
    onResetAll?: () => void;
    compact?: boolean;
}

export default function DataTable<T>({
    title,
    subtitle,
    headerRight,
    toolbarTopSlot,
    data,
    rowKey,
    columns,
    mode = 'server',
    endpoint,
    paramPrefix = '',
    pageName,
    filters = {},
    tableState = {},
    extraParams = {},
    showSearch = true,
    searchKey = 'search',
    searchPlaceholder = 'Search records...',
    filterFields = [],
    groupOptions = [],
    groupSummaries = [],
    renderGroupMetrics,
    pagination,
    perPageOptions = [15, 20, 25, 50, 100],
    itemLabel = 'records',
    emptyIcon,
    emptyTitle = 'No records match the current filters.',
    emptyDescription = 'Try adjusting your search query, filters, or grouping criteria.',
    emptyAction,
    rowClassName,
    onResetAll,
    compact = false,
}: DataTableProps<T>) {
    const resolvedPageName = pageName || (paramPrefix ? `${paramPrefix}page` : 'page');
    const sortParam = `${paramPrefix}sort`;
    const dirParam = `${paramPrefix}direction`;
    const groupParam = `${paramPrefix}group_by`;
    const perPageParam = `${paramPrefix}per_page`;

    // Client-side fallback state when mode === 'client'
    const [clientSearch, setClientSearch] = useState<string>(String(filters[searchKey] ?? ''));
    const [clientFilters, setClientFilters] = useState<Record<string, string>>(() => {
        const init: Record<string, string> = {};
        filterFields.forEach((f) => {
            init[f.key] = String(filters[f.key] ?? f.allValue ?? '');
        });
        return init;
    });
    const [clientSort, setClientSort] = useState<string>(tableState.sort || '');
    const [clientDir, setClientDir] = useState<'asc' | 'desc'>(tableState.direction || 'desc');
    const [clientGroupBy, setClientGroupBy] = useState<string>(tableState.group_by || '');
    const [clientPerPage, setClientPerPage] = useState<number>(tableState.per_page || 20);
    const [clientPage, setClientPage] = useState<number>(1);

    // Server search input local buffer
    const [searchInput, setSearchInput] = useState<string>(String(filters[searchKey] ?? ''));
    useEffect(() => {
        setSearchInput(String(filters[searchKey] ?? ''));
    }, [filters[searchKey]]);

    // Local buffer for text/number filter fields
    const [draftFilters, setDraftFilters] = useState<Record<string, string>>({});
    useEffect(() => {
        const next: Record<string, string> = {};
        filterFields.forEach((f) => {
            next[f.key] = String(filters[f.key] ?? f.allValue ?? '');
        });
        setDraftFilters(next);
    }, [JSON.stringify(filters)]);

    const advancedFields = useMemo(
        () => filterFields.filter((f) => f.placement === 'advanced'),
        [filterFields]
    );
    const inlineFields = useMemo(
        () => filterFields.filter((f) => f.placement !== 'advanced'),
        [filterFields]
    );

    const activeAdvancedCount = useMemo(() => {
        return advancedFields.filter((f) => {
            const val = mode === 'client' ? clientFilters[f.key] : filters[f.key];
            const emptyVal = f.allValue ?? '';
            return Boolean(val && String(val) !== emptyVal);
        }).length;
    }, [advancedFields, filters, clientFilters, mode]);
    const hasActiveAdvanced = activeAdvancedCount > 0;

    const [showAdvanced, setShowAdvanced] = useState<boolean>(hasActiveAdvanced);
    const [showColumnsMenu, setShowColumnsMenu] = useState<boolean>(false);
    const columnsMenuRef = useRef<HTMLDivElement>(null);

    const [hiddenColumns, setHiddenColumns] = useState<Record<string, boolean>>(() => {
        const initial: Record<string, boolean> = {};
        columns.forEach((c) => {
            if (c.defaultVisible === false) {
                initial[c.key] = true;
            }
        });
        return initial;
    });

    const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
    const [showGroupSummaryBar, setShowGroupSummaryBar] = useState<boolean>(true);

    useEffect(() => {
        const handleOutside = (e: MouseEvent) => {
            if (columnsMenuRef.current && !columnsMenuRef.current.contains(e.target as Node)) {
                setShowColumnsMenu(false);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, []);

    const activeSort = mode === 'client' ? clientSort : (tableState.sort || '');
    const activeDir = mode === 'client' ? clientDir : (tableState.direction || 'desc');
    const activeGroupBy = mode === 'client' ? clientGroupBy : (tableState.group_by || '');
    const activePerPage = mode === 'client' ? clientPerPage : (tableState.per_page || 20);

    useEffect(() => {
        setCollapsedGroups({});
    }, [activeGroupBy]);

    // Build URL preserving current query string + other tables' params
    const navigateWithParams = (updates: Record<string, any>, resetPage = true) => {
        if (mode === 'client') {
            return;
        }
        if (!endpoint) {
            return;
        }

        const currentSearch =
            typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
        const merged: Record<string, any> = {};
        currentSearch.forEach((value, key) => {
            if (value !== '') {
                merged[key] = value;
            }
        });

        Object.entries(extraParams).forEach(([k, v]) => {
            if (v !== undefined && v !== null && v !== '') {
                merged[k] = v;
            } else {
                delete merged[k];
            }
        });

        Object.entries(updates).forEach(([k, v]) => {
            if (v === undefined || v === null || v === '') {
                delete merged[k];
            } else {
                merged[k] = v;
            }
        });

        if (resetPage) {
            delete merged[resolvedPageName];
        }

        router.get(endpoint, merged, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleSearchSubmit = (e?: React.FormEvent) => {
        if (e) {
            e.preventDefault();
        }
        if (mode === 'client') {
            setClientSearch(searchInput);
            setClientPage(1);
            return;
        }
        navigateWithParams({ [searchKey]: searchInput.trim() || undefined }, true);
    };

    const handleFilterChange = (field: DataTableFilterField, value: string) => {
        const cleanVal = value === (field.allValue ?? '') ? undefined : value || undefined;
        if (mode === 'client') {
            setClientFilters((prev) => ({ ...prev, [field.key]: value }));
            setClientPage(1);
            return;
        }
        setDraftFilters((prev) => ({ ...prev, [field.key]: value }));
        if (field.type === 'select' || field.type === 'date') {
            navigateWithParams({ [field.key]: cleanVal }, true);
        }
    };

    const commitDraftField = (field: DataTableFilterField) => {
        if (mode === 'client') {
            return;
        }
        const val = (draftFilters[field.key] ?? '').trim();
        const current = String(filters[field.key] ?? '');
        if (val !== current) {
            navigateWithParams({ [field.key]: val || undefined }, true);
        }
    };

    const popoverCategories: FilterPopoverCategory[] = useMemo(() => {
        const categories: FilterPopoverCategory[] = [];
        const groupedBuckets = new Map<string, DataTableFilterField[]>();

        // Preserve original encounter order for standalone fields and grouped panels
        const orderedEntries: Array<{ kind: 'single'; field: DataTableFilterField } | { kind: 'group'; key: string; label: string }> = [];

        filterFields.forEach((field) => {
            if (field.groupKey) {
                if (!groupedBuckets.has(field.groupKey)) {
                    groupedBuckets.set(field.groupKey, []);
                    orderedEntries.push({
                        kind: 'group',
                        key: field.groupKey,
                        label: field.groupLabel || field.label,
                    });
                }
                groupedBuckets.get(field.groupKey)!.push(field);
            } else {
                orderedEntries.push({ kind: 'single', field });
            }
        });

        orderedEntries.forEach((entry) => {
            if (entry.kind === 'group') {
                const groupFields = groupedBuckets.get(entry.key) || [];
                const anyActive = groupFields.some((f) => {
                    const rawVal = mode === 'client' ? clientFilters[f.key] : filters[f.key];
                    const emptyVal = f.allValue ?? '';
                    return Boolean(rawVal !== undefined && rawVal !== null && String(rawVal) !== '' && String(rawVal) !== emptyVal);
                });
                const hasDate = groupFields.some((f) => f.type === 'date');
                const hasNonDate = groupFields.some((f) => f.type !== 'date');

                categories.push({
                    key: entry.key,
                    label: entry.label,
                    icon: hasDate ? <Calendar className="w-3.5 h-3.5" /> : <Hash className="w-3.5 h-3.5" />,
                    isActive: anyActive,
                    type: 'custom',
                    renderCustom: (closePopover) => (
                        <div className="space-y-3">
                            <div className="text-xs font-bold text-slate-800">{entry.label}</div>
                            <div
                                className={`grid gap-2.5 ${
                                    groupFields.length === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'
                                }`}
                            >
                                {groupFields.map((f) => {
                                    const emptyVal = f.allValue ?? '';
                                    const currentVal = String(
                                        mode === 'client'
                                            ? clientFilters[f.key] ?? emptyVal
                                            : draftFilters[f.key] ?? filters[f.key] ?? emptyVal
                                    );
                                    return (
                                        <div key={f.key} className={f.key === 'year' && groupFields.length === 3 ? 'sm:col-span-2' : ''}>
                                            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                                                {f.label}
                                            </label>
                                            <input
                                                type={f.type}
                                                placeholder={f.placeholder || f.label}
                                                value={currentVal}
                                                onChange={(e) => handleFilterChange(f, e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        if (mode === 'server') {
                                                            const updates: Record<string, any> = {};
                                                            groupFields.forEach((gf) => {
                                                                const v = (draftFilters[gf.key] ?? '').trim();
                                                                updates[gf.key] = v || undefined;
                                                            });
                                                            navigateWithParams(updates, true);
                                                        }
                                                        closePopover();
                                                    }
                                                }}
                                                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-1">
                                {anyActive ? (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (mode === 'client') {
                                                setClientFilters((prev) => {
                                                    const next = { ...prev };
                                                    groupFields.forEach((f) => {
                                                        next[f.key] = f.allValue ?? '';
                                                    });
                                                    return next;
                                                });
                                                setClientPage(1);
                                            } else {
                                                const updates: Record<string, undefined> = {};
                                                groupFields.forEach((f) => {
                                                    updates[f.key] = undefined;
                                                });
                                                navigateWithParams(updates, true);
                                            }
                                        }}
                                        className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                                    >
                                        Clear group
                                    </button>
                                ) : (
                                    <span />
                                )}
                                {mode === 'server' && hasNonDate && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const updates: Record<string, any> = {};
                                            groupFields.forEach((gf) => {
                                                const v = (draftFilters[gf.key] ?? '').trim();
                                                updates[gf.key] = v || undefined;
                                            });
                                            navigateWithParams(updates, true);
                                            closePopover();
                                        }}
                                        className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
                                    >
                                        Apply
                                    </button>
                                )}
                            </div>
                        </div>
                    ),
                });
                return;
            }

            const field = entry.field;
            const rawVal = mode === 'client' ? clientFilters[field.key] : filters[field.key];
            const emptyVal = field.allValue ?? '';
            const isActive = Boolean(rawVal !== undefined && rawVal !== null && String(rawVal) !== '' && String(rawVal) !== emptyVal);
            const currentVal = String(
                mode === 'client'
                    ? clientFilters[field.key] ?? emptyVal
                    : draftFilters[field.key] ?? filters[field.key] ?? emptyVal
            );

            if (field.type === 'select') {
                categories.push({
                    key: field.key,
                    label: field.label,
                    icon: <Tag className="w-3.5 h-3.5" />,
                    isActive,
                    type: 'options' as const,
                    allLabel: field.allLabel || `All ${field.label}`,
                    value: currentVal === emptyVal ? '' : currentVal,
                    options: field.options || [],
                    onSelectOption: (val: string) => handleFilterChange(field, val === '' ? emptyVal : val),
                });
                return;
            }

            categories.push({
                key: field.key,
                label: field.label,
                icon: field.type === 'date' ? <Calendar className="w-3.5 h-3.5" /> : <Hash className="w-3.5 h-3.5" />,
                isActive,
                type: 'custom' as const,
                renderCustom: (closePopover) => (
                    <div className="space-y-3">
                        <div className="text-xs font-bold text-slate-800">{field.label}</div>
                        <input
                            type={field.type}
                            placeholder={field.placeholder || field.label}
                            value={currentVal}
                            onChange={(e) => handleFilterChange(field, e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    if (mode === 'server') {
                                        commitDraftField(field);
                                    }
                                    closePopover();
                                }
                            }}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                        />
                        <div className="flex items-center justify-between gap-2">
                            {isActive ? (
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (mode === 'client') {
                                            setClientFilters((prev) => ({ ...prev, [field.key]: emptyVal }));
                                            setClientPage(1);
                                        } else {
                                            navigateWithParams({ [field.key]: undefined }, true);
                                        }
                                    }}
                                    className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                                >
                                    Clear
                                </button>
                            ) : (
                                <span />
                            )}
                            {mode === 'server' && field.type !== 'date' && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        commitDraftField(field);
                                        closePopover();
                                    }}
                                    className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
                                >
                                    Apply
                                </button>
                            )}
                        </div>
                    </div>
                ),
            });
        });

        return categories;
    }, [filterFields, filters, clientFilters, draftFilters, mode]);

    const activeFilterFieldCount = useMemo(
        () => popoverCategories.filter((c) => c.isActive).length,
        [popoverCategories]
    );

    const handleResetFiltersOnly = () => {
        if (mode === 'client') {
            const cleared: Record<string, string> = {};
            filterFields.forEach((f) => {
                cleared[f.key] = f.allValue ?? '';
            });
            setClientFilters(cleared);
            setClientPage(1);
            return;
        }
        const updates: Record<string, undefined> = {};
        filterFields.forEach((f) => {
            updates[f.key] = undefined;
        });
        navigateWithParams(updates, true);
    };

    const handleSortClick = (col: DataTableColumn<T>) => {
        if (!col.sortable) {
            return;
        }
        const targetKey = col.sortKey || col.key;
        let nextSort = targetKey;
        let nextDir: 'asc' | 'desc' = 'asc';

        if (activeSort === targetKey) {
            nextDir = activeDir === 'asc' ? 'desc' : 'asc';
        }

        if (mode === 'client') {
            setClientSort(nextSort);
            setClientDir(nextDir);
            setClientPage(1);
            return;
        }

        navigateWithParams({ [sortParam]: nextSort, [dirParam]: nextDir }, true);
    };

    const handleGroupChange = (groupKey: string) => {
        if (mode === 'client') {
            setClientGroupBy(groupKey);
            setClientPage(1);
            return;
        }
        navigateWithParams({ [groupParam]: groupKey || undefined }, true);
    };

    const handlePerPageChange = (size: number) => {
        if (mode === 'client') {
            setClientPerPage(size);
            setClientPage(1);
            return;
        }
        navigateWithParams({ [perPageParam]: size }, true);
    };

    const handleResetFilters = () => {
        if (onResetAll) {
            onResetAll();
            return;
        }
        if (mode === 'client') {
            setClientSearch('');
            setSearchInput('');
            const cleared: Record<string, string> = {};
            filterFields.forEach((f) => {
                cleared[f.key] = f.allValue ?? '';
            });
            setClientFilters(cleared);
            setClientSort(tableState.sort || '');
            setClientDir(tableState.direction || 'desc');
            setClientGroupBy('');
            setClientPage(1);
            return;
        }

        const updates: Record<string, undefined> = {
            [searchKey]: undefined,
            [sortParam]: undefined,
            [dirParam]: undefined,
            [groupParam]: undefined,
            [perPageParam]: undefined,
        };
        filterFields.forEach((f) => {
            updates[f.key] = undefined;
        });
        setSearchInput('');
        navigateWithParams(updates, true);
    };

    // Active chips summary
    const activeChips = useMemo(() => {
        const chips: { key: string; label: string; value: string; onClear: () => void }[] = [];
        const sVal = mode === 'client' ? clientSearch : String(filters[searchKey] ?? '');
        if (sVal.trim() !== '') {
            chips.push({
                key: searchKey,
                label: 'Search',
                value: sVal,
                onClear: () => {
                    setSearchInput('');
                    if (mode === 'client') {
                        setClientSearch('');
                        setClientPage(1);
                    } else {
                        navigateWithParams({ [searchKey]: undefined }, true);
                    }
                },
            });
        }

        filterFields.forEach((f) => {
            const rawVal = mode === 'client' ? clientFilters[f.key] : filters[f.key];
            const emptyVal = f.allValue ?? '';
            if (rawVal !== undefined && rawVal !== null && String(rawVal) !== '' && String(rawVal) !== emptyVal) {
                const matchedOpt = f.options?.find((o) => String(o.value) === String(rawVal));
                chips.push({
                    key: f.key,
                    label: f.label,
                    value: matchedOpt ? matchedOpt.label : String(rawVal),
                    onClear: () => {
                        if (mode === 'client') {
                            setClientFilters((prev) => ({ ...prev, [f.key]: emptyVal }));
                            setClientPage(1);
                        } else {
                            navigateWithParams({ [f.key]: undefined }, true);
                        }
                    },
                });
            }
        });

        if (activeGroupBy) {
            const matchedGroup = groupOptions.find((g) => g.value === activeGroupBy);
            chips.push({
                key: groupParam,
                label: 'Grouped by',
                value: matchedGroup?.label || activeGroupBy,
                onClear: () => handleGroupChange(''),
            });
        }

        return chips;
    }, [filters, clientSearch, clientFilters, activeGroupBy, mode, filterFields, groupOptions]);

    // Client-side filter + sort + paginate when mode === 'client'
    const processedRows = useMemo(() => {
        if (mode !== 'client') {
            return data;
        }

        let rows = [...data];

        if (clientSearch.trim() !== '') {
            const needle = clientSearch.trim().toLowerCase();
            rows = rows.filter((r) => JSON.stringify(r).toLowerCase().includes(needle));
        }

        filterFields.forEach((f) => {
            const val = clientFilters[f.key];
            const emptyVal = f.allValue ?? '';
            if (val && val !== emptyVal) {
                rows = rows.filter((r: any) => {
                    const candidate = r?.[f.key];
                    return String(candidate ?? '').toLowerCase() === String(val).toLowerCase();
                });
            }
        });

        const groupOpt = groupOptions.find((g) => g.value === activeGroupBy);

        if (groupOpt || activeSort) {
            const sortCol = columns.find((c) => (c.sortKey || c.key) === activeSort);
            rows.sort((a: any, b: any) => {
                if (groupOpt) {
                    const ga = groupOpt.getGroup(a).label.toLowerCase();
                    const gb = groupOpt.getGroup(b).label.toLowerCase();
                    if (ga !== gb) {
                        return ga.localeCompare(gb);
                    }
                }
                if (sortCol) {
                    const va = sortCol.sortAccessor ? sortCol.sortAccessor(a) : a?.[sortCol.sortKey || sortCol.key];
                    const vb = sortCol.sortAccessor ? sortCol.sortAccessor(b) : b?.[sortCol.sortKey || sortCol.key];
                    const na = Number(va);
                    const nb = Number(vb);
                    let cmp = 0;
                    if (va !== '' && vb !== '' && !Number.isNaN(na) && !Number.isNaN(nb)) {
                        cmp = na - nb;
                    } else {
                        cmp = String(va ?? '').localeCompare(String(vb ?? ''));
                    }
                    return activeDir === 'asc' ? cmp : -cmp;
                }
                return 0;
            });
        }

        return rows;
    }, [data, mode, clientSearch, clientFilters, activeGroupBy, activeSort, activeDir, columns, filterFields, groupOptions]);

    const visibleRows = useMemo(() => {
        if (mode !== 'client') {
            return data;
        }
        const start = (clientPage - 1) * activePerPage;
        return processedRows.slice(start, start + activePerPage);
    }, [mode, data, processedRows, clientPage, activePerPage]);

    // Effective pagination (server prop or derived client pagination)
    const effectivePagination: DataTablePagination | null = useMemo(() => {
        if (mode === 'server') {
            return pagination || null;
        }
        const total = processedRows.length;
        const lastPage = Math.max(1, Math.ceil(total / activePerPage));
        const current = Math.min(clientPage, lastPage);
        return {
            current_page: current,
            last_page: lastPage,
            total,
        };
    }, [mode, pagination, processedRows.length, activePerPage, clientPage]);

    const visibleColumns = useMemo(
        () => columns.filter((col) => !hiddenColumns[col.key]),
        [columns, hiddenColumns]
    );

    const activeGroupOption = useMemo(
        () => groupOptions.find((g) => g.value === activeGroupBy) || null,
        [groupOptions, activeGroupBy]
    );

    const groupedRows = useMemo(() => {
        if (!activeGroupOption) {
            return null;
        }
        const buckets: { key: string; label: string; rows: T[] }[] = [];
        const bucketMap = new Map<string, { key: string; label: string; rows: T[] }>();

        visibleRows.forEach((row) => {
            const grp = activeGroupOption.getGroup(row);
            const gKey = grp.key || '__none__';
            let bucket = bucketMap.get(gKey);
            if (!bucket) {
                bucket = { key: gKey, label: grp.label || 'Unassigned / None', rows: [] };
                bucketMap.set(gKey, bucket);
                buckets.push(bucket);
            }
            bucket.rows.push(row);
        });

        return buckets;
    }, [visibleRows, activeGroupOption]);

    const summaryByKey = useMemo(() => {
        const map = new Map<string, DataTableGroupSummary>();
        groupSummaries.forEach((s) => map.set(s.key, s));
        return map;
    }, [groupSummaries]);

    const toggleColumn = (key: string) => {
        setHiddenColumns((prev) => {
            const currentlyHidden = Boolean(prev[key]);
            if (!currentlyHidden && visibleColumns.length <= 1) {
                return prev;
            }
            return { ...prev, [key]: !currentlyHidden };
        });
    };

    const toggleGroupCollapsed = (groupKey: string) => {
        setCollapsedGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
    };

    const expandOrCollapseAllGroups = (collapse: boolean) => {
        if (!groupedRows) {
            return;
        }
        const next: Record<string, boolean> = {};
        groupedRows.forEach((g) => {
            next[g.key] = collapse;
        });
        setCollapsedGroups(next);
    };

    const handlePageUrl = (url: string | null | undefined) => {
        if (!url) {
            return;
        }
        router.get(url, {}, { preserveState: true, preserveScroll: true, replace: true });
    };

    const padCell = compact ? 'py-2.5 px-3.5' : 'py-3.5 px-4';
    const padHead = compact ? 'py-2.5 px-3.5' : 'py-3 px-4';

    const hiddenCount = Object.values(hiddenColumns).filter(Boolean).length;

    return (
        <div className="space-y-4">
            {/* Toolbar Card */}
            {(showSearch || inlineFields.length > 0 || advancedFields.length > 0 || groupOptions.length > 0 || toolbarTopSlot) && (
                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
                    {toolbarTopSlot}

                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                        {/* Search + Inline Filters */}
                        <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2 flex-1">
                            {showSearch && (
                                <div className="relative flex items-center flex-1 min-w-[220px] max-w-sm">
                                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
                                    <input
                                        type="text"
                                        placeholder={searchPlaceholder}
                                        value={searchInput}
                                        onChange={(e) => {
                                            setSearchInput(e.target.value);
                                            if (mode === 'client') {
                                                setClientSearch(e.target.value);
                                                setClientPage(1);
                                            }
                                        }}
                                        className={`w-full pl-8 ${
                                            mode === 'server' ? 'pr-16' : 'pr-8'
                                        } py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition`}
                                    />
                                    {searchInput && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSearchInput('');
                                                if (mode === 'client') {
                                                    setClientSearch('');
                                                    setClientPage(1);
                                                } else {
                                                    navigateWithParams({ [searchKey]: undefined }, true);
                                                }
                                            }}
                                            className={`absolute ${
                                                mode === 'server' ? 'right-12' : 'right-2.5'
                                            } text-slate-400 hover:text-slate-600 cursor-pointer`}
                                            title="Clear search"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                    {mode === 'server' && (
                                        <button
                                            type="submit"
                                            className="absolute right-1 px-2.5 py-1 rounded-lg bg-[#0b1727] hover:bg-slate-800 text-amber-400 text-[11px] font-bold transition cursor-pointer"
                                        >
                                            Find
                                        </button>
                                    )}
                                </div>
                            )}

                            {filterFields.length > 0 && (
                                <FilterPopover
                                    label="Filters"
                                    categories={popoverCategories}
                                    activeCount={activeFilterFieldCount}
                                    onResetAll={handleResetFiltersOnly}
                                    align="left"
                                />
                            )}
                        </form>

                        {/* Right Controls: Group By, Columns, Per Page */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {groupOptions.length > 0 && (
                                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5">
                                    <Layers className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                    <span className="text-xs font-semibold text-slate-500">Group:</span>
                                    <select
                                        aria-label="Group rows by"
                                        value={activeGroupBy}
                                        onChange={(e) => handleGroupChange(e.target.value)}
                                        className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none pr-1 cursor-pointer"
                                    >
                                        <option value="">None (Flat)</option>
                                        {groupOptions.map((g) => (
                                            <option key={g.value} value={g.value}>
                                                {g.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {/* Column Visibility Popover */}
                            <div className="relative" ref={columnsMenuRef}>
                                <button
                                    type="button"
                                    onClick={() => setShowColumnsMenu((v) => !v)}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                                        hiddenCount > 0
                                            ? 'bg-amber-50 border-amber-300 text-amber-900'
                                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                                    }`}
                                    title="Show or hide table columns"
                                >
                                    <Columns3 className="w-3.5 h-3.5" />
                                    <span>Columns</span>
                                    {hiddenCount > 0 && (
                                        <span className="px-1.5 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[10px] font-bold">
                                            -{hiddenCount}
                                        </span>
                                    )}
                                </button>

                                {showColumnsMenu && (
                                    <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-slate-200 shadow-xl p-3 z-30 space-y-2">
                                        <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                                            <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                                                Visible Columns
                                            </span>
                                            {hiddenCount > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setHiddenColumns({})}
                                                    className="text-[11px] font-semibold text-amber-700 hover:text-amber-900 cursor-pointer"
                                                >
                                                    Reset
                                                </button>
                                            )}
                                        </div>
                                        <div className="space-y-1 max-h-60 overflow-y-auto">
                                            {columns
                                                .filter((col) => col.hideable !== false)
                                                .map((col) => {
                                                    const isVisible = !hiddenColumns[col.key];
                                                    return (
                                                        <label
                                                            key={col.key}
                                                            className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-slate-50 cursor-pointer text-xs text-slate-700"
                                                        >
                                                            <input
                                                                type="checkbox"
                                                                checked={isVisible}
                                                                onChange={() => toggleColumn(col.key)}
                                                                className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                                                            />
                                                            <span className="truncate">{col.label}</span>
                                                        </label>
                                                    );
                                                })}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Per Page Selector */}
                            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5">
                                <span className="text-xs font-semibold text-slate-500">Rows:</span>
                                <select
                                    aria-label="Rows per page"
                                    value={activePerPage}
                                    onChange={(e) => handlePerPageChange(Number(e.target.value))}
                                    className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
                                >
                                    {perPageOptions.map((n) => (
                                        <option key={n} value={n}>
                                            {n}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Active Filter Chips */}
                    {activeChips.length > 0 && (
                        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                                Active:
                            </span>
                            {activeChips.map((chip) => (
                                <button
                                    key={chip.key}
                                    type="button"
                                    onClick={chip.onClear}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 transition cursor-pointer"
                                >
                                    <span className="text-amber-700 font-normal">{chip.label}:</span>
                                    <span>{chip.value}</span>
                                    <X className="w-3 h-3 text-amber-700" />
                                </button>
                            ))}

                            <button
                                type="button"
                                onClick={handleResetFilters}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer ml-auto"
                            >
                                <RotateCcw className="w-3 h-3" />
                                <span>Reset all</span>
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* Full-Dataset Group Summary Strip (when grouped & server summaries exist) */}
            {activeGroupBy && groupSummaries.length > 0 && (
                <div className="bg-amber-50/60 border border-amber-200/90 rounded-2xl px-4 py-3 shadow-2xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={() => setShowGroupSummaryBar((v) => !v)}
                            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-950 cursor-pointer"
                        >
                            {showGroupSummaryBar ? (
                                <ChevronDown className="w-3.5 h-3.5 text-amber-700" />
                            ) : (
                                <ChevronRight className="w-3.5 h-3.5 text-amber-700" />
                            )}
                            <span>
                                Full-Dataset Group Summary ({groupSummaries.length}{' '}
                                {groupSummaries.length === 1 ? 'group' : 'groups'})
                            </span>
                        </button>

                        {groupedRows && groupedRows.length > 0 && (
                            <div className="flex items-center gap-2 text-xs">
                                <button
                                    type="button"
                                    onClick={() => expandOrCollapseAllGroups(false)}
                                    className="font-semibold text-amber-900 hover:underline cursor-pointer"
                                >
                                    Expand all
                                </button>
                                <span className="text-amber-300">|</span>
                                <button
                                    type="button"
                                    onClick={() => expandOrCollapseAllGroups(true)}
                                    className="font-semibold text-amber-900 hover:underline cursor-pointer"
                                >
                                    Collapse all
                                </button>
                            </div>
                        )}
                    </div>

                    {showGroupSummaryBar && (
                        <div className="flex flex-wrap gap-2">
                            {groupSummaries.map((summary) => (
                                <div
                                    key={summary.key}
                                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-xs shadow-2xs"
                                >
                                    <span className="font-bold text-slate-900">{summary.label}</span>
                                    <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-mono font-bold text-[11px]">
                                        {summary.count}
                                    </span>
                                    {renderGroupMetrics && (
                                        <span className="text-[11px] text-slate-600">
                                            {renderGroupMetrics(summary, [], summary.key)}
                                        </span>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Main Data Table Card */}
            <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
                {(title || headerRight || activeGroupBy) && (
                    <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/80">
                        <div>
                            {title && (
                                <div className="flex items-center gap-2 text-slate-800 text-xs sm:text-sm font-bold uppercase tracking-wide">
                                    {title}
                                </div>
                            )}
                            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
                        </div>

                        <div className="flex items-center gap-3">
                            {effectivePagination && (
                                <span className="text-xs text-slate-600 font-semibold font-mono">
                                    Total: {effectivePagination.total.toLocaleString()} {itemLabel}
                                </span>
                            )}
                            {headerRight}
                        </div>
                    </div>
                )}

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50/90 border-b border-slate-200 text-[11px] uppercase tracking-wider font-bold text-slate-500">
                            <tr>
                                {visibleColumns.map((col) => {
                                    const colSortKey = col.sortKey || col.key;
                                    const isSorted = activeSort === colSortKey;
                                    const alignClass =
                                        col.align === 'right'
                                            ? 'text-right justify-end'
                                            : col.align === 'center'
                                            ? 'text-center justify-center'
                                            : 'text-left justify-start';

                                    return (
                                        <th
                                            key={col.key}
                                            className={`${padHead} whitespace-nowrap ${
                                                col.align === 'right'
                                                    ? 'text-right'
                                                    : col.align === 'center'
                                                    ? 'text-center'
                                                    : 'text-left'
                                            } ${col.headerClassName || ''}`}
                                        >
                                            {col.sortable ? (
                                                <button
                                                    type="button"
                                                    onClick={() => handleSortClick(col)}
                                                    className={`inline-flex items-center gap-1.5 font-bold uppercase tracking-wider cursor-pointer transition hover:text-slate-900 ${alignClass} ${
                                                        isSorted ? 'text-amber-700' : 'text-slate-600'
                                                    }`}
                                                >
                                                    <span>{col.label}</span>
                                                    {isSorted ? (
                                                        activeDir === 'asc' ? (
                                                            <ArrowUp className="w-3.5 h-3.5 text-amber-600" />
                                                        ) : (
                                                            <ArrowDown className="w-3.5 h-3.5 text-amber-600" />
                                                        )
                                                    ) : (
                                                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                                                    )}
                                                </button>
                                            ) : (
                                                <span>{col.label}</span>
                                            )}
                                        </th>
                                    );
                                })}
                            </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100 text-slate-800">
                            {visibleRows.length === 0 ? (
                                <tr>
                                    <td colSpan={Math.max(1, visibleColumns.length)} className="px-5 py-12 text-center text-slate-500">
                                        {emptyIcon && <div className="mb-2 flex justify-center">{emptyIcon}</div>}
                                        <p className="font-semibold text-slate-700 text-sm">{emptyTitle}</p>
                                        <p className="text-xs text-slate-400 mt-1">{emptyDescription}</p>
                                        {emptyAction && <div className="mt-4">{emptyAction}</div>}
                                    </td>
                                </tr>
                            ) : groupedRows ? (
                                groupedRows.map((group) => {
                                    const isCollapsed = Boolean(collapsedGroups[group.key]);
                                    const summary = summaryByKey.get(group.key);
                                    return (
                                        <React.Fragment key={`grp-${group.key}`}>
                                            <tr className="bg-slate-50/95 border-y border-slate-200/80">
                                                <td colSpan={Math.max(1, visibleColumns.length)} className="px-4 py-2.5">
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleGroupCollapsed(group.key)}
                                                            className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 hover:text-amber-800 cursor-pointer"
                                                        >
                                                            {isCollapsed ? (
                                                                <ChevronRight className="w-4 h-4 text-amber-600" />
                                                            ) : (
                                                                <ChevronDown className="w-4 h-4 text-amber-600" />
                                                            )}
                                                            <span>{group.label}</span>
                                                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-mono">
                                                                {group.rows.length} on page
                                                                {summary && summary.count > group.rows.length
                                                                    ? ` · ${summary.count} total`
                                                                    : ''}
                                                            </span>
                                                        </button>

                                                        {renderGroupMetrics && (
                                                            <div className="text-xs font-semibold text-slate-700">
                                                                {renderGroupMetrics(summary, group.rows, group.key)}
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>

                                            {!isCollapsed &&
                                                group.rows.map((row) => (
                                                    <tr
                                                        key={rowKey(row)}
                                                        className={`hover:bg-amber-50/20 transition-colors ${
                                                            rowClassName ? rowClassName(row) : ''
                                                        }`}
                                                    >
                                                        {visibleColumns.map((col) => (
                                                            <td
                                                                key={col.key}
                                                                className={`${padCell} ${
                                                                    col.align === 'right'
                                                                        ? 'text-right'
                                                                        : col.align === 'center'
                                                                        ? 'text-center'
                                                                        : 'text-left'
                                                                } ${col.cellClassName || ''}`}
                                                            >
                                                                {col.render(row)}
                                                            </td>
                                                        ))}
                                                    </tr>
                                                ))}
                                        </React.Fragment>
                                    );
                                })
                            ) : (
                                visibleRows.map((row) => (
                                    <tr
                                        key={rowKey(row)}
                                        className={`hover:bg-amber-50/20 transition-colors ${
                                            rowClassName ? rowClassName(row) : ''
                                        }`}
                                    >
                                        {visibleColumns.map((col) => (
                                            <td
                                                key={col.key}
                                                className={`${padCell} ${
                                                    col.align === 'right'
                                                        ? 'text-right'
                                                        : col.align === 'center'
                                                        ? 'text-center'
                                                        : 'text-left'
                                                } ${col.cellClassName || ''}`}
                                            >
                                                {col.render(row)}
                                            </td>
                                        ))}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Footer */}
                {effectivePagination && effectivePagination.last_page > 1 && (
                    <div className="px-5 py-3.5 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50/50 text-xs text-slate-600">
                        <div>
                            Showing page <span className="font-bold text-slate-900">{effectivePagination.current_page}</span> of{' '}
                            <span className="font-bold text-slate-900">{effectivePagination.last_page}</span> (
                            <span className="font-bold text-slate-900">{effectivePagination.total.toLocaleString()}</span> {itemLabel})
                        </div>

                        {mode === 'server' ? (
                            effectivePagination.links && effectivePagination.links.length > 3 ? (
                                <div className="flex flex-wrap gap-1">
                                    {effectivePagination.links.map((link, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            disabled={!link.url}
                                            onClick={() => handlePageUrl(link.url)}
                                            dangerouslySetInnerHTML={{ __html: link.label }}
                                            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                                                link.active
                                                    ? 'bg-[#0b1727] text-amber-400 border-[#0b1727]'
                                                    : link.url
                                                    ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                                    : 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed'
                                            }`}
                                        />
                                    ))}
                                </div>
                            ) : (
                                <div className="flex gap-2">
                                    {effectivePagination.prev_page_url && (
                                        <button
                                            type="button"
                                            onClick={() => handlePageUrl(effectivePagination.prev_page_url)}
                                            className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-semibold text-slate-700 cursor-pointer"
                                        >
                                            ← Previous
                                        </button>
                                    )}
                                    {effectivePagination.next_page_url && (
                                        <button
                                            type="button"
                                            onClick={() => handlePageUrl(effectivePagination.next_page_url)}
                                            className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-semibold text-slate-700 cursor-pointer"
                                        >
                                            Next →
                                        </button>
                                    )}
                                </div>
                            )
                        ) : (
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    disabled={effectivePagination.current_page <= 1}
                                    onClick={() => setClientPage((p) => Math.max(1, p - 1))}
                                    className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
                                >
                                    ← Previous
                                </button>
                                <button
                                    type="button"
                                    disabled={effectivePagination.current_page >= effectivePagination.last_page}
                                    onClick={() => setClientPage((p) => Math.min(effectivePagination.last_page, p + 1))}
                                    className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
                                >
                                    Next →
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
