import React, { useEffect, useRef, useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { AppLayout } from '@/Layouts/AppLayout';
import { FaqAccordion } from '@/Components/FaqAccordion';
import {
    Church,
    BookOpen,
    Shield,
    ArrowRight,
    Search,
    FileText,
    CheckCircle2,
    AlertCircle,
    Loader2,
    Building2,
    Lock,
    Sparkles,
} from 'lucide-react';

interface Stats {
    parishes: number;
    vicariates: number;
    municipalities: number;
    priests: number;
    clergy: number;
    records: number;
    persons: number;
}

interface IndexProps {
    stats?: Stats;
}

interface TrackResult {
    tracking_code: string;
    status: string;
    sacrament_type: string;
    name_on_record: string;
    parish_name: string;
    submitted_at: string;
    issued_at?: string | null;
    rejection_reason?: string | null;
}

/**
 * Lightweight IntersectionObserver wrapper for scroll-triggered fade-up reveals.
 */
function Reveal({
    children,
    className = '',
    delay = 0,
}: {
    children: React.ReactNode;
    className?: string;
    delay?: 0 | 1 | 2 | 3 | 4;
}) {
    const ref = useRef<HTMLDivElement>(null);
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setVisible(true);
                    observer.unobserve(el);
                }
            },
            { threshold: 0.14, rootMargin: '0px 0px -40px 0px' }
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    const delayClass = delay ? `reveal-delay-${delay}` : '';

    return (
        <div
            ref={ref}
            className={`reveal-on-scroll ${delayClass} ${visible ? 'is-visible' : ''} ${className}`}
        >
            {children}
        </div>
    );
}

/**
 * Animated number counter that counts up smoothly once visible in viewport.
 */
function AnimatedStat({ value, suffix = '' }: { value: number; suffix?: string }) {
    const ref = useRef<HTMLSpanElement>(null);
    const [display, setDisplay] = useState(0);
    const [started, setStarted] = useState(false);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setStarted(true);
                    observer.unobserve(el);
                }
            },
            { threshold: 0.3 }
        );
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (!started) return;
        const duration = 950;
        const start = performance.now();
        let rafId = 0;

        const tick = (now: number) => {
            const progress = Math.min(1, (now - start) / duration);
            const eased = 1 - Math.pow(1 - progress, 3);
            setDisplay(Math.round(eased * value));
            if (progress < 1) {
                rafId = requestAnimationFrame(tick);
            }
        };

        rafId = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(rafId);
    }, [started, value]);

    return (
        <span ref={ref}>
            {display.toLocaleString()}
            {suffix}
        </span>
    );
}

const PIPELINE_STEPS = [
    {
        num: 1,
        short: 'Claim',
        title: 'Public Claim Submission',
        description:
            'The parishioner files a claim specifying the holding parish, year of event, and subject name with RA 10173 data privacy consent and government ID verification.',
        statusLabel: 'submitted',
        statusTone: 'text-sky-700 bg-sky-50 border-sky-200',
        meta: 'Tracking Code: RCAL-REQ-7F928A1C',
    },
    {
        num: 2,
        short: 'Verify',
        title: 'Parish Register Search & Matching',
        description:
            'Parish office clerks inspect physical books or digitized folios, matching the claim directly to Volume, Page, and Entry number in the parochial register.',
        statusLabel: 'verified',
        statusTone: 'text-amber-800 bg-amber-50 border-amber-200',
        meta: 'Canonical Citation: Book 4, Page 12, Entry 8',
    },
    {
        num: 3,
        short: 'Approve',
        title: 'Chancery / Parish Priest Approval',
        description:
            'Authorized clergy or parish staff authorize certified copy generation, ensuring no canonical impediments exist under Canon 535 §2.',
        statusLabel: 'approved',
        statusTone: 'text-amber-800 bg-amber-50 border-amber-200',
        meta: 'Approved by: Rev. Fr. Armando Rosales',
    },
    {
        num: 4,
        short: 'Inscribe',
        title: 'Formal Certificate Inscription',
        description:
            'The certificate is rendered with the Archdiocesan seal, Canon 535 §2 marginal annotations, and dry-seal registration markers.',
        statusLabel: 'processing ➔ ready',
        statusTone: 'text-indigo-700 bg-indigo-50 border-indigo-200',
        meta: 'Marginal Annotations Synced',
    },
    {
        num: 5,
        short: 'Release',
        title: 'Release & Cryptographic Verification',
        description:
            'The certified copy is stamped with a unique series number (RCAL-2026-XXXX) and QR verification token proving provenance for civil and ecclesiastical bodies.',
        statusLabel: 'issued / completed',
        statusTone: 'text-emerald-800 bg-emerald-50 border-emerald-200',
        meta: 'Certificate No: RCAL-2026-0042',
    },
];

