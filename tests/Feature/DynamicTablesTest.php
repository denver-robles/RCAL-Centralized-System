<?php

namespace Tests\Feature;

use App\Enums\AuditActionEnum;
use App\Enums\DocumentRequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\SacramentTypeEnum;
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
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DynamicTablesTest extends TestCase
{
    use RefreshDatabase;

    protected Parish $parish;

    protected User $staff;

    protected User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $vicariate = Vicariate::create(['name' => 'Test Vicariate']);
        $this->parish = Parish::create([
            'name' => 'St. Joseph Parish',
            'vicariate_id' => $vicariate->id,
            'is_active' => true,
        ]);

        $this->staff = User::create([
            'username' => 'dt_staff',
            'display_name' => 'Staff Encoder',
            'email' => 'dt_staff@rcal.ph',
            'role' => RoleEnum::PARISH_STAFF,
            'home_parish_id' => $this->parish->id,
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);

        $this->admin = User::create([
            'username' => 'dt_admin',
            'display_name' => 'Curia Admin',
            'email' => 'dt_admin@rcal.ph',
            'role' => RoleEnum::ADMIN,
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);
    }

    public function test_records_table_supports_filtering_sorting_grouping_and_per_page(): void
    {
        $clergy = Clergy::create(['first_name' => 'Pedro', 'last_name' => 'Santos', 'title' => 'father', 'is_active' => true]);
        $p1 = Person::create(['first_name' => 'Alvin', 'last_name' => 'Alvarez', 'sex' => 'male']);
        $p2 = Person::create(['first_name' => 'Zelda', 'last_name' => 'Zulueta', 'sex' => 'female']);

        SacramentalRecord::create([
            'originating_parish_id' => $this->parish->id,
            'person_id' => $p2->id,
            'performed_by_clergy_id' => $clergy->id,
            'sacrament_type' => SacramentTypeEnum::BAPTISM,
            'event_date' => '2025-05-10',
            'book_number' => 2,
            'page_number' => 1,
            'entry_number' => 1,
            'status' => 'registered',
        ]);

        SacramentalRecord::create([
            'originating_parish_id' => $this->parish->id,
            'person_id' => $p1->id,
            'performed_by_clergy_id' => $clergy->id,
            'sacrament_type' => SacramentTypeEnum::CONFIRMATION,
            'event_date' => '2026-01-15',
            'book_number' => 1,
            'page_number' => 1,
            'entry_number' => 2,
            'status' => 'registered',
        ]);

        $response = $this->actingAs($this->staff)->get(
            "/records?sort=person_name&direction=asc&group_by=sacrament_type&per_page=15&clergy_id={$clergy->id}"
        );

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Records/Index')
            ->where('tableState.sort', 'person_name')
            ->where('tableState.direction', 'asc')
            ->where('tableState.group_by', 'sacrament_type')
            ->where('tableState.per_page', 15)
            ->has('groupSummaries', 2)
            ->where('records.total', 2)
            ->where('records.data.0.sacrament_type', 'baptism')
            ->where('records.data.1.sacrament_type', 'confirmation')
        );
    }

    public function test_record_group_summary_does_not_select_ungrouped_record_columns(): void
    {
        $person = Person::create(['first_name' => 'Group', 'last_name' => 'Summary', 'sex' => 'male']);
        SacramentalRecord::create([
            'originating_parish_id' => $this->parish->id,
            'person_id' => $person->id,
            'sacrament_type' => SacramentTypeEnum::BAPTISM,
            'event_date' => '2025-05-10',
            'book_number' => 1,
            'page_number' => 1,
            'entry_number' => 1,
            'status' => 'registered',
        ]);

        $groupSummarySql = null;
        DB::listen(function (QueryExecuted $query) use (&$groupSummarySql): void {
            if (str_contains($query->sql, 'group_count')) {
                $groupSummarySql = strtolower(str_replace('"', '', $query->sql));
            }
        });

        $this->actingAs($this->admin)->get('/records?group_by=parish')->assertOk();

        $this->assertNotNull($groupSummarySql);
        $this->assertStringNotContainsString('sacramental_records.*', $groupSummarySql);
    }

    public function test_ledger_table_supports_filters_sorting_and_grouped_financial_metrics(): void
    {
        $cash = ChartOfAccount::create(['code' => '1102', 'title' => 'Cash on Hand', 'type' => 'asset', 'is_active' => true]);
        $rev = ChartOfAccount::create(['code' => '4100', 'title' => 'Collections', 'type' => 'revenue', 'is_active' => true]);
        $exp = ChartOfAccount::create(['code' => '5201', 'title' => 'Utilities', 'type' => 'expense', 'is_active' => true]);

        $r = Transaction::create([
            'parish_id' => $this->parish->id,
            'reference_no' => 'OR-DT-1',
            'transaction_date' => '2026-10-05',
            'type' => 'receipt',
            'contact_name' => 'Donor A',
            'status' => 'posted',
            'prepared_by' => $this->staff->id,
        ]);
        TransactionLine::create(['transaction_id' => $r->id, 'chart_of_account_id' => $rev->id, 'debit_amount' => 0, 'credit_amount' => 1800]);
        TransactionLine::create(['transaction_id' => $r->id, 'chart_of_account_id' => $cash->id, 'debit_amount' => 1800, 'credit_amount' => 0]);

        $c = Transaction::create([
            'parish_id' => $this->parish->id,
            'reference_no' => 'CV-DT-1',
            'transaction_date' => '2026-10-12',
            'type' => 'check',
            'contact_name' => 'Electric Co',
            'status' => 'posted',
            'prepared_by' => $this->staff->id,
        ]);
        TransactionLine::create(['transaction_id' => $c->id, 'chart_of_account_id' => $exp->id, 'debit_amount' => 600, 'credit_amount' => 0]);
        TransactionLine::create(['transaction_id' => $c->id, 'chart_of_account_id' => $cash->id, 'debit_amount' => 0, 'credit_amount' => 600]);

        $response = $this->actingAs($this->staff)->get(
            '/ledger?sort=total_amount&direction=asc&group_by=month&per_page=25&amount_min=500'
        );

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Ledger/Index')
            ->where('tableState.sort', 'total_amount')
            ->where('tableState.direction', 'asc')
            ->where('tableState.group_by', 'month')
            ->where('tableState.per_page', 25)
            ->where('transactions.total', 2)
            ->where('groupSummaries.0.key', '2026-10')
            ->where('groupSummaries.0.count', 2)
            ->where('groupSummaries.0.metrics.inflow', 1800)
            ->where('groupSummaries.0.metrics.outflow', 600)
        );
    }

    public function test_certificates_dual_tables_preserve_independent_sort_and_group_prefixes(): void
    {
        $person = Person::create(['first_name' => 'Maria', 'last_name' => 'Clara', 'sex' => 'female']);
        $record = SacramentalRecord::create([
            'originating_parish_id' => $this->parish->id,
            'person_id' => $person->id,
            'sacrament_type' => SacramentTypeEnum::BAPTISM,
            'event_date' => '2020-02-01',
            'book_number' => 1,
            'page_number' => 1,
            'entry_number' => 1,
            'status' => 'registered',
        ]);

        CertificateRequest::create([
            'record_id' => $record->id,
            'requester_user_id' => $this->staff->id,
            'requester_name' => 'Requester Alpha',
            'purpose' => 'School',
            'certificate_number' => 'CERT-2026-001',
            'status' => 'pending',
        ]);

        DocumentRequest::create([
            'tracking_code' => 'TRK-DT-100',
            'parishioner_id' => $this->staff->id,
            'targeted_parish_id' => $this->parish->id,
            'sacrament_type' => 'baptism',
            'name_on_record' => 'Maria Clara',
            'purpose' => 'Work',
            'status' => DocumentRequestStatusEnum::UNDER_REVIEW,
        ]);

        $response = $this->actingAs($this->staff)->get(
            '/certificates?cert_sort=requester_name&cert_direction=asc&cert_group_by=status&doc_sort=tracking_code&doc_direction=desc&doc_group_by=sacrament_type'
        );

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Certificates/Index')
            ->where('certTableState.sort', 'requester_name')
            ->where('certTableState.direction', 'asc')
            ->where('certTableState.group_by', 'status')
            ->where('docTableState.sort', 'tracking_code')
            ->where('docTableState.direction', 'desc')
            ->where('docTableState.group_by', 'sacrament_type')
            ->has('certGroupSummaries', 1)
            ->has('docGroupSummaries', 1)
        );
    }

    public function test_schedules_clergy_users_and_audit_tables_support_sorting_and_grouping(): void
    {
        $clergy = Clergy::create(['first_name' => 'Jose', 'last_name' => 'Burgos', 'title' => 'father', 'is_active' => true]);

        SacramentSchedule::create([
            'parish_id' => $this->parish->id,
            'sacrament_type' => 'baptism',
            'title' => 'Baby Baptism',
            'requester_name' => 'Parent Uno',
            'presiding_clergy_id' => $clergy->id,
            'starts_at' => '2026-12-01 09:00:00',
            'ends_at' => '2026-12-01 10:00:00',
            'status' => 'confirmed',
            'payment_status' => 'paid',
            'payment_amount' => 800,
        ]);

        AuditLog::create([
            'user_id' => $this->admin->id,
            'actor_username' => $this->admin->username,
            'action' => AuditActionEnum::LOGIN,
            'note' => 'Admin logged in',
            'ip_address' => '127.0.0.1',
        ]);

        $this->actingAs($this->staff)
            ->get('/schedules?sort=requester_name&direction=asc&group_by=sacrament_type&payment_status=paid')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Schedules/Index')
                ->where('tableState.sort', 'requester_name')
                ->where('tableState.group_by', 'sacrament_type')
                ->where('schedules.total', 1)
                ->where('groupSummaries.0.metrics.paid_total', 800)
            );

        $this->actingAs($this->admin)
            ->get('/clergy?sort=ordination_date&direction=desc&group_by=title')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Clergy/Index')
                ->where('tableState.sort', 'ordination_date')
                ->where('tableState.group_by', 'title')
                ->where('groupSummaries', fn ($items) => count($items) >= 1)
            );

        $this->actingAs($this->admin)
            ->get('/users?sort=display_name&direction=asc&group_by=role&status=active')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Users/Index')
                ->where('tableState.sort', 'display_name')
                ->where('tableState.group_by', 'role')
                ->where('users.total', 2)
            );

        $this->actingAs($this->admin)
            ->get('/audit?audit_sort=actor_username&audit_direction=asc&audit_group_by=action&access_group_by=date')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Audit/Index')
                ->where('auditTableState.sort', 'actor_username')
                ->where('auditTableState.group_by', 'action')
                ->where('accessTableState.group_by', 'date')
                ->has('auditGroupSummaries', 1)
            );
    }
}
