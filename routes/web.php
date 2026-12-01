<?php

use App\Http\Controllers\AccountSettingsController;
use App\Http\Controllers\AnalyticsController;
use App\Http\Controllers\AuditController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CertificatesController;
use App\Http\Controllers\CertificateTemplateController;
use App\Http\Controllers\ClergyController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\GlobalSearchController;
use App\Http\Controllers\PortalController;
use App\Http\Controllers\PrivateStorageController;
use App\Http\Controllers\PublicController;
use App\Http\Controllers\RecordsController;
use App\Http\Controllers\ScheduleAttachmentController;
use App\Http\Controllers\SchedulesController;
use App\Http\Controllers\StripeIdentityController;
use App\Http\Controllers\TransactionsController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public Routes
|--------------------------------------------------------------------------
*/
Route::get('/', [PublicController::class, 'index'])->name('public.home');
Route::get('/track', [PublicController::class, 'track'])->middleware('throttle:30,1')->name('public.track');
Route::get('/verify/{token}', [PublicController::class, 'verifyCertificate'])->middleware('throttle:30,1')->name('public.verify');

Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1')->name('login.post');
    Route::get('/register', [AuthController::class, 'showRegister'])->name('register');
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1')->name('register.post');
    Route::post('/register/check-email', [AuthController::class, 'checkEmail'])->middleware('throttle:30,1')->name('register.check-email');

    // Self-Service Password Recovery
    Route::get('/forgot-password', [AuthController::class, 'showForgotPassword'])->name('password.request');
    Route::post('/forgot-password', [AuthController::class, 'sendResetLink'])->middleware('throttle:5,1')->name('password.email');
    Route::get('/reset-password/{token}', [AuthController::class, 'showResetPassword'])->name('password.reset');
    Route::post('/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:5,1')->name('password.update');

    // Parishioner ID Document & Biometric Verification Wizard
    Route::post('/register/verify-id', [AuthController::class, 'verifyIdDocument'])->middleware('throttle:10,1')->name('register.verify-id');
    Route::post('/register/verify-face', [AuthController::class, 'verifyFaceBiometrics'])->middleware('throttle:10,1')->name('register.verify-face');

    // Face++ Biometric Facial Recognition Login
    Route::post('/login/face', [AuthController::class, 'faceLogin'])->middleware('throttle:5,1')->name('login.face');
});

// Webhook endpoint (Must be public, not protected by auth middleware or CSRF)
Route::post('/stripe/webhook', [StripeIdentityController::class, 'handleWebhook'])->name('stripe.webhook');

Route::middleware('auth')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
    Route::post('/session/keep-alive', [AuthController::class, 'keepAlive'])->name('session.keep-alive');
    Route::get('/change-password', [AuthController::class, 'showChangePassword'])->name('password.change');
    Route::post('/change-password', [AuthController::class, 'updateInitialPassword'])->name('password.change.update');
    Route::post('/user/face-reference', [AuthController::class, 'updateFaceReference'])->name('user.face-reference');

    // Universal Account Settings for all users (Staff & Parishioners)
    Route::get('/account/settings', [AccountSettingsController::class, 'edit'])->name('account.settings');
    Route::get('/settings', fn () => redirect()->route('account.settings'))->name('settings');
    Route::patch('/account/settings/profile', [AccountSettingsController::class, 'updateProfile'])->name('account.settings.profile');
    Route::put('/account/settings/credentials', [AccountSettingsController::class, 'updateCredentials'])->name('account.settings.credentials');

    // Secure Sacrament Schedule Attachment Viewing & Download (Bypasses symlink permission issues)
    Route::get('/schedule-attachments/{attachment}/view', [ScheduleAttachmentController::class, 'view'])->name('schedule-attachments.view');
    Route::get('/schedule-attachments/{attachment}/download', [ScheduleAttachmentController::class, 'download'])->name('schedule-attachments.download');

    // Private Protected Document & Receipt Storage Routes
    Route::get('/documents/{documentRequest}/id-document', [PrivateStorageController::class, 'downloadIdDocument'])->name('documents.id-document');
    Route::get('/schedules/{schedule}/receipt', [PrivateStorageController::class, 'downloadScheduleReceipt'])->name('schedules.receipt');
    Route::get('/schedules/attachments/{attachment}', [PrivateStorageController::class, 'downloadScheduleAttachment'])->name('schedules.attachment');
});

/*
|--------------------------------------------------------------------------
| Stripe Identity Verification Routes (auth required)
|--------------------------------------------------------------------------
*/
Route::middleware(['auth'])->group(function () {
    Route::get('/identity/verify', [StripeIdentityController::class, 'onboarding'])->name('identity.onboarding');
    Route::post('/identity/create-session', [StripeIdentityController::class, 'createSession'])->name('identity.create');
    Route::get('/identity/status', [StripeIdentityController::class, 'status'])->name('identity.status');
});

