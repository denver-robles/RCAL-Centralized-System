<?php

namespace Tests\Feature;

use App\Enums\RoleEnum;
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

    private function createRecord(Parish $parish, string $firstName, bool $isShared): SacramentalRecord
    {
        $person = Person::create([
            'first_name' => $firstName,
            'last_name' => 'Santos',
            'sex' => 'female',
        ]);

        return SacramentalRecord::create([
            'person_id' => $person->id,
            'sacrament_type' => 'baptism',
            'event_date' => '2000-01-02',
            'book_number' => 1,
            'page_number' => 1,
            'entry_number' => $person->id,
            'originating_parish_id' => $parish->id,
            'status' => 'registered',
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
