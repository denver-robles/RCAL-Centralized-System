import React, { useEffect } from 'react';
import { Link, router } from '@inertiajs/react';
import AuthLayout from '@/Layouts/AuthLayout';
import { PageProps } from '@/types';
import VerifyIdButton from '@/Components/VerifyIdButton';
import { Clock, Shield, ShieldAlert, ShieldCheck, ArrowRight, RefreshCw } from 'lucide-react';

interface Props extends PageProps {
    status: 'verified' | 'pending' | 'requires_input' | 'unverified' | string;
}

export default function IdentityStatus({ auth, status = 'unverified' }: Props) {
    const user = auth.user;

    useEffect(() => {
        if (status === 'pending') {
            const timer = setTimeout(() => {
                router.reload({ only: ['status', 'auth'] });
            }, 4000);
            return () => clearTimeout(timer);
        }
    }, [status]);

    const heading =
        status === 'verified'
            ? 'Verification successful'
            : status === 'pending'
            ? 'Verification in progress'
            : status === 'requires_input'
            ? 'Needs review'
            : 'Identity not verified';

    return (
        <AuthLayout
            title="Verification Status — Archdiocese of Lipa"
            heading={heading}
            heroTitleTop="Identity"
            heroTitleAccent="status."
            heroDescription="Verified parishioner accounts gain streamlined access to sacramental certificate claims and parish office services."
            topRightHref="/portal/dashboard"
            topRightLabel="Go to Dashboard"
        >
            <div className="animate-auth-step">
                {status === 'verified' && (
                    <div className="space-y-5">
                        <div className="flex items-center gap-3 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                            <ShieldCheck className="w-7 h-7 text-emerald-600 shrink-0" />
                            <p className="text-xs leading-relaxed">
                                Thank you, <strong>{user?.display_name || user?.username}</strong>. Your government ID has been verified. You now have full clearance for certificate requests and appointments.
                            </p>
                        </div>

                        <div className="flex flex-col items-center gap-3">
                            <Link
                                href="/portal/dashboard"
                                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#0b1727] hover:bg-[#14253d] text-white font-semibold rounded-full text-sm shadow-lg shadow-slate-900/20 border border-amber-500/20 transition-all"
                            >
                                <span>Proceed to Dashboard</span>
                                <ArrowRight className="w-4 h-4 text-amber-400" />
                            </Link>
                            <Link
                                href="/portal/requests/create"
                                className="text-xs text-amber-700 hover:text-amber-800 font-bold underline decoration-amber-500 underline-offset-4"
                            >
                                File a Church Document Claim Now →
                            </Link>
                        </div>
                    </div>
                )}

                {status === 'pending' && (
                    <div className="space-y-5">
                        <div className="flex items-center gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900">
                            <Clock className="w-7 h-7 text-amber-600 animate-pulse shrink-0" />
                            <p className="text-xs leading-relaxed">
                                Stripe is processing your verification documents. This page refreshes automatically once verified, or you may return to your dashboard.
                            </p>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3">
                            <button
                                type="button"
                                onClick={() => router.reload({ only: ['status', 'auth'] })}
                                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#0b1727] hover:bg-[#14253d] text-white font-semibold rounded-full text-xs transition"
                            >
                                <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                                <span>Refresh Status</span>
                            </button>
                            <Link
                                href="/portal/dashboard"
                                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold rounded-full text-xs transition"
                            >
                                <span>Go to Dashboard</span>
                            </Link>
                        </div>
                    </div>
                )}

                {status === 'requires_input' && (
                    <div className="space-y-5">
                        <div className="flex items-center gap-3 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900">
                            <ShieldAlert className="w-7 h-7 text-rose-600 shrink-0" />
                            <p className="text-xs leading-relaxed">
                                The uploaded document could not be verified (e.g. glare, blur, or unreadable text). Please take a clear photo of a valid government ID and try again.
                            </p>
                        </div>

                        <div className="flex flex-col items-center gap-3">
                            <VerifyIdButton
                                buttonText="Retry Stripe Verification"
                                variant="amber"
                                className="w-full py-3 rounded-full"
                            />
                            <Link
                                href="/portal/dashboard"
                                className="text-xs text-slate-600 hover:text-[#0b1727] underline underline-offset-4 font-semibold"
                            >
                                Return to Parishioner Dashboard
                            </Link>
                        </div>
                    </div>
                )}

                {status === 'unverified' && (
                    <div className="space-y-5">
                        <div className="flex items-center gap-3 p-4 rounded-2xl bg-white border border-slate-200 text-slate-700">
                            <Shield className="w-7 h-7 text-slate-500 shrink-0" />
                            <p className="text-xs leading-relaxed">
                                Verify your identity with a valid government-issued ID to unlock certified document requests and full portal features.
                            </p>
                        </div>

                        <div className="flex flex-col items-center gap-3">
                            <VerifyIdButton
                                buttonText="Verify Government ID"
                                variant="amber"
                                className="w-full py-3 rounded-full"
                            />
                            <Link
                                href="/portal/dashboard"
                                className="text-xs text-slate-600 hover:text-[#0b1727] underline underline-offset-4 font-semibold"
                            >
                                Skip to Dashboard
                            </Link>
                        </div>
                    </div>
                )}
            </div>
        </AuthLayout>
    );
}