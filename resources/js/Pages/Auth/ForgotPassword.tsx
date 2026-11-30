import React from 'react';
import { useForm, Link, usePage } from '@inertiajs/react';
import AuthLayout from '@/Layouts/AuthLayout';
import { PageProps } from '@/types';
import { UserCheck, ArrowLeft, CheckCircle2, AlertCircle, KeyRound, Mail, Phone } from 'lucide-react';

export default function ForgotPassword() {
    const { flash } = usePage<PageProps>().props;

    const { data, setData, post, processing, errors } = useForm({
        identifier: '',
    });
    const emailError = (errors as unknown as { email?: string }).email;

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/forgot-password');
    };

    return (
        <AuthLayout
            title="Forgot Password — Roman Catholic Archdiocese of Lipa"
            heading="Reset Password"
            subheading="Enter your username, registered Gmail/email, or contact number. A new password will be generated and dispatched to your registered email address."
            heroTitleTop="Recover"
            heroTitleAccent="access."
            heroDescription="Self-service account recovery automatically generates new credentials and delivers them securely to your verified Gmail inbox."
            topRightHref="/login"
            topRightLabel="Return to Sign In"
        >
            {flash?.status && (
                <div className="mb-5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3 text-emerald-800 text-xs shadow-xs animate-auth-step">
                    <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 mt-0.5" />
                    <div className="space-y-1">
                        <p className="font-bold text-emerald-900 text-sm">New Credentials Dispatched</p>
                        <p className="font-medium leading-relaxed">{flash.status}</p>
                    </div>
                </div>
            )}

            {flash?.dev_password && (
                <div className="mb-5 p-4 rounded-xl bg-amber-50 border border-amber-300 flex items-start gap-3 text-amber-950 text-xs shadow-xs animate-auth-step">
                    <KeyRound className="w-5 h-5 shrink-0 text-amber-700 mt-0.5" />
                    <div className="space-y-2">
                        <p className="font-bold text-amber-900 text-sm">Development / Log Mailer Active</p>
                        <p className="text-amber-800 leading-relaxed">
                            Because <code className="bg-amber-100 px-1 py-0.5 rounded font-mono text-amber-900">MAIL_MAILER=log</code> is set in your <code className="bg-amber-100 px-1 py-0.5 rounded font-mono text-amber-900">.env</code>, outgoing emails are recorded in <code className="bg-amber-100 px-1 py-0.5 rounded font-mono text-amber-900">storage/logs/laravel.log</code> instead of sent over the web.
                        </p>
                        <div className="p-3 bg-white rounded-lg border border-amber-200 shadow-2xs">
                            <span className="block text-[11px] font-bold uppercase tracking-wider text-amber-800 mb-1">
                                Your New Generated Password:
                            </span>
                            <span className="font-mono font-bold text-base text-amber-950 tracking-wider select-all">
                                {flash.dev_password}
                            </span>
                        </div>
                    </div>
                </div>
            )}

            {(errors.identifier || emailError) && (
                <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2.5 text-rose-700 text-xs shadow-xs animate-auth-step">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span className="font-medium">{errors.identifier || emailError}</span>
                </div>
            )}

            <form onSubmit={submit} className="space-y-6">
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                        Username, Email (Gmail), or Contact Number
                    </label>
                    <div className="relative flex items-center border-b-2 border-slate-300 focus-within:border-amber-600 transition-colors">
                        <input
                            type="text"
                            required
                            autoFocus
                            value={data.identifier}
                            onChange={(e) => setData('identifier', e.target.value)}
                            placeholder="e.g. maria.santos, parishioner@gmail.com, or 09171234567"
                            aria-label="Username, Gmail, or Contact Number"
                            className="w-full bg-transparent border-0 px-0 py-2.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-0 focus:outline-none"
                        />
                        <div className="flex items-center gap-1.5 text-slate-400 shrink-0 pointer-events-none">
                            <UserCheck className="w-4 h-4" />
                        </div>
                    </div>
                    <div className="flex items-center gap-4 text-[11px] text-slate-500 mt-2">
                        <span className="flex items-center gap-1">
                            <Mail className="w-3 h-3 text-amber-600" /> Gmail / Email
                        </span>
                        <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3 text-amber-600" /> Contact Number
                        </span>
                        <span className="flex items-center gap-1">
                            <KeyRound className="w-3 h-3 text-amber-600" /> Username
                        </span>
                    </div>
                </div>

                <button
                    type="submit"
                    disabled={processing}
                    className="w-full py-3 bg-[#0b1727] hover:bg-[#14253d] text-amber-400 hover:text-amber-300 font-semibold text-sm rounded-full shadow-lg shadow-slate-900/20 border border-amber-500/20 transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60 flex items-center justify-center gap-2"
                >
                    <KeyRound className="w-4 h-4" />
                    <span>{processing ? 'Generating New Password...' : 'Generate & Send New Password'}</span>
                </button>
            </form>

            <p className="text-center text-xs text-slate-600 mt-6">
                Remember your password?{' '}
                <Link
                    href="/login"
                    className="font-bold text-[#0b1727] hover:text-amber-700 underline decoration-amber-500 underline-offset-4 transition-colors inline-flex items-center gap-1"
                >
                    <ArrowLeft className="w-3 h-3" />
                    <span>Sign in</span>
                </Link>
            </p>
        </AuthLayout>
    );
}
