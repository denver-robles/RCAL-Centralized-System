<?php

namespace App\Http\Controllers;

use App\Enums\AuditActionEnum;
use App\Enums\RoleEnum;
use App\Mail\NewPasswordGeneratedMail;
use App\Models\Parish;
use App\Models\User;
use App\Rules\PhilippineMobileNumber;
use App\Services\AuditService;
use App\Services\IdentityVerificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

class AuthController extends Controller
{
    /**
     * Show the split-canvas login view.
     */
    public function showLogin(): Response|RedirectResponse
    {
        if (Auth::check()) {
            $user = Auth::user();

            return $user->isParishioner()
                ? redirect()->route('portal.dashboard')
                : redirect()->route('dashboard');
        }

        return Inertia::render('Auth/Login');
    }

    /**
     * Handle authentication attempt for parishioners and diocesan staff.
     */
    public function login(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'identifier' => ['required', 'string'],
            'password' => ['required', 'string'],
            'remember' => ['sometimes', 'boolean'],
        ], [
            'identifier.required' => 'Please enter your username or email address.',
            'password.required' => 'Please enter your password.',
        ]);

        $identifier = trim($validated['identifier']);
        $password = $validated['password'];
        $remember = (bool) ($validated['remember'] ?? false);

        /** @var User|null $user */
        $user = User::withTrashed()
            ->where(function ($query) use ($identifier): void {
                $query->where('username', $identifier)
                    ->orWhereRaw('LOWER(email) = ?', [strtolower($identifier)]);
            })
            ->first();

        if (! $user) {
            AuditService::log(
                $request,
                AuditActionEnum::LOGIN_FAILED,
                'user',
                null,
                "Failed authentication attempt: account not found for identifier {$identifier}"
            );

            throw ValidationException::withMessages([
                'identifier' => ['No account was found with that username or email address.'],
            ]);
        }

        if ($user->trashed()) {
            AuditService::log(
                $request,
                AuditActionEnum::LOGIN_FAILED,
                'user',
                $user->id,
                "Authentication attempt rejected: Account is archived/deleted ({$user->username})"
            );

            throw ValidationException::withMessages([
                'identifier' => ['This account has been deactivated or removed. Please contact the Archdiocesan Chancery.'],
            ]);
        }

        if (! Hash::check($password, $user->password)) {
            AuditService::log(
                $request,
                AuditActionEnum::LOGIN_FAILED,
                'user',
                $user->id,
                "Failed authentication attempt: incorrect password for user {$user->username}"
            );

            throw ValidationException::withMessages([
                'password' => ['Incorrect password. Please check your password and try again.'],
            ]);
        }

        if (! $user->is_active) {
            AuditService::log(
                $request,
                AuditActionEnum::LOGIN_FAILED,
                'user',
                $user->id,
                "Authentication attempt rejected: Account is inactive ({$user->username})"
            );

            throw ValidationException::withMessages([
                'identifier' => ['This account is deactivated. Please contact the Archdiocesan Chancery.'],
            ]);
        }

        $this->ensureNoActiveSessionElsewhere($request, $user, 'identifier');

        Auth::login($user, $remember);

        $user->update(['last_login_at' => now()]);

        $request->session()->regenerate();
        $user->recordActiveSession($request->session()->getId());

        Inertia::clearHistory();

        AuditService::log(
            $request,
            AuditActionEnum::LOGIN,
            'user',
            $user->id,
            "User {$user->username} authenticated as {$user->role?->value}"
        );

        return $this->redirectAfterLogin($request, $user);
    }

    /**
     * Redirect authenticated users to their role-appropriate destination,
     * ignoring stale intended URLs belonging to a different role's area.
     */
    protected function redirectAfterLogin(Request $request, User $user): RedirectResponse
    {
        $intended = $request->session()->pull('url.intended');
        $intendedPath = $intended ? (parse_url($intended, PHP_URL_PATH) ?? '') : '';

        if ($user->isParishioner()) {
            if ($intendedPath !== '' && (str_starts_with($intendedPath, '/portal') || str_starts_with($intendedPath, '/identity'))) {
                return redirect()->to($intended);
            }

            return redirect()->route('portal.dashboard');
        }
        if ($intendedPath !== '' && ! str_starts_with($intendedPath, '/portal') && ! str_starts_with($intendedPath, '/identity')) {
            return redirect()->to($intended);
        }

        return redirect()->route('dashboard');
    }

    /**
     * Handle Face++ Biometric Facial Recognition Authentication.
     */
    public function faceLogin(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'string'],
            'captured_image' => ['required', 'string'],
        ]);

        $identifier = trim($validated['email']);

        /** @var User|null $user */
        $user = User::withTrashed()
            ->where(function ($query) use ($identifier): void {
                $query->where('username', $identifier)
                    ->orWhereRaw('LOWER(email) = ?', [strtolower($identifier)]);
            })
            ->first();

        if (! $user) {
            AuditService::log(
                $request,
                AuditActionEnum::LOGIN_FAILED,
                'user',
                null,
                "Face login failed: Account not found for identifier {$identifier}"
            );

            return back()->withErrors([
                'email' => 'No account was found with that username or email address.',
                'captured_image' => 'No account was found with that username or email address.',
            ]);
        }

        if ($user->trashed()) {
            AuditService::log(
                $request,
                AuditActionEnum::LOGIN_FAILED,
                'user',
                $user->id,
                "Face authentication rejected: Account is archived/deleted ({$user->username})"
            );

            return back()->withErrors([
                'email' => 'This account has been deactivated or removed. Please contact the Archdiocesan Chancery.',
                'captured_image' => 'This account has been deactivated or removed. Please contact the Archdiocesan Chancery.',
            ]);
        }

        if (! $user->is_active) {
            AuditService::log(
                $request,
                AuditActionEnum::LOGIN_FAILED,
                'user',
                $user->id,
                "Face authentication rejected: Account is inactive ({$user->username})"
            );

            return back()->withErrors([
                'captured_image' => 'This account is deactivated. Please contact the Archdiocesan Chancery.',
            ]);
        }

        if (! $user->face_reference_image) {
            return back()->withErrors([
                'captured_image' => 'No enrolled biometric reference photo found for this account. Please sign in with password first.',
            ]);
        }

        $this->ensureNoActiveSessionElsewhere($request, $user, 'email');

        $apiKey = config('services.facepp.key');
        $apiSecret = config('services.facepp.secret');

        if (empty($apiKey) || empty($apiSecret) || str_contains($apiKey, 'your_api_key')) {
            return back()->withErrors([
                'captured_image' => 'Face++ API credentials are not configured in your .env file.',
            ]);
        }

        // Normalize both images into Face++-compatible JPEG base64 (handles WebP, data URLs, whitespace, or oversized images)
        $capturedImage = IdentityVerificationService::normalizeImageForFacePlusPlus((string) $validated['captured_image']);
        if ($capturedImage === null) {
            return back()->withErrors([
                'captured_image' => 'Captured biometric image is invalid or in an unsupported format. Please try scanning again.',
            ]);
        }

        $referenceImage = IdentityVerificationService::normalizeImageForFacePlusPlus((string) $user->face_reference_image);
        if ($referenceImage === null) {
            return back()->withErrors([
                'captured_image' => 'Your enrolled biometric reference photo is invalid or unreadable. Please sign in with your password and re-enroll your face photo.',
            ]);
        }

        // Server-Side Presentation Attack Detection (PAD): Reject screens, mobile phones, and printed photos
        $padCheck = IdentityVerificationService::verifyLivenessAndQuality($capturedImage);
        if (! $padCheck['passed']) {
            AuditService::log(
                $request,
                AuditActionEnum::LOGIN_FAILED,
                'user',
                $user->id,
                "Face authentication rejected for {$user->username}: {$padCheck['error']}"
            );

            return back()->withErrors([
                'captured_image' => $padCheck['error'],
            ]);
        }

        // Call Face++ Compare Endpoint via serialized, retryable client
        try {
            $result = IdentityVerificationService::callFacePlusPlus(
                'https://api-us.faceplusplus.com/facepp/v3/compare',
                [
                    'api_key' => $apiKey,
                    'api_secret' => $apiSecret,
                    'image_base64_1' => $capturedImage,
                    'image_base64_2' => $referenceImage,
                ],
                (bool) config('services.facepp.verify_ssl', true)
            );
        } catch (\Throwable $e) {
            return back()->withErrors([
                'captured_image' => 'Face recognition network error: '.$e->getMessage(),
            ]);
        }

        // Handle Face++ API errors (e.g. concurrency limit or no face detected)
        if (isset($result['error_message'])) {
            $errorMsg = (string) $result['error_message'];
            if (str_contains($errorMsg, 'CONCURRENCY_LIMIT_EXCEEDED')) {
                return back()->withErrors([
                    'captured_image' => 'Biometric verification is temporarily busy. Please wait a couple of seconds and try again.',
                ]);
            }

            return back()->withErrors([
                'captured_image' => 'Face++ API Error: '.$errorMsg,
            ]);
        }

        // Verify confidence against the 1e-5 threshold (0.001% false acceptance rate)
        $confidence = $result['confidence'] ?? 0;
        $threshold = $result['thresholds']['1e-5'] ?? ($result['thresholds']['1e-4'] ?? 80);

        if ($confidence >= $threshold) {
            Auth::login($user);
            $user->update(['last_login_at' => now()]);
            $request->session()->regenerate();
            $user->recordActiveSession($request->session()->getId());
            Inertia::clearHistory();

            AuditService::log(
                $request,
                AuditActionEnum::LOGIN,
                'user',
                $user->id,
                "User {$user->username} authenticated via biometric match."
            );

            return $this->redirectAfterLogin($request, $user);
        }

        AuditService::log(
            $request,
            AuditActionEnum::LOGIN_FAILED,
            'user',
            $user->id,
            "Face recognition match rejected for {$user->username}: Face ID doesn't match."
        );

        return back()->withErrors([
            'captured_image' => 'Face verification failed. Please try again with good lighting or sign in with password.',
        ]);
    }

    /**
     * Store or update user's face reference photo.
     */
    public function updateFaceReference(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'face_image' => ['required', 'string'],
        ]);

        $user = $request->user();

        // Biometric face biometrics of registered parishioners are canonical records and permanently sealed
        if ($user->isParishioner() && ! empty($user->face_reference_image)) {
            abort(403, 'Biometric credentials for registered parishioners are canonical and permanently sealed. Contact the parish chancery for identity re-issuance.');
        }

        $cleanBase64 = preg_replace('#^data:image/\w+;base64,#i', '', $validated['face_image']);

        $user->update([
            'face_reference_image' => $cleanBase64,
        ]);

        AuditService::log(
            $request,
            AuditActionEnum::UPDATE,
            'user',
            $user->id,
            "Biometric face reference image enrolled for {$user->username}"
        );

        return back()->with('success', 'Biometric face reference photo successfully saved.');
    }

    /**
     * Log out the authenticated user.
     */
    public function logout(Request $request): SymfonyResponse|RedirectResponse
    {
        $user = $request->user();

        if ($user) {
            $user->clearActiveSession();

            AuditService::log(
                $request,
                AuditActionEnum::LOGOUT,
                'user',
                $user->id,
                "User {$user->username} signed out"
            );
        }

        Auth::logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        Inertia::clearHistory();

        $redirect = $request->input('redirect', $request->query('redirect'));
        $targetUrl = ($redirect === '/' || $redirect === 'home') ? url('/') : route('login');

        if ($request->header('X-Inertia')) {
            return Inertia::location($targetUrl);
        }

        return redirect($targetUrl)->with('success', 'You have been signed out successfully.');
    }

    /**
     * Refresh the authenticated user's session activity timestamp.
     */
    public function keepAlive(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user) {
            $user->recordActiveSession($request->session()->getId());
        }

        return response()->json([
            'ok' => true,
            'timeout_minutes' => max(1, (int) config('session.inactivity_timeout', 5)),
        ]);
    }

    /**
     * Reject sign-in if the account already has an active session on another device.
     */
    private function ensureNoActiveSessionElsewhere(Request $request, User $user, string $errorField): void
    {
        $timeoutMinutes = max(1, (int) config('session.inactivity_timeout', 5));

        if (! $user->isSessionActiveElsewhere($request->session()->getId(), $timeoutMinutes)) {
            return;
        }

        AuditService::log(
            $request,
            AuditActionEnum::LOGIN_FAILED,
            'user',
            $user->id,
            "Authentication attempt rejected: Account {$user->username} is already signed in on another device"
        );

        throw ValidationException::withMessages([
            $errorField => ['This account is currently signed in on another device. Please sign out there or wait for the session to expire due to inactivity.'],
        ]);
    }

    /**
     * Show the parishioner registration view.
     */
    public function showRegister(): Response|RedirectResponse
    {
        if (Auth::check()) {
            $user = Auth::user();

            return $user->isParishioner()
                ? redirect()->route('portal.dashboard')
                : redirect()->route('dashboard');
        }

        $parishes = Parish::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'municipality', 'city_municipality']);

        return Inertia::render('Auth/Register', [
            'parishes' => $parishes,
        ]);
    }

    /**
     * Check if an email address is already registered, accounting for case-insensitivity
     * and Gmail dot-insensitivity and alias variations.
     */
    public static function isEmailTaken(string $email): bool
    {
        $clean = strtolower(trim($email));
        if ($clean === '') {
            return false;
        }

        if (User::query()->whereRaw('LOWER(email) = ?', [$clean])->exists()) {
            return true;
        }

        $parts = explode('@', $clean, 2);
        if (count($parts) === 2) {
            $local = $parts[0];
            $domain = $parts[1];

            if (in_array($domain, ['gmail.com', 'googlemail.com'], true)) {
                $normalizedLocal = preg_replace('/\+.*$/', '', str_replace('.', '', $local));

                $existingEmails = User::query()
                    ->where(function ($query): void {
                        $query->whereRaw('LOWER(email) LIKE ?', ['%@gmail.com'])
                            ->orWhereRaw('LOWER(email) LIKE ?', ['%@googlemail.com']);
                    })
                    ->pluck('email');

                foreach ($existingEmails as $existing) {
                    $eParts = explode('@', strtolower(trim((string) $existing)), 2);
                    if (count($eParts) === 2) {
                        $eLocal = preg_replace('/\+.*$/', '', str_replace('.', '', $eParts[0]));
                        if ($eLocal === $normalizedLocal) {
                            return true;
                        }
                    }
                }
            }
        }

        return false;
    }

    /**
     * Check if the email address is already registered in real time.
     */
    public function checkEmail(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'email', 'max:255'],
        ]);

        $email = strtolower(trim($validated['email']));

        if (self::isEmailTaken($email)) {
            return response()->json([
                'available' => false,
                'message' => "The email '{$email}' is already registered in our canonical records. Please sign in or use a different email.",
            ]);
        }

        return response()->json([
            'available' => true,
            'message' => 'Email is available for registration.',
        ]);
    }

    /**
     * Inspect and verify the uploaded Government ID document in real-time.
     */
    public function verifyIdDocument(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id_image' => ['required', 'string'],
            'id_type' => ['required', 'string', 'max:80'],
            'first_name' => ['required', 'string', 'max:60'],
            'middle_name' => ['nullable', 'string', 'max:60'],
            'last_name' => ['required', 'string', 'max:60'],
            'date_of_birth' => ['nullable', 'date'],
            'ocr_text' => ['nullable', 'string'],
        ]);

        $result = IdentityVerificationService::verifyAndExtractId(
            $validated['id_image'],
            $validated['id_type'],
            $validated['first_name'],
            $validated['middle_name'] ?? null,
            $validated['last_name'],
            $validated['ocr_text'] ?? null,
            $validated['date_of_birth'] ?? null
        );

        if (! $result['success']) {
            $request->session()->forget('verified_id_registration');

            return response()->json([
                'success' => false,
                'error' => $result['error'] ?? 'Government ID verification failed. Please ensure the document is clear.',
            ], 422);
        }

        $request->session()->put('verified_id_registration', [
            'fingerprint' => $this->buildIdVerificationFingerprint(
                $validated['id_image'],
                $validated['id_type'],
                $validated['first_name'],
                $validated['middle_name'] ?? null,
                $validated['last_name']
            ),
            'result' => $result,
            'verified_at' => now()->timestamp,
        ]);

        return response()->json($result);
    }

    /**
     * Compare live webcam portrait with the photo on the government ID in real-time.
     */
    public function verifyFaceBiometrics(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id_image' => ['required', 'string'],
            'live_selfie' => ['required', 'string'],
        ]);

        $result = IdentityVerificationService::compareIdWithLiveFace(
            $validated['id_image'],
            $validated['live_selfie']
        );

        if (isset($result['error']) || ! $result['matched']) {
            return response()->json([
                'matched' => false,
                'confidence' => $result['confidence'] ?? 0,
                'threshold' => $result['threshold'] ?? 75.0,
                'error' => $result['error'] ?? ($result['message'] ?? 'Facial biometric comparison did not meet security threshold.'),
            ], 422);
        }

        return response()->json($result);
    }

    /**
     * Handle parishioner registration request with atomic ID & Face biometric verification.
     */
    public function register(Request $request): RedirectResponse
    {
        $email = strtolower(trim((string) $request->input('email', '')));
        $request->merge(['email' => $email]);

        if (self::isEmailTaken($email)) {
            throw ValidationException::withMessages([
                'email' => ['This email address is already registered. Please sign in or use a different email.'],
            ]);
        }

        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:60'],
            'middle_name' => ['nullable', 'string', 'max:60'],
            'last_name' => ['required', 'string', 'max:60'],
            'name_suffix' => ['nullable', 'string', 'max:20'],
            'date_of_birth' => ['nullable', 'date'],
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique('users', 'email')->whereNull('deleted_at')],
            'phone' => ['required', 'string', 'max:30', new PhilippineMobileNumber],
            'home_parish_id' => ['required', 'integer', 'exists:parishes,id'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'privacy_consent' => ['accepted'],
            'id_type' => ['required', 'string', 'max:80'],
            'id_image' => ['required', 'string'],
            'live_selfie' => ['required', 'string'],
            'ocr_text' => ['nullable', 'string'],
        ], [
            'email.unique' => 'This email address is already registered. Please sign in or use a different email.',
        ]);
        $validated['phone'] = PhilippineMobileNumber::normalize($validated['phone']);

        $fingerprint = $this->buildIdVerificationFingerprint(
            $validated['id_image'],
            $validated['id_type'],
            $validated['first_name'],
            $validated['middle_name'] ?? null,
            $validated['last_name']
        );

        $sessionVerification = $request->session()->get('verified_id_registration');
        $hasValidSessionVerification = is_array($sessionVerification)
            && ($sessionVerification['fingerprint'] ?? null) === $fingerprint
            && isset($sessionVerification['verified_at'])
            && (now()->timestamp - (int) $sessionVerification['verified_at']) <= 3600
            && is_array($sessionVerification['result'] ?? null)
            && ($sessionVerification['result']['success'] ?? false) === true;

        // 1. Verify Government ID (reuse matching Step 2 session verification or run full check)
        $idResult = $hasValidSessionVerification
            ? $sessionVerification['result']
            : IdentityVerificationService::verifyAndExtractId(
                $validated['id_image'],
                $validated['id_type'],
                $validated['first_name'],
                $validated['middle_name'] ?? null,
                $validated['last_name'],
                $validated['ocr_text'] ?? null,
                $validated['date_of_birth'] ?? null
            );

        if (! $idResult['success']) {
            return back()->withErrors([
                'id_image' => $idResult['error'] ?? 'Government ID document could not be verified.',
            ])->withInput();
        }

        // 2. Compare Face Biometrics (ID photo vs live selfie)
        $faceResult = IdentityVerificationService::compareIdWithLiveFace(
            $validated['id_image'],
            $validated['live_selfie']
        );

        if (! $faceResult['matched']) {
            return back()->withErrors([
                'live_selfie' => $faceResult['error'] ?? ($faceResult['message'] ?? 'Facial biometric verification failed.'),
            ])->withInput();
        }

        $firstName = trim($validated['first_name']);
        $middleName = ! empty($validated['middle_name']) ? trim($validated['middle_name']) : null;
        $lastName = trim($validated['last_name']);
        $suffix = ! empty($validated['name_suffix']) ? trim($validated['name_suffix']) : null;

        $displayName = trim("{$firstName} ".($middleName ? "{$middleName} " : '')."{$lastName}".($suffix ? " {$suffix}" : ''));

        // Generate clean and unique username
        $baseUsername = Str::slug("{$firstName}.{$lastName}", '.');
        if (empty($baseUsername)) {
            $baseUsername = explode('@', $validated['email'])[0];
        }
        $baseUsername = substr($baseUsername, 0, 60);

        $username = $baseUsername;
        $counter = 1;
        while (User::where('username', $username)->exists()) {
            $username = $baseUsername.$counter;
            $counter++;
        }

        $cleanLiveSelfie = IdentityVerificationService::sanitizeBase64($validated['live_selfie']);

        $user = DB::transaction(function () use ($validated, $username, $displayName, $firstName, $middleName, $lastName, $suffix, $idResult, $cleanLiveSelfie) {
            return User::create([
                'username' => $username,
                'email' => strtolower(trim($validated['email'])),
                'display_name' => $displayName,
                'first_name' => $firstName,
                'middle_name' => $middleName,
                'last_name' => $lastName,
                'name_suffix' => $suffix,
                'date_of_birth' => $validated['date_of_birth'] ?? null,
                'role' => RoleEnum::PARISHIONER,
                'password' => Hash::make($validated['password']),
                'home_parish_id' => $validated['home_parish_id'],
                'phone' => $validated['phone'],
                'is_active' => true,
                'identity_status' => 'verified',
                'id_verified_at' => now(),
                'extracted_id_type' => $validated['id_type'],
                'id_number_masked' => $idResult['id_number_masked'] ?? null,
                'extracted_id_details' => $idResult,
                'face_reference_image' => $cleanLiveSelfie,
            ]);
        });

        AuditService::log(
            $request,
            AuditActionEnum::CREATE,
            'user',
            $user->id,
            "New parishioner registered with verified {$validated['id_type']} and biometric match: {$user->email} ({$user->display_name})",
            $user
        );

        $request->session()->forget('verified_id_registration');
        $request->session()->regenerate();

        return redirect()->route('register')->with([
            'success' => 'Mabuhay! Your parishioner account has been created and your identity has been verified via Government ID and biometrics.',
            'registered_email' => $user->email,
            'registered_name' => $user->display_name,
        ]);
    }

    /**
     * Build a SHA-256 fingerprint binding a verified ID image to the applicant details.
     */
    private function buildIdVerificationFingerprint(
        string $idImage,
        string $idType,
        string $firstName,
        ?string $middleName,
        string $lastName
    ): string {
        $cleanImage = IdentityVerificationService::sanitizeBase64($idImage);

        return hash('sha256', implode('|', [
            hash('sha256', $cleanImage),
            strtolower(trim($idType)),
            strtolower(trim($firstName)),
            strtolower(trim((string) $middleName)),
            strtolower(trim($lastName)),
        ]));
    }

    /**
     * Show the forgot password view.
     */
    public function showForgotPassword(): Response|RedirectResponse
    {
        if (Auth::check()) {
            $user = Auth::user();

            return $user->isParishioner()
                ? redirect()->route('portal.dashboard')
                : redirect()->route('dashboard');
        }

        return Inertia::render('Auth/ForgotPassword');
    }

    /**
     * Handle sending new password credentials when username, gmail/email, or contact number is supplied.
     */
    public function sendResetLink(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'identifier' => ['sometimes', 'nullable', 'string'],
            'email' => ['sometimes', 'nullable', 'string'],
        ]);

        $rawInput = trim($validated['identifier'] ?? ($validated['email'] ?? ''));

        if ($rawInput === '') {
            throw ValidationException::withMessages([
                'identifier' => ['Please enter your username, email, or contact number.'],
            ]);
        }

        // Clean digits for contact number matching
        $digitsOnly = preg_replace('/\D+/', '', $rawInput);

        /** @var User|null $user */
        $user = User::query()
            ->where(function ($query) use ($rawInput, $digitsOnly) {
                $query->where('email', $rawInput)
                    ->orWhere('username', $rawInput)
                    ->orWhere('phone', $rawInput);

                if (! empty($digitsOnly) && strlen($digitsOnly) >= 7) {
                    $lastDigits = substr($digitsOnly, -10);
                    $query->orWhere('phone', 'like', "%{$lastDigits}%");
                }
            })
            ->first();

        if ($user && ! empty($user->email)) {
            // Generate a temporary randomized credential for account recovery
            $prefix = 'Rcal';
            $randomCode = strtoupper(Str::random(4));
            $randomNum = random_int(1000, 9999);
            $newPassword = "{$prefix}-{$randomCode}-{$randomNum}";

            $user->forceFill([
                'password' => Hash::make($newPassword),
                'must_change_password' => false,
            ])->save();

            // Create token for backward compatibility with reset tokens
            Password::broker()->createToken($user);

            // Dispatch credentials to valid registered Gmail/email
            try {
                Mail::to($user->email)->send(new NewPasswordGeneratedMail($user, $newPassword));
            } catch (\Throwable $e) {
                Log::warning("Failed to dispatch new password email to {$user->email}: {$e->getMessage()}");
            }

            AuditService::log(
                $request,
                AuditActionEnum::UPDATE,
                'user',
                $user->id,
                "New temporary password generated and dispatched to registered email {$user->email} for user {$user->username}"
            );

            // Obfuscate email for user privacy display
            $parts = explode('@', $user->email);
            $namePart = $parts[0];
            $domainPart = $parts[1] ?? 'gmail.com';
            $maskedName = strlen($namePart) > 2
                ? substr($namePart, 0, 1).str_repeat('*', max(1, strlen($namePart) - 2)).substr($namePart, -1)
                : $namePart.'***';
            $maskedEmail = $maskedName.'@'.$domainPart;

            return back()->with('status', "A new password has been generated and dispatched to {$maskedEmail}. Please check your Gmail or email inbox to sign in.")
                ->with('dev_password', (config('mail.default') === 'log' || config('app.debug')) ? $newPassword : null);
        }

        return back()->with('status', 'If that account exists in our diocesan records, new login credentials have been dispatched to the registered email address.');
    }

    /**
     * Show the reset password view.
     */
    public function showResetPassword(Request $request, string $token): Response|RedirectResponse
    {
        if (Auth::check()) {
            $user = Auth::user();

            return $user->isParishioner()
                ? redirect()->route('portal.dashboard')
                : redirect()->route('dashboard');
        }

        return Inertia::render('Auth/ResetPassword', [
            'token' => $token,
            'email' => $request->query('email', ''),
        ]);
    }

    /**
     * Handle resetting password.
     */
    public function resetPassword(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        /** @var User|null $user */
        $user = User::where('email', $validated['email'])->first();

        if (! $user || ! Password::broker()->tokenExists($user, $validated['token'])) {
            throw ValidationException::withMessages([
                'email' => ['This password reset link is invalid or has expired.'],
            ]);
        }

        $user->forceFill([
            'password' => Hash::make($validated['password']),
            'must_change_password' => false,
        ])->save();

        Password::broker()->deleteToken($user);

        AuditService::log(
            $request,
            AuditActionEnum::UPDATE,
            'user',
            $user->id,
            "Password reset successfully completed for user {$user->username}"
        );

        return redirect()->route('login')->with(
            'success',
            'Your password has been successfully reset. You may now sign in with your new credentials.'
        );
    }

    /**
     * Show mandatory first-login password change view.
     */
    public function showChangePassword(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        if (! $user) {
            return redirect()->route('login');
        }

        if (! $user->must_change_password) {
            return $user->isParishioner()
                ? redirect()->route('portal.dashboard')
                : redirect()->route('dashboard');
        }

        return Inertia::render('Auth/ChangePassword');
    }

    /**
     * Handle first-login password change.
     */
    public function updateInitialPassword(Request $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        if (! $user) {
            return redirect()->route('login');
        }

        $validated = $request->validate([
            'password' => ['required', 'string', 'min:8', 'confirmed', 'different:old_password'],
        ]);

        $user->forceFill([
            'password' => Hash::make($validated['password']),
            'must_change_password' => false,
        ])->save();

        AuditService::log(
            $request,
            AuditActionEnum::UPDATE,
            'user',
            $user->id,
            "Initial forced password change successfully completed for user {$user->username}"
        );

        $target = $user->isParishioner()
            ? route('portal.dashboard')
            : route('dashboard');

        return redirect()->to($target)->with(
            'success',
            'Your password has been successfully updated. Welcome to the RCAL Centralized System.'
        );
    }
}
