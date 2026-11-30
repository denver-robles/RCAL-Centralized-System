<?php

namespace Tests\Feature;

use App\Enums\AuditActionEnum;
use App\Enums\RoleEnum;
use App\Enums\SacramentTypeEnum;
use App\Models\Parish;
use App\Models\Person;
use App\Models\SacramentalRecord;
use App\Models\User;
use App\Models\Vicariate;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminFunctionalityTest extends TestCase
{
    protected Parish $parishA;

    protected Parish $parishB;

    protected User $admin;

    protected User $staff;

    protected function setUp(): void
    {
        parent::setUp();

        $vicariate = Vicariate::create(['name' => 'Central Vicariate']);
        $this->parishA = Parish::create([
            'name' => 'St. Sebastian Cathedral',
            'vicariate_id' => $vicariate->id,
            'is_active' => true,
        ]);
        $this->parishB = Parish::create([
            'name' => 'Our Lady of Mt. Carmel',
            'vicariate_id' => $vicariate->id,
            'is_active' => true,
        ]);

        $this->admin = User::create([
            'username' => 'sys_admin',
            'display_name' => 'System Administrator',
            'email' => 'admin@rcal.ph',
            'role' => RoleEnum::ADMIN,
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);

        $this->staff = User::create([
            'username' => 'parish_staff_a',
            'display_name' => 'Parish Staff A',
            'email' => 'staffa@rcal.ph',
            'role' => RoleEnum::PARISH_STAFF,
            'home_parish_id' => $this->parishA->id,
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);
    }

    public function test_admin_is_blocked_from_operational_parish_modules(): void
    {
        $this->actingAs($this->admin);

        $this->get('/certificates')->assertStatus(403);
        $this->get('/certificate-templates')->assertStatus(403);
        $this->get('/schedules')->assertStatus(403);
        $this->get('/schedules/settings')->assertStatus(403);
        $this->get('/ledger')->assertStatus(403);

        // Non-admin parish staff retains access
        $this->actingAs($this->staff);
        $this->get('/certificates')->assertOk();
        $this->get('/schedules')->assertOk();
        $this->get('/schedules/settings')->assertOk();
        $this->get('/ledger')->assertOk();
    }

    public function test_admin_has_view_only_access_to_all_canonical_records_organized_by_parish(): void
    {
        $personA = Person::create(['first_name' => 'Juan', 'last_name' => 'Alpha', 'sex' => 'male']);
        $personB = Person::create(['first_name' => 'Maria', 'last_name' => 'Beta', 'sex' => 'female']);

        $recordA = SacramentalRecord::create([
            'originating_parish_id' => $this->parishA->id,
            'person_id' => $personA->id,
            'sacrament_type' => SacramentTypeEnum::BAPTISM,
            'event_date' => '2024-01-10',
            'book_number' => 1,
            'page_number' => 1,
            'entry_number' => 1,
            'status' => 'registered',
        ]);

        SacramentalRecord::create([
            'originating_parish_id' => $this->parishB->id,
            'person_id' => $personB->id,
            'sacrament_type' => SacramentTypeEnum::CONFIRMATION,
            'event_date' => '2024-02-15',
            'book_number' => 1,
            'page_number' => 1,
            'entry_number' => 1,
            'status' => 'registered',
        ]);

        $this->actingAs($this->admin)
            ->get('/records')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Records/Index')
                ->where('records.total', 2)
                ->where('tableState.group_by', 'parish')
                ->has('groupSummaries', 2)
            );

        $this->actingAs($this->admin)
            ->get("/records/{$recordA->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Records/Detail')
                ->where('canWrite', false)
            );

        // Write operations are forbidden for Admin
        $this->actingAs($this->admin)->get('/records/create')->assertStatus(403);
        $this->actingAs($this->admin)->post('/records', [])->assertStatus(403);
        $this->actingAs($this->admin)->post("/records/{$recordA->id}/annotate", [
            'annotation_type' => 'other',
            'note_text' => 'Unauthorized note',
        ])->assertStatus(403);
        $this->actingAs($this->admin)->post("/records/{$recordA->id}/void", [
            'reason' => 'Unauthorized void',
        ])->assertStatus(403);
        $this->actingAs($this->admin)->post("/records/{$recordA->id}/book", [
            'book_number' => 2,
            'page_number' => 2,
            'entry_number' => 2,
        ])->assertStatus(403);
    }

    public function test_admin_can_register_and_remove_parish_staff_accounts(): void
    {
        $response = $this->actingAs($this->admin)->post('/users', [
            'first_name' => 'Elena',
            'middle_name' => 'Reyes',
            'last_name' => 'Mendoza',
            'email' => 'elena.mendoza@rcal.ph',
            'phone' => '09171234567',
            'role' => RoleEnum::PARISH_STAFF->value,
            'home_parish_id' => $this->parishB->id,
            'password' => 'StaffPass2026!',
            'password_confirmation' => 'StaffPass2026!',
        ]);

        $response->assertRedirect(route('users.index'));
        $response->assertSessionHas('success');

        $created = User::where('email', 'elena.mendoza@rcal.ph')->first();
        $this->assertNotNull($created);
        $this->assertEquals(RoleEnum::PARISH_STAFF, $created->role);
        $this->assertEquals($this->parishB->id, $created->home_parish_id);
        $this->assertTrue($created->is_active);
        $this->assertTrue(Hash::check('StaffPass2026!', $created->password));

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $created->id,
            'action' => AuditActionEnum::CREATE->value,
        ]);

        // Admin can remove parish staff account
        $deleteResponse = $this->actingAs($this->admin)->delete("/users/{$created->id}");
        $deleteResponse->assertRedirect(route('users.index'));
        $deleteResponse->assertSessionHas('success');

        $this->assertSoftDeleted('users', ['id' => $created->id]);
    }

    public function test_admin_can_deactivate_then_remove_active_parishioner_accounts(): void
    {
        $activeParishioner = User::create([
            'username' => 'active_parishioner',
            'email' => 'active@parishioner.ph',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);

        $inactiveParishioner = User::create([
            'username' => 'inactive_parishioner',
            'email' => 'inactive@parishioner.ph',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('password'),
            'is_active' => false,
        ]);

        // Active parishioner cannot be deleted
        $this->actingAs($this->admin)
            ->delete("/users/{$activeParishioner->id}")
            ->assertStatus(403);

        $this->assertDatabaseHas('users', [
            'id' => $activeParishioner->id,
            'deleted_at' => null,
            'is_active' => true,
        ]);

        $this->actingAs($this->staff)
            ->post("/users/{$activeParishioner->id}/deactivate")
            ->assertForbidden();

        $this->actingAs($this->admin)
            ->post("/users/{$activeParishioner->id}/deactivate")
            ->assertRedirect(route('users.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseHas('users', [
            'id' => $activeParishioner->id,
            'deleted_at' => null,
            'is_active' => false,
            'active_session_id' => null,
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $this->admin->id,
            'action' => AuditActionEnum::STATUS_CHANGE->value,
            'subject_type' => 'User',
            'subject_id' => $activeParishioner->id,
        ]);

        $this->actingAs($activeParishioner->fresh())
            ->get(route('portal.dashboard'))
            ->assertRedirect(route('login'));
        $this->assertGuest();

        // Deactivated parishioner can be soft-deleted
        $this->actingAs($this->admin)
            ->delete("/users/{$activeParishioner->id}")
            ->assertRedirect(route('users.index'));
        $this->assertSoftDeleted('users', ['id' => $activeParishioner->id]);

        // Already inactive parishioner can still be deleted directly
        $this->actingAs($this->admin)
            ->delete("/users/{$inactiveParishioner->id}")
            ->assertRedirect(route('users.index'));

        $this->assertSoftDeleted('users', ['id' => $inactiveParishioner->id]);
    }

    public function test_admin_can_activate_inactive_parishioner_accounts(): void
    {
        $parishioner = User::create([
            'username' => 'inactive_parishioner',
            'email' => 'inactive@parishioner.ph',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('password'),
            'is_active' => false,
        ]);

        $this->actingAs($this->staff)
            ->post("/users/{$parishioner->id}/activate")
            ->assertForbidden();

        $this->actingAs($this->admin)
            ->post("/users/{$parishioner->id}/activate")
            ->assertRedirect(route('users.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseHas('users', [
            'id' => $parishioner->id,
            'deleted_at' => null,
            'is_active' => true,
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $this->admin->id,
            'action' => AuditActionEnum::STATUS_CHANGE->value,
            'subject_type' => 'User',
            'subject_id' => $parishioner->id,
        ]);

        $this->actingAs($this->admin)
            ->post("/users/{$parishioner->id}/activate")
            ->assertForbidden();
        $this->actingAs($this->admin)
            ->delete("/users/{$parishioner->id}")
            ->assertForbidden();
    }
}
