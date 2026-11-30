import React, { useState, useEffect } from 'react';
import { Head, Link } from '@inertiajs/react';
import PortalLayout from '@/Layouts/PortalLayout';
import StatusBadge from '@/Components/StatusBadge';
import DataTable from '@/Components/DataTable';
import VerifyIdButton from '@/Components/VerifyIdButton';
import FaceEnrollmentModal from '@/Components/FaceEnrollmentModal';
import { DocumentRequest, PageProps, SacramentSchedule } from '@/types';
import {
    formatSacramentDate,
    formatSacramentTime,
    parseSacramentDate,
} from '@/utils/date';
import {
    FileText,
    Calendar,
    Plus,
    ShieldCheck,
    ShieldAlert,
    CheckCircle2,
    Clock,
    Award,
    X,
    ArrowRight,
    Church,
    AlertCircle,
    Layers,
    UserCheck,
    CreditCard,
    FileCheck,
    HelpCircle,
    ChevronRight,
    MapPin,
    User as UserIcon,
    ScanFace,
    Bell,
    CheckSquare,
    MessageSquare,
    Download,
    Eye,
} from 'lucide-react';

interface Props extends PageProps {
    documentRequests: DocumentRequest[];
    schedules: SacramentSchedule[];
    metrics?: {
        total_claims: number;
        processing_claims: number;
        ready_claims: number;
        completed_claims: number;
        upcoming_schedules: number;
    };
    sacramentCounts?: {
        baptism: number;
        confirmation: number;
        marriage: number;
        death: number;
    };
}

