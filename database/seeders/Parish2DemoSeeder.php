<?php

namespace Database\Seeders;

use App\Enums\DocumentRequestStatusEnum;
use App\Enums\LegitimacyStatusEnum;
use App\Enums\RequestStatusEnum;
use App\Enums\SacramentTypeEnum;
use App\Enums\ScheduleStatusEnum;
use App\Enums\ScheduleTypeEnum;
use App\Models\CertificateRequest;
use App\Models\ChartOfAccount;
use App\Models\Clergy;
use App\Models\DocumentRequest;
use App\Models\Parish;
use App\Models\Person;
use App\Models\SacramentalRecord;
use App\Models\SacramentSchedule;
use App\Models\Transaction;
use App\Models\TransactionLine;
use App\Models\User;
use App\Models\Venue;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class Parish2DemoSeeder extends Seeder
{
    /**
     * Seed realistic demo data scoped to the parish2 account (Our Lady of the Assumption Parish):
     * - Canonical records (5)
     * - Sacrament appointment requests & schedules (5)
     * - Certificate requests (5)
     * - Official Receipts (OR) and Cash Vouchers (CV)
     */
    public function run(): void
    {
        $parish2User = User::query()->where('username', 'parish2')->first();

        $parish = $parish2User?->homeParish
            ?? Parish::query()->where('name', 'Our Lady of the Assumption Parish')->first();

        if (! $parish) {
            $this->command?->warn('Parish2DemoSeeder skipped: Our Lady of the Assumption Parish not found. Run DatabaseSeeder first.');

            return;
        }

        $parishionerUser = User::query()->where('username', 'juan@example.ph')->first();
        $encoderId = $parish2User?->id ?? User::query()->value('id');

        $clergy = Clergy::query()
            ->where('is_active', true)
            ->whereHas('assignments', fn ($q) => $q->where('parish_id', $parish->id))
            ->first()
            ?? Clergy::query()->where('is_active', true)->first();

        $venue = Venue::firstOrCreate(
            [
                'parish_id' => $parish->id,
                'name' => 'Main Parish Church',
            ],
            [
                'capacity' => 350,
                'description' => 'Primary sanctuary of Our Lady of the Assumption Parish',
                'is_active' => true,
            ]
        );

        DB::transaction(function () use ($parish, $parish2User, $parishionerUser, $encoderId, $clergy, $venue): void {
            $records = $this->seedCanonicalRecords($parish, $clergy);
            $this->seedSacramentSchedules($parish, $venue, $clergy, $parish2User, $parishionerUser);
            $certificateRequests = $this->seedCertificateRequests($records, $parish2User, $parishionerUser);
            $this->seedDocumentRequests($parish, $records, $certificateRequests, $parishionerUser);
            $this->seedTransactions($parish, $encoderId);
        });

        $this->command?->info("Seeded Parish2 demo data for {$parish->name} (parish_id={$parish->id}).");
    }

    /**
     * @return array<int, SacramentalRecord>
     */
    protected function seedCanonicalRecords(Parish $parish, ?Clergy $clergy): array
    {
        $city = $parish->city_municipality ?? 'Lipa City';

        $resolvePerson = function (array $attributes): Person {
            return Person::firstOrCreate(
                [
                    'first_name' => $attributes['first_name'],
                    'last_name' => $attributes['last_name'],
                    'date_of_birth' => $attributes['date_of_birth'],
                ],
                $attributes
            );
        };

        $mateo = $resolvePerson([
            'first_name' => 'Mateo',
            'middle_name' => 'Santos',
            'last_name' => 'Villanueva',
            'sex' => 'male',
            'date_of_birth' => '2025-03-14',
            'place_of_birth' => $city,
            'father_name' => 'Ramon Villanueva',
            'mother_name' => 'Teresa Santos',
        ]);

        $clarisse = $resolvePerson([
            'first_name' => 'Clarisse',
            'middle_name' => 'Reyes',
            'last_name' => 'Mendoza',
            'sex' => 'female',
            'date_of_birth' => '2018-09-22',
            'place_of_birth' => $city,
            'father_name' => 'Eduardo Mendoza',
            'mother_name' => 'Lourdes Reyes',
        ]);

        $miguelito = $resolvePerson([
            'first_name' => 'Miguelito',
            'middle_name' => 'Cruz',
            'last_name' => 'Bautista',
            'sex' => 'male',
            'date_of_birth' => '2010-05-08',
            'place_of_birth' => $city,
            'father_name' => 'Fernando Bautista',
            'mother_name' => 'Marites Cruz',
        ]);

        $carlo = $resolvePerson([
            'first_name' => 'Carlo',
            'middle_name' => 'Diaz',
            'last_name' => 'Reyes',
            'sex' => 'male',
            'date_of_birth' => '1997-11-19',
            'place_of_birth' => $city,
            'father_name' => 'Arturo Reyes',
            'mother_name' => 'Nelia Diaz',
        ]);

        $bianca = $resolvePerson([
            'first_name' => 'Bianca',
            'middle_name' => 'Flores',
            'last_name' => 'Ocampo',
            'sex' => 'female',
            'date_of_birth' => '1998-07-04',
            'place_of_birth' => $city,
            'father_name' => 'Danilo Ocampo',
            'mother_name' => 'Corazon Flores',
        ]);

        $remedios = $resolvePerson([
            'first_name' => 'Remedios',
            'middle_name' => 'Soriano',
            'last_name' => 'Castillo',
            'sex' => 'female',
            'date_of_birth' => '1948-01-27',
            'date_of_death' => '2026-10-12',
            'place_of_birth' => $city,
            'father_name' => 'Vicente Soriano',
            'mother_name' => 'Consuelo Ramos',
        ]);

        $definitions = [
            [
                'person_id' => $mateo->id,
                'spouse_person_id' => null,
                'sacrament_type' => SacramentTypeEnum::BAPTISM,
                'event_date' => '2025-06-15',
                'book_number' => 12,
                'page_number' => 1,
                'entry_number' => 1,
                'legitimacy' => LegitimacyStatusEnum::LEGITIMATE,
                'godparents' => 'Mark Anthony Mercado (Ninong), Angela Rose Dizon (Ninang)',
                'witnesses' => null,
                'register_notes' => 'Infant baptism celebrated during Sunday morning communal rite.',
                'book_data' => [
                    'no' => 1,
                    'residence' => "Brgy. Poblacion, {$city}",
                    'stipend_pesos' => '800',
                    'stipend_cts' => '00',
                ],
            ],
            [
                'person_id' => $clarisse->id,
                'spouse_person_id' => null,
                'sacrament_type' => SacramentTypeEnum::BAPTISM,
                'event_date' => '2019-02-10',
                'book_number' => 12,
                'page_number' => 1,
                'entry_number' => 2,
                'legitimacy' => LegitimacyStatusEnum::LEGITIMATE,
                'godparents' => 'Jerome Villanueva (Ninong), Patricia Gomez (Ninang)',
                'witnesses' => null,
                'register_notes' => 'Child baptismal entry verified against physical register.',
                'book_data' => [
                    'no' => 2,
                    'residence' => "Brgy. Marawoy, {$city}",
                    'stipend_pesos' => '800',
                    'stipend_cts' => '00',
                ],
            ],
            [
                'person_id' => $miguelito->id,
                'spouse_person_id' => null,
                'sacrament_type' => SacramentTypeEnum::CONFIRMATION,
                'event_date' => '2024-05-18',
                'book_number' => 12,
                'page_number' => 1,
                'entry_number' => 1,
                'legitimacy' => LegitimacyStatusEnum::LEGITIMATE,
                'godparents' => 'Enrique Navarro (Sponsor)',
                'witnesses' => null,
                'register_notes' => 'Confirmed during annual parish confirmation liturgy.',
                'book_data' => [
                    'no' => 1,
                    'residence' => "Brgy. Sabang, {$city}",
                    'stipend_pesos' => '800',
                    'stipend_cts' => '00',
                ],
            ],
            [
                'person_id' => $carlo->id,
                'spouse_person_id' => $bianca->id,
                'sacrament_type' => SacramentTypeEnum::MARRIAGE,
                'event_date' => '2026-04-25',
                'book_number' => 12,
                'page_number' => 1,
                'entry_number' => 1,
                'legitimacy' => LegitimacyStatusEnum::LEGITIMATE,
                'godparents' => null,
                'witnesses' => 'Atty. Jose Mari Panganiban, Dra. Rosario Aquino',
                'register_notes' => 'Canonical marriage celebrated after completion of marriage banns.',
                'book_data' => [
                    'no' => 1,
                    'marriage_license_no' => 'ML-2026-04118',
                    'stipend_pesos' => '7210',
                    'stipend_cts' => '00',
                ],
            ],
            [
                'person_id' => $remedios->id,
                'spouse_person_id' => null,
                'sacrament_type' => SacramentTypeEnum::DEATH,
                'event_date' => '2026-10-15',
                'book_number' => 12,
                'page_number' => 1,
                'entry_number' => 1,
                'legitimacy' => LegitimacyStatusEnum::LEGITIMATE,
                'godparents' => null,
                'witnesses' => 'Lorna Castillo-Perez (Daughter)',
                'register_notes' => 'Funeral Mass celebrated; interred at Lipa Catholic Cemetery.',
                'book_data' => [
                    'no' => 1,
                    'cause_of_death' => 'Natural Causes',
                    'cemetery' => 'Lipa Catholic Cemetery',
                ],
            ],
        ];

        $records = [];
        foreach ($definitions as $item) {
            $records[] = SacramentalRecord::firstOrCreate(
                [
                    'originating_parish_id' => $parish->id,
                    'sacrament_type' => $item['sacrament_type']->value,
                    'book_number' => $item['book_number'],
                    'page_number' => $item['page_number'],
                    'entry_number' => $item['entry_number'],
                ],
                [
                    'person_id' => $item['person_id'],
                    'spouse_person_id' => $item['spouse_person_id'],
                    'event_date' => $item['event_date'],
                    'performed_by_clergy_id' => $clergy?->id,
                    'legitimacy' => $item['legitimacy'],
                    'godparents' => $item['godparents'],
                    'witnesses' => $item['witnesses'],
                    'place_of_event' => $parish->name,
                    'register_notes' => $item['register_notes'],
                    'book_data' => $item['book_data'],
                    'status' => 'registered',
                ]
            );
        }

        return $records;
    }

    protected function seedSacramentSchedules(
        Parish $parish,
        Venue $venue,
        ?Clergy $clergy,
        ?User $parish2User,
        ?User $parishionerUser
    ): void {
        $now = Carbon::now();

        $schedules = [
            [
                'title' => 'Infant Baptism Request — Baby Noah Luis Navarro',
                'sacrament_type' => ScheduleTypeEnum::BAPTISM,
                'status' => ScheduleStatusEnum::REQUESTED,
                'starts_at' => $now->copy()->addDays(12)->setTime(10, 0),
                'ends_at' => $now->copy()->addDays(12)->setTime(11, 0),
                'requester_name' => 'Grace Navarro',
                'requester_contact' => '0917-555-0142',
                'requester_email' => 'grace.navarro@example.ph',
                'requester_relationship' => 'Mother',
                'requester_address' => 'Brgy. Balintawak, Lipa City',
                'expected_attendees' => 30,
                'payment_method' => 'cash',
                'payment_status' => 'unpaid',
                'payment_amount' => null,
                'payment_reference' => null,
                'paid_at' => null,
                'payment_recorded_by' => null,
                'specific_data' => [
                    'baptism_type' => 'regular',
                    'child_name' => 'Noah Luis Navarro',
                    'father_name' => 'Kevin Navarro',
                    'mother_name' => 'Grace Navarro',
                    'godfather_name' => 'Daniel Mendoza',
                    'godmother_name' => 'Camille Reyes',
                    'donation_amount' => 800,
                ],
                'document_checklist' => [
                    'birth_certificate' => true,
                    'marriage_contract_parents' => true,
                    'pre_baptism_seminar' => false,
                ],
                'notes' => 'Pending parish secretary review of seminar schedule.',
            ],
            [
                'title' => 'Nuptial Mass — Paolo Mendoza & Katrina Aquino',
                'sacrament_type' => ScheduleTypeEnum::WEDDING,
                'status' => ScheduleStatusEnum::PROCESSING,
                'starts_at' => $now->copy()->addDays(28)->setTime(14, 0),
                'ends_at' => $now->copy()->addDays(28)->setTime(15, 30),
                'requester_name' => 'Paolo Mendoza',
                'requester_contact' => '0918-555-0198',
                'requester_email' => 'paolo.mendoza@example.ph',
                'requester_relationship' => 'Groom',
                'requester_address' => 'Brgy. Tambo, Lipa City',
                'expected_attendees' => 120,
                'payment_method' => 'cash',
                'payment_status' => 'unpaid',
                'payment_amount' => null,
                'payment_reference' => null,
                'paid_at' => null,
                'payment_recorded_by' => null,
                'specific_data' => [
                    'groom_name' => 'Paolo Mendoza',
                    'bride_name' => 'Katrina Aquino',
                    'witnesses' => 'Ricardo Mendoza, Elena Aquino',
                    'donation_amount' => 7210,
                ],
                'document_checklist' => [
                    'baptismal_certificates_for_marriage' => true,
                    'confirmation_certificates' => true,
                    'cenomar' => true,
                    'marriage_banns' => false,
                    'pre_cana_seminar' => true,
                ],
                'notes' => 'Marriage banns posted for 2nd Sunday; awaiting final banns clearance.',
            ],
            [
                'title' => 'Individual Confirmation — Sophia Mae Panganiban',
                'sacrament_type' => ScheduleTypeEnum::CONFIRMATION,
                'status' => ScheduleStatusEnum::SCHEDULED,
                'starts_at' => $now->copy()->addDays(9)->setTime(9, 0),
                'ends_at' => $now->copy()->addDays(9)->setTime(10, 0),
                'requester_name' => 'Marissa Panganiban',
                'requester_contact' => '0919-555-0165',
                'requester_email' => 'marissa.panganiban@example.ph',
                'requester_relationship' => 'Mother',
                'requester_address' => 'Brgy. Sabang, Lipa City',
                'expected_attendees' => 15,
                'payment_method' => 'cash',
                'payment_status' => 'paid',
                'payment_amount' => 800.00,
                'payment_reference' => 'OR-P2-2026-0001',
                'paid_at' => $now->copy()->subDays(2)->toDateString(),
                'payment_recorded_by' => $parish2User?->id,
                'specific_data' => [
                    'candidate_name' => 'Sophia Mae Panganiban',
                    'godparent_name' => 'Lucia Bautista',
                    'donation_amount' => 800,
                ],
                'document_checklist' => [
                    'baptismal_certificate' => true,
                    'catechesis_clearance' => true,
                ],
                'notes' => 'Stole fee settled at parish office.',
            ],
            [
                'title' => 'Thanksgiving Sponsored Mass — Dela Cruz Family',
                'sacrament_type' => ScheduleTypeEnum::SPONSORED_MASS,
                'status' => ScheduleStatusEnum::CONFIRMED,
                'starts_at' => $now->copy()->addDays(3)->setTime(8, 0),
                'ends_at' => $now->copy()->addDays(3)->setTime(9, 0),
                'requester_name' => 'Juan Dela Cruz',
                'requester_contact' => '0920-555-0111',
                'requester_email' => 'juan@example.ph',
                'requester_relationship' => 'Sponsor',
                'requester_address' => 'Brgy. Poblacion, Lipa City',
                'expected_attendees' => 60,
                'payment_method' => 'cash',
                'payment_status' => 'paid',
                'payment_amount' => 1000.00,
                'payment_reference' => 'OR-P2-2026-0002',
                'paid_at' => $now->copy()->subDay()->toDateString(),
                'payment_recorded_by' => $parish2User?->id,
                'specific_data' => [
                    'intention' => '50th Wedding Anniversary Thanksgiving',
                    'donation_amount' => 1000,
                ],
                'document_checklist' => [],
                'notes' => 'Choir and liturgical readers confirmed.',
            ],
            [
                'title' => 'Requiem Mass — Late Roberto Evangelista',
                'sacrament_type' => ScheduleTypeEnum::FUNERAL,
                'status' => ScheduleStatusEnum::COMPLETED,
                'starts_at' => $now->copy()->subDays(4)->setTime(10, 0),
                'ends_at' => $now->copy()->subDays(4)->setTime(11, 0),
                'requester_name' => 'Celia Evangelista',
                'requester_contact' => '0917-555-0188',
                'requester_email' => 'celia.evangelista@example.ph',
                'requester_relationship' => 'Spouse',
                'requester_address' => 'Brgy. Mataas na Lupa, Lipa City',
                'expected_attendees' => 80,
                'payment_method' => 'cash',
                'payment_status' => 'paid',
                'payment_amount' => 1000.00,
                'payment_reference' => 'OR-P2-2026-0004',
                'paid_at' => $now->copy()->subDays(5)->toDateString(),
                'payment_recorded_by' => $parish2User?->id,
                'specific_data' => [
                    'deceased_name' => 'Roberto Evangelista',
                    'donation_amount' => 1000,
                ],
                'document_checklist' => [
                    'death_certificate' => true,
                ],
                'notes' => 'Funeral liturgy completed; ready for canonical death register entry.',
            ],
        ];

        foreach ($schedules as $item) {
            SacramentSchedule::firstOrCreate(
                [
                    'parish_id' => $parish->id,
                    'title' => $item['title'],
                ],
                [
                    'venue_id' => $venue->id,
                    'presiding_clergy_id' => $clergy?->id,
                    'requested_clergy_id' => $clergy?->id,
                    'requester_user_id' => $parishionerUser?->id,
                    'sacrament_type' => $item['sacrament_type'],
                    'starts_at' => $item['starts_at'],
                    'ends_at' => $item['ends_at'],
                    'status' => $item['status'],
                    'requester_name' => $item['requester_name'],
                    'requester_contact' => $item['requester_contact'],
                    'requester_email' => $item['requester_email'],
                    'requester_relationship' => $item['requester_relationship'],
                    'requester_address' => $item['requester_address'],
                    'expected_attendees' => $item['expected_attendees'],
                    'payment_method' => $item['payment_method'],
                    'payment_status' => $item['payment_status'],
                    'payment_amount' => $item['payment_amount'],
                    'payment_reference' => $item['payment_reference'],
                    'paid_at' => $item['paid_at'],
                    'payment_recorded_by' => $item['payment_recorded_by'],
                    'specific_data' => $item['specific_data'],
                    'document_checklist' => $item['document_checklist'],
                    'notes' => $item['notes'],
                ]
            );
        }
    }

    /**
     * @param  array<int, SacramentalRecord>  $records
     * @return array<int, CertificateRequest>
     */
    protected function seedCertificateRequests(
        array $records,
        ?User $parish2User,
        ?User $parishionerUser
    ): array {
        if (count($records) < 5) {
            return [];
        }

        $now = Carbon::now();

        $requests = [
            [
                'certificate_number' => 'CERT-P2-2026-0001',
                'record_id' => $records[0]->id,
                'requester_name' => 'Teresa Santos-Villanueva',
                'requester_contact' => '0917-555-0201',
                'purpose' => 'Pre-School Enrollment Requirement',
                'status' => RequestStatusEnum::PENDING,
                'verified_by_user_id' => null,
                'verified_at' => null,
                'approved_by_user_id' => null,
                'approved_at' => null,
                'issued_by_user_id' => null,
                'issued_at' => null,
            ],
            [
                'certificate_number' => 'CERT-P2-2026-0002',
                'record_id' => $records[1]->id,
                'requester_name' => 'Lourdes Reyes-Mendoza',
                'requester_contact' => '0918-555-0202',
                'purpose' => 'First Holy Communion Requirement',
                'status' => RequestStatusEnum::VERIFIED,
                'verified_by_user_id' => $parish2User?->id,
                'verified_at' => $now->copy()->subDays(2),
                'approved_by_user_id' => null,
                'approved_at' => null,
                'issued_by_user_id' => null,
                'issued_at' => null,
            ],
            [
                'certificate_number' => 'CERT-P2-2026-0003',
                'record_id' => $records[2]->id,
                'requester_name' => 'Miguelito Cruz Bautista',
                'requester_contact' => '0919-555-0203',
                'purpose' => 'Canonical Marriage Preparation',
                'status' => RequestStatusEnum::APPROVED,
                'verified_by_user_id' => $parish2User?->id,
                'verified_at' => $now->copy()->subDays(3),
                'approved_by_user_id' => $parish2User?->id,
                'approved_at' => $now->copy()->subDays(2),
                'issued_by_user_id' => null,
                'issued_at' => null,
            ],
            [
                'certificate_number' => 'CERT-P2-2026-0004',
                'record_id' => $records[3]->id,
                'requester_name' => 'Bianca Flores Ocampo-Reyes',
                'requester_contact' => '0920-555-0204',
                'purpose' => 'Legal & Banking Beneficiary Update',
                'status' => RequestStatusEnum::READY,
                'verified_by_user_id' => $parish2User?->id,
                'verified_at' => $now->copy()->subDays(4),
                'approved_by_user_id' => $parish2User?->id,
                'approved_at' => $now->copy()->subDays(3),
                'issued_by_user_id' => null,
                'issued_at' => null,
            ],
            [
                'certificate_number' => 'CERT-P2-2026-0005',
                'record_id' => $records[4]->id,
                'requester_name' => 'Lorna Castillo-Perez',
                'requester_contact' => '0917-555-0205',
                'purpose' => 'SSS Burial Benefit & Estate Settlement',
                'status' => RequestStatusEnum::ISSUED,
                'verified_by_user_id' => $parish2User?->id,
                'verified_at' => $now->copy()->subDays(6),
                'approved_by_user_id' => $parish2User?->id,
                'approved_at' => $now->copy()->subDays(5),
                'issued_by_user_id' => $parish2User?->id,
                'issued_at' => $now->copy()->subDays(4),
            ],
        ];

        $created = [];
        foreach ($requests as $item) {
            $created[] = CertificateRequest::firstOrCreate(
                ['certificate_number' => $item['certificate_number']],
                [
                    'record_id' => $item['record_id'],
                    'requester_user_id' => $parishionerUser?->id,
                    'requester_name' => $item['requester_name'],
                    'requester_contact' => $item['requester_contact'],
                    'purpose' => $item['purpose'],
                    'status' => $item['status'],
                    'verification_token' => (string) Str::uuid(),
                    'verified_by_user_id' => $item['verified_by_user_id'],
                    'verified_at' => $item['verified_at'],
                    'approved_by_user_id' => $item['approved_by_user_id'],
                    'approved_at' => $item['approved_at'],
                    'issued_by_user_id' => $item['issued_by_user_id'],
                    'issued_at' => $item['issued_at'],
                ]
            );
        }

        return $created;
    }

    /**
     * @param  array<int, SacramentalRecord>  $records
     * @param  array<int, CertificateRequest>  $certificateRequests
     */
    protected function seedDocumentRequests(
        Parish $parish,
        array $records,
        array $certificateRequests,
        ?User $parishionerUser
    ): void {
        if (count($records) < 5 || count($certificateRequests) < 5) {
            return;
        }

        $now = Carbon::now();

        $claims = [
            [
                'tracking_code' => 'DOC-P2-2026-0001',
                'sacrament_type' => SacramentTypeEnum::BAPTISM,
                'name_on_record' => 'Mateo Santos Villanueva',
                'date_of_birth' => '2025-03-14',
                'date_of_sacrament' => '2025-06-15',
                'parents_or_spouse' => 'Ramon Villanueva & Teresa Santos',
                'relationship_to_owner' => 'Mother',
                'purpose' => 'Pre-School Enrollment Requirement',
                'status' => DocumentRequestStatusEnum::SUBMITTED,
                'matched_record_id' => $records[0]->id,
                'certificate_request_id' => $certificateRequests[0]->id,
                'issued_at' => null,
            ],
            [
                'tracking_code' => 'DOC-P2-2026-0002',
                'sacrament_type' => SacramentTypeEnum::BAPTISM,
                'name_on_record' => 'Clarisse Reyes Mendoza',
                'date_of_birth' => '2018-09-22',
                'date_of_sacrament' => '2019-02-10',
                'parents_or_spouse' => 'Eduardo Mendoza & Lourdes Reyes',
                'relationship_to_owner' => 'Mother',
                'purpose' => 'First Holy Communion Requirement',
                'status' => DocumentRequestStatusEnum::UNDER_REVIEW,
                'matched_record_id' => $records[1]->id,
                'certificate_request_id' => $certificateRequests[1]->id,
                'issued_at' => null,
            ],
            [
                'tracking_code' => 'DOC-P2-2026-0003',
                'sacrament_type' => SacramentTypeEnum::CONFIRMATION,
                'name_on_record' => 'Miguelito Cruz Bautista',
                'date_of_birth' => '2010-05-08',
                'date_of_sacrament' => '2024-05-18',
                'parents_or_spouse' => 'Fernando Bautista & Marites Cruz',
                'relationship_to_owner' => 'Self',
                'purpose' => 'Canonical Marriage Preparation',
                'status' => DocumentRequestStatusEnum::PROCESSING,
                'matched_record_id' => $records[2]->id,
                'certificate_request_id' => $certificateRequests[2]->id,
                'issued_at' => null,
            ],
            [
                'tracking_code' => 'DOC-P2-2026-0004',
                'sacrament_type' => SacramentTypeEnum::MARRIAGE,
                'name_on_record' => 'Carlo Diaz Reyes & Bianca Flores Ocampo',
                'date_of_birth' => '1997-11-19',
                'date_of_sacrament' => '2026-04-25',
                'parents_or_spouse' => 'Carlo Diaz Reyes / Bianca Flores Ocampo',
                'relationship_to_owner' => 'Spouse',
                'purpose' => 'Legal & Banking Beneficiary Update',
                'status' => DocumentRequestStatusEnum::READY,
                'matched_record_id' => $records[3]->id,
                'certificate_request_id' => $certificateRequests[3]->id,
                'issued_at' => null,
            ],
            [
                'tracking_code' => 'DOC-P2-2026-0005',
                'sacrament_type' => SacramentTypeEnum::DEATH,
                'name_on_record' => 'Remedios Soriano Castillo',
                'date_of_birth' => '1948-01-27',
                'date_of_sacrament' => '2026-10-15',
                'parents_or_spouse' => 'Vicente Soriano & Consuelo Ramos',
                'relationship_to_owner' => 'Daughter',
                'purpose' => 'SSS Burial Benefit & Estate Settlement',
                'status' => DocumentRequestStatusEnum::COMPLETED,
                'matched_record_id' => $records[4]->id,
                'certificate_request_id' => $certificateRequests[4]->id,
                'issued_at' => $now->copy()->subDays(4),
            ],
        ];

        foreach ($claims as $claim) {
            DocumentRequest::firstOrCreate(
                ['tracking_code' => $claim['tracking_code']],
                [
                    'parishioner_id' => $parishionerUser?->id,
                    'targeted_parish_id' => $parish->id,
                    'sacrament_type' => $claim['sacrament_type'],
                    'name_on_record' => $claim['name_on_record'],
                    'date_of_birth' => $claim['date_of_birth'],
                    'date_of_sacrament' => $claim['date_of_sacrament'],
                    'place_of_sacrament' => $parish->name,
                    'parents_or_spouse' => $claim['parents_or_spouse'],
                    'relationship_to_owner' => $claim['relationship_to_owner'],
                    'purpose' => $claim['purpose'],
                    'status' => $claim['status'],
                    'matched_record_id' => $claim['matched_record_id'],
                    'certificate_request_id' => $claim['certificate_request_id'],
                    'consent_given_at' => $now->copy()->subDays(5),
                    'consent_version' => 'v1.0',
                    'verification_hash' => hash('sha256', $claim['tracking_code']),
                    'issued_at' => $claim['issued_at'],
                ]
            );
        }
    }

    protected function seedTransactions(Parish $parish, ?int $encoderId): void
    {
        $cashAccount = ChartOfAccount::where('code', '1102')->first()
            ?? ChartOfAccount::where('type', 'asset')->first();

        if (! $cashAccount) {
            return;
        }

        $accounts = ChartOfAccount::whereIn('code', [
            '4201',
            '4100',
            '440001',
            '520101',
            '5203',
            '5205',
        ])->get()->keyBy('code');

        $fallbackRev = ChartOfAccount::where('type', 'revenue')->first();
        $fallbackExp = ChartOfAccount::where('type', 'expense')->first();

        $now = Carbon::now();

        $entries = [
            // Official Receipts (OR)
            [
                'reference_no' => 'OR-P2-2026-0001',
                'transaction_date' => $now->copy()->subDays(2)->toDateString(),
                'type' => 'receipt',
                'contact_name' => 'Marissa Panganiban',
                'description' => 'Confirmation Stole Fee — Sophia Mae Panganiban',
                'debit_account' => $cashAccount,
                'credit_account' => $accounts->get('4201') ?? $fallbackRev,
                'amount' => 800.00,
                'debit_note' => 'Cash on Hand receipt (OR-P2-2026-0001)',
                'credit_note' => 'Stole Fee — Confirmation',
            ],
            [
                'reference_no' => 'OR-P2-2026-0002',
                'transaction_date' => $now->copy()->subDay()->toDateString(),
                'type' => 'receipt',
                'contact_name' => 'Juan Dela Cruz',
                'description' => 'Sponsored Thanksgiving Mass Offering — Dela Cruz Family',
                'debit_account' => $cashAccount,
                'credit_account' => $accounts->get('4100') ?? $fallbackRev,
                'amount' => 1000.00,
                'debit_note' => 'Cash on Hand receipt (OR-P2-2026-0002)',
                'credit_note' => 'Mass Collection / Offering',
            ],
            [
                'reference_no' => 'OR-P2-2026-0003',
                'transaction_date' => $now->copy()->subDays(4)->toDateString(),
                'type' => 'receipt',
                'contact_name' => 'Lorna Castillo-Perez',
                'description' => 'Canonical Certificate Issuance Fee (CERT-P2-2026-0005)',
                'debit_account' => $cashAccount,
                'credit_account' => $accounts->get('440001') ?? $fallbackRev,
                'amount' => 150.00,
                'debit_note' => 'Cash on Hand receipt (OR-P2-2026-0003)',
                'credit_note' => 'Certificate Issuance Fee',
            ],
            // Cash / Check Vouchers (CV)
            [
                'reference_no' => 'CV-P2-2026-0001',
                'transaction_date' => $now->copy()->subDays(5)->toDateString(),
                'type' => 'check',
                'contact_name' => 'BATELEC II / Lipa Electric Utility',
                'description' => 'Monthly electricity bill for Parish Church and Rectory',
                'debit_account' => $accounts->get('520101') ?? $fallbackExp,
                'credit_account' => $cashAccount,
                'amount' => 4850.00,
                'debit_note' => 'Electricity expense',
                'credit_note' => 'Cash / Check disbursement (CV-P2-2026-0001)',
            ],
            [
                'reference_no' => 'CV-P2-2026-0002',
                'transaction_date' => $now->copy()->subDays(3)->toDateString(),
                'type' => 'check',
                'contact_name' => 'Archdiocesan Liturgical Supply Center',
                'description' => 'Sanctuary candles, altar wine, and communion hosts',
                'debit_account' => $accounts->get('5203') ?? $fallbackExp,
                'credit_account' => $cashAccount,
                'amount' => 1650.00,
                'debit_note' => 'Liturgical Paraphernalia',
                'credit_note' => 'Cash / Check disbursement (CV-P2-2026-0002)',
            ],
            [
                'reference_no' => 'CV-P2-2026-0003',
                'transaction_date' => $now->copy()->subDay()->toDateString(),
                'type' => 'check',
                'contact_name' => 'Lipa National Book Store',
                'description' => 'Parish office stationery, dry seal folders, and certificate paper',
                'debit_account' => $accounts->get('5205') ?? $fallbackExp,
                'credit_account' => $cashAccount,
                'amount' => 1200.00,
                'debit_note' => 'Office Supplies',
                'credit_note' => 'Cash / Check disbursement (CV-P2-2026-0003)',
            ],
        ];

        foreach ($entries as $entry) {
            if (! $entry['debit_account'] || ! $entry['credit_account']) {
                continue;
            }

            if (Transaction::where('reference_no', $entry['reference_no'])->exists()) {
                continue;
            }

            $tx = Transaction::create([
                'parish_id' => $parish->id,
                'reference_no' => $entry['reference_no'],
                'transaction_date' => $entry['transaction_date'],
                'type' => $entry['type'],
                'contact_name' => $entry['contact_name'],
                'description' => $entry['description'],
                'status' => 'posted',
                'prepared_by' => $encoderId,
            ]);

            TransactionLine::create([
                'transaction_id' => $tx->id,
                'chart_of_account_id' => $entry['debit_account']->id,
                'debit_amount' => $entry['amount'],
                'credit_amount' => 0,
                'notes' => $entry['debit_note'],
            ]);

            TransactionLine::create([
                'transaction_id' => $tx->id,
                'chart_of_account_id' => $entry['credit_account']->id,
                'debit_amount' => 0,
                'credit_amount' => $entry['amount'],
                'notes' => $entry['credit_note'],
            ]);
        }
    }
}
