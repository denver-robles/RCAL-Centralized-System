import React, { useState, useRef, useEffect } from 'react';
import { Head, useForm, Link, usePage, router } from '@inertiajs/react';
import axios from 'axios';
import { Parish, PageProps } from '@/types';
import BiometricLivenessScanner from '@/Components/BiometricLivenessScanner';
import { isValidContactNumber } from '@/utils/portalValidation';
import {
    Shield,
    FileText,
    Building2,
    AlertCircle,
    CheckCircle2,
    Eye,
    EyeOff,
    UploadCloud,
    ArrowRight,
    ArrowLeft,
    Loader2,
    RefreshCw,
    ShieldCheck,
    Sparkles,
    X,
    LogIn,
} from 'lucide-react';

interface RegisterProps {
    parishes: Parish[];
}

const PHILIPPINE_IDS = [
    { value: 'philsys_national_id', label: 'PhilSys National ID (PhilID / ePhilID)' },
    { value: 'drivers_license', label: "LTO Driver's License" },
    { value: 'passport', label: 'DFA Philippine Passport' },
    { value: 'umid', label: 'Unified Multi-Purpose ID (UMID)' },
    { value: 'postal_id', label: 'PhilPost Postal ID' },
    { value: 'prc_id', label: 'PRC Professional Identification Card' },
];

const MAX_API_ID_IMAGE_BYTES = 850 * 1024;
const MAX_API_ID_IMAGE_DIMENSION = 1600;

/**
 * Downscale oversized or non-JPEG government ID photos via canvas while keeping text crisp
 * so OCR.space (<1MB limit) and Face++ (<2MB limit) never reject clear high-resolution uploads.
 */
async function optimizeIdImageForApi(dataUrl: string): Promise<string> {
    const estimateBytes = (url: string): number => {
        const commaIdx = url.indexOf(',');
        const raw = commaIdx >= 0 ? url.slice(commaIdx + 1) : url;
        return Math.ceil((raw.length * 3) / 4);
    };

    try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => reject(new Error('Failed to decode ID image'));
            image.src = dataUrl;
        });

        const isJpeg = /^data:image\/jpe?g;base64,/i.test(dataUrl);
        const maxSide = Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height);

        if (isJpeg && estimateBytes(dataUrl) <= MAX_API_ID_IMAGE_BYTES && maxSide <= MAX_API_ID_IMAGE_DIMENSION) {
            return dataUrl;
        }

        const scale = maxSide > MAX_API_ID_IMAGE_DIMENSION ? MAX_API_ID_IMAGE_DIMENSION / maxSide : 1;
        const targetWidth = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
        const targetHeight = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            return dataUrl;
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        for (const quality of [0.9, 0.8, 0.7]) {
            const jpegDataUrl = canvas.toDataURL('image/jpeg', quality);
            if (estimateBytes(jpegDataUrl) <= MAX_API_ID_IMAGE_BYTES || quality === 0.7) {
                return jpegDataUrl;
            }
        }

        return dataUrl;
    } catch {
        return dataUrl;
    }
}

