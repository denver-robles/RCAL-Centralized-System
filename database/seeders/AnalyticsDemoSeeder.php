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
use App\Models\DocumentRequest;
use App\Models\Parish;
use App\Models\Person;
use App\Models\SacramentalRecord;
use App\Models\SacramentSchedule;
use App\Models\Transaction;
use App\Models\TransactionLine;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AnalyticsDemoSeeder extends Seeder
{
    /**
     * Seed realistic multi-month and prior-year sample records across parishes
     * so Dashboard, Trends, Forecasting (>= 6 months), and Cash Flow analytics reflect realistic activity.
     */
    public function run(): void
    {
        $parishes = Parish::query()->where('is_active', true)->orderBy('id')->get();
        if ($parishes->isEmpty()) {
            return;
        }

        $preparerId = User::query()->where('username', 'admin')->value('id')
            ?? User::query()->value('id');

        $cashAccount = ChartOfAccount::whereIn('code', ['1102', '1101', '1010'])->first()
            ?? ChartOfAccount::where('type', 'asset')->first();

        $revenueAccounts = ChartOfAccount::whereIn('code', ['4100', '4201', '4202', '4211', '43001', '440001'])
            ->get()
            ->keyBy('code');

        $expenseAccounts = ChartOfAccount::whereIn('code', ['520101', '5102', '5101', '5200', '5010'])
            ->get()
            ->keyBy('code');

        $fallbackRevenue = $revenueAccounts->first() ?? ChartOfAccount::where('type', 'revenue')->first();
        $fallbackExpense = $expenseAccounts->first() ?? ChartOfAccount::where('type', 'expense')->first();

        $now = Carbon::now()->startOfMonth();

        // 14 months back (covers prior year + full rolling 12-month forecast baseline)
        $monthlyBlueprint = [
            ['offset' => -13, 'records' => 6, 'inflow' => 24500, 'outflow' => 14200, 'rev' => '4100', 'exp' => '520101'],
            ['offset' => -12, 'records' => 7, 'inflow' => 31800, 'outflow' => 16500, 'rev' => '4201', 'exp' => '5102'],
            ['offset' => -11, 'records' => 8, 'inflow' => 42000, 'outflow' => 19800, 'rev' => '43001', 'exp' => '5101'],
            ['offset' => -10, 'records' => 7, 'inflow' => 26400, 'outflow' => 15100, 'rev' => '4100', 'exp' => '520101'],
            ['offset' => -9, 'records' => 9, 'inflow' => 29500, 'outflow' => 17300, 'rev' => '4202', 'exp' => '5102'],
            ['offset' => -8, 'records' => 8, 'inflow' => 33200, 'outflow' => 18400, 'rev' => '4100', 'exp' => '520101'],
            ['offset' => -7, 'records' => 10, 'inflow' => 38900, 'outflow' => 21000, 'rev' => '4211', 'exp' => '5101'],
            ['offset' => -6, 'records' => 11, 'inflow' => 35600, 'outflow' => 19200, 'rev' => '4201', 'exp' => '520101'],
            ['offset' => -5, 'records' => 9, 'inflow' => 28700, 'outflow' => 16800, 'rev' => '440001', 'exp' => '5102'],
            ['offset' => -4, 'records' => 10, 'inflow' => 34100, 'outflow' => 20500, 'rev' => '4100', 'exp' => '520101'],
            ['offset' => -3, 'records' => 12, 'inflow' => 39500, 'outflow' => 22100, 'rev' => '4201', 'exp' => '5101'],
            ['offset' => -2, 'records' => 11, 'inflow' => 36800, 'outflow' => 19400, 'rev' => '43001', 'exp' => '520101'],
            ['offset' => -1, 'records' => 13, 'inflow' => 44200, 'outflow' => 23600, 'rev' => '4100', 'exp' => '5102'],
            ['offset' => 0, 'records' => 4, 'inflow' => 18500, 'outflow' => 9800, 'rev' => '4201', 'exp' => '520101'],
        ];

        $sacramentCycle = [
            SacramentTypeEnum::BAPTISM,
            SacramentTypeEnum::BAPTISM,
            SacramentTypeEnum::CONFIRMATION,
            SacramentTypeEnum::MARRIAGE,
            SacramentTypeEnum::DEATH,
        ];

        $firstNames = ['Mateo', 'Lucia', 'Gabriel', 'Sofia', 'Rafael', 'Elena', 'Tomas', 'Beatriz', 'Lorenzo', 'Isabel'];
        $lastNames = ['Mendoza', 'Villanueva', 'Reyes', 'Bautista', 'Ocampo', 'Castillo', 'Navarro', 'Soriano', 'Aquino', 'Panganiban'];

        $existingCitations = SacramentalRecord::query()
            ->where('book_number', '>=', 90)
            ->get(['originating_parish_id', 'sacrament_type', 'book_number', 'page_number', 'entry_number'])
            ->mapWithKeys(function (SacramentalRecord $rec): array {
                $type = $rec->sacrament_type instanceof SacramentTypeEnum ? $rec->sacrament_type->value : (string) $rec->sacrament_type;

                return ["{$rec->originating_parish_id}|{$type}|{$rec->book_number}|{$rec->page_number}|{$rec->entry_number}" => true];
            })
            ->all();

        $existingTxRefs = Transaction::query()
            ->where('reference_no', 'like', '%-DEMO-%')
            ->pluck('reference_no')
            ->flip()
            ->all();

        $personCache = [];
        $resolvePerson = function (string $first, string $last, string $sex, string $dob, string $birthPlace) use (&$personCache): int {
            $key = "{$first}|{$last}";
            if (! isset($personCache[$key])) {
                $person = Person::firstOrCreate(
                    ['first_name' => $first, 'last_name' => $last],
                    [
                        'sex' => $sex,
                        'date_of_birth' => $dob,
                        'place_of_birth' => $birthPlace,
                    ]
                );
                $personCache[$key] = $person->id;
            }

            return $personCache[$key];
        };

        $recordsToInsert = [];
        $txToCreate = [];

        foreach ($monthlyBlueprint as $rowIdx => $slot) {
            $monthDate = $now->copy()->addMonths($slot['offset']);
            $ymTag = $monthDate->format('Ym');
            $ymDisplay = $monthDate->format('Y-m');

            for ($i = 1; $i <= $slot['records']; $i++) {
                $parish = $parishes[($rowIdx + $i) % $parishes->count()];
                $sacrament = $sacramentCycle[($rowIdx + $i) % count($sacramentCycle)];
                $bookNumber = 90 + (int) floor(($rowIdx * 20 + $i) / 20);
                $pageNumber = 1 + (int) floor((($rowIdx * 20 + $i) % 20) / 5);
                $entryNumber = $i;

                $citationKey = "{$parish->id}|{$sacrament->value}|{$bookNumber}|{$pageNumber}|{$entryNumber}";
                if (isset($existingCitations[$citationKey])) {
                    continue;
                }

                $eventDate = $monthDate->copy()->day(min(27, ($i * 2) + 1));
                $firstName = $firstNames[($rowIdx + $i) % count($firstNames)];
                $lastName = $lastNames[($rowIdx * 3 + $i) % count($lastNames)];
                $birthPlace = $parish->city_municipality ?? 'Lipa City';

                $personId = $resolvePerson($firstName, $lastName, $i % 2 === 0 ? 'female' : 'male', $eventDate->copy()->subYears(18)->toDateString(), $birthPlace);

                $spouseId = null;
                if ($sacrament === SacramentTypeEnum::MARRIAGE) {
                    $spouseId = $resolvePerson(
                        $firstNames[($rowIdx + $i + 1) % count($firstNames)],
                        $lastNames[($rowIdx + $i + 2) % count($lastNames)],
                        $i % 2 === 0 ? 'male' : 'female',
                        $eventDate->copy()->subYears(22)->toDateString(),
                        $birthPlace
                    );
                }

                $recordTimestamp = $eventDate->copy()->setTime(10, 0);
                $recordsToInsert[] = [
                    'person_id' => $personId,
                    'spouse_person_id' => $spouseId,
                    'sacrament_type' => $sacrament->value,
                    'event_date' => $eventDate->toDateString(),
                    'book_number' => $bookNumber,
                    'page_number' => $pageNumber,
                    'entry_number' => $entryNumber,
                    'originating_parish_id' => $parish->id,
                    'legitimacy' => LegitimacyStatusEnum::LEGITIMATE->value,
                    'place_of_event' => $parish->name,
                    'status' => 'registered',
                    'created_at' => $recordTimestamp,
                    'updated_at' => $recordTimestamp,
                ];
                $existingCitations[$citationKey] = true;
            }

            if ($cashAccount && $fallbackRevenue && $fallbackExpense) {
                $parish = $parishes[$rowIdx % $parishes->count()];
                $revAccount = $revenueAccounts->get($slot['rev']) ?? $fallbackRevenue;
                $expAccount = $expenseAccounts->get($slot['exp']) ?? $fallbackExpense;

                $orRef = "OR-DEMO-{$ymTag}-01";
                if (! isset($existingTxRefs[$orRef])) {
                    $txToCreate[] = [
                        'parish_id' => $parish->id,
                        'reference_no' => $orRef,
                        'transaction_date' => $monthDate->copy()->day(10)->toDateString(),
                        'type' => 'receipt',
                        'contact_name' => "Parishioners Collection ({$ymDisplay})",
                        'description' => "Monthly {$revAccount->title} summary",
                        'status' => 'posted',
                        'prepared_by' => $preparerId,
                        'debit_account_id' => $cashAccount->id,
                        'credit_account_id' => $revAccount->id,
                        'amount' => $slot['inflow'],
                        'debit_note' => 'Cash / Bank receipt',
                        'credit_note' => $revAccount->title,
                    ];
                }

                $cvRef = "CV-DEMO-{$ymTag}-01";
                if (! isset($existingTxRefs[$cvRef])) {
                    $txToCreate[] = [
                        'parish_id' => $parish->id,
                        'reference_no' => $cvRef,
                        'transaction_date' => $monthDate->copy()->day(18)->toDateString(),
                        'type' => 'check',
                        'contact_name' => "Parish Operating Disbursement ({$ymDisplay})",
                        'description' => "Monthly {$expAccount->title} disbursement",
                        'status' => 'posted',
                        'prepared_by' => $preparerId,
                        'debit_account_id' => $expAccount->id,
                        'credit_account_id' => $cashAccount->id,
                        'amount' => $slot['outflow'],
                        'debit_note' => $expAccount->title,
                        'credit_note' => 'Check disbursement',
                    ];
                }
            }
        }

        DB::transaction(function () use ($recordsToInsert, $txToCreate): void {
            if (! empty($recordsToInsert)) {
                SacramentalRecord::insert($recordsToInsert);
            }

            foreach ($txToCreate as $item) {
                $tx = Transaction::create([
                    'parish_id' => $item['parish_id'],
                    'reference_no' => $item['reference_no'],
                    'transaction_date' => $item['transaction_date'],
                    'type' => $item['type'],
                    'contact_name' => $item['contact_name'],
                    'description' => $item['description'],
                    'status' => $item['status'],
                    'prepared_by' => $item['prepared_by'],
                ]);

                TransactionLine::create([
                    'transaction_id' => $tx->id,
                    'chart_of_account_id' => $item['debit_account_id'],
                    'debit_amount' => $item['amount'],
                    'credit_amount' => 0,
                    'notes' => $item['debit_note'],
                ]);

                TransactionLine::create([
                    'transaction_id' => $tx->id,
                    'chart_of_account_id' => $item['credit_account_id'],
                    'debit_amount' => 0,
                    'credit_amount' => $item['amount'],
                    'notes' => $item['credit_note'],
                ]);
            }
        });

        // 3. Seed multi-month & recent-week SacramentSchedules across parishes
        $scheduleCycle = [
            ['title' => 'Infant Baptism Liturgy', 'type' => ScheduleTypeEnum::BAPTISM, 'fee' => 500],
            ['title' => 'Parish Confirmation Mass', 'type' => ScheduleTypeEnum::CONFIRMATION, 'fee' => 600],
            ['title' => 'Nuptial Matrimony Liturgy', 'type' => ScheduleTypeEnum::MATRIMONY, 'fee' => 3500],
            ['title' => 'Parish Thanksgiving Mass', 'type' => ScheduleTypeEnum::SPONSORED_MASS, 'fee' => 1000],
            ['title' => 'Christian Burial Blessing', 'type' => ScheduleTypeEnum::FUNERAL, 'fee' => 800],
        ];

        foreach ($monthlyBlueprint as $rowIdx => $slot) {
            $monthDate = $now->copy()->addMonths($slot['offset']);
            $ymTag = $monthDate->format('Ym');
            $countForMonth = $slot['offset'] === 0 ? 2 : 3;

            for ($s = 1; $s <= $countForMonth; $s++) {
                $parish = $parishes[($rowIdx + $s) % $parishes->count()];
                $tpl = $scheduleCycle[($rowIdx + $s) % count($scheduleCycle)];
                $startsAt = $monthDate->copy()->day(min(26, $s * 7))->setTime(9 + $s, 0);
                $isPast = $startsAt->lt(Carbon::now());
                $title = "{$tpl['title']} ({$ymTag}-{$s})";

                SacramentSchedule::firstOrCreate(
                    [
                        'parish_id' => $parish->id,
                        'title' => $title,
                    ],
                    [
                        'sacrament_type' => $tpl['type'],
                        'requester_name' => $firstNames[($rowIdx + $s) % count($firstNames)].' '.$lastNames[($rowIdx + $s) % count($lastNames)],
                        'requester_contact' => '7562572',
                        'starts_at' => $startsAt,
                        'ends_at' => $startsAt->copy()->addHour(),
                        'status' => $isPast ? ScheduleStatusEnum::COMPLETED : ScheduleStatusEnum::CONFIRMED,
                        'payment_amount' => $tpl['fee'],
                        'payment_status' => $isPast ? 'paid' : 'unpaid',
                        'paid_at' => $isPast ? $startsAt->copy()->subDays(2) : null,
                        'created_at' => $startsAt->copy()->subDays(5),
                        'updated_at' => $startsAt,
                    ]
                );
            }
        }

        // Seed recent weekly schedules (previous 4 weeks + upcoming week)
        foreach ([-28, -21, -14, -7, -3, 5] as $idx => $dayOffset) {
            $parish = $parishes[$idx % $parishes->count()];
            $tpl = $scheduleCycle[$idx % count($scheduleCycle)];
            $startsAt = Carbon::now()->addDays($dayOffset)->setTime(10 + ($idx % 4), 0);
            $isPast = $dayOffset < 0;
            $title = "Weekly {$tpl['title']} (D{$dayOffset})";

            SacramentSchedule::firstOrCreate(
                [
                    'parish_id' => $parish->id,
                    'title' => $title,
                ],
                [
                    'sacrament_type' => $tpl['type'],
                    'requester_name' => $firstNames[$idx % count($firstNames)].' '.$lastNames[($idx + 2) % count($lastNames)],
                    'requester_contact' => '7562572',
                    'starts_at' => $startsAt,
                    'ends_at' => $startsAt->copy()->addHour(),
                    'status' => $isPast ? ScheduleStatusEnum::COMPLETED : ScheduleStatusEnum::CONFIRMED,
                    'payment_amount' => $tpl['fee'],
                    'payment_status' => $isPast ? 'paid' : 'unpaid',
                    'paid_at' => $isPast ? $startsAt->copy()->subDay() : null,
                    'created_at' => $startsAt->copy()->subDays(4),
                    'updated_at' => $startsAt,
                ]
            );
        }

        // 4. Seed multi-month & recent-week CertificateRequests and DocumentRequests
        $parishionerId = User::query()->where('username', 'juan@example.ph')->value('id');
        $demoRecords = SacramentalRecord::query()
            ->where('book_number', '>=', 90)
            ->orderBy('event_date')
            ->get();

        if ($demoRecords->isNotEmpty()) {
            $purposes = ['Marriage License', 'School Requirement', 'Employment / Passport', 'Personal Copy'];
            $recCount = $demoRecords->count();

            foreach ($monthlyBlueprint as $rowIdx => $slot) {
                $monthDate = $now->copy()->addMonths($slot['offset']);
                $ymTag = $monthDate->format('Ym');
                $reqPerMonth = $slot['offset'] === 0 ? 2 : 3;

                for ($r = 1; $r <= $reqPerMonth; $r++) {
                    $record = $demoRecords[($rowIdx * 3 + $r) % $recCount];
                    $certNumber = "CERT-DEMO-{$ymTag}-{$r}";
                    $trackingCode = "TRK-DEMO-{$ymTag}-{$r}";
                    $filedAt = $monthDate->copy()->day(min(26, $r * 7 + 1))->setTime(11, 0);
                    $isOlder = $slot['offset'] < 0;

                    $cert = CertificateRequest::withTrashed()->firstOrCreate(
                        ['certificate_number' => $certNumber],
                        [
                            'record_id' => $record->id,
                            'requester_user_id' => $parishionerId,
                            'requester_name' => $firstNames[($rowIdx + $r) % count($firstNames)].' '.$lastNames[($rowIdx + $r) % count($lastNames)],
                            'requester_contact' => '7562572',
                            'purpose' => $purposes[($rowIdx + $r) % count($purposes)],
                            'status' => $isOlder ? RequestStatusEnum::ISSUED : RequestStatusEnum::READY,
                            'verification_token' => (string) Str::uuid(),
                            'verified_by_user_id' => $preparerId,
                            'verified_at' => $filedAt->copy()->addHours(2),
                            'approved_by_user_id' => $preparerId,
                            'approved_at' => $filedAt->copy()->addHours(4),
                            'issued_by_user_id' => $isOlder ? $preparerId : null,
                            'issued_at' => $isOlder ? $filedAt->copy()->addDay() : null,
                            'created_at' => $filedAt,
                            'updated_at' => $isOlder ? $filedAt->copy()->addDay() : $filedAt,
                        ]
                    );

                    DocumentRequest::withTrashed()->firstOrCreate(
                        ['tracking_code' => $trackingCode],
                        [
                            'parishioner_id' => $parishionerId,
                            'targeted_parish_id' => $record->originating_parish_id,
                            'sacrament_type' => $record->sacrament_type,
                            'name_on_record' => $cert->requester_name,
                            'purpose' => $cert->purpose,
                            'status' => $isOlder ? DocumentRequestStatusEnum::COMPLETED : DocumentRequestStatusEnum::READY,
                            'matched_record_id' => $record->id,
                            'certificate_request_id' => $cert->id,
                            'issued_at' => $isOlder ? $filedAt->copy()->addDay() : null,
                            'created_at' => $filedAt,
                            'updated_at' => $isOlder ? $filedAt->copy()->addDay() : $filedAt,
                        ]
                    );
                }
            }
        }
    }
}
