<?php

namespace Tests\Feature;

use App\Enums\AuditActionEnum;
use App\Enums\DocumentRequestStatusEnum;
use App\Enums\RequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\SacramentTypeEnum;
use App\Enums\ScheduleStatusEnum;
use App\Enums\ScheduleTypeEnum;
use App\Models\AuditLog;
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
use App\Models\Vicariate;
use App\Services\AnalyticsService;
use App\Services\ParishScopingService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AnalyticsTest extends TestCase
{
    use RefreshDatabase;

    protected Parish $parish;

    protected User $staff;

    protected function setUp(): void
    {
        parent::setUp();

        $vicariate = Vicariate::create(['name' => 'Metro Vicariate']);
        $this->parish = Parish::create([
            'name' => 'Holy Family Parish',
            'vicariate_id' => $vicariate->id,
            'is_active' => true,
        ]);

        $this->staff = User::create([
            'username' => 'staff_holy_family',
            'email' => 'holyfamily@rcal.ph',
            'role' => RoleEnum::PARISH_STAFF,
            'home_parish_id' => $this->parish->id,
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);
    }

    public function test_completed_sacraments_includes_canonical_records_and_other_completed_schedules(): void
    {
        $person1 = Person::create(['first_name' => 'Jose', 'last_name' => 'Rizal', 'sex' => 'male']);
        $person2 = Person::create(['first_name' => 'Andres', 'last_name' => 'Bonifacio', 'sex' => 'male']);
        $person3 = Person::create(['first_name' => 'Gregoria', 'last_name' => 'De Jesus', 'sex' => 'female']);

        // 1. Direct Baptism record
        SacramentalRecord::create([
            'originating_parish_id' => $this->parish->id,
            'person_id' => $person1->id,
            'sacrament_type' => SacramentTypeEnum::BAPTISM,
            'event_date' => now()->toDateString(),
            'book_number' => 1,
            'page_number' => 1,
            'entry_number' => 1,
            'status' => 'registered',
        ]);

        // 2. Direct Marriage record
        SacramentalRecord::create([
            'originating_parish_id' => $this->parish->id,
            'person_id' => $person2->id,
            'spouse_person_id' => $person3->id,
            'sacrament_type' => SacramentTypeEnum::MARRIAGE,
            'event_date' => now()->toDateString(),
            'book_number' => 1,
            'page_number' => 1,
            'entry_number' => 1,
            'status' => 'registered',
        ]);

        // 3. Completed non-registry schedule (Blessing) -> should go to 'others'
        SacramentSchedule::create([
            'parish_id' => $this->parish->id,
            'sacrament_type' => ScheduleTypeEnum::BLESSING,
            'title' => 'House Blessing',
            'starts_at' => now(),
            'ends_at' => now()->addHour(),
            'status' => ScheduleStatusEnum::COMPLETED,
        ]);

        $analyticsService = app(AnalyticsService::class);
        $data = $analyticsService->getSacramentAnalytics($this->parish->id);

        $completed = $data['appointments']['completed'];

        $this->assertEquals(1, $completed['baptism']);
        $this->assertEquals(0, $completed['confirmation']);
        $this->assertEquals(1, $completed['marriage']);
        $this->assertEquals(0, $completed['funeral']);
        $this->assertEquals(1, $completed['others']);
        $this->assertEquals(3, $completed['total']);
    }

    public function test_staff_can_view_analytics_with_completed_records(): void
    {
        $response = $this->actingAs($this->staff)->get('/analytics');

        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Analytics/Index')
            ->has('sacraments.appointments.completed')
        );
    }

    public function test_dashboard_and_analytics_produce_identical_certificate_and_appointment_counts(): void
    {
        $person = Person::create(['first_name' => 'Maria', 'last_name' => 'Cruz', 'sex' => 'female']);
        $record = SacramentalRecord::create([
            'originating_parish_id' => $this->parish->id,
            'person_id' => $person->id,
            'sacrament_type' => SacramentTypeEnum::BAPTISM,
            'event_date' => now()->toDateString(),
            'book_number' => 1,
            'page_number' => 1,
            'entry_number' => 1,
            'status' => 'registered',
        ]);

        $parishioner = User::create([
            'username' => 'parishioner_count',
            'email' => 'pcount@rcal.ph',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);

        // 1 open CertificateRequest linked to 1 DocumentRequest (must NOT double count)
        $openCert = CertificateRequest::create([
            'record_id' => $record->id,
            'requester_user_id' => $parishioner->id,
            'requester_name' => 'Maria Cruz',
            'purpose' => 'School',
            'status' => RequestStatusEnum::READY,
        ]);
        DocumentRequest::create([
            'tracking_code' => 'RCAL-REQ-LINKED1',
            'parishioner_id' => $parishioner->id,
            'targeted_parish_id' => $this->parish->id,
            'sacrament_type' => SacramentTypeEnum::BAPTISM,
            'name_on_record' => 'Maria Cruz',
            'date_of_birth' => '2005-01-01',
            'relationship_to_owner' => 'Self',
            'purpose' => 'School',
            'status' => DocumentRequestStatusEnum::READY,
            'matched_record_id' => $record->id,
            'certificate_request_id' => $openCert->id,
            'consent_given_at' => now(),
        ]);

        // 1 unlinked open DocumentRequest
        DocumentRequest::create([
            'tracking_code' => 'RCAL-REQ-UNLINKED1',
            'parishioner_id' => $parishioner->id,
            'targeted_parish_id' => $this->parish->id,
            'sacrament_type' => SacramentTypeEnum::CONFIRMATION,
            'name_on_record' => 'Pedro Cruz',
            'date_of_birth' => '2004-02-02',
            'relationship_to_owner' => 'Sibling',
            'purpose' => 'Work',
            'status' => DocumentRequestStatusEnum::SUBMITTED,
            'consent_given_at' => now(),
        ]);

        // 1 issued CertificateRequest
        CertificateRequest::create([
            'record_id' => $record->id,
            'requester_name' => 'Walk-in Client',
            'purpose' => 'Employment',
            'status' => RequestStatusEnum::ISSUED,
        ]);

        // Appointments across requested, scheduled, confirmed, and completed
        SacramentSchedule::create([
            'parish_id' => $this->parish->id,
            'sacrament_type' => ScheduleTypeEnum::BAPTISM,
            'title' => 'Req Baptism',
            'starts_at' => now()->addDays(2),
            'ends_at' => now()->addDays(2)->addHour(),
            'status' => ScheduleStatusEnum::REQUESTED,
        ]);
        SacramentSchedule::create([
            'parish_id' => $this->parish->id,
            'sacrament_type' => ScheduleTypeEnum::MATRIMONY,
            'title' => 'Sched Marriage',
            'starts_at' => now()->addDays(4),
            'ends_at' => now()->addDays(4)->addHour(),
            'status' => ScheduleStatusEnum::SCHEDULED,
        ]);

        $dashboardStats = ParishScopingService::combinedRequestStats($this->staff);
        $analytics = app(AnalyticsService::class)->getSacramentAnalytics($this->parish->id);

        // Open/Pending certificates must match: 1 ready cert + 1 unlinked submitted doc = 2
        $this->assertEquals(2, $dashboardStats['open']);
        $this->assertEquals($dashboardStats['open'], $analytics['certificates']['pending']['total']);
        $this->assertEquals($dashboardStats['open'], $analytics['descriptive']['summary']['pending_certificates']);

        // Issued/Processed certificates must match: 1
        $this->assertEquals(1, $dashboardStats['issued']);
        $this->assertEquals($dashboardStats['issued'], $analytics['certificates']['processed']['total']);

        // Dashboard activeSchedules must match Analytics pending appointments: 2
        $dashboardResponse = $this->actingAs($this->staff)->get('/dashboard');
        $dashboardResponse->assertInertia(fn (Assert $page) => $page
            ->where('kpiOverview.openCertificates', $analytics['certificates']['pending']['total'])
            ->where('kpiOverview.activeSchedules', $analytics['appointments']['pending']['total'])
        );
    }

    public function test_forecast_requires_six_months_of_data_and_groups_by_event_date(): void
    {
        $person = Person::create(['first_name' => 'Juan', 'last_name' => 'Forecast', 'sex' => 'male']);

        // Seed 3 distinct event_date months (all created_at = now()) -> below 6-month threshold
        foreach ([0, 1, 2] as $idx => $monthsAgo) {
            SacramentalRecord::create([
                'originating_parish_id' => $this->parish->id,
                'person_id' => $person->id,
                'sacrament_type' => SacramentTypeEnum::BAPTISM,
                'event_date' => now()->startOfMonth()->subMonths($monthsAgo)->toDateString(),
                'book_number' => 10,
                'page_number' => 1,
                'entry_number' => $idx + 1,
                'status' => 'registered',
            ]);
        }

        $analyticsService = app(AnalyticsService::class);
        $insufficient = $analyticsService->getSacramentAnalytics($this->parish->id);

        $this->assertFalse($insufficient['predictive']['has_enough_data']);
        $this->assertSame('insufficient_data', $insufficient['predictive']['trend_direction']);
        $this->assertSame('Not enough data to forecast yet.', $insufficient['predictive']['message']);
        $this->assertEmpty($insufficient['predictive']['forecast']);

        // Add 3 more distinct event_date months (total 6 months with data)
        foreach ([3, 4, 5] as $idx => $monthsAgo) {
            SacramentalRecord::create([
                'originating_parish_id' => $this->parish->id,
                'person_id' => $person->id,
                'sacrament_type' => SacramentTypeEnum::BAPTISM,
                'event_date' => now()->startOfMonth()->subMonths($monthsAgo)->toDateString(),
                'book_number' => 10,
                'page_number' => 2,
                'entry_number' => $idx + 1,
                'status' => 'registered',
            ]);
        }

        $sufficient = $analyticsService->getSacramentAnalytics($this->parish->id);

        $this->assertTrue($sufficient['predictive']['has_enough_data']);
        $this->assertSame(6, $sufficient['predictive']['months_with_data']);
        $this->assertCount(3, $sufficient['predictive']['forecast']);
    }

    public function test_account_1309_asset_disbursement_is_excluded_from_expense_breakdown(): void
    {
        $cash = ChartOfAccount::create(['code' => '1101', 'title' => 'Petty Cash Fund', 'type' => 'asset', 'is_active' => true]);
        $asset1309 = ChartOfAccount::create(['code' => '1309', 'title' => 'Sacred Images and other Accessories - Net', 'type' => 'asset', 'is_active' => true]);
        $expense520101 = ChartOfAccount::create(['code' => '520101', 'title' => 'Electricity', 'type' => 'expense', 'is_active' => true]);

        $cvAsset = Transaction::create([
            'parish_id' => $this->parish->id,
            'reference_no' => 'CV-TEST-1309',
            'transaction_date' => now()->toDateString(),
            'type' => 'check',
            'contact_name' => 'Paete Vendor',
            'status' => 'posted',
            'prepared_by' => $this->staff->id,
        ]);
        TransactionLine::create([
            'transaction_id' => $cvAsset->id,
            'chart_of_account_id' => $asset1309->id,
            'debit_amount' => 15000,
            'credit_amount' => 0,
        ]);
        TransactionLine::create([
            'transaction_id' => $cvAsset->id,
            'chart_of_account_id' => $cash->id,
            'debit_amount' => 0,
            'credit_amount' => 15000,
        ]);

        $cvExpense = Transaction::create([
            'parish_id' => $this->parish->id,
            'reference_no' => 'CV-TEST-520101',
            'transaction_date' => now()->toDateString(),
            'type' => 'check',
            'contact_name' => 'BATELEC',
            'status' => 'posted',
            'prepared_by' => $this->staff->id,
        ]);
        TransactionLine::create([
            'transaction_id' => $cvExpense->id,
            'chart_of_account_id' => $expense520101->id,
            'debit_amount' => 1200,
            'credit_amount' => 0,
        ]);
        TransactionLine::create([
            'transaction_id' => $cvExpense->id,
            'chart_of_account_id' => $cash->id,
            'debit_amount' => 0,
            'credit_amount' => 1200,
        ]);

        $finance = app(AnalyticsService::class)->getFinanceAnalytics($this->parish->id);

        $expenseCodes = array_column($finance['outflow_by_account'], 'account_code');
        $assetCodes = array_column($finance['asset_outflow_by_account'], 'account_code');

        $this->assertNotContains('1309', $expenseCodes);
        $this->assertContains('520101', $expenseCodes);
        $this->assertContains('1309', $assetCodes);
    }

    public function test_vicariate_filtering_period_comparison_and_all_parishes_highlights(): void
    {
        $vicariateB = Vicariate::create(['name' => 'Eastern Vicariate']);
        $parishB = Parish::create([
            'name' => 'San Carlos Borromeo',
            'vicariate_id' => $vicariateB->id,
            'is_active' => true,
        ]);

        $chancery = User::create([
            'username' => 'chancery_analytics',
            'email' => 'chancery@rcal.ph',
            'role' => RoleEnum::CHANCERY,
            'home_parish_id' => null,
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);

        $cash = ChartOfAccount::create(['code' => '1102', 'title' => 'Cash on Hand', 'type' => 'asset', 'is_active' => true]);
        $rev = ChartOfAccount::create(['code' => '4100', 'title' => 'Mass Collections', 'type' => 'revenue', 'is_active' => true]);
        $exp = ChartOfAccount::create(['code' => '5201', 'title' => 'Utilities', 'type' => 'expense', 'is_active' => true]);

        // Parish A (Metro Vicariate): this month +10,000 income, -2,000 expense; last month +5,000 income
        $orThis = Transaction::create([
            'parish_id' => $this->parish->id,
            'reference_no' => 'OR-COMP-01',
            'transaction_date' => now()->toDateString(),
            'type' => 'receipt',
            'contact_name' => 'Donor A',
            'status' => 'posted',
            'prepared_by' => $this->staff->id,
        ]);
        TransactionLine::create(['transaction_id' => $orThis->id, 'chart_of_account_id' => $rev->id, 'debit_amount' => 0, 'credit_amount' => 10000]);
        TransactionLine::create(['transaction_id' => $orThis->id, 'chart_of_account_id' => $cash->id, 'debit_amount' => 10000, 'credit_amount' => 0, 'notes' => 'Cash']);

        $orPrev = Transaction::create([
            'parish_id' => $this->parish->id,
            'reference_no' => 'OR-COMP-02',
            'transaction_date' => now()->subMonthNoOverflow()->toDateString(),
            'type' => 'receipt',
            'contact_name' => 'Donor Prev',
            'status' => 'posted',
            'prepared_by' => $this->staff->id,
        ]);
        TransactionLine::create(['transaction_id' => $orPrev->id, 'chart_of_account_id' => $rev->id, 'debit_amount' => 0, 'credit_amount' => 5000]);
        TransactionLine::create(['transaction_id' => $orPrev->id, 'chart_of_account_id' => $cash->id, 'debit_amount' => 5000, 'credit_amount' => 0, 'notes' => 'Cash']);

        // Parish B (Eastern Vicariate): this month -12,000 expense -> biggest deficit, highest expenses
        $cvB = Transaction::create([
            'parish_id' => $parishB->id,
            'reference_no' => 'CV-COMP-B1',
            'transaction_date' => now()->toDateString(),
            'type' => 'check',
            'contact_name' => 'Contractor B',
            'status' => 'posted',
            'prepared_by' => $chancery->id,
        ]);
        TransactionLine::create(['transaction_id' => $cvB->id, 'chart_of_account_id' => $exp->id, 'debit_amount' => 12000, 'credit_amount' => 0]);
        TransactionLine::create(['transaction_id' => $cvB->id, 'chart_of_account_id' => $cash->id, 'debit_amount' => 0, 'credit_amount' => 12000]);

        // Sacraments on Parish A
        $person = Person::create(['first_name' => 'Ana', 'last_name' => 'Santos', 'sex' => 'female']);
        $clergy = Clergy::create(['first_name' => 'Pedro', 'last_name' => 'Gomez', 'title' => 'father', 'is_active' => true]);
        SacramentalRecord::create([
            'originating_parish_id' => $this->parish->id,
            'person_id' => $person->id,
            'performed_by_clergy_id' => $clergy->id,
            'sacrament_type' => SacramentTypeEnum::BAPTISM,
            'event_date' => now()->toDateString(),
            'book_number' => 20,
            'page_number' => 1,
            'entry_number' => 1,
            'status' => 'registered',
        ]);

        // Chancery queries This Month with Previous Period comparison across All Parishes
        $response = $this->actingAs($chancery)->get('/dashboard?period=this_month&compare=previous_period');
        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page
            ->where('allParishesComparison.highlights.highest_income.parish_id', $this->parish->id)
            ->where('allParishesComparison.highlights.highest_expenses.parish_id', $parishB->id)
            ->where('allParishesComparison.highlights.biggest_deficit.parish_id', $parishB->id)
            ->where('allParishesComparison.highlights.most_sacraments.parish_id', $this->parish->id)
            ->where('finance.comparison.metrics.total_cash_in.current', 10000)
            ->where('finance.comparison.metrics.total_cash_in.previous', 5000)
            ->where('finance.comparison.metrics.total_cash_in.change_pct', 100)
        );

        // Filtering by Metro Vicariate excludes Parish B expenses
        $vicariateResponse = $this->actingAs($chancery)->get("/analytics?vicariate_id={$this->parish->vicariate_id}&period=this_month");
        $vicariateResponse->assertStatus(200);
        $vicariateResponse->assertInertia(fn (Assert $page) => $page
            ->where('finance.summary.total_cash_in', 10000)
            ->where('finance.summary.total_cash_out', 0)
        );

        // Parish staff cannot bypass scope via vicariate_id
        $staffBypass = $this->actingAs($this->staff)->get("/analytics?vicariate_id={$vicariateB->id}&parish_id={$parishB->id}");
        $staffBypass->assertInertia(fn (Assert $page) => $page
            ->where('filters.parish_id', $this->parish->id)
            ->where('filters.vicariate_id', null)
        );
    }

    public function test_finance_filters_grouping_sorting_and_sacrament_clergy_filters(): void
    {
        $cash = ChartOfAccount::create(['code' => '1102', 'title' => 'Cash on Hand', 'type' => 'asset', 'is_active' => true]);
        $revA = ChartOfAccount::create(['code' => '4201', 'title' => 'Baptismal Stole', 'type' => 'revenue', 'is_active' => true]);
        $revB = ChartOfAccount::create(['code' => '4100', 'title' => 'Mass Collections', 'type' => 'revenue', 'is_active' => true]);
        $exp51 = ChartOfAccount::create(['code' => '5102', 'title' => 'Charities', 'type' => 'expense', 'is_active' => true]);
        $exp52 = ChartOfAccount::create(['code' => '5201', 'title' => 'Electricity', 'type' => 'expense', 'is_active' => true]);

        $otherStaff = User::create([
            'username' => 'other_encoder',
            'email' => 'encoder@rcal.ph',
            'role' => RoleEnum::PARISH_STAFF,
            'home_parish_id' => $this->parish->id,
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);

        // Receipt 1: 4201 = 800 (Cash, staff)
        $r1 = Transaction::create([
            'parish_id' => $this->parish->id,
            'reference_no' => 'OR-FLT-1',
            'transaction_date' => now()->toDateString(),
            'type' => 'receipt',
            'contact_name' => 'A',
            'status' => 'posted',
            'prepared_by' => $this->staff->id,
        ]);
        TransactionLine::create(['transaction_id' => $r1->id, 'chart_of_account_id' => $revA->id, 'debit_amount' => 0, 'credit_amount' => 800]);
        TransactionLine::create(['transaction_id' => $r1->id, 'chart_of_account_id' => $cash->id, 'debit_amount' => 800, 'credit_amount' => 0, 'notes' => 'Cash']);

        // Receipt 2: 4100 = 2500 (GCash, otherStaff)
        $r2 = Transaction::create([
            'parish_id' => $this->parish->id,
            'reference_no' => 'OR-FLT-2',
            'transaction_date' => now()->toDateString(),
            'type' => 'receipt',
            'contact_name' => 'B',
            'status' => 'posted',
            'prepared_by' => $otherStaff->id,
        ]);
        TransactionLine::create(['transaction_id' => $r2->id, 'chart_of_account_id' => $revB->id, 'debit_amount' => 0, 'credit_amount' => 2500]);
        TransactionLine::create(['transaction_id' => $r2->id, 'chart_of_account_id' => $cash->id, 'debit_amount' => 2500, 'credit_amount' => 0, 'notes' => 'GCash']);

        // Expense 51xx and 52xx
        $c1 = Transaction::create([
            'parish_id' => $this->parish->id,
            'reference_no' => 'CV-FLT-1',
            'transaction_date' => now()->toDateString(),
            'type' => 'check',
            'contact_name' => 'C',
            'status' => 'posted',
            'prepared_by' => $this->staff->id,
        ]);
        TransactionLine::create(['transaction_id' => $c1->id, 'chart_of_account_id' => $exp51->id, 'debit_amount' => 900, 'credit_amount' => 0]);
        TransactionLine::create(['transaction_id' => $c1->id, 'chart_of_account_id' => $cash->id, 'debit_amount' => 0, 'credit_amount' => 900]);

        $c2 = Transaction::create([
            'parish_id' => $this->parish->id,
            'reference_no' => 'CV-FLT-2',
            'transaction_date' => now()->toDateString(),
            'type' => 'check',
            'contact_name' => 'D',
            'status' => 'posted',
            'prepared_by' => $this->staff->id,
        ]);
        TransactionLine::create(['transaction_id' => $c2->id, 'chart_of_account_id' => $exp52->id, 'debit_amount' => 1500, 'credit_amount' => 0]);
        TransactionLine::create(['transaction_id' => $c2->id, 'chart_of_account_id' => $cash->id, 'debit_amount' => 0, 'credit_amount' => 1500]);

        $service = app(AnalyticsService::class);

        // Filter by encoder + payment_method=gcash_online + amount_min=2000
        $filtered = $service->getFinanceAnalytics($this->parish->id, [
            'encoded_by' => $otherStaff->id,
            'payment_method' => 'gcash_online',
            'amount_min' => 2000,
        ]);
        $this->assertEquals(2500.0, $filtered['summary']['total_cash_in']);
        $this->assertEquals(0.0, $filtered['summary']['total_cash_out']);

        // Filter by expense_category=52
        $exp52Only = $service->getFinanceAnalytics($this->parish->id, ['expense_category' => '52']);
        $this->assertEquals(1500.0, $exp52Only['summary']['total_cash_out']);
        $this->assertCount(1, $exp52Only['outflow_by_account']);
        $this->assertSame('5201', $exp52Only['outflow_by_account'][0]['account_code']);

        // Sort by account_code and group by quarter
        $sortedGrouped = $service->getFinanceAnalytics($this->parish->id, [
            'finance_sort' => 'account_code',
            'group_by' => 'quarter',
        ]);
        $this->assertSame(['4100', '4201'], array_column($sortedGrouped['inflow_by_account'], 'account_code'));
        $this->assertStringContainsString('-Q', $sortedGrouped['grouped_breakdown'][0]['label']);

        // Sacraments filter by clergy_id and sacrament_type
        $clergy1 = Clergy::create(['first_name' => 'Juan', 'last_name' => 'Cruz', 'title' => 'father', 'is_active' => true]);
        $clergy2 = Clergy::create(['first_name' => 'Jose', 'last_name' => 'Reyes', 'title' => 'father', 'is_active' => true]);
        $p1 = Person::create(['first_name' => 'Lino', 'last_name' => 'Uno', 'sex' => 'male']);
        $p2 = Person::create(['first_name' => 'Mina', 'last_name' => 'Dos', 'sex' => 'female']);

        SacramentalRecord::create([
            'originating_parish_id' => $this->parish->id,
            'person_id' => $p1->id,
            'performed_by_clergy_id' => $clergy1->id,
            'sacrament_type' => SacramentTypeEnum::BAPTISM,
            'event_date' => now()->toDateString(),
            'book_number' => 30,
            'page_number' => 1,
            'entry_number' => 1,
            'status' => 'registered',
        ]);
        SacramentalRecord::create([
            'originating_parish_id' => $this->parish->id,
            'person_id' => $p2->id,
            'performed_by_clergy_id' => $clergy2->id,
            'sacrament_type' => SacramentTypeEnum::CONFIRMATION,
            'event_date' => now()->toDateString(),
            'book_number' => 30,
            'page_number' => 1,
            'entry_number' => 2,
            'status' => 'registered',
        ]);

        $sacFiltered = $service->getSacramentAnalytics($this->parish->id, [
            'clergy_id' => $clergy1->id,
            'sacrament_type' => 'baptism',
        ]);
        $this->assertEquals(1, $sacFiltered['appointments']['completed']['baptism']);
        $this->assertEquals(0, $sacFiltered['appointments']['completed']['confirmation']);
    }

    public function test_analytics_csv_export_respects_filters_scoping_and_logs_audit(): void
    {
        $cash = ChartOfAccount::create(['code' => '1102', 'title' => 'Cash on Hand', 'type' => 'asset', 'is_active' => true]);
        $rev = ChartOfAccount::create(['code' => '4100', 'title' => 'Mass Collections', 'type' => 'revenue', 'is_active' => true]);

        $otherParish = Parish::create(['name' => 'Outside Parish', 'vicariate_id' => $this->parish->vicariate_id, 'is_active' => true]);

        $rOwn = Transaction::create([
            'parish_id' => $this->parish->id,
            'reference_no' => 'OR-CSV-1',
            'transaction_date' => '2026-11-10',
            'type' => 'receipt',
            'contact_name' => 'Parish Donor',
            'status' => 'posted',
            'prepared_by' => $this->staff->id,
        ]);
        TransactionLine::create(['transaction_id' => $rOwn->id, 'chart_of_account_id' => $rev->id, 'debit_amount' => 0, 'credit_amount' => 3200]);
        TransactionLine::create(['transaction_id' => $rOwn->id, 'chart_of_account_id' => $cash->id, 'debit_amount' => 3200, 'credit_amount' => 0]);

        $rOther = Transaction::create([
            'parish_id' => $otherParish->id,
            'reference_no' => 'OR-CSV-2',
            'transaction_date' => '2026-11-10',
            'type' => 'receipt',
            'contact_name' => 'Other Donor',
            'status' => 'posted',
            'prepared_by' => $this->staff->id,
        ]);
        TransactionLine::create(['transaction_id' => $rOther->id, 'chart_of_account_id' => $rev->id, 'debit_amount' => 0, 'credit_amount' => 9999]);
        TransactionLine::create(['transaction_id' => $rOther->id, 'chart_of_account_id' => $cash->id, 'debit_amount' => 9999, 'credit_amount' => 0]);

        $response = $this->actingAs($this->staff)->get('/analytics/export/csv?section=finance&period=year&year=2026&parish_id='.$otherParish->id);

        $response->assertOk();
        $this->assertStringContainsString('text/csv', (string) $response->headers->get('content-type'));

        $csv = $response->streamedContent();
        $this->assertStringContainsString('ARCHDIOCESE OF LIPA - RCAL PIMS ANALYTICS REPORT', $csv);
        $this->assertStringContainsString($this->parish->name, $csv);
        $this->assertStringContainsString('3200.00', $csv);
        $this->assertStringNotContainsString('9999.00', $csv);

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $this->staff->id,
            'action' => AuditActionEnum::EXPORT->value,
        ]);
    }

    public function test_analytics_printable_report_renders_and_blocks_parishioners(): void
    {
        $parishioner = User::create([
            'username' => 'parishioner_rpt',
            'email' => 'p_rpt@rcal.ph',
            'role' => RoleEnum::PARISHIONER,
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);

        $this->actingAs($parishioner)
            ->get('/analytics/report')
            ->assertForbidden();

        $chancery = User::create([
            'username' => 'chancery_rpt',
            'email' => 'chancery_rpt@rcal.ph',
            'role' => RoleEnum::CHANCERY,
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);

        $response = $this->actingAs($chancery)->get('/analytics/report?section=all&period=year&year=2026');

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Analytics/Report')
            ->where('reportMeta.section', 'all')
            ->where('reportMeta.scopeLabel', 'All Parishes (Archdiocese-Wide)')
            ->where('reportMeta.periodLabel', 'Calendar Year 2026')
            ->has('sacraments')
            ->has('finance')
            ->has('allParishesComparison')
        );

        $this->assertTrue(AuditLog::query()
            ->where('user_id', $chancery->id)
            ->where('action', AuditActionEnum::PRINT)
            ->exists());
    }
}
