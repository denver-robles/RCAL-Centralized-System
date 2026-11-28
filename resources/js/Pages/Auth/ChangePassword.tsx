import React, { useState } from 'react';
import { useForm } from '@inertiajs/react';
import AuthLayout from '@/Layouts/AuthLayout';
import { Shield, Eye, EyeOff, AlertCircle } from 'lucide-react';

export default function ChangePassword() {
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm({
        password: '',
        password_confirmation: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/change-password', {
            onFinish: () => reset('password', 'password_confirmation'),
        });
    };

    return (
        <AuthLayout
            title="Set Required Password — Roman Catholic Archdiocese of Lipa"
            heading="Set new password"
            subheading="For Archdiocesan security compliance, please replace your temporary password before accessing records."
            badge={
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100/80 border border-amber-300/60 text-amber-800 text-[11px] font-bold uppercase tracking-wider">
                    <Shield className="w-3.5 h-3.5 text-amber-600" />
                    <span>First Login Security Check</span>
                </span>
            }
            heroTitleTop="Security"
            heroTitleAccent="check."
            heroDescription="Newly provisioned staff and clergy accounts require a personal password update prior to entering the canonical registry."
            topRightHref={null}
        >
            {errors.password && (
                <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2 text-rose-700 text-xs">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{errors.password}</span>
                </div>
            )}

            <form onSubmit={submit} className="space-y-6">
                <div className="relative flex items-center border-b border-slate-300 focus-within:border-amber-600 transition-colors">
                    <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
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
                    >
                        {showPassword ? <EyeOff className="w-4 h-4 text-[#0b1727]" /> : <Eye className="w-4 h-4" />}
                    </button>
                </div>

                <div className="relative flex items-center border-b border-slate-300 focus-within:border-amber-600 transition-colors">
                    <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        minLength={8}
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
                    className="w-full py-3 bg-[#0b1727] hover:bg-[#14253d] text-white font-semibold text-sm rounded-full shadow-lg shadow-slate-900/20 border border-amber-500/20 transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60"
                >
                    {processing ? 'Updating Password...' : 'Save & Continue'}
                </button>
            </form>
        </AuthLayout>
    );
}