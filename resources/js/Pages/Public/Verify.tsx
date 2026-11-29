import React from 'react';
import { Head, Link } from '@inertiajs/react';
import {
    ShieldCheck,
    AlertCircle,
    Church,
    CheckCircle2,
    Calendar,
    BookOpen,
    FileCheck,
    ArrowLeft,
    ExternalLink,
} from 'lucide-react';

interface CertificateDetails {
    valid: boolean;
    certificate_number: string;
    sacrament: string;
    recipient_name: string;
    parish: string;
    event_date: string;
    citation: string;
    issued_at: string;
}

interface Props {
    valid: boolean;
    certificate?: CertificateDetails | null;
    token: string;
}

export default function Verify({ valid, certificate, token }: Props) {
    return (
        <div className="min-h-screen bg-[#fcfaf5] flex flex-col font-sans selection:bg-amber-400 selection:text-slate-950">
            <Head title="Official Certificate Verification — Roman Catholic Archdiocese of Lipa" />

            {/* Top Deep Navy Editorial Bar */}
            <header className="h-16 sm:h-20 bg-[#0b1727] border-b-2 border-amber-500 px-4 sm:px-8 flex items-center justify-between z-30 shrink-0 shadow-md">
                <div className="flex items-center gap-3">
                    <img
                        src="/images/logo.png"
                        alt="Archdiocese of Lipa Logo"
                        className="w-10 h-10 object-contain rounded-full border border-amber-400/60 shadow-xs"
                    />
                    <div>
                        <span className="block text-[11px] font-bold tracking-[0.16em] uppercase text-amber-400 leading-tight">
                            Archdiocese of Lipa
                        </span>
                        <h2 className="text-white font-serif font-bold text-sm sm:text-base tracking-tight leading-tight">
                            Canonical Verification Registry
                        </h2>
                    </div>
                </div>

                <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/15 hover:border-amber-400/50 bg-white/5 hover:bg-white/10 text-slate-100 text-xs sm:text-sm font-medium transition shadow-xs"
                >
                    <ArrowLeft className="w-4 h-4 text-amber-400" />
                    <span>Return to Home</span>
                </Link>
            </header>

            {/* Main Editorial Stage */}
            <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
                <div className="w-full max-w-xl bg-white rounded-3xl shadow-xl shadow-slate-900/[0.06] border border-slate-200/90 overflow-hidden animate-auth-form">
                    {/* Header Banner */}
                    <div className={`p-7 sm:p-9 text-center border-b ${valid ? 'bg-[#0b1727] text-white border-amber-500 border-b-2' : 'bg-rose-950 text-white border-rose-500 border-b-2'}`}>
                        {valid ? (
                            <>
                                <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 flex items-center justify-center mx-auto mb-4 shadow-inner animate-auth-step">
                                    <ShieldCheck className="w-9 h-9" />
                                </div>
                                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 font-bold text-xs uppercase tracking-wider mb-3">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                                    Authentic Canonical Record
                                </span>
                                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-white">
                                    Official Certificate Verified
                                </h1>
                                <div className="w-10 h-[3px] bg-amber-400 rounded-full mx-auto mt-3 animate-auth-bar" />
                                <p className="text-slate-300 text-sm mt-3 max-w-md mx-auto leading-relaxed">
                                    This document is officially registered with the Roman Catholic Archdiocese of Lipa Chancery Curia and conforms with Canon 535.
                                </p>
                            </>
                        ) : (
                            <>
                                <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-400/40 text-rose-300 flex items-center justify-center mx-auto mb-4 shadow-inner animate-auth-step">
                                    <AlertCircle className="w-9 h-9" />
                                </div>
                                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-rose-500/20 border border-rose-400/30 text-rose-200 font-bold text-xs uppercase tracking-wider mb-3">
                                    Verification Failed
                                </span>
                                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-white">
                                    Unrecognized Certificate Token
                                </h1>
                                <div className="w-10 h-[3px] bg-rose-400 rounded-full mx-auto mt-3 animate-auth-bar" />
                                <p className="text-rose-100/90 text-sm mt-3 max-w-md mx-auto leading-relaxed">
                                    No issued archival record matches the provided cryptographic token. Please check the QR code or verify directly with the parish of origin.
                                </p>
                            </>
                        )}
                    </div>

                    {/* Certificate Details */}
                    {valid && certificate && (
                        <div className="p-6 sm:p-8 space-y-4 bg-[#fcfaf5]/60">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="p-4 bg-white border border-slate-200/90 rounded-2xl shadow-2xs">
                                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                                        Certificate Number
                                    </span>
                                    <span className="font-mono font-bold text-[#0b1727] text-sm">
                                        {certificate.certificate_number}
                                    </span>
                                </div>

                                <div className="p-4 bg-white border border-slate-200/90 rounded-2xl shadow-2xs">
                                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                                        Sacrament Type
                                    </span>
                                    <span className="font-semibold text-[#0b1727] text-sm capitalize">
                                        {certificate.sacrament}
                                    </span>
                                </div>

                                <div className="p-4 bg-white border border-slate-200/90 rounded-2xl shadow-2xs sm:col-span-2">
                                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                                        Recipient Name (RA 10173 Protected)
                                    </span>
                                    <span className="font-serif font-bold text-[#0b1727] text-lg">
                                        {certificate.recipient_name}
                                    </span>
                                </div>

                                <div className="p-4 bg-white border border-slate-200/90 rounded-2xl shadow-2xs">
                                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                                        Originating Parish
                                    </span>
                                    <span className="font-medium text-[#0b1727] text-sm">
                                        {certificate.parish}
                                    </span>
                                </div>

                                <div className="p-4 bg-white border border-slate-200/90 rounded-2xl shadow-2xs">
                                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                                        Sacrament Date
                                    </span>
                                    <span className="font-medium text-[#0b1727] text-sm">
                                        {certificate.event_date || 'N/A'}
                                    </span>
                                </div>

                                <div className="p-4 bg-white border border-slate-200/90 rounded-2xl shadow-2xs sm:col-span-2">
                                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                                        Canonical Citation Handle
                                    </span>
                                    <span className="font-mono font-semibold text-[#0b1727] text-sm">
                                        {certificate.citation}
                                    </span>
                                </div>
                            </div>

                            {/* Cryptographic Token Details */}
                            <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 font-mono">
                                <span className="truncate max-w-[300px]">Token: {token}</span>
                                <span>{certificate.issued_at ? new Date(certificate.issued_at).toLocaleDateString() : ''}</span>
                            </div>
                        </div>
                    )}

                    {/* Footer */}
                    <div className="p-4 bg-white border-t border-slate-200/80 text-center">
                        <p className="text-xs text-slate-500">
                            Archdiocese of Lipa Chancery Curia • 2026 Canonical Public Registry • RA 10173 Protected
                        </p>
                    </div>
                </div>
            </main>
        </div>
    );
}
