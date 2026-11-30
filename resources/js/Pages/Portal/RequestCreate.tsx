import React, { useState } from 'react';
import { Head, useForm } from '@inertiajs/react';
import PortalLayout from '@/Layouts/PortalLayout';
import FormActions from '@/Components/FormActions';
import { PageProps, Parish, SacramentType } from '@/types';
import { FileText, ShieldCheck, AlertCircle } from 'lucide-react';
import { containsLetter, getLocalDateString, isValidPersonName } from '@/utils/portalValidation';

interface Props extends PageProps {
    parishes: Parish[];
}

export default function RequestCreate({ parishes }: Props) {
    const { data, setData, post, processing, errors } = useForm({
        targeted_parish_id: '',
        sacrament_type: 'baptism' as SacramentType,
        name_on_record: '',
        date_of_birth: '',
        father_name: '',
        mother_name: '',
        date_of_sacrament: '',
        place_of_sacrament: '',
        parents_or_spouse: '',
        relationship_to_owner: 'Self',
        purpose: 'Personal Copy & Documentation',
        consent_given: false,
        id_document: null as File | null,
    });

    const [clientValidationError, setClientValidationError] = useState('');
    const today = getLocalDateString();

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (!isValidPersonName(data.name_on_record)) {
            setClientValidationError('Enter the record holder’s name using letters and common name punctuation.');
            return;
        }
        if (!data.date_of_birth || data.date_of_birth > today) {
            setClientValidationError('Enter a valid date of birth that is not in the future.');
            return;
        }
        if (!isValidPersonName(data.father_name)) {
            setClientValidationError('Enter the father’s full name using letters and common name punctuation.');
            return;
        }
        if (!isValidPersonName(data.mother_name)) {
            setClientValidationError('Enter the mother’s full name using letters and common name punctuation.');
            return;
        }
        if (data.place_of_sacrament.trim() && !containsLetter(data.place_of_sacrament)) {
            setClientValidationError('Enter a sacrament location that includes at least one letter.');
            return;
        }
        if (data.parents_or_spouse.trim() && !isValidPersonName(data.parents_or_spouse)) {
            setClientValidationError('Enter a valid spouse or additional parent name.');
            return;
        }

        setClientValidationError('');
        post('/portal/requests', {
            forceFormData: true,
        });
    };

    return (
        <PortalLayout
            title="File Document Claim & Certificate Request"
            subtitle="Apply for certified sacramental certificates with Data Privacy (RA 10173) compliance"
            activeTab="portal_request"
        >
            <Head title="File Document Claim - RCAL PIMS" />

            <div className="max-w-3xl mx-auto space-y-6">
                {(errors as Record<string, string>).duplicate && (
                    <div
                        role="alert"
                        className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-rose-800 text-sm shadow-xs"
                    >
                        <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                        <div>
                            <p className="font-bold text-rose-900">Duplicate Open Request Blocked</p>
                            <p className="mt-0.5 leading-relaxed">{(errors as Record<string, string>).duplicate}</p>
                        </div>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    {clientValidationError && (
                        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                            {clientValidationError}
                        </div>
                    )}
                    {/* Step 1: Target Parish & Sacrament */}
                    <div className="bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-7 shadow-xs space-y-5">
                        <h2 className="font-serif text-lg font-bold text-[#0b1727] flex items-center gap-2 border-b border-slate-100 pb-3">
                            <FileText className="w-5 h-5 text-amber-600" />
                            1. Target Parish &amp; Requested Record
                        </h2>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                    Target Parish / Registry
                                </label>
                                <select
                                    value={data.targeted_parish_id}
                                    onChange={(e) => setData('targeted_parish_id', e.target.value)}
                                    className="w-full bg-white border border-slate-200 text-slate-900 rounded-xl px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition"
                                >
                                    <option value="">-- Archdiocesan Curia Chancery (All Parishes) --</option>
                                    {parishes.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.name} {p.city_municipality ? `(${p.city_municipality})` : ''}
                                        </option>
                                    ))}
                                </select>
                                <span className="text-xs text-slate-600 mt-1.5 block">
                                    If unsure which parish holds the entry, leave blank for Chancery search.
                                </span>
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                    Sacrament Type <span className="text-rose-600">*</span>
                                </label>
                                <select
                                    value={data.sacrament_type}
                                    onChange={(e) => setData('sacrament_type', e.target.value as SacramentType)}
                                    className="w-full bg-white border border-slate-200 text-slate-900 rounded-xl px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition"
                                >
                                    <option value="baptism">Certificate of Baptism</option>
                                    <option value="confirmation">Certificate of Confirmation</option>
                                    <option value="marriage">Certificate of Marriage</option>
                                    <option value="death">Certificate of Death / Funeral</option>
                                </select>
                                {errors.sacrament_type && (
                                    <p className="text-rose-600 text-xs mt-1.5 font-medium">{errors.sacrament_type}</p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Step 2: Inscription Subject Information */}
                    <div className="bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-7 shadow-xs space-y-5">
                        <h2 className="font-serif text-lg font-bold text-[#0b1727] flex items-center gap-2 border-b border-slate-100 pb-3">
                            <FileText className="w-5 h-5 text-amber-600" />
                            2. Record Inscription Information
                        </h2>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                    Full Name on Ledger Entry <span className="text-rose-600">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    maxLength={160}
                                    value={data.name_on_record}
                                    onChange={(e) => setData('name_on_record', e.target.value)}
                                    placeholder="e.g. Maria Theresa Cruz Santos"
                                    className="w-full bg-white border border-slate-200 text-slate-900 rounded-xl px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition placeholder:text-slate-400"
                                />
                                {errors.name_on_record && (
                                    <p className="text-rose-600 text-xs mt-1.5 font-medium">{errors.name_on_record}</p>
                                )}
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                    Date of Birth <span className="text-rose-600">*</span>
                                </label>
                                <input
                                    type="date"
                                    required
                                    max={today}
                                    value={data.date_of_birth}
                                    onChange={(e) => setData('date_of_birth', e.target.value)}
                                    className="w-full bg-white border border-slate-200 text-slate-900 rounded-xl px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition"
                                />
                                {errors.date_of_birth && (
                                    <p className="text-rose-600 text-xs mt-1.5 font-medium">{errors.date_of_birth}</p>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                    Date of Sacrament (if known)
                                </label>
                                <input
                                    type="date"
                                    value={data.date_of_sacrament}
                                    onChange={(e) => setData('date_of_sacrament', e.target.value)}
                                    className="w-full bg-white border border-slate-200 text-slate-900 rounded-xl px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition"
                                />
                                {errors.date_of_sacrament && (
                                    <p className="text-rose-600 text-xs mt-1.5 font-medium">{errors.date_of_sacrament}</p>
                                )}
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                    Place / Church of Sacrament
                                </label>
                                <input
                                    type="text"
                                    value={data.place_of_sacrament}
                                    onChange={(e) => setData('place_of_sacrament', e.target.value)}
                                    placeholder="e.g. San Sebastian Cathedral, Lipa City"
                                    className="w-full bg-white border border-slate-200 text-slate-900 rounded-xl px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition placeholder:text-slate-400"
                                />
                                {errors.place_of_sacrament && (
                                    <p className="text-rose-600 text-xs mt-1.5 font-medium">{errors.place_of_sacrament}</p>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                    Father’s Full Name <span className="text-rose-600">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    maxLength={160}
                                    value={data.father_name}
                                    onChange={(e) => setData('father_name', e.target.value)}
                                    placeholder="Enter the father’s full name"
                                    className="w-full bg-white border border-slate-200 text-slate-900 rounded-xl px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition placeholder:text-slate-400"
                                />
                                {errors.father_name && (
                                    <p className="text-rose-600 text-xs mt-1.5 font-medium">{errors.father_name}</p>
                                )}
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                    Mother’s Full Name <span className="text-rose-600">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    maxLength={160}
                                    value={data.mother_name}
                                    onChange={(e) => setData('mother_name', e.target.value)}
                                    placeholder="Enter the mother’s full name"
                                    className="w-full bg-white border border-slate-200 text-slate-900 rounded-xl px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition placeholder:text-slate-400"
                                />
                                {errors.mother_name && (
                                    <p className="text-rose-600 text-xs mt-1.5 font-medium">{errors.mother_name}</p>
                                )}
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                Spouse or Additional Parent Details (Optional)
                            </label>
                            <input
                                type="text"
                                value={data.parents_or_spouse}
                                onChange={(e) => setData('parents_or_spouse', e.target.value)}
                                placeholder="Spouse name, if applicable"
                                className="w-full bg-white border border-slate-200 text-slate-900 rounded-xl px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition placeholder:text-slate-400"
                            />
                            {errors.parents_or_spouse && (
                                <p className="text-rose-600 text-xs mt-1.5 font-medium">{errors.parents_or_spouse}</p>
                            )}
                        </div>
                    </div>

                    {/* Step 3: Requester Relationship & Purpose */}
                    <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm space-y-5">
                        <h2 className="font-serif text-lg font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                            <ShieldCheck className="w-5 h-5 text-amber-600" />
                            3. Requester Credentials & Purpose
                        </h2>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                    Relationship to Document Owner <span className="text-rose-600">*</span>
                                </label>
                                <select
                                    value={data.relationship_to_owner}
                                    onChange={(e) => setData('relationship_to_owner', e.target.value)}
                                    className="w-full bg-white border border-slate-200 text-slate-900 rounded-xl px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition"
                                >
                                    <option value="Self">Self (Record Owner)</option>
                                    <option value="Parent">Parent</option>
                                    <option value="Legal Guardian">Legal Guardian</option>
                                    <option value="Spouse">Spouse</option>
                                    <option value="Child">Child / Offspring</option>
                                    <option value="Authorized Representative">Authorized Representative</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                    Intended Purpose of Certificate <span className="text-rose-600">*</span>
                                </label>
                                <select
                                    value={data.purpose}
                                    onChange={(e) => setData('purpose', e.target.value)}
                                    className="w-full bg-white border border-slate-200 text-slate-900 rounded-xl px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition"
                                >
                                    <option value="Personal Copy & Documentation">Personal Copy & Documentation</option>
                                    <option value="Marriage License Application">Marriage License Application</option>
                                    <option value="Confirmation Requirement">Confirmation Requirement</option>
                                    <option value="School Requirement">School Requirement</option>
                                    <option value="Legal/Civil Matter">Legal / Civil Matter</option>
                                    <option value="Other">Other</option>
                                </select>
                                {errors.purpose && (
                                    <p className="text-rose-600 text-xs mt-1.5 font-medium">{errors.purpose}</p>
                                )}
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                Upload Valid Government-Issued ID (Optional / Recommended)
                            </label>
                            <input
                                type="file"
                                accept=".jpg,.jpeg,.png,.pdf"
                                onChange={(e) => setData('id_document', e.target.files ? e.target.files[0] : null)}
                                className="w-full bg-slate-50 border border-slate-200 text-slate-700 rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-200 file:text-slate-700 hover:file:bg-slate-300"
                            />
                            <span className="text-xs text-slate-600 mt-1.5 block">
                                Accepted formats: JPG, PNG, PDF (Max 5MB). Accelerates identity verification by the Parish Secretary.
                            </span>
                        </div>
                    </div>

                    {/* Step 4: Mandatory RA 10173 Data Privacy Consent */}
                    <div className="bg-white border-2 border-amber-300/80 rounded-2xl p-6 sm:p-7 shadow-xs space-y-4">
                        <div className="flex items-center gap-2 text-amber-700">
                            <ShieldCheck className="w-5 h-5 text-amber-600" />
                            <h3 className="font-serif text-lg font-bold text-[#0b1727]">
                                Mandatory Data Privacy Consent (Republic Act No. 10173)
                            </h3>
                        </div>

                        <p className="text-sm text-slate-700 leading-relaxed">
                            Under the Philippine Data Privacy Act of 2012 (RA 10173), canonical registers contain personal and sensitive personal information. In accordance with Archdiocesan Curia guidelines, records are disclosed solely to the data subject or authorized representatives upon proof of identity.
                        </p>

                        <label className="flex items-start gap-3 text-sm text-slate-800 cursor-pointer pt-2">
                            <input
                                type="checkbox"
                                checked={data.consent_given}
                                onChange={(e) => setData('consent_given', e.target.checked)}
                                className="mt-1 w-4 h-4 rounded border-slate-300 bg-white text-amber-600 focus:ring-amber-500"
                            />
                            <span>
                                I hereby certify that the information provided is true and correct, and I explicitly consent to the collection, verification, and processing of my personal details by the Roman Catholic Archdiocese of Lipa for canonical record authentication.
                            </span>
                        </label>
                        {errors.consent_given && (
                            <p className="text-rose-600 text-xs font-medium">{errors.consent_given}</p>
                        )}
                    </div>

                    <FormActions
                        submitLabel="Submit Document Claim"
                        cancelHref="/portal/dashboard"
                        processing={processing || !data.consent_given}
                    />
                </form>
            </div>
        </PortalLayout>
    );
}
