import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import PortalLayout from '@/Layouts/PortalLayout';
import { CertificateTemplate, PageProps } from '@/types';
import { Award, FileText, Upload, Printer, CheckCircle, RefreshCw, FileCheck, Layers, ArrowRight } from 'lucide-react';

interface Props extends PageProps {
    templates: CertificateTemplate[];
    pendingRequestsCount?: number;
    stats?: {
        open: number;
        issued: number;
        pending: number;
        rejected: number;
        total: number;
    };
}

export default function Index({ auth, templates, pendingRequestsCount = 0, stats }: Props) {
    const baptismTemplate = templates.find((t) => t.sacrament_type === 'baptism');
    const confirmationTemplate = templates.find((t) => t.sacrament_type === 'confirmation');

    return (
        <PortalLayout activeTab="certificate_templates">
            <Head title="Certificate Services & Generator" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* ── Page Header ── */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-500/10 text-amber-700 border border-amber-500/20">
                                Official Church Certificate Services
                            </span>
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#0b1727] tracking-tight">
                            Certificate Services &amp; Generator
                        </h1>
                        <div className="w-10 h-[3px] bg-amber-500 rounded-full mt-2 animate-auth-bar" />
                        <p className="text-sm text-slate-600 mt-2.5">
                            Generate and print official <strong>Baptismal</strong> and <strong>Confirmation</strong> certificates with auto-population from register records or manual editing.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
                            <Link
                                href="/certificate-templates/preview?sacrament_type=baptism"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-slate-950 hover:bg-slate-100 transition whitespace-nowrap"
                            >
                                <Printer className="w-3.5 h-3.5 text-amber-600" />
                                <span>Generator</span>
                            </Link>
                            <span className="h-4 w-px bg-slate-200" />
                            <Link
                                href="/certificate-templates/preview?mode=batch"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-slate-950 hover:bg-slate-100 transition whitespace-nowrap"
                            >
                                <Layers className="w-3.5 h-3.5 text-amber-600" />
                                <span>Batch Print</span>
                            </Link>
                        </div>

                        <Link
                            href="/certificates"
                            className="btn-primary text-xs !px-4 whitespace-nowrap"
                        >
                            <FileCheck className="w-4 h-4 text-amber-400" />
                            <span>Parishioner Claims</span>
                            <span
                                className={`px-2 py-0.5 rounded-full text-2xs font-bold transition-colors ${
                                    pendingRequestsCount > 0
                                        ? 'bg-amber-400 text-slate-950 shadow-xs'
                                        : 'bg-slate-800 text-slate-300'
                                }`}
                            >
                                {pendingRequestsCount} Pending
                            </span>
                        </Link>
                    </div>
                </div>

                {/* ── Pending Requests Alert Banner ── */}
                {pendingRequestsCount > 0 && (
                    <div className="mb-8 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                        <div className="flex items-center gap-3.5">
                            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                                <FileCheck className="w-5 h-5 text-amber-600" />
                            </div>
                            <div>
                                <div className="text-sm font-bold text-slate-900">
                                    {pendingRequestsCount} Parishioner Document {pendingRequestsCount === 1 ? 'Claim Requires' : 'Claims Require'} Review
                                </div>
                                <p className="text-xs text-slate-600 mt-0.5">
                                    There {pendingRequestsCount === 1 ? 'is 1 incoming document claim' : `are ${pendingRequestsCount} incoming document claims`} in the queue ready for verification and fulfillment.
                                </p>
                            </div>
                        </div>
                        <Link
                            href="/certificates"
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 hover:text-amber-950 underline underline-offset-4 transition shrink-0"
                        >
                            <span>Review Claims Queue</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>
                )}

                {/* ── Two Primary Sacraments Grid ── */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
                    {/* Baptismal Card */}
                    <div className="bg-white rounded-2xl border-2 border-emerald-500/30 p-6 shadow-sm hover:shadow-md transition">
                        <div className="flex items-start justify-between mb-4">
                            <div className="flex items-center gap-3.5">
                                <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                                    <FileCheck className="w-6 h-6 text-emerald-600" />
                                </div>
                                <div>
                                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                                        Sacrament of Initiation
                                    </span>
                                    <h2 className="text-lg font-bold text-slate-900">Baptismal Certificate</h2>
                                    <span className="text-xs text-slate-400">
                                        Active template: {baptismTemplate?.filename || 'default_baptism.docx'}
                                    </span>
                                </div>
                            </div>
                            <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 text-xs font-semibold rounded-lg">
                                Ready
                            </span>
                        </div>

                        <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                            Official RCAL Baptismal Certificate template featuring St. Joseph the Worker Parish header, watermark, child & parent citations, sponsor roster, and pastoral seal.
                        </p>

                        <div className="flex items-center gap-2.5 pt-4 border-t border-slate-100">
                            <Link
                                href="/certificate-templates/preview?sacrament_type=baptism"
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#0b1727] hover:bg-[#14253d] text-white font-semibold rounded-xl text-xs border border-amber-500/20 transition shadow-xs"
                            >
                                <Printer className="w-3.5 h-3.5 text-amber-400" />
                                Single Print
                            </Link>

                            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50/80 p-1 shrink-0">
                                <Link
                                    href="/certificate-templates/preview?sacrament_type=baptism&mode=batch"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-slate-950 hover:bg-white transition"
                                    title="Batch print multiple baptismal certificates into one PDF"
                                >
                                    <Layers className="w-3.5 h-3.5 text-amber-600" />
                                    Batch
                                </Link>
                                <span className="h-4 w-px bg-slate-200" />
                                <Link
                                    href="/certificate-templates/create?sacrament_type=baptism"
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-950 hover:bg-white transition"
                                    title="Upload a new DOCX template to update this certificate"
                                >
                                    <Upload className="w-3.5 h-3.5" />
                                    Template
                                </Link>
                            </div>
                        </div>
                    </div>

                    {/* Confirmation Card */}
                    <div className="bg-white rounded-2xl border-2 border-amber-500/30 p-6 shadow-sm hover:shadow-md transition">
                        <div className="flex items-start justify-between mb-4">
                            <div className="flex items-center gap-3.5">
                                <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center">
                                    <Award className="w-6 h-6 text-amber-600" />
                                </div>
                                <div>
                                    <span className="text-xs font-bold uppercase tracking-wider text-amber-600">
                                        Sacrament of Initiation
                                    </span>
                                    <h2 className="text-lg font-bold text-slate-900">Confirmation Certificate</h2>
                                    <span className="text-xs text-slate-400">
                                        Active template: {confirmationTemplate?.filename || 'default_confirmation.docx'}
                                    </span>
                                </div>
                            </div>
                            <span className="px-2.5 py-1 bg-amber-100 text-amber-800 text-xs font-semibold rounded-lg">
                                Ready
                            </span>
                        </div>

                        <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                            Official RCAL Confirmation Certificate template featuring gold jubilee filigree, confirmand registry citation, sponsor acknowledgments, and parish priest signature.
                        </p>

                        <div className="flex items-center gap-2.5 pt-4 border-t border-slate-100">
                            <Link
                                href="/certificate-templates/preview?sacrament_type=confirmation"
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#0b1727] hover:bg-[#14253d] text-white font-semibold rounded-xl text-xs border border-amber-500/20 transition shadow-xs"
                            >
                                <Printer className="w-3.5 h-3.5 text-amber-400" />
                                Single Print
                            </Link>

                            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50/80 p-1 shrink-0">
                                <Link
                                    href="/certificate-templates/preview?sacrament_type=confirmation&mode=batch"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-slate-950 hover:bg-white transition"
                                    title="Batch print multiple confirmation certificates into one PDF"
                                >
                                    <Layers className="w-3.5 h-3.5 text-amber-600" />
                                    Batch
                                </Link>
                                <span className="h-4 w-px bg-slate-200" />
                                <Link
                                    href="/certificate-templates/create?sacrament_type=confirmation"
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-950 hover:bg-white transition"
                                    title="Upload a new DOCX template to update this certificate"
                                >
                                    <Upload className="w-3.5 h-3.5" />
                                    Template
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── Guidance Note ── */}
                <div className="bg-slate-100 border border-slate-200 rounded-2xl p-5 text-sm text-slate-600">
                    <h3 className="font-bold text-slate-900 mb-1 flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-emerald-600" />
                        Default Church Templates Active
                    </h3>
                    <p>
                        The system is pre-configured with the official <strong>St. Joseph the Worker Parish</strong> DOCX certificate designs. Selecting either sacrament in the generator will auto-populate completed records from the Canonical Registers or allow you to edit all details manually before printing.
                    </p>
                </div>
            </div>
        </PortalLayout>
    );
}
