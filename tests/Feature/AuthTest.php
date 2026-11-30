<?php

namespace Tests\Feature;

use App\Enums\AuditActionEnum;
use App\Enums\RoleEnum;
use App\Models\Parish;
use App\Models\User;
use App\Models\Vicariate;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AuthTest extends TestCase
{
    protected Parish $parish;

    protected function setUp(): void
    {
        parent::setUp();

        $vicariate = Vicariate::create(['name' => 'Central Vicariate']);
        $this->parish = Parish::create([
            'name' => 'St. Sebastian Cathedral',
            'vicariate_id' => $vicariate->id,
            'is_active' => true,
        ]);
    }

    public function test_login_page_renders_successfully(): void
    {
        $response = $this->get('/login');
        $response->assertStatus(200);
    }

    public function test_parishioner_can_authenticate_with_email_and_is_redirected_to_portal(): void
    {
        $user = User::create([
            'username' => 'juan_delacruz',
            'email' => 'juan@example.ph',
            'display_name' => 'Juan Dela Cruz',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('password123'),
            'is_active' => true,
        ]);

        $response = $this->post('/login', [
            'identifier' => 'juan@example.ph',
            'password' => 'password123',
        ]);

        $response->assertRedirect('/portal/dashboard');
        $this->assertAuthenticatedAs($user);

        // Verify audit log created
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $user->id,
            'action' => AuditActionEnum::LOGIN->value,
        ]);
    }

    public function test_staff_can_authenticate_with_username_and_is_redirected_to_dashboard(): void
    {
        $staff = User::create([
            'username' => 'cathedral_staff',
            'email' => 'staff@cathedral.ph',
            'display_name' => 'Cathedral Secretary',
            'role' => RoleEnum::PARISH_STAFF,
            'home_parish_id' => $this->parish->id,
            'password' => Hash::make('secretpass'),
            'is_active' => true,
        ]);

        $response = $this->post('/login', [
            'identifier' => 'cathedral_staff',
            'password' => 'secretpass',
        ]);

        $response->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($staff);
    }

    public function test_inactive_user_cannot_authenticate(): void
    {
        User::create([
            'username' => 'deactivated_user',
            'email' => 'inactive@example.ph',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('password123'),
            'is_active' => false,
        ]);

        $response = $this->post('/login', [
            'identifier' => 'deactivated_user',
            'password' => 'password123',
        ]);

        $response->assertSessionHasErrors([
            'identifier' => 'This account is deactivated. Please contact the Archdiocesan Chancery.',
        ]);
        $this->assertGuest();
    }

    public function test_soft_deleted_user_cannot_authenticate_with_clear_reason(): void
    {
        $user = User::create([
            'username' => 'archived_user',
            'email' => 'archived@example.ph',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('password123'),
            'is_active' => true,
        ]);
        $user->delete();

        $response = $this->post('/login', [
            'identifier' => 'archived_user',
            'password' => 'password123',
        ]);

        $response->assertSessionHasErrors([
            'identifier' => 'This account has been deactivated or removed. Please contact the Archdiocesan Chancery.',
        ]);
        $this->assertGuest();
    }

    public function test_unknown_username_or_email_fails_with_clear_reason_and_logs_attempt(): void
    {
        $response = $this->post('/login', [
            'identifier' => 'nonexistent_user',
            'password' => 'any_password',
        ]);

        $response->assertSessionHasErrors([
            'identifier' => 'No account was found with that username or email address.',
        ]);
        $this->assertGuest();

        $this->assertDatabaseHas('audit_logs', [
            'action' => AuditActionEnum::LOGIN_FAILED->value,
        ]);
    }

    public function test_wrong_password_logs_failed_attempt_and_returns_password_error(): void
    {
        $user = User::create([
            'username' => 'valid_user',
            'email' => 'valid@example.ph',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('correct_password'),
            'is_active' => true,
        ]);

        $response = $this->post('/login', [
            'identifier' => 'valid_user',
            'password' => 'wrong_password',
        ]);

        $response->assertSessionHasErrors([
            'password' => 'Incorrect password. Please check your password and try again.',
        ]);
        $this->assertGuest();

        $this->assertDatabaseHas('audit_logs', [
            'subject_label' => "user #{$user->id}",
            'action' => AuditActionEnum::LOGIN_FAILED->value,
        ]);
    }

    public function test_too_many_login_attempts_returns_throttle_rejection_message(): void
    {
        for ($i = 0; $i < 10; $i++) {
            $this->from('/login')->post('/login', [
                'identifier' => 'missing_user',
                'password' => 'wrong_password',
            ]);
        }

        $response = $this->from('/login')->post('/login', [
            'identifier' => 'missing_user',
            'password' => 'wrong_password',
        ]);

        $response->assertRedirect('/login');
        $response->assertSessionHasErrors('identifier');
        $this->assertStringContainsString(
            'Too many sign-in attempts.',
            (string) session('errors')->first('identifier')
        );
    }

    public function test_user_can_logout_and_session_is_invalidated(): void
    {
        $user = User::create([
            'username' => 'test_user',
            'email' => 'test@example.ph',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('password123'),
            'is_active' => true,
        ]);

        $this->actingAs($user);

        $response = $this->post('/logout');
        $response->assertRedirect('/login');
        $this->assertGuest();

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $user->id,
            'action' => AuditActionEnum::LOGOUT->value,
        ]);
    }

    public function test_user_can_exit_to_home_via_logout_with_redirect(): void
    {
        $user = User::create([
            'username' => 'portal_user',
            'email' => 'portal@example.ph',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('password123'),
            'is_active' => true,
        ]);

        $this->actingAs($user);

        $response = $this->post('/logout', ['redirect' => '/']);
        $response->assertRedirect('/');
        $this->assertGuest();
    }

    public function test_authenticated_portal_routes_have_anti_caching_headers(): void
    {
        $user = User::create([
            'username' => 'secure_parishioner',
            'email' => 'secure@example.ph',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('password123'),
            'is_active' => true,
        ]);

        $this->actingAs($user);

        $response = $this->get('/portal/dashboard');
        $response->assertStatus(200);
        $this->assertStringContainsString('no-store', (string) $response->headers->get('Cache-Control'));
        $this->assertStringContainsString('no-cache', (string) $response->headers->get('Cache-Control'));
        $this->assertStringContainsString('must-revalidate', (string) $response->headers->get('Cache-Control'));
        $response->assertHeader('Pragma', 'no-cache');
    }

    public function test_registration_page_renders_successfully(): void
    {
        $response = $this->get('/register');
        $response->assertStatus(200);
    }

    public function test_parishioner_can_register_new_account(): void
    {
        Config::set('services.facepp.key', 'mock_valid_key');
        Config::set('services.facepp.secret', 'mock_valid_secret');

        Http::fake([
            'https://api-us.faceplusplus.com/facepp/v3/detect' => Http::response([
                'faces' => [['face_token' => 'mock_token']],
            ], 200),
            'https://api-us.faceplusplus.com/facepp/v3/compare' => Http::response([
                'confidence' => 95.0,
                'thresholds' => [
                    '1e-5' => 75.0,
                ],
            ], 200),
        ]);

        $dummyImage = 'data:image/jpeg;base64,'.base64_encode(str_repeat('A', 600));

        $response = $this->post('/register', [
            'first_name' => 'Maria',
            'middle_name' => 'Clara',
            'last_name' => 'Santos',
            'email' => 'maria.santos@parishioner.ph',
            'phone' => '09171234567',
            'home_parish_id' => $this->parish->id,
            'password' => 'secretpassword123',
            'password_confirmation' => 'secretpassword123',
            'id_type' => 'philsys_national_id',
            'id_image' => $dummyImage,
            'live_selfie' => $dummyImage,
            'privacy_consent' => true,
        ]);

        $response->assertRedirect('/register');
        $response->assertSessionHas('success');
        $response->assertSessionHas('registered_email', 'maria.santos@parishioner.ph');
        $this->assertGuest();

        $this->assertDatabaseHas('users', [
            'email' => 'maria.santos@parishioner.ph',
            'display_name' => 'Maria Clara Santos',
            'role' => RoleEnum::PARISHIONER->value,
            'identity_status' => 'verified',
            'extracted_id_type' => 'philsys_national_id',
            'home_parish_id' => $this->parish->id,
            'phone' => '09171234567',
            'is_active' => true,
        ]);

        $createdUser = User::where('email', 'maria.santos@parishioner.ph')->first();
        $this->assertNotNull($createdUser);
        $this->assertTrue(Hash::check('secretpassword123', $createdUser->password));
        $this->assertNotNull($createdUser->face_reference_image);

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $createdUser->id,
            'action' => AuditActionEnum::CREATE->value,
        ]);

        // Verify the user can sign in with their newly created credentials
        $loginResponse = $this->post('/login', [
            'identifier' => 'maria.santos@parishioner.ph',
            'password' => 'secretpassword123',
        ]);
        $loginResponse->assertRedirect('/portal/dashboard');
        $this->assertAuthenticatedAs($createdUser);
    }

    public function test_registration_fails_with_duplicate_email(): void
    {
        User::create([
            'username' => 'existing_user',
            'email' => 'existing@example.ph',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('password123'),
            'is_active' => true,
        ]);

        $response = $this->post('/register', [
            'first_name' => 'Existing',
            'last_name' => 'User',
            'email' => 'EXISTING@EXAMPLE.PH',
            'phone' => '09187654321',
            'home_parish_id' => $this->parish->id,
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'privacy_consent' => true,
        ]);

        $response->assertSessionHasErrors('email');
    }

    public function test_registration_fails_with_duplicate_gmail_with_dots_or_case(): void
    {
        User::create([
            'username' => 'gmail_user',
            'email' => 'juandelacruz@gmail.com',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('password123'),
            'is_active' => true,
        ]);

        $response = $this->post('/register', [
            'first_name' => 'Juan',
            'last_name' => 'Dela Cruz',
            'email' => 'Juan.Dela.Cruz@gmail.com',
            'phone' => '09187654321',
            'home_parish_id' => $this->parish->id,
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'privacy_consent' => true,
        ]);

        $response->assertSessionHasErrors('email');
    }

    public function test_check_email_endpoint_returns_unavailable_for_existing_email(): void
    {
        User::create([
            'username' => 'registered_user',
            'email' => 'registered@gmail.com',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('password123'),
            'is_active' => true,
        ]);

        // Direct case-insensitive test
        $response = $this->postJson('/register/check-email', [
            'email' => 'Registered@gmail.com',
        ]);

        $response->assertOk();
        $response->assertJson([
            'available' => false,
        ]);

        // Dot-variation Gmail test
        $dotResponse = $this->postJson('/register/check-email', [
            'email' => 'reg.istered@gmail.com',
        ]);

        $dotResponse->assertOk();
        $dotResponse->assertJson([
            'available' => false,
        ]);
    }

    public function test_check_email_endpoint_returns_available_for_new_email(): void
    {
        $response = $this->postJson('/register/check-email', [
            'email' => 'brandnew.parishioner@example.ph',
        ]);

        $response->assertOk();
        $response->assertJson([
            'available' => true,
        ]);
    }

    public function test_registration_fails_without_privacy_consent(): void
    {
        $response = $this->post('/register', [
            'first_name' => 'No',
            'last_name' => 'Consent',
            'email' => 'noconsent@example.ph',
            'phone' => '09187654321',
            'home_parish_id' => $this->parish->id,
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'privacy_consent' => false,
        ]);

        $response->assertSessionHasErrors('privacy_consent');
    }

    public function test_parishioner_ignores_stale_staff_intended_url_on_login(): void
    {
        $user = User::create([
            'username' => 'juan_intended',
            'email' => 'juan.intended@example.ph',
            'display_name' => 'Juan Dela Cruz',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('password123'),
            'is_active' => true,
        ]);

        // Simulate unauthenticated visit to /dashboard setting url.intended
        $this->get('/dashboard')->assertRedirect('/login');

        $response = $this->post('/login', [
            'identifier' => 'juan.intended@example.ph',
            'password' => 'password123',
        ]);

        $response->assertRedirect(route('portal.dashboard'));
    }
}
