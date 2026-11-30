<?php

namespace Tests\Feature;

use App\Enums\RoleEnum;
use App\Models\Clergy;
use App\Models\Parish;
use App\Models\ParishionerCertificate;
use App\Models\Person;
use App\Models\SacramentalRecord;
use App\Models\User;
use App\Models\Vicariate;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class GlobalSearchTest extends TestCase
{
    use RefreshDatabase;

    private Parish $parish;

    private Parish $otherParish;

    private User $staff;

    private User $otherStaff;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('local');
        $vicariate = Vicariate::create(['name' => 'Central Vicariate']);
        $this->parish = Parish::create([
            'name' => 'St. Joseph Parish',
            'vicariate_id' => $vicariate->id,
            'is_active' => true,
        ]);
        $this->otherParish = Parish::create([
            'name' => 'St. Mary Parish',
            'vicariate_id' => $vicariate->id,
            'is_active' => true,
        ]);

        $this->staff = $this->createStaff('global_search_staff', $this->parish);
        $this->otherStaff = $this->createStaff('global_search_other_staff', $this->otherParish);
    }

    public function test_staff_can_search_shared_records_and_files_from_other_parishes(): void
    {
        $sharedRecord = $this->createRecord($this->otherParish, 'Shared', true);
        $this->createRecord($this->otherParish, 'Private', false);
        Storage::disk('local')->put('certificates/shared/certificate.pdf', '%PDF-1.4 shared');
        $sharedCertificate = $this->createCertificate('certificates/shared/certificate.pdf', true);
        $this->createCertificate('certificates/private/private.pdf', false);

        $response = $this->actingAs($this->staff)->get('/records/archive');

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Records/Archive')
            ->has('records.data', 1)
            ->where('records.data.0.id', $sharedRecord->id)
            ->has('certificates.data', 1)
            ->where('certificates.data.0.id', $sharedCertificate->id)
            ->missing('certificates.data.0.file_path')
        );

        $this->actingAs($this->staff)
            ->get('/records/archive?category=certificates&parish_id=all&search=Maria')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('records', null)
                ->has('certificates.data', 1)
                ->where('certificates.data.0.id', $sharedCertificate->id)
            );
    }

    public function test_staff_can_share_only_records_from_their_assigned_parish(): void
    {
        $ownRecord = $this->createRecord($this->parish, 'Local', false);
        $foreignRecord = $this->createRecord($this->otherParish, 'Foreign', false);

        $this->actingAs($this->staff)
            ->post("/global-search/share-record/{$ownRecord->id}")
            ->assertRedirect();
        $this->assertDatabaseHas('sacramental_records', [
            'id' => $ownRecord->id,
            'is_shared_globally' => true,
        ]);

        $this->actingAs($this->staff)
            ->post("/global-search/share-record/{$foreignRecord->id}")
            ->assertForbidden();
        $this->assertDatabaseHas('sacramental_records', [
            'id' => $foreignRecord->id,
            'is_shared_globally' => false,
        ]);

        $this->actingAs($this->staff)
            ->post('/global-search/share-multiple-records', ['record_ids' => [$ownRecord->id, $foreignRecord->id]])
            ->assertForbidden();
        $this->assertDatabaseHas('sacramental_records', [
            'id' => $foreignRecord->id,
            'is_shared_globally' => false,
        ]);
    }

    public function test_staff_can_share_multiple_records_from_their_assigned_parish(): void
    {
        $firstRecord = $this->createRecord($this->parish, 'First', false);
        $secondRecord = $this->createRecord($this->parish, 'Second', false);

        $this->actingAs($this->staff)
            ->post('/global-search/share-multiple-records', [
                'record_ids' => [$firstRecord->id, $secondRecord->id],
            ])
            ->assertRedirect();

        foreach ([$firstRecord, $secondRecord] as $record) {
            $this->assertDatabaseHas('sacramental_records', [
                'id' => $record->id,
                'is_shared_globally' => true,
                'shared_by_user_id' => $this->staff->id,
            ]);
        }
    }

    public function test_global_search_filters_shared_records_by_status_clergy_and_date_range(): void
    {
        $clergy = Clergy::create([
            'first_name' => 'John',
            'last_name' => 'Doe',
            'title' => 'father',
        ]);
        $otherClergy = Clergy::create([
            'first_name' => 'Peter',
            'last_name' => 'Smith',
            'title' => 'father',
        ]);
        $matchingRecord = $this->createRecord(
            $this->otherParish,
            'Matching',
            true,
            '2001-06-15',
            'annotated',
            $clergy->id,
        );
        $this->createRecord($this->otherParish, 'Wrong status', true, '2001-07-01', 'registered', $clergy->id);
        $this->createRecord($this->otherParish, 'Wrong clergy', true, '2001-08-01', 'annotated', $otherClergy->id);
        $this->createRecord($this->otherParish, 'Out of range', true, '2002-06-15', 'annotated', $clergy->id);

        $this->actingAs($this->staff)
            ->get('/records/archive?category=records&status=annotated&clergy_id='.$clergy->id.'&date_from=2001-01-01&date_to=2001-12-31')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('records.data.0.id', $matchingRecord->id)
                ->where('records.total', 1)
                ->where('filters.status', 'annotated')
                ->where('filters.clergy_id', (string) $clergy->id)
                ->where('filters.date_from', '2001-01-01')
                ->where('filters.date_to', '2001-12-31')
                ->has('clergy')
            );

        $this->actingAs($this->staff)
            ->get('/records/archive?category=records&date_to=2001-12-31')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('records.total', 3));
    }

    public function test_global_search_filters_records_by_citation_and_record_list_statuses(): void
    {
        $matchingRecord = $this->createRecord(
            $this->otherParish,
            'Matching',
            true,
            '2001-06-15',
            'archived',
            null,
            4,
            6,
            2,
        );
        $this->createRecord($this->otherParish, 'Wrong citation', true, '2001-06-15', 'archived');
        $pendingRecord = $this->createRecord($this->otherParish, 'Pending', true, '2001-06-15', 'pending');

        $this->actingAs($this->staff)
            ->get('/records/archive?category=records&parish_id='.$this->otherParish->id.'&status=archived&book=4&page_number=6&entry=2')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('records.data.0.id', $matchingRecord->id)
                ->where('records.total', 1)
                ->where('filters.book', '4')
                ->where('filters.page_number', '6')
                ->where('filters.entry', '2')
            );

        $this->actingAs($this->staff)
            ->get('/records/archive?category=records&status=pending')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('records.data.0.id', $pendingRecord->id)
                ->where('records.total', 1)
            );
    }

    public function test_global_search_sorts_records_and_preserves_sort_parameters(): void
    {
        $zuluRecord = $this->createRecord($this->otherParish, 'Zulu', true);
        $alphaRecord = $this->createRecord($this->otherParish, 'Alpha', true);

        $this->actingAs($this->staff)
            ->get('/records/archive?category=records&sort_by=name&sort_direction=asc')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('records.data.0.id', $alphaRecord->id)
                ->where('records.data.1.id', $zuluRecord->id)
                ->where('filters.sort_by', 'name')
                ->where('filters.sort_direction', 'asc')
            );
    }

    public function test_legacy_global_search_url_redirects_to_archive_inside_records(): void
    {
        $this->actingAs($this->staff)
            ->get('/global-search?search=Maria')
            ->assertRedirect('/records/archive?search=Maria');
    }

    public function test_staff_can_upload_and_download_shared_certificate_files_across_parishes(): void
    {
        $response = $this->actingAs($this->staff)->post('/global-search/batch-upload', [
            'certificate_files' => [
                UploadedFile::fake()->createWithContent('baptism-certificate.pdf', "%PDF-1.4\ncertificate content"),
            ],
            'parishioner_name' => 'Maria Santos',
            'sacrament_type' => 'baptism',
            'event_date' => '2000-01-02',
        ]);

        $response->assertRedirect();
        $certificate = ParishionerCertificate::firstOrFail();
        Storage::disk('local')->assertExists($certificate->file_path);
        $this->assertTrue($certificate->is_shared_globally);

        $this->actingAs($this->otherStaff)
            ->get("/global-search/certificates/{$certificate->id}/download")
            ->assertDownload('baptism-certificate.pdf');

        $privateCertificate = $this->createCertificate($certificate->file_path, false, $this->parish, $this->staff);
        $this->actingAs($this->otherStaff)
            ->get("/global-search/certificates/{$privateCertificate->id}/download")
            ->assertForbidden();
    }

    public function test_parish_staff_cannot_upload_for_another_parish_or_delete_its_certificate(): void
    {
        $this->actingAs($this->staff)
            ->post('/global-search/batch-upload', [
                'certificate_files' => [
                    UploadedFile::fake()->createWithContent('certificate.pdf', "%PDF-1.4\ncertificate content"),
                ],
                'parishioner_name' => 'Maria Santos',
                'sacrament_type' => 'baptism',
                'parish_id' => $this->otherParish->id,
            ])
            ->assertForbidden();

        Storage::disk('local')->put('certificates/other/private.pdf', '%PDF-1.4 private');
        $certificate = $this->createCertificate('certificates/other/private.pdf', true);

        $this->actingAs($this->staff)
            ->delete("/global-search/certificates/{$certificate->id}")
            ->assertForbidden();
        Storage::disk('local')->assertExists($certificate->file_path);
    }

    private function createStaff(string $username, Parish $parish): User
    {
        return User::create([
            'username' => $username,
            'email' => "{$username}@rcal.ph",
            'role' => RoleEnum::PARISH_STAFF,
            'home_parish_id' => $parish->id,
            'password' => Hash::make('password'),
            'is_active' => true,
            'must_change_password' => false,
        ]);
    }

    private function createRecord(
        Parish $parish,
        string $firstName,
        bool $isShared,
        string $eventDate = '2000-01-02',
        string $status = 'registered',
        ?int $performedByClergyId = null,
        int $bookNumber = 1,
        int $pageNumber = 1,
        ?int $entryNumber = null,
    ): SacramentalRecord {
        $person = Person::create([
            'first_name' => $firstName,
            'last_name' => 'Santos',
            'sex' => 'female',
        ]);

        return SacramentalRecord::create([
            'person_id' => $person->id,
            'sacrament_type' => 'baptism',
            'event_date' => $eventDate,
            'book_number' => $bookNumber,
            'page_number' => $pageNumber,
            'entry_number' => $entryNumber ?? $person->id,
            'originating_parish_id' => $parish->id,
            'status' => $status,
            'performed_by_clergy_id' => $performedByClergyId,
            'is_shared_globally' => $isShared,
            'shared_at' => $isShared ? now() : null,
            'shared_by_user_id' => $isShared ? $this->otherStaff->id : null,
        ]);
    }

    private function createCertificate(
        string $path,
        bool $isShared,
        ?Parish $parish = null,
        ?User $uploader = null
    ): ParishionerCertificate {
        return ParishionerCertificate::create([
            'parish_id' => ($parish ?? $this->otherParish)->id,
            'uploaded_by_user_id' => ($uploader ?? $this->otherStaff)->id,
            'parishioner_name' => 'Maria Santos',
            'sacrament_type' => 'baptism',
            'file_path' => $path,
            'file_name' => basename($path),
            'file_size' => 128,
            'mime_type' => 'application/pdf',
            'is_shared_globally' => $isShared,
        ]);
    }
}
