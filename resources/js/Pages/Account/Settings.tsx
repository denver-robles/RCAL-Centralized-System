import React, { useState } from 'react';
import { Head, useForm, usePage } from '@inertiajs/react';
import { PortalLayout } from '@/Layouts/PortalLayout';
import { PageProps } from '@/types';
import FaceEnrollmentModal from '@/Components/FaceEnrollmentModal';
import { normalizePhilippineMobileNumber } from '@/utils/portalValidation';
import {
    User,
    Mail,
    Phone,
    MapPin,
    Lock,
    KeyRound,
    Shield,
    ShieldCheck,
    ScanFace,
    Calendar,
    Save,
    CheckCircle2,
    AlertCircle,
    Eye,
    EyeOff,
    Building2,
    Clock,
    BadgeCheck,
} from 'lucide-react';

interface Props {
    userProfile: {
        id: number;
        username: string;
        email: string;
        display_name: string | null;
        first_name: string | null;
        middle_name: string | null;
        last_name: string | null;
        name_suffix: string | null;
        date_of_birth: string | null;
        phone: string | null;
        postal_address: string | null;
        role: string | null;
        role_label: string | null;
        is_staff: boolean;
        is_parishioner: boolean;
        is_archdiocese_wide: boolean;
        home_parish_id: number | null;
        home_parish_name: string | null;
        identity_status: string;
        id_verified_at: string | null;
        extracted_id_type: string | null;
        id_number_masked: string | null;
        has_face_reference: boolean;
        created_at: string | null;
        last_login_at: string | null;
    };
    parishes: Array<{
        id: number;
        name: string;
        municipality?: string | null;
        city_municipality?: string | null;
    }>;
}

