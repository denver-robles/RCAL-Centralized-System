<?php

namespace App\Http\Controllers;

use App\Enums\AuditActionEnum;
use App\Enums\ClergyTitleEnum;
use App\Models\Clergy;
use App\Models\ClergyAssignment;
use App\Models\Parish;
use App\Services\AuditService;
use App\Services\DataTableService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ClergyController extends Controller
{
    public function __construct(
        protected DataTableService $dataTable
    ) {}

    /**
     * Display the Archdiocesan Clergy Directory.
     */
    public function index(Request $request): Response
    {
        $likeOp = $this->dataTable->likeOperator();

        $search = trim((string) $request->query('search', ''));
        $title = (string) $request->query('title', 'all');
        $parishId = (string) $request->query('parish_id', '');
        $status = (string) $request->query('status', 'all');

        $query = Clergy::query()->with(['assignments.parish']);

        if ($search !== '') {
            $query->where(function ($q) use ($search, $likeOp): void {
                $q->where('first_name', $likeOp, "%{$search}%")
                    ->orWhere('last_name', $likeOp, "%{$search}%")
                    ->orWhere('middle_name', $likeOp, "%{$search}%");
            });
        }

        if ($title !== 'all' && $title !== '') {
            $query->where('title', $title);
        }

        if ($parishId !== '') {
            $query->whereHas('assignments', function ($aq) use ($parishId): void {
                $aq->where('parish_id', (int) $parishId)->where('is_current', true);
            });
        }

        if ($status !== 'all' && $status !== '') {
            $query->where('status', $status);
        }

        $tableState = $this->dataTable->resolveState($request, [
            'sortable' => ['last_name', 'title', 'parish_name', 'ordination_date', 'status'],
            'groupable' => ['title', 'parish', 'status'],
            'defaultSort' => 'last_name',
            'defaultDirection' => 'asc',
            'defaultPerPage' => 20,
        ]);

        $parishSortSubquery = "(SELECT COALESCE(p.name, 'Archdiocesan Curia') FROM clergy_assignments ca JOIN parishes p ON p.id = ca.parish_id WHERE ca.clergy_id = clergy.id AND ca.is_current = true LIMIT 1)";
        $groupSummaries = $this->dataTable->summarizeGroups($query, $tableState['group_by'], [
            'title' => [
                'select' => "COALESCE(clergy.title, 'father')",
                'label' => fn (?string $k): string => ucfirst($k ?: 'Priest'),
            ],
            'parish' => [
                'select' => $parishSortSubquery,
            ],
            'status' => [
                'select' => "COALESCE(clergy.status, 'Active Ministry')",
            ],
        ]);

        $this->dataTable->apply(
            $query,
            $tableState,
            sortableMap: [
                'last_name' => 'clergy.last_name',
                'title' => 'clergy.title',
                'parish_name' => fn (Builder $q, string $dir) => $q->orderByRaw("{$parishSortSubquery} {$dir}"),
                'ordination_date' => 'clergy.ordination_date',
                'status' => 'clergy.status',
            ],
            groupableMap: [
                'title' => fn (Builder $q) => $q->orderBy('clergy.title', 'asc'),
                'parish' => fn (Builder $q) => $q->orderByRaw("{$parishSortSubquery} ASC"),
                'status' => fn (Builder $q) => $q->orderByRaw("COALESCE(clergy.status, 'Active Ministry') ASC"),
            ]
        );

        $clergy = $query->paginate($tableState['per_page'])->withQueryString();

        $parishes = Parish::where('is_active', true)->orderBy('name')->get(['id', 'name', 'city_municipality']);

        return Inertia::render('Clergy/Index', [
            'clergy' => $clergy,
            'parishes' => $parishes,
            'filters' => [
                'search' => $search,
                'title' => $title,
                'parish_id' => $parishId,
                'status' => $status,
            ],
            'tableState' => $tableState,
            'groupSummaries' => $groupSummaries,
        ]);
    }

    /**
     * Inscribe a new ordained minister into the Clergy Directory.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'middle_name' => ['nullable', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'suffix' => ['nullable', 'string', 'in:Jr.,Sr.,II,III,IV,V,VI'],
            'title' => ['required', 'string', 'in:archbishop,bishop,monsignor,father,deacon'],
            'ordination_date' => ['nullable', 'date'],
            'date_of_birth' => ['nullable', 'date'],
            'status' => ['nullable', 'string', 'max:50'],
            'parish_id' => ['nullable', 'integer', 'exists:parishes,id'],
            'assignment_role' => ['nullable', 'string', 'in:parish_priest,parochial_vicar,parish_administrator,guest_priest,assistant_priest,chaplain,deacon,retired'],
        ], [
            'suffix.in' => 'Suffix must be one of: Jr., Sr., II, III, IV, V, VI.',
            'title.in' => 'Please select a valid ecclesiastical title.',
            'assignment_role.in' => 'Please select a valid assignment role.',
        ]);

        $user = $request->user();

        $clergy = Clergy::create([
            'first_name' => trim($validated['first_name']),
            'middle_name' => ! empty($validated['middle_name']) ? trim($validated['middle_name']) : null,
            'last_name' => trim($validated['last_name']),
            'suffix' => ! empty($validated['suffix']) ? $validated['suffix'] : null,
            'title' => ClergyTitleEnum::from($validated['title']),
            'ordination_date' => $validated['ordination_date'] ?? null,
            'date_of_birth' => $validated['date_of_birth'] ?? null,
            'status' => $validated['status'] ?? 'Active Ministry',
            'is_active' => true,
        ]);

        if (! empty($validated['parish_id'])) {
            ClergyAssignment::create([
                'clergy_id' => $clergy->id,
                'parish_id' => $validated['parish_id'],
                'role' => $validated['assignment_role'] ?? 'parish_priest',
                'assigned_from' => now()->toDateString(),
            ]);
        }

        AuditService::log(
            $request,
            AuditActionEnum::CREATE,
            'clergy',
            $clergy->id,
            "New clergy member registered: {$clergy->titled_name} by {$user->username}"
        );

        return redirect()->route('clergy.index')
            ->with('success', "Rev. {$clergy->full_name} added to the Archdiocesan Clergy Directory.");
    }
}
