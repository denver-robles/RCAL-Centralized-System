<?php

namespace Tests\Feature;

use App\Enums\RoleEnum;
use App\Mail\NewPasswordGeneratedMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

class PasswordResetTest extends TestCase
{
    use RefreshDatabase;

    public function test_forgot_password_page_renders_successfully(): void
    {
        $response = $this->get('/forgot-password');
        $response->assertStatus(200);
    }

    public function test_user_can_request_password_reset_token(): void
    {
        Mail::fake();

        $user = User::create([
            'username' => 'testuser',
            'email' => 'testuser@example.com',
            'display_name' => 'Test User',
            'phone' => '09171234567',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('oldpassword'),
            'is_active' => true,
        ]);

        $response = $this->post('/forgot-password', [
            'email' => 'testuser@example.com',
        ]);

        $response->assertSessionHas('status');
        $response->assertSessionMissing('reset_url');

        Mail::assertSent(NewPasswordGeneratedMail::class, function ($mail) use ($user) {
            return $mail->user->id === $user->id && ! empty($mail->newPassword);
        });

        $user->refresh();
        $this->assertFalse(Hash::check('oldpassword', $user->password));

        $this->assertDatabaseHas('password_reset_tokens', [
            'email' => 'testuser@example.com',
        ]);
    }

    public function test_user_can_request_password_reset_using_username_or_phone(): void
    {
        Mail::fake();

        $user = User::create([
            'username' => 'mariadelacruz',
            'email' => 'maria@example.com',
            'display_name' => 'Maria Dela Cruz',
            'phone' => '+639189876543',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('oldpassword'),
            'is_active' => true,
        ]);

        // Request via phone number
        $responsePhone = $this->post('/forgot-password', [
            'identifier' => '09189876543',
        ]);
        $responsePhone->assertSessionHas('status');

        Mail::assertSent(NewPasswordGeneratedMail::class, function ($mail) use ($user) {
            return $mail->user->id === $user->id;
        });

        // Request via username
        $responseUser = $this->post('/forgot-password', [
            'identifier' => 'mariadelacruz',
        ]);
        $responseUser->assertSessionHas('status');
    }

    public function test_non_existent_account_returns_identical_generic_message_preventing_enumeration(): void
    {
        Mail::fake();

        $response = $this->post('/forgot-password', [
            'email' => 'unknown_person@example.com',
        ]);

        $response->assertSessionHas('status');
        $response->assertSessionMissing('reset_url');
        Mail::assertNothingSent();
    }

    public function test_reset_password_page_renders_with_token(): void
    {
        $response = $this->get('/reset-password/sample-token-123?email=testuser@example.com');
        $response->assertStatus(200);
    }

    public function test_user_can_reset_password_with_valid_token(): void
    {
        $user = User::create([
            'username' => 'resetuser',
            'email' => 'resetuser@example.com',
            'display_name' => 'Reset User',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('oldpassword'),
            'is_active' => true,
        ]);

        $token = Password::broker()->createToken($user);

        $response = $this->post('/reset-password', [
            'token' => $token,
            'email' => 'resetuser@example.com',
            'password' => 'newsecretpassword123',
            'password_confirmation' => 'newsecretpassword123',
        ]);

        $response->assertRedirect('/login');
        $response->assertSessionHas('success');

        // Token should be consumed/deleted
        $this->assertDatabaseMissing('password_reset_tokens', [
            'email' => 'resetuser@example.com',
        ]);

        // User should be able to authenticate with new password
        $user->refresh();
        $this->assertTrue(Hash::check('newsecretpassword123', $user->password));
    }

    public function test_user_cannot_reset_password_with_invalid_token(): void
    {
        $user = User::create([
            'username' => 'invalidtokenuser',
            'email' => 'invalid@example.com',
            'display_name' => 'Invalid User',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('oldpassword'),
            'is_active' => true,
        ]);

        Password::broker()->createToken($user);

        $response = $this->post('/reset-password', [
            'token' => 'wrong-token',
            'email' => 'invalid@example.com',
            'password' => 'newsecretpassword123',
            'password_confirmation' => 'newsecretpassword123',
        ]);

        $response->assertSessionHasErrors('email');
    }
}
