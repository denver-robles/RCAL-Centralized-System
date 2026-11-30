<?php

namespace App\Http\Controllers;

use App\Enums\AuditActionEnum;
use App\Models\Parish;
use App\Models\User;
use App\Services\AuditService;
use App\Services\DataTableService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    public function __construct(
        protected DataTableService $dataTable
    ) {}

    /**
     * Display the Account Directory.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', User::class);

        $user = $request->user();
        $likeOp = $this->dataTable->likeOperator();

        $search = trim((string) $request->query('search', ''));
        $role = (string) $request->query('role', 'all');
        $parishId = (string) $request->query('parish_id', '');
        $status = (string) $request->query('status', 'all');

        $query = User::query()->with('homeParish');

        if (! $user->isArchdioceseWide()) {
            $query->where('home_parish_id', $user->home_parish_id);
        } elseif ($parishId !== '') {
            $query->where('home_parish_id', (int) $parishId);
        }

        if ($search !== '') {
            $query->where(function ($q) use ($search, $likeOp): void {
                $q->where('username', $likeOp, "%{$search}%")
                    ->orWhere('display_name', $likeOp, "%{$search}%")
                    ->orWhere('email', $likeOp, "%{$search}%")
                    ->orWhere('phone', $likeOp, "%{$search}%");
            });
        }

        if ($role !== 'all' && $role !== '') {
            $query->where('role', $role);
        }

        if ($status === 'active') {
            $query->where('is_active', true);
        } elseif ($status === 'inactive') {
            $query->where('is_active', false);
        }

        $tableState = $this->dataTable->resolveState($request, [
            'sortable' => ['display_name', 'role', 'email', 'parish_name', 'is_active', 'id'],
            'groupable' => ['role', 'parish', 'status'],
            'defaultSort' => 'id',
            'defaultDirection' => 'desc',
            'defaultPerPage' => 20,
        ]);

        $groupSummaries = $this->dataTable->summarizeGroups($query, $tableState['group_by'], [
            'role' => [
                'select' => 'users.role',
                'label' => fn (?string $k): string => ucwords(str_replace('_', ' ', $k ?: 'user')),
            ],
            'parish' => [
                'select' => "COALESCE(p.name, 'Archdiocese Curia / Unassigned')",
                'joins' => fn (Builder $q) => $q->leftJoin('parishes as p', 'users.home_parish_id', '=', 'p.id'),
            ],
            'status' => [
                'select' => "CASE WHEN users.is_active THEN 'active' ELSE 'inactive' END",
                'label' => fn (?string $k): string => $k === 'active' ? 'Active Accounts' : 'Inactive Accounts',
            ],
        ]);

        $this->dataTable->apply(
            $query,
            $tableState,
            sortableMap: [
                'display_name' => fn (Builder $q, string $dir) => $q->orderByRaw("COALESCE(NULLIF(users.display_name, ''), users.username) {$dir}"),
                'role' => 'users.role',
                'email' => 'users.email',
                'parish_name' => fn (Builder $q, string $dir) => $q->orderByRaw(
                    "(SELECT COALESCE(name, 'Archdiocese Curia') FROM parishes WHERE parishes.id = users.home_parish_id) {$dir}"
                ),
                'is_active' => 'users.is_active',
                'id' => 'users.id',
            ],
            groupableMap: [
                'role' => fn (Builder $q) => $q->orderBy('users.role', 'asc'),
                'parish' => fn (Builder $q) => $q->orderByRaw(
                    "(SELECT COALESCE(name, 'Archdiocese Curia') FROM parishes WHERE parishes.id = users.home_parish_id) ASC"
                ),
                'status' => fn (Builder $q) => $q->orderByDesc('users.is_active'),
            ]
        );

        $users = $query->paginate($tableState['per_page'])->withQueryString();

        $parishes = $user->isArchdioceseWide()
            ? Parish::query()->where('is_active', true)->orderBy('name')->get(['id', 'name'])
            : collect();

        return Inertia::render('Users/Index', [
            'users' => $users,
            'parishes' => $parishes,
            'filters' => [
                'search' => $search,
                'role' => $role,
                'parish_id' => $parishId,
                'status' => $status,
            ],
            'tableState' => $tableState,
            'groupSummaries' => $groupSummaries,
            'currentUserId' => $user->id,
        ]);
    }

    /**
     * Delete / Deactivate a user account with audit trail and self-deletion guard.
     */
    public function destroy(Request $request, User $user): RedirectResponse
    {
        $actor = $request->user();

        if ($user->id === $actor->id) {
            return redirect()->back()->with('error', 'You cannot delete your own active administrator account.');
        }

        Gate::authorize('delete', $user);

        $deletedUsername = $user->username;
        $deletedRole = $user->role?->value ?? 'unknown';

        // Soft delete user to retain referential integrity with canonical annotations & audit trails
        $user->delete();

        AuditService::log(
            $request,
            AuditActionEnum::DELETE,
            'user',
            $user->id,
            "Account {$deletedUsername} ({$deletedRole}) soft-deleted by {$actor->username}"
        );

        return redirect()->route('users.index')
            ->with('success', "Account '{$deletedUsername}' has been successfully deleted.");
    }
}