const GUIDELINE_TABS = [
    {
        key: 'baptism' as const,
        label: 'Baptismal Register',
        canon: 'Can. 877',
        summary:
            'The parish priest must carefully and without delay record in the baptismal register the names of the baptized, the minister, the parents, the godparents, and the place and date of the baptism, noting also the date and place of birth.',
        note: 'Marginal annotations for subsequent marriage, religious profession, or holy orders are strictly recorded on this folio.',
    },
    {
        key: 'confirmation' as const,
        label: 'Confirmation Register',
        canon: 'Can. 895',
        summary:
            'The names of the confirmed, the minister, the parents, the sponsor, and the place and date of the conferral are inscribed in the confirmation book of the parish where the confirmation occurred.',
        note: 'Notice of confirmation is transmitted back to the parish of baptism for marginal notation.',
    },
    {
        key: 'marriage' as const,
        label: 'Marriage Register',
        canon: 'Can. 1121',
        summary:
            'After a marriage is celebrated, the pastor of the place of celebration or whoever acts in his place is to record without delay the names of the spouses, the minister, the witnesses, and the place and date of marriage.',
        note: 'Canonical marriage entries cross-reference both spouses’ baptismal folios across parishes.',
    },
    {
        key: 'death' as const,
        label: 'Death & Burial Register',
        canon: 'Can. 1182',
        summary:
            'When a burial has taken place, an inscription is to be made in the register of deaths according to the norm of liturgical books, preserving date of death, sacraments received, and place of interment.',
        note: 'Permanent burial ledgers remain sealed against alteration under diocesan archival rules.',
    },
];