export default function Register({ parishes = [] }: RegisterProps) {
    const { flash } = usePage<PageProps>().props;
    const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);

    // Password visibility
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

    // Step 1: Real-time Email Availability State
    const [isCheckingEmail, setIsCheckingEmail] = useState(false);
    const [emailError, setEmailError] = useState<string | null>(null);
    const [emailAvailable, setEmailAvailable] = useState<boolean>(false);
    const [step1Error, setStep1Error] = useState<string | null>(null);

    // Form Submission Notification & Sign-In Prompt State
    const [submissionError, setSubmissionError] = useState<string | null>(null);
    const [showSuccessModal, setShowSuccessModal] = useState<boolean>(false);
    const [registeredUserData, setRegisteredUserData] = useState<{
        email: string;
        name: string;
    } | null>(null);

    // Step 2: ID Verification State
    const [idPreview, setIdPreview] = useState<string | null>(null);
    const [idVerifying, setIdVerifying] = useState(false);
    const [idVerified, setIdVerified] = useState(false);
    const [idOcrText, setIdOcrText] = useState<string>('');
    const [idOcrScanning, setIdOcrScanning] = useState<boolean>(false);
    const [idOcrProgress, setIdOcrProgress] = useState<number>(0);
    const [idDetails, setIdDetails] = useState<{
        extracted_name?: string;
        id_number_masked?: string;
        message?: string;
    } | null>(null);
    const [idError, setIdError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Step 3: Hands-Free Active Liveness Biometrics State
    const [selfiePreview, setSelfiePreview] = useState<string | null>(null);
    const [faceVerifying, setFaceVerifying] = useState(false);
    const [faceVerified, setFaceVerified] = useState(false);
    const [faceConfidence, setFaceConfidence] = useState<number | null>(null);
    const [faceError, setFaceError] = useState<string | null>(null);

    // Form Data
    const { data, setData, post, processing, errors, reset } = useForm({
        first_name: '',
        middle_name: '',
        last_name: '',
        name_suffix: '',
        date_of_birth: '',
        email: '',
        phone: '',
        home_parish_id: parishes.length > 0 ? parishes[0].id : '',
        password: '',
        password_confirmation: '',
        id_type: 'philsys_national_id',
        id_image: '',
        ocr_text: '',
        live_selfie: '',
        privacy_consent: false,
    });

    useEffect(() => {
        if (flash?.success && flash?.registered_email) {
            setRegisteredUserData({
                email: flash.registered_email,
                name: flash.registered_name || '',
            });
            setShowSuccessModal(true);
        }
    }, [flash]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setPrivacyModalOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    // Handle ID File Upload with Client-Side OCR scanning
    const handleIdFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            setIdError('Please upload a valid image file (JPG or PNG).');
            return;
        }

        if (file.size > 8 * 1024 * 1024) {
            setIdError('File size exceeds 8MB limit. Please provide a lighter image.');
            return;
        }

        setIdError(null);
        setIdVerified(false);
        setIdDetails(null);
        setIdOcrText('');
        setFaceVerified(false);
        setSelfiePreview(null);
        setData((prev) => ({ ...prev, id_image: '', ocr_text: '' }));

        const reader = new FileReader();
        reader.onload = async () => {
            const rawBase64 = reader.result as string;
            const optimizedBase64 = await optimizeIdImageForApi(rawBase64);
            setIdPreview(optimizedBase64);
            setData((prev) => ({ ...prev, id_image: optimizedBase64, ocr_text: '' }));

            // Execute local OCR text extraction in background via Tesseract.js
            setIdOcrScanning(true);
            setIdOcrProgress(10);
            try {
                const { recognize } = await import('tesseract.js');
                const result = await recognize(optimizedBase64, 'eng');
                const text = result?.data?.text || '';
                setIdOcrText(text);
                setData((prev) => ({ ...prev, ocr_text: text }));
                setIdOcrProgress(100);
            } catch (ocrErr) {
                console.warn('Local OCR notification:', ocrErr);
            } finally {
                setIdOcrScanning(false);
            }
        };
        reader.readAsDataURL(file);
    };

    // Verify ID via API with OCR matching
    const handleVerifyIdDocument = async () => {
        if (!data.id_image) {
            setIdError('Please select or capture a government ID photo first.');
            return;
        }

        setIdVerifying(true);
        setIdError(null);

        try {
            const response = await axios.post('/register/verify-id', {
                id_image: data.id_image,
                id_type: data.id_type,
                first_name: data.first_name,
                middle_name: data.middle_name,
                last_name: data.last_name,
                date_of_birth: data.date_of_birth || undefined,
                ocr_text: idOcrText || undefined,
            });

            if (response.data.success) {
                setIdVerified(true);
                setIdDetails({
                    extracted_name: response.data.extracted_name,
                    id_number_masked: response.data.id_number_masked,
                    message: response.data.message,
                });
            } else {
                setIdError(response.data.error || 'Failed to verify government ID.');
            }
        } catch (err: any) {
            console.error('ID Verification error:', err);
            setIdError(
                err.response?.data?.error ||
                err.response?.data?.message ||
                'Unable to verify document. Ensure the photo is clear, well-lit, and uncropped.'
            );
        } finally {
            setIdVerifying(false);
        }
    };

    // Compare Live Face with ID photo via Face++
    const handleVerifyFaceBiometrics = async (capturedSelfie?: string) => {
        const selfie = capturedSelfie || data.live_selfie || selfiePreview;
        if (!data.id_image || !selfie) {
            setFaceError('Both Government ID and live webcam selfie are required.');
            return;
        }

        setFaceVerifying(true);
        setFaceError(null);

        try {
            const response = await axios.post('/register/verify-face', {
                id_image: data.id_image,
                live_selfie: selfie,
            });

            if (response.data.matched) {
                setFaceVerified(true);
                setFaceConfidence(response.data.confidence);
            } else {
                setFaceError(
                    response.data.error ||
                    `Biometric match confidence (${response.data.confidence}%) is below required threshold (${response.data.threshold}%).`
                );
            }
        } catch (err: any) {
            console.error('Biometric verification error:', err);
            setFaceError(
                err.response?.data?.error ||
                err.response?.data?.message ||
                'Face biometric comparison failed. Please retake the photo with front-facing light and no glare.'
            );
        } finally {
            setFaceVerifying(false);
        }
    };

    // Step 1: Real-time Email Availability Check
    const checkEmailAvailability = async (emailToCheck?: string): Promise<boolean> => {
        const emailValue = (emailToCheck !== undefined ? emailToCheck : data.email).trim();
        if (!emailValue) {
            setEmailError('Email address is required.');
            setEmailAvailable(false);
            return false;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(emailValue)) {
            setEmailError('Please enter a valid email address.');
            setEmailAvailable(false);
            return false;
        }

        setIsCheckingEmail(true);
        setEmailError(null);

        try {
            const response = await axios.post('/register/check-email', {
                email: emailValue,
            });

            if (response.data.available) {
                setEmailError(null);
                setEmailAvailable(true);
                return true;
            } else {
                setEmailError(response.data.message || 'This email address is already registered.');
                setEmailAvailable(false);
                return false;
            }
        } catch (err: any) {
            const msg =
                err.response?.data?.message ||
                err.response?.data?.error ||
                err.response?.data?.errors?.email?.[0] ||
                'Unable to verify email availability.';
            setEmailError(msg);
            setEmailAvailable(false);
            return false;
        } finally {
            setIsCheckingEmail(false);
        }
    };

    // Step 1 Validation & Proceed
    const handleProceedToStep2 = async () => {
        setStep1Error(null);

        if (!data.first_name.trim() || !data.last_name.trim()) {
            setStep1Error('Please enter both your first name and last name.');
            return;
        }

        if (!data.phone.trim()) {
            setStep1Error('Please enter your mobile phone number.');
            return;
        }

        if (!isValidContactNumber(data.phone)) {
            setStep1Error('Please enter a valid Philippine mobile number.');
            return;
        }

        if (!data.email.trim()) {
            setStep1Error('Please enter your email address.');
            return;
        }

        if (!data.password || data.password.length < 8) {
            setStep1Error('Password must contain at least 8 characters.');
            return;
        }

        if (data.password !== data.password_confirmation) {
            setStep1Error('Password confirmation does not match.');
            return;
        }

        const isAvailable = await checkEmailAvailability(data.email);
        if (!isAvailable) {
            setStep1Error('This email address cannot be used. Please provide a different email or sign in.');
            return;
        }

        setCurrentStep(2);
    };

    // Final Form Submission with Outcome Notification & Sign-In Prompt
    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        setSubmissionError(null);

        post('/register', {
            onSuccess: (page) => {
                const flashData = page.props.flash as any;
                const regEmail = flashData?.registered_email || data.email;
                const regName = flashData?.registered_name || `${data.first_name} ${data.last_name}`.trim();

                setRegisteredUserData({
                    email: regEmail,
                    name: regName,
                });
                setShowSuccessModal(true);
            },
            onError: (formErrors) => {
                const errorKeys = Object.keys(formErrors);
                if (errorKeys.length > 0) {
                    const primaryError = formErrors[errorKeys[0]];
                    setSubmissionError(primaryError);

                    if (formErrors.email) {
                        setEmailError(formErrors.email);
                        setCurrentStep(1);
                    } else if (formErrors.id_image) {
                        setCurrentStep(2);
                    } else if (formErrors.live_selfie) {
                        setCurrentStep(3);
                    }
                } else {
                    setSubmissionError('Account creation could not be completed. Please review your details.');
                }
            },
            onFinish: () => reset('password', 'password_confirmation'),
        });
    };

    const stepHeading =
        currentStep === 1
            ? 'Create account'
            : currentStep === 2
                ? 'Verify your ID'
                : currentStep === 3
                    ? 'Face biometrics'
                    : 'Review & consent';

    const stepSubheading =
        currentStep === 1
            ? 'Enter your canonical name and contact credentials as they appear on official records.'
            : currentStep === 2
                ? 'Upload an authentic Philippine Government ID for document inspection and OCR verification.'
                : currentStep === 3
                    ? 'Capture a live webcam portrait to verify your identity against your Government ID.'
                    : 'Confirm your verified credentials and consent to Data Privacy Act (RA 10173) processing.';

    return (
        <div className="min-h-screen relative bg-[#fcfaf5] flex flex-col lg:flex-row font-sans overflow-x-hidden selection:bg-amber-400 selection:text-slate-950">
            <Head title="Create Account — Roman Catholic Archdiocese of Lipa" />

            {/* Diagonal clip-path helper for desktop split */}
            <style>{`
                @media (min-width: 1024px) {
                    .rcal-diagonal-register-right {
                        clip-path: polygon(0 0, 100% 0, 100% 100%, 14% 100%);
                    }
                }
            `}</style>

            {/* ── LEFT CANVAS: Editorial Multi-Step Registration Form ── */}
            <div className="w-full lg:w-[52%] min-h-screen flex flex-col justify-between px-6 sm:px-12 lg:px-14 xl:px-20 py-7 relative z-10">
                {/* Top Brand & Mobile Home Link */}
                <div className="flex items-center justify-between">
                    <Link href="/" className="flex items-center gap-2.5 group">
                        <img
                            src="/images/logo.png"
                            alt="Archdiocese of Lipa Logo"
                            className="w-9 h-9 object-contain rounded-full border border-amber-400/60 shadow-xs"
                        />
                        <div className="leading-tight">
                            <span className="block text-xs font-bold tracking-wider uppercase text-[#0b1727]">
                                RCAL PIMS
                            </span>
                            <span className="block text-[11px] text-slate-500">
                                Archdiocese of Lipa
                            </span>
                        </div>
                    </Link>

                    <Link
                        href="/"
                        className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0b1727] transition"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Home
                    </Link>
                </div>

                {/* Main Wizard Container */}
                <div className="w-full max-w-lg mx-auto my-auto py-6 animate-auth-form">
                    {/* General Submission Outcome Notification Banner */}
                    {submissionError && (
                        <div className="mb-5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5 shadow-xs">
                            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                            <div className="flex-1 space-y-0.5">
                                <div className="flex items-center justify-between">
                                    <p className="font-bold text-rose-900">Account Creation Unsuccessful</p>
                                    <button
                                        type="button"
                                        onClick={() => setSubmissionError(null)}
                                        className="text-rose-500 hover:text-rose-700 p-0.5"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                                <p className="leading-relaxed">{submissionError}</p>
                            </div>
                        </div>
                    )}

                    {/* Heading with Short Gold Accent Bar */}
                    <div className="mb-5">
                        <div className="flex items-center justify-between gap-2">
                            <h1 className="text-2xl sm:text-3xl font-bold text-[#0b1727] tracking-tight">
                                {stepHeading}
                            </h1>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 bg-amber-100/80 border border-amber-300/60 px-2.5 py-0.5 rounded-full">
                                Step {currentStep} of 4
                            </span>
                        </div>
                        <div className="w-9 h-[3px] bg-amber-500 rounded-full mt-2 animate-auth-bar" />
                        <p className="text-slate-600 text-xs mt-2.5 leading-relaxed">
                            {stepSubheading}
                        </p>
                    </div>

                    {/* Minimal 4-Step Progress Bar */}
                    <div className="w-full mb-6 grid grid-cols-4 gap-2">
                        {[
                            { step: 1, label: 'Details' },
                            { step: 2, label: 'Valid ID' },
                            { step: 3, label: 'Face Scan' },
                            { step: 4, label: 'Submit' },
                        ].map((item) => (
                            <div key={item.step} className="flex flex-col">
                                <div
                                    className={`w-full h-1 rounded-full transition-all duration-300 ${currentStep > item.step
                                            ? 'bg-amber-500'
                                            : currentStep === item.step
                                                ? 'bg-[#0b1727]'
                                                : 'bg-slate-200'
                                        }`}
                                />
                                <span
                                    className={`text-[10px] font-bold mt-1.5 tracking-wider uppercase ${currentStep === item.step
                                            ? 'text-[#0b1727]'
                                            : currentStep > item.step
                                                ? 'text-amber-700'
                                                : 'text-slate-400'
                                        }`}
                                >
                                    {item.label}
                                </span>
                            </div>
                        ))}
                    </div>

                    {/* ================= STEP 1: CANONICAL ACCOUNT DETAILS ================= */}
                    <div key={currentStep} className="animate-auth-step">
                        {currentStep === 1 && (
                            <div className="space-y-4">
                                {step1Error && (
                                    <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
                                        <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                                        <div className="space-y-0.5">
                                            <p className="font-bold">Cannot Proceed</p>
                                            <p className="leading-relaxed">{step1Error}</p>
                                        </div>
                                    </div>
                                )}

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase">
                                            First Name <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={data.first_name}
                                            onChange={(e) => setData('first_name', e.target.value)}
                                            placeholder="Maria Clara"
                                            className="w-full bg-transparent border-0 border-b border-slate-300 focus:border-amber-600 px-0 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-0 focus:outline-none transition-colors"
                                        />
                                        {errors.first_name && (
                                            <p className="text-rose-600 text-xs mt-1">{errors.first_name}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase">
                                            Last Name <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={data.last_name}
                                            onChange={(e) => setData('last_name', e.target.value)}
                                            placeholder="Santos"
                                            className="w-full bg-transparent border-0 border-b border-slate-300 focus:border-amber-600 px-0 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-0 focus:outline-none transition-colors"
                                        />
                                        {errors.last_name && (
                                            <p className="text-rose-600 text-xs mt-1">{errors.last_name}</p>
                                        )}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div className="sm:col-span-2">
                                        <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase">
                                            Middle Name <span className="text-slate-400 font-normal">(Optional)</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={data.middle_name}
                                            onChange={(e) => setData('middle_name', e.target.value)}
                                            placeholder="De los Reyes"
                                            className="w-full bg-transparent border-0 border-b border-slate-300 focus:border-amber-600 px-0 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-0 focus:outline-none transition-colors"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase">
                                            Suffix <span className="text-slate-400 font-normal">(Opt.)</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={data.name_suffix}
                                            onChange={(e) => setData('name_suffix', e.target.value)}
                                            placeholder="Jr., III"
                                            className="w-full bg-transparent border-0 border-b border-slate-300 focus:border-amber-600 px-0 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-0 focus:outline-none transition-colors"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase">
                                            Date of Birth
                                        </label>
                                        <input
                                            type="date"
                                            value={data.date_of_birth}
                                            onChange={(e) => setData('date_of_birth', e.target.value)}
                                            className="w-full bg-transparent border-0 border-b border-slate-300 focus:border-amber-600 px-0 py-2 text-sm text-slate-900 focus:ring-0 focus:outline-none transition-colors"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase">
                                            Mobile Phone <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="tel"
                                            required
                                            value={data.phone}
                                            onChange={(e) => setData('phone', e.target.value)}
                                            placeholder="09171234567 or +639171234567"
                                            className="w-full bg-transparent border-0 border-b border-slate-300 focus:border-amber-600 px-0 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-0 focus:outline-none transition-colors"
                                        />
                                        {errors.phone && (
                                            <p className="text-rose-600 text-xs mt-1">{errors.phone}</p>
                                        )}
                                    </div>
                                </div>

                                <div>
                                    <div className="flex items-center justify-between">
                                        <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase">
                                            Email Address <span className="text-rose-500">*</span>
                                        </label>
                                        {isCheckingEmail && (
                                            <span className="flex items-center gap-1 text-[10px] font-medium text-amber-700">
                                                <Loader2 className="w-3 h-3 animate-spin text-amber-600" />
                                                <span>Checking availability...</span>
                                            </span>
                                        )}
                                        {!isCheckingEmail && emailAvailable && !emailError && (
                                            <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                                                <CheckCircle2 className="w-3 h-3" />
                                                <span>Available</span>
                                            </span>
                                        )}
                                    </div>
                                    <input
                                        type="email"
                                        required
                                        value={data.email}
                                        onChange={(e) => {
                                            setData('email', e.target.value);
                                            setEmailAvailable(false);
                                            if (emailError) {
                                                setEmailError(null);
                                            }
                                        }}
                                        onBlur={() => {
                                            if (data.email.trim()) {
                                                checkEmailAvailability(data.email);
                                            }
                                        }}
                                        placeholder="maria.santos@email.ph"
                                        className={`w-full bg-transparent border-0 border-b px-0 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-0 focus:outline-none transition-colors ${
                                            emailError || errors.email
                                                ? 'border-rose-500 focus:border-rose-600'
                                                : emailAvailable
                                                  ? 'border-emerald-500 focus:border-emerald-600'
                                                  : 'border-slate-300 focus:border-amber-600'
                                        }`}
                                    />
                                    {(emailError || errors.email) && (
                                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-xs">
                                            <p className="text-rose-600 font-medium">
                                                {emailError || errors.email}
                                            </p>
                                            <Link
                                                href={`/login?identifier=${encodeURIComponent(data.email)}`}
                                                className="text-amber-700 hover:text-amber-800 underline font-semibold text-[11px]"
                                            >
                                                Sign in to this account &rarr;
                                            </Link>
                                        </div>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase">
                                        Home / Registered Parish <span className="text-rose-500">*</span>
                                    </label>
                                    <select
                                        required
                                        value={data.home_parish_id}
                                        onChange={(e) => setData('home_parish_id', Number(e.target.value))}
                                        className="w-full bg-transparent border-0 border-b border-slate-300 focus:border-amber-600 px-0 py-2 text-sm text-slate-900 focus:ring-0 focus:outline-none transition-colors"
                                    >
                                        <option value="" disabled>
                                            Select your parish
                                        </option>
                                        {parishes.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.name}{' '}
                                                {p.municipality || p.city_municipality
                                                    ? `(${p.municipality || p.city_municipality})`
                                                    : ''}
                                            </option>
                                        ))}
                                    </select>
                                    {errors.home_parish_id && (
                                        <p className="text-rose-600 text-xs mt-1">{errors.home_parish_id}</p>
                                    )}
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase">
                                            Password (min 8) <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative flex items-center border-b border-slate-300 focus-within:border-amber-600 transition-colors">
                                            <input
                                                type={showPassword ? 'text' : 'password'}
                                                required
                                                value={data.password}
                                                onChange={(e) => setData('password', e.target.value)}
                                                placeholder="••••••••••••"
                                                className="w-full bg-transparent border-0 px-0 py-2 pr-7 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-0 focus:outline-none"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPassword(!showPassword)}
                                                className="text-slate-400 hover:text-[#0b1727]"
                                            >
                                                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                            </button>
                                        </div>
                                        {errors.password && (
                                            <p className="text-rose-600 text-xs mt-1">{errors.password}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase">
                                            Confirm Password <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative flex items-center border-b border-slate-300 focus-within:border-amber-600 transition-colors">
                                            <input
                                                type={showConfirmPassword ? 'text' : 'password'}
                                                required
                                                value={data.password_confirmation}
                                                onChange={(e) => setData('password_confirmation', e.target.value)}
                                                placeholder="••••••••••••"
                                                className="w-full bg-transparent border-0 px-0 py-2 pr-7 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-0 focus:outline-none"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                                className="text-slate-400 hover:text-[#0b1727]"
                                            >
                                                {showConfirmPassword ? (
                                                    <EyeOff className="w-4 h-4" />
                                                ) : (
                                                    <Eye className="w-4 h-4" />
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    disabled={isCheckingEmail}
                                    onClick={handleProceedToStep2}
                                    className="w-full mt-2 py-3 bg-[#0b1727] hover:bg-[#14253d] disabled:opacity-50 text-white font-semibold text-sm rounded-full shadow-lg shadow-slate-900/20 border border-amber-500/20 transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
                                >
                                    {isCheckingEmail ? (
                                        <>
                                            <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                                            <span>Validating Email...</span>
                                        </>
                                    ) : (
                                        <>
                                            <span>Proceed to Step 2: Government ID</span>
                                            <ArrowRight className="w-4 h-4 text-amber-400" />
                                        </>
                                    )}
                                </button>
                            </div>
                        )}

                        {/* ================= STEP 2: GOVERNMENT ID UPLOAD & OCR ================= */}
                        {currentStep === 2 && (
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase">
                                        Philippine Government ID Type <span className="text-rose-500">*</span>
                                    </label>
                                    <select
                                        value={data.id_type}
                                        onChange={(e) => {
                                            setData('id_type', e.target.value);
                                            setIdVerified(false);
                                        }}
                                        className="w-full bg-transparent border-0 border-b border-slate-300 focus:border-amber-600 px-0 py-2 text-sm text-slate-900 focus:ring-0 focus:outline-none transition-colors"
                                    >
                                        {PHILIPPINE_IDS.map((item) => (
                                            <option key={item.value} value={item.value}>
                                                {item.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={handleIdFileChange}
                                    className="hidden"
                                />

                                {idPreview ? (
                                    <div className="relative w-full aspect-16/10 rounded-2xl overflow-hidden border border-slate-300 bg-slate-900 flex flex-col items-center justify-center shadow-inner">
                                        <img
                                            src={idPreview}
                                            alt="Uploaded ID Preview"
                                            className="w-full h-full object-contain"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => fileInputRef.current?.click()}
                                            className="absolute top-2.5 right-2.5 px-3 py-1 rounded-full bg-slate-950/80 hover:bg-slate-900 text-slate-200 text-xs font-semibold backdrop-blur-xs border border-slate-700 transition"
                                        >
                                            Change Photo
                                        </button>
                                    </div>
                                ) : (
                                    <div
                                        onClick={() => fileInputRef.current?.click()}
                                        className="border-2 border-dashed border-slate-300 hover:border-amber-500 rounded-2xl p-7 text-center cursor-pointer transition bg-white/70 hover:bg-amber-50/40 group"
                                    >
                                        <div className="w-12 h-12 mx-auto rounded-full bg-amber-100 text-amber-700 flex items-center justify-center transition group-hover:scale-105">
                                            <UploadCloud className="w-6 h-6" />
                                        </div>
                                        <h4 className="font-semibold text-[#0b1727] text-sm mt-2.5">
                                            Upload Front of Government ID
                                        </h4>
                                        <p className="text-slate-500 text-xs mt-1">
                                            Take a clear photo with no glare, covering all edges of the ID card (JPG, PNG)
                                        </p>
                                    </div>
                                )}

                                {idOcrScanning && (
                                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs animate-pulse">
                                        <Loader2 className="w-4 h-4 animate-spin text-sky-600 shrink-0" />
                                        <span>Reading document text and credentials via OCR...</span>
                                    </div>
                                )}

                                {idError && (
                                    <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
                                        <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                                        <div className="space-y-1">
                                            <p className="font-bold">Verification Rejected</p>
                                            <p className="leading-relaxed">{idError}</p>
                                        </div>
                                    </div>
                                )}

                                {idVerified && idDetails && (
                                    <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-950 space-y-1.5">
                                        <div className="flex items-center gap-2 font-bold text-xs text-emerald-800">
                                            <ShieldCheck className="w-4 h-4 text-emerald-600" />
                                            <span>Document Verified &amp; Facial Photo Detected</span>
                                        </div>
                                        <div className="text-[11px] text-slate-700 space-y-0.5">
                                            <p>
                                                <strong>Verified Legal Name:</strong> {idDetails.extracted_name}
                                            </p>
                                            <p>
                                                <strong>Document ID Number:</strong> {idDetails.id_number_masked}
                                            </p>
                                        </div>
                                    </div>
                                )}

                                {!idVerified ? (
                                    <button
                                        type="button"
                                        onClick={handleVerifyIdDocument}
                                        disabled={!idPreview || idVerifying || idOcrScanning}
                                        className="w-full py-3 bg-[#0b1727] hover:bg-[#14253d] disabled:opacity-50 text-white font-semibold text-sm rounded-full shadow-lg shadow-slate-900/20 border border-amber-500/20 transition flex items-center justify-center gap-2 cursor-pointer"
                                    >
                                        {idVerifying ? (
                                            <>
                                                <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                                                <span>Inspecting Document...</span>
                                            </>
                                        ) : (
                                            <>
                                                <ShieldCheck className="w-4 h-4 text-amber-400" />
                                                <span>Verify Document &amp; Match Credentials</span>
                                            </>
                                        )}
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => setCurrentStep(3)}
                                        className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-full shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
                                    >
                                        <span>Next Step: Live Face Biometrics</span>
                                        <ArrowRight className="w-4 h-4" />
                                    </button>
                                )}

                                <button
                                    type="button"
                                    onClick={() => setCurrentStep(1)}
                                    className="w-full text-slate-500 hover:text-[#0b1727] text-xs font-semibold py-1 flex items-center justify-center gap-1 cursor-pointer"
                                >
                                    <ArrowLeft className="w-3.5 h-3.5" />
                                    <span>Back to Account Details</span>
                                </button>
                            </div>
                        )}

                        {/* ================= STEP 3: HANDS-FREE ACTIVE LIVENESS & FACE BIOMETRICS ================= */}
                        {currentStep === 3 && (
                            <div className="space-y-4">
                                {faceVerified ? (
                                    <div className="space-y-4">
                                        <div className="p-4 rounded-2xl bg-[#0b1727] border border-emerald-400/50 shadow-md text-white flex items-center gap-4">
                                            {selfiePreview && (
                                                <img
                                                    src={selfiePreview}
                                                    alt="Enrolled Face"
                                                    className="w-16 h-16 rounded-xl object-cover border-2 border-emerald-400 shadow-sm shrink-0"
                                                />
                                            )}
                                            <div className="space-y-1 text-xs">
                                                <div className="flex items-center gap-1.5 font-bold text-emerald-400">
                                                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                                    <span>Biometric Liveness &amp; ID Match Confirmed</span>
                                                </div>
                                                <p className="text-slate-300 text-[11px] leading-relaxed">
                                                    Live biometric scan verified against your Government ID photograph via Face++ (Match Confidence:{' '}
                                                    <strong>{faceConfidence}%</strong>).
                                                </p>
                                                <span className="text-[10px] text-slate-400 block">
                                                    Strict 1e-5 FAR biometric threshold validated.
                                                </span>
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => setCurrentStep(4)}
                                            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-full shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
                                        >
                                            <span>Next Step: Final Review &amp; Consent</span>
                                            <ArrowRight className="w-4 h-4" />
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                setFaceVerified(false);
                                                setSelfiePreview(null);
                                                setData('live_selfie', '');
                                                setFaceError(null);
                                            }}
                                            className="w-full text-slate-500 hover:text-[#0b1727] text-xs font-semibold py-1 flex items-center justify-center gap-1 cursor-pointer"
                                        >
                                            <RefreshCw className="w-3.5 h-3.5" />
                                            <span>Retake Live Face Scan</span>
                                        </button>
                                    </div>
                                ) : (
                                    <BiometricLivenessScanner
                                        onCapture={(base64) => {
                                            setSelfiePreview(base64);
                                            setData('live_selfie', base64);
                                            handleVerifyFaceBiometrics(base64);
                                        }}
                                        processing={faceVerifying}
                                        processingMessage="Cross-referencing face against Government ID photo via Face++..."
                                        errorMessage={faceError}
                                        onRetry={() => {
                                            setFaceError(null);
                                            setFaceVerified(false);
                                            setSelfiePreview(null);
                                        }}
                                        title="Hands-Free Biometric Verification"
                                        description="Blink naturally and complete the active movement challenge. Captured photos or media are strictly rejected."
                                    />
                                )}

                                <button
                                    type="button"
                                    onClick={() => setCurrentStep(2)}
                                    className="w-full text-slate-500 hover:text-[#0b1727] text-xs font-semibold py-1 flex items-center justify-center gap-1 cursor-pointer"
                                >
                                    <ArrowLeft className="w-3.5 h-3.5" />
                                    <span>Back to Government ID Upload</span>
                                </button>
                            </div>
                        )}

                        {/* ================= STEP 4: REVIEW, CONSENT & SUBMISSION ================= */}
                        {currentStep === 4 && (
                            <form onSubmit={submit} className="space-y-4">
                                <div className="p-4 rounded-2xl bg-white/80 border border-slate-200 space-y-3">
                                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                        <span className="text-xs font-bold text-[#0b1727] uppercase tracking-wide">
                                            Verified Registration Summary
                                        </span>
                                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                                            <ShieldCheck className="w-3.5 h-3.5" />
                                            <span>Pre-Verified</span>
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                                        <div>
                                            <span className="block text-[10px] uppercase font-bold text-slate-400">
                                                Legal Name
                                            </span>
                                            <span className="font-semibold text-slate-800">
                                                {data.first_name} {data.last_name}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="block text-[10px] uppercase font-bold text-slate-400">
                                                Email Address
                                            </span>
                                            <span className="font-semibold text-slate-800 truncate block">
                                                {data.email}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="block text-[10px] uppercase font-bold text-slate-400">
                                                ID Document
                                            </span>
                                            <span className="font-semibold text-slate-800">
                                                {PHILIPPINE_IDS.find((i) => i.value === data.id_type)?.label || data.id_type}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="block text-[10px] uppercase font-bold text-slate-400">
                                                Document Number
                                            </span>
                                            <span className="font-semibold text-slate-800">
                                                {idDetails?.id_number_masked || 'Verified ID'}
                                            </span>
                                        </div>
                                    </div>

                                    {selfiePreview && (
                                        <div className="pt-2 border-t border-slate-200 flex items-center gap-3">
                                            <img
                                                src={selfiePreview}
                                                alt="Reference Photo"
                                                className="w-11 h-11 rounded-xl object-cover border border-amber-400 shadow-2xs"
                                            />
                                            <div className="text-[11px] leading-tight">
                                                <span className="font-bold text-slate-800 block">
                                                    Biometric Reference Enrolled
                                                </span>
                                                <span className="text-slate-500">
                                                    You will be able to sign in instantly using this Face ID.
                                                </span>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="pt-1">
                                    <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            required
                                            checked={data.privacy_consent}
                                            onChange={(e) => setData('privacy_consent', e.target.checked)}
                                            className="mt-0.5 rounded border-slate-300 text-[#0b1727] focus:ring-amber-500 w-4 h-4 shrink-0 accent-[#0b1727]"
                                        />
                                        <span className="leading-relaxed text-xs">
                                            I solemnly affirm that the submitted credentials belong to me. I provide explicit, informed consent to the collection, verification, and encrypted storage of my government ID and biometric facial templates pursuant to{' '}
                                            <strong className="text-slate-900">
                                                Republic Act No. 10173 (Data Privacy Act of 2012)
                                            </strong>
                                            , subject to the Archdiocesan Biometric Retention &amp; Data Privacy Policy.{' '}
                                            <button
                                                type="button"
                                                onClick={() => setPrivacyModalOpen(true)}
                                                className="text-amber-700 underline hover:text-amber-800 font-semibold"
                                            >
                                                Read policy &amp; retention rules
                                            </button>
                                        </span>
                                    </label>
                                    {errors.privacy_consent && (
                                        <p className="text-rose-600 text-xs mt-1">{errors.privacy_consent}</p>
                                    )}
                                </div>

                                {errors.id_image && (
                                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                                        {errors.id_image}
                                    </div>
                                )}
                                {errors.live_selfie && (
                                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                                        {errors.live_selfie}
                                    </div>
                                )}
                                {submissionError && (
                                    <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
                                        <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                                        <div className="space-y-0.5">
                                            <p className="font-bold">Account Creation Unsuccessful</p>
                                            <p className="leading-relaxed">{submissionError}</p>
                                        </div>
                                    </div>
                                )}

                                <button
                                    type="submit"
                                    disabled={processing || !data.privacy_consent}
                                    className="w-full py-3.5 bg-[#0b1727] hover:bg-[#14253d] disabled:opacity-50 text-white font-semibold text-sm rounded-full shadow-lg shadow-slate-900/20 border border-amber-500/20 transition flex items-center justify-center gap-2 cursor-pointer"
                                >
                                    {processing ? (
                                        <>
                                            <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                                            <span>Creating Verified Account...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Sparkles className="w-4 h-4 text-amber-400" />
                                            <span>Complete Registration &amp; Enter Portal</span>
                                        </>
                                    )}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setCurrentStep(3)}
                                    className="w-full text-slate-500 hover:text-[#0b1727] text-xs font-semibold py-1 flex items-center justify-center gap-1 cursor-pointer"
                                >
                                    <ArrowLeft className="w-3.5 h-3.5" />
                                    <span>Back to Face Biometrics</span>
                                </button>
                            </form>
                        )}
                    </div>

                    {/* Editorial Sign In Link */}
                    <p className="text-center text-xs text-slate-600 mt-6">
                        Already have an account?{' '}
                        <Link
                            href="/login"
                            className="font-bold text-[#0b1727] hover:text-amber-700 underline decoration-amber-500 underline-offset-4 transition-colors"
                        >
                            Sign in
                        </Link>
                    </p>
                </div>

                <p className="text-[11px] text-slate-400 text-center lg:text-left">
                    Parish staff and clergy credentials are provisioned by the Archdiocesan Chancery.
                </p>
            </div>

            {/* ── RIGHT DIAGONAL CANVAS: Deep Navy + Church Backdrop ── */}
            <div className="rcal-diagonal-register-right animate-auth-panel relative w-full lg:fixed lg:inset-y-0 lg:right-0 lg:w-[52%] min-h-[460px] lg:min-h-screen bg-[#0b1727] text-white flex flex-col justify-between p-8 sm:p-12 lg:pl-28 lg:pr-12 xl:pl-32 xl:pr-16 overflow-hidden">
                {/* Church Interior Artwork Backdrop */}
                <img
                    src="/images/church.png"
                    alt="Cathedral Background"
                    className="absolute inset-0 w-full h-full object-cover object-center opacity-30 animate-auth-bg"
                />
                {/* Deep Navy / Gold Ambient Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-br from-[#0b1727]/90 via-[#0b1727]/78 to-[#050b14]/95" />
                <div className="hidden lg:block absolute -top-24 -right-24 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

                {/* Top Right Navigation Link */}
                <div className="relative z-10 hidden lg:flex justify-end">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-white/15 hover:border-amber-400/50 bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-medium backdrop-blur-sm transition"
                    >
                        <ArrowLeft className="w-3.5 h-3.5 text-amber-400" />
                        <span>Return to Home</span>
                    </Link>
                </div>

                {/* Editorial Center Hero Copy */}
                <div className="relative z-10 my-auto max-w-md py-6 animate-auth-hero auth-delay-1">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-amber-400 mb-4">
                        Archdiocese of Lipa • Est. 1810
                    </p>

                    <h2 className="font-serif text-4xl sm:text-5xl xl:text-[52px] font-normal tracking-tight leading-[1.08] text-white">
                        Join our
                        <span className="block italic text-amber-400 mt-1">parish portal.</span>
                    </h2>

                    <p className="text-slate-300 text-sm leading-relaxed mt-5">
                        Registering as a verified parishioner grants you direct self-service access to official church records, sacrament scheduling, and certified document requests across Batangas.
                    </p>

                    {/* Compact Glass Feature Pills */}
                    <div className="mt-7 space-y-2.5 animate-auth-hero auth-delay-2">
                        <div className="flex items-center gap-3 text-xs text-slate-200 bg-white/[0.04] border border-white/10 rounded-xl px-3.5 py-2.5 backdrop-blur-sm">
                            <Shield className="w-4 h-4 text-amber-400 shrink-0" />
                            <span>
                                <strong className="text-white">RA 10173 &amp; Canon Law</strong> — Encrypted ID &amp; biometric security
                            </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-slate-200 bg-white/[0.04] border border-white/10 rounded-xl px-3.5 py-2.5 backdrop-blur-sm">
                            <FileText className="w-4 h-4 text-amber-400 shrink-0" />
                            <span>
                                <strong className="text-white">Online Certified Copies</strong> — Track claims with verification seals
                            </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-slate-200 bg-white/[0.04] border border-white/10 rounded-xl px-3.5 py-2.5 backdrop-blur-sm">
                            <Building2 className="w-4 h-4 text-amber-400 shrink-0" />
                            <span>
                                <strong className="text-white">Biometric-Verified Access</strong> — Seamless Face++ sign-in
                            </span>
                        </div>
                    </div>
                </div>

                {/* Bottom Motto Footer */}
                <div className="relative z-10 flex items-center gap-2 text-xs text-amber-400/90 font-serif italic animate-auth-hero auth-delay-3">
                    <span className="font-bold text-amber-400">†</span>
                    <span>&ldquo;Ut unum sint&rdquo; — In faithful service of the Church</span>
                </div>
            </div>

            {/* ── Account Creation Success Notification & Sign-In Prompt Modal ── */}
            {showSuccessModal && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md transition-opacity animate-in fade-in duration-200"
                    role="dialog"
                    aria-modal="true"
                >
                    <div
                        className="w-full max-w-lg rounded-3xl bg-white border border-amber-400/50 p-6 sm:p-8 shadow-2xl text-slate-900 space-y-5 relative animate-in zoom-in-95 duration-200 overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Gold Ambient Accent Top Bar */}
                        <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600" />

                        {/* Modal Header */}
                        <div className="flex items-start justify-between">
                            <div className="flex items-center gap-3.5">
                                <div className="w-12 h-12 rounded-2xl bg-emerald-100 border border-emerald-300 text-emerald-700 flex items-center justify-center shadow-xs shrink-0">
                                    <Sparkles className="w-6 h-6 text-emerald-600" />
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                        Verification Succeeded
                                    </span>
                                    <h3 className="font-serif font-bold text-xl text-[#0b1727] mt-1">
                                        Account Created Successfully!
                                    </h3>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowSuccessModal(false)}
                                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition"
                                aria-label="Close"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Notification Message */}
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                            Mabuhay! Your parishioner account has been successfully created. Your official government ID and facial biometrics have been authenticated in canonical records.
                        </p>

                        {/* Credential Confirmation Summary Card */}
                        <div className="p-4 rounded-2xl bg-[#0b1727]/[0.03] border border-slate-200 space-y-2 text-xs">
                            <div className="flex items-center justify-between py-1 border-b border-slate-200/60">
                                <span className="text-slate-500 font-medium">Registered Name</span>
                                <span className="font-semibold text-slate-900">
                                    {registeredUserData?.name || `${data.first_name} ${data.last_name}`}
                                </span>
                            </div>
                            <div className="flex items-center justify-between py-1 border-b border-slate-200/60">
                                <span className="text-slate-500 font-medium">Email Address</span>
                                <span className="font-semibold text-slate-900">
                                    {registeredUserData?.email || data.email}
                                </span>
                            </div>
                            <div className="flex items-center justify-between py-1">
                                <span className="text-slate-500 font-medium">Canonical Status</span>
                                <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Verified Parishioner (Biometrics Active)</span>
                                </span>
                            </div>
                        </div>

                        {/* Sign-In Prompt Box */}
                        <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-950 space-y-1">
                            <h4 className="font-bold text-xs uppercase tracking-wide text-amber-900">
                                Ready to Access the Portal?
                            </h4>
                            <p className="text-xs text-amber-800 leading-relaxed">
                                Would you like to sign in to your account now? You can authenticate with your password or use your enrolled Face ID for instant biometric sign-in.
                            </p>
                        </div>

                        {/* Prompt Action Buttons */}
                        <div className="flex flex-col sm:flex-row gap-3 pt-1">
                            <button
                                type="button"
                                onClick={() => {
                                    const emailToUse = registeredUserData?.email || data.email;
                                    router.visit(`/login?identifier=${encodeURIComponent(emailToUse)}&registered=1`);
                                }}
                                className="flex-1 py-3 px-4 bg-[#0b1727] hover:bg-[#14253d] text-white font-semibold text-xs sm:text-sm rounded-full shadow-lg shadow-slate-900/20 border border-amber-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer group"
                            >
                                <LogIn className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
                                <span>Yes, Sign In Now</span>
                                <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
                            </button>
                            <button
                                type="button"
                                onClick={() => router.visit('/')}
                                className="py-3 px-5 border border-slate-300 hover:border-slate-400 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm rounded-full transition cursor-pointer text-center"
                            >
                                Return to Home
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Privacy Policy Modal ── */}
            {privacyModalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
                    onClick={() => setPrivacyModalOpen(false)}
                >
                    <div
                        className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 shadow-2xl text-slate-900 space-y-4 animate-in zoom-in-95 duration-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                            <div className="flex items-center gap-2">
                                <Shield className="w-5 h-5 text-amber-600" />
                                <h3 className="font-serif font-bold text-base text-slate-900">
                                    RA 10173 Data Privacy Policy
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPrivacyModalOpen(false)}
                                className="text-slate-400 hover:text-slate-600"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="text-xs text-slate-600 space-y-2.5 max-h-72 overflow-y-auto pr-2 leading-relaxed">
                            <p>
                                The <strong>Roman Catholic Archdiocese of Lipa (RCAL)</strong> respects your privacy and is committed to protecting your personal information pursuant to the <strong>Data Privacy Act of 2012 (Republic Act No. 10173)</strong>, its Implementing Rules and Regulations, and the <strong>Code of Canon Law (Can. 535)</strong>.
                            </p>
                            <p>
                                <strong>Sensitive Personal Information &amp; Biometrics:</strong> Government-issued ID cards and facial biometric templates are classified as Sensitive Personal Information under RA 10173. These are collected strictly to verify canonical identity against sacramental registries and protect against identity theft, false certificates, and presentation attacks.
                            </p>
                            <p>
                                <strong>Encryption &amp; Storage Security:</strong> All biometric facial data and government ID records are stored with AES-256 cryptographic encryption at rest on private disks, inaccessible via public web paths, and transmitted exclusively over verified TLS connections.
                            </p>
                            <p>
                                <strong>Retention &amp; Deletion Policy:</strong> Biometric facial templates are retained exclusively during the active life of your verified diocesan parishioner account to provide passwordless face login and certificate issuance verification. Upon verified written request to the Archdiocesan Data Protection Officer (DPO) or account closure, non-canonical biometric templates are permanently purged from the system.
                            </p>
                            <p>
                                <strong>Confidentiality:</strong> Records are guarded under strict ecclesiastical secrecy. Canonical sacramental entries remain permanent and immutable under universal Canon Law and are never commercialized, distributed, or disclosed without legitimate canonical interest or lawful court order.
                            </p>
                        </div>

                        <div className="flex justify-end pt-2">
                            <button
                                type="button"
                                onClick={() => setPrivacyModalOpen(false)}
                                className="px-4 py-2 bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold rounded-xl text-xs transition"
                            >
                                I Understand
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}