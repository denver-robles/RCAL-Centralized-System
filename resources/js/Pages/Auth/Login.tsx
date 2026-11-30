import React, { useState, useEffect, useCallback } from 'react';
import { Head, useForm, Link, usePage, router } from '@inertiajs/react';
import { PageProps } from '@/types';
import {
    Shield,
    FileText,
    Building2,
    User,
    Eye,
    EyeOff,
    AlertCircle,
    CheckCircle2,
    KeyRound,
    ExternalLink,
    X,
    Mail,
    ScanFace,
    ArrowLeft,
} from 'lucide-react';
import BiometricLivenessScanner from '@/Components/BiometricLivenessScanner';

export default function Login() {
    const { flash } = usePage<PageProps>().props;
    const [showPassword, setShowPassword] = useState(false);
    const [forgotModalOpen, setForgotModalOpen] = useState(false);
    const [termsModalOpen, setTermsModalOpen] = useState(false);
    const [termsAccepted, setTermsAccepted] = useState(false);
    const [termsError, setTermsError] = useState(false);

    const [prefilledIdentifier] = useState(() => {
        if (typeof window === 'undefined') return '';
        const params = new URLSearchParams(window.location.search);
        return params.get('identifier') || params.get('email') || '';
    });
    const [isJustRegistered] = useState(() => {
        if (typeof window === 'undefined') return false;
        return new URLSearchParams(window.location.search).get('registered') === '1';
    });

    // Main Login Form
    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        identifier: prefilledIdentifier,
        password: '',
        remember: false,
    });

    const loginRejectionMessages = Array.from(
        new Set(
            [
                errors.identifier,
                errors.password,
                ...Object.entries(errors)
                    .filter(([key]) => key !== 'identifier' && key !== 'password')
                    .map(([, message]) => message),
            ].filter((message): message is string => Boolean(message))
        )
    );

    // In-Modal Self-Service Password Reset Form
    const forgotForm = useForm({
        email: prefilledIdentifier,
    });

    // Face++ Biometric Recognition State
    const [loginMode, setLoginMode] = useState<'password' | 'face'>('password');
    const [cameraError, setCameraError] = useState<string | null>(null);
    const [faceProcessing, setFaceProcessing] = useState(false);
    const [faceIdentifier, setFaceIdentifier] = useState(prefilledIdentifier);

    const handleLivenessCapture = useCallback(
        (base64Image: string) => {
            if (!termsAccepted) {
                setTermsError(true);
                return;
            }
            setTermsError(false);

            const idToUse = (faceIdentifier || data.identifier || '').trim();
            if (!idToUse) {
                setCameraError('Please enter your account email or username above to authenticate.');
                return;
            }

            setFaceProcessing(true);
            setCameraError(null);

            const cleanImage = base64Image.includes(',') ? base64Image.split(',')[1] : base64Image;

            router.post(
                '/login/face',
                {
                    email: idToUse,
                    captured_image: cleanImage,
                },
                {
                    onFinish: () => {
                        setFaceProcessing(false);
                    },
                    onError: (pageErrors: Record<string, string>) => {
                        setFaceProcessing(false);
                        const firstError =
                            pageErrors.captured_image ||
                            pageErrors.email ||
                            Object.values(pageErrors)[0];
                        setCameraError(firstError || 'Face biometric authentication failed.');
                    },
                }
            );
        },
        [termsAccepted, faceIdentifier, data.identifier]
    );

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setForgotModalOpen(false);
                setTermsModalOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!termsAccepted) {
            setTermsError(true);
            return;
        }
        setTermsError(false);
        clearErrors();
        post('/login', {
            replace: true,
            onFinish: () => reset('password'),
        });
    };

    const handleForgotSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        forgotForm.post('/forgot-password', {
            preserveScroll: true,
            preserveState: true,
        });
    };

    return (
        <div className="min-h-screen relative bg-[#fcfaf5] flex flex-col lg:flex-row font-sans overflow-x-hidden selection:bg-amber-400 selection:text-slate-950">
            <Head title="Sign In — Roman Catholic Archdiocese of Lipa" />

            {/* Diagonal clip-path helper for desktop split */}
            <style>{`
                @media (min-width: 1024px) {
                    .rcal-diagonal-right {
                        clip-path: polygon(0 0, 100% 0, 100% 100%, 15% 100%);
                    }
                }
            `}</style>

            {/* ── LEFT CANVAS: Minimal Editorial Sign-In Form ── */}
            <div className="w-full lg:w-[46%] min-h-screen flex flex-col justify-between px-6 sm:px-12 lg:px-16 xl:px-20 py-8 relative z-10">
                {/* Top Minimal Brand / Return Link (Mobile & Desktop Left) */}
                <div className="flex items-center justify-between">
                    <Link href="/" className="flex items-center gap-3 group">
                        <img
                            src="/images/logo.png"
                            alt="Archdiocese of Lipa Logo"
                            className="w-10 h-10 object-contain rounded-full border border-amber-400/60 shadow-xs"
                        />
                        <div className="leading-tight">
                            <span className="block text-sm font-bold tracking-wider uppercase text-[#0b1727]">
                                RCAL PIMS
                            </span>
                            <span className="block text-xs text-slate-500">
                                Archdiocese of Lipa
                            </span>
                        </div>
                    </Link>

                    <Link
                        href="/"
                        className="lg:hidden inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#0b1727] transition"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Home
                    </Link>
                </div>

                {/* Form Container */}
                <div className="w-full max-w-[400px] mx-auto my-auto py-8 animate-auth-form">
                    {/* Heading with Short Gold Underline Accent */}
                    <div className="mb-7">
                        <h1 className="text-2xl sm:text-3xl font-bold text-[#0b1727] tracking-tight">
                            Sign in
                        </h1>
                        <div className="w-10 h-[3px] bg-amber-500 rounded-full mt-2 animate-auth-form" />
                    </div>

                    {/* Flash / Status Alert Banners */}
                    {isJustRegistered && !flash?.success && (
                        <div className="mb-5 p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs sm:text-sm shadow-xs flex items-start gap-3">
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                            <div className="space-y-0.5">
                                <p className="font-bold text-emerald-900">Account Created Successfully!</p>
                                <p className="text-emerald-800 text-xs leading-relaxed">
                                    Your verified parishioner account is ready. Please enter your password or switch to Face Login to proceed.
                                </p>
                            </div>
                        </div>
                    )}
                    {flash?.success && (
                        <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold text-center">
                            {flash.success}
                        </div>
                    )}
                    {flash?.error && (
                        <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium text-center">
                            {flash.error}
                        </div>
                    )}
                    {loginMode === 'password' && loginRejectionMessages.length > 0 && (
                        <div
                            role="alert"
                            className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-rose-700 text-sm"
                        >
                            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                            <div className="space-y-1">
                                <p className="font-semibold text-rose-800">Sign-in rejected</p>
                                {loginRejectionMessages.map((message, index) => (
                                    <p key={index} className="leading-snug">
                                        {message}
                                    </p>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Login Mode: Password vs Face++ Biometric */}
                    <div key={loginMode} className="animate-auth-step">
                        {loginMode === 'password' ? (
                        <form onSubmit={submit} className="space-y-6">
                            {/* Underline Identifier Input */}
                            <div>
                                <div
                                    className={`relative flex items-center border-b transition-colors ${
                                        errors.identifier
                                            ? 'border-rose-500 focus-within:border-rose-600'
                                            : 'border-slate-300 focus-within:border-amber-600'
                                    }`}
                                >
                                    <input
                                        type="text"
                                        required
                                        value={data.identifier}
                                        onChange={(e) => {
                                            setData('identifier', e.target.value);
                                            if (errors.identifier) {
                                                clearErrors('identifier');
                                            }
                                        }}
                                        placeholder="Username or email"
                                        aria-label="Username or email"
                                        aria-invalid={Boolean(errors.identifier)}
                                        className="w-full bg-transparent border-0 px-0 py-3 pr-8 text-base text-slate-900 placeholder:text-slate-400 focus:ring-0 focus:outline-none"
                                    />
                                    <User className="w-4 h-4 text-slate-400 shrink-0 pointer-events-none" />
                                </div>
                            </div>

                            {/* Underline Password Input */}
                            <div>
                                <div
                                    className={`relative flex items-center border-b transition-colors ${
                                        errors.password
                                            ? 'border-rose-500 focus-within:border-rose-600'
                                            : 'border-slate-300 focus-within:border-amber-600'
                                    }`}
                                >
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        value={data.password}
                                        onChange={(e) => {
                                            setData('password', e.target.value);
                                            if (errors.password) {
                                                clearErrors('password');
                                            }
                                        }}
                                        placeholder="Password"
                                        aria-label="Password"
                                        aria-invalid={Boolean(errors.password)}
                                        className="w-full bg-transparent border-0 px-0 py-3 pr-8 text-base text-slate-900 placeholder:text-slate-400 focus:ring-0 focus:outline-none"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="p-1 text-slate-400 hover:text-[#0b1727] transition-colors focus:outline-none"
                                        title={showPassword ? 'Hide password' : 'Show password'}
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                    >
                                        {showPassword ? (
                                            <EyeOff className="w-5 h-5 text-[#0b1727]" />
                                        ) : (
                                            <Eye className="w-5 h-5" />
                                        )}
                                    </button>
                                </div>
                            </div>

                            {/* Keep me signed in + Forgot password */}
                            <div className="flex items-center justify-between text-sm pt-1">
                                <label className="flex items-center gap-2 text-slate-700 cursor-pointer select-none">
                                    <input
                                        type="checkbox"
                                        checked={data.remember}
                                        onChange={(e) => setData('remember', e.target.checked)}
                                        className="rounded border-slate-300 text-[#0b1727] focus:ring-amber-500 w-4 h-4 accent-[#0b1727]"
                                    />
                                    <span>Keep me signed in</span>
                                </label>

                                <button
                                    type="button"
                                    onClick={() => setForgotModalOpen(true)}
                                    className="text-amber-700 hover:text-amber-800 font-medium underline underline-offset-4 transition-colors"
                                >
                                    Forgot password?
                                </button>
                            </div>

                            {/* Terms & Privacy Checkbox (RA 10173) */}
                            <div className="space-y-1.5">
                                <div className="flex items-start gap-2.5 text-sm">
                                    <input
                                        id="terms_accepted"
                                        type="checkbox"
                                        checked={termsAccepted}
                                        onChange={(e) => {
                                            setTermsAccepted(e.target.checked);
                                            if (e.target.checked) setTermsError(false);
                                        }}
                                        className="rounded border-slate-300 text-[#0b1727] focus:ring-amber-500 w-4 h-4 mt-1 accent-[#0b1727]"
                                    />
                                    <label
                                        htmlFor="terms_accepted"
                                        className="text-slate-600 leading-relaxed select-none cursor-pointer"
                                    >
                                        I accept the{' '}
                                        <button
                                            type="button"
                                            onClick={() => setTermsModalOpen(true)}
                                            className="text-[#0b1727] hover:text-amber-700 font-semibold underline underline-offset-2"
                                        >
                                            Terms and Conditions
                                        </button>{' '}
                                        and Archdiocesan Privacy Policy (RA 10173).
                                    </label>
                                </div>

                                {termsError && (
                                    <p className="text-rose-600 text-sm font-medium flex items-center gap-1.5">
                                        <AlertCircle className="w-4 h-4 shrink-0" />
                                        Please accept the Terms &amp; Conditions before signing in.
                                    </p>
                                )}
                            </div>

                            {/* Primary Pill Button (Project Navy + Amber Hover Border) */}
                            <button
                                type="submit"
                                disabled={processing}
                                className={`w-full py-3.5 bg-[#0b1727] hover:bg-[#14253d] text-white font-semibold text-base rounded-full shadow-lg shadow-slate-900/20 transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60 border border-amber-500/20 ${
                                    !termsAccepted ? 'opacity-85' : ''
                                }`}
                            >
                                {processing ? 'Authenticating...' : 'Sign in'}
                            </button>

                            {/* Face++ Biometric Recognition Switch */}
                            <div className="pt-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        clearErrors();
                                        setLoginMode('face');
                                        if (data.identifier) setFaceIdentifier(data.identifier);
                                    }}
                                    className="w-full py-3 px-4 bg-white/80 hover:bg-amber-50 text-slate-700 hover:text-[#0b1727] border border-slate-300 hover:border-amber-400 rounded-full text-sm font-semibold flex items-center justify-center gap-2 transition-all duration-150 group"
                                >
                                    <ScanFace className="w-4 h-4 text-amber-600 transition-transform duration-200 group-hover:scale-110" />
                                    <span>Sign in with Face Recognition</span>
                                </button>
                            </div>

                            {/* Editorial Footer Register Link */}
                            <p className="text-center text-sm text-slate-600 pt-2">
                                New to RCAL PIMS?{' '}
                                <Link
                                    href="/register"
                                    className="font-bold text-[#0b1727] hover:text-amber-700 underline decoration-amber-500 underline-offset-4 transition-colors"
                                >
                                    Create an account
                                </Link>
                            </p>
                        </form>
                    ) : (
                        /* Face++ Hands-Free Biometric Recognition Interface */
                        <div className="space-y-4">
                            <div className="flex items-center justify-between pb-2.5 border-b border-slate-200">
                                <div className="flex items-center gap-2 text-sm font-bold text-[#0b1727] uppercase tracking-wide">
                                    <ScanFace className="w-4 h-4 text-amber-600" />
                                    <span>Face Biometric Sign In</span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setCameraError(null);
                                        setLoginMode('password');
                                    }}
                                    className="text-sm font-semibold text-amber-700 hover:text-amber-800 underline underline-offset-2"
                                >
                                    Use password instead
                                </button>
                            </div>

                            <div className="relative flex items-center border-b border-slate-300 focus-within:border-amber-600 transition-colors">
                                <input
                                    type="text"
                                    required
                                    value={faceIdentifier || data.identifier}
                                    onChange={(e) => {
                                        setFaceIdentifier(e.target.value);
                                        setData('identifier', e.target.value);
                                        if (cameraError) setCameraError(null);
                                    }}
                                    placeholder="Username or email"
                                    aria-label="Username or email"
                                    className="w-full bg-transparent border-0 px-0 py-3 pr-8 text-base text-slate-900 placeholder:text-slate-400 focus:ring-0 focus:outline-none"
                                />
                                <User className="w-4 h-4 text-slate-400 shrink-0 pointer-events-none" />
                            </div>

                            <div className="space-y-1.5">
                                <div className="flex items-start gap-2.5 text-sm">
                                    <input
                                        id="face_terms_accepted"
                                        type="checkbox"
                                        checked={termsAccepted}
                                        onChange={(e) => {
                                            setTermsAccepted(e.target.checked);
                                            if (e.target.checked) setTermsError(false);
                                        }}
                                        className="rounded border-slate-300 text-[#0b1727] focus:ring-amber-500 w-4 h-4 mt-1 accent-[#0b1727]"
                                    />
                                    <label
                                        htmlFor="face_terms_accepted"
                                        className="text-slate-600 leading-relaxed select-none cursor-pointer"
                                    >
                                        I accept the{' '}
                                        <button
                                            type="button"
                                            onClick={() => setTermsModalOpen(true)}
                                            className="text-[#0b1727] hover:text-amber-700 font-semibold underline underline-offset-2"
                                        >
                                            Terms and Conditions
                                        </button>{' '}
                                        and Archdiocesan Privacy Policy (RA 10173).
                                    </label>
                                </div>

                                {termsError && (
                                    <p className="text-rose-600 text-sm font-medium flex items-center gap-1.5">
                                        <AlertCircle className="w-4 h-4 shrink-0" />
                                        Please accept the Terms &amp; Conditions before signing in.
                                    </p>
                                )}
                            </div>

                            <BiometricLivenessScanner
                                autoStart={false}
                                onCapture={handleLivenessCapture}
                                processing={faceProcessing}
                                processingMessage="Comparing live biometric scan against registered face reference (Face++)..."
                                errorMessage={cameraError}
                                onRetry={() => setCameraError(null)}
                            />
                        </div>
                    )}
                    </div>
                </div>

                {/* Subtle Staff Provisioning Footnote */}
                <p className="text-xs text-slate-500 text-center lg:text-left">
                    Parish staff and clergy credentials are provisioned by the Archdiocesan Chancery.
                </p>
            </div>

            {/* ── RIGHT DIAGONAL CANVAS: Deep Navy + Church Backdrop ── */}
            <div className="rcal-diagonal-right animate-auth-panel relative w-full lg:fixed lg:inset-y-0 lg:right-0 lg:w-[58%] min-h-[460px] lg:min-h-screen bg-[#0b1727] text-white flex flex-col justify-between p-8 sm:p-12 lg:pl-28 lg:pr-14 xl:pl-36 xl:pr-20 overflow-hidden">
                {/* Church Interior Artwork Backdrop */}
                <img 
                    src="/images/church.png"
                    alt="Cathedral Background"
                    className="absolute inset-0 w-full h-full object-cover object-center opacity-30 animate-auth-bg"
                />
                {/* Deep Navy / Gold Ambient Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-br from-[#0b1727]/90 via-[#0b1727]/78 to-[#050b14]/95" />
                <div className="hidden lg:block absolute -top-24 -right-24 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

                {/* Top Right Navigation Link */}
                <div className="relative z-10 hidden lg:flex justify-end">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/15 hover:border-amber-400/50 bg-white/5 hover:bg-white/10 text-slate-200 text-sm font-medium backdrop-blur-sm transition"
                    >
                        <ArrowLeft className="w-4 h-4 text-amber-400" />
                        <span>Return to Home</span>
                    </Link>
                </div>

                {/* Editorial Center Hero Copy */}
                <div className="relative z-10 my-auto max-w-lg py-6 animate-auth-hero auth-delay-1">
                    <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.24em] text-amber-400 mb-4">
                        Archdiocese of Lipa • Est. 1810
                    </p>

                    <h2 className="font-serif text-4xl sm:text-5xl xl:text-[56px] font-normal tracking-tight leading-[1.08] text-white">
                        Welcome
                        <span className="block italic text-amber-400 mt-1">back.</span>
                    </h2>

                    <p className="text-slate-300 text-base sm:text-lg leading-relaxed mt-5">
                        Faithful records. Connected service. Your parish registers, liturgical schedules, and canonical certificates are right where you left them.
                    </p>

                    {/* Compact Glass Feature Pills */}
                    <div className="mt-7 space-y-2.5 animate-auth-hero auth-delay-2">
                        <div className="flex items-center gap-3 text-sm text-slate-200 bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 backdrop-blur-sm">
                            <Shield className="w-4 h-4 text-amber-400 shrink-0" />
                            <span>
                                <strong className="text-white">RA 10173 &amp; Canon Law</strong> — End-to-end sacramental confidentiality
                            </span>
                        </div>
                        <div className="flex items-center gap-3 text-sm text-slate-200 bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 backdrop-blur-sm">
                            <FileText className="w-4 h-4 text-amber-400 shrink-0" />
                            <span>
                                <strong className="text-white">Official Registers</strong> — Baptism, Confirmation, Matrimony &amp; Burial
                            </span>
                        </div>
                        <div className="flex items-center gap-3 text-sm text-slate-200 bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 backdrop-blur-sm">
                            <Building2 className="w-4 h-4 text-amber-400 shrink-0" />
                            <span>
                                <strong className="text-white">Diocesan Network</strong> — Parishes, vicariates &amp; Lipa Chancery
                            </span>
                        </div>
                    </div>
                </div>

                {/* Bottom Motto Footer */}
                <div className="relative z-10 flex items-center gap-2 text-sm text-amber-400/90 font-serif italic animate-auth-hero auth-delay-3">
                    <span className="font-bold text-amber-400">†</span>
                    <span>&ldquo;Ut unum sint&rdquo; — In faithful service of the Church</span>
                </div>
            </div>

 {/* ── Self-Service Forgot Password Modal ── */}
            {forgotModalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b1727]/75 backdrop-blur-xs"
                    onClick={() => setForgotModalOpen(false)}
                >
                    <div
                        className="w-full max-w-md rounded-3xl bg-[#fcfaf5] border border-amber-500/20 overflow-hidden shadow-2xl text-slate-900 animate-auth-step"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Top Deep Navy Banner Strip */}
                        <div className="bg-[#0b1727] px-7 py-5 flex items-center justify-between border-b-2 border-amber-500">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-full bg-amber-500/15 border border-amber-400/40 flex items-center justify-center">
                                    <KeyRound className="w-4 h-4 text-amber-400" />
                                </div>
                                <div>
                                    <span className="block text-xs font-semibold uppercase tracking-[0.18em] text-amber-400">
                                        RCAL PIMS Security
                                    </span>
                                    <h3 className="font-serif text-lg text-white leading-tight">
                                        Password <span className="italic text-amber-400">recovery</span>
                                    </h3>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setForgotModalOpen(false)}
                                className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                                aria-label="Close modal"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        {/* Modal Body */}
                        <div className="p-7 space-y-5">
                            <div>
                                <h4 className="text-2xl font-bold text-[#0b1727] tracking-tight">
                                    Forgot password?
                                </h4>
                                <div className="w-9 h-[3px] bg-amber-500 rounded-full mt-2 animate-auth-bar" />
                                <p className="text-slate-600 text-sm mt-3 leading-relaxed">
                                    Enter your registered email address or username below and we'll send you a secure password recovery link.
                                </p>
                            </div>
                            {flash?.status && (
                                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-emerald-800 text-sm">
                                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                                    <span className="font-medium leading-relaxed">{flash.status}</span>
                                </div>
                            )}
                            <form onSubmit={handleForgotSubmit} className="space-y-5">
                                <div>
                                    <div className="relative flex items-center border-b border-slate-300 focus-within:border-amber-600 transition-colors">
                                        <input
                                            type="text"
                                            required
                                            value={forgotForm.data.email}
                                            onChange={(e) => forgotForm.setData('email', e.target.value)}
                                            placeholder="Account email or username"
                                            aria-label="Account email or username"
                                            className="w-full bg-transparent border-0 px-0 py-3 pr-8 text-base text-slate-900 placeholder:text-slate-400 focus:ring-0 focus:outline-none"
                                        />
                                        <Mail className="w-4 h-4 text-slate-400 shrink-0 pointer-events-none" />
                                    </div>
                                    {forgotForm.errors.email && (
                                        <p className="text-rose-600 text-sm mt-1.5 font-medium">
                                            {forgotForm.errors.email}
                                        </p>
                                    )}
                                </div>
                                <button
                                    type="submit"
                                    disabled={forgotForm.processing}
                                    className="w-full py-3.5 bg-[#0b1727] hover:bg-[#14253d] text-white font-semibold text-base rounded-full shadow-lg shadow-slate-900/20 border border-amber-500/20 transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60"
                                >
                                    {forgotForm.processing ? 'Sending Recovery Link...' : 'Send Recovery Link'}
                                </button>
                            </form>
                            <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 text-sm">
                                <Link
                                    href="/forgot-password"
                                    onClick={() => setForgotModalOpen(false)}
                                    className="font-semibold text-[#0b1727] hover:text-amber-700 underline decoration-amber-500 underline-offset-4 inline-flex items-center gap-1 transition-colors"
                                >
                                    <ExternalLink className="w-4 h-4 text-amber-600" />
                                    <span>Open full recovery page</span>
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => setForgotModalOpen(false)}
                                    className="text-slate-500 hover:text-[#0b1727] font-semibold transition-colors"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Terms and Conditions & Privacy Policy Modal ── */}
            {termsModalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
                    onClick={() => setTermsModalOpen(false)}
                >
                    <div
                        className="w-full max-w-xl max-h-[85vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl text-slate-900 animate-in zoom-in-95 duration-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50/80 rounded-t-2xl">
                            <div>
                                <h3 className="font-serif font-bold text-lg text-slate-900">
                                    Terms and Conditions &amp; Archdiocesan Privacy Policy
                                </h3>
                                <p className="text-xs text-slate-600 mt-0.5">
                                    Roman Catholic Archdiocese of Lipa • Centralized Records &amp; Chancery System (RCAL PIMS)
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setTermsModalOpen(false)}
                                className="text-slate-400 hover:text-slate-600 transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-5 overflow-y-auto space-y-4 text-sm text-slate-700 leading-relaxed max-h-[60vh]">
                            <div className="p-4 bg-amber-50/70 border border-amber-200/80 rounded-xl space-y-1.5">
                                <h4 className="font-bold text-amber-950 text-sm">
                                    1. Institutional Purpose &amp; Canonical Governance
                                </h4>
                                <p className="text-slate-800">
                                    This platform is the official centralized repository of canonical and sacramental registries for the Archdiocese of Lipa. Use of this system is governed by the 1983 Code of Canon Law (specifically Canons 535 and 486–491 regarding parish registers and diocesan archives) and relevant pastoral norms.
                                </p>
                            </div>

                            <div className="space-y-1.5">
                                <h4 className="font-bold text-slate-900 text-sm">
                                    2. Data Privacy Act of 2012 (Republic Act No. 10173) Adherence
                                </h4>
                                <p>
                                    All personal data and sensitive personal information collected, processed, and maintained in this portal are treated with the highest standard of confidentiality. Data is strictly utilized for canonical verification, ecclesiastical certification, sacramental scheduling, and legitimate church administration.
                                </p>
                            </div>

                            <div className="space-y-1.5">
                                <h4 className="font-bold text-slate-900 text-sm">
                                    3. User Responsibilities &amp; Authentication Security
                                </h4>
                                <ul className="list-disc pl-4 space-y-1 text-slate-700">
                                    <li>Users are responsible for safeguarding their login credentials and preventing unauthorized access.</li>
                                    <li>Any document claim filed must belong to the record owner or an authorized representative recognized under canon and civil law.</li>
                                    <li>Falsification of sacramental requests or impersonation is subject to canonical penalties and civil prosecution under Philippine law.</li>
                                </ul>
                            </div>

                            <div className="space-y-1.5">
                                <h4 className="font-bold text-slate-900 text-sm">
                                    4. Official Certificate Issuance &amp; Immutability
                                </h4>
                                <p>
                                    Canonical register entries are permanent and strictly immutable. Certificates generated through this portal receive tamper-evident verification tokens and official Archdiocesan dry seal verification prior to physical or digital release.
                                </p>
                            </div>

                            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
                                For inquiries or data privacy concerns, contact the Archdiocesan Data Protection Office at:
                                <span className="font-mono text-slate-800 block mt-0.5 font-medium">
                                    dpo@archdioceselipa.ph • (043) 756-2572
                                </span>
                            </div>
                        </div>

                        <div className="p-4 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between rounded-b-2xl">
                            <span className="text-xs text-slate-600">Effective Date: October 2026</span>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setTermsAccepted(true);
                                        setTermsError(false);
                                        setTermsModalOpen(false);
                                    }}
                                    className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-sm transition shadow-xs"
                                >
                                    I Agree &amp; Accept Terms
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}