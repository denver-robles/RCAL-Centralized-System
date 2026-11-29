import React, { useState } from 'react';
import { Head, useForm, usePage } from '@inertiajs/react';
import PortalLayout from '@/Layouts/PortalLayout';
import FormActions from '@/Components/FormActions';
import { PageProps } from '@/types';
import { CreditCard, CheckCircle, FileText, ChevronDown, ChevronUp, AlertCircle } from 'lucide-react';

interface Attachment {
    id: number;
    document_type: string;
    file_path: string;
}

interface Schedule {
    id: number;
    title: string;
    starts_at: string;
    payment_method: string | null;
    payment_status: string;
    attachments: Attachment[];
    amount?: number | null;
    donation_amount?: number | null;
    baptism_type?: string | null;
    specific_data?: Record<string, any> | null;
}

interface Props extends PageProps {
    schedule: Schedule;
    flash: {
        payment_recorded?: boolean;
        success?: string;
    };
}

export default function SchedulePayment({ schedule, flash }: Props) {
    const { data, setData, post, processing, errors } = useForm({
        payment_method: 'cash',
        receipt: null as File | null,
    });

    const [showDocs, setShowDocs] = useState(false);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post(`/portal/schedule-requests/${schedule.id}/payment`, {
            forceFormData: true,
        });
    };

    if (flash.payment_recorded || schedule.payment_method) {
        return (
            <PortalLayout title="Payment Confirmed" subtitle="Next steps for your request">
                <Head title="Payment Confirmed - RCAL PIMS" />
                <div className="max-w-2xl mx-auto mt-8 bg-white border border-slate-200/90 rounded-3xl p-8 shadow-md">
                    <div className="flex flex-col items-center text-center space-y-4">
                        <CheckCircle className="w-16 h-16 text-emerald-500" />
                        <h2 className="text-2xl font-serif font-bold text-[#0b1727]">Your payment method has been successfully recorded.</h2>
                        <div className="bg-amber-50 border border-amber-200 text-amber-900 p-4 rounded-2xl text-sm leading-relaxed text-left flex items-start gap-3 mt-4">
                            <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                            <p>
                                To proceed with your scheduling request, you must bring the <strong>original copies</strong> of all the required canonical documents during your next visit to the parish office. Your request will remain on hold until these physical documents are verified by the parish staff.
                            </p>
                        </div>

                        <div className="w-full mt-6 text-left border border-slate-200 rounded-2xl overflow-hidden">
                            <button 
                                onClick={() => setShowDocs(!showDocs)}
                                className="w-full flex items-center justify-between p-4 bg-[#fcfaf5] hover:bg-amber-50/60 transition text-[#0b1727] font-semibold text-sm"
                            >
                                <div className="flex items-center gap-2">
                                    <FileText className="w-4 h-4 text-amber-600" />
                                    View Required Documents
                                </div>
                                {showDocs ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </button>
                            
                            {showDocs && (
                                <div className="p-4 bg-white border-t border-slate-200 divide-y text-sm">
                                    {schedule.attachments && schedule.attachments.length > 0 ? (
                                        schedule.attachments.map(att => (
                                            <div key={att.id} className="py-2 flex items-center gap-2 text-slate-700">
                                                <div className="w-2 h-2 rounded-full bg-amber-500"></div>
                                                <span className="capitalize">{att.document_type.replace(/_/g, ' ')}</span>
                                            </div>
                                        ))
                                    ) : (
                                        <p className="text-slate-500 py-2">No documents were attached to this request.</p>
                                    )}
                                </div>
                            )}
                        </div>

                        <a href="/portal/dashboard" className="mt-8 inline-flex items-center justify-center bg-[#0b1727] text-white px-7 py-3 rounded-full font-semibold hover:bg-[#14253d] border border-amber-500/20 shadow-md transition text-sm">
                            Return to Dashboard
                        </a>
                    </div>
                </div>
            </PortalLayout>
        );
    }

    const scheduleAmount = schedule.amount ?? schedule.donation_amount ?? schedule.specific_data?.amount ?? schedule.specific_data?.donation_amount;
    const baptismType = schedule.baptism_type || schedule.specific_data?.baptism_type;

    return (
        <PortalLayout title="Schedule Payment" subtitle={`Complete payment for: ${schedule.title}`}>
            <Head title="Payment - RCAL PIMS" />
            <div className="max-w-2xl mx-auto bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-8 shadow-md mt-8">
                {scheduleAmount && (
                    <div className="bg-[#0b1727] text-white border border-slate-800 rounded-2xl p-5 mb-6 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <span className="text-[11px] font-bold text-amber-400 uppercase block tracking-wider">
                                Required Sacrament Offering (Stipend)
                            </span>
                            <span className="text-2xl font-serif font-bold text-white">
                                ₱{Number(scheduleAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </span>
                            {baptismType && (
                                <span className="text-xs text-slate-300 block font-medium mt-0.5 capitalize">
                                    Format: <strong>{baptismType === 'solo' ? 'Solo / Special Ceremony' : 'Regular Community Ceremony'}</strong>
                                </span>
                            )}
                        </div>
                        <div className="text-right">
                            <span className="px-3 py-1 bg-amber-400/15 text-amber-300 border border-amber-400/30 rounded-full text-xs font-bold uppercase">
                                {schedule.payment_status === 'paid' ? 'Paid' : 'Unpaid'}
                            </span>
                        </div>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div>
                        <h2 className="font-serif text-lg font-bold text-slate-900 flex items-center gap-2 mb-4">
                            <CreditCard className="w-5 h-5 text-amber-600" /> Select Payment Method
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <label className={`border-2 rounded-xl p-5 flex flex-col items-center cursor-pointer transition ${data.payment_method === 'cash' ? 'border-amber-500 bg-amber-50' : 'border-slate-200 hover:border-amber-300'}`}>
                                <input type="radio" name="payment_method" value="cash" className="sr-only" onChange={(e) => setData('payment_method', e.target.value)} checked={data.payment_method === 'cash'} />
                                <span className="font-bold text-slate-900 text-base">Cash at Parish Office</span>
                                <span className="text-xs text-slate-600 mt-1 text-center">Pay in person when you bring your documents</span>
                            </label>
                            
                            <label className={`border-2 rounded-xl p-5 flex flex-col items-center cursor-pointer transition ${data.payment_method === 'online' ? 'border-amber-500 bg-amber-50' : 'border-slate-200 hover:border-amber-300'}`}>
                                <input type="radio" name="payment_method" value="online" className="sr-only" onChange={(e) => setData('payment_method', e.target.value)} checked={data.payment_method === 'online'} />
                                <span className="font-bold text-slate-900 text-base">Online Transfer (GCash/Bank)</span>
                                <span className="text-xs text-slate-600 mt-1 text-center">Upload your proof of payment</span>
                            </label>
                        </div>
                        {errors.payment_method && <p className="text-rose-600 text-xs mt-1.5">{errors.payment_method}</p>}
                    </div>

                    {data.payment_method === 'online' && (
                        <div className="border-t border-slate-200 pt-5">
                            <label className="block text-sm font-semibold text-slate-800 mb-2">
                                Upload Payment Receipt
                            </label>
                            <input
                                type="file"
                                accept=".jpg,.jpeg,.png,.pdf"
                                onChange={(e) => setData('receipt', e.target.files ? e.target.files[0] : null)}
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-sm"
                            />
                            {errors.receipt && <p className="text-rose-600 text-xs mt-1.5">{errors.receipt}</p>}
                        </div>
                    )}

                    <FormActions submitLabel="Confirm Payment Method" cancelHref="/portal/dashboard" processing={processing} />
                </form>
            </div>
        </PortalLayout>
    );
}
