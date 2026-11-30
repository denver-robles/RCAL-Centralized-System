import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight, ListFilter, RotateCcw } from 'lucide-react';

export interface FilterPopoverOption {
    value: string;
    label: string;
    count?: number;
}

export interface FilterPopoverOptionGroup {
    key: string;
    label: string;
    defaultOpen?: boolean;
    options: FilterPopoverOption[];
}

export interface FilterPopoverCategory {
    key: string;
    label: string;
    icon?: React.ReactNode;
    isActive: boolean;
    type: 'options' | 'grouped-options' | 'custom';
    allLabel?: string;
    allCount?: number;
    value?: string;
    options?: FilterPopoverOption[];
    groups?: FilterPopoverOptionGroup[];
    onSelectOption?: (value: string) => void;
    renderCustom?: (closePopover: () => void) => React.ReactNode;
}

interface FilterPopoverProps {
    label?: string;
    categories: FilterPopoverCategory[];
    activeCount: number;
    onResetAll?: () => void;
    onApply?: () => void;
    onCancel?: () => void;
    applyLabel?: string;
    align?: 'left' | 'right';
}

export default function FilterPopover({
    label = 'Filters',
    categories,
    activeCount,
    onResetAll,
    onApply,
    onCancel,
    applyLabel = 'Apply Filters',
    align = 'left',
}: FilterPopoverProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [activeCategoryKey, setActiveCategoryKey] = useState<string>(categories[0]?.key || '');
    const [collapsedOptionGroups, setCollapsedOptionGroups] = useState<Record<string, boolean>>({});
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!categories.some((c) => c.key === activeCategoryKey) && categories[0]) {
            setActiveCategoryKey(categories[0].key);
        }
    }, [categories, activeCategoryKey]);

    useEffect(() => {
        const handleOutsideClick = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setIsOpen((open) => {
                    if (open) {
                        onCancel?.();
                    }
                    return false;
                });
            }
        };
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsOpen((open) => {
                    if (open) {
                        onCancel?.();
                    }
                    return false;
                });
            }
        };
        document.addEventListener('mousedown', handleOutsideClick);
        window.addEventListener('keydown', handleEsc);
        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
            window.removeEventListener('keydown', handleEsc);
        };
    }, [onCancel]);

    const activeCategory = useMemo(
        () => categories.find((c) => c.key === activeCategoryKey) || categories[0] || null,
        [categories, activeCategoryKey]
    );

    const toggleOptionGroup = (groupKey: string) => {
        setCollapsedOptionGroups((prev) => ({
            ...prev,
            [groupKey]: !prev[groupKey],
        }));
    };

    const renderCheckboxRow = (
        optLabel: string,
        checked: boolean,
        onClick: () => void,
        count?: number,
        indent = false
    ) => (
        <button
            type="button"
            onClick={onClick}
            className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition cursor-pointer ${
                indent ? 'pl-3' : ''
            } ${checked ? 'bg-sky-50/70 text-slate-900 font-semibold' : 'text-slate-700 hover:bg-slate-50'}`}
        >
            <span className="flex items-center gap-2.5 min-w-0">
                <span
                    className={`w-4 h-4 rounded-[5px] flex items-center justify-center shrink-0 transition border ${
                        checked
                            ? 'bg-sky-600 border-sky-600 text-white'
                            : 'bg-white border-slate-300 text-transparent'
                    }`}
                >
                    <Check className="w-3 h-3 stroke-[3]" />
                </span>
                <span className="truncate">{optLabel}</span>
            </span>
            {count !== undefined && (
                <span className="text-[11px] font-mono text-slate-400 shrink-0">{count}</span>
            )}
        </button>
    );

    return (
        <div className="relative inline-block" ref={containerRef}>
            {/* Trigger Pill matching reference screenshot */}
            <button
                type="button"
                onClick={() => setIsOpen((v) => !v)}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer shadow-2xs ${
                    isOpen
                        ? 'bg-white border-sky-400 ring-2 ring-sky-200/80 text-slate-900'
                        : activeCount > 0
                        ? 'bg-white border-sky-300 text-slate-900 hover:border-sky-400'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
            >
                <ListFilter className="w-3.5 h-3.5 text-slate-600" />
                <span>{label}</span>
                {activeCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-sky-100 text-sky-700 font-bold text-[11px] leading-none">
                        {activeCount}
                    </span>
                )}
            </button>

            {/* Two-Pane Floating Popover */}
            {isOpen && activeCategory && (
                <div
                    className={`absolute ${
                        align === 'right' ? 'right-0' : 'left-0'
                    } mt-2 z-50 w-[min(92vw,560px)] bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col`}
                >
                    <div className="flex flex-col sm:flex-row min-h-[260px] max-h-[380px]">
                        {/* Left Rail: Filter Categories */}
                        <div className="sm:w-48 shrink-0 border-b sm:border-b-0 sm:border-r border-slate-100 p-2 bg-slate-50/40 overflow-y-auto space-y-0.5">
                            {categories.map((cat) => {
                                const isSelected = cat.key === activeCategory.key;
                                return (
                                    <button
                                        key={cat.key}
                                        type="button"
                                        onClick={() => setActiveCategoryKey(cat.key)}
                                        onMouseEnter={() => setActiveCategoryKey(cat.key)}
                                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs transition cursor-pointer ${
                                            isSelected
                                                ? 'bg-slate-100 text-slate-900 font-semibold'
                                                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
                                        }`}
                                    >
                                        <span className="flex items-center gap-2 min-w-0">
                                            {cat.isActive ? (
                                                <Check className="w-3.5 h-3.5 text-sky-600 shrink-0 stroke-[2.5]" />
                                            ) : (
                                                <span className="w-3.5 h-3.5 flex items-center justify-center text-slate-400 shrink-0">
                                                    {cat.icon}
                                                </span>
                                            )}
                                            <span className="truncate">{cat.label}</span>
                                        </span>
                                        {isSelected && <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                                    </button>
                                );
                            })}
                        </div>

                        {/* Right Panel: Selected Category Options / Inputs */}
                        <div className="flex-1 p-3 overflow-y-auto space-y-2 bg-white">
                            {activeCategory.type === 'options' && (
                                <div className="space-y-1">
                                    {activeCategory.allLabel &&
                                        renderCheckboxRow(
                                            activeCategory.allLabel,
                                            !activeCategory.value || activeCategory.value === '' || activeCategory.value === 'all',
                                            () => activeCategory.onSelectOption?.(''),
                                            activeCategory.allCount
                                        )}

                                    <div className="border-t border-slate-100 my-1.5" />

                                    {(activeCategory.options || []).map((opt) => {
                                        const isChecked = String(activeCategory.value ?? '') === String(opt.value);
                                        return (
                                            <div key={opt.value}>
                                                {renderCheckboxRow(
                                                    opt.label,
                                                    isChecked,
                                                    () => activeCategory.onSelectOption?.(isChecked ? '' : opt.value),
                                                    opt.count
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {activeCategory.type === 'grouped-options' && (
                                <div className="space-y-2">
                                    {activeCategory.allLabel &&
                                        renderCheckboxRow(
                                            activeCategory.allLabel,
                                            !activeCategory.value || activeCategory.value === '' || activeCategory.value === 'all',
                                            () => activeCategory.onSelectOption?.(''),
                                            activeCategory.allCount
                                        )}

                                    {(activeCategory.groups || []).map((grp) => {
                                        const isCollapsed = collapsedOptionGroups[grp.key] ?? (grp.defaultOpen === false);
                                        const groupHasChecked = grp.options.some(
                                            (o) => String(activeCategory.value ?? '') === String(o.value)
                                        );
                                        return (
                                            <div
                                                key={grp.key}
                                                className="rounded-xl border border-slate-100 bg-slate-50/70 p-2 space-y-1"
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => toggleOptionGroup(grp.key)}
                                                    className="w-full flex items-center justify-between gap-2 px-1 py-0.5 text-left cursor-pointer"
                                                >
                                                    <span className="flex items-center gap-2 min-w-0">
                                                        <span
                                                            className={`w-4 h-4 rounded-[5px] flex items-center justify-center shrink-0 border ${
                                                                groupHasChecked
                                                                    ? 'bg-sky-100 border-sky-400 text-sky-700'
                                                                    : 'bg-white border-slate-300 text-transparent'
                                                            }`}
                                                        >
                                                            <Check className="w-3 h-3 stroke-[3]" />
                                                        </span>
                                                        <span className="text-xs font-bold text-slate-900 truncate">
                                                            {grp.label}
                                                        </span>
                                                        <span className="text-[11px] text-slate-400 font-mono">
                                                            {grp.options.length}
                                                        </span>
                                                    </span>
                                                    <ChevronDown
                                                        className={`w-3.5 h-3.5 text-slate-500 transition-transform ${
                                                            isCollapsed ? '-rotate-90' : ''
                                                        }`}
                                                    />
                                                </button>

                                                {!isCollapsed && (
                                                    <div className="pl-2 pt-1 space-y-0.5">
                                                        {grp.options.map((opt) => {
                                                            const isChecked =
                                                                String(activeCategory.value ?? '') === String(opt.value);
                                                            return (
                                                                <div key={opt.value}>
                                                                    {renderCheckboxRow(
                                                                        opt.label,
                                                                        isChecked,
                                                                        () =>
                                                                            activeCategory.onSelectOption?.(
                                                                                isChecked ? '' : opt.value
                                                                            ),
                                                                        opt.count,
                                                                        true
                                                                    )}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {activeCategory.type === 'custom' && activeCategory.renderCustom?.(() => setIsOpen(false))}
                        </div>
                    </div>

                    {/* Footer */}
                    {(onResetAll || activeCount > 0 || onApply) && (
                        <div className="border-t border-slate-100 bg-slate-50/60 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                            {onResetAll && activeCount > 0 ? (
                                <button
                                    type="button"
                                    onClick={() => {
                                        onResetAll();
                                        setIsOpen(false);
                                    }}
                                    className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 font-semibold cursor-pointer"
                                >
                                    <RotateCcw className="w-3 h-3" />
                                    <span>Clear all filters</span>
                                </button>
                            ) : (
                                <span className="text-[11px] text-slate-400">Select a filter category on the left</span>
                            )}
                            {onApply ? (
                                <button
                                    type="button"
                                    onClick={() => {
                                        onApply();
                                        setIsOpen(false);
                                    }}
                                    className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-2xs cursor-pointer transition"
                                >
                                    {applyLabel}
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => setIsOpen(false)}
                                    className="px-3 py-1 rounded-lg bg-[#0b1727] text-amber-400 font-bold text-[11px] cursor-pointer hover:bg-slate-800 transition"
                                >
                                    Done
                                </button>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
