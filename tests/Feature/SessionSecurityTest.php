<?php

namespace Tests\Feature;

use App\Enums\RoleEnum;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SessionSecurityTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_cannot_sign_in_when_account_has_active_session_on_another_device(): void
    {
        config(['session.inactivity_timeout' => 15]);

        $user = User::factory()->create([
            'role' => RoleEnum::PARISHIONER,
            'is_active' => true,
            'must_change_password' => false,
            'active_session_id' => 'other-device-session-id',
            'last_activity_at' => now()->subMinutes(5),
        ]);

        $response = $this->post('/login', [
            'identifier' => $user->email,
            'password' => 'password',
        ]);

        $response->assertSessionHasErrors('identifier');
        $this->assertGuest();
    }

    public function test_user_can_sign_in_after_previous_session_expires_due_to_inactivity(): void
    {
        config(['session.inactivity_timeout' => 15]);

        $user = User::factory()->create([
            'role' => RoleEnum::PARISHIONER,
            'is_active' => true,
            'must_change_password' => false,
            'active_session_id' => 'stale-device-session-id',
            'last_activity_at' => now()->subMinutes(16),
        ]);

        $response = $this->post('/login', [
            'identifier' => $user->email,
            'password' => 'password',
        ]);

        $response->assertRedirect(route('portal.dashboard'));
        $this->assertAuthenticatedAs($user);

        $user->refresh();
        $this->assertNotNull($user->active_session_id);
        $this->assertNotSame('stale-device-session-id', $user->active_session_id);
        $this->assertNotNull($user->last_activity_at);
    }

    public function test_logout_clears_active_session_and_allows_new_sign_in(): void
    {
        config(['session.inactivity_timeout' => 15]);

        $user = User::factory()->create([
            'role' => RoleEnum::PARISHIONER,
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->post('/login', [
            'identifier' => $user->email,
            'password' => 'password',
        ])->assertRedirect(route('portal.dashboard'));

        $this->post('/logout')->assertRedirect(route('login'));
        $this->assertGuest();

        $user->refresh();
        $this->assertNull($user->active_session_id);
        $this->assertNull($user->last_activity_at);

        $this->post('/login', [
            'identifier' => $user->email,
            'password' => 'password',
        ])->assertRedirect(route('portal.dashboard'));

        $this->assertAuthenticatedAs($user);
    }

    public function test_inactive_authenticated_user_is_logged_out_by_middleware(): void
    {
        config(['session.inactivity_timeout' => 15]);

        $user = User::factory()->create([
            'role' => RoleEnum::PARISHIONER,
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->actingAs($user);
        $sessionId = $this->app['session']->getId();
        $user->forceFill([
            'active_session_id' => $sessionId,
            'last_activity_at' => now()->subMinutes(20),
        ])->save();

        $response = $this->get(route('portal.dashboard'));

        $response->assertRedirect(route('login'));
        $response->assertSessionHas('error', 'Your session expired due to inactivity. Please sign in again.');
        $this->assertGuest();

        $user->refresh();
        $this->assertNull($user->active_session_id);
        $this->assertNull($user->last_activity_at);
    }

    public function test_keep_alive_refreshes_last_activity_timestamp(): void
    {
        config(['session.inactivity_timeout' => 15]);

        $user = User::factory()->create([
            'role' => RoleEnum::PARISHIONER,
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $staleTime = now()->subMinutes(10);
        $user->forceFill([
            'active_session_id' => null,
            'last_activity_at' => $staleTime,
        ])->save();

        $response = $this->actingAs($user)->postJson(route('session.keep-alive'));

        $response->assertOk()->assertJson([
            'ok' => true,
            'timeout_minutes' => 15,
        ]);

        $user->refresh();
        $this->assertTrue($user->last_activity_at->gt($staleTime));
    }
}