export default function AccountSettings({ userProfile, parishes }: Props) {
    const { flash } = usePage<PageProps>().props;
    const [activeSection, setActiveSection] = useState<'profile' | 'credentials' | 'identity'>('profile');
    const [faceModalOpen, setFaceModalOpen] = useState(false);
    const [phoneValidationError, setPhoneValidationError] = useState<string | null>(null);

    // Password visibility toggles
    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    // Profile & Contact Info Form
    const profileForm = useForm({
        display_name: userProfile.display_name || '',
        first_name: userProfile.first_name || '',
        middle_name: userProfile.middle_name || '',
        last_name: userProfile.last_name || '',
        name_suffix: userProfile.name_suffix || '',
        email: userProfile.email || '',
        phone: userProfile.phone || '',
        postal_address: userProfile.postal_address || '',
        date_of_birth: userProfile.date_of_birth || '',
    });

    // Credentials Form
    const credentialsForm = useForm({
        username: userProfile.username || '',
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const handleProfileSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const normalizedPhone = normalizePhilippineMobileNumber(profileForm.data.phone);
        if (!normalizedPhone) {
            setPhoneValidationError('Please enter a valid Philippine mobile number.');
            return;
        }

        setPhoneValidationError(null);
        profileForm.transform((formData) => ({ ...formData, phone: normalizedPhone }));
        profileForm.patch('/account/settings/profile', {
            preserveScroll: true,
            onSuccess: () => profileForm.setData('phone', normalizedPhone),
            onFinish: () => profileForm.transform((formData) => formData),
        });
    };

    const handleCredentialsSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        credentialsForm.put('/account/settings/credentials', {
            preserveScroll: true,
            onSuccess: () => {
                credentialsForm.reset('current_password', 'password', 'password_confirmation');
            },
        });
    };

    return (
        <PortalLayout
            title="Account Settings"
            subtitle="Manage your personal profile, credentials, and contact details across the RCAL Centralized System."
            activeTab="account_settings"
        >
            <Head title="Account Settings — RCAL PIMS" />

            <div className="space-y-6">
                {/* Navigation Tabs Header */}
                <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-2 sm:p-2.5">
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => setActiveSection('profile')}
                            className={`flex items-center gap-2.5 px-4 sm:px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                                activeSection === 'profile'
                                    ? 'bg-[#0b1727] text-amber-400 shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                            }`}
                        >
                            <User className="w-4 h-4" />
                            <span>Contact & Profile</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveSection('credentials')}
                            className={`flex items-center gap-2.5 px-4 sm:px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                                activeSection === 'credentials'
                                    ? 'bg-[#0b1727] text-amber-400 shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                            }`}
                        >
                            <KeyRound className="w-4 h-4" />
                            <span>Credentials & Security</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveSection('identity')}
                            className={`flex items-center gap-2.5 px-4 sm:px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                                activeSection === 'identity'
                                    ? 'bg-[#0b1727] text-amber-400 shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                            }`}
                        >
                            <ShieldCheck className="w-4 h-4" />
                            <span>Identity & Biometrics</span>
                        </button>
                    </div>
                </div>

                {/* Section 1: Contact & Profile Info */}
                {activeSection === 'profile' && (
                    <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden animate-page-fade">
                        <div className="p-6 sm:p-8 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                            <div>
                                <h2 className="text-xl font-serif font-bold text-slate-900 flex items-center gap-2.5">
                                    <User className="w-5 h-5 text-amber-600" />
                                    <span>Personal & Contact Information</span>
                                </h2>
                                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                                    Update your registered contact number, email, and canonical identification details.
                                </p>
                            </div>

                            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200/80 text-xs font-semibold text-amber-800 self-start sm:self-auto">
                                <Building2 className="w-3.5 h-3.5 text-amber-600" />
                                <span>{userProfile.home_parish_name || (userProfile.is_archdiocese_wide ? 'Archdiocesan Curia' : 'Assigned Jurisdiction')}</span>
                            </div>
                        </div>

                        <form onSubmit={handleProfileSubmit} className="p-6 sm:p-8 space-y-6">
                            {/* Contact Details Grid */}
                            <div>
                                <h3 className="text-xs uppercase font-bold tracking-wider text-slate-400 mb-4">
                                    Contact Details
                                </h3>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                    {/* Email */}
                                    <div>
                                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                            Email Address (Gmail) <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <input
                                                type="email"
                                                required
                                                value={profileForm.data.email}
                                                onChange={(e) => profileForm.setData('email', e.target.value)}
                                                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 pl-10 text-sm text-slate-900 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                                placeholder="e.g. maria.santos@gmail.com"
                                            />
                                            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                                        </div>
                                        <p className="text-[11px] text-slate-500 mt-1">
                                            Used for password recovery notifications and canonical updates.
                                        </p>
                                        {profileForm.errors.email && (
                                            <p className="text-xs text-rose-600 mt-1 flex items-center gap-1">
                                                <AlertCircle className="w-3.5 h-3.5" />
                                                <span>{profileForm.errors.email}</span>
                                            </p>
                                        )}
                                    </div>

                                    {/* Phone / Contact Number */}
                                    <div>
                                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                            Contact / Mobile Number <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <input
                                                type="text"
                                                required
                                                value={profileForm.data.phone}
                                                onChange={(e) => {
                                                    setPhoneValidationError(null);
                                                    profileForm.setData('phone', e.target.value);
                                                }}
                                                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 pl-10 text-sm text-slate-900 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                                placeholder="09171234567 or +639171234567"
                                            />
                                            <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                                        </div>
                                        <p className="text-[11px] text-slate-500 mt-1">
                                            Can also be used as your identifier for password recovery.
                                        </p>
                                        {profileForm.errors.phone && (
                                            <p className="text-xs text-rose-600 mt-1 flex items-center gap-1">
                                                <AlertCircle className="w-3.5 h-3.5" />
                                                <span>{profileForm.errors.phone}</span>
                                            </p>
                                        )}
                                        {phoneValidationError && (
                                            <p className="text-xs text-rose-600 mt-1 flex items-center gap-1">
                                                <AlertCircle className="w-3.5 h-3.5" />
                                                <span>{phoneValidationError}</span>
                                            </p>
                                        )}
                                    </div>

                                    {/* Postal Address */}
                                    <div className="md:col-span-2">
                                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                            Postal / Residential Address
                                        </label>
                                        <div className="relative">
                                            <textarea
                                                rows={2}
                                                value={profileForm.data.postal_address}
                                                onChange={(e) => profileForm.setData('postal_address', e.target.value)}
                                                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 pl-10 text-sm text-slate-900 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 shadow-2xs resize-none"
                                                placeholder="Street address, Barangay, Municipality/City, Province"
                                            />
                                            <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                                        </div>
                                        {profileForm.errors.postal_address && (
                                            <p className="text-xs text-rose-600 mt-1 flex items-center gap-1">
                                                <AlertCircle className="w-3.5 h-3.5" />
                                                <span>{profileForm.errors.postal_address}</span>
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <hr className="border-slate-100" />

                            {/* Name & Identity Grid */}
                            <div>
                                <h3 className="text-xs uppercase font-bold tracking-wider text-slate-400 mb-4">
                                    Canonical Name & Identification
                                </h3>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                    {/* First Name */}
                                    <div>
                                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                            First Name
                                        </label>
                                        <input
                                            type="text"
                                            value={profileForm.data.first_name}
                                            onChange={(e) => profileForm.setData('first_name', e.target.value)}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                            placeholder="e.g. Maria"
                                        />
                                        {profileForm.errors.first_name && (
                                            <p className="text-xs text-rose-600 mt-1">{profileForm.errors.first_name}</p>
                                        )}
                                    </div>

                                    {/* Middle Name */}
                                    <div>
                                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                            Middle Name
                                        </label>
                                        <input
                                            type="text"
                                            value={profileForm.data.middle_name}
                                            onChange={(e) => profileForm.setData('middle_name', e.target.value)}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                            placeholder="e.g. Reyes"
                                        />
                                        {profileForm.errors.middle_name && (
                                            <p className="text-xs text-rose-600 mt-1">{profileForm.errors.middle_name}</p>
                                        )}
                                    </div>

                                    {/* Last Name */}
                                    <div>
                                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                            Last Name
                                        </label>
                                        <input
                                            type="text"
                                            value={profileForm.data.last_name}
                                            onChange={(e) => profileForm.setData('last_name', e.target.value)}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                            placeholder="e.g. Dela Cruz"
                                        />
                                        {profileForm.errors.last_name && (
                                            <p className="text-xs text-rose-600 mt-1">{profileForm.errors.last_name}</p>
                                        )}
                                    </div>

                                    {/* Suffix */}
                                    <div>
                                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                            Suffix
                                        </label>
                                        <input
                                            type="text"
                                            value={profileForm.data.name_suffix}
                                            onChange={(e) => profileForm.setData('name_suffix', e.target.value)}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                            placeholder="Jr., Sr., III"
                                        />
                                        {profileForm.errors.name_suffix && (
                                            <p className="text-xs text-rose-600 mt-1">{profileForm.errors.name_suffix}</p>
                                        )}
                                    </div>

                                    {/* Display Name */}
                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                            Display / Formatted Name
                                        </label>
                                        <input
                                            type="text"
                                            value={profileForm.data.display_name}
                                            onChange={(e) => profileForm.setData('display_name', e.target.value)}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                            placeholder="Leave blank to auto-generate from full name"
                                        />
                                        {profileForm.errors.display_name && (
                                            <p className="text-xs text-rose-600 mt-1">{profileForm.errors.display_name}</p>
                                        )}
                                    </div>

                                    {/* Date of Birth */}
                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                            Date of Birth
                                        </label>
                                        <div className="relative">
                                            <input
                                                type="date"
                                                value={profileForm.data.date_of_birth}
                                                onChange={(e) => profileForm.setData('date_of_birth', e.target.value)}
                                                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 pl-10 text-sm text-slate-900 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                            />
                                            <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                                        </div>
                                        {profileForm.errors.date_of_birth && (
                                            <p className="text-xs text-rose-600 mt-1">{profileForm.errors.date_of_birth}</p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Submit Button */}
                            <div className="pt-4 flex items-center justify-end">
                                <button
                                    type="submit"
                                    disabled={profileForm.processing}
                                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#0b1727] hover:bg-[#14253d] text-amber-400 hover:text-amber-300 text-sm font-bold shadow-md transition-all disabled:opacity-60"
                                >
                                    <Save className="w-4 h-4" />
                                    <span>{profileForm.processing ? 'Saving Details...' : 'Save Profile & Contact Info'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {/* Section 2: Credentials & Security */}
                {activeSection === 'credentials' && (
                    <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden animate-page-fade">
                        <div className="p-6 sm:p-8 border-b border-slate-100 bg-slate-50/50">
                            <h2 className="text-xl font-serif font-bold text-slate-900 flex items-center gap-2.5">
                                <KeyRound className="w-5 h-5 text-amber-600" />
                                <span>Credentials & Security</span>
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-600 mt-1">
                                Update your sign-in username or establish a new secure password.
                            </p>
                        </div>

                        <form onSubmit={handleCredentialsSubmit} className="p-6 sm:p-8 space-y-6">
                            {/* Username Field */}
                            <div className="max-w-md">
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                    Username / Account Handle <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative">
                                    <input
                                        type="text"
                                        required
                                        value={credentialsForm.data.username}
                                        onChange={(e) => credentialsForm.setData('username', e.target.value)}
                                        className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 pl-10 text-sm font-mono text-slate-900 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                        placeholder="e.g. maria.santos"
                                    />
                                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                                </div>
                                <p className="text-[11px] text-slate-500 mt-1">
                                    Letters, numbers, periods, dashes, and underscores only.
                                </p>
                                {credentialsForm.errors.username && (
                                    <p className="text-xs text-rose-600 mt-1 flex items-center gap-1">
                                        <AlertCircle className="w-3.5 h-3.5" />
                                        <span>{credentialsForm.errors.username}</span>
                                    </p>
                                )}
                            </div>

                            <hr className="border-slate-100" />

                            {/* Password Change Fields */}
                            <div>
                                <h3 className="text-xs uppercase font-bold tracking-wider text-slate-400 mb-2">
                                    Change Password
                                </h3>
                                <p className="text-xs text-slate-500 mb-4">
                                    Leave blank if you do not wish to change your current password.
                                </p>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                                    {/* Current Password */}
                                    <div>
                                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                            Current Password
                                        </label>
                                        <div className="relative">
                                            <input
                                                type={showCurrentPassword ? 'text' : 'password'}
                                                value={credentialsForm.data.current_password}
                                                onChange={(e) => credentialsForm.setData('current_password', e.target.value)}
                                                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                                placeholder="Enter current password"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                                                className="p-1 text-slate-400 hover:text-slate-600 absolute right-2.5 top-2.5"
                                                tabIndex={-1}
                                            >
                                                {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                            </button>
                                        </div>
                                        {credentialsForm.errors.current_password && (
                                            <p className="text-xs text-rose-600 mt-1 flex items-center gap-1">
                                                <AlertCircle className="w-3.5 h-3.5" />
                                                <span>{credentialsForm.errors.current_password}</span>
                                            </p>
                                        )}
                                    </div>

                                    {/* New Password */}
                                    <div>
                                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                            New Password
                                        </label>
                                        <div className="relative">
                                            <input
                                                type={showNewPassword ? 'text' : 'password'}
                                                value={credentialsForm.data.password}
                                                onChange={(e) => credentialsForm.setData('password', e.target.value)}
                                                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                                placeholder="Min. 8 characters"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowNewPassword(!showNewPassword)}
                                                className="p-1 text-slate-400 hover:text-slate-600 absolute right-2.5 top-2.5"
                                                tabIndex={-1}
                                            >
                                                {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                            </button>
                                        </div>
                                        {credentialsForm.errors.password && (
                                            <p className="text-xs text-rose-600 mt-1 flex items-center gap-1">
                                                <AlertCircle className="w-3.5 h-3.5" />
                                                <span>{credentialsForm.errors.password}</span>
                                            </p>
                                        )}
                                    </div>

                                    {/* Confirm New Password */}
                                    <div>
                                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                            Confirm New Password
                                        </label>
                                        <div className="relative">
                                            <input
                                                type={showConfirmPassword ? 'text' : 'password'}
                                                value={credentialsForm.data.password_confirmation}
                                                onChange={(e) => credentialsForm.setData('password_confirmation', e.target.value)}
                                                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                                placeholder="Re-type new password"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                                className="p-1 text-slate-400 hover:text-slate-600 absolute right-2.5 top-2.5"
                                                tabIndex={-1}
                                            >
                                                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Security Notice Card */}
                            <div className="bg-amber-50/60 border border-amber-200/80 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-900">
                                <Shield className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                                <div className="space-y-1">
                                    <p className="font-bold">Canonical Security Recommendation</p>
                                    <p className="text-amber-800 leading-relaxed">
                                        Use a strong password combining uppercase and lowercase letters, numbers, and symbols. Never share your credentials. All credential adjustments are permanently recorded in the Archdiocesan Curia audit logs pursuant to Republic Act No. 10173.
                                    </p>
                                </div>
                            </div>

                            {/* Submit Button */}
                            <div className="pt-4 flex items-center justify-end">
                                <button
                                    type="submit"
                                    disabled={credentialsForm.processing}
                                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#0b1727] hover:bg-[#14253d] text-amber-400 hover:text-amber-300 text-sm font-bold shadow-md transition-all disabled:opacity-60"
                                >
                                    <Save className="w-4 h-4" />
                                    <span>{credentialsForm.processing ? 'Updating Credentials...' : 'Save Credentials'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {/* Section 3: Identity & Biometrics */}
                {activeSection === 'identity' && (
                    <div className="space-y-6 animate-page-fade">
                        {/* ID Verification & Biometrics Status Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Card 1: Government ID Document */}
                            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-6 flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between gap-3 mb-4">
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-700">
                                                <BadgeCheck className="w-5 h-5" />
                                            </div>
                                            <div>
                                                <h3 className="font-serif font-bold text-slate-900 text-base">
                                                    Government ID Verification
                                                </h3>
                                                <p className="text-xs text-slate-500">Document identity proof</p>
                                            </div>
                                        </div>

                                        {userProfile.identity_status === 'verified' ? (
                                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                Verified
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                                <Clock className="w-3.5 h-3.5" />
                                                Pending ID
                                            </span>
                                        )}
                                    </div>

                                    <div className="space-y-2.5 text-xs text-slate-600 bg-slate-50 rounded-xl p-4 border border-slate-100">
                                        <div className="flex justify-between items-center">
                                            <span className="font-semibold text-slate-500">ID Document Type:</span>
                                            <span className="font-bold text-slate-800">
                                                {userProfile.extracted_id_type || (userProfile.is_staff ? 'Diocesan Canonical Staff ID' : 'None enrolled')}
                                            </span>
                                        </div>
                                        {userProfile.id_number_masked && (
                                            <div className="flex justify-between items-center">
                                                <span className="font-semibold text-slate-500">Masked ID Number:</span>
                                                <span className="font-mono font-bold text-slate-800">{userProfile.id_number_masked}</span>
                                            </div>
                                        )}
                                        {userProfile.id_verified_at && (
                                            <div className="flex justify-between items-center">
                                                <span className="font-semibold text-slate-500">Verified Timestamp:</span>
                                                <span className="font-medium text-slate-800">{userProfile.id_verified_at}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {userProfile.is_parishioner && userProfile.identity_status !== 'verified' && (
                                    <div className="mt-5">
                                        <a
                                            href="/identity/verify"
                                            className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors shadow-xs"
                                        >
                                            <BadgeCheck className="w-4 h-4" />
                                            <span>Complete Government ID Verification</span>
                                        </a>
                                    </div>
                                )}
                            </div>

                            {/* Card 2: Biometric Face Recognition */}
                            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-6 flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between gap-3 mb-4">
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-700">
                                                <ScanFace className="w-5 h-5" />
                                            </div>
                                            <div>
                                                <h3 className="font-serif font-bold text-slate-900 text-base">
                                                    Biometric Face Recognition
                                                </h3>
                                                <p className="text-xs text-slate-500">Face++ 1:1 facial biometric matching</p>
                                            </div>
                                        </div>

                                        {userProfile.has_face_reference ? (
                                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                Enrolled
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                                Not Enrolled
                                            </span>
                                        )}
                                    </div>

                                    <div className="space-y-2.5 text-xs text-slate-600 bg-slate-50 rounded-xl p-4 border border-slate-100">
                                        <p className="leading-relaxed">
                                            Face Biometrics allows passwordless sign-in using your device camera with presentation attack detection (PAD).
                                        </p>
                                        <div className="flex justify-between items-center pt-1 border-t border-slate-200/60">
                                            <span className="font-semibold text-slate-500">Biometric Reference Status:</span>
                                            <span className="font-bold text-slate-800">
                                                {userProfile.has_face_reference ? 'Active Reference On File' : 'No Reference Captured'}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-5">
                                    <button
                                        type="button"
                                        onClick={() => setFaceModalOpen(true)}
                                        className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-[#0b1727] hover:bg-[#14253d] text-amber-400 hover:text-amber-300 font-bold text-xs transition-colors shadow-xs"
                                    >
                                        <ScanFace className="w-4 h-4" />
                                        <span>{userProfile.has_face_reference ? 'Re-enroll / Update Face Photo' : 'Enroll Biometric Face Reference'}</span>
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Card 3: Account Audit & Canonical Role Summary */}
                        <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-6 sm:p-8">
                            <h3 className="font-serif font-bold text-slate-900 text-lg mb-4 flex items-center gap-2">
                                <Shield className="w-5 h-5 text-amber-600" />
                                <span>Canonical Account Status</span>
                            </h3>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                                    <span className="block text-slate-400 uppercase font-bold text-[10px] mb-1">
                                        Account Role
                                    </span>
                                    <span className="font-bold text-slate-900 text-sm">
                                        {userProfile.role_label}
                                    </span>
                                </div>

                                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                                    <span className="block text-slate-400 uppercase font-bold text-[10px] mb-1">
                                        Jurisdiction / Parish
                                    </span>
                                    <span className="font-bold text-slate-900 text-sm truncate block">
                                        {userProfile.home_parish_name || (userProfile.is_archdiocese_wide ? 'Curia Chancery' : 'General')}
                                    </span>
                                </div>

                                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                                    <span className="block text-slate-400 uppercase font-bold text-[10px] mb-1">
                                        Member Since
                                    </span>
                                    <span className="font-bold text-slate-900 text-sm">
                                        {userProfile.created_at || 'Canonical Inception'}
                                    </span>
                                </div>

                                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                                    <span className="block text-slate-400 uppercase font-bold text-[10px] mb-1">
                                        Last Login Timestamp
                                    </span>
                                    <span className="font-bold text-slate-900 text-sm">
                                        {userProfile.last_login_at || 'Active Session'}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Face Biometric Enrollment Modal */}
            <FaceEnrollmentModal
                isOpen={faceModalOpen}
                onClose={() => setFaceModalOpen(false)}
            />
        </PortalLayout>
    );
}