/*
|--------------------------------------------------------------------------
| Parishioner Self-Service Portal Routes (auth required)
|--------------------------------------------------------------------------
*/
Route::middleware(['auth'])->prefix('portal')->name('portal.')->group(function () {
    Route::get('/dashboard', [PortalController::class, 'dashboard'])->name('dashboard');
    Route::get('/requests/create', [PortalController::class, 'createRequest'])->name('requests.create');
    Route::post('/requests', [PortalController::class, 'storeRequest'])->name('requests.store');

    // Sacrament Schedule Requests
    Route::get('/schedule-requests/create', [PortalController::class, 'createScheduleRequest'])->name('schedule-requests.create');
    Route::get('/schedule-requests/check-availability', [PortalController::class, 'checkScheduleAvailability'])->name('schedule-requests.check-availability');
    Route::post('/schedule-requests', [PortalController::class, 'storeScheduleRequest'])->name('schedule-requests.store');

    // Sacrament Schedule Payment
    Route::get('/schedule-requests/{schedule}/payment', [PortalController::class, 'paymentForm'])->name('schedule-requests.payment');
    Route::post('/schedule-requests/{schedule}/payment', [PortalController::class, 'submitPayment'])->name('schedule-requests.payment.submit');

    // Aliases under portal prefix for backward-compatibility
    Route::get('/settings', fn () => redirect()->route('account.settings'))->name('settings');
    Route::get('/identity/verify', [StripeIdentityController::class, 'onboarding'])->name('identity.verify');
    Route::post('/identity/create-session', [StripeIdentityController::class, 'createSession']);
    Route::get('/identity/status', [StripeIdentityController::class, 'status']);
});

