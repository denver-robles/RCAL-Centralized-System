<?php

namespace Tests\Feature;

use App\Enums\ClergyTitleEnum;
use App\Enums\RoleEnum;
use App\Models\Clergy;
use App\Models\Parish;
use App\Models\SacramentalRecord;
use App\Models\User;
use App\Models\Vicariate;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class RecordsBatchAndBookViewTest extends TestCase
{
    protected Parish $parish;

    protected User $staff;

    protected Clergy $clergy;

    protected function setUp(): void
    {
        parent::setUp();

        $vicariate = Vicariate::create(['name' => 'Central Vicariate']);
        $this->parish = Parish::create([
            'name' => 'San Sebastian Cathedral',
            'city_municipality' => 'Lipa City',
            'vicariate_id' => $vicariate->id,
            'is_active' => true,
        ]);

        $this->staff = User::create([
            'username' => 'parish_scribe_batch',
            'email' => 'batchscribe@rcal.ph',
            'role' => RoleEnum::PARISH_STAFF,
            'home_parish_id' => $this->parish->id,
            'password' => Hash::make('password'),
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->clergy = Clergy::create([
            'first_name' => 'Jose',
            'last_name' => 'Mendoza',
            'title' => ClergyTitleEnum::FATHER,
            'sex' => 'male',
            'status' => 'active',
            'is_active' => true,
        ]);
    }

    public function test_staff_can_view_batch_create_page(): void
    {
        $response = $this->actingAs($this->staff)->get('/records/batch-create');

        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page
            ->component('Records/BatchCreate')
            ->has('parishes')
            ->has('clergy')
        );
    }

    public function test_batch_store_inscribes_multiple_records_with_same_date_and_time(): void
    {
        $payload = [
            'originating_parish_id' => $this->parish->id,
            'sacrament_type' => 'baptism',
            'event_date' => '2026-11-22',
            'event_time' => '09:30',
            'book_number' => 5,
            'performed_by_clergy_id' => $this->clergy->id,
            'place_of_event' => 'Main Sanctuary',
            'entries' => [
                [
                    'page_number' => 1,
                    'entry_number' => 1,
                    'first_name' => 'Mateo',
                    'last_name' => 'Reyes',
                    'sex' => 'male',
                    'father_name' => 'Carlos Reyes',
                    'mother_name' => 'Ana Santos',
                    'godparents' => 'Pedro Cruz',
                ],
                [
                    'page_number' => 1,
                    'entry_number' => 2,
                    'first_name' => 'Sofia',
                    'last_name' => 'Garcia',
                    'sex' => 'female',
                    'father_name' => 'Miguel Garcia',
                    'mother_name' => 'Elena Torres',
                    'godparents' => 'Maria Clara',
                ],
            ],
        ];

        $response = $this->actingAs($this->staff)->post('/records/batch', $payload);

        $response->assertRedirect();
        $this->assertDatabaseCount('sacramental_records', 2);

        $records = SacramentalRecord::orderBy('entry_number')->get();
        $this->assertEquals('2026-11-22', $records[0]->event_date->format('Y-m-d'));
        $this->assertEquals('2026-11-22', $records[1]->event_date->format('Y-m-d'));
        $this->assertStringContainsString('[Ceremony Time: 09:30]', (string) $records[0]->register_notes);
        $this->assertStringContainsString('[Ceremony Time: 09:30]', (string) $records[1]->register_notes);
    }

    public function test_book_view_renders_marriage_and_death_registers(): void
    {
        // Create marriage and death entries via batchStore or directly
        $this->actingAs($this->staff)->post('/records/batch', [
            'originating_parish_id' => $this->parish->id,
            'sacrament_type' => 'marriage',
            'event_date' => '2026-10-15',
            'book_number' => 3,
            'performed_by_clergy_id' => $this->clergy->id,
            'entries' => [
                [
                    'page_number' => 1,
                    'entry_number' => 1,
                    'first_name' => 'Gabriel',
                    'last_name' => 'Mendoza',
                    'sex' => 'male',
                    'spouse_first_name' => 'Teresa',
                    'spouse_last_name' => 'Villanueva',
                    'witnesses' => 'Atty. Marco Bautista',
                ],
            ],
        ]);

        $this->actingAs($this->staff)->post('/records/batch', [
            'originating_parish_id' => $this->parish->id,
            'sacrament_type' => 'death',
            'event_date' => '2026-10-20',
            'book_number' => 2,
            'performed_by_clergy_id' => $this->clergy->id,
            'entries' => [
                [
                    'page_number' => 1,
                    'entry_number' => 1,
                    'first_name' => 'Andres',
                    'last_name' => 'Castillo',
                    'sex' => 'male',
                    'date_of_death' => '2026-10-18',
                ],
            ],
        ]);

        $marriageRes = $this->actingAs($this->staff)->get('/records/book-view?sacrament_type=marriage&book=3&page=1');
        $marriageRes->assertStatus(200);
        $marriageRes->assertInertia(fn ($page) => $page
            ->component('Records/BookView')
            ->where('sacramentType', 'marriage')
            ->has('records', 1)
        );

        $deathRes = $this->actingAs($this->staff)->get('/records/book-view?sacrament_type=death&book=2&page=1');
        $deathRes->assertStatus(200);
        $deathRes->assertInertia(fn ($page) => $page
            ->component('Records/BookView')
            ->where('sacramentType', 'death')
            ->has('records', 1)
        );
    }

    public function test_batch_upload_accepts_csv_and_inscribes_records(): void
    {
        $csvContent = implode("\n", [
            'sacrament_type,book_number,page_number,entry_number,event_date,first_name,last_name,sex,father_name,mother_name',
            'baptism,10,1,1,2026-11-10,Lucas,Navarro,male,Roberto Navarro,Clara Ramos',
            'death,10,1,2,2026-11-11,Helena,Cruz,female,Antonio Cruz,Marta Diaz',
        ]);

        $file = UploadedFile::fake()->createWithContent('batch_upload.csv', $csvContent);

        $response = $this->actingAs($this->staff)->postJson('/records/batch-upload', [
            'file' => $file,
            'originating_parish_id' => $this->parish->id,
        ]);

        $response->assertStatus(200);
        $response->assertJson([
            'success' => true,
            'count' => 2,
        ]);

        $this->assertDatabaseCount('sacramental_records', 2);
    }

    public function test_global_search_matches_parent_and_clergy_and_spouse_names(): void
    {
        $this->actingAs($this->staff)->post('/records/batch', [
            'originating_parish_id' => $this->parish->id,
            'sacrament_type' => 'marriage',
            'event_date' => '2026-11-01',
            'book_number' => 7,
            'performed_by_clergy_id' => $this->clergy->id,
            'entries' => [
                [
                    'page_number' => 1,
                    'entry_number' => 1,
                    'first_name' => 'Daniel',
                    'last_name' => 'Aquino',
                    'sex' => 'male',
                    'father_name' => 'Fernando Aquino',
                    'spouse_first_name' => 'Beatriz',
                    'spouse_last_name' => 'Salazar',
                ],
            ],
        ]);

        // Search by spouse last name
        $resSpouse = $this->actingAs($this->staff)->get('/records?search=Salazar');
        $resSpouse->assertStatus(200);
        $resSpouse->assertInertia(fn ($page) => $page
            ->component('Records/Index')
            ->where('records.total', 1)
        );

        // Search by father name
        $resParent = $this->actingAs($this->staff)->get('/records?search=Fernando');
        $resParent->assertStatus(200);
        $resParent->assertInertia(fn ($page) => $page
            ->component('Records/Index')
            ->where('records.total', 1)
        );

        // Search by officiating clergy
        $resClergy = $this->actingAs($this->staff)->get('/records?search=Mendoza');
        $resClergy->assertStatus(200);
        $resClergy->assertInertia(fn ($page) => $page
            ->component('Records/Index')
            ->where('records.total', 1)
        );
    }
}
