import React from 'react';
import { Link } from '@inertiajs/react';
import AuthLayout from '@/Layouts/AuthLayout';
import { PageProps } from '@/types';
import VerifyIdButton from '@/Components/VerifyIdButton';
import { Lock, FileText, Camera, Sparkles } from 'lucide-react';

interface Props extends PageProps {
    status?: string;
}

export default function VerifyIdentity({ auth }: Props) {
    const user = auth.user;

    return (
        <AuthLayout
            title="Verify Government ID — Archdiocese of Lipa"
            wide
            heading="Verify your identity"
            subheading={`Welcome, ${user?.display_name || user?.username}. Under RA 10173 and Canon Law (Can. 535), official church certificate issuance requires verifying the requester's legitimate identity.`}
            badge={
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100/80 border border-amber-300/60 text-amber-800 text-[11px] font-bold uppercase tracking-wider">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>Onboarding Step 2 of 2 • Identity Verification</span>
                </span>
            }
            heroTitleTop="Trusted"
            heroTitleAccent="verification."
            heroDescription="Quick identity verification safeguards canonical registers against unauthorized claims and streamlines future certificate releases."
            topRightHref="/portal/dashboard"
            topRightLabel="Skip to Dashboard"
        >
            <div className="my-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl bg-white/80 border border-slate-200 flex flex-col items-center text-center shadow-2xs">
                    <div className="w-9 h-9 rounded-full bg-amber-100 text-[#0b1727] flex items-center justify-center mb-2">
                        <FileText className="w-4 h-4 text-amber-700" />
                    </div>
                    <h4 className="font-bold text-[#0b1727] text-xs">Valid Photo ID</h4>
                    <p className="text-slate-500 text-[11px] mt-1 leading-tight">
                        Passport, PhilID, Driver's License, or UMID
                    </p>
                </div>

                <div className="p-4 rounded-2xl bg-white/80 border border-slate-200 flex flex-col items-center text-center shadow-2xs">
                    <div className="w-9 h-9 rounded-full bg-amber-100 text-[#0b1727] flex items-center justify-center mb-2">
                        <Camera className="w-4 h-4 text-amber-700" />
                    </div>
                    <h4 className="font-bold text-[#0b1727] text-xs">Quick Selfie</h4>
                    <p className="text-slate-500 text-[11px] mt-1 leading-tight">
                        Instant biometric match to prevent fraud
                    </p>
                </div>

                <div className="p-4 rounded-2xl bg-white/80 border border-slate-200 flex flex-col items-center text-center shadow-2xs">
                    <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mb-2">
                        <Lock className="w-4 h-4" />
                    </div>
                    <h4 className="font-bold text-[#0b1727] text-xs">Stripe Protected</h4>
                    <p className="text-slate-500 text-[11px] mt-1 leading-tight">
                        256-bit TLS encrypted verification
                    </p>
                </div>
            </div>

            <div className="flex flex-col items-center gap-4 pt-2">
                <VerifyIdButton
                    buttonText="Verify with Stripe Identity"
                    loadingText="Connecting to Stripe Identity..."
                    variant="amber"
                    className="w-full py-3.5 text-sm rounded-full text-center"
                />

                <Link
                    href="/portal/dashboard"
                    className="text-xs text-slate-600 hover:text-[#0b1727] underline decoration-amber-500 underline-offset-4 font-semibold transition"
                >
                    I'll verify later — Proceed to Parishioner Dashboard
                </Link>
                <span className="text-[11px] text-slate-400 text-center">
                    You can initiate verification anytime from your portal dashboard.
                </span>
            </div>
        </AuthLayout>
    );
}