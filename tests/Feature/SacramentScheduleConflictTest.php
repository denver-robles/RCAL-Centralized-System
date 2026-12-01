<?php

namespace Tests\Feature;

use App\Enums\ClergyTitleEnum;
use App\Enums\RoleEnum;
use App\Enums\ScheduleStatusEnum;
use App\Enums\ScheduleTypeEnum;
use App\Models\Clergy;
use App\Models\Parish;
use App\Models\SacramentSchedule;
use App\Models\User;
use App\Models\Venue;
use App\Models\Vicariate;
use App\Services\SacramentScheduleService;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class SacramentScheduleConflictTest extends TestCase
{
    protected Parish $parish;

    protected Venue $venueMain;

    protected Venue $venueChapel;

    protected Clergy $priest;

    protected User $staff;

    protected SacramentScheduleService $scheduleService;

    protected function setUp(): void
    {
        parent::setUp();

        $vicariate = Vicariate::create(['name' => 'Central Vicariate']);
        $this->parish = Parish::create(['name' => 'St. Sebastian Cathedral', 'vicariate_id' => $vicariate->id, 'is_active' => true]);

        $this->venueMain = Venue::create(['parish_id' => $this->parish->id, 'name' => 'Main Sanctuary', 'is_active' => true]);
        $this->venueChapel = Venue::create(['parish_id' => $this->parish->id, 'name' => 'Side Chapel', 'is_active' => true]);

        $this->priest = Clergy::create([
            'first_name' => 'Jose',
            'last_name' => 'Panganiban',
            'title' => ClergyTitleEnum::MONSIGNOR,
            'sex' => 'male',
            'is_active' => true,
        ]);

        $this->staff = User::create([
            'username' => 'calendar_secretary',
            'email' => 'calendar@rcal.ph',
            'role' => RoleEnum::PARISH_STAFF,
            'home_parish_id' => $this->parish->id,
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);

        $this->scheduleService = app(SacramentScheduleService::class);
    }

    public function test_overlapping_venue_schedule_triggers_conflict_validation(): void
    {
        // Existing confirmed booking: 10:00 to 11:30
        $this->scheduleService->bookSacrament([
            'parish_id' => $this->parish->id,
            'venue_id' => $this->venueMain->id,
            'presiding_clergy_id' => $this->priest->id,
            'sacrament_type' => ScheduleTypeEnum::BAPTISM->value,
            'title' => 'Baptism Ceremony 1',
            'starts_at' => '2026-11-20 10:00:00',
            'ends_at' => '2026-11-20 11:30:00',
            'status' => ScheduleStatusEnum::CONFIRMED,
        ], $this->staff);

        // Clashing attempt: 10:30 to 12:00 in the same venue
        $this->expectException(ValidationException::class);
        $this->scheduleService->bookSacrament([
            'parish_id' => $this->parish->id,
            'venue_id' => $this->venueMain->id,
            'sacrament_type' => ScheduleTypeEnum::WEDDING->value,
            'title' => 'Conflicting Nuptials',
            'starts_at' => '2026-11-20 10:30:00',
            'ends_at' => '2026-11-20 12:00:00',
        ], $this->staff);
    }

    public function test_back_to_back_appointments_do_not_clash(): void
    {
        // 10:00 to 11:00
        $first = $this->scheduleService->bookSacrament([
            'parish_id' => $this->parish->id,
            'venue_id' => $this->venueMain->id,
            'sacrament_type' => ScheduleTypeEnum::BAPTISM->value,
            'title' => 'Baptism Event',
            'starts_at' => '2026-11-20 10:00:00',
            'ends_at' => '2026-11-20 11:00:00',
            'status' => ScheduleStatusEnum::CONFIRMED,
        ], $this->staff);

        // Back-to-back: 11:00 to 12:00
        $second = $this->scheduleService->bookSacrament([
            'parish_id' => $this->parish->id,
            'venue_id' => $this->venueMain->id,
            'sacrament_type' => ScheduleTypeEnum::CONFIRMATION->value,
            'title' => 'Confirmation Rite',
            'starts_at' => '2026-11-20 11:00:00',
            'ends_at' => '2026-11-20 12:00:00',
            'status' => ScheduleStatusEnum::CONFIRMED,
        ], $this->staff);

        $this->assertNotNull($first->id);
        $this->assertNotNull($second->id);
    }

    public function test_different_venues_and_different_clergy_can_coexist(): void
    {
        $priest2 = Clergy::create([
            'first_name' => 'Pedro',
            'last_name' => 'Perez',
            'title' => ClergyTitleEnum::FATHER,
            'sex' => 'male',
            'is_active' => true,
        ]);

        // Event in Main Sanctuary with Priest 1
        $event1 = $this->scheduleService->bookSacrament([
            'parish_id' => $this->parish->id,
            'venue_id' => $this->venueMain->id,
            'presiding_clergy_id' => $this->priest->id,
            'sacrament_type' => ScheduleTypeEnum::WEDDING->value,
            'title' => 'Main Sanctuary Nuptials',
            'starts_at' => '2026-11-20 14:00:00',
            'ends_at' => '2026-11-20 15:30:00',
            'status' => ScheduleStatusEnum::CONFIRMED,
        ], $this->staff);

        // Simultaneous event in Side Chapel with Priest 2
        $event2 = $this->scheduleService->bookSacrament([
            'parish_id' => $this->parish->id,
            'venue_id' => $this->venueChapel->id,
            'presiding_clergy_id' => $priest2->id,
            'sacrament_type' => ScheduleTypeEnum::BAPTISM->value,
            'title' => 'Side Chapel Baptism',
            'starts_at' => '2026-11-20 14:00:00',
            'ends_at' => '2026-11-20 15:00:00',
            'status' => ScheduleStatusEnum::CONFIRMED,
        ], $this->staff);

        $this->assertNotNull($event1->id);
        $this->assertNotNull($event2->id);
    }

    public function test_strict_invariant_mass_intentions_are_forbidden(): void
    {
        $this->expectException(\DomainException::class);
        $this->expectExceptionMessage('Strict Prohibition: Mass Intentions are forbidden by RCAL project guidelines.');

        $this->scheduleService->bookSacrament([
            'parish_id' => $this->parish->id,
            'sacrament_type' => 'mass_intention',
            'title' => 'Forbidden Intention',
            'starts_at' => '2026-11-20 06:00:00',
            'ends_at' => '2026-11-20 07:00:00',
        ], $this->staff);
    }

    public function test_parishioner_cannot_submit_request_for_already_confirmed_date_time_and_venue(): void
    {
        $parishioner = User::create([
            'username' => 'parishioner_req',
            'email' => 'parishioner_req@rcal.ph',
            'role' => RoleEnum::PARISHIONER,
            'home_parish_id' => $this->parish->id,
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);

        // Existing confirmed booking at Main Sanctuary: 2026-12-12 09:00 - 10:00
        $this->scheduleService->bookSacrament([
            'parish_id' => $this->parish->id,
            'venue_id' => $this->venueMain->id,
            'presiding_clergy_id' => $this->priest->id,
            'sacrament_type' => ScheduleTypeEnum::BAPTISM->value,
            'title' => 'Confirmed Baptism',
            'starts_at' => '2026-12-12 09:00:00',
            'ends_at' => '2026-12-12 10:00:00',
            'status' => ScheduleStatusEnum::CONFIRMED,
        ], $this->staff);

        // Parishioner tries to submit request for same date, time, and venue
        $response = $this->actingAs($parishioner)->post('/portal/schedule-requests', [
            'parish_id' => $this->parish->id,
            'venue_id' => $this->venueMain->id,
            'sacrament_type' => 'baptism',
            'starts_at' => '2026-12-12 09:00:00',
            'requester_contact' => '09171234567',
            'specific_data' => [
                'child_name' => 'Juan Dela Cruz',
            ],
        ]);

        $response->assertSessionHasErrors('starts_at');
        $this->assertEquals(
            1,
            SacramentSchedule::where('parish_id', $this->parish->id)->count(),
            'Staff must not receive a conflicting request.'
        );
    }

    public function test_parishioner_availability_endpoint_notifies_when_date_and_venue_are_confirmed(): void
    {
        $parishioner = User::create([
            'username' => 'parishioner_avail',
            'email' => 'parishioner_avail@rcal.ph',
            'role' => RoleEnum::PARISHIONER,
            'home_parish_id' => $this->parish->id,
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);

        $this->scheduleService->bookSacrament([
            'parish_id' => $this->parish->id,
            'venue_id' => $this->venueMain->id,
            'presiding_clergy_id' => $this->priest->id,
            'sacrament_type' => ScheduleTypeEnum::BAPTISM->value,
            'title' => 'Confirmed Morning Baptism',
            'starts_at' => '2026-12-13 10:00:00',
            'ends_at' => '2026-12-13 11:00:00',
            'status' => ScheduleStatusEnum::CONFIRMED,
        ], $this->staff);

        $resTaken = $this->actingAs($parishioner)->getJson(
            '/portal/schedule-requests/check-availability?parish_id='.$this->parish->id
            .'&venue_id='.$this->venueMain->id
            .'&starts_at=2026-12-13T10:00'
        );

        $resTaken->assertOk()
            ->assertJson([
                'available' => false,
                'has_conflict' => true,
            ])
            ->assertJsonPath('taken_venue_ids.0', $this->venueMain->id)
            ->assertJsonPath('unavailable_clergy_ids.0', $this->priest->id);

        // Different venue at the same time is available
        $resOtherVenue = $this->actingAs($parishioner)->getJson(
            '/portal/schedule-requests/check-availability?parish_id='.$this->parish->id
            .'&venue_id='.$this->venueChapel->id
            .'&starts_at=2026-12-13T10:00'
        );

        $resOtherVenue->assertOk()
            ->assertJson([
                'available' => true,
                'has_conflict' => false,
            ]);
    }

    public function test_clergy_can_only_take_one_schedule_per_hour_and_not_during_confirmed_time_span(): void
    {
        // Confirmed 30-minute schedule from 10:00 to 10:30 for $this->priest
        $this->scheduleService->bookSacrament([
            'parish_id' => $this->parish->id,
            'venue_id' => $this->venueMain->id,
            'presiding_clergy_id' => $this->priest->id,
            'sacrament_type' => ScheduleTypeEnum::BAPTISM->value,
            'title' => '10am Blessing',
            'starts_at' => '2026-12-14 10:00:00',
            'ends_at' => '2026-12-14 10:30:00',
            'status' => ScheduleStatusEnum::CONFIRMED,
        ], $this->staff);

        // Same priest at 10:30 to 11:30 in a DIFFERENT venue must still conflict (1 schedule per hour)
        $conflictsWithinHour = $this->scheduleService->detectConflicts(
            '2026-12-14 10:30:00',
            '2026-12-14 11:30:00',
            $this->parish->id,
            $this->venueChapel->id,
            $this->priest->id
        );
        $this->assertTrue($conflictsWithinHour->isNotEmpty(), 'Priest should only take one schedule per hour.');

        // Same priest at 11:00 to 12:00 (next hour) is allowed
        $conflictsNextHour = $this->scheduleService->detectConflicts(
            '2026-12-14 11:00:00',
            '2026-12-14 12:00:00',
            $this->parish->id,
            $this->venueChapel->id,
            $this->priest->id
        );
        $this->assertTrue($conflictsNextHour->isEmpty(), 'Priest should be available for the next hour.');
    }

    public function test_staff_cannot_confirm_request_that_conflicts_with_confirmed_priest_or_venue(): void
    {
        // Existing confirmed schedule: 14:00 to 16:00 with $this->priest
        $this->scheduleService->bookSacrament([
            'parish_id' => $this->parish->id,
            'venue_id' => $this->venueMain->id,
            'presiding_clergy_id' => $this->priest->id,
            'sacrament_type' => ScheduleTypeEnum::WEDDING->value,
            'title' => 'Confirmed Nuptials',
            'starts_at' => '2026-12-15 14:00:00',
            'ends_at' => '2026-12-15 16:00:00',
            'status' => ScheduleStatusEnum::CONFIRMED,
        ], $this->staff);

        $pendingRequest = SacramentSchedule::create([
            'parish_id' => $this->parish->id,
            'venue_id' => $this->venueChapel->id,
            'sacrament_type' => ScheduleTypeEnum::BAPTISM,
            'title' => 'Pending Baptism',
            'starts_at' => '2026-12-15 15:00:00',
            'ends_at' => '2026-12-15 16:00:00',
            'status' => ScheduleStatusEnum::REQUESTED,
        ]);

        // Staff tries to confirm with the same priest during the 14:00-16:00 span
        $response = $this->actingAs($this->staff)->post("/schedules/{$pendingRequest->id}/status", [
            'status' => ScheduleStatusEnum::CONFIRMED->value,
            'presiding_clergy_id' => $this->priest->id,
            'starts_at' => '2026-12-15 15:00:00',
            'ends_at' => '2026-12-15 16:00:00',
        ]);

        $response->assertSessionHasErrors('starts_at');
        $this->assertEquals(ScheduleStatusEnum::REQUESTED, $pendingRequest->fresh()->status);
    }
}
