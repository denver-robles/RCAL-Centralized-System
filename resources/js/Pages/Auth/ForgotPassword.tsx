import React from 'react';
import { useForm, Link, usePage } from '@inertiajs/react';
import AuthLayout from '@/Layouts/AuthLayout';
import { PageProps } from '@/types';
import { Mail, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';

export default function ForgotPassword() {
    const { flash } = usePage<PageProps>().props;

    const { data, setData, post, processing, errors } = useForm({
        email: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/forgot-password');
    };

    return (
        <AuthLayout
            title="Forgot Password — Roman Catholic Archdiocese of Lipa"
            heading="Password recovery"
            subheading="Enter your registered email address or username. We'll send a secure reset link so you can recover access."
            heroTitleTop="Recover"
            heroTitleAccent="access."
            heroDescription="Self-service account recovery protects your canonical credentials and verifies ownership via encrypted reset tokens."
            topRightHref="/login"
            topRightLabel="Return to Sign In"
        >
            {flash?.status && (
                <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-emerald-800 text-xs">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                    <span className="font-semibold leading-relaxed">{flash.status}</span>
                </div>
            )}

            {errors.email && (
                <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2 text-rose-700 text-xs">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{errors.email}</span>
                </div>
            )}

            <form onSubmit={submit} className="space-y-6">
                <div className="relative flex items-center border-b border-slate-300 focus-within:border-amber-600 transition-colors">
                    <input
                        type="text"
                        required
                        value={data.email}
                        onChange={(e) => setData('email', e.target.value)}
                        placeholder="Email address or username"
                        aria-label="Account email or username"
                        className="w-full bg-transparent border-0 px-0 py-2.5 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-0 focus:outline-none"
                    />
                    <Mail className="w-4 h-4 text-slate-400 shrink-0 pointer-events-none" />
                </div>

                <button
                    type="submit"
                    disabled={processing}
                    className="w-full py-3 bg-[#0b1727] hover:bg-[#14253d] text-white font-semibold text-sm rounded-full shadow-lg shadow-slate-900/20 border border-amber-500/20 transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60"
                >
                    {processing ? 'Sending Recovery Link...' : 'Send Recovery Link'}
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