<?php

namespace Tests\Feature;

use App\Enums\RoleEnum;
use App\Models\Parish;
use App\Models\User;
use App\Models\Vicariate;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AccountSettingsTest extends TestCase
{
    use RefreshDatabase;

    private User $parishioner;

    private User $staff;

    private Parish $parish;

    protected function setUp(): void
    {
        parent::setUp();

        $vicariate = Vicariate::create([
            'name' => 'Vicariate I',
        ]);

        $this->parish = Parish::create([
            'name' => 'St. Joseph the Worker Parish',
            'vicariate_id' => $vicariate->id,
            'is_active' => true,
        ]);

        $this->parishioner = User::create([
            'username' => 'maria.santos',
            'email' => 'maria@gmail.com',
            'display_name' => 'Maria Santos',
            'first_name' => 'Maria',
            'last_name' => 'Santos',
            'phone' => '09171234567',
            'postal_address' => '123 Rizal St, Lipa City',
            'home_parish_id' => $this->parish->id,
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('SecretPass123!'),
            'is_active' => true,
            'identity_status' => 'verified',
        ]);

        $this->staff = User::create([
            'username' => 'staff.joseph',
            'email' => 'staff@parish.org',
            'display_name' => 'Parish Staff Joseph',
            'first_name' => 'Joseph',
            'last_name' => 'Reyes',
            'phone' => '09187654321',
            'home_parish_id' => $this->parish->id,
            'role' => RoleEnum::PARISH_STAFF,
            'password' => Hash::make('StaffPass123!'),
            'is_active' => true,
        ]);
    }

    public function test_guest_cannot_access_account_settings(): void
    {
        $response = $this->get('/account/settings');
        $response->assertRedirect('/login');
    }

    public function test_parishioner_can_view_account_settings_page(): void
    {
        $response = $this->actingAs($this->parishioner)->get('/account/settings');
        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page
            ->component('Account/Settings')
            ->has('userProfile')
            ->where('userProfile.username', 'maria.santos')
            ->where('userProfile.email', 'maria@gmail.com')
            ->where('userProfile.phone', '09171234567')
        );
    }

    public function test_staff_can_view_account_settings_page(): void
    {
        $response = $this->actingAs($this->staff)->get('/account/settings');
        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page
            ->component('Account/Settings')
            ->has('userProfile')
            ->where('userProfile.username', 'staff.joseph')
        );
    }

    public function test_settings_alias_redirects_to_account_settings(): void
    {
        $response = $this->actingAs($this->parishioner)->get('/settings');
        $response->assertRedirect('/account/settings');
    }

    public function test_user_can_update_contact_information_and_profile(): void
    {
        $response = $this->actingAs($this->parishioner)->patch('/account/settings/profile', [
            'first_name' => 'Maria Theresa',
            'middle_name' => 'Cruz',
            'last_name' => 'Santos',
            'name_suffix' => null,
            'display_name' => 'Maria Theresa Santos',
            'email' => 'mariatheresa@gmail.com',
            'phone' => '09199998888',
            'postal_address' => '456 Cathedral Way, Lipa City, Batangas',
            'date_of_birth' => '1995-05-15',
        ]);

        $response->assertSessionHas('success');

        $this->parishioner->refresh();
        $this->assertEquals('mariatheresa@gmail.com', $this->parishioner->email);
        $this->assertEquals('+639199998888', $this->parishioner->phone);
        $this->assertEquals('456 Cathedral Way, Lipa City, Batangas', $this->parishioner->postal_address);
        $this->assertEquals('Maria Theresa Santos', $this->parishioner->display_name);
        $this->assertEquals('Maria Theresa', $this->parishioner->first_name);

        $this->assertDatabaseHas('audit_logs', [
            'subject_type' => 'User',
            'subject_id' => $this->parishioner->id,
            'action' => 'update',
        ]);
    }

    public function test_profile_update_rejects_invalid_mobile_numbers_and_trims_valid_numbers(): void
    {
        $invalidResponse = $this->actingAs($this->parishioner)->patch('/account/settings/profile', [
            'email' => $this->parishioner->email,
            'phone' => '09111111111',
        ]);

        $invalidResponse->assertSessionHasErrors([
            'phone' => 'Please enter a valid Philippine mobile number.',
        ]);
        $this->assertSame('09171234567', $this->parishioner->fresh()->phone);

        $validResponse = $this->actingAs($this->parishioner)->patch('/account/settings/profile', [
            'email' => $this->parishioner->email,
            'phone' => ' +639171234567 ',
        ]);

        $validResponse->assertSessionHasNoErrors();
        $this->assertSame('+639171234567', $this->parishioner->fresh()->phone);
    }

    public function test_user_can_update_username_without_changing_password(): void
    {
        $response = $this->actingAs($this->parishioner)->put('/account/settings/credentials', [
            'username' => 'maria.t.santos',
            'current_password' => null,
            'password' => null,
            'password_confirmation' => null,
        ]);

        $response->assertSessionHas('success');

        $this->parishioner->refresh();
        $this->assertEquals('maria.t.santos', $this->parishioner->username);
        // Password remains unchanged
        $this->assertTrue(Hash::check('SecretPass123!', $this->parishioner->password));
    }

    public function test_user_can_update_password_with_valid_current_password(): void
    {
        $response = $this->actingAs($this->parishioner)->put('/account/settings/credentials', [
            'username' => 'maria.santos',
            'current_password' => 'SecretPass123!',
            'password' => 'BrandNewPassword2026!',
            'password_confirmation' => 'BrandNewPassword2026!',
        ]);

        $response->assertSessionHas('success');

        $this->parishioner->refresh();
        $this->assertTrue(Hash::check('BrandNewPassword2026!', $this->parishioner->password));
    }

    public function test_password_update_fails_with_incorrect_current_password(): void
    {
        $response = $this->actingAs($this->parishioner)->put('/account/settings/credentials', [
            'username' => 'maria.santos',
            'current_password' => 'WrongCurrentPassword!',
            'password' => 'BrandNewPassword2026!',
            'password_confirmation' => 'BrandNewPassword2026!',
        ]);

        $response->assertSessionHasErrors('current_password');

        $this->parishioner->refresh();
        $this->assertTrue(Hash::check('SecretPass123!', $this->parishioner->password));
    }

    public function test_cannot_claim_taken_email(): void
    {
        $response = $this->actingAs($this->parishioner)->patch('/account/settings/profile', [
            'email' => 'staff@parish.org', // Belongs to $this->staff
            'phone' => '09171234567',
        ]);

        $response->assertSessionHasErrors('email');
    }

    public function test_cannot_claim_taken_username(): void
    {
        $response = $this->actingAs($this->parishioner)->put('/account/settings/credentials', [
            'username' => 'staff.joseph', // Belongs to $this->staff
        ]);

        $response->assertSessionHasErrors('username');
    }
}
