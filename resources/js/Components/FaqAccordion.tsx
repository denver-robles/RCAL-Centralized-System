import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface FaqItem {
    question: string;
    answer: string;
    citation?: string;
}

interface FaqAccordionProps {
    items: FaqItem[];
    className?: string;
}

export const FaqAccordion: React.FC<FaqAccordionProps> = ({ items, className = '' }) => {
    const [openIndex, setOpenIndex] = useState<number | null>(null);

    const toggle = (idx: number) => {
        setOpenIndex(openIndex === idx ? null : idx);
    };

    return (
        <div className={`space-y-3 ${className}`}>
            {items.map((item, idx) => {
                const isOpen = openIndex === idx;
                return (
                    <div
                        key={idx}
                        className={`rounded-2xl border overflow-hidden transition-all duration-300 ${
                            isOpen
                                ? 'border-amber-400/80 bg-white shadow-md shadow-amber-500/5'
                                : 'border-slate-200/90 bg-white/80 hover:bg-white hover:border-amber-300'
                        }`}
                    >
                        <button
                            type="button"
                            onClick={() => toggle(idx)}
                            className="w-full py-4 sm:py-5 px-5 sm:px-6 text-left flex items-center justify-between gap-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                            aria-expanded={isOpen}
                        >
                            <div className="flex items-center gap-3.5 pr-2">
                                <span
                                    className={`text-xs sm:text-sm font-mono font-bold px-2.5 py-0.5 rounded-md transition-colors ${
                                        isOpen
                                            ? 'bg-[#0b1727] text-amber-400'
                                            : 'bg-slate-100 text-slate-600'
                                    }`}
                                >
                                    0{idx + 1}
                                </span>
                                <span className="font-semibold text-[#0b1727] text-base sm:text-lg">
                                    {item.question}
                                </span>
                            </div>
                            <ChevronDown
                                className={`w-5 h-5 shrink-0 transition-transform duration-300 ease-in-out ${
                                    isOpen ? 'rotate-180 text-amber-600' : 'text-slate-400'
                                }`}
                            />
                        </button>

                        <div
                            className="grid transition-[grid-template-rows] duration-300 ease-in-out"
                            style={{
                                gridTemplateRows: isOpen ? '1fr' : '0fr',
                            }}
                        >
                            <div className="overflow-hidden">
                                <div className="px-5 sm:px-6 pb-5 pt-3.5 text-base text-slate-700 leading-relaxed border-t border-slate-100">
                                    <p>{item.answer}</p>
                                    {item.citation && (
                                        <div className="mt-3.5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-mono text-[#0b1727] bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
                                            <span className="text-amber-700 font-semibold">Source:</span>
                                            <span>{item.citation}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export default FaqAccordion;
