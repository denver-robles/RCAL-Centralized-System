<?php

namespace Tests\Feature;

use App\Enums\AuditActionEnum;
use App\Enums\RoleEnum;
use App\Enums\ScheduleStatusEnum;
use App\Models\AuditLog;
use App\Models\Parish;
use App\Models\SacramentalRecord;
use App\Models\SacramentSchedule;
use App\Models\User;
use App\Services\IdentityVerificationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PhaseFourSystemUpdatesTest extends TestCase
{
    use RefreshDatabase;

    public function test_audit_prune_command_deletes_logs_older_than_30_days_only(): void
    {
        $oldLog = AuditLog::create([
            'actor_username' => 'system',
            'action' => AuditActionEnum::LOGIN,
            'subject_type' => 'user',
            'subject_id' => 1,
            'created_at' => now()->subDays(31),
        ]);

        $recentLog = AuditLog::create([
            'actor_username' => 'system',
            'action' => AuditActionEnum::LOGIN,
            'subject_type' => 'user',
            'subject_id' => 1,
            'created_at' => now()->subDays(10),
        ]);

        $this->artisan('audit:prune-retention')
            ->assertExitCode(0);

        $this->assertDatabaseMissing('audit_logs', ['id' => $oldLog->id]);
        $this->assertDatabaseHas('audit_logs', ['id' => $recentLog->id]);
    }

    public function test_id_verification_rejects_drivers_license_when_philsys_national_id_is_selected(): void
    {
        Http::fake([
            'api-us.faceplusplus.com/*' => Http::response(['faces' => [['face_token' => 'fake']]], 200),
        ]);

        $fakeImage = base64_encode(str_repeat('A', 600));

        $result = IdentityVerificationService::verifyAndExtractId(
            $fakeImage,
            'philsys_national_id',
            'Juan',
            'Santos',
            'Dela Cruz',
            "LAND TRANSPORTATION OFFICE\nDRIVER'S LICENSE\nD14-22-301521\nDELA CRUZ, JUAN SANTOS",
            '1998-05-10'
        );

        $this->assertFalse($result['success']);
        $this->assertTrue($result['id_type_mismatch'] ?? false);
    }

    public function test_id_verification_rejects_mismatched_date_of_birth(): void
    {
        Http::fake([
            'api-us.faceplusplus.com/*' => Http::response(['faces' => [['face_token' => 'fake']]], 200),
        ]);

        $fakeImage = base64_encode(str_repeat('A', 600));

        $result = IdentityVerificationService::verifyAndExtractId(
            $fakeImage,
            'philsys_national_id',
            'Juan',
            'Santos',
            'Dela Cruz',
            "PHILIPPINE IDENTIFICATION CARD\n1234-5678-9012-3456\nDELA CRUZ, JUAN SANTOS\n1995-01-15",
            '1998-05-10'
        );

        $this->assertFalse($result['success']);
        $this->assertFalse($result['dob_match'] ?? true);
    }

    public function test_batch_schedule_transcribes_multiple_candidates_into_consecutive_canonical_slots(): void
    {
        $parish = Parish::factory()->create();
        $staff = User::factory()->create([
            'role' => RoleEnum::PARISH_STAFF,
            'home_parish_id' => $parish->id,
        ]);

        $this->actingAs($staff);

        $response = $this->post('/schedules', [
            'parish_id' => $parish->id,
            'sacrament_type' => 'confirmation',
            'title' => 'Community Confirmation (Kumpil) Batch 1',
            'starts_at' => now()->addDays(5)->setTime(9, 0)->format('Y-m-d H:i:s'),
            'ends_at' => now()->addDays(5)->setTime(11, 0)->format('Y-m-d H:i:s'),
            'is_batch' => true,
            'batch_candidates' => [
                [
                    'candidate_name' => 'Ana Maria Santos',
                    'dob' => '2012-03-10',
                    'father_name' => 'Pedro Santos',
                    'mother_name' => 'Elena Santos',
                    'godparents' => 'Rosa Reyes',
                ],
                [
                    'candidate_name' => 'Marco Luis Reyes',
                    'dob' => '2012-07-22',
                    'father_name' => 'Jose Reyes',
                    'mother_name' => 'Clara Reyes',
                    'godparents' => 'Mario Cruz',
                ],
            ],
        ]);

        $response->assertRedirect(route('schedules.index'));

        $schedule = SacramentSchedule::latest('id')->firstOrFail();
        $this->assertTrue((bool) ($schedule->specific_data['is_batch'] ?? false));
        $this->assertCount(2, $schedule->specific_data['batch_candidates'] ?? []);

        $completeRes = $this->post("/schedules/{$schedule->id}/status", [
            'status' => ScheduleStatusEnum::COMPLETED->value,
            'book_number' => 1,
            'page_number' => 1,
            'entry_number' => 1,
        ]);

        $completeRes->assertRedirect();

        $records = SacramentalRecord::where('originating_parish_id', $parish->id)
            ->where('sacrament_type', 'confirmation')
            ->orderBy('entry_number')
            ->get();

        $this->assertCount(2, $records);
        $this->assertSame(1, $records[0]->entry_number);
        $this->assertSame(2, $records[1]->entry_number);
    }
}