/*
|--------------------------------------------------------------------------
| Diocesan Staff & Chancery Internal Modules (auth + staff middleware)
| Strictly isolated from parishioners via EnsureParishionerIsolation
|--------------------------------------------------------------------------
*/
Route::middleware(['auth', 'staff'])->group(function () {
    // Existing routes ...
    // Book view for Death and Matrimony registers (replicates baptism layout)
    Route::get('/records/book-view/{type}', [RecordsController::class, 'bookView'])
        ->where('type', 'baptism|confirmation|marriage|death')
        ->name('records.book-view.type');
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

    // Canonical Registers (Can. 535)
    Route::get('/records', [RecordsController::class, 'index'])->name('records.index');
    Route::get('/records/create', [RecordsController::class, 'create'])->name('records.create');
    Route::post('/records', [RecordsController::class, 'store'])->name('records.store');
    Route::get('/records/batch-create', [RecordsController::class, 'batchCreate'])->name('records.batch-create');
    Route::post('/records/batch', [RecordsController::class, 'batchStore'])->name('records.batch-store');
    Route::post('/records/batch-upload', [RecordsController::class, 'batchUpload'])->name('records.batch-upload');
    Route::get('/records/book-view', [RecordsController::class, 'bookView'])->name('records.book-view');
    Route::get('/records/archive', [GlobalSearchController::class, 'archive'])->name('records.archive');
    Route::get('/records/{record}', [RecordsController::class, 'show'])->name('records.show');
    Route::post('/records/{record}/annotate', [RecordsController::class, 'annotate'])->name('records.annotate');
    Route::post('/records/{record}/void', [RecordsController::class, 'voidRecord'])->name('records.void');
    Route::post('/records/{record}/book', [RecordsController::class, 'updateBook'])->name('records.update-book');

    // Global Search & Centralized Certificate File Storage (Inter-Parish)
    Route::get('/global-search', [GlobalSearchController::class, 'index'])->name('global-search.index');
    Route::post('/global-search/upload-certificate', [GlobalSearchController::class, 'uploadCertificate'])->name('global-search.upload-certificate');
    Route::post('/global-search/share-record/{record}', [GlobalSearchController::class, 'shareRecord'])->name('global-search.share-record');
    Route::post('/global-search/share-multiple-records', [GlobalSearchController::class, 'shareMultipleRecords'])->name('global-search.share-multiple-records');
    Route::post('/global-search/unshare-record/{record}', [GlobalSearchController::class, 'unshareRecord'])->name('global-search.unshare-record');
    Route::post('/global-search/batch-upload', [GlobalSearchController::class, 'batchUpload'])->name('global-search.batch-upload');
    Route::get('/global-search/certificates/{certificate}/download', [GlobalSearchController::class, 'downloadCertificate'])->name('global-search.certificate-download');
    Route::delete('/global-search/certificates/{certificate}', [GlobalSearchController::class, 'deleteCertificate'])->name('global-search.certificate-delete');

    // Operational Parish Modules (Excluded from System Administrator interface)
    Route::middleware(['operational'])->group(function () {
        // Certificate Processing & Issuance
        Route::get('/certificates', [CertificatesController::class, 'index'])->name('certificates.index');
        Route::post('/certificates', [CertificatesController::class, 'store'])->name('certificates.store');
        Route::post('/certificates/match-claim', [CertificatesController::class, 'matchClaim'])->name('certificates.match-claim');
        Route::post('/certificates/reject-claim', [CertificatesController::class, 'rejectClaim'])->name('certificates.reject-claim');
        Route::get('/certificates/{certificate}', [CertificatesController::class, 'show'])->name('certificates.show');
        Route::post('/certificates/{certificate}/transition', [CertificatesController::class, 'transition'])->name('certificates.transition');
        Route::get('/certificates/{certificate}/print', [CertificatesController::class, 'printCertificate'])->name('certificates.print');

        // Sacrament Schedules (Zero Mass Intentions)
        Route::get('/schedules', [SchedulesController::class, 'index'])->name('schedules.index');
        Route::get('/schedules/calendar', [SchedulesController::class, 'calendar'])->name('schedules.calendar');
        Route::get('/schedules/create', [SchedulesController::class, 'create'])->name('schedules.create');
        Route::get('/schedules/settings', [SchedulesController::class, 'settings'])->name('schedules.settings');
        Route::post('/schedules/settings', [SchedulesController::class, 'storeSettings'])->name('schedules.settings.store');
        Route::get('/schedules/check-conflict', [SchedulesController::class, 'checkConflict'])->name('schedules.check-conflict');
        Route::post('/schedules', [SchedulesController::class, 'store'])->name('schedules.store');
        Route::post('/schedules/{schedule}/status', [SchedulesController::class, 'updateStatus'])->name('schedules.status');
        Route::post('/schedules/{schedule}/verify-payment', [SchedulesController::class, 'verifyPayment'])->name('schedules.verify-payment');

        // Certificate Template Management (CRUD + Preview + Generate)
        Route::get('/certificate-templates', [CertificateTemplateController::class, 'index'])->name('certificate-templates.index');
        Route::get('/certificate-templates/create', [CertificateTemplateController::class, 'create'])->name('certificate-templates.create');
        Route::get('/certificate-templates/preview', [CertificateTemplateController::class, 'preview'])->name('certificate-templates.preview');
        Route::get('/certificate-templates/search-records', [CertificateTemplateController::class, 'searchRecords'])->name('certificate-templates.search-records');
        Route::post('/certificate-templates/preview-pdf', [CertificateTemplateController::class, 'previewPdf'])->name('certificate-templates.preview-pdf');
        Route::post('/certificate-templates', [CertificateTemplateController::class, 'store'])->name('certificate-templates.store');
        Route::get('/certificate-templates/{certificateTemplate}/preview', [CertificateTemplateController::class, 'preview'])->name('certificate-templates.template-preview')->whereNumber('certificateTemplate');
        Route::post('/certificate-templates/{certificateTemplate}/generate', [CertificateTemplateController::class, 'generate'])->name('certificate-templates.generate')->whereNumber('certificateTemplate');
        Route::get('/certificate-templates/{certificateTemplate}/edit', [CertificateTemplateController::class, 'edit'])->name('certificate-templates.edit')->whereNumber('certificateTemplate');
        Route::put('/certificate-templates/{certificateTemplate}', [CertificateTemplateController::class, 'update'])->name('certificate-templates.update')->whereNumber('certificateTemplate');
        Route::delete('/certificate-templates/{certificateTemplate}', [CertificateTemplateController::class, 'destroy'])->name('certificate-templates.destroy')->whereNumber('certificateTemplate');
        Route::get('/certificate-templates/{certificateTemplate}', [CertificateTemplateController::class, 'show'])->name('certificate-templates.show')->whereNumber('certificateTemplate');

        // Group for the Parish Ledger
        Route::get('/ledger', [TransactionsController::class, 'index'])->name('ledger.index');
        Route::post('/ledger/transactions', [TransactionsController::class, 'store'])->name('transactions.store');
        Route::post('/transactions', [TransactionsController::class, 'store']); // Friendly alias
    });

    // Directories: Clergy & Account Directory
    Route::get('/clergy', [ClergyController::class, 'index'])->name('clergy.index');
    Route::post('/clergy', [ClergyController::class, 'store'])->name('clergy.store');
    Route::get('/users', [UserController::class, 'index'])->name('users.index');
    Route::post('/users', [UserController::class, 'store'])->name('users.store');
    Route::post('/users/{user}/activate', [UserController::class, 'activate'])->name('users.activate');
    Route::post('/users/{user}/deactivate', [UserController::class, 'deactivate'])->name('users.deactivate');
    Route::delete('/users/{user}', [UserController::class, 'destroy'])->name('users.destroy');

    // Chancery Curia Audit & Analytics
    Route::get('/audit', [AuditController::class, 'index'])->name('audit.index');
    Route::post('/audit/prune', [AuditController::class, 'prune'])->name('audit.prune');
    Route::get('/analytics', [AnalyticsController::class, 'index'])->name('analytics.index');
    Route::get('/analytics/report', [AnalyticsController::class, 'report'])->name('analytics.report');
    Route::get('/analytics/export/csv', [AnalyticsController::class, 'exportCsv'])->name('analytics.export.csv');
});
