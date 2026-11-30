import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreVertical } from 'lucide-react';

export interface TableRowOverflowItem {
    key: string;
    label: string;
    icon?: React.ReactNode;
    onClick: () => void;
    tone?: 'default' | 'danger' | 'warning';
}

interface TableRowActionsProps {
    children: React.ReactNode;
    overflowItems?: TableRowOverflowItem[];
    overflowLabel?: string;
}

export default function TableRowActions({
    children,
    overflowItems = [],
    overflowLabel = 'More actions',
}: TableRowActionsProps) {
    const [open, setOpen] = useState(false);
    const [menuPos, setMenuPos] = useState<{ top: number; left: number; openUp: boolean }>({
        top: 0,
        left: 0,
        openUp: false,
    });
    const buttonRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    const updatePosition = () => {
        if (!buttonRef.current) return;
        const rect = buttonRef.current.getBoundingClientRect();
        const menuWidth = 184;
        const estimatedHeight = Math.max(44, overflowItems.length * 36 + 12);
        const spaceBelow = window.innerHeight - rect.bottom;
        const openUp = spaceBelow < estimatedHeight + 16 && rect.top > estimatedHeight + 16;

        setMenuPos({
            top: openUp ? rect.top - 6 : rect.bottom + 6,
            left: Math.max(8, Math.min(window.innerWidth - menuWidth - 8, rect.right - menuWidth)),
            openUp,
        });
    };

    useEffect(() => {
        if (!open) return;

        updatePosition();

        const handleOutside = (e: MouseEvent) => {
            const target = e.target as Node;
            if (
                buttonRef.current?.contains(target) ||
                menuRef.current?.contains(target)
            ) {
                return;
            }
            setOpen(false);
        };

        const handleScrollOrResize = () => setOpen(false);

        document.addEventListener('mousedown', handleOutside);
        window.addEventListener('scroll', handleScrollOrResize, true);
        window.addEventListener('resize', handleScrollOrResize);
        return () => {
            document.removeEventListener('mousedown', handleOutside);
            window.removeEventListener('scroll', handleScrollOrResize, true);
            window.removeEventListener('resize', handleScrollOrResize);
        };
    }, [open, overflowItems.length]);

    return (
        <div className="inline-flex items-center justify-end gap-2 whitespace-nowrap">
            {children}

            {overflowItems.length > 0 && (
                <>
                    <button
                        ref={buttonRef}
                        type="button"
                        onClick={() => setOpen((v) => !v)}
                        aria-haspopup="menu"
                        aria-expanded={open}
                        aria-label={overflowLabel}
                        title={overflowLabel}
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border transition-colors cursor-pointer ${
                            open
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                    >
                        <MoreVertical className="w-3.5 h-3.5" />
                    </button>

                    {open &&
                        typeof document !== 'undefined' &&
                        createPortal(
                            <div
                                ref={menuRef}
                                role="menu"
                                style={{
                                    position: 'fixed',
                                    top: menuPos.top,
                                    left: menuPos.left,
                                    width: '184px',
                                    transform: menuPos.openUp ? 'translateY(-100%)' : undefined,
                                }}
                                className="z-[9999] bg-white border border-slate-200 rounded-xl shadow-xl py-1.5 animate-auth-step"
                            >
                                {overflowItems.map((item) => {
                                    const toneClass =
                                        item.tone === 'danger'
                                            ? 'text-rose-600 hover:bg-rose-50'
                                            : item.tone === 'warning'
                                            ? 'text-amber-800 hover:bg-amber-50'
                                            : 'text-slate-700 hover:bg-slate-50';

                                    return (
                                        <button
                                            key={item.key}
                                            type="button"
                                            role="menuitem"
                                            onClick={() => {
                                                setOpen(false);
                                                item.onClick();
                                            }}
                                            className={`w-full px-3 py-2 text-left text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${toneClass}`}
                                        >
                                            {item.icon && <span className="shrink-0">{item.icon}</span>}
                                            <span className="truncate">{item.label}</span>
                                        </button>
                                    );
                                })}
                            </div>,
                            document.body
                        )}
                </>
            )}
        </div>
    );
}
