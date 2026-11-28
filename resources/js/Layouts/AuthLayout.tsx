import React from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Building2, FileText, Shield } from 'lucide-react';

interface HeroFeature {
    icon: React.ReactNode;
    title: string;
    description: string;
}

interface AuthLayoutProps {
    title: string;
    heading: string;
    subheading?: string;
    badge?: React.ReactNode;
    wide?: boolean;
    heroEyebrow?: string;
    heroTitleTop: string;
    heroTitleAccent: string;
    heroDescription: string;
    features?: HeroFeature[];
    topRightHref?: string | null;
    topRightLabel?: string;
    footnote?: string;
    children: React.ReactNode;
    modals?: React.ReactNode;
}

const DEFAULT_FEATURES: HeroFeature[] = [
    {
        icon: <Shield className="w-4 h-4 text-amber-400 shrink-0" />,
        title: 'RA 10173 & Canon Law',
        description: 'End-to-end sacramental confidentiality',
    },
    {
        icon: <FileText className="w-4 h-4 text-amber-400 shrink-0" />,
        title: 'Official Registers',
        description: 'Baptism, Confirmation, Matrimony & Burial',
    },
    {
        icon: <Building2 className="w-4 h-4 text-amber-400 shrink-0" />,
        title: 'Diocesan Network',
        description: 'Parishes, vicariates & Lipa Chancery',
    },
];

export default function AuthLayout({
    title,
    heading,
    subheading,
    badge,
    wide = false,
    heroEyebrow = 'Archdiocese of Lipa • Est. 1810',
    heroTitleTop,
    heroTitleAccent,
    heroDescription,
    features = DEFAULT_FEATURES,
    topRightHref = '/',
    topRightLabel = 'Return to Home',
    footnote = 'Parish staff and clergy credentials are provisioned by the Archdiocesan Chancery.',
    children,
    modals,
}: AuthLayoutProps) {
    return (
        <div className="min-h-screen relative bg-[#fcfaf5] flex flex-col lg:flex-row font-sans overflow-x-hidden selection:bg-amber-400 selection:text-slate-950">
            <Head title={title} />

            {/* Diagonal clip-path helper for desktop split */}
            <style>{`
                @media (min-width: 1024px) {
                    .rcal-diagonal-auth-right {
                        clip-path: polygon(0 0, 100% 0, 100% 100%, ${wide ? '14%' : '15%'} 100%);
                    }
                }
            `}</style>

            {/* ── LEFT CANVAS: Minimal Editorial Form ── */}
            <div
                className={`w-full ${
                    wide ? 'lg:w-[52%] lg:px-14 xl:px-20' : 'lg:w-[46%] lg:px-16 xl:px-20'
                } min-h-screen flex flex-col justify-between px-6 sm:px-12 py-8 relative z-10`}
            >
                {/* Top Minimal Brand / Mobile Link */}
                <div className="flex items-center justify-between">
                    <Link href="/" className="flex items-center gap-2.5 group">
                        <img
                            src="/images/logo.png"
                            alt="Archdiocese of Lipa Logo"
                            className="w-9 h-9 object-contain rounded-full border border-amber-400/60 shadow-xs"
                        />
                        <div className="leading-tight">
                            <span className="block text-xs font-bold tracking-wider uppercase text-[#0b1727]">
                                RCAL PIMS
                            </span>
                            <span className="block text-[11px] text-slate-500">
                                Archdiocese of Lipa
                            </span>
                        </div>
                    </Link>

                    {topRightHref && (
                        <Link
                            href={topRightHref}
                            className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0b1727] transition"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>{topRightLabel}</span>
                        </Link>
                    )}
                </div>

                {/* Form / Content Container */}
                <div className={`w-full ${wide ? 'max-w-lg' : 'max-w-sm'} mx-auto my-auto py-8 animate-auth-form`}>
                    {badge && <div className="mb-3">{badge}</div>}

                    <div className="mb-7">
                        <h1 className="text-2xl sm:text-3xl font-bold text-[#0b1727] tracking-tight">
                            {heading}
                        </h1>
                        <div className="w-9 h-[3px] bg-amber-500 rounded-full mt-2 animate-auth-bar" />
                        {subheading && (
                            <p className="text-slate-600 text-xs sm:text-sm mt-3 leading-relaxed">
                                {subheading}
                            </p>
                        )}
                    </div>

                    {children}
                </div>

                <p className="text-[11px] text-slate-400 text-center lg:text-left">
                    {footnote}
                </p>
            </div>

            {/* ── RIGHT DIAGONAL CANVAS: Deep Navy + Church Backdrop ── */}
            <div
                className={`rcal-diagonal-auth-right animate-auth-panel relative w-full lg:fixed lg:inset-y-0 lg:right-0 ${
                    wide
                        ? 'lg:w-[52%] lg:pl-28 lg:pr-12 xl:pl-32 xl:pr-16'
                        : 'lg:w-[58%] lg:pl-28 lg:pr-14 xl:pl-36 xl:pr-20'
                } min-h-[440px] lg:min-h-screen bg-[#0b1727] text-white flex flex-col justify-between p-8 sm:p-12 overflow-hidden`}
            >
                {/* Church Interior Artwork Backdrop */}
                <img
                    src="/images/church.png"
                    alt="Cathedral Background"
                    className="absolute inset-0 w-full h-full object-cover object-center opacity-30 animate-auth-bg"
                />
                <div className="absolute inset-0 bg-gradient-to-br from-[#0b1727]/90 via-[#0b1727]/78 to-[#050b14]/95" />
                <div className="hidden lg:block absolute -top-24 -right-24 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

                {/* Top Right Navigation Link */}
                <div className="relative z-10 hidden lg:flex justify-end min-h-[32px]">
                    {topRightHref && (
                        <Link
                            href={topRightHref}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-white/15 hover:border-amber-400/50 bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-medium backdrop-blur-sm transition"
                        >
                            <ArrowLeft className="w-3.5 h-3.5 text-amber-400" />
                            <span>{topRightLabel}</span>
                        </Link>
                    )}
                </div>

                {/* Editorial Center Hero Copy */}
                <div className="relative z-10 my-auto max-w-md py-6">
                    <div className="animate-auth-hero auth-delay-1">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-amber-400 mb-4">
                            {heroEyebrow}
                        </p>

                        <h2 className="font-serif text-4xl sm:text-5xl xl:text-[54px] font-normal tracking-tight leading-[1.08] text-white">
                            {heroTitleTop}
                            <span className="block italic text-amber-400 mt-1">{heroTitleAccent}</span>
                        </h2>

                        <p className="text-slate-300 text-sm sm:text-base leading-relaxed mt-5">
                            {heroDescription}
                        </p>
                    </div>

                    <div className="mt-7 space-y-2.5 animate-auth-hero auth-delay-2">
                        {features.map((feat, idx) => (
                            <div
                                key={idx}
                                className="flex items-center gap-3 text-xs text-slate-200 bg-white/[0.04] border border-white/10 rounded-xl px-3.5 py-2.5 backdrop-blur-sm"
                            >
                                {feat.icon}
                                <span>
                                    <strong className="text-white">{feat.title}</strong> — {feat.description}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Bottom Motto Footer */}
                <div className="relative z-10 flex items-center gap-2 text-xs text-amber-400/90 font-serif italic animate-auth-hero auth-delay-3">
                    <span className="font-bold text-amber-400">†</span>
                    <span>&ldquo;Ut unum sint&rdquo; — In faithful service of the Church</span>
                </div>
            </div>

            {modals}
        </div>
    );
}