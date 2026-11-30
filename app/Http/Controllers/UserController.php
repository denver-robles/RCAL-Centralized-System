<?php

namespace App\Http\Controllers;

use App\Enums\AuditActionEnum;
use App\Enums\RoleEnum;
use App\Models\Parish;
use App\Models\User;
use App\Services\AuditService;
use App\Services\DataTableService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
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
     * Register a new parish staff or diocesan account.
     */
    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('create', User::class);

        $email = strtolower(trim((string) $request->input('email', '')));
        $usernameInput = trim((string) $request->input('username', ''));
        $request->merge([
            'email' => $email,
            'username' => $usernameInput !== '' ? $usernameInput : null,
        ]);

        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:60'],
            'middle_name' => ['nullable', 'string', 'max:60'],
            'last_name' => ['required', 'string', 'max:60'],
            'username' => ['nullable', 'string', 'max:80', 'regex:/^[a-zA-Z0-9._-]+$/', Rule::unique('users', 'username')],
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique('users', 'email')],
            'phone' => ['nullable', 'string', 'max:30'],
            'role' => [
                'required',
                'string',
                Rule::in([
                    RoleEnum::PARISH_STAFF->value,
                    RoleEnum::CHANCERY->value,
                    RoleEnum::CLERGY->value,
                    RoleEnum::VIEWER->value,
                ]),
            ],
            'home_parish_id' => ['nullable', 'integer', 'exists:parishes,id', 'required_if:role,'.RoleEnum::PARISH_STAFF->value],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ], [
            'home_parish_id.required_if' => 'An assigned parish is required for Parish Staff accounts.',
        ]);

        $firstName = trim($validated['first_name']);
        $middleName = ! empty($validated['middle_name']) ? trim($validated['middle_name']) : null;
        $lastName = trim($validated['last_name']);
        $displayName = trim("{$firstName} ".($middleName ? "{$middleName} " : '').$lastName);

        if (! empty($validated['username'])) {
            $username = $validated['username'];
        } else {
            $baseUsername = Str::slug("{$firstName}.{$lastName}", '.');
            if ($baseUsername === '') {
                $baseUsername = explode('@', $validated['email'])[0];
            }
            $baseUsername = substr($baseUsername, 0, 60);

            $username = $baseUsername;
            $counter = 1;
            while (User::withTrashed()->where('username', $username)->exists()) {
                $username = $baseUsername.$counter;
                $counter++;
            }
        }

        $roleEnum = RoleEnum::from($validated['role']);
        $parishId = $roleEnum === RoleEnum::CHANCERY
            ? null
            : ($validated['home_parish_id'] ?? null);

        $created = User::create([
            'username' => $username,
            'email' => $validated['email'],
            'display_name' => $displayName,
            'first_name' => $firstName,
            'middle_name' => $middleName,
            'last_name' => $lastName,
            'role' => $roleEnum,
            'password' => Hash::make($validated['password']),
            'must_change_password' => false,
            'home_parish_id' => $parishId,
            'phone' => ! empty($validated['phone']) ? trim($validated['phone']) : null,
            'is_active' => true,
            'email_verified_at' => now(),
        ]);

        AuditService::log(
            $request,
            AuditActionEnum::CREATE,
            'user',
            $created->id,
            "Account {$created->username} ({$roleEnum->value}) registered by {$request->user()->username}",
            $created
        );

        return redirect()->route('users.index')
            ->with('success', "Account '{$created->username}' ({$roleEnum->label()}) has been registered successfully.");
    }

    /**
     * Deactivate an active parishioner account with an audit trail.
     */
    public function deactivate(Request $request, User $user): RedirectResponse
    {
        Gate::authorize('deactivate', $user);

        $actor = $request->user();
        $username = $user->username;

        $user->forceFill([
            'is_active' => false,
            'active_session_id' => null,
            'last_activity_at' => null,
        ])->save();

        AuditService::record(
            action: AuditActionEnum::STATUS_CHANGE,
            subject: $user,
            oldValues: ['is_active' => true],
            newValues: ['is_active' => false],
            note: "Parishioner account {$username} deactivated by {$actor->username}",
            user: $actor
        );

        return redirect()->route('users.index')
            ->with('success', "Account '{$username}' deactivated. It can now be removed if no longer needed.");
    }

    /**
     * Activate an inactive parishioner account with an audit trail.
     */
    public function activate(Request $request, User $user): RedirectResponse
    {
        Gate::authorize('activate', $user);

        $actor = $request->user();
        $username = $user->username;

        $user->forceFill([
            'is_active' => true,
            'active_session_id' => null,
            'last_activity_at' => null,
        ])->save();

        AuditService::record(
            action: AuditActionEnum::STATUS_CHANGE,
            subject: $user,
            oldValues: ['is_active' => false],
            newValues: ['is_active' => true],
            note: "Parishioner account {$username} reactivated by {$actor->username}",
            user: $actor
        );

        return redirect()->route('users.index')
            ->with('success', "Account '{$username}' activated. The parishioner can sign in again.");
    }

    /**
     * Delete a user account with an audit trail and self-deletion guard.
     */
    public function destroy(Request $request, User $user): RedirectResponse
    {
        $actor = $request->user();

        if ($user->id === $actor->id) {
            return redirect()->back()->with('error', 'You cannot delete your own active administrator account.');
        }

        Gate::authorize('delete', $user);

        $deletedUsername = $user->username;
        $deletedEmail = $user->email;
        $deletedRole = $user->role?->value ?? 'unknown';

        // Free up unique username/email while retaining soft-deleted row for referential integrity
        $suffix = '.deleted.'.$user->id.'.'.now()->timestamp;
        $user->forceFill([
            'username' => mb_substr($deletedUsername, 0, max(1, 80 - strlen($suffix))).$suffix,
            'email' => mb_substr($deletedEmail, 0, max(1, 255 - strlen($suffix))).$suffix,
            'is_active' => false,
        ])->save();

        // Soft delete user to retain referential integrity with canonical annotations & audit trails
        $user->delete();

        AuditService::log(
            $request,
            AuditActionEnum::DELETE,
            'user',
            $user->id,
            "Account {$deletedUsername} ({$deletedEmail}, {$deletedRole}) soft-deleted by {$actor->username}"
        );

        return redirect()->route('users.index')
            ->with('success', "Account '{$deletedUsername}' has been successfully deleted.");
    }
}
