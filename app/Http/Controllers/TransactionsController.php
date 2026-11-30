<?php

namespace App\Http\Controllers;

use App\Enums\AuditActionEnum;
use App\Models\ChartOfAccount;
use App\Models\Parish;
use App\Models\Transaction;
use App\Models\User;
use App\Services\AuditService;
use App\Services\DataTableService;
use App\Services\ParishScopingService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class TransactionsController extends Controller
{
    public function __construct(
        protected DataTableService $dataTable
    ) {}

    /**
     * Display the Parish Unified Financial Ledger for Reference & Cross-Checking.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        $likeOp = $this->dataTable->likeOperator();

        // Multi-tenant parish scoping
        $scopedParish = ParishScopingService::visibleParish($user);
        $parishId = $scopedParish?->id ?? $user->home_parish_id;

        $search = trim((string) $request->query('search', ''));
        $type = (string) $request->query('type', 'all');
        $status = (string) $request->query('status', 'all');
        $accountId = (string) $request->query('account_id', '');
        $preparedBy = (string) $request->query('prepared_by', '');
        $dateFrom = (string) $request->query('date_from', '');
        $dateTo = (string) $request->query('date_to', '');
        $amountMin = $request->filled('amount_min') ? (string) $request->query('amount_min') : '';
        $amountMax = $request->filled('amount_max') ? (string) $request->query('amount_max') : '';

        $query = Transaction::query()
            ->with(['lines.account', 'preparer', 'parish'])
            ->withSum('lines as total_amount', 'debit_amount')
            ->when(! $user->isArchdioceseWide() && $parishId, function ($q) use ($parishId): void {
                $q->where('parish_id', $parishId);
            });

        if ($search !== '') {
            $query->where(function ($q) use ($search, $likeOp): void {
                $q->where('reference_no', $likeOp, "%{$search}%")
                    ->orWhere('contact_name', $likeOp, "%{$search}%")
                    ->orWhere('description', $likeOp, "%{$search}%");
            });
        }

        if ($type !== 'all' && $type !== '') {
            $query->where('type', $type);
        }

        if ($status !== 'all' && $status !== '') {
            $query->where('status', $status);
        }

        if ($accountId !== '') {
            $query->whereHas('lines', fn ($lq) => $lq->where('chart_of_account_id', (int) $accountId));
        }

        if ($preparedBy !== '') {
            $query->where('prepared_by', (int) $preparedBy);
        }

        if ($dateFrom !== '') {
            $query->whereDate('transaction_date', '>=', $dateFrom);
        }

        if ($dateTo !== '') {
            $query->whereDate('transaction_date', '<=', $dateTo);
        }

        if ($amountMin !== '') {
            $query->whereRaw(
                '(SELECT COALESCE(SUM(tl_min.debit_amount), 0) FROM transaction_lines tl_min WHERE tl_min.transaction_id = transactions.id) >= CAST(? AS DECIMAL(15, 2))',
                [(float) $amountMin]
            );
        }

        if ($amountMax !== '') {
            $query->whereRaw(
                '(SELECT COALESCE(SUM(tl_max.debit_amount), 0) FROM transaction_lines tl_max WHERE tl_max.transaction_id = transactions.id) <= CAST(? AS DECIMAL(15, 2))',
                [(float) $amountMax]
            );
        }

        $tableState = $this->dataTable->resolveState($request, [
            'sortable' => ['transaction_date', 'reference_no', 'type', 'contact_name', 'total_amount', 'status', 'prepared_by'],
            'groupable' => ['month', 'type', 'status', 'encoder'],
            'defaultSort' => 'transaction_date',
            'defaultDirection' => 'desc',
            'defaultPerPage' => 20,
        ]);

        $monthExpr = $this->dataTable->monthExpression('transactions.transaction_date');
        $txTotalSql = 'COALESCE((SELECT SUM(tl_sum.debit_amount) FROM transaction_lines tl_sum WHERE tl_sum.transaction_id = transactions.id), 0)';

        $groupSummaries = $this->dataTable->summarizeGroups($query, $tableState['group_by'], [
            'month' => [
                'select' => $monthExpr,
                'label' => fn (?string $k): string => $k ?: 'Undated',
                'metrics' => [
                    'inflow' => "SUM(CASE WHEN transactions.type IN ('receipt', 'deposit') THEN {$txTotalSql} ELSE 0 END)",
                    'outflow' => "SUM(CASE WHEN transactions.type = 'check' THEN {$txTotalSql} ELSE 0 END)",
                ],
            ],
            'type' => [
                'select' => 'transactions.type',
                'label' => fn (?string $k): string => match ($k) {
                    'receipt' => 'Official Receipts (Inflow)',
                    'check' => 'Check Vouchers (Outflow)',
                    'deposit' => 'Bank Deposits',
                    default => ucfirst($k ?: 'Unknown'),
                },
                'metrics' => [
                    'inflow' => "SUM(CASE WHEN transactions.type IN ('receipt', 'deposit') THEN {$txTotalSql} ELSE 0 END)",
                    'outflow' => "SUM(CASE WHEN transactions.type = 'check' THEN {$txTotalSql} ELSE 0 END)",
                ],
            ],
            'status' => [
                'select' => "COALESCE(transactions.status, 'posted')",
                'label' => fn (?string $k): string => strtoupper($k ?: 'POSTED'),
                'metrics' => [
                    'inflow' => "SUM(CASE WHEN transactions.type IN ('receipt', 'deposit') THEN {$txTotalSql} ELSE 0 END)",
                    'outflow' => "SUM(CASE WHEN transactions.type = 'check' THEN {$txTotalSql} ELSE 0 END)",
                ],
            ],
            'encoder' => [
                'select' => "COALESCE(NULLIF(users.display_name, ''), users.username, 'Parish Secretariat')",
                'joins' => fn (Builder $q) => $q->leftJoin('users', 'transactions.prepared_by', '=', 'users.id'),
                'metrics' => [
                    'inflow' => "SUM(CASE WHEN transactions.type IN ('receipt', 'deposit') THEN {$txTotalSql} ELSE 0 END)",
                    'outflow' => "SUM(CASE WHEN transactions.type = 'check' THEN {$txTotalSql} ELSE 0 END)",
                ],
            ],
        ]);

        $this->dataTable->apply(
            $query,
            $tableState,
            sortableMap: [
                'transaction_date' => 'transactions.transaction_date',
                'reference_no' => 'transactions.reference_no',
                'type' => 'transactions.type',
                'contact_name' => 'transactions.contact_name',
                'total_amount' => 'total_amount',
                'status' => 'transactions.status',
                'prepared_by' => fn (Builder $q, string $dir) => $q->orderByRaw(
                    "(SELECT COALESCE(NULLIF(display_name, ''), username, '') FROM users WHERE users.id = transactions.prepared_by) {$dir}"
                ),
            ],
            groupableMap: [
                'month' => fn (Builder $q) => $q->orderByRaw("{$monthExpr} DESC"),
                'type' => fn (Builder $q) => $q->orderBy('transactions.type', 'asc'),
                'status' => fn (Builder $q) => $q->orderBy('transactions.status', 'asc'),
                'encoder' => fn (Builder $q) => $q->orderByRaw(
                    "(SELECT COALESCE(NULLIF(display_name, ''), username, 'Parish Secretariat') FROM users WHERE users.id = transactions.prepared_by) ASC"
                ),
            ]
        );

        $transactions = $query->paginate($tableState['per_page'])->withQueryString();

        // Chart of Accounts for Official Receipt form and filtering
        $accounts = ChartOfAccount::where('is_active', true)
            ->orderBy('code')
            ->get(['id', 'code', 'title', 'type', 'default_amount', 'is_active']);

        $encoders = User::query()
            ->whereIn('id', Transaction::query()
                ->when(! $user->isArchdioceseWide() && $parishId, fn ($q) => $q->where('parish_id', $parishId))
                ->whereNotNull('prepared_by')
                ->distinct()
                ->pluck('prepared_by'))
            ->orderBy('display_name')
            ->get(['id', 'display_name', 'username']);

        // Generate suggested next OR number (OR-YYYY-XXXX)
        $year = date('Y');
        $prefixOr = "OR-{$year}-";
        $latestOr = Transaction::where('reference_no', 'like', "{$prefixOr}%")
            ->orderByDesc('id')
            ->value('reference_no');

        $nextOrSeq = 1;
        if ($latestOr && preg_match('/-(\d+)$/', $latestOr, $matches)) {
            $nextOrSeq = (int) $matches[1] + 1;
        }
        $suggestedOr = sprintf('%s%04d', $prefixOr, $nextOrSeq);

        // Generate suggested next CV number (CV-YYYY-XXXX)
        $prefixCv = "CV-{$year}-";
        $latestCv = Transaction::where('reference_no', 'like', "{$prefixCv}%")
            ->orderByDesc('id')
            ->value('reference_no');

        $nextCvSeq = 1;
        if ($latestCv && preg_match('/-(\d+)$/', $latestCv, $matches)) {
            $nextCvSeq = (int) $matches[1] + 1;
        }
        $suggestedCv = sprintf('%s%04d', $prefixCv, $nextCvSeq);

        // Headline financial KPIs for reference & cross-checking
        $kpiQuery = Transaction::query()
            ->when(! $user->isArchdioceseWide() && $parishId, fn ($q) => $q->where('parish_id', $parishId));

        $totalReceipts = (clone $kpiQuery)
            ->where('type', 'receipt')
            ->with('lines')
            ->get()
            ->sum(fn ($t) => $t->totalCredit());

        $totalExpenses = (clone $kpiQuery)
            ->where('type', 'check')
            ->with('lines')
            ->get()
            ->sum(fn ($t) => $t->totalCredit());

        $totalTransactionsCount = (clone $kpiQuery)->count();
        $totalReceiptsCount = (clone $kpiQuery)->where('type', 'receipt')->count();
        $totalChecksCount = (clone $kpiQuery)->where('type', 'check')->count();

        $thisMonthInflows = (clone $kpiQuery)
            ->where('type', 'receipt')
            ->whereMonth('transaction_date', date('m'))
            ->whereYear('transaction_date', date('Y'))
            ->with('lines')
            ->get()
            ->sum(fn ($t) => $t->totalCredit());

        $thisMonthOutflows = (clone $kpiQuery)
            ->where('type', 'check')
            ->whereMonth('transaction_date', date('m'))
            ->whereYear('transaction_date', date('Y'))
            ->with('lines')
            ->get()
            ->sum(fn ($t) => $t->totalCredit());

        $netCashFlow = $totalReceipts - $totalExpenses;

        return Inertia::render('Ledger/Index', [
            'transactions' => $transactions,
            'accounts' => $accounts,
            'encoders' => $encoders,
            'suggestedOr' => $suggestedOr,
            'suggestedCv' => $suggestedCv,
            'filters' => [
                'search' => $search,
                'type' => $type,
                'status' => $status,
                'account_id' => $accountId,
                'prepared_by' => $preparedBy,
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
                'amount_min' => $amountMin,
                'amount_max' => $amountMax,
            ],
            'tableState' => $tableState,
            'groupSummaries' => $groupSummaries,
            'kpis' => [
                'totalReceipts' => (float) $totalReceipts,
                'totalExpenses' => (float) $totalExpenses,
                'totalTransactions' => $totalTransactionsCount,
                'totalReceiptsCount' => $totalReceiptsCount,
                'totalChecksCount' => $totalChecksCount,
                'thisMonthInflows' => (float) $thisMonthInflows,
                'thisMonthOutflows' => (float) $thisMonthOutflows,
                'netCashFlow' => (float) $netCashFlow,
            ],
            'currentParish' => $scopedParish ?? ($parishId ? Parish::find($parishId) : null),
        ]);
    }

    /**
     * Store a new immutable double-entry transaction (Official Receipt).
     * Once recorded, the transaction appears immediately in the records for cross-checking.
     */
    public function store(Request $request): RedirectResponse
    {
        // 1. Basic Validation
        $validated = $request->validate([
            'reference_no' => 'required|string|max:80|unique:transactions,reference_no',
            'transaction_date' => 'required|date',
            'contact_name' => 'required|string|max:255',
            'description' => 'nullable|string|max:1000',
            'type' => 'required|in:receipt,check,deposit',
            'lines.credits' => 'required|array|min:1',
            'lines.debits' => 'required|array|min:1',
            'lines.credits.*.amount' => 'required|numeric|min:0.01',
            'lines.debits.*.amount' => 'required|numeric|min:0.01',
        ]);

        // Flexible support for either account_id or chart_of_account_id
        foreach (['credits', 'debits'] as $side) {
            foreach ($request->input("lines.{$side}", []) as $index => $line) {
                $accountId = $line['account_id'] ?? $line['chart_of_account_id'] ?? null;
                if (! $accountId || ! ChartOfAccount::where('id', $accountId)->exists()) {
                    throw ValidationException::withMessages([
                        "lines.{$side}.{$index}.account_id" => 'A valid Chart of Account must be selected.',
                    ]);
                }
            }
        }

        // 2. Strict Server-Side Balancing Check (Double-entry equality)
        $totalCredits = collect($request->input('lines.credits'))->sum('amount');
        $totalDebits = collect($request->input('lines.debits'))->sum('amount');

        // Use a small epsilon (0.001) for floating-point comparison safety
        if (abs($totalCredits - $totalDebits) > 0.001) {
            throw ValidationException::withMessages([
                'balance' => 'Transaction rejected: Total Credits and Total Debits do not match.',
            ]);
        }

        // Multi-tenant Parish determination
        $user = $request->user();
        $parishId = $user->home_parish_id ?? Parish::where('is_active', true)->value('id');

        // 3. Database Transaction (Atomic, Immutable Record)
        $transaction = DB::transaction(function () use ($validated, $request, $user, $parishId) {
            // Create the Immutable Header - automatically marked as recorded ('posted')
            $txn = Transaction::create([
                'parish_id' => $parishId,
                'reference_no' => $validated['reference_no'],
                'transaction_date' => $validated['transaction_date'],
                'type' => $validated['type'],
                'contact_name' => $validated['contact_name'],
                'description' => $validated['description'] ?? null,
                'status' => 'posted',
                'prepared_by' => $user->id,
            ]);

            // Save Credit Lines (Revenues / Inflow)
            foreach ($request->input('lines.credits') as $line) {
                $accountId = $line['account_id'] ?? $line['chart_of_account_id'];
                $txn->lines()->create([
                    'chart_of_account_id' => $accountId,
                    'credit_amount' => $line['amount'],
                    'debit_amount' => 0,
                    'notes' => $line['notes'] ?? null,
                ]);
            }

            // Save Debit Lines (Assets / Bank / Cash)
            foreach ($request->input('lines.debits') as $line) {
                $accountId = $line['account_id'] ?? $line['chart_of_account_id'];
                $txn->lines()->create([
                    'chart_of_account_id' => $accountId,
                    'debit_amount' => $line['amount'],
                    'credit_amount' => 0,
                    'notes' => $line['notes'] ?? null,
                ]);
            }

            return $txn;
        });

        // Audit Trail Compliance (RA 10173 & Archdiocesan Financial Controls)
        $isCheck = ($validated['type'] === 'check');
        $typeLabel = $isCheck ? 'Check Voucher' : ($validated['type'] === 'deposit' ? 'Deposit' : 'Official Receipt');
        $directionLabel = $isCheck ? 'to payee' : 'from';

        AuditService::log(
            $request,
            AuditActionEnum::CREATE,
            'transaction',
            $transaction->id,
            "Transcribed immutable {$typeLabel} {$transaction->reference_no} amounting to ₱".number_format($totalCredits, 2)." {$directionLabel} {$transaction->contact_name}"
        );

        // 4. Return to the Ledger Dashboard
        return redirect()->route('ledger.index')
            ->with('success', "{$typeLabel} {$transaction->reference_no} recorded successfully. Entry is now inscribed in the parish ledger.");
    }
}