export default function Index({ stats }: IndexProps) {
    const safeStats = stats || {
        parishes: 64,
        vicariates: 7,
        municipalities: 34,
        priests: 120,
        clergy: 120,
        records: 50000,
        persons: 48000,
    };

    const { auth } = usePage<{ auth?: { user?: { role?: string } | null } }>().props;
    const isLoggedIn = Boolean(auth?.user);
    const isParishioner = auth?.user?.role === 'parishioner';
    const portalHref = !isLoggedIn ? '/login' : isParishioner ? '/portal/dashboard' : '/dashboard';

    const [trackingCode, setTrackingCode] = useState('');
    const [isSearching, setIsSearching] = useState(false);
    const [searchResult, setSearchResult] = useState<TrackResult | null>(null);
    const [searchError, setSearchError] = useState<string | null>(null);

    const [selectedGuideline, setSelectedGuideline] =
        useState<(typeof GUIDELINE_TABS)[number]['key']>('baptism');
    const [stepperStep, setStepperStep] = useState(1);

    const handleTrack = async (e: React.FormEvent) => {
        e.preventDefault();
        const code = trackingCode.trim();
        if (!code) return;

        setIsSearching(true);
        setSearchError(null);
        setSearchResult(null);

        try {
            const res = await fetch(`/track?code=${encodeURIComponent(code)}`);
            const data = await res.json();
            if (res.ok) {
                setSearchResult(data);
            } else {
                setSearchError(data.error || 'No document request found for the specified tracking code.');
            }
        } catch {
            setSearchError('Unable to connect to the Archdiocesan server. Please try again.');
        } finally {
            setIsSearching(false);
        }
    };

    const activeStep = PIPELINE_STEPS.find((s) => s.num === stepperStep) ?? PIPELINE_STEPS[0];
    const activeGuideline =
        GUIDELINE_TABS.find((g) => g.key === selectedGuideline) ?? GUIDELINE_TABS[0];

    const faqItems = [
        {
            question: 'What is the canonical basis for record immutability?',
            answer:
                'According to Code of Canon Law Can. 535 §1 and §2, entries inscribed in the parochial registers cannot be overwritten. Any subsequent ecclesiastical act (e.g. marriage, ordination, solemn profession) or formal correction is inscribed strictly as an append-only marginal annotation referencing the official decree.',
            citation: 'Code of Canon Law, Can. 535 §2',
        },
        {
            question: 'How does the system comply with the Data Privacy Act (RA 10173)?',
            answer:
                'All sacramental inquiries and certificate releases are cryptographically recorded in tamper-evident access and audit logs capturing user identity, IP address, timestamp, and legal basis. Parishioners must grant explicit consent and present verifiable proof of identity before certified copies are released.',
            citation: 'Republic Act No. 10173 (DPA of 2012)',
        },
        {
            question: 'Can parish clerks transcribe or modify registers of other parishes?',
            answer:
                'No. Multi-tenant parish scoping strictly isolates each parish clerk to registers belonging to their assigned parish. Only Chancery Administrators and the Curia Chancellor possess province-wide oversight across the Vicariates.',
            citation: 'RCAL Archdiocesan Curia Policy 2026-A',
        },
        {
            question: 'Why are Mass Intentions excluded from the scheduling module?',
            answer:
                'Mass Intentions are strictly excluded by RCAL project guidelines to ensure the system focuses purely on canonical register management, certified copy issuance, and sacramental appointment scheduling.',
            citation: 'RCAL PIMS System Specification §4.1',
        },
        {
            question: 'How do third-party institutions verify the authenticity of an RCAL certificate?',
            answer:
                'Each certificate is issued with a unique archdiocesan registry number and cryptographic verification token. Recipients can scan the printed QR code or enter the token into the public verification portal to inspect its validity in real time.',
            citation: 'RCAL Document Security Norms',
        },
    ];

    return (
        <AppLayout>
            <Head title="Parish Information Management System (PIMS) — Archdiocese of Lipa" />

            <style>{`
                @media (min-width: 1024px) {
                    .rcal-landing-diagonal {
                        clip-path: polygon(16% 0, 100% 0, 100% 100%, 0 100%);
                    }
                }
            `}</style>

            {/* ── 1. FULL-BLEED DIAGONAL EDITORIAL HERO ── */}
            <section className="relative overflow-hidden bg-[#fcfaf5] border-b border-slate-200/80">
                {/* Right Edge-to-Edge Diagonal Cathedral Panel (Desktop) */}
                <div className="rcal-landing-diagonal animate-auth-panel hidden lg:flex lg:flex-col lg:justify-end lg:absolute lg:inset-y-0 lg:right-0 lg:w-[46%] bg-[#0b1727] text-white p-14 pl-28 overflow-hidden">
                    <img
                        src="/images/church.png"
                        alt="Archdiocese of Lipa Cathedral"
                        className="absolute inset-0 w-full h-full object-cover object-center opacity-40 animate-auth-bg"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#070f1a]/95 via-[#0b1727]/55 to-[#0b1727]/75" />

                    <div className="relative z-10 max-w-sm animate-auth-hero auth-delay-1">
                        <p className="font-serif italic text-amber-300 text-2xl">
                            "Ut unum sint"
                        </p>
                        <h2 className="mt-2 font-serif text-3xl font-bold leading-snug text-white">
                            Chancery Curia &amp; Parochial Archives
                        </h2>
                        <p className="mt-3 text-sm uppercase tracking-[0.18em] text-slate-300">
                            Canon 535 §2 • RA 10173 Compliant
                        </p>
                    </div>
                </div>

                {/* Left Editorial Canvas */}
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                    <div className="py-20 sm:py-28 lg:py-32 lg:w-[52%] animate-auth-form">
                        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-amber-700 mb-5">
                            Archdiocese of Lipa • Est. 1810
                        </p>

                        <h1 className="text-4xl sm:text-5xl lg:text-[3.25rem] font-serif font-bold text-[#0b1727] tracking-tight leading-[1.12]">
                            Faithful Records.
                            <span className="block italic text-amber-600 font-semibold mt-1">
                                Canonical Integrity.
                            </span>
                        </h1>

                        <div className="w-10 h-[3px] bg-amber-500 rounded-full mt-6 animate-auth-bar" />

                        <p className="mt-6 text-base sm:text-lg text-slate-600 max-w-lg leading-relaxed">
                            Centralized sacramental registers, QR-verified certificates, and parish
                            scheduling serving the parishes of Batangas.
                        </p>

                        <div className="mt-9 flex flex-wrap items-center gap-3.5">
                            <Link
                                href={
                                    isLoggedIn && !isParishioner
                                        ? '/dashboard'
                                        : '/portal/requests/create'
                                }
                                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#0b1727] hover:bg-[#142742] text-white font-semibold text-base shadow-md transition-all duration-200 hover:-translate-y-0.5"
                            >
                                <FileText className="w-4 h-4 text-amber-400" />
                                <span>
                                    {isLoggedIn && !isParishioner
                                        ? 'Open Staff Console'
                                        : 'Request Certificate'}
                                </span>
                                <ArrowRight className="w-4 h-4 text-amber-400" />
                            </Link>

                            <Link
                                href={portalHref}
                                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-white hover:bg-amber-50/60 text-[#0b1727] font-semibold text-base border border-slate-300 hover:border-amber-400 transition-all duration-200 hover:-translate-y-0.5"
                            >
                                <Church className="w-4 h-4 text-amber-600" />
                                <span>{isLoggedIn ? 'Open My Portal' : 'Sign In'}</span>
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            {/* ── 2. ARCHDIOCESAN METRICS BAND ── */}
            <section className="bg-[#0b1727] text-white py-11 border-b border-slate-800">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-8 text-center">
                        {[
                            { value: safeStats.parishes || 64, suffix: '', label: 'Active Parishes' },
                            { value: safeStats.vicariates || 7, suffix: '', label: 'Vicariates' },
                            { value: safeStats.clergy || 120, suffix: '+', label: 'Active Clergy' },
                            { value: safeStats.records || 50000, suffix: '+', label: 'Inscribed Records' },
                            { value: safeStats.municipalities || 34, suffix: '', label: 'Municipalities' },
                        ].map((stat, i) => (
                            <Reveal
                                key={stat.label}
                                delay={(Math.min(i, 4) as 0 | 1 | 2 | 3 | 4)}
                                className="col-span-1 last:col-span-2 md:last:col-span-1"
                            >
                                <span className="block text-3xl sm:text-4xl font-serif font-bold text-amber-400">
                                    <AnimatedStat value={stat.value} suffix={stat.suffix} />
                                </span>
                                <span className="mt-1.5 block text-xs sm:text-sm font-semibold uppercase tracking-[0.14em] text-slate-300">
                                    {stat.label}
                                </span>
                            </Reveal>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── 3. DEDICATED DOCUMENT TRACKING LOOKUP ── */}
            <section id="track" className="py-16 sm:py-20 bg-[#fcfaf5] border-b border-slate-200/70">
                <div className="max-w-2xl mx-auto px-4 sm:px-6">
                    <Reveal>
                        <div className="text-center mb-6">
                            <span className="text-sm font-mono uppercase tracking-[0.16em] text-amber-700 font-semibold">
                                Instant Verification
                            </span>
                            <h2 className="mt-1.5 text-3xl sm:text-4xl font-serif font-bold text-[#0b1727]">
                                Track a Document Request
                            </h2>
                        </div>

                        <div className="rounded-3xl bg-white p-6 sm:p-8 border border-slate-200/90 shadow-lg shadow-slate-900/[0.04]">
                            <form
                                onSubmit={handleTrack}
                                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
                            >
                                <div className="relative flex-1 flex items-center">
                                    <Search className="w-5 h-5 text-amber-600 shrink-0 mr-2.5" />
                                    <input
                                        type="text"
                                        value={trackingCode}
                                        onChange={(e) => setTrackingCode(e.target.value)}
                                        placeholder="Enter tracking code (e.g. RCAL-REQ-7F928A1C)"
                                        className="w-full bg-transparent border-b-2 border-slate-200 focus:border-amber-500 py-2.5 text-base font-mono text-[#0b1727] placeholder:text-slate-400 placeholder:font-sans focus:outline-none transition-colors"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={isSearching || !trackingCode.trim()}
                                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#0b1727] hover:bg-[#142742] text-white font-semibold text-sm uppercase tracking-wider transition-all duration-200 disabled:opacity-50 shrink-0"
                                >
                                    {isSearching ? (
                                        <>
                                            <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                                            <span>Checking...</span>
                                        </>
                                    ) : (
                                        <span>Check Status</span>
                                    )}
                                </button>
                            </form>

                            {searchResult && (
                                <div className="mt-5 p-4 rounded-2xl bg-amber-50/70 border border-amber-200 animate-auth-step space-y-3">
                                    <div className="flex items-center justify-between border-b border-amber-200/70 pb-2">
                                        <span className="text-sm font-mono font-bold text-amber-900">
                                            {searchResult.tracking_code}
                                        </span>
                                        <span className="px-3 py-0.5 rounded-full text-xs font-bold uppercase tracking-wide bg-emerald-100 text-emerald-800 border border-emerald-200">
                                            {searchResult.status}
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                                        <div>
                                            <span className="text-xs uppercase font-bold text-slate-500 block">
                                                Sacrament
                                            </span>
                                            <span className="font-semibold text-[#0b1727] capitalize">
                                                {searchResult.sacrament_type}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-xs uppercase font-bold text-slate-500 block">
                                                Subject
                                            </span>
                                            <span className="font-semibold text-[#0b1727]">
                                                {searchResult.name_on_record}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-xs uppercase font-bold text-slate-500 block">
                                                Parish
                                            </span>
                                            <span className="font-semibold text-[#0b1727] truncate block">
                                                {searchResult.parish_name}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-xs uppercase font-bold text-slate-500 block">
                                                Submitted
                                            </span>
                                            <span className="font-semibold text-slate-700">
                                                {new Date(searchResult.submitted_at).toLocaleDateString()}
                                            </span>
                                        </div>
                                    </div>
                                    {searchResult.rejection_reason && (
                                        <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 space-y-1">
                                            <span className="font-bold text-rose-700 block">Reason for Disapproval:</span>
                                            <p>{searchResult.rejection_reason}</p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {searchError && (
                                <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2 animate-auth-step">
                                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                                    <span>{searchError}</span>
                                </div>
                            )}
                        </div>
                    </Reveal>
                </div>
            </section>

            {/* ── 3. FIVE-STEP CERTIFICATE PIPELINE ── */}
            <section id="pipeline" className="py-16 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <Reveal className="text-center max-w-2xl mx-auto mb-12">
                    <span className="inline-flex items-center gap-1.5 text-sm font-mono uppercase tracking-[0.16em] text-amber-700 font-semibold">
                        <Sparkles className="w-4 h-4" />
                        Certificate Workflow
                    </span>
                    <h2 className="mt-2 text-3xl sm:text-4xl font-serif font-bold text-[#0b1727]">
                        Five-Step Document Release Pipeline
                    </h2>
                    <p className="mt-3 text-base sm:text-lg text-slate-600">
                        From online claim filing to dry-sealed certificate release with live status updates.
                    </p>
                </Reveal>

                <Reveal delay={1}>
                    <div className="p-6 sm:p-9 rounded-3xl bg-white border border-slate-200/90 shadow-xl shadow-slate-900/[0.04]">
                        {/* Progress Bar + Step Buttons */}
                        <div className="relative mb-8">
                            <div className="hidden sm:block absolute top-5 left-6 right-6 h-[2px] bg-slate-200">
                                <div
                                    className="h-full bg-amber-500 transition-all duration-500 ease-out"
                                    style={{ width: `${((stepperStep - 1) / 4) * 100}%` }}
                                />
                            </div>

                            <div className="relative grid grid-cols-2 sm:grid-cols-5 gap-3">
                                {PIPELINE_STEPS.map((s) => {
                                    const active = stepperStep === s.num;
                                    const completed = stepperStep > s.num;
                                    return (
                                        <button
                                            key={s.num}
                                            type="button"
                                            onClick={() => setStepperStep(s.num)}
                                            className="group flex flex-col items-center text-center focus:outline-none"
                                        >
                                            <span
                                                className={`w-11 h-11 rounded-full flex items-center justify-center text-base font-bold border-2 transition-all duration-300 ${
                                                    active
                                                        ? 'bg-[#0b1727] border-amber-400 text-amber-400 scale-110 shadow-md'
                                                        : completed
                                                        ? 'bg-emerald-600 border-emerald-600 text-white'
                                                        : 'bg-white border-slate-300 text-slate-500 group-hover:border-amber-400'
                                                }`}
                                            >
                                                {completed ? <CheckCircle2 className="w-5 h-5" /> : s.num}
                                            </span>
                                            <span
                                                className={`mt-2.5 text-sm sm:text-base font-semibold transition-colors ${
                                                    active ? 'text-[#0b1727]' : 'text-slate-500'
                                                }`}
                                            >
                                                {s.short}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Animated Step Content */}
                        <div
                            key={activeStep.num}
                            className="p-6 sm:p-8 rounded-2xl bg-[#fcfaf5] border border-slate-200/80 animate-auth-step"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                <h3 className="font-serif font-bold text-[#0b1727] text-xl sm:text-2xl">
                                    Step {activeStep.num}: {activeStep.title}
                                </h3>
                                <span
                                    className={`px-3.5 py-1 rounded-full text-xs sm:text-sm font-mono font-bold border ${activeStep.statusTone}`}
                                >
                                    {activeStep.statusLabel}
                                </span>
                            </div>
                            <p className="text-base text-slate-700 leading-relaxed">
                                {activeStep.description}
                            </p>
                            <div className="mt-4 inline-flex items-center gap-2 text-sm font-mono text-slate-700 bg-white px-4 py-2 rounded-lg border border-slate-200">
                                <span className="w-2 h-2 rounded-full bg-amber-500" />
                                <span>{activeStep.meta}</span>
                            </div>
                        </div>
                    </div>
                </Reveal>
            </section>

            {/* ── 4. EDITORIAL CANONICAL GUIDELINES ── */}
            <section id="guidelines" className="py-16 sm:py-24 bg-white border-y border-slate-200/80">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
                        <div>
                            <span className="text-sm font-mono uppercase tracking-[0.16em] text-amber-700 font-semibold">
                                Ecclesiastical Norms
                            </span>
                            <h2 className="mt-2 text-3xl sm:text-4xl font-serif font-bold text-[#0b1727]">
                                Sacramental Register Guidelines
                            </h2>
                        </div>
                        <p className="text-base text-slate-600 max-w-md">
                            Governed by the 1983 Code of Canon Law and Archdiocesan Curia archival standards.
                        </p>
                    </Reveal>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                        {/* Left Vertical Selector */}
                        <Reveal className="lg:col-span-4 flex flex-col gap-3">
                            {GUIDELINE_TABS.map((tab) => {
                                const isSelected = selectedGuideline === tab.key;
                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => setSelectedGuideline(tab.key)}
                                        className={`w-full text-left px-5 py-4 rounded-2xl border transition-all duration-200 flex items-center justify-between ${
                                            isSelected
                                                ? 'bg-[#0b1727] border-[#0b1727] text-white shadow-lg translate-x-1'
                                                : 'bg-[#fcfaf5] border-slate-200 text-slate-700 hover:border-amber-400 hover:bg-white'
                                        }`}
                                    >
                                        <div>
                                            <span className="block font-semibold text-base">
                                                {tab.label}
                                            </span>
                                            <span
                                                className={`text-sm font-mono ${
                                                    isSelected ? 'text-amber-400' : 'text-slate-500'
                                                }`}
                                            >
                                                {tab.canon}
                                            </span>
                                        </div>
                                        <ArrowRight
                                            className={`w-4 h-4 transition-transform ${
                                                isSelected ? 'text-amber-400 translate-x-0.5' : 'text-slate-400'
                                            }`}
                                        />
                                    </button>
                                );
                            })}
                        </Reveal>

                        {/* Right Dark Navy Canon Folio Card */}
                        <Reveal delay={1} className="lg:col-span-8">
                            <div
                                key={activeGuideline.key}
                                className="h-full rounded-3xl bg-[#0b1727] text-white p-7 sm:p-10 flex flex-col justify-between relative overflow-hidden animate-auth-step shadow-xl"
                            >
                                <div className="absolute -right-8 -bottom-8 opacity-[0.06] pointer-events-none">
                                    <BookOpen className="w-56 h-56 text-amber-300" />
                                </div>

                                <div className="relative z-10">
                                    <span className="inline-block px-3.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-sm font-mono font-semibold">
                                        {activeGuideline.canon}
                                    </span>
                                    <h3 className="mt-4 font-serif text-2xl sm:text-3xl font-bold text-white">
                                        {activeGuideline.label}
                                    </h3>
                                    <div className="w-10 h-[3px] bg-amber-400 rounded-full mt-3" />
                                    <p className="mt-5 text-slate-200 text-base sm:text-lg leading-relaxed">
                                        {activeGuideline.summary}
                                    </p>
                                </div>

                                <div className="relative z-10 mt-8 pt-5 border-t border-white/10 flex items-start gap-3 text-sm sm:text-base text-amber-200/90">
                                    <Shield className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                                    <p className="italic">{activeGuideline.note}</p>
                                </div>
                            </div>
                        </Reveal>
                    </div>
                </div>
            </section>

            {/* ── 5. CANONICAL HELPDESK & FAQ ── */}
            <section id="helpdesk" className="py-16 sm:py-24 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
                <Reveal className="text-center mb-12">
                    <span className="text-sm font-mono uppercase tracking-[0.16em] text-amber-700 font-semibold">
                        Canonical Helpdesk
                    </span>
                    <h2 className="mt-2 text-3xl sm:text-4xl font-serif font-bold text-[#0b1727]">
                        Frequently Asked Questions
                    </h2>
                    <p className="mt-2 text-base sm:text-lg text-slate-600">
                        Questions on register verification, diocesan jurisdiction, and certified copy policies.
                    </p>
                </Reveal>

                <Reveal delay={1}>
                    <FaqAccordion items={faqItems} />
                </Reveal>

                {/* Bottom Chancery Call-to-Action */}
                <Reveal delay={2} className="mt-14">
                    <div className="rounded-3xl bg-[#0b1727] text-white p-8 sm:p-10 flex flex-col sm:flex-row items-center justify-between gap-6 border border-slate-800 shadow-xl">
                        <div>
                            <span className="text-sm font-mono uppercase tracking-[0.16em] text-amber-400">
                                Ready to Begin?
                            </span>
                            <h3 className="mt-1 font-serif text-2xl sm:text-3xl font-bold">
                                Access Your Parishioner or Clergy Portal
                            </h3>
                            <p className="mt-1.5 text-sm sm:text-base text-slate-300">
                                Submit certificate requests, book sacramental schedules, or track pending claims.
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 shrink-0">
                            <Link
                                href={portalHref}
                                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold text-base transition-all duration-200 hover:-translate-y-0.5"
                            >
                                <Building2 className="w-4 h-4" />
                                <span>{isLoggedIn ? 'Go to Dashboard' : 'Sign In Now'}</span>
                            </Link>
                            {!isLoggedIn && (
                                <Link
                                    href="/register"
                                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-base transition-all"
                                >
                                    <Lock className="w-4 h-4 text-amber-400" />
                                    <span>Create Account</span>
                                </Link>
                            )}
                        </div>
                    </div>
                </Reveal>
            </section>
        </AppLayout>
    );
}