<?php

namespace App\Http\Controllers;

use App\Enums\AuditActionEnum;
use App\Enums\DocumentRequestStatusEnum;
use App\Enums\RequestStatusEnum;
use App\Models\CertificateRequest;
use App\Models\DocumentRequest;
use App\Models\Parish;
use App\Models\SacramentalRecord;
use App\Services\AuditService;
use App\Services\DataTableService;
use App\Services\DocumentWorkflowService;
use App\Services\ParishScopingService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CertificatesController extends Controller
{
    public function __construct(
        protected DocumentWorkflowService $workflowService,
        protected DataTableService $dataTable
    ) {}

    /**
     * Display staff certificate processing queue.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        $likeOp = $this->dataTable->likeOperator();

        $tab = (string) $request->query('tab', 'all');
        $certStatus = (string) ($request->query('cert_status') ?? $request->query('status', 'all'));
        $certSearch = trim((string) ($request->query('cert_search') ?? $request->query('search', '')));
        $certSacrament = (string) $request->query('cert_sacrament_type', 'all');
        $certParishId = (string) $request->query('cert_parish_id', '');
        $certDateFrom = (string) $request->query('cert_date_from', '');
        $certDateTo = (string) $request->query('cert_date_to', '');

        // Query certificate requests
        $certQuery = CertificateRequest::query()
            ->with(['record.person', 'record.originatingParish', 'requesterUser']);

        if (! $user->isArchdioceseWide()) {
            $certQuery->whereHas('record', fn ($q) => $q->where('originating_parish_id', $user->home_parish_id));
        }

        if ($tab === 'pending') {
            $certQuery->where('status', 'pending');
        } elseif ($certStatus !== 'all' && $certStatus !== '') {
            $certQuery->where('status', $certStatus);
        }

        if ($certSacrament !== 'all' && $certSacrament !== '') {
            $certQuery->whereHas('record', fn ($q) => $q->where('sacrament_type', $certSacrament));
        }

        if ($certParishId !== '') {
            $certQuery->whereHas('record', fn ($q) => $q->where('originating_parish_id', (int) $certParishId));
        }

        if ($certDateFrom !== '') {
            $certQuery->whereDate('created_at', '>=', $certDateFrom);
        }

        if ($certDateTo !== '') {
            $certQuery->whereDate('created_at', '<=', $certDateTo);
        }

        if ($certSearch !== '') {
            $certQuery->where(function ($q) use ($certSearch, $likeOp): void {
                $q->where('requester_name', $likeOp, "%{$certSearch}%")
                    ->orWhere('certificate_number', $likeOp, "%{$certSearch}%")
                    ->orWhereHas('record.person', function ($pq) use ($certSearch, $likeOp): void {
                        $pq->where('first_name', $likeOp, "%{$certSearch}%")
                            ->orWhere('last_name', $likeOp, "%{$certSearch}%");
                    });
            });
        }

        $certState = $this->dataTable->resolveState($request, [
            'prefix' => 'cert_',
            'sortable' => ['certificate_number', 'person_name', 'sacrament_type', 'requester_name', 'parish_name', 'status', 'created_at'],
            'groupable' => ['status', 'sacrament_type', 'parish'],
            'defaultSort' => 'created_at',
            'defaultDirection' => 'desc',
            'defaultPerPage' => 15,
            'pageName' => 'cert_page',
        ]);

        $certGroupSummaries = $this->dataTable->summarizeGroups($certQuery, $certState['group_by'], [
            'status' => [
                'select' => 'certificate_requests.status',
                'label' => fn (?string $k): string => ucfirst($k ?: 'unknown'),
            ],
            'sacrament_type' => [
                'select' => "COALESCE(sr.sacrament_type, 'unknown')",
                'joins' => fn (Builder $q) => $q->leftJoin('sacramental_records as sr', 'certificate_requests.record_id', '=', 'sr.id'),
                'label' => fn (?string $k): string => ucfirst($k ?: 'unknown'),
            ],
            'parish' => [
                'select' => "COALESCE(p.name, 'Unknown Parish')",
                'joins' => fn (Builder $q) => $q
                    ->leftJoin('sacramental_records as sr', 'certificate_requests.record_id', '=', 'sr.id')
                    ->leftJoin('parishes as p', 'sr.originating_parish_id', '=', 'p.id'),
            ],
        ]);

        $this->dataTable->apply(
            $certQuery,
            $certState,
            sortableMap: [
                'certificate_number' => 'certificate_requests.certificate_number',
                'person_name' => fn (Builder $q, string $dir) => $q->orderByRaw(
                    "(SELECT COALESCE(persons.last_name, '') || ' ' || COALESCE(persons.first_name, '') FROM sacramental_records sr JOIN persons ON persons.id = sr.person_id WHERE sr.id = certificate_requests.record_id) {$dir}"
                ),
                'sacrament_type' => fn (Builder $q, string $dir) => $q->orderByRaw(
                    "(SELECT COALESCE(sr.sacrament_type, '') FROM sacramental_records sr WHERE sr.id = certificate_requests.record_id) {$dir}"
                ),
                'requester_name' => 'certificate_requests.requester_name',
                'parish_name' => fn (Builder $q, string $dir) => $q->orderByRaw(
                    "(SELECT COALESCE(p.name, '') FROM sacramental_records sr JOIN parishes p ON p.id = sr.originating_parish_id WHERE sr.id = certificate_requests.record_id) {$dir}"
                ),
                'status' => 'certificate_requests.status',
                'created_at' => 'certificate_requests.created_at',
            ],
            groupableMap: [
                'status' => fn (Builder $q) => $q->orderBy('certificate_requests.status', 'asc'),
                'sacrament_type' => fn (Builder $q) => $q->orderByRaw(
                    "(SELECT COALESCE(sr.sacrament_type, '') FROM sacramental_records sr WHERE sr.id = certificate_requests.record_id) ASC"
                ),
                'parish' => fn (Builder $q) => $q->orderByRaw(
                    "(SELECT COALESCE(p.name, '') FROM sacramental_records sr JOIN parishes p ON p.id = sr.originating_parish_id WHERE sr.id = certificate_requests.record_id) ASC"
                ),
            ]
        );

        $certificateRequests = $certQuery->paginate($certState['per_page'], ['*'], 'cert_page')->withQueryString();

        // Query document requests
        $docStatus = (string) ($request->query('doc_status') ?? $request->query('status', 'all'));
        $docSearch = trim((string) ($request->query('doc_search') ?? $request->query('search', '')));
        $docSacrament = (string) $request->query('doc_sacrament_type', 'all');
        $docParishId = (string) $request->query('doc_parish_id', '');
        $docDateFrom = (string) $request->query('doc_date_from', '');
        $docDateTo = (string) $request->query('doc_date_to', '');

        $docQuery = DocumentRequest::query()
            ->with(['targetedParish', 'parishioner', 'certificateRequest', 'matchedRecord.person']);

        if (! $user->isArchdioceseWide()) {
            $docQuery->where(function ($q) use ($user): void {
                $q->where('targeted_parish_id', $user->home_parish_id)
                    ->orWhereHas('matchedRecord', fn ($rq) => $rq->where('originating_parish_id', $user->home_parish_id));
            });
        }

        if ($tab === 'pending') {
            if ($docStatus !== 'all' && $docStatus !== 'pending' && $docStatus !== '') {
                $docQuery->where('status', $docStatus);
            } else {
                $docQuery->whereNotIn('status', ['completed', 'rejected', 'cancelled']);
            }
        } elseif ($tab === 'completed') {
            $docQuery->where('status', 'completed');
        } elseif ($docStatus !== 'all' && $docStatus !== '') {
            if ($docStatus === 'pending') {
                $docQuery->whereNotIn('status', ['completed', 'rejected', 'cancelled']);
            } else {
                $docQuery->where('status', $docStatus);
            }
        }

        if ($docSacrament !== 'all' && $docSacrament !== '') {
            $docQuery->where('sacrament_type', $docSacrament);
        }

        if ($docParishId !== '') {
            $docQuery->where('targeted_parish_id', (int) $docParishId);
        }

        if ($docDateFrom !== '') {
            $docQuery->whereDate('created_at', '>=', $docDateFrom);
        }

        if ($docDateTo !== '') {
            $docQuery->whereDate('created_at', '<=', $docDateTo);
        }

        if ($docSearch !== '') {
            $docQuery->where(function ($q) use ($docSearch, $likeOp): void {
                $q->where('tracking_code', $likeOp, "%{$docSearch}%")
                    ->orWhere('name_on_record', $likeOp, "%{$docSearch}%");
            });
        }

        $docState = $this->dataTable->resolveState($request, [
            'prefix' => 'doc_',
            'sortable' => ['tracking_code', 'name_on_record', 'sacrament_type', 'parish_name', 'created_at', 'status'],
            'groupable' => ['status', 'sacrament_type', 'parish', 'month'],
            'defaultSort' => 'created_at',
            'defaultDirection' => 'desc',
            'defaultPerPage' => 15,
            'pageName' => 'doc_page',
        ]);

        $docMonthExpr = $this->dataTable->monthExpression('document_requests.created_at');

        $docGroupSummaries = $this->dataTable->summarizeGroups($docQuery, $docState['group_by'], [
            'status' => [
                'select' => 'document_requests.status',
                'label' => fn (?string $k): string => ucfirst($k ?: 'pending'),
            ],
            'sacrament_type' => [
                'select' => 'document_requests.sacrament_type',
                'label' => fn (?string $k): string => ucfirst($k ?: 'unknown'),
            ],
            'parish' => [
                'select' => "COALESCE(p.name, 'Curia Chancery')",
                'joins' => fn (Builder $q) => $q->leftJoin('parishes as p', 'document_requests.targeted_parish_id', '=', 'p.id'),
            ],
            'month' => [
                'select' => $docMonthExpr,
            ],
        ]);

        $this->dataTable->apply(
            $docQuery,
            $docState,
            sortableMap: [
                'tracking_code' => 'document_requests.tracking_code',
                'name_on_record' => 'document_requests.name_on_record',
                'sacrament_type' => 'document_requests.sacrament_type',
                'parish_name' => fn (Builder $q, string $dir) => $q->orderByRaw(
                    "(SELECT COALESCE(name, 'Curia Chancery') FROM parishes WHERE parishes.id = document_requests.targeted_parish_id) {$dir}"
                ),
                'created_at' => 'document_requests.created_at',
                'status' => 'document_requests.status',
            ],
            groupableMap: [
                'status' => fn (Builder $q) => $q->orderBy('document_requests.status', 'asc'),
                'sacrament_type' => fn (Builder $q) => $q->orderBy('document_requests.sacrament_type', 'asc'),
                'parish' => fn (Builder $q) => $q->orderByRaw(
                    "(SELECT COALESCE(name, 'Curia Chancery') FROM parishes WHERE parishes.id = document_requests.targeted_parish_id) ASC"
                ),
                'month' => fn (Builder $q) => $q->orderByRaw("{$docMonthExpr} DESC"),
            ]
        );

        $documentRequests = $docQuery->paginate($docState['per_page'], ['*'], 'doc_page')->withQueryString();

        $stats = ParishScopingService::combinedRequestStats($user);

        $recordsQuery = SacramentalRecord::query()->with(['person', 'originatingParish']);
        if (! $user->isArchdioceseWide()) {
            $recordsQuery->where('originating_parish_id', $user->home_parish_id);
        }
        $availableRecords = $recordsQuery->orderByDesc('id')->limit(50)->get();

        $parishes = $user->isArchdioceseWide()
            ? Parish::query()->where('is_active', true)->orderBy('name')->get(['id', 'name'])
            : collect();

        return Inertia::render('Certificates/Index', [
            'certificateRequests' => $certificateRequests,
            'documentRequests' => $documentRequests,
            'availableRecords' => $availableRecords,
            'parishes' => $parishes,
            'filters' => [
                'tab' => $tab,
                'cert_search' => $certSearch,
                'cert_status' => $certStatus,
                'cert_sacrament_type' => $certSacrament,
                'cert_parish_id' => $certParishId,
                'cert_date_from' => $certDateFrom,
                'cert_date_to' => $certDateTo,
                'doc_search' => $docSearch,
                'doc_status' => $docStatus,
                'doc_sacrament_type' => $docSacrament,
                'doc_parish_id' => $docParishId,
                'doc_date_from' => $docDateFrom,
                'doc_date_to' => $docDateTo,
                'status' => $certStatus,
                'search' => $certSearch,
            ],
            'certTableState' => $certState,
            'docTableState' => $docState,
            'certGroupSummaries' => $certGroupSummaries,
            'docGroupSummaries' => $docGroupSummaries,
            'stats' => $stats,
        ]);
    }

    /**
     * Create an internal certificate request for a sacramental record.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'record_id' => ['required', 'integer', 'exists:sacramental_records,id'],
            'parishioner_id' => ['nullable', 'integer', 'exists:users,id'],
            'requester_name' => ['required', 'string', 'max:255'],
            'requester_contact' => ['nullable', 'string', 'regex:/^[0-9]{7}$/'],
            'purpose' => ['required', 'string', 'max:500'],
        ], [
            'requester_contact.regex' => 'Contact number must be exactly 7 digits (e.g., 7562572).',
        ]);

        $record = SacramentalRecord::with(['person', 'originatingParish'])->findOrFail($validated['record_id']);
        $user = $request->user();

        if (! ParishScopingService::canViewRecord($user, $record)) {
            abort(403, 'Unauthorized to request certificates for this parish.');
        }

        $requesterUserId = ! empty($validated['parishioner_id'])
            ? (int) $validated['parishioner_id']
            : $user->id;

        $normalizedRequesterName = strtolower((string) preg_replace('/\s+/', ' ', trim($validated['requester_name'])));

        $existingOpen = CertificateRequest::query()
            ->where('record_id', $record->id)
            ->whereIn('status', RequestStatusEnum::openValues())
            ->get()
            ->first(function (CertificateRequest $existing) use ($validated, $requesterUserId, $normalizedRequesterName): bool {
                if (! empty($validated['parishioner_id']) && (int) $existing->requester_user_id === $requesterUserId) {
                    return true;
                }

                $existingName = strtolower((string) preg_replace('/\s+/', ' ', trim((string) $existing->requester_name)));

                return $existingName === $normalizedRequesterName;
            });

        if ($existingOpen) {
            throw ValidationException::withMessages([
                'duplicate' => "An open certificate request (#{$existingOpen->id}) already exists for this record and requester. Please close or complete it before submitting another.",
                'record_id' => "An open certificate request (#{$existingOpen->id}) already exists for this record and requester.",
            ]);
        }

        $certificate = CertificateRequest::create([
            'record_id' => $record->id,
            'requester_user_id' => $requesterUserId,
            'requester_name' => $validated['requester_name'],
            'requester_contact' => $validated['requester_contact'] ?? null,
            'purpose' => $validated['purpose'],
            'status' => RequestStatusEnum::PENDING,
        ]);

        // If filed on behalf of a registered parishioner, create a synchronized DocumentRequest
        // so it immediately appears in the parishioner's portal dashboard under My Claims & Orders!
        if (! empty($validated['parishioner_id'])) {
            $trackingCode = 'RCAL-REQ-'.strtoupper(Str::random(16));
            DocumentRequest::create([
                'tracking_code' => $trackingCode,
                'parishioner_id' => $requesterUserId,
                'targeted_parish_id' => $record->originating_parish_id,
                'sacrament_type' => $record->sacrament_type,
                'name_on_record' => $record->person?->full_name ?: $validated['requester_name'],
                'date_of_birth' => $record->person?->date_of_birth ?: now()->subYears(20)->toDateString(),
                'father_name' => $record->person?->father_name,
                'mother_name' => $record->person?->mother_name,
                'date_of_sacrament' => $record->event_date,
                'place_of_sacrament' => $record->originatingParish?->name,
                'relationship_to_owner' => 'Requester',
                'purpose' => $validated['purpose'],
                'status' => DocumentRequestStatusEnum::UNDER_REVIEW,
                'matched_record_id' => $record->id,
                'certificate_request_id' => $certificate->id,
                'internal_note' => "Staff-assisted request initialized by {$user->username} for parishioner.",
                'consent_given_at' => now(),
                'consent_version' => '1.0',
            ]);
        }

        AuditService::log(
            $request,
            AuditActionEnum::CREATE,
            'certificate_request',
            $certificate->id,
            "Certificate request #{$certificate->id} initialized by {$user->username}".(! empty($validated['parishioner_id']) ? " on behalf of parishioner #{$validated['parishioner_id']}" : '')
        );

        return redirect()->route('certificates.show', $certificate->id)
            ->with('success', "Certificate order #{$certificate->id} initialized.");
    }

    /**
     * Match a public parishioner claim to a sacramental record and initialize the certificate request.
     */
    public function matchClaim(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'document_request_id' => ['required', 'integer', 'exists:document_requests,id'],
            'record_id' => ['required', 'integer', 'exists:sacramental_records,id'],
        ]);

        $user = $request->user();
        $doc = DocumentRequest::with(['parishioner'])->findOrFail($validated['document_request_id']);
        $record = SacramentalRecord::with(['person', 'originatingParish'])->findOrFail($validated['record_id']);

        if (! ParishScopingService::canViewRecord($user, $record)) {
            abort(403, 'Unauthorized to link records outside your parish jurisdiction.');
        }

        if ($doc->certificate_request_id) {
            return redirect()->route('certificates.show', $doc->certificate_request_id)
                ->with('info', "Parishioner claim {$doc->tracking_code} is already linked to Certificate Order #{$doc->certificate_request_id}.");
        }

        $certificate = CertificateRequest::create([
            'record_id' => $record->id,
            'requester_user_id' => $doc->parishioner_id,
            'requester_name' => $doc->name_on_record,
            'requester_contact' => $doc->parishioner?->phone,
            'purpose' => $doc->purpose ?: 'Parishioner Document Claim',
            'status' => RequestStatusEnum::PENDING,
        ]);

        $doc->update([
            'matched_record_id' => $record->id,
            'certificate_request_id' => $certificate->id,
            'father_name' => $doc->father_name ?: $record->person?->father_name,
            'mother_name' => $doc->mother_name ?: $record->person?->mother_name,
            'status' => DocumentRequestStatusEnum::UNDER_REVIEW,
            'internal_note' => "Claim matched to Register Record #{$record->id} ({$record->citation}) by {$user->username}.",
        ]);

        AuditService::log(
            $request,
            AuditActionEnum::CREATE,
            'certificate_request',
            $certificate->id,
            "Claim {$doc->tracking_code} matched to Record #{$record->id} by {$user->username}, initializing Order #{$certificate->id}"
        );

        return redirect()->route('certificates.show', $certificate->id)
            ->with('success', "Parishioner claim {$doc->tracking_code} successfully matched and directed to Certificate Order #{$certificate->id}.");
    }

    /**
     * Show certificate details with 5-step lifecycle tracker and actions.
     */
    public function show(Request $request, CertificateRequest $certificate): Response
    {
        $user = $request->user();

        $certificate->load([
            'record.person',
            'record.spouse',
            'record.performedByClergy',
            'record.originatingParish.vicariate',
            'record.annotations.annotatedByUser',
            'requesterUser',
            'verifiedByUser',
            'approvedByUser',
            'issuedByUser',
            'rejectedByUser',
            'linkedDocumentRequest',
        ]);

        if (! ParishScopingService::canViewRecord($user, $certificate->record)) {
            abort(403, 'Access denied. Certificate belongs to another parish jurisdiction.');
        }

        return Inertia::render('Certificates/Detail', [
            'certificate' => $certificate,
        ]);
    }

    /**
     * Transition certificate request state with validation and guards.
     */
    public function transition(Request $request, CertificateRequest $certificate): RedirectResponse
    {
        $validated = $request->validate([
            'target_status' => ['required', 'string', 'in:verified,approved,processing,ready,issued,rejected,cancelled'],
            'reason' => ['nullable', 'string', 'max:1000'],
        ]);

        $user = $request->user();

        if (! ParishScopingService::canWriteRecord($user, $certificate->record)) {
            abort(403, 'Access denied. You may only transition certificates in your parish jurisdiction.');
        }

        $targetEnum = RequestStatusEnum::from($validated['target_status']);

        // Check permission for issuing: only authorized roles can issue
        if ($targetEnum === RequestStatusEnum::ISSUED && ! $user->canIssueCertificates()) {
            abort(403, 'Only Parish Priests, Chancery staff, and Curia Administrators may issue official certificates.');
        }

        $this->workflowService->transitionCertificate(
            $certificate,
            $targetEnum,
            $user,
            $validated['reason'] ?? null
        );

        return redirect()->route('certificates.show', $certificate->id)
            ->with('success', "Certificate state transitioned to {$targetEnum->label()}.");
    }

    /**
     * Render printable Archdiocesan certificate preview using the new template generator.
     */
    public function printCertificate(Request $request, CertificateRequest $certificate): RedirectResponse
    {
        $user = $request->user();

        $certificate->load([
            'record.person',
            'record.spouse',
            'record.performedByClergy',
            'record.originatingParish.vicariate',
            'record.annotations',
            'issuedByUser',
        ]);

        if (! ParishScopingService::canViewRecord($user, $certificate->record)) {
            abort(403, 'Access denied. Cannot print certificate.');
        }

        // Log print action for RA 10173 compliance
        AuditService::log(
            $request,
            AuditActionEnum::PRINT,
            'certificate_request',
            $certificate->id,
            "Certificate {$certificate->certificate_number} redirected to Generator Preview by {$user->username}"
        );

        return redirect()->route('certificate-templates.preview', [
            'record_id' => $certificate->record_id,
            'certificate_request_id' => $certificate->id,
            'sacrament_type' => $certificate->record?->sacrament_type?->value ?? 'baptism',
        ]);
    }

    /**
     * Reject a parishioner document claim and prompt/record the reason.
     */
    public function rejectClaim(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'document_request_id' => ['required', 'integer', 'exists:document_requests,id'],
            'reason' => ['required', 'string', 'min:3', 'max:1000'],
        ], [
            'reason.required' => 'A reason for rejecting this document claim is required.',
        ]);

        $user = $request->user();
        $doc = DocumentRequest::with(['targetedParish', 'matchedRecord'])->findOrFail($validated['document_request_id']);

        if (! $user->isArchdioceseWide() && $user->home_parish_id && $doc->targeted_parish_id !== $user->home_parish_id) {
            abort(403, 'Unauthorized to reject claims outside your parish jurisdiction.');
        }

        $reason = trim($validated['reason']);

        $doc->update([
            'status' => DocumentRequestStatusEnum::REJECTED,
            'rejection_reason' => $reason,
        ]);

        if ($doc->certificate_request_id) {
            $certificate = CertificateRequest::find($doc->certificate_request_id);
            if ($certificate && $certificate->status->canTransitionTo(RequestStatusEnum::REJECTED)) {
                $certificate->update([
                    'status' => RequestStatusEnum::REJECTED,
                    'rejected_by_user_id' => $user->id,
                    'rejected_at' => now(),
                    'rejection_reason' => $reason,
                ]);
            }
        }

        AuditService::log(
            $request,
            AuditActionEnum::STATUS_CHANGE,
            'document_request',
            $doc->id,
            "Claim {$doc->tracking_code} rejected by {$user->username}. Reason: {$reason}"
        );

        return redirect()->back()->with('success', "Parishioner claim {$doc->tracking_code} rejected.");
    }
}
