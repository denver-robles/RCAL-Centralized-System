<?php

namespace Tests\Feature;

use App\Enums\RoleEnum;
use App\Models\DocumentRequest;
use App\Models\Parish;
use App\Models\SacramentSchedule;
use App\Models\User;
use App\Models\Vicariate;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ParishionerPortalValidationTest extends TestCase
{
    protected Parish $parish;

    protected User $parishioner;

    protected User $parishStaff;

    protected function setUp(): void
    {
        parent::setUp();

        $vicariate = Vicariate::create(['name' => 'Portal Validation Vicariate']);
        $this->parish = Parish::create([
            'name' => 'St. Joseph Parish',
            'vicariate_id' => $vicariate->id,
            'is_active' => true,
        ]);

        $this->parishioner = User::create([
            'username' => 'portal_validation_user',
            'email' => 'portal.validation@example.com',
            'role' => RoleEnum::PARISHIONER,
            'home_parish_id' => $this->parish->id,
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);

        $this->parishStaff = User::create([
            'username' => 'portal_validation_staff',
            'email' => 'portal.validation.staff@example.com',
            'role' => RoleEnum::PARISH_STAFF,
            'home_parish_id' => $this->parish->id,
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);
    }

    public function test_certificate_request_requires_and_persists_both_parent_names_for_staff_review(): void
    {
        $payload = $this->documentRequestPayload();
        unset($payload['father_name'], $payload['mother_name']);

        $this->actingAs($this->parishioner)
            ->post('/portal/requests', $payload)
            ->assertSessionHasErrors(['father_name', 'mother_name']);

        $this->assertDatabaseCount('document_requests', 0);

        $payload = $this->documentRequestPayload();
        $this->actingAs($this->parishioner)
            ->post('/portal/requests', $payload)
            ->assertRedirect('/portal/dashboard');

        $documentRequest = DocumentRequest::query()->firstOrFail();
        $this->assertSame('Juan O’Connor-Santos', $documentRequest->father_name);
        $this->assertSame('Maria Dela Cruz', $documentRequest->mother_name);
        $this->assertSame('2015-08-20', $documentRequest->date_of_sacrament->toDateString());

        $this->actingAs($this->parishStaff)
            ->get('/certificates')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Certificates/Index')
                ->where('documentRequests.data.0.father_name', 'Juan O’Connor-Santos')
                ->where('documentRequests.data.0.mother_name', 'Maria Dela Cruz')
            );
    }

    public function test_church_document_claim_rejects_numeric_names_future_birthdays_and_numeric_places(): void
    {
        $payload = $this->documentRequestPayload();

        foreach (['name_on_record', 'father_name', 'mother_name'] as $nameField) {
            $this->actingAs($this->parishioner)
                ->post('/portal/requests', array_replace($payload, [$nameField => '123456']))
                ->assertSessionHasErrors($nameField);
        }

        $this->actingAs($this->parishioner)
            ->post('/portal/requests', array_replace($payload, ['date_of_birth' => now()->addDay()->toDateString()]))
            ->assertSessionHasErrors('date_of_birth');

        $this->actingAs($this->parishioner)
            ->post('/portal/requests', array_replace($payload, ['place_of_sacrament' => '987654']))
            ->assertSessionHasErrors('place_of_sacrament');

        $this->assertDatabaseCount('document_requests', 0);
    }

    public function test_sacrament_booking_rejects_invalid_birth_names_places_addresses_and_contacts(): void
    {
        $invalidCases = [
            [
                'field' => 'specific_data.dob',
                'overrides' => ['specific_data' => ['dob' => now()->addDay()->toDateString()]],
            ],
            [
                'field' => 'specific_data.child_name',
                'overrides' => ['specific_data' => ['child_name' => '123456']],
            ],
            [
                'field' => 'specific_data.place_of_birth',
                'overrides' => ['specific_data' => ['place_of_birth' => '987654']],
            ],
            [
                'field' => 'requester_address',
                'overrides' => ['requester_address' => '123456'],
            ],
            [
                'field' => 'requester_contact',
                'overrides' => ['requester_contact' => 'abc-123'],
            ],
            [
                'field' => 'requester_contact',
                'overrides' => ['requester_contact' => '00000000000'],
            ],
            [
                'field' => 'requester_contact',
                'overrides' => ['requester_contact' => '09111111111'],
            ],
            [
                'field' => 'requester_contact',
                'overrides' => ['requester_contact' => '12345678901'],
            ],
            [
                'field' => 'requester_contact',
                'overrides' => ['requester_contact' => '08171234567'],
            ],
            [
                'field' => 'requester_contact',
                'overrides' => ['requester_contact' => '09001234567'],
            ],
            [
                'field' => 'requester_contact',
                'overrides' => ['requester_contact' => '0917123456'],
            ],
            [
                'field' => 'requester_contact',
                'overrides' => ['requester_contact' => '091712345678'],
            ],
            [
                'field' => 'requester_contact',
                'overrides' => ['requester_contact' => '09-171234567'],
            ],
            [
                'field' => 'specific_data.informant_contact',
                'overrides' => ['specific_data' => ['informant_contact' => 'abc1234567']],
            ],
            [
                'field' => 'specific_data.onsite_contact_number',
                'overrides' => ['specific_data' => ['onsite_contact_number' => '00000000000']],
            ],
        ];

        foreach ($invalidCases as $invalidCase) {
            $payload = array_replace_recursive($this->scheduleRequestPayload(), $invalidCase['overrides']);

            $this->actingAs($this->parishioner)
                ->post('/portal/schedule-requests', $payload)
                ->assertSessionHasErrors($invalidCase['field']);
        }

        $this->assertDatabaseCount('sacrament_schedules', 0);
    }

    public function test_valid_sacrament_booking_normalizes_supported_philippine_mobile_formats(): void
    {
        $formats = [
            ['input' => ' 09171234567 ', 'expected' => '+639171234567'],
            ['input' => '+639228887766', 'expected' => '+639228887766'],
            ['input' => '639991122334', 'expected' => '+639991122334'],
            ['input' => '09051234567', 'expected' => '+639051234567'],
        ];

        foreach ($formats as $format) {
            $payload = $this->scheduleRequestPayload();
            $payload['requester_name'] = 'Maria O’Connor-Santos Jr.';
            $payload['requester_contact'] = $format['input'];
            $payload['requester_address'] = 'Unit 12, 45 St. Peter’s Street, Lipa City';
            $payload['specific_data']['child_name'] = 'Ana O’Connor-Santos Jr.';
            $payload['specific_data']['place_of_birth'] = 'St. Mary Hospital, Lipa City';
            $payload['specific_data']['father_name'] = 'Jose Dela Cruz';
            $payload['specific_data']['mother_name'] = 'Maria O’Connor';
            $payload['specific_data']['informant_contact'] = '639171234567';
            $payload['specific_data']['onsite_contact_number'] = '09181234567';

            $this->actingAs($this->parishioner)
                ->post('/portal/schedule-requests', $payload)
                ->assertRedirect('/portal/dashboard');
        }

        $schedules = SacramentSchedule::query()->oldest('id')->get();
        $this->assertCount(count($formats), $schedules);
        $this->assertSame(array_column($formats, 'expected'), $schedules->pluck('requester_contact')->all());
        foreach ($schedules as $schedule) {
            $this->assertSame('+639171234567', $schedule->specific_data['informant_contact']);
            $this->assertSame('+639181234567', $schedule->specific_data['onsite_contact_number']);
        }

        $schedule = SacramentSchedule::query()->oldest('id')->firstOrFail();
        $this->assertSame('Unit 12, 45 St. Peter’s Street, Lipa City', $schedule->requester_address);
        $this->assertSame('Ana O’Connor-Santos Jr.', $schedule->specific_data['child_name']);
    }

    /**
     * @return array<string, mixed>
     */
    private function documentRequestPayload(): array
    {
        return [
            'targeted_parish_id' => $this->parish->id,
            'sacrament_type' => 'baptism',
            'name_on_record' => 'Ana O’Connor-Santos Jr.',
            'date_of_birth' => '2005-04-12',
            'father_name' => 'Juan O’Connor-Santos',
            'mother_name' => 'Maria Dela Cruz',
            'date_of_sacrament' => '2015-08-20',
            'place_of_sacrament' => 'St. Joseph Parish, Lipa City',
            'parents_or_spouse' => '',
            'relationship_to_owner' => 'Self',
            'purpose' => 'Personal Copy & Documentation',
            'consent_given' => true,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function scheduleRequestPayload(): array
    {
        return [
            'requester_name' => 'Maria Dela Cruz',
            'requester_contact' => '09171234567',
            'requester_email' => 'maria@example.com',
            'requester_relationship' => 'Parent',
            'requester_address' => 'Barangay 1, Lipa City',
            'parish_id' => $this->parish->id,
            'sacrament_type' => 'baptism',
            'starts_at' => now()->addDays(7)->setTime(10, 0)->format('Y-m-d H:i:s'),
            'specific_data' => [
                'child_name' => 'Ana Dela Cruz',
                'dob' => now()->subYears(10)->toDateString(),
                'place_of_birth' => 'Lipa City Hospital',
                'father_name' => 'Juan Dela Cruz',
                'mother_name' => 'Maria Santos',
            ],
        ];
    }
}
