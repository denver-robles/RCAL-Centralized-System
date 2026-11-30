<?php

namespace App\Http\Controllers;

use App\Enums\AuditActionEnum;
use App\Models\AccessLog;
use App\Models\AuditLog;
use App\Services\AuditService;
use App\Services\DataTableService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AuditController extends Controller
{
    public function __construct(
        protected DataTableService $dataTable
    ) {}

    /**
     * Display Chancery Curia audit logs and RA 10173 access trail.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();

        if (! $user->isArchdioceseWide()) {
            abort(403, 'Archdiocesan Curia audit logs are reserved for Chancery and System Administrators.');
        }

        $likeOp = $this->dataTable->likeOperator();
        $tab = (string) $request->query('tab', 'audit');

        $auditSearch = trim((string) ($request->query('audit_search') ?? $request->query('search', '')));
        $action = (string) ($request->query('audit_action') ?? $request->query('action', 'all'));
        $auditDateFrom = (string) $request->query('audit_date_from', '');
        $auditDateTo = (string) $request->query('audit_date_to', '');

        $auditQuery = AuditLog::query()->with('user');
        if ($action !== 'all' && $action !== '') {
            $auditQuery->where('action', $action);
        }
        if ($auditDateFrom !== '') {
            $auditQuery->whereDate('created_at', '>=', $auditDateFrom);
        }
        if ($auditDateTo !== '') {
            $auditQuery->whereDate('created_at', '<=', $auditDateTo);
        }
        if ($auditSearch !== '') {
            $auditQuery->where(function ($q) use ($auditSearch, $likeOp): void {
                $q->where('note', $likeOp, "%{$auditSearch}%")
                    ->orWhere('subject_type', $likeOp, "%{$auditSearch}%")
                    ->orWhere('actor_username', $likeOp, "%{$auditSearch}%")
                    ->orWhere('ip_address', $likeOp, "%{$auditSearch}%");
            });
        }

        $auditState = $this->dataTable->resolveState($request, [
            'prefix' => 'audit_',
            'sortable' => ['created_at', 'action', 'actor_username', 'subject_type', 'ip_address'],
            'groupable' => ['action', 'actor', 'date'],
            'defaultSort' => 'created_at',
            'defaultDirection' => 'desc',
            'defaultPerPage' => 25,
            'pageName' => 'audit_page',
        ]);

        $auditDateExpr = $this->dataTable->dateExpression('audit_logs.created_at');

        $auditGroupSummaries = $this->dataTable->summarizeGroups($auditQuery, $auditState['group_by'], [
            'action' => [
                'select' => 'audit_logs.action',
            ],
            'actor' => [
                'select' => "COALESCE(NULLIF(audit_logs.actor_username, ''), 'System / Guest')",
            ],
            'date' => [
                'select' => $auditDateExpr,
            ],
        ]);

        $this->dataTable->apply(
            $auditQuery,
            $auditState,
            sortableMap: [
                'created_at' => 'audit_logs.created_at',
                'action' => 'audit_logs.action',
                'actor_username' => 'audit_logs.actor_username',
                'subject_type' => 'audit_logs.subject_type',
                'ip_address' => 'audit_logs.ip_address',
            ],
            groupableMap: [
                'action' => fn (Builder $q) => $q->orderBy('audit_logs.action', 'asc'),
                'actor' => fn (Builder $q) => $q->orderByRaw("COALESCE(audit_logs.actor_username, 'System') ASC"),
                'date' => fn (Builder $q) => $q->orderByRaw("{$auditDateExpr} DESC"),
            ]
        );

        $auditLogs = $auditQuery->paginate($auditState['per_page'], ['*'], 'audit_page')->withQueryString();

        // Confidential Access Trail (RA 10173)
        $accessSearch = trim((string) ($request->query('access_search') ?? $request->query('search', '')));
        $accessDateFrom = (string) $request->query('access_date_from', '');
        $accessDateTo = (string) $request->query('access_date_to', '');

        $accessQuery = AccessLog::query()->with(['user', 'record']);
        if ($accessDateFrom !== '') {
            $accessQuery->whereDate('created_at', '>=', $accessDateFrom);
        }
        if ($accessDateTo !== '') {
            $accessQuery->whereDate('created_at', '<=', $accessDateTo);
        }
        if ($accessSearch !== '') {
            $accessQuery->where(function ($q) use ($accessSearch, $likeOp): void {
                $q->where('action', $likeOp, "%{$accessSearch}%")
                    ->orWhere('ip_address', $likeOp, "%{$accessSearch}%")
                    ->orWhereHas('user', function ($uq) use ($accessSearch, $likeOp): void {
                        $uq->where('username', $likeOp, "%{$accessSearch}%")
                            ->orWhere('display_name', $likeOp, "%{$accessSearch}%");
                    });
            });
        }

        $accessState = $this->dataTable->resolveState($request, [
            'prefix' => 'access_',
            'sortable' => ['created_at', 'user_name', 'action', 'ip_address'],
            'groupable' => ['action', 'user', 'date'],
            'defaultSort' => 'created_at',
            'defaultDirection' => 'desc',
            'defaultPerPage' => 25,
            'pageName' => 'access_page',
        ]);

        $accessDateExpr = $this->dataTable->dateExpression('access_logs.created_at');

        $accessGroupSummaries = $this->dataTable->summarizeGroups($accessQuery, $accessState['group_by'], [
            'action' => [
                'select' => "COALESCE(access_logs.action, 'view')",
            ],
            'user' => [
                'select' => "COALESCE(NULLIF(users.display_name, ''), users.username, 'Unknown User')",
                'joins' => fn (Builder $q) => $q->leftJoin('users', 'access_logs.user_id', '=', 'users.id'),
            ],
            'date' => [
                'select' => $accessDateExpr,
            ],
        ]);

        $this->dataTable->apply(
            $accessQuery,
            $accessState,
            sortableMap: [
                'created_at' => 'access_logs.created_at',
                'user_name' => fn (Builder $q, string $dir) => $q->orderByRaw(
                    "(SELECT COALESCE(NULLIF(display_name, ''), username, '') FROM users WHERE users.id = access_logs.user_id) {$dir}"
                ),
                'action' => 'access_logs.action',
                'ip_address' => 'access_logs.ip_address',
            ],
            groupableMap: [
                'action' => fn (Builder $q) => $q->orderBy('access_logs.action', 'asc'),
                'user' => fn (Builder $q) => $q->orderByRaw(
                    "(SELECT COALESCE(NULLIF(display_name, ''), username, 'Unknown User') FROM users WHERE users.id = access_logs.user_id) ASC"
                ),
                'date' => fn (Builder $q) => $q->orderByRaw("{$accessDateExpr} DESC"),
            ]
        );

        $accessLogs = $accessQuery->paginate($accessState['per_page'], ['*'], 'access_page')->withQueryString();

        return Inertia::render('Audit/Index', [
            'auditLogs' => $auditLogs,
            'accessLogs' => $accessLogs,
            'filters' => [
                'tab' => $tab,
                'audit_search' => $auditSearch,
                'audit_action' => $action,
                'audit_date_from' => $auditDateFrom,
                'audit_date_to' => $auditDateTo,
                'access_search' => $accessSearch,
                'access_date_from' => $accessDateFrom,
                'access_date_to' => $accessDateTo,
                'action' => $action,
                'search' => $auditSearch,
            ],
            'auditTableState' => $auditState,
            'accessTableState' => $accessState,
            'auditGroupSummaries' => $auditGroupSummaries,
            'accessGroupSummaries' => $accessGroupSummaries,
        ]);
    }

    /**
     * Manually execute the 1-year (365-day) retention policy to prune older audit logs.
     */
    public function prune(Request $request): RedirectResponse
    {
        $user = $request->user();

        if (! $user->isArchdioceseWide()) {
            abort(403, 'Unauthorized.');
        }

        $days = (int) $request->input('days', 365);
        $cutoff = now()->subDays($days);
        $count = AuditLog::where('created_at', '<', $cutoff)->delete();

        AuditService::log(
            $request,
            AuditActionEnum::DELETE,
            'audit_logs',
            null,
            "Chancery Administrator {$user->username} executed {$days}-day accountability retention purge, removing {$count} audit entries."
        );

        return redirect()->route('audit.index')
            ->with('success', "Accountability retention policy executed: {$count} audit log entries older than {$days} days were pruned.");
    }
}
