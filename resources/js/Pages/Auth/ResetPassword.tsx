import React, { useState } from 'react';
import { useForm, Link } from '@inertiajs/react';
import AuthLayout from '@/Layouts/AuthLayout';
import { Mail, Eye, EyeOff, AlertCircle, ArrowLeft } from 'lucide-react';

interface Props {
    token: string;
    email?: string;
}

export default function ResetPassword({ token, email = '' }: Props) {
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm({
        token: token,
        email: email,
        password: '',
        password_confirmation: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/reset-password', {
            onFinish: () => reset('password', 'password_confirmation'),
        });
    };

    return (
        <AuthLayout
            title="Reset Password — Roman Catholic Archdiocese of Lipa"
            heading="Reset password"
            subheading="Create a strong, unique password (minimum 8 characters) for your canonical account."
            heroTitleTop="Set a new"
            heroTitleAccent="password."
            heroDescription="Your recovery token has been verified. Choose a secure new password to restore full access to your parish records."
            topRightHref="/login"
            topRightLabel="Return to Sign In"
        >
            {errors.email && (
                <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2 text-rose-700 text-xs">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{errors.email}</span>
                </div>
            )}

            <form onSubmit={submit} className="space-y-5">
                <div className="relative flex items-center border-b border-slate-300 focus-within:border-amber-600 transition-colors">
                    <input
                        type="email"
                        required
                        value={data.email}
                        onChange={(e) => setData('email', e.target.value)}
                        placeholder="Account email"
                        aria-label="Account email"
                        className="w-full bg-transparent border-0 px-0 py-2.5 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-0 focus:outline-none"
                    />
                    <Mail className="w-4 h-4 text-slate-400 shrink-0 pointer-events-none" />
                </div>

                <div>
                    <div className="relative flex items-center border-b border-slate-300 focus-within:border-amber-600 transition-colors">
                        <input
                            type={showPassword ? 'text' : 'password'}
                            required
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            placeholder="New password (min 8 characters)"
                            aria-label="New password"
                            className="w-full bg-transparent border-0 px-0 py-2.5 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-0 focus:outline-none"
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="p-1 text-slate-400 hover:text-[#0b1727] transition-colors focus:outline-none"
                            title={showPassword ? 'Hide password' : 'Show password'}
                        >
                            {showPassword ? <EyeOff className="w-4 h-4 text-[#0b1727]" /> : <Eye className="w-4 h-4" />}
                        </button>
                    </div>
                    {errors.password && (
                        <p className="text-rose-600 text-xs mt-1.5 font-medium">{errors.password}</p>
                    )}
                </div>

                <div className="relative flex items-center border-b border-slate-300 focus-within:border-amber-600 transition-colors">
                    <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        value={data.password_confirmation}
                        onChange={(e) => setData('password_confirmation', e.target.value)}
                        placeholder="Confirm new password"
                        aria-label="Confirm new password"
                        className="w-full bg-transparent border-0 px-0 py-2.5 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-0 focus:outline-none"
                    />
                    <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="p-1 text-slate-400 hover:text-[#0b1727] transition-colors focus:outline-none"
                        title={showConfirmPassword ? 'Hide password' : 'Show password'}
                    >
                        {showConfirmPassword ? (
                            <EyeOff className="w-4 h-4 text-[#0b1727]" />
                        ) : (
                            <Eye className="w-4 h-4" />
                        )}
                    </button>
                </div>

                <button
                    type="submit"
                    disabled={processing}
                    className="w-full py-3 bg-[#0b1727] hover:bg-[#14253d] text-white font-semibold text-sm rounded-full shadow-lg shadow-slate-900/20 border border-amber-500/20 transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60 mt-2"
                >
                    {processing ? 'Updating Password...' : 'Reset & Save Password'}
                </button>
            </form>

            <p className="text-center text-xs text-slate-600 mt-6">
                <Link
                    href="/login"
                    className="font-bold text-[#0b1727] hover:text-amber-700 underline decoration-amber-500 underline-offset-4 transition-colors inline-flex items-center gap-1"
                >
                    <ArrowLeft className="w-3 h-3" />
                    <span>Return to Sign in</span>
                </Link>
            </p>
        </AuthLayout>
    );
}