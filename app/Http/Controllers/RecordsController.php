<?php

namespace App\Http\Controllers;

use App\Enums\AnnotationTypeEnum;
use App\Enums\AuditActionEnum;
use App\Enums\RoleEnum;
use App\Enums\ScheduleStatusEnum;
use App\Models\Clergy;
use App\Models\Parish;
use App\Models\SacramentalRecord;
use App\Models\SacramentSchedule;
use App\Models\User;
use App\Services\AuditService;
use App\Services\Canon535Service;
use App\Services\DataTableService;
use App\Services\ParishScopingService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class RecordsController extends Controller
{
    public function __construct(
        protected Canon535Service $canonService,
        protected DataTableService $dataTable
    ) {}

    /**
     * Display a listing of sacramental records with filtering, sorting, grouping, and parish scoping.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        $likeOp = $this->dataTable->likeOperator();

        $query = SacramentalRecord::query()
            ->with(['person', 'spouse', 'performedByClergy', 'originatingParish', 'annotations'])
            ->withCount('annotations');

        // Multi-tenant parish scoping
        ParishScopingService::scopeParish($query, $user, 'originating_parish_id');

        // Filter by Sacrament Type
        if ($request->filled('sacrament_type') && $request->query('sacrament_type') !== 'all') {
            $query->where('sacrament_type', $request->query('sacrament_type'));
        }

        // Filter by Parish (for Chancery / Admin)
        if ($request->filled('parish_id') && $request->query('parish_id') !== 'all') {
            $query->where('originating_parish_id', (int) $request->query('parish_id'));
        }

        // Filter by Officiating Clergy
        if ($request->filled('clergy_id') && $request->query('clergy_id') !== 'all') {
            $query->where('performed_by_clergy_id', (int) $request->query('clergy_id'));
        }

        // Filter by Status
        if ($request->filled('status') && $request->query('status') !== 'all') {
            $query->where('status', $request->query('status'));
        }

        // Search by subject name, spouse, parents, clergy, citation, parish, or remarks
        $search = trim((string) ($request->query('search') ?: $request->query('name') ?: ''));
        if ($search !== '') {
            $query->where(function (Builder $q) use ($search, $likeOp): void {
                $q->whereHas('person', function (Builder $personQuery) use ($search, $likeOp): void {
                    $personQuery->where('first_name', $likeOp, "%{$search}%")
                        ->orWhere('last_name', $likeOp, "%{$search}%")
                        ->orWhere('middle_name', $likeOp, "%{$search}%")
                        ->orWhere('father_name', $likeOp, "%{$search}%")
                        ->orWhere('mother_name', $likeOp, "%{$search}%");
                })->orWhereHas('spouse', function (Builder $spouseQuery) use ($search, $likeOp): void {
                    $spouseQuery->where('first_name', $likeOp, "%{$search}%")
                        ->orWhere('last_name', $likeOp, "%{$search}%")
                        ->orWhere('middle_name', $likeOp, "%{$search}%");
                })->orWhereHas('performedByClergy', function (Builder $clergyQuery) use ($search, $likeOp): void {
                    $clergyQuery->where('first_name', $likeOp, "%{$search}%")
                        ->orWhere('last_name', $likeOp, "%{$search}%");
                })->orWhereHas('originatingParish', function (Builder $parishQuery) use ($search, $likeOp): void {
                    $parishQuery->where('name', $likeOp, "%{$search}%")
                        ->orWhere('address', $likeOp, "%{$search}%")
                        ->orWhere('city_municipality', $likeOp, "%{$search}%");
                })->orWhereHas('annotations', function (Builder $annotationQuery) use ($search, $likeOp): void {
                    $annotationQuery->where('note_text', $likeOp, "%{$search}%")
                        ->orWhere('decree_reference', $likeOp, "%{$search}%");
                })->orWhereRaw('CAST(book_number AS TEXT) LIKE ?', ["%{$search}%"])
                    ->orWhereRaw('CAST(page_number AS TEXT) LIKE ?', ["%{$search}%"])
                    ->orWhereRaw('CAST(entry_number AS TEXT) LIKE ?', ["%{$search}%"])
                    ->orWhere('godparents', $likeOp, "%{$search}%")
                    ->orWhere('witnesses', $likeOp, "%{$search}%")
                    ->orWhere('place_of_event', $likeOp, "%{$search}%")
                    ->orWhere('register_notes', $likeOp, "%{$search}%");

                if (ctype_digit($search)) {
                    $number = (int) $search;
                    $q->orWhere('book_number', $number)
                        ->orWhere('page_number', $number)
                        ->orWhere('entry_number', $number);
                }
            });
        }

        // Book/Page/Entry filters
        if ($request->filled('book')) {
            $query->where('book_number', (int) $request->query('book'));
        }
        if ($request->filled('page_number') || $request->filled('page')) {
            $pageNumber = $request->query('page_number', $request->query('page'));
            $query->where('page_number', (int) $pageNumber);
        }
        if ($request->filled('entry')) {
            $query->where('entry_number', (int) $request->query('entry'));
        }

        // Filter by Year / Date Range of sacrament event
        if ($request->filled('year')) {
            $query->whereYear('event_date', (int) $request->query('year'));
        }
        if ($request->filled('date_from')) {
            $query->whereDate('event_date', '>=', (string) $request->query('date_from'));
        }
        if ($request->filled('date_to')) {
            $query->whereDate('event_date', '<=', (string) $request->query('date_to'));
        }

        $tableState = $this->dataTable->resolveState($request, [
            'sortable' => ['person_name', 'sacrament_type', 'citation', 'event_date', 'parish_name', 'annotations_count', 'status'],
            'groupable' => ['sacrament_type', 'year', 'parish', 'book_number', 'clergy'],
            'defaultSort' => 'event_date',
            'defaultDirection' => 'desc',
            'defaultGroup' => $user->isAdmin() ? 'parish' : '',
            'defaultPerPage' => 20,
        ]);

        $yearExpr = $this->dataTable->yearExpression('sacramental_records.event_date');

        $groupSummaries = $this->dataTable->summarizeGroups($query, $tableState['group_by'], [
            'sacrament_type' => [
                'select' => 'sacramental_records.sacrament_type',
                'label' => fn (?string $k): string => $k ? ucfirst($k) : 'Uncategorized',
            ],
            'year' => [
                'select' => $yearExpr,
                'label' => fn (?string $k): string => $k ? "Year {$k}" : 'Undated',
            ],
            'parish' => [
                'select' => "COALESCE(parishes.name, 'Unknown Parish')",
                'joins' => fn (Builder $q) => $q->leftJoin('parishes', 'sacramental_records.originating_parish_id', '=', 'parishes.id'),
            ],
            'book_number' => [
                'select' => 'sacramental_records.book_number',
                'label' => fn (?string $k): string => $k ? "Register Book #{$k}" : 'Unassigned Book',
            ],
            'clergy' => [
                'select' => "COALESCE(clergy.last_name || ', ' || clergy.first_name, 'Unassigned Clergy')",
                'joins' => fn (Builder $q) => $q->leftJoin('clergy', 'sacramental_records.performed_by_clergy_id', '=', 'clergy.id'),
            ],
        ]);

        $this->dataTable->apply(
            $query,
            $tableState,
            sortableMap: [
                'person_name' => fn (Builder $q, string $dir) => $q->orderByRaw(
                    "(SELECT COALESCE(last_name, '') || ' ' || COALESCE(first_name, '') FROM persons WHERE persons.id = sacramental_records.person_id) {$dir}"
                ),
                'sacrament_type' => 'sacramental_records.sacrament_type',
                'citation' => fn (Builder $q, string $dir) => $q
                    ->orderBy('sacramental_records.book_number', $dir)
                    ->orderBy('sacramental_records.page_number', $dir)
                    ->orderBy('sacramental_records.entry_number', $dir),
                'event_date' => 'sacramental_records.event_date',
                'parish_name' => fn (Builder $q, string $dir) => $q->orderByRaw(
                    "(SELECT COALESCE(name, '') FROM parishes WHERE parishes.id = sacramental_records.originating_parish_id) {$dir}"
                ),
                'annotations_count' => 'annotations_count',
                'status' => 'sacramental_records.status',
            ],
            groupableMap: [
                'sacrament_type' => fn (Builder $q) => $q->orderBy('sacramental_records.sacrament_type', 'asc'),
                'year' => fn (Builder $q) => $q->orderByRaw("{$yearExpr} DESC"),
                'parish' => fn (Builder $q) => $q->orderByRaw(
                    "(SELECT COALESCE(name, '') FROM parishes WHERE parishes.id = sacramental_records.originating_parish_id) ASC"
                ),
                'book_number' => fn (Builder $q) => $q->orderBy('sacramental_records.book_number', 'asc'),
                'clergy' => fn (Builder $q) => $q->orderByRaw(
                    "(SELECT COALESCE(last_name, '') || ' ' || COALESCE(first_name, '') FROM clergy WHERE clergy.id = sacramental_records.performed_by_clergy_id) ASC"
                ),
            ]
        );

        $records = $query->paginate($tableState['per_page'])->withQueryString();

        $ledgerQuery = SacramentalRecord::query()
            ->with(['person', 'spouse', 'performedByClergy', 'originatingParish']);
        ParishScopingService::scopeParish($ledgerQuery, $user, 'originating_parish_id');
        if ($request->filled('parish_id') && $request->query('parish_id') !== 'all') {
            $ledgerQuery->where('originating_parish_id', (int) $request->query('parish_id'));
        }
        $ledgerRecords = $ledgerQuery->orderBy('book_number')->orderBy('entry_number')->get();

        $stats = ParishScopingService::sacramentCounts($user);
        $scopedParish = ParishScopingService::visibleParish($user);
        $parishes = $user->isArchdioceseWide()
            ? Parish::query()->where('is_active', true)->orderBy('name')->get(['id', 'name', 'city_municipality'])
            : ($scopedParish ? collect([$scopedParish]) : collect());

        $clergy = Clergy::query()
            ->where('is_active', true)
            ->orderBy('last_name')
            ->get(['id', 'first_name', 'last_name', 'title']);

        return Inertia::render('Records/Index', [
            'records' => $records,
            'ledgerRecords' => $ledgerRecords,
            'parishes' => $parishes,
            'clergy' => $clergy,
            'filters' => [
                'search' => $search,
                'name' => $search,
                'sacrament_type' => (string) $request->query('sacrament_type', ''),
                'parish_id' => (string) $request->query('parish_id', ''),
                'clergy_id' => (string) $request->query('clergy_id', ''),
                'status' => (string) $request->query('status', ''),
                'year' => (string) $request->query('year', ''),
                'date_from' => (string) $request->query('date_from', ''),
                'date_to' => (string) $request->query('date_to', ''),
                'book' => (string) $request->query('book', ''),
                'page_number' => (string) $request->query('page_number', ''),
                'page' => (string) $request->query('page', ''),
                'entry' => (string) $request->query('entry', ''),
            ],
            'tableState' => $tableState,
            'groupSummaries' => $groupSummaries,
            'stats' => $stats,
            'scopedParish' => $scopedParish,
        ]);
    }

    /**
     * Show canonical transcription form (Can. 535 §1).
     */
    public function create(Request $request): Response
    {
        $user = $request->user();

        if ($user->isAdmin()) {
            abort(403, 'Access denied. System administrators have view-only access to canonical records.');
        }

        $parishes = $user->isArchdioceseWide()
            ? Parish::query()->where('is_active', true)->orderBy('name')->get(['id', 'name', 'city_municipality'])
            : Parish::query()->where('id', $user->home_parish_id)->get(['id', 'name', 'city_municipality']);

        $clergy = Clergy::query()
            ->where('is_active', true)
            ->orderBy('last_name')
            ->get(['id', 'first_name', 'last_name', 'title']);

        $schedule = null;
        if ($request->filled('from_schedule_id')) {
            $schedule = SacramentSchedule::with(['presidingClergy', 'venue'])
                ->find($request->query('from_schedule_id'));
        }

        return Inertia::render('Records/Create', [
            'parishes' => $parishes,
            'clergy' => $clergy,
            'prefillSchedule' => $schedule,
        ]);
    }

    /**
     * Inscribe a new canonical register entry.
     */
    public function store(Request $request): RedirectResponse
    {
        if ($request->user()->isAdmin()) {
            abort(403, 'Access denied. System administrators have view-only access to canonical records.');
        }

        $validated = $request->validate([
            'originating_parish_id' => ['required', 'integer', 'exists:parishes,id'],
            'sacrament_type' => ['required', 'string', 'in:baptism,confirmation,marriage,death'],
            'event_date' => ['required', 'date'],
            'event_time' => ['nullable', 'string', 'max:50'],
            'book_number' => ['required', 'integer', 'min:1'],
            'page_number' => ['required', 'integer', 'min:1'],
            'entry_number' => ['required', 'integer', 'min:1'],
            'performed_by_clergy_id' => ['nullable', 'integer', 'exists:clergy,id'],

            // Subject person
            'first_name' => ['required', 'string', 'max:100'],
            'middle_name' => ['nullable', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'suffix' => ['nullable', 'string', 'in:Jr.,Sr.,II,III,IV,V,VI'],
            'sex' => ['required', 'string', 'in:male,female'],
            'date_of_birth' => ['nullable', 'date'],
            'place_of_birth' => ['nullable', 'string', 'max:255'],
            'father_name' => ['nullable', 'string', 'max:255'],
            'mother_name' => ['nullable', 'string', 'max:255'],

            // Marriage specific
            'spouse_first_name' => ['nullable', 'string', 'max:100'],
            'spouse_last_name' => ['nullable', 'string', 'max:100'],

            // Canonical attributes
            'legitimacy' => ['nullable', 'string', 'in:legitimate,illegitimate,legitimated,unknown'],
            'godparents' => ['nullable', 'string'],
            'witnesses' => ['nullable', 'string'],
            'place_of_event' => ['nullable', 'string', 'max:255'],
            'register_notes' => ['nullable', 'string'],

            'from_schedule_id' => ['nullable', 'integer', 'exists:sacrament_schedules,id'],
        ], [
            'suffix.in' => 'Suffix must be one of: Jr., Sr., II, III, IV, V, VI.',
        ]);

        $record = $this->canonService->transcribeRecord($validated, $request->user());

        if (! empty($validated['from_schedule_id'])) {
            $schedule = SacramentSchedule::find($validated['from_schedule_id']);
            if ($schedule) {
                $schedule->update([
                    'record_id' => $record->id,
                    'status' => ScheduleStatusEnum::COMPLETED,
                ]);
            }
        }

        return redirect()->route('records.show', $record->id)
            ->with('success', "Canonical record successfully inscribed in registry with citation: {$record->citation}");
    }

    /**
     * Show canonical batch transcription form for multiple entries sharing event date/time.
     */
    public function batchCreate(Request $request): Response
    {
        $user = $request->user();

        $parishes = $user->isArchdioceseWide()
            ? Parish::query()->where('is_active', true)->orderBy('name')->get(['id', 'name', 'city_municipality'])
            : Parish::query()->where('id', $user->home_parish_id)->get(['id', 'name', 'city_municipality']);

        $clergy = Clergy::query()
            ->where('is_active', true)
            ->orderBy('last_name')
            ->get(['id', 'first_name', 'last_name', 'title']);

        $defaultSacrament = in_array($request->query('sacrament_type'), ['baptism', 'confirmation', 'marriage', 'death'], true)
            ? $request->query('sacrament_type')
            : 'baptism';

        return Inertia::render('Records/BatchCreate', [
            'parishes' => $parishes,
            'clergy' => $clergy,
            'initialSacrament' => $defaultSacrament,
            'defaultDate' => $request->query('date') ?: now()->toDateString(),
        ]);
    }

    /**
     * Inscribe a batch of canonical entries sharing common event metadata in a single transaction.
     */
    public function batchStore(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            // Shared metadata across the batch
            'originating_parish_id' => ['required', 'integer', 'exists:parishes,id'],
            'sacrament_type' => ['required', 'string', 'in:baptism,confirmation,marriage,death'],
            'event_date' => ['required', 'date'],
            'event_time' => ['nullable', 'string', 'max:50'],
            'book_number' => ['required', 'integer', 'min:1'],
            'performed_by_clergy_id' => ['nullable', 'integer', 'exists:clergy,id'],
            'place_of_event' => ['nullable', 'string', 'max:255'],

            // Array of individual entries
            'entries' => ['required', 'array', 'min:1', 'max:100'],
            'entries.*.page_number' => ['required', 'integer', 'min:1'],
            'entries.*.entry_number' => ['required', 'integer', 'min:1'],
            'entries.*.first_name' => ['required', 'string', 'max:100'],
            'entries.*.middle_name' => ['nullable', 'string', 'max:100'],
            'entries.*.last_name' => ['required', 'string', 'max:100'],
            'entries.*.suffix' => ['nullable', 'string', 'in:Jr.,Sr.,II,III,IV,V,VI'],
            'entries.*.sex' => ['required', 'string', 'in:male,female'],
            'entries.*.date_of_birth' => ['nullable', 'date'],
            'entries.*.place_of_birth' => ['nullable', 'string', 'max:255'],
            'entries.*.date_of_death' => ['nullable', 'date'],
            'entries.*.father_name' => ['nullable', 'string', 'max:255'],
            'entries.*.mother_name' => ['nullable', 'string', 'max:255'],
            'entries.*.spouse_first_name' => ['nullable', 'string', 'max:100'],
            'entries.*.spouse_last_name' => ['nullable', 'string', 'max:100'],
            'entries.*.legitimacy' => ['nullable', 'string', 'in:legitimate,illegitimate,legitimated,unknown'],
            'entries.*.godparents' => ['nullable', 'string'],
            'entries.*.witnesses' => ['nullable', 'string'],
            'entries.*.register_notes' => ['nullable', 'string'],
        ], [
            'entries.min' => 'You must provide at least one entry in the batch.',
            'entries.*.first_name.required' => 'Subject first name is required for all rows.',
            'entries.*.last_name.required' => 'Subject last name is required for all rows.',
            'entries.*.entry_number.required' => 'Entry number is required for all rows.',
        ]);

        $user = $request->user();
        $createdRecords = [];

        DB::transaction(function () use ($validated, $user, &$createdRecords) {
            $eventTimeNote = ! empty($validated['event_time']) ? "[Ceremony Time: {$validated['event_time']}]" : '';

            foreach ($validated['entries'] as $index => $row) {
                $notes = trim((string) ($row['register_notes'] ?? ''));
                if ($eventTimeNote !== '') {
                    $notes = $notes !== '' ? "{$eventTimeNote} {$notes}" : $eventTimeNote;
                }

                $recordData = array_merge($row, [
                    'originating_parish_id' => $validated['originating_parish_id'],
                    'sacrament_type' => $validated['sacrament_type'],
                    'event_date' => $validated['event_date'],
                    'book_number' => $validated['book_number'],
                    'performed_by_clergy_id' => $validated['performed_by_clergy_id'] ?? null,
                    'place_of_event' => $validated['place_of_event'] ?? null,
                    'register_notes' => $notes !== '' ? $notes : null,
                ]);

                $createdRecords[] = $this->canonService->transcribeRecord($recordData, $user);
            }
        });

        $count = count($createdRecords);
        $firstCitation = $createdRecords[0]->citation ?? '';
        $lastCitation = $createdRecords[$count - 1]->citation ?? '';
        $citationRange = $count > 1 ? "({$firstCitation} to {$lastCitation})" : "({$firstCitation})";

        return redirect()->route('records.index', [
            'sacrament_type' => $validated['sacrament_type'],
            'parish_id' => $validated['originating_parish_id'],
            'book' => $validated['book_number'],
        ])->with('success', "Batch inscription completed: {$count} canonical records successfully inscribed {$citationRange}.");
    }

    /**
     * Batch upload canonical records via CSV file or structured JSON payload.
     */
    public function batchUpload(Request $request): JsonResponse|RedirectResponse
    {
        $user = $request->user();

        // Check if raw records array was passed via JSON
        if ($request->has('records') && is_array($request->input('records'))) {
            $rawRecords = $request->input('records');
        } elseif ($request->hasFile('file')) {
            $request->validate([
                'file' => ['required', 'file', 'mimes:csv,txt', 'max:5120'], // 5MB max
            ]);

            $path = $request->file('file')->getRealPath();
            $fileHandle = fopen($path, 'r');
            if ($fileHandle === false) {
                if ($request->expectsJson() || $request->wantsJson()) {
                    return response()->json(['success' => false, 'message' => 'Unable to read uploaded file.'], 422);
                }

                return back()->with('error', 'Unable to read uploaded file.');
            }

            $header = null;
            $rawRecords = [];
            while (($row = fgetcsv($fileHandle, 4000, ',')) !== false) {
                if (! $header) {
                    $header = array_map(fn ($h) => strtolower(trim((string) $h)), $row);

                    continue;
                }
                if (empty(array_filter($row))) {
                    continue; // Skip empty rows
                }
                $combined = [];
                foreach ($header as $i => $col) {
                    $combined[$col] = isset($row[$i]) ? trim((string) $row[$i]) : null;
                }
                $rawRecords[] = $combined;
            }
            fclose($fileHandle);
        } else {
            if ($request->expectsJson() || $request->wantsJson()) {
                return response()->json(['success' => false, 'message' => 'No CSV file or records array provided.'], 422);
            }

            return back()->with('error', 'No file or records provided for batch upload.');
        }

        if (empty($rawRecords)) {
            if ($request->expectsJson() || $request->wantsJson()) {
                return response()->json(['success' => false, 'message' => 'The provided file or input contains no record rows.'], 422);
            }

            return back()->with('error', 'The file contains no records to import.');
        }

        $defaultParishId = ! $user->isArchdioceseWide()
            ? (int) $user->home_parish_id
            : ($request->input('originating_parish_id') ? (int) $request->input('originating_parish_id') : (int) $user->home_parish_id);

        $successCount = 0;
        $rowErrors = [];

        DB::transaction(function () use ($rawRecords, $defaultParishId, $user, &$successCount, &$rowErrors) {
            foreach ($rawRecords as $idx => $row) {
                $rowNumber = $idx + 2; // considering header as row 1

                try {
                    // Normalize sacrament type
                    $sacramentType = strtolower((string) ($row['sacrament_type'] ?? $row['sacrament'] ?? 'baptism'));
                    if ($sacramentType === 'wedding' || $sacramentType === 'matrimony') {
                        $sacramentType = 'marriage';
                    } elseif ($sacramentType === 'funeral' || $sacramentType === 'burial') {
                        $sacramentType = 'death';
                    }

                    $parishId = ! empty($row['originating_parish_id']) ? (int) $row['originating_parish_id'] : $defaultParishId;
                    if (! $user->isArchdioceseWide() && $parishId !== (int) $user->home_parish_id) {
                        $parishId = (int) $user->home_parish_id;
                    }

                    $recordData = [
                        'originating_parish_id' => $parishId,
                        'sacrament_type' => $sacramentType,
                        'event_date' => $row['event_date'] ?? $row['date'] ?? now()->toDateString(),
                        'book_number' => (int) ($row['book_number'] ?? $row['book'] ?? 1),
                        'page_number' => (int) ($row['page_number'] ?? $row['page'] ?? 1),
                        'entry_number' => (int) ($row['entry_number'] ?? $row['entry'] ?? ($idx + 1)),
                        'performed_by_clergy_id' => ! empty($row['performed_by_clergy_id']) ? (int) $row['performed_by_clergy_id'] : null,
                        'first_name' => $row['first_name'] ?? $row['subject_first_name'] ?? 'Unknown',
                        'middle_name' => $row['middle_name'] ?? null,
                        'last_name' => $row['last_name'] ?? $row['subject_last_name'] ?? 'Unknown',
                        'suffix' => $row['suffix'] ?? null,
                        'sex' => strtolower((string) ($row['sex'] ?? $row['gender'] ?? 'male')) === 'female' ? 'female' : 'male',
                        'date_of_birth' => ! empty($row['date_of_birth']) ? $row['date_of_birth'] : (! empty($row['dob']) ? $row['dob'] : null),
                        'place_of_birth' => $row['place_of_birth'] ?? $row['pob'] ?? null,
                        'date_of_death' => ! empty($row['date_of_death']) ? $row['date_of_death'] : null,
                        'father_name' => $row['father_name'] ?? $row['father'] ?? null,
                        'mother_name' => $row['mother_name'] ?? $row['mother'] ?? null,
                        'spouse_first_name' => $row['spouse_first_name'] ?? null,
                        'spouse_last_name' => $row['spouse_last_name'] ?? null,
                        'legitimacy' => $row['legitimacy'] ?? 'legitimate',
                        'godparents' => $row['godparents'] ?? $row['sponsors'] ?? null,
                        'witnesses' => $row['witnesses'] ?? null,
                        'place_of_event' => $row['place_of_event'] ?? $row['venue'] ?? null,
                        'register_notes' => $row['register_notes'] ?? $row['notes'] ?? null,
                    ];

                    $this->canonService->transcribeRecord($recordData, $user);
                    $successCount++;
                } catch (\Throwable $e) {
                    $rowErrors[] = "Row {$rowNumber}: ".$e->getMessage();
                }
            }

            // If some rows failed and we want atomicity or if everything failed
            if ($successCount === 0 && ! empty($rowErrors)) {
                throw new \Exception('Batch upload failed. No valid rows could be inscribed. '.implode('; ', array_slice($rowErrors, 0, 3)));
            }
        });

        $message = "Batch upload processed successfully: {$successCount} records inscribed.";
        if (! empty($rowErrors)) {
            $message .= ' ('.count($rowErrors).' rows skipped due to duplicate citations or invalid data).';
        }

        if ($request->expectsJson() || $request->wantsJson()) {
            return response()->json([
                'success' => true,
                'message' => $message,
                'count' => $successCount,
                'errors' => $rowErrors,
            ]);
        }

        return redirect()->route('records.index')->with('success', $message);
    }

    /**
     * Display authentic physical register book-style view for Death and Matrimony records.
     */
    public function bookView(Request $request): Response
    {
        $user = $request->user();

        // Sacrament type: support all 4 canonical registers
        $sacramentType = (string) $request->query('sacrament_type', 'baptism');
        if (! in_array($sacramentType, ['baptism', 'confirmation', 'marriage', 'death'], true)) {
            $sacramentType = 'baptism';
        }

        $baseQuery = SacramentalRecord::query()->where('sacrament_type', $sacramentType);
        ParishScopingService::scopeParish($baseQuery, $user, 'originating_parish_id');

        $selectedParishId = $request->filled('parish_id') && $request->query('parish_id') !== 'all'
            ? (int) $request->query('parish_id')
            : null;

        if ($selectedParishId) {
            $baseQuery->where('originating_parish_id', $selectedParishId);
        }

        // Available distinct books for this register
        $availableBooks = (clone $baseQuery)
            ->distinct()
            ->orderBy('book_number')
            ->pluck('book_number')
            ->toArray();

        $selectedBook = $request->filled('book')
            ? (int) $request->query('book')
            : (! empty($availableBooks) ? $availableBooks[0] : 1);

        // Available distinct pages for this book
        $availablePages = (clone $baseQuery)
            ->where('book_number', $selectedBook)
            ->distinct()
            ->orderBy('page_number')
            ->pluck('page_number')
            ->toArray();

        $selectedPage = $request->filled('page')
            ? (int) $request->query('page')
            : (! empty($availablePages) ? $availablePages[0] : 1);

        // Fetch records for the selected volume & page ordered strictly by entry_number
        $records = (clone $baseQuery)
            ->with(['person', 'spouse', 'performedByClergy', 'originatingParish', 'annotations.annotatedByUser'])
            ->where('book_number', $selectedBook)
            ->where('page_number', $selectedPage)
            ->orderBy('entry_number', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $totalInRegister = (clone $baseQuery)->count();

        // Parishes for jurisdiction picker
        $scopedParish = ParishScopingService::visibleParish($user);
        $parishes = $user->isArchdioceseWide()
            ? Parish::query()->where('is_active', true)->orderBy('name')->get(['id', 'name', 'city_municipality'])
            : ($scopedParish ? collect([$scopedParish]) : collect());

        $currentParish = $selectedParishId
            ? Parish::find($selectedParishId)
            : ($scopedParish ?: ($parishes->first() ?? null));

        // Find prev and next page in sequence
        $currentPageIndex = array_search($selectedPage, $availablePages);
        $prevPage = ($currentPageIndex !== false && $currentPageIndex > 0)
            ? $availablePages[$currentPageIndex - 1]
            : null;
        $nextPage = ($currentPageIndex !== false && $currentPageIndex < count($availablePages) - 1)
            ? $availablePages[$currentPageIndex + 1]
            : null;

        return Inertia::render('Records/BookView', [
            'records' => $records,
            'sacramentType' => $sacramentType,
            'currentBook' => $selectedBook,
            'currentPage' => $selectedPage,
            'availableBooks' => $availableBooks,
            'availablePages' => $availablePages,
            'prevPage' => $prevPage,
            'nextPage' => $nextPage,
            'totalInRegister' => $totalInRegister,
            'parishes' => $parishes,
            'currentParish' => $currentParish,
            'filters' => [
                'sacrament_type' => $sacramentType,
                'parish_id' => (string) ($selectedParishId ?: ''),
                'book' => (string) $selectedBook,
                'page' => (string) $selectedPage,
            ],
        ]);
    }

    /**
     * Display a specific sacramental record with Folio view and annotations.
     */
    public function show(Request $request, SacramentalRecord $record): Response
    {
        $user = $request->user();

        if (! ParishScopingService::canViewRecord($user, $record)) {
            abort(403, 'Access denied. You may only view sacramental records inscribed in your parish jurisdiction.');
        }

        // Log RA 10173 access log
        AuditService::logAccess($user, $record, 'view');

        $record->load([
            'person',
            'spouse',
            'originatingParish.vicariate',
            'performedByClergy',
            'annotations.annotatedByUser',
        ]);

        // Find related sacraments for the same subject person
        $otherRecords = SacramentalRecord::query()
            ->with(['originatingParish'])
            ->where('person_id', $record->person_id)
            ->where('id', '!=', $record->id)
            ->get();

        $clergyList = Clergy::query()
            ->where('is_active', true)
            ->orderBy('last_name')
            ->get(['id', 'first_name', 'last_name', 'title']);

        $canWrite = ParishScopingService::canWriteRecord($user, $record);

        $annotationTypes = [
            ['value' => 'marriage', 'label' => 'Holy Matrimony (Can. 1055)', 'links_to_record' => true],
            ['value' => 'holy_orders', 'label' => 'Holy Orders / Diaconate / Priesthood', 'links_to_record' => false],
            ['value' => 'solemn_profession', 'label' => 'Solemn Religious Profession', 'links_to_record' => false],
            ['value' => 'nullity', 'label' => 'Decree of Nullity / Dissolution', 'links_to_record' => false],
            ['value' => 'correction', 'label' => 'Canonical Rectification / Correction', 'links_to_record' => false],
            ['value' => 'adoption', 'label' => 'Legal / Canonical Adoption', 'links_to_record' => false],
            ['value' => 'confirmation', 'label' => 'Confirmation Notation', 'links_to_record' => true],
            ['value' => 'other', 'label' => 'Other Curial Marginal Annotation', 'links_to_record' => false],
        ];

        $parishioners = User::query()
            ->where('role', RoleEnum::PARISHIONER)
            ->where('is_active', true)
            ->orderBy('display_name')
            ->get(['id', 'display_name', 'username', 'email', 'phone']);

        return Inertia::render('Records/Detail', [
            'record' => $record,
            'otherRecords' => $otherRecords,
            'clergyList' => $clergyList,
            'canWrite' => $canWrite,
            'annotationTypes' => $annotationTypes,
            'parishioners' => $parishioners,
        ]);
    }

    /**
     * Add a Canon 535 §2 marginal annotation.
     */
    public function annotate(Request $request, SacramentalRecord $record): RedirectResponse
    {
        $user = $request->user();

        if (! ParishScopingService::canWriteRecord($user, $record)) {
            abort(403, 'Access denied. You may only annotate records belonging to your parish.');
        }

        $validated = $request->validate([
            'annotation_type' => ['required', 'string', 'in:marriage,holy_orders,solemn_profession,nullity,correction,adoption,confirmation,other'],
            'note_text' => ['required', 'string', 'min:3', 'max:2000'],
            'decree_reference' => ['nullable', 'string', 'max:255'],
            'reference_record_id' => ['nullable', 'integer', 'exists:sacramental_records,id'],
            'event_date' => ['nullable', 'date'],
        ]);

        $annotationType = AnnotationTypeEnum::from($validated['annotation_type']);

        $this->canonService->addAnnotation(
            $record,
            $annotationType,
            $validated['note_text'],
            $user,
            $validated['event_date'] ?? null,
            $validated['decree_reference'] ?? null,
            isset($validated['reference_record_id']) ? (int) $validated['reference_record_id'] : null
        );

        return redirect()->route('records.show', $record->id)
            ->with('success', 'Marginal annotation inscribed according to Canon 535 §2.');
    }

    /**
     * Void an erroneously transcribed entry (retains physical row trace).
     */
    public function voidRecord(Request $request, SacramentalRecord $record): RedirectResponse
    {
        $user = $request->user();

        if (! ParishScopingService::canWriteRecord($user, $record)) {
            abort(403, 'Unauthorized to void record.');
        }

        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:5', 'max:500'],
        ]);

        $this->canonService->voidEntry($record, $validated['reason'], $user);

        return redirect()->route('records.show', $record->id)
            ->with('warning', 'Register entry marked as VOIDED in accordance with Chancery canonical guidelines.');
    }

    /**
     * Update physical ledger book citation (Book No., Page No., Line No.) and canonical book details.
     */
    public function updateBook(Request $request, SacramentalRecord $record): RedirectResponse
    {
        $user = $request->user();

        if (! ParishScopingService::canWriteRecord($user, $record)) {
            abort(403, 'Access denied. You may only record or edit entries belonging to your parish.');
        }

        $validated = $request->validate([
            'book_number' => ['required', 'integer', 'min:1'],
            'page_number' => ['required', 'integer', 'min:1'],
            'entry_number' => ['required', 'integer', 'min:1'],

            // Subject / Person details
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'middle_name' => ['nullable', 'string', 'max:100'],
            'date_of_birth' => ['nullable', 'date'],
            'place_of_birth' => ['nullable', 'string', 'max:255'],
            'father_name' => ['nullable', 'string', 'max:255'],
            'mother_name' => ['nullable', 'string', 'max:255'],

            // Canonical & ledger details
            'event_date' => ['nullable', 'date'],
            'legitimacy' => ['nullable', 'string'],
            'godparents' => ['nullable', 'string'],
            'place_of_event' => ['nullable', 'string', 'max:255'],
            'performed_by_clergy_id' => ['nullable', 'integer', 'exists:clergy,id'],
            'register_notes' => ['nullable', 'string'],

            // Physical book attributes (stored in book_data JSON)
            'book_data' => ['nullable', 'array'],
        ]);

        // Check if another record already has this citation in the same parish & sacrament type
        $existing = SacramentalRecord::query()
            ->where('originating_parish_id', $record->originating_parish_id)
            ->where('sacrament_type', $record->sacrament_type)
            ->where('book_number', $validated['book_number'])
            ->where('page_number', $validated['page_number'])
            ->where('entry_number', $validated['entry_number'])
            ->where('id', '!=', $record->id)
            ->first();

        if ($existing) {
            return back()->withErrors([
                'entry_number' => "Book {$validated['book_number']}, Page {$validated['page_number']}, Line {$validated['entry_number']} is already occupied by record #{$existing->id} ({$existing->person?->full_name}).",
            ]);
        }

        // Update Person
        if ($record->person) {
            $record->person->update([
                'first_name' => $validated['first_name'],
                'last_name' => $validated['last_name'],
                'middle_name' => $validated['middle_name'] ?? $record->person->middle_name,
                'date_of_birth' => $validated['date_of_birth'] ?? $record->person->date_of_birth,
                'place_of_birth' => $validated['place_of_birth'] ?? $record->person->place_of_birth,
                'father_name' => $validated['father_name'] ?? $record->person->father_name,
                'mother_name' => $validated['mother_name'] ?? $record->person->mother_name,
            ]);
        }

        // Merge book_data
        $currentBookData = is_array($record->book_data) ? $record->book_data : [];
        $newBookData = array_merge($currentBookData, $validated['book_data'] ?? []);
        $newBookData['no'] = $validated['entry_number'];

        // Update Sacramental Record citation & fields
        $record->allowCitationUpdate = true;
        $record->update([
            'book_number' => $validated['book_number'],
            'page_number' => $validated['page_number'],
            'entry_number' => $validated['entry_number'],
            'event_date' => $validated['event_date'] ?? $record->event_date,
            'legitimacy' => $validated['legitimacy'] ?? $record->legitimacy,
            'godparents' => $validated['godparents'] ?? $record->godparents,
            'place_of_event' => $validated['place_of_event'] ?? $record->place_of_event,
            'performed_by_clergy_id' => $validated['performed_by_clergy_id'] ?? $record->performed_by_clergy_id,
            'register_notes' => $validated['register_notes'] ?? $record->register_notes,
            'book_data' => $newBookData,
            'status' => 'registered',
        ]);

        AuditService::record(
            AuditActionEnum::UPDATE,
            $record,
            ['book' => $record->getOriginal('book_number'), 'page' => $record->getOriginal('page_number'), 'entry' => $record->getOriginal('entry_number')],
            ['book' => $record->book_number, 'page' => $record->page_number, 'entry' => $record->entry_number],
            "Ledger book coordinates updated: Book {$record->book_number}, Page {$record->page_number}, Line {$record->entry_number}",
            $user
        );

        return back()->with('success', "Record successfully inscribed into Church Book {$record->book_number}, Page {$record->page_number}, Line {$record->entry_number}.");
    }
}