export default function Dashboard({ auth, documentRequests, schedules, metrics, sacramentCounts }: Props) {
    const [selectedDoc, setSelectedDoc] = useState<DocumentRequest | null>(null);
    const [selectedNoticeSchedule, setSelectedNoticeSchedule] = useState<SacramentSchedule | null>(null);
    const [previewAttachment, setPreviewAttachment] = useState<any>(null);
    const [faceModalOpen, setFaceModalOpen] = useState(false);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setSelectedDoc(null);
                setSelectedNoticeSchedule(null);
                setPreviewAttachment(null);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    const getNeededDocuments = (checklist?: Record<string, boolean> | null): string[] => {
        if (!checklist) return [];
        const labels: Record<string, string> = {
            baptism_subject: "Candidate's Catholic Baptismal Certificate",
            confirmation_witnesses: 'Confirmation Certificate of Witnesses / Godparents',
            marriage_parents: 'Marriage Certificate of Parents (if married)',
            baptism_parents: 'Catholic Baptismal Certificate of Parents (if not married)',
            baptismal_permit: 'Parish Permit / Endorsement (Territorial Jurisdiction)',
            psa_birth_cert: "Child's / Subject's PSA Birth Certificate",

            // Marriage / Matrimony documents
            marriage_baptismal_cert: 'Original Baptismal Certificate (For Marriage Purposes)',
            marriage_confirmation_cert: 'Original Confirmation Certificate (For Marriage Purposes)',
            marriage_psa_birth: 'PSA Birth Certificate (Photocopy)',
            marriage_cenomar: 'PSA CENOMAR (Certificate of No Marriage)',
            marriage_interview_form: 'Canonical Pre-Nuptial Interview Form',
            marriage_banns: 'Marriage Banns (Publication in Parish)',
            marriage_permit: 'Marriage Permit (Territorial Endorsement)',
            marriage_license: 'Marriage License (from City / Municipal Civil Registrar)',
            marriage_singleness: 'Certificate of Freedom to Marry / Singleness (OFW / Foreign National)',
            marriage_precana: 'Pre-Cana Seminar Certificate',
            marriage_couple_pic: 'Two (2) copies of 4R Couple Picture (Colored Photo)',
        };
        return Object.entries(checklist)
            .filter(([_, needed]) => Boolean(needed))
            .map(([key]) => labels[key] || key.replace(/_/g, ' '));
    };

    const getDocTypeLabel = (type: string) => {
        switch (type) {
            case 'psa_birth_cert': return "Child's / Subject's PSA Birth Certificate";
            case 'baptismal_cert_subject': return "Candidate's Catholic Baptismal Certificate";
            case 'confirmation_cert_godparents': return "Confirmation / Marriage Certificate of Godparent(s)";
            case 'confirmation_permit': return "Confirmation Permit (Territorial Jurisdiction)";
            case 'marriage_cert_parents': return "Parents' Marriage Certificate";
            case 'baptismal_cert_father': return "Father's Catholic Baptismal Certificate";
            case 'baptismal_cert_mother': return "Mother's Catholic Baptismal Certificate";
            case 'baptismal_cert_parents': return "Parents' Baptismal Certificate";
            case 'baptismal_permit': return "Baptismal Permit (Territorial Jurisdiction)";
            case 'gov_id': return "Government Issued ID";
            case 'cenomar': return "PSA CENOMAR";
            case 'prev_certificate': return "Previous Canonical Certificate";
            default: return type.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
        }
    };

    const schedulesWithNotice = schedules.filter((s) => {
        const hasNeededDocs = getNeededDocuments(s.document_checklist).length > 0;
        const hasNotes = Boolean(s.staff_notes && s.staff_notes.trim());
        const hasPriceNotice = Boolean(s.amount ?? s.donation_amount ?? s.specific_data?.amount ?? s.specific_data?.donation_amount);
        return (hasNeededDocs || hasNotes || hasPriceNotice) && !['completed', 'cancelled'].includes(s.status);
    });

    const getStepDetails = (status: string) => {
        switch (status) {
            case 'submitted':
                return { step: 1, percent: 20, label: 'Submitted', desc: 'Filing received by secretariat' };
            case 'under_review':
                return { step: 2, percent: 40, label: 'Under Review', desc: 'Ledger record being verified' };
            case 'processing':
                return { step: 3, percent: 60, label: 'Processing', desc: 'Curia preparation & dry seal' };
            case 'ready':
                return { step: 4, percent: 80, label: 'Ready for Collection', desc: 'Available at parish secretariat' };
            case 'completed':
                return { step: 5, percent: 100, label: 'Completed', desc: 'Officially released to requester' };
            case 'rejected':
                return { step: 0, percent: 0, label: 'Disapproved', desc: 'Canonical requirements not met' };
            default:
                return { step: 1, percent: 20, label: 'Submitted', desc: 'Filing received' };
        }
    };

    const derivedMetrics = metrics || {
        total_claims: documentRequests.length,
        processing_claims: documentRequests.filter((d) =>
            ['submitted', 'under_review', 'processing'].includes(d.status)
        ).length,
        ready_claims: documentRequests.filter((d) => d.status === 'ready').length,
        completed_claims: documentRequests.filter((d) => d.status === 'completed').length,
        upcoming_schedules: schedules.filter((s) => ['requested', 'confirmed'].includes(s.status)).length,
    };

    const derivedCounts = sacramentCounts || {
        baptism: documentRequests.filter((d) => d.sacrament_type === 'baptism').length,
        confirmation: documentRequests.filter((d) => d.sacrament_type === 'confirmation').length,
        marriage: documentRequests.filter((d) => d.sacrament_type === 'marriage').length,
        death: documentRequests.filter((d) => d.sacrament_type === 'death').length,
    };

    return (
        <PortalLayout
            title="Parishioner Self-Service Portal"
            subtitle={`Welcome back, ${
                auth.user?.display_name || auth.user?.username
            }. Track your canonical certificate claims, review liturgical appointments, and manage sacramental records.`}
            activeTab="portal"
        >
            <Head title="Parishioner Dashboard - RCAL PIMS" />

            <div className="space-y-6">
                {/* Action Welcome Banner */}
                <div className="bg-[#0b1727] border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6 text-white relative overflow-hidden">
                    <div className="hidden lg:block absolute -top-20 -right-20 w-72 h-72 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
                    <div className="relative z-10 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-semibold">
                                <Church className="w-3.5 h-3.5" />
                                <span>Roman Catholic Archdiocese of Lipa</span>
                            </div>
                            {auth.user?.identity_status === 'verified' ? (
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-semibold">
                                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                                    <span>Government ID Verified</span>
                                </div>
                            ) : auth.user?.identity_status === 'pending' ? (
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-semibold">
                                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                                    <span>ID Verification In Review</span>
                                </div>
                            ) : (
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-300 text-xs font-semibold">
                                    <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                                    <span>ID Not Verified</span>
                                </div>
                            )}

                            {/* Biometric Face++ Status Pill */}
                            {auth.user?.has_face_reference ? (
                                <div
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-semibold"
                                    title="Biometric Face ID is canonically registered and permanently sealed"
                                >
                                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                                    <span>Face ID Verified &amp; Sealed</span>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => setFaceModalOpen(true)}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-semibold transition cursor-pointer"
                                    title="Enroll your Face++ reference photo for fast sign-in"
                                >
                                    <ScanFace className="w-3.5 h-3.5 text-amber-400" />
                                    <span>Enroll Face ID</span>
                                </button>
                            )}
                        </div>
                        <h2 className="font-serif text-xl sm:text-2xl font-bold text-white tracking-tight">
                            Canonical Records &amp; Sacramental Claims
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
                            Request certified ecclesiastical copies of your Baptism, Confirmation, Marriage, or Death records. Track each verification stage in real-time under Republic Act 10173 (Data Privacy Act of 2012).
                        </p>
                    </div>

                    <div className="relative z-10 flex flex-wrap items-center gap-3 shrink-0">
                        <Link
                            href="/portal/requests/create"
                            className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-full text-xs sm:text-sm shadow-md transition-all duration-150 hover:-translate-y-0.5"
                        >
                            <Plus className="w-4 h-4" />
                            <span>File Document Claim</span>
                        </Link>
                        <Link
                            href="/portal/schedule-requests/create"
                            className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/10 hover:bg-white/15 text-white border border-white/15 font-semibold rounded-full text-xs sm:text-sm shadow-md transition-all duration-150"
                        >
                            <Calendar className="w-4 h-4 text-amber-400" />
                            <span>Book Ceremony</span>
                        </Link>
                        {!auth.user?.has_face_reference && (
                            <button
                                type="button"
                                onClick={() => setFaceModalOpen(true)}
                                className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/10 hover:bg-white/15 text-white border border-white/15 font-semibold rounded-full text-xs sm:text-sm shadow-md transition-all duration-150 cursor-pointer"
                                title="Enroll your Face++ reference photo for fast sign-in"
                            >
                                <ScanFace className="w-4 h-4 text-amber-400" />
                                <span>Enroll Face ID</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Identity Verification Prompt Card (Shown when user is unverified, pending, or requires input) */}
                {auth.user?.identity_status !== 'verified' && (
                    <div className="bg-gradient-to-r from-amber-50 via-white to-amber-50/50 border-2 border-amber-300/80 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                        <div className="flex items-start gap-4">
                            <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                                {auth.user?.identity_status === 'pending' ? (
                                    <Clock className="w-6 h-6 animate-pulse" />
                                ) : auth.user?.identity_status === 'requires_input' ? (
                                    <ShieldAlert className="w-6 h-6 text-rose-600" />
                                ) : (
                                    <ShieldCheck className="w-6 h-6" />
                                )}
                            </div>
                            <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                    <h3 className="font-serif font-bold text-base text-slate-900">
                                        {auth.user?.identity_status === 'pending'
                                            ? 'Stripe Verification In Progress'
                                            : auth.user?.identity_status === 'requires_input'
                                            ? 'Verification Requires Attention'
                                            : 'Verify Government ID (Stripe Identity)'}
                                    </h3>
                                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                                        RA 10173 • Can. 535
                                    </span>
                                </div>
                                <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
                                    {auth.user?.identity_status === 'pending' ? (
                                        <>
                                            Your documents were submitted and are being reviewed by Stripe. You can{' '}
                                            <Link href="/identity/status" className="text-amber-800 font-bold underline">
                                                check status here
                                            </Link>
                                            .
                                        </>
                                    ) : auth.user?.identity_status === 'requires_input' ? (
                                        'Stripe could not clearly verify your previous submission. Please retry with a valid photo ID (Passport, PhilID, Driver\'s License, UMID) to unlock full certificate issuance.'
                                    ) : (
                                        'Official ecclesiastical certificate claims require verification of your government-issued ID to protect personal records under the Philippine Data Privacy Act.'
                                    )}
                                </p>
                            </div>
                        </div>

                        <div className="shrink-0 flex items-center gap-3">
                            {auth.user?.identity_status === 'pending' ? (
                                <Link
                                    href="/identity/status"
                                    className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-xl text-xs transition shadow-xs"
                                >
                                    Check Status
                                </Link>
                            ) : (
                                <VerifyIdButton
                                    buttonText={
                                        auth.user?.identity_status === 'requires_input'
                                            ? 'Retry ID Verification'
                                            : 'Verify Government ID'
                                    }
                                    variant="amber"
                                    className="text-xs uppercase tracking-wider font-bold py-2.5 px-4"
                                />
                            )}
                        </div>
                    </div>
                )}

                {/* Parishioner KPI Summary Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Card 1: Total Claims */}
                    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-600 flex items-center justify-center shrink-0">
                            <FileText className="w-6 h-6" />
                        </div>
                        <div className="min-w-0">
                            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                                Total Claims
                            </span>
                            <span className="text-2xl font-serif font-black text-slate-900 leading-tight block">
                                {derivedMetrics.total_claims}
                            </span>
                            <span className="text-[11px] text-slate-500 truncate block">
                                Filed requests
                            </span>
                        </div>
                    </div>

                    {/* Card 2: Under Processing */}
                    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-sky-500/15 border border-sky-400/30 text-sky-600 flex items-center justify-center shrink-0">
                            <Clock className="w-6 h-6" />
                        </div>
                        <div className="min-w-0">
                            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                                In Processing
                            </span>
                            <span className="text-2xl font-serif font-black text-slate-900 leading-tight block">
                                {derivedMetrics.processing_claims}
                            </span>
                            <span className="text-[11px] text-sky-600 font-medium truncate block">
                                Canonical ledger matching
                            </span>
                        </div>
                    </div>

                    {/* Card 3: Ready for Collection */}
                    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-600 flex items-center justify-center shrink-0">
                            <Award className="w-6 h-6" />
                        </div>
                        <div className="min-w-0">
                            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                                Ready for Pickup
                            </span>
                            <span className="text-2xl font-serif font-black text-emerald-700 leading-tight block">
                                {derivedMetrics.ready_claims}
                            </span>
                            <span className="text-[11px] text-emerald-600 font-medium truncate block">
                                Available at Parish Office
                            </span>
                        </div>
                    </div>

                    {/* Card 4: Upcoming Ceremonies */}
                    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-indigo-500/15 border border-indigo-400/30 text-indigo-600 flex items-center justify-center shrink-0">
                            <Calendar className="w-6 h-6" />
                        </div>
                        <div className="min-w-0">
                            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                                Appointments
                            </span>
                            <span className="text-2xl font-serif font-black text-slate-900 leading-tight block">
                                {derivedMetrics.upcoming_schedules}
                            </span>
                            <span className="text-[11px] text-slate-500 truncate block">
                                Sacrament ceremonies
                            </span>
                        </div>
                    </div>
                </div>

                {/* Sacramental Claims Distribution Pills */}
                {derivedMetrics.total_claims > 0 && (
                    <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 text-slate-700 font-semibold">
                            <Layers className="w-4 h-4 text-amber-500" />
                            <span>Your Claimed Sacrament Distribution:</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-medium">
                                Baptism: <strong>{derivedCounts.baptism}</strong>
                            </span>
                            <span className="px-2.5 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-200 font-medium">
                                Confirmation: <strong>{derivedCounts.confirmation}</strong>
                            </span>
                            <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-medium">
                                Marriage: <strong>{derivedCounts.marriage}</strong>
                            </span>
                            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-medium">
                                Death: <strong>{derivedCounts.death}</strong>
                            </span>
                        </div>
                    </div>
                )}

                {/* Section 1: Active Document Claims & Certificate Requests */}
                <DataTable<DocumentRequest>
                    title={
                        <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-700 flex items-center justify-center shrink-0">
                                <FileText className="w-4 h-4" />
                            </div>
                            <span>Document Claims &amp; Certificate Requests</span>
                        </div>
                    }
                    subtitle="Official submissions requiring ledger verification & seal affixing"
                    headerRight={
                        <Link
                            href="/portal/requests/create"
                            className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-xs shadow-2xs transition-colors"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            <span>New Claim</span>
                        </Link>
                    }
                    compact
                    mode="client"
                    data={documentRequests}
                    rowKey={(doc) => doc.id}
                    itemLabel="claims"
                    searchPlaceholder="Search tracking code, sacrament, or name..."
                    filterFields={[
                        {
                            key: 'sacrament_type',
                            label: 'Sacrament',
                            type: 'select',
                            placement: 'inline',
                            allValue: '',
                            allLabel: 'All Sacraments',
                            options: [
                                { value: 'baptism', label: 'Baptism' },
                                { value: 'confirmation', label: 'Confirmation' },
                                { value: 'marriage', label: 'Marriage' },
                                { value: 'death', label: 'Death' },
                            ],
                        },
                        {
                            key: 'status',
                            label: 'Status',
                            type: 'select',
                            placement: 'inline',
                            allValue: '',
                            allLabel: 'All Statuses',
                            options: [
                                { value: 'submitted', label: 'Submitted' },
                                { value: 'under_review', label: 'Being Verified' },
                                { value: 'processing', label: 'Processing' },
                                { value: 'ready', label: 'Ready for Pickup' },
                                { value: 'completed', label: 'Completed' },
                                { value: 'rejected', label: 'Rejected' },
                            ],
                        },
                    ]}
                    groupOptions={[
                        {
                            value: 'status',
                            label: 'Status',
                            getGroup: (doc) => ({ key: doc.status, label: doc.status.toUpperCase() }),
                        },
                        {
                            value: 'sacrament_type',
                            label: 'Sacrament',
                            getGroup: (doc) => ({
                                key: doc.sacrament_type || 'other',
                                label: (doc.sacrament_type || 'other').toUpperCase(),
                            }),
                        },
                    ]}
                    emptyIcon={<FileText className="w-10 h-10 text-slate-300" />}
                    emptyTitle="You have not filed any document claims yet."
                    emptyAction={
                        <Link
                            href="/portal/requests/create"
                            className="inline-flex items-center gap-1.5 text-amber-700 font-semibold hover:underline text-xs"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            File your first church record claim now
                        </Link>
                    }
                    columns={[
                        {
                            key: 'tracking_code',
                            label: 'Tracking Code',
                            sortable: true,
                            render: (doc) => (
                                <div>
                                    <div className="font-mono font-bold text-slate-900 tracking-tight text-xs">{doc.tracking_code}</div>
                                    <div className="flex flex-wrap gap-1 mt-1">
                                        {doc.internal_note?.toLowerCase().includes('staff') ||
                                        doc.internal_note?.toLowerCase().includes('parish') ? (
                                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-blue-50 text-blue-700 border border-blue-200 font-medium">
                                                Desk Filing
                                            </span>
                                        ) : (
                                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600 border border-slate-200 font-medium">
                                                Online Claim
                                            </span>
                                        )}
                                        {doc.certificate_request_id && (
                                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-amber-50 text-amber-800 border border-amber-300 font-mono font-bold">
                                                Order #{doc.certificate_request_id}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            ),
                        },
                        {
                            key: 'sacrament_type',
                            label: 'Sacrament',
                            sortable: true,
                            cellClassName: 'capitalize font-semibold text-slate-900 text-xs',
                            render: (doc) => (
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                                    {doc.sacrament_type}
                                </span>
                            ),
                        },
                        {
                            key: 'name_on_record',
                            label: 'Name on Inscription',
                            sortable: true,
                            cellClassName: 'font-bold text-slate-900 text-xs',
                            render: (doc) => doc.name_on_record,
                        },
                        {
                            key: 'parish',
                            label: 'Parish Jurisdiction',
                            sortable: true,
                            sortAccessor: (doc) => doc.targeted_parish?.name || 'Archdiocesan Curia Chancery',
                            cellClassName: 'text-slate-600 text-xs',
                            render: (doc) => doc.targeted_parish?.name || 'Archdiocesan Curia Chancery',
                        },
                        {
                            key: 'created_at',
                            label: 'Date Filed',
                            sortable: true,
                            cellClassName: 'text-slate-500 font-mono text-[11px]',
                            render: (doc) => doc.created_at.slice(0, 10),
                        },
                        {
                            key: 'status',
                            label: 'Workflow Progress',
                            sortable: true,
                            headerClassName: 'min-w-[220px]',
                            render: (doc) => {
                                const details = getStepDetails(doc.status);
                                const isRejected = doc.status === 'rejected';
                                return (
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <span
                                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                                    isRejected
                                                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                                        : doc.status === 'ready'
                                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-300 animate-pulse'
                                                        : doc.status === 'completed'
                                                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                                                }`}
                                            >
                                                {isRejected ? (
                                                    <AlertCircle className="w-3 h-3 text-rose-600" />
                                                ) : doc.status === 'completed' || doc.status === 'ready' ? (
                                                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                                ) : (
                                                    <Clock className="w-3 h-3 text-amber-600" />
                                                )}
                                                {details.label}
                                            </span>

                                            {!isRejected && (
                                                <span className="font-mono text-[10px] text-slate-500 font-semibold">
                                                    Step {details.step}/5 ({details.percent}%)
                                                </span>
                                            )}
                                        </div>

                                        {!isRejected ? (
                                            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full transition-all duration-300 ${
                                                        doc.status === 'completed'
                                                            ? 'bg-emerald-600'
                                                            : doc.status === 'ready'
                                                            ? 'bg-emerald-500'
                                                            : 'bg-amber-500'
                                                    }`}
                                                    style={{ width: `${details.percent}%` }}
                                                />
                                            </div>
                                        ) : (
                                            <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[10px] space-y-0.5">
                                                <span className="font-bold text-rose-700 block">Disapproved / Reason:</span>
                                                <p className="line-clamp-2" title={doc.rejection_reason || 'Verification halted by parish chancery.'}>
                                                    {doc.rejection_reason || 'Verification halted by parish chancery.'}
                                                </p>
                                            </div>
                                        )}

                                        <p className="text-[10px] text-slate-500 truncate">{details.desc}</p>
                                    </div>
                                );
                            },
                        },
                        {
                            key: 'actions',
                            label: 'Actions',
                            align: 'right',
                            hideable: false,
                            render: (doc) => (
                                <button
                                    type="button"
                                    onClick={() => setSelectedDoc(doc)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs shadow-2xs transition-colors cursor-pointer"
                                >
                                    <span>Track</span>
                                    <ArrowRight className="w-3 h-3 text-amber-400" />
                                </button>
                            ),
                        },
                    ]}
                />

                {/* Active Parish Secretariat Notices Banner */}
                {schedulesWithNotice.length > 0 && (
                    <div className="bg-gradient-to-r from-amber-500/15 via-amber-400/10 to-amber-500/5 border-2 border-amber-400/50 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
                        <div className="flex items-start gap-3.5">
                            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                                <Bell className="w-5 h-5 text-amber-700 animate-bounce" />
                            </div>
                            <div>
                                <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                                    <span>Parish Secretariat Notice: Action Required</span>
                                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-500 text-slate-950">
                                        {schedulesWithNotice.length} Pending {schedulesWithNotice.length === 1 ? 'Notice' : 'Notices'}
                                    </span>
                                </h4>
                                <p className="text-xs text-slate-700 mt-0.5 max-w-2xl">
                                    The parish office has processed your sacrament schedule request(s). Physical certificates are still required or special staff instructions have been provided.
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                            <button
                                type="button"
                                onClick={() => setSelectedNoticeSchedule(schedulesWithNotice[0])}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-xs transition-colors cursor-pointer"
                            >
                                <Bell className="w-4 h-4" />
                                <span>View Parish Notice</span>
                            </button>
                        </div>
                    </div>
                )}

                {/* Section 2: Scheduled Liturgical Ceremonies */}
                <DataTable<SacramentSchedule>
                    title={
                        <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-sky-500/15 text-sky-700 flex items-center justify-center shrink-0">
                                <Calendar className="w-4 h-4" />
                            </div>
                            <span>Liturgical Appointments &amp; Ceremonies</span>
                        </div>
                    }
                    subtitle="Confirmed schedule dates with presiding ministers & venue bookings"
                    headerRight={
                        <Link
                            href="/portal/schedule-requests/create"
                            className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg text-xs shadow-2xs transition-colors"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Book Ceremony</span>
                        </Link>
                    }
                    compact
                    mode="client"
                    data={schedules}
                    rowKey={(s) => s.id}
                    itemLabel="appointments"
                    searchPlaceholder="Search appointment title, parish, or clergy..."
                    filterFields={[
                        {
                            key: 'sacrament_type',
                            label: 'Sacrament',
                            type: 'select',
                            placement: 'inline',
                            allValue: '',
                            allLabel: 'All Sacraments',
                            options: [
                                { value: 'baptism', label: 'Baptism' },
                                { value: 'confirmation', label: 'Confirmation' },
                                { value: 'wedding', label: 'Wedding' },
                                { value: 'funeral', label: 'Funeral' },
                                { value: 'blessing', label: 'Blessing' },
                            ],
                        },
                        {
                            key: 'status',
                            label: 'Status',
                            type: 'select',
                            placement: 'inline',
                            allValue: '',
                            allLabel: 'All Statuses',
                            options: [
                                { value: 'requested', label: 'Requested' },
                                { value: 'processing', label: 'Processing' },
                                { value: 'scheduled', label: 'Scheduled' },
                                { value: 'confirmed', label: 'Confirmed' },
                                { value: 'completed', label: 'Completed' },
                                { value: 'cancelled', label: 'Cancelled' },
                            ],
                        },
                    ]}
                    groupOptions={[
                        {
                            value: 'status',
                            label: 'Status',
                            getGroup: (s) => ({ key: s.status, label: s.status.replace(/_/g, ' ').toUpperCase() }),
                        },
                        {
                            value: 'sacrament_type',
                            label: 'Sacrament',
                            getGroup: (s) => ({
                                key: s.sacrament_type || 'other',
                                label: (s.sacrament_type || 'other').toUpperCase(),
                            }),
                        },
                    ]}
                    emptyIcon={<Calendar className="w-10 h-10 text-slate-300" />}
                    emptyTitle="No liturgical appointments recorded for your account."
                    emptyAction={
                        <Link
                            href="/portal/schedule-requests/create"
                            className="inline-flex items-center gap-1.5 text-sky-700 font-semibold hover:underline text-xs"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            Book a sacrament ceremony appointment now
                        </Link>
                    }
                    columns={[
                        {
                            key: 'title',
                            label: 'Appointment',
                            sortable: true,
                            cellClassName: 'font-bold text-slate-900 text-xs',
                            render: (schedule) => schedule.title,
                        },
                        {
                            key: 'sacrament_type',
                            label: 'Sacrament',
                            sortable: true,
                            cellClassName: 'font-semibold text-slate-900 text-xs',
                            render: (schedule) => {
                                const scheduleAmount =
                                    schedule.amount ??
                                    schedule.donation_amount ??
                                    schedule.specific_data?.amount ??
                                    schedule.specific_data?.donation_amount;
                                const scheduleBaptismType = schedule.baptism_type || schedule.specific_data?.baptism_type;
                                return (
                                    <div>
                                        <span className="inline-flex items-center gap-1.5 capitalize">
                                            <span className="w-2 h-2 rounded-full bg-sky-500"></span>
                                            {schedule.sacrament_type}
                                        </span>
                                        {schedule.sacrament_type === 'baptism' && scheduleBaptismType && (
                                            <span
                                                className={`block text-[10px] font-bold mt-1 px-1.5 py-0.5 rounded border w-fit ${
                                                    scheduleBaptismType === 'solo'
                                                        ? 'bg-purple-50 text-purple-700 border-purple-200'
                                                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                }`}
                                            >
                                                {scheduleBaptismType === 'solo' ? 'Solo Baptism' : 'Regular Baptism'}
                                            </span>
                                        )}
                                        {scheduleAmount !== null && scheduleAmount !== undefined && scheduleAmount !== '' && (
                                            <span className="block text-[11px] font-bold text-amber-900 mt-1">
                                                ₱{Number(scheduleAmount).toLocaleString()}
                                            </span>
                                        )}
                                    </div>
                                );
                            },
                        },
                        {
                            key: 'parish',
                            label: 'Parish & Venue',
                            sortable: true,
                            sortAccessor: (s) => s.parish?.name || '',
                            cellClassName: 'text-slate-700 text-xs',
                            render: (schedule) => (
                                <div>
                                    <div className="font-medium text-slate-900">{schedule.parish?.name}</div>
                                    {schedule.venue && (
                                        <span className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                                            <MapPin className="w-3 h-3 text-slate-400" />
                                            {schedule.venue.name}
                                        </span>
                                    )}
                                </div>
                            ),
                        },
                        {
                            key: 'starts_at',
                            label: 'Date & Time',
                            sortable: true,
                            cellClassName: 'text-slate-700 font-medium text-xs',
                            render: (schedule) =>
                                schedule.starts_at ? (
                                    <>
                                        <div className="font-semibold text-slate-900">{formatSacramentDate(schedule.starts_at)}</div>
                                        <span className="text-[11px] text-slate-500">{formatSacramentTime(schedule.starts_at)}</span>
                                    </>
                                ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                                        <Calendar className="w-3 h-3 text-amber-600" />
                                        Pending Assignment
                                    </span>
                                ),
                        },
                        {
                            key: 'clergy',
                            label: 'Presiding Minister',
                            sortable: true,
                            sortAccessor: (s) => s.presiding_clergy?.titled_name || 'Assigned Officiant',
                            cellClassName: 'text-slate-700 text-xs',
                            render: (schedule) => (
                                <div className="flex items-center gap-1.5">
                                    <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                                    <span>{schedule.presiding_clergy?.titled_name || 'Assigned Officiant'}</span>
                                </div>
                            ),
                        },
                        {
                            key: 'status',
                            label: 'Status & Notices',
                            sortable: true,
                            render: (schedule) => {
                                const neededDocs = getNeededDocuments(schedule.document_checklist);
                                const scheduleAmount =
                                    schedule.amount ??
                                    schedule.donation_amount ??
                                    schedule.specific_data?.amount ??
                                    schedule.specific_data?.donation_amount;
                                const hasNotice =
                                    neededDocs.length > 0 ||
                                    Boolean(schedule.staff_notes && schedule.staff_notes.trim()) ||
                                    Boolean(scheduleAmount);
                                return (
                                    <div className="flex flex-col gap-1.5 items-start">
                                        <StatusBadge status={schedule.status} />

                                        {hasNotice && (
                                            <button
                                                type="button"
                                                onClick={() => setSelectedNoticeSchedule(schedule)}
                                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 font-bold text-[11px] shadow-2xs transition-colors cursor-pointer text-left"
                                            >
                                                <Bell className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                                                <span>
                                                    View Parish Notice
                                                    {neededDocs.length > 0 && (
                                                        <span className="ml-1 bg-amber-500 text-slate-950 font-bold px-1.5 py-0.5 rounded-full text-[10px]">
                                                            {neededDocs.length} needed
                                                        </span>
                                                    )}
                                                </span>
                                            </button>
                                        )}

                                        {schedule.status === 'cancelled' && schedule.cancellation_reason && (
                                            <span className="text-[10px] text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                                                <strong>Reason:</strong> {schedule.cancellation_reason}
                                            </span>
                                        )}
                                    </div>
                                );
                            },
                        },
                        {
                            key: 'actions',
                            label: 'Actions',
                            align: 'right',
                            hideable: false,
                            cellClassName: 'whitespace-nowrap',
                            render: (schedule) => {
                                const neededDocs = getNeededDocuments(schedule.document_checklist);
                                const scheduleAmount =
                                    schedule.amount ??
                                    schedule.donation_amount ??
                                    schedule.specific_data?.amount ??
                                    schedule.specific_data?.donation_amount;
                                const hasNotice =
                                    neededDocs.length > 0 ||
                                    Boolean(schedule.staff_notes && schedule.staff_notes.trim()) ||
                                    Boolean(scheduleAmount);
                                return (
                                    <div className="inline-flex items-center justify-end gap-2 whitespace-nowrap">
                                        {hasNotice && (
                                            <button
                                                type="button"
                                                onClick={() => setSelectedNoticeSchedule(schedule)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs shadow-2xs transition-colors cursor-pointer"
                                            >
                                                <Bell className="w-3 h-3 text-amber-400" />
                                                <span>Notice</span>
                                            </button>
                                        )}
                                        {schedule.status === 'confirmed' &&
                                            schedule.payment_status !== 'paid' &&
                                            schedule.payment_status !== 'pending_cash' &&
                                            schedule.payment_status !== 'pending_verification' && (
                                                <Link
                                                    href={`/portal/schedule-requests/${schedule.id}/payment`}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-2xs transition-colors"
                                                >
                                                    <CreditCard className="w-3.5 h-3.5" />
                                                    Pay Now
                                                </Link>
                                            )}
                                        {schedule.payment_status === 'pending_verification' && (
                                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-50 text-blue-700 border border-blue-200 font-bold text-[10px] uppercase">
                                                <Clock className="w-3 h-3 text-blue-600" />
                                                Verifying Receipt
                                            </span>
                                        )}
                                        {schedule.payment_status === 'paid' && (
                                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px] uppercase">
                                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                                Paid
                                            </span>
                                        )}
                                        {schedule.payment_status === 'pending_cash' && (
                                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-50 text-amber-700 border border-amber-200 font-bold text-[10px] uppercase">
                                                <Clock className="w-3 h-3 text-amber-600" />
                                                Cash at Office
                                            </span>
                                        )}
                                    </div>
                                );
                            },
                        },
                    ]}
                />

                {/* Canonical Secretariat & Collection Notice */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Collection Guidelines */}
                    <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-2 text-xs">
                        <div className="flex items-center gap-2 text-slate-900 font-serif font-bold text-sm">
                            <Award className="w-4 h-4 text-amber-600" />
                            <span>Certificate Collection Requirements</span>
                        </div>
                        <p className="text-slate-600 leading-relaxed">
                            Once marked <strong>Ready for Collection</strong>, certificates may be claimed at your parish secretariat office. Please prepare:
                        </p>
                        <ul className="space-y-1 text-slate-600 list-disc list-inside">
                            <li>One (1) original valid government-issued photo ID.</li>
                            <li>Your official Tracking Code reference.</li>
                            <li>Signed authorization letter &amp; representative ID if claimed on behalf of record holder.</li>
                        </ul>
                    </div>

                    {/* Data Privacy & Canonical Governance */}
                    <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-5 shadow-2xs space-y-2 text-xs text-slate-700">
                        <div className="flex items-center gap-2 text-emerald-900 font-serif font-bold text-sm">
                            <ShieldCheck className="w-4 h-4 text-emerald-600" />
                            <span>Republic Act 10173 (Data Privacy Act) Compliance</span>
                        </div>
                        <p className="text-slate-600 leading-relaxed">
                            All canonical registers and submitted identity records are processed strictly under the supervision of the Archdiocese of Lipa Curia Chancery for legitimate ecclesiastical administration. Records are protected by encrypted storage and strict role-based access.
                        </p>
                    </div>
                </div>
            </div>

            {/* Modal: Detailed Claim Tracker Dialog */}
            {selectedDoc && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b1727]/75 backdrop-blur-xs"
                    onClick={() => setSelectedDoc(null)}
                    role="dialog"
                    aria-modal="true"
                >
                    <div
                        className="w-full max-w-2xl rounded-3xl bg-[#fcfaf5] border border-amber-500/20 shadow-2xl overflow-hidden text-[#0b1727] animate-auth-step max-h-[90vh] flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Header */}
                        <div className="bg-[#0b1727] px-6 sm:px-7 py-5 flex items-center justify-between border-b-2 border-amber-500 text-white shrink-0">
                            <div>
                                <div className="flex items-center gap-2.5">
                                    <h3 className="font-serif font-bold text-lg text-white">
                                        Document Claim Tracking
                                    </h3>
                                    <StatusBadge status={selectedDoc.status} />
                                </div>
                                <span className="font-mono text-xs text-amber-400 font-semibold mt-1 block">
                                    Tracking Code: {selectedDoc.tracking_code}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedDoc(null)}
                                className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 sm:p-7 space-y-5 overflow-y-auto">

                        {/* 5-Step Lifecycle Visual Stepper */}
                        <div className="bg-slate-50 border border-slate-200/90 rounded-xl p-4 sm:p-5">
                            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-3">
                                5-Step Canonical Certification Pipeline
                            </span>
                            <div className="grid grid-cols-5 gap-1.5 sm:gap-2 text-center text-xs">
                                {[
                                    { num: 1, label: 'Submitted', desc: 'Filing Received' },
                                    { num: 2, label: 'Under Review', desc: 'Ledger Checked' },
                                    { num: 3, label: 'Processing', desc: 'Curia Cleared' },
                                    { num: 4, label: 'Ready', desc: 'Seal Affixed' },
                                    { num: 5, label: 'Completed', desc: 'Released' },
                                ].map((step) => {
                                    const activeStep = getStepDetails(selectedDoc.status).step;
                                    const isDone = step.num <= activeStep;
                                    const isCurrent = step.num === activeStep;
                                    return (
                                        <div key={step.num} className="flex flex-col items-center">
                                            <div
                                                className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs mb-1.5 transition-all ${
                                                    isDone
                                                        ? 'bg-amber-500 text-slate-950 shadow-xs'
                                                        : 'bg-slate-200 text-slate-500'
                                                } ${
                                                    isCurrent ? 'ring-2 ring-amber-400 ring-offset-2' : ''
                                                }`}
                                            >
                                                {isDone && step.num < activeStep ? (
                                                    <CheckCircle2 className="w-4 h-4 text-slate-950" />
                                                ) : (
                                                    step.num
                                                )}
                                            </div>
                                            <span
                                                className={`font-semibold text-[11px] block leading-tight ${
                                                    isCurrent
                                                        ? 'text-amber-800 font-bold'
                                                        : isDone
                                                        ? 'text-slate-800'
                                                        : 'text-slate-400'
                                                }`}
                                            >
                                                {step.label}
                                            </span>
                                            <span className="text-[9px] text-slate-500 hidden sm:block mt-0.5">
                                                {step.desc}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Subject & Request Details */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs bg-white border border-slate-200 rounded-xl p-4">
                            <div>
                                <span className="text-slate-500 text-[11px] block">Name on Inscription:</span>
                                <strong className="text-slate-900">{selectedDoc.name_on_record}</strong>
                            </div>
                            <div>
                                <span className="text-slate-500 text-[11px] block">Sacrament Type:</span>
                                <strong className="text-slate-900 capitalize">{selectedDoc.sacrament_type}</strong>
                            </div>
                            <div>
                                <span className="text-slate-500 text-[11px] block">Father:</span>
                                <span className="text-slate-800">{selectedDoc.father_name || 'Not specified'}</span>
                            </div>
                            <div>
                                <span className="text-slate-500 text-[11px] block">Mother:</span>
                                <span className="text-slate-800">{selectedDoc.mother_name || 'Not specified'}</span>
                            </div>
                            <div>
                                <span className="text-slate-500 text-[11px] block">Parish Jurisdiction:</span>
                                <span className="text-slate-800">
                                    {selectedDoc.targeted_parish?.name || 'Curia Chancery'}
                                </span>
                            </div>
                            <div>
                                <span className="text-slate-500 text-[11px] block">Date Filed:</span>
                                <span className="text-slate-800">{selectedDoc.created_at.slice(0, 10)}</span>
                            </div>
                            <div>
                                <span className="text-slate-500 text-[11px] block">Intended Purpose:</span>
                                <span className="text-slate-800">{selectedDoc.purpose || 'Personal Copy'}</span>
                            </div>
                            <div>
                                <span className="text-slate-500 text-[11px] block">Linked Staff Order:</span>
                                <span className="font-mono text-amber-700 font-bold">
                                    {selectedDoc.certificate_request_id
                                        ? `#ORD-${selectedDoc.certificate_request_id}`
                                        : 'In Matching Queue'}
                                </span>
                            </div>
                        </div>

                        {/* Certificate Reference Card if Issued / Ready */}
                        {selectedDoc.certificate_request?.certificate_number && (
                            <div className="p-4 bg-emerald-50/80 border border-emerald-300 rounded-xl flex items-start gap-3">
                                <Award className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                                <div className="text-xs space-y-1">
                                    <span className="font-bold text-emerald-900 text-sm block">
                                        Official Certificate Issued: {selectedDoc.certificate_request.certificate_number}
                                    </span>
                                    <p className="text-slate-700 leading-relaxed">
                                        Your certificate has been printed and embossed with the archdiocesan seal. You may claim it at the parish secretariat during official curia hours upon presenting valid photo ID.
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Rejection / Note alert if applicable */}
                        {(selectedDoc.rejection_reason || selectedDoc.status === 'rejected') && (
                            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 space-y-1.5">
                                <div className="flex items-center gap-2 text-rose-700 font-bold">
                                    <AlertCircle className="w-4 h-4 shrink-0" />
                                    <span>Reason for Disapproval:</span>
                                </div>
                                <p className="leading-relaxed bg-white/70 p-2.5 rounded-lg border border-rose-200/60 font-medium">
                                    {selectedDoc.rejection_reason || 'This claim was disapproved during canonical verification by the parish chancery.'}
                                </p>
                            </div>
                        )}

                        <div className="flex justify-end pt-3 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={() => setSelectedDoc(null)}
                                className="px-6 py-2.5 bg-[#0b1727] hover:bg-[#14253d] text-white rounded-full text-xs font-semibold border border-amber-500/20 shadow-md transition cursor-pointer"
                            >
                                Close Tracker
                            </button>
                        </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal: Parish Office Notice & Document Requirements */}
            {selectedNoticeSchedule && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b1727]/75 backdrop-blur-xs"
                    onClick={() => setSelectedNoticeSchedule(null)}
                    role="dialog"
                    aria-modal="true"
                >
                    <div
                        className="w-full max-w-xl rounded-3xl bg-[#fcfaf5] border border-amber-500/20 shadow-2xl overflow-hidden text-[#0b1727] animate-auth-step max-h-[90vh] flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Header */}
                        <div className="bg-[#0b1727] px-6 sm:px-7 py-5 flex items-center justify-between border-b-2 border-amber-500 text-white shrink-0">
                            <div className="space-y-1">
                                <div className="flex items-center gap-2.5">
                                    <span className="p-1.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-400">
                                        <Bell className="w-4 h-4" />
                                    </span>
                                    <h3 className="font-serif font-bold text-base sm:text-lg text-white">
                                        Parish Office Notice
                                    </h3>
                                    <StatusBadge status={selectedNoticeSchedule.status} />
                                </div>
                                <p className="text-xs text-slate-300">
                                    {selectedNoticeSchedule.parish?.name || 'Parish Secretariat'} &bull; {selectedNoticeSchedule.title}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedNoticeSchedule(null)}
                                className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 sm:p-7 space-y-5 overflow-y-auto">

                        {/* Section 1: Physical Documents Still Needed */}
                        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-3">
                            <div className="flex items-center justify-between border-b border-amber-200 pb-2">
                                <h4 className="font-bold text-amber-950 text-xs sm:text-sm flex items-center gap-1.5">
                                    <CheckSquare className="w-4 h-4 text-amber-600" />
                                    Physical Certificates Still Needed
                                </h4>
                                <span className="text-[11px] font-semibold text-amber-800">
                                    {getNeededDocuments(selectedNoticeSchedule.document_checklist).length} Pending Requirement(s)
                                </span>
                            </div>

                            {getNeededDocuments(selectedNoticeSchedule.document_checklist).length > 0 ? (
                                <div className="space-y-2">
                                    <p className="text-xs text-amber-900">
                                        Please bring or submit original / certified true copies of the following document(s) to the parish office prior to the sacrament schedule:
                                    </p>
                                    <ul className="space-y-1.5 pt-1">
                                        {getNeededDocuments(selectedNoticeSchedule.document_checklist).map((docName, idx) => (
                                            <li
                                                key={idx}
                                                className="flex items-start gap-2 text-xs font-semibold text-amber-950 bg-white/90 p-2.5 rounded-lg border border-amber-200 shadow-2xs"
                                            >
                                                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                                <span>{docName}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2 text-xs font-medium text-emerald-800 bg-emerald-50 p-2.5 rounded-lg border border-emerald-200">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                    <span>All core required physical documents have been checked and verified by the parish staff.</span>
                                </div>
                            )}
                        </div>

                        {/* Section 2: Sacrament Offering & Tariff Details */}
                        {(selectedNoticeSchedule.sacrament_type === 'baptism' || (selectedNoticeSchedule.amount ?? selectedNoticeSchedule.donation_amount ?? selectedNoticeSchedule.specific_data?.amount ?? selectedNoticeSchedule.specific_data?.donation_amount)) && (
                            <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-4 space-y-3">
                                <div className="flex items-center justify-between border-b border-amber-200 pb-2">
                                    <h4 className="font-bold text-amber-950 text-xs sm:text-sm flex items-center gap-1.5">
                                        <CreditCard className="w-4 h-4 text-amber-600" />
                                        Sacrament Offering &amp; Stipend Notice
                                    </h4>
                                    {(selectedNoticeSchedule.amount ?? selectedNoticeSchedule.donation_amount ?? selectedNoticeSchedule.specific_data?.amount ?? selectedNoticeSchedule.specific_data?.donation_amount) && (
                                        <span className="text-xs font-bold text-amber-950 bg-amber-200/80 px-2.5 py-1 rounded-lg border border-amber-300">
                                            ₱{Number(selectedNoticeSchedule.amount ?? selectedNoticeSchedule.donation_amount ?? selectedNoticeSchedule.specific_data?.amount ?? selectedNoticeSchedule.specific_data?.donation_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                        </span>
                                    )}
                                </div>

                                <div className="text-xs text-amber-950 space-y-2">
                                    {selectedNoticeSchedule.sacrament_type === 'baptism' && (
                                        <div className="flex items-center justify-between bg-white/90 p-2.5 rounded-lg border border-amber-200">
                                            <span className="font-medium text-slate-700">Scheduled Ceremony Format:</span>
                                            <span className="font-bold capitalize text-slate-900">
                                                {(selectedNoticeSchedule.baptism_type || selectedNoticeSchedule.specific_data?.baptism_type) === 'solo' ? 'Solo / Special Baptism' : 'Regular Community Baptism'}
                                            </span>
                                        </div>
                                    )}

                                    <div className="bg-white/80 p-3 rounded-lg border border-amber-200 text-[11px] space-y-1.5">
                                        <div className="font-bold text-slate-800">Parish Canonical Tariff / Price Guide:</div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-0.5">
                                            <div className="p-2 rounded bg-amber-100/50 border border-amber-200">
                                                <span className="font-semibold block text-amber-950">Monday–Friday Special:</span>
                                                <span className="font-bold text-amber-900">PHP 1,500.00</span>
                                            </div>
                                            <div className="p-2 rounded bg-amber-100/50 border border-amber-200">
                                                <span className="font-semibold block text-amber-950">Saturday/Sunday Special or Regular:</span>
                                                <span className="font-bold text-amber-900">PHP 800.00</span>
                                            </div>
                                        </div>
                                        <p className="text-slate-600 mt-1 leading-relaxed">
                                            Offerings support church maintenance and liturgical requisites. You may settle in cash at the parish office when submitting your certificates, or via online payment once your schedule is confirmed.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Section 2: Staff Reminders & Special Instructions */}
                        {selectedNoticeSchedule.staff_notes && (
                            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                                <h4 className="font-bold text-slate-900 text-xs sm:text-sm flex items-center gap-1.5">
                                    <MessageSquare className="w-4 h-4 text-amber-600" />
                                    Reminders &amp; Instructions from Parish Staff
                                </h4>
                                <div className="bg-white p-3 rounded-lg border border-slate-200 text-xs text-slate-800 leading-relaxed whitespace-pre-wrap font-medium">
                                    {selectedNoticeSchedule.staff_notes}
                                </div>
                            </div>
                        )}

                        {/* Ceremony Details Brief */}
                        <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50/70 border border-slate-200 rounded-xl p-3.5">
                            <div>
                                <span className="text-slate-500 text-[11px] block">Appointment:</span>
                                <strong className="text-slate-900">{selectedNoticeSchedule.title}</strong>
                            </div>
                            <div>
                                <span className="text-slate-500 text-[11px] block">Sacrament:</span>
                                <span className="font-semibold text-slate-800 capitalize">{selectedNoticeSchedule.sacrament_type}</span>
                            </div>
                            <div>
                                <span className="text-slate-500 text-[11px] block">Date &amp; Time:</span>
                                <span className="text-slate-800 font-medium">
                                    {selectedNoticeSchedule.starts_at ? (
                                        `${formatSacramentDate(selectedNoticeSchedule.starts_at)} at ${formatSacramentTime(selectedNoticeSchedule.starts_at)}`
                                    ) : (
                                        'Pending Office Assignment'
                                    )}
                                </span>
                            </div>
                            <div>
                                <span className="text-slate-500 text-[11px] block">Presiding Clergy:</span>
                                <span className="text-slate-800 font-medium">
                                    {selectedNoticeSchedule.presiding_clergy?.titled_name || 'To be assigned by parish'}
                                </span>
                                {selectedNoticeSchedule.requested_clergy && (
                                    <span className="text-[10px] text-amber-700 block mt-0.5">
                                        Requested: {selectedNoticeSchedule.requested_clergy.titled_name}
                                    </span>
                                )}
                            </div>
                            {(selectedNoticeSchedule.baptism_type || selectedNoticeSchedule.specific_data?.baptism_type) && (
                                <div>
                                    <span className="text-slate-500 text-[11px] block">Ceremony Format:</span>
                                    <span className="font-semibold text-slate-800 capitalize">
                                        {(selectedNoticeSchedule.baptism_type || selectedNoticeSchedule.specific_data?.baptism_type) === 'solo' ? 'Solo / Special Baptism' : 'Regular Community Baptism'}
                                    </span>
                                </div>
                            )}
                            {(selectedNoticeSchedule.amount ?? selectedNoticeSchedule.donation_amount ?? selectedNoticeSchedule.specific_data?.amount ?? selectedNoticeSchedule.specific_data?.donation_amount) && (
                                <div>
                                    <span className="text-slate-500 text-[11px] block">Sacrament Offering:</span>
                                    <span className="font-bold text-amber-900">
                                        ₱{Number(selectedNoticeSchedule.amount ?? selectedNoticeSchedule.donation_amount ?? selectedNoticeSchedule.specific_data?.amount ?? selectedNoticeSchedule.specific_data?.donation_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* Modal Actions */}
                        <div className="flex justify-end pt-3 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={() => setSelectedNoticeSchedule(null)}
                                className="px-6 py-2.5 bg-[#0b1727] hover:bg-[#14253d] text-white rounded-full text-xs font-semibold border border-amber-500/20 shadow-md transition cursor-pointer"
                            >
                                I Understand / Close
                            </button>
                        </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Biometric Face Reference Enrollment Modal */}
            <FaceEnrollmentModal
                isOpen={faceModalOpen}
                onClose={() => setFaceModalOpen(false)}
            />

            {/* Interactive Document Preview Modal */}
            {previewAttachment && (
                <div
                    className="fixed inset-0 z-60 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150"
                    onClick={() => setPreviewAttachment(null)}
                >
                    <div
                        className="bg-white rounded-2xl max-w-4xl w-full p-4 sm:p-5 shadow-2xl space-y-3 max-h-[92vh] flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                            <div className="flex items-center gap-2">
                                <FileText className="w-5 h-5 text-amber-600" />
                                <div>
                                    <h3 className="font-bold text-sm text-slate-900 truncate">
                                        {getDocTypeLabel(previewAttachment.document_type)}
                                    </h3>
                                    <span className="text-[10px] text-slate-500 font-mono">
                                        {previewAttachment.file_path.split('/').pop()}
                                    </span>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <a
                                    href={previewAttachment.view_url || `/schedule-attachments/${previewAttachment.id}/view`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-lg transition"
                                >
                                    <span>Open Tab</span>
                                    <span className="font-bold">↗</span>
                                </a>
                                <a
                                    href={previewAttachment.download_url || `/schedule-attachments/${previewAttachment.id}/download`}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg transition"
                                >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>Download</span>
                                </a>
                                <button
                                    onClick={() => setPreviewAttachment(null)}
                                    className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 overflow-auto bg-slate-900/5 rounded-xl p-2 flex items-center justify-center min-h-[420px]">
                            {previewAttachment.file_path.toLowerCase().endsWith('.pdf') ? (
                                <iframe
                                    src={previewAttachment.view_url || `/schedule-attachments/${previewAttachment.id}/view`}
                                    className="w-full h-[68vh] rounded-lg border border-slate-200 bg-white"
                                    title="Document Preview"
                                />
                            ) : (
                                <img
                                    src={previewAttachment.view_url || `/schedule-attachments/${previewAttachment.id}/view`}
                                    alt="Document Preview"
                                    className="max-h-[68vh] max-w-full object-contain rounded-lg shadow-sm"
                                />
                            )}
                        </div>
                    </div>
                </div>
            )}
        </PortalLayout>
    );
}