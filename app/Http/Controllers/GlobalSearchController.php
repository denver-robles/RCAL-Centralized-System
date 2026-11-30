<?php

namespace App\Http\Controllers;

use App\Enums\AuditActionEnum;
use App\Models\Clergy;
use App\Models\Parish;
use App\Models\ParishionerCertificate;
use App\Models\Person;
use App\Models\SacramentalRecord;
use App\Models\User;
use App\Services\AuditService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class GlobalSearchController extends Controller
{
    /**
     * Display the Global Search hub allowing parish staff across the archdiocese
     * to search and inspect shared sacramental records and stored parishioner certificates.
     */
    public function index(Request $request): RedirectResponse
    {
        return redirect()->route('records.archive', $request->query());
    }

    /**
     * Display the shared records archive as a view within the Records section.
     */
    public function archive(Request $request): Response
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'sacrament_type' => ['nullable', 'in:all,baptism,confirmation,marriage,death,first_communion,other'],
            'parish_id' => ['nullable', 'regex:/^(all|[1-9][0-9]*)$/'],
            'category' => ['nullable', 'in:all,records,certificates'],
            'year' => ['nullable', 'integer', 'between:1000,9999'],
            'status' => ['nullable', 'in:all,registered,annotated,archived,pending,voided'],
            'clergy_id' => ['nullable', 'integer', 'min:1'],
            'book' => ['nullable', 'integer', 'min:1'],
            'page_number' => ['nullable', 'integer', 'min:1'],
            'entry' => ['nullable', 'integer', 'min:1'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
            'sort_by' => ['nullable', 'in:recent,event_date,name,parish,sacrament_type'],
            'sort_direction' => ['nullable', 'in:asc,desc'],
            'per_page' => ['nullable', 'integer', 'min:10', 'max:100'],
        ]);

        $search = trim((string) ($validated['search'] ?? ''));
        $sacramentType = (string) ($validated['sacrament_type'] ?? 'all');
        $parishId = (string) ($validated['parish_id'] ?? 'all');
        $category = (string) ($validated['category'] ?? 'all');
        $year = (string) ($validated['year'] ?? '');
        $status = (string) ($validated['status'] ?? 'all');
        $clergyId = (string) ($validated['clergy_id'] ?? '');
        $book = (string) ($validated['book'] ?? '');
        $pageNumber = (string) ($validated['page_number'] ?? '');
        $entry = (string) ($validated['entry'] ?? '');
        $dateFrom = (string) ($validated['date_from'] ?? '');
        $dateTo = (string) ($validated['date_to'] ?? '');
        $sortBy = (string) ($validated['sort_by'] ?? 'recent');
        $sortDirection = (string) ($validated['sort_direction'] ?? 'desc');
        $perPage = (int) ($validated['per_page'] ?? 15);

        $likeOp = DB::connection()->getDriverName() === 'pgsql' ? 'ilike' : 'like';

        // 1. Query Shared Sacramental Records across ALL parishes
        $recordsBaseQuery = SacramentalRecord::query()
            ->where('is_shared_globally', true);

        if ($parishId !== 'all') {
            $recordsBaseQuery->where('originating_parish_id', (int) $parishId);
        }

        if ($year !== '') {
            $recordsBaseQuery->whereYear('event_date', (int) $year);
        }

        if ($status !== 'all') {
            $recordsBaseQuery->where('status', $status);
        }

        if ($clergyId !== '') {
            $recordsBaseQuery->where('performed_by_clergy_id', (int) $clergyId);
        }

        if ($book !== '') {
            $recordsBaseQuery->where('book_number', (int) $book);
        }

        if ($pageNumber !== '') {
            $recordsBaseQuery->where('page_number', (int) $pageNumber);
        }

        if ($entry !== '') {
            $recordsBaseQuery->where('entry_number', (int) $entry);
        }

        if ($dateFrom !== '') {
            $recordsBaseQuery->whereDate('event_date', '>=', $dateFrom);
        }

        if ($dateTo !== '') {
            $recordsBaseQuery->whereDate('event_date', '<=', $dateTo);
        }

        if ($search !== '') {
            $recordsBaseQuery->where(function ($q) use ($search, $likeOp) {
                $q->whereHas('person', function ($pq) use ($search, $likeOp) {
                    $pq->where('first_name', $likeOp, "%{$search}%")
                        ->orWhere('last_name', $likeOp, "%{$search}%")
                        ->orWhere('middle_name', $likeOp, "%{$search}%")
                        ->orWhere('father_name', $likeOp, "%{$search}%")
                        ->orWhere('mother_name', $likeOp, "%{$search}%");
                })->orWhereHas('spouse', function ($sq) use ($search, $likeOp) {
                    $sq->where('first_name', $likeOp, "%{$search}%")
                        ->orWhere('last_name', $likeOp, "%{$search}%")
                        ->orWhere('middle_name', $likeOp, "%{$search}%");
                })->orWhereHas('performedByClergy', function ($cq) use ($search, $likeOp) {
                    $cq->where('first_name', $likeOp, "%{$search}%")
                        ->orWhere('last_name', $likeOp, "%{$search}%");
                })->orWhereHas('originatingParish', function ($opq) use ($search, $likeOp) {
                    $opq->where('name', $likeOp, "%{$search}%")
                        ->orWhere('city_municipality', $likeOp, "%{$search}%");
                })->orWhere('godparents', $likeOp, "%{$search}%")
                    ->orWhere('witnesses', $likeOp, "%{$search}%")
                    ->orWhere('place_of_event', $likeOp, "%{$search}%")
                    ->orWhere('register_notes', $likeOp, "%{$search}%");

                if (ctype_digit($search)) {
                    $num = (int) $search;
                    $q->orWhere('book_number', $num)
                        ->orWhere('page_number', $num)
                        ->orWhere('entry_number', $num);
                }
            });
        }

        $sacramentCountsRaw = (clone $recordsBaseQuery)
            ->selectRaw('sacrament_type, count(*) as total')
            ->groupBy('sacrament_type')
            ->pluck('total', 'sacrament_type')
            ->map(fn ($v) => (int) $v)
            ->all();

        $sacramentCounts = array_merge(
            ['all' => array_sum($sacramentCountsRaw)],
            $sacramentCountsRaw,
        );

        $recordsQuery = (clone $recordsBaseQuery)->with([
            'person',
            'spouse',
            'performedByClergy',
            'originatingParish',
            'parishionerCertificates' => fn ($query) => $query->where('is_shared_globally', true),
            'sharedByUser:id,display_name,username',
        ]);

        if ($sacramentType !== 'all') {
            $recordsQuery->where('sacrament_type', $sacramentType);
        }

        if ($sortBy === 'event_date' || $sortBy === 'sacrament_type') {
            $recordsQuery->orderBy($sortBy, $sortDirection);
        } elseif ($sortBy === 'name') {
            $recordsQuery->orderBy(
                Person::query()
                    ->select('first_name')
                    ->whereColumn('persons.id', 'sacramental_records.person_id'),
                $sortDirection,
            );
        } elseif ($sortBy === 'parish') {
            $recordsQuery->orderBy(
                Parish::query()
                    ->select('name')
                    ->whereColumn('parishes.id', 'sacramental_records.originating_parish_id'),
                $sortDirection,
            );
        } else {
            $recordsQuery->orderBy('shared_at', $sortDirection);
        }

        $records = ($category === 'certificates')
            ? null
            : $recordsQuery->orderByDesc('id')->paginate($perPage, ['*'], 'records_page')->withQueryString();

        // 2. Query Parishioner Certificates stored in centralized repository
        $certificatesQuery = ParishionerCertificate::query()
            ->with(['parish', 'uploadedBy:id,display_name,username'])
            ->where('is_shared_globally', true);

        if ($sacramentType !== 'all') {
            $certificatesQuery->where('sacrament_type', $sacramentType);
        }

        if ($parishId !== 'all') {
            $certificatesQuery->where('parish_id', (int) $parishId);
        }

        if ($year !== '') {
            $certificatesQuery->whereYear('event_date', (int) $year);
        }

        if ($dateFrom !== '') {
            $certificatesQuery->whereDate('event_date', '>=', $dateFrom);
        }

        if ($dateTo !== '') {
            $certificatesQuery->whereDate('event_date', '<=', $dateTo);
        }

        if ($search !== '') {
            $certificatesQuery->where(function ($cq) use ($search, $likeOp) {
                $cq->where('parishioner_name', $likeOp, "%{$search}%")
                    ->orWhere('father_name', $likeOp, "%{$search}%")
                    ->orWhere('mother_name', $likeOp, "%{$search}%")
                    ->orWhere('spouse_name', $likeOp, "%{$search}%")
                    ->orWhere('citation', $likeOp, "%{$search}%")
                    ->orWhere('certificate_number', $likeOp, "%{$search}%")
                    ->orWhere('file_name', $likeOp, "%{$search}%")
                    ->orWhere('remarks', $likeOp, "%{$search}%")
                    ->orWhereHas('parish', function ($pq) use ($search, $likeOp) {
                        $pq->where('name', $likeOp, "%{$search}%")
                            ->orWhere('city_municipality', $likeOp, "%{$search}%");
                    });
            });
        }

        if ($sortBy === 'event_date' || $sortBy === 'sacrament_type') {
            $certificatesQuery->orderBy($sortBy, $sortDirection);
        } elseif ($sortBy === 'name') {
            $certificatesQuery->orderBy('parishioner_name', $sortDirection);
        } elseif ($sortBy === 'parish') {
            $certificatesQuery->orderBy(
                Parish::query()
                    ->select('name')
                    ->whereColumn('parishes.id', 'parishioner_certificates.parish_id'),
                $sortDirection,
            );
        } else {
            $certificatesQuery->orderBy('created_at', $sortDirection);
        }

        $certificates = ($category === 'records')
            ? null
            : $certificatesQuery->orderByDesc('id')->paginate($perPage, ['*'], 'certificates_page')->withQueryString();

        $allParishes = Parish::where('is_active', true)->orderBy('name')->get(['id', 'name', 'city_municipality']);
        $clergy = Clergy::query()
            ->orderBy('last_name')
            ->get(['id', 'first_name', 'middle_name', 'last_name', 'suffix', 'title']);

        $totalSharedRecords = SacramentalRecord::where('is_shared_globally', true)->count();
        $totalStoredCertificates = ParishionerCertificate::where('is_shared_globally', true)->count();

        return Inertia::render('Records/Archive', [
            'records' => $records,
            'certificates' => $certificates,
            'parishes' => $allParishes,
            'clergy' => $clergy,
            'totalSharedRecords' => $totalSharedRecords,
            'totalStoredCertificates' => $totalStoredCertificates,
            'sacramentCounts' => $sacramentCounts,
            'filters' => [
                'search' => $search,
                'sacrament_type' => $sacramentType,
                'parish_id' => $parishId,
                'category' => $category,
                'year' => $year,
                'status' => $status,
                'clergy_id' => $clergyId,
                'book' => $book,
                'page_number' => $pageNumber,
                'entry' => $entry,
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
                'sort_by' => $sortBy,
                'sort_direction' => $sortDirection,
                'per_page' => $perPage,
            ],
        ]);
    }

    /**
     * Upload and store a parishioner certificate file into centralized storage.
     */
    public function uploadCertificate(Request $request): RedirectResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'certificate_file' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png,webp,doc,docx', 'max:15360'],
            ...$this->certificateMetadataRules(),
        ]);
        $record = $this->resolveLinkedRecord($validated);
        $parishId = $this->resolveCertificateParishId($user, $validated, $record);
        $certificates = $this->storeCertificates($user, $parishId, $record, $validated, [$validated['certificate_file']]);

        $this->auditCertificateUploads($user, $certificates);

        return back()->with('success', 'Certificate file successfully uploaded and shared in Global Search.');
    }

    /**
     * Upload several certificate files with shared parishioner details.
     */
    public function batchUpload(Request $request): RedirectResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'certificate_files' => ['required', 'array', 'min:1', 'max:10'],
            'certificate_files.*' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png,webp,doc,docx', 'max:15360'],
            ...$this->certificateMetadataRules(),
        ]);
        $record = $this->resolveLinkedRecord($validated);
        $parishId = $this->resolveCertificateParishId($user, $validated, $record);
        $certificates = $this->storeCertificates($user, $parishId, $record, $validated, $validated['certificate_files']);

        $this->auditCertificateUploads($user, $certificates);

        return back()->with('success', count($certificates).' certificate file(s) successfully uploaded and shared in Global Search.');
    }

    /**
     * Share / Upload an existing canonical sacramental record to Global Search.
     */
    public function shareRecord(Request $request, SacramentalRecord $record): RedirectResponse
    {
        $user = $request->user();

        // Ensure user belongs to the record's originating parish or is archdiocese admin
        if (! $user->isArchdioceseWide() && (! $user->home_parish_id || (int) $user->home_parish_id !== (int) $record->originating_parish_id)) {
            abort(403, 'You may only share records belonging to your assigned parish.');
        }

        $wasShared = $record->is_shared_globally;
        $record->update([
            'is_shared_globally' => true,
            'shared_at' => now(),
            'shared_by_user_id' => $user->id,
        ]);

        AuditService::record(
            AuditActionEnum::UPDATE,
            $record,
            ['is_shared_globally' => $wasShared],
            ['is_shared_globally' => true],
            "Published sacramental record #{$record->id} ({$record->person?->full_name}) to Global Search.",
            $user
        );

        return back()->with('success', "Record #{$record->id} ({$record->person?->full_name}) successfully uploaded & shared to Global Search for all parish staff.");
    }

    /**
     * Share multiple selected canonical records from staff parish to Global Search.
     */
    public function shareMultipleRecords(Request $request): RedirectResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'record_ids' => ['required', 'array', 'min:1'],
            'record_ids.*' => ['required', 'integer', 'distinct', 'exists:sacramental_records,id'],
        ]);

        $query = SacramentalRecord::whereIn('id', $validated['record_ids']);
        if (! $user->isArchdioceseWide()) {
            if (! $user->home_parish_id) {
                abort(403, 'Your account must be assigned to a parish to share records.');
            }

            $query->where('originating_parish_id', $user->home_parish_id);
        }

        $records = $query->get();
        abort_unless($records->count() === count($validated['record_ids']), 403, 'One or more selected records do not belong to your parish.');

        DB::transaction(function () use ($records, $user): void {
            foreach ($records as $record) {
                $wasShared = $record->is_shared_globally;
                $record->update([
                    'is_shared_globally' => true,
                    'shared_at' => now(),
                    'shared_by_user_id' => $user->id,
                ]);
                AuditService::record(
                    AuditActionEnum::UPDATE,
                    $record,
                    ['is_shared_globally' => $wasShared],
                    ['is_shared_globally' => true],
                    "Published sacramental record #{$record->id} to Global Search.",
                    $user
                );
            }
        });

        return back()->with('success', 'Successfully uploaded '.count($records).' canonical record(s) to Global Search.');
    }

    /**
     * Remove / Unshare a record from Global Search.
     */
    public function unshareRecord(Request $request, SacramentalRecord $record): RedirectResponse
    {
        $user = $request->user();

        if (! $user->isArchdioceseWide() && (! $user->home_parish_id || (int) $user->home_parish_id !== (int) $record->originating_parish_id)) {
            abort(403, 'You may only unshare records belonging to your assigned parish.');
        }

        $wasShared = $record->is_shared_globally;
        $record->update([
            'is_shared_globally' => false,
            'shared_at' => null,
            'shared_by_user_id' => null,
        ]);

        AuditService::record(
            AuditActionEnum::UPDATE,
            $record,
            ['is_shared_globally' => $wasShared],
            ['is_shared_globally' => false],
            "Removed sacramental record #{$record->id} from Global Search.",
            $user
        );

        return back()->with('success', "Record #{$record->id} has been removed from Global Search.");
    }

    /**
     * Download or inline-view a stored parishioner certificate file.
     */
    public function downloadCertificate(Request $request, ParishionerCertificate $certificate): StreamedResponse|BinaryFileResponse
    {
        $user = $request->user();

        if (! $certificate->is_shared_globally
            && ! $user->isArchdioceseWide()
            && (! $user->home_parish_id || (int) $user->home_parish_id !== (int) $certificate->parish_id)) {
            abort(403, 'You are not authorized to access this certificate.');
        }

        $path = $certificate->file_path;
        if (! Storage::disk('local')->exists($path)) {
            abort(404, 'Stored certificate file not found on server disk.');
        }

        $inline = $request->boolean('inline', false);

        if ($inline) {
            AuditService::record(AuditActionEnum::VIEW, $certificate, note: 'Viewed a stored parishioner certificate.', user: $user);

            return Storage::disk('local')->response(
                $path,
                $certificate->file_name,
                ['Content-Type' => $certificate->mime_type, 'X-Content-Type-Options' => 'nosniff'],
                'inline'
            );
        }

        AuditService::record(AuditActionEnum::VIEW, $certificate, note: 'Downloaded a stored parishioner certificate.', user: $user);

        return Storage::disk('local')->download($path, $certificate->file_name, [
            'Content-Type' => $certificate->mime_type,
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    /**
     * Delete a stored parishioner certificate file from storage.
     */
    public function deleteCertificate(Request $request, ParishionerCertificate $certificate): RedirectResponse
    {
        $user = $request->user();

        if (! $user->isArchdioceseWide() && (! $user->home_parish_id || (int) $user->home_parish_id !== (int) $certificate->parish_id)) {
            abort(403, 'You may only delete certificates belonging to your assigned parish.');
        }

        if (Storage::disk('local')->exists($certificate->file_path)) {
            if (! Storage::disk('local')->delete($certificate->file_path)) {
                throw new RuntimeException('The stored certificate file could not be deleted.');
            }
        }

        $certificate->delete();
        AuditService::record(
            AuditActionEnum::DELETE,
            $certificate,
            ['file_name' => $certificate->file_name],
            null,
            'Deleted a stored parishioner certificate.',
            $user
        );

        return back()->with('success', 'Parishioner certificate file successfully deleted from storage.');
    }

    /**
     * @return array<string, array<int, string>>
     */
    private function certificateMetadataRules(): array
    {
        return [
            'parishioner_name' => ['required', 'string', 'max:255'],
            'sacrament_type' => ['required', 'string', 'in:baptism,confirmation,marriage,death,first_communion,other'],
            'parish_id' => ['nullable', 'integer', 'exists:parishes,id'],
            'sacramental_record_id' => ['nullable', 'integer', 'exists:sacramental_records,id'],
            'event_date' => ['nullable', 'date'],
            'citation' => ['nullable', 'string', 'max:255'],
            'certificate_number' => ['nullable', 'string', 'max:100'],
            'father_name' => ['nullable', 'string', 'max:255'],
            'mother_name' => ['nullable', 'string', 'max:255'],
            'spouse_name' => ['nullable', 'string', 'max:255'],
            'remarks' => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    private function resolveLinkedRecord(array $validated): ?SacramentalRecord
    {
        if (empty($validated['sacramental_record_id'])) {
            return null;
        }

        return SacramentalRecord::findOrFail($validated['sacramental_record_id']);
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    private function resolveCertificateParishId(User $user, array $validated, ?SacramentalRecord $record): int
    {
        if (! $user->isArchdioceseWide() && ! $user->home_parish_id) {
            abort(403, 'Your account must be assigned to a parish to upload certificates.');
        }

        $parishId = $user->isArchdioceseWide()
            ? ($validated['parish_id'] ?? $record?->originating_parish_id ?? $user->home_parish_id)
            : $user->home_parish_id;

        if (! $parishId) {
            abort(422, 'Select the parish that owns this certificate.');
        }

        if (! $user->isArchdioceseWide() && isset($validated['parish_id']) && (int) $validated['parish_id'] !== (int) $user->home_parish_id) {
            abort(403, 'You may only upload certificates for your assigned parish.');
        }

        if ($record && (int) $record->originating_parish_id !== (int) $parishId) {
            abort(422, 'The selected record must belong to the certificate parish.');
        }

        return (int) $parishId;
    }

    /**
     * @param  array<string, mixed>  $metadata
     * @param  array<int, UploadedFile>  $files
     * @return array<int, ParishionerCertificate>
     */
    private function storeCertificates(User $user, int $parishId, ?SacramentalRecord $record, array $metadata, array $files): array
    {
        $disk = Storage::disk('local');
        $storedPaths = [];

        try {
            return DB::transaction(function () use ($user, $parishId, $record, $metadata, $files, &$storedPaths): array {
                $certificates = [];

                foreach ($files as $file) {
                    $storedPath = $file->store("certificates/{$parishId}", 'local');
                    if (! is_string($storedPath) || $storedPath === '') {
                        throw new RuntimeException('The certificate file could not be stored.');
                    }
                    $storedPaths[] = $storedPath;

                    $certificates[] = ParishionerCertificate::create([
                        'sacramental_record_id' => $record?->id,
                        'parish_id' => $parishId,
                        'uploaded_by_user_id' => $user->id,
                        'parishioner_name' => $metadata['parishioner_name'],
                        'sacrament_type' => $metadata['sacrament_type'],
                        'certificate_number' => $metadata['certificate_number'] ?? null,
                        'citation' => $metadata['citation'] ?? null,
                        'event_date' => $metadata['event_date'] ?? null,
                        'father_name' => $metadata['father_name'] ?? null,
                        'mother_name' => $metadata['mother_name'] ?? null,
                        'spouse_name' => $metadata['spouse_name'] ?? null,
                        'file_path' => $storedPath,
                        'file_name' => $file->getClientOriginalName(),
                        'file_size' => $file->getSize(),
                        'mime_type' => $file->getMimeType() ?: 'application/octet-stream',
                        'remarks' => $metadata['remarks'] ?? null,
                        'is_shared_globally' => true,
                    ]);
                }

                return $certificates;
            });
        } catch (\Throwable $exception) {
            if ($storedPaths !== []) {
                $disk->delete($storedPaths);
            }

            throw $exception;
        }
    }

    /**
     * @param  array<int, ParishionerCertificate>  $certificates
     */
    private function auditCertificateUploads(User $user, array $certificates): void
    {
        foreach ($certificates as $certificate) {
            AuditService::record(
                AuditActionEnum::UPLOAD,
                $certificate,
                null,
                ['file_name' => $certificate->file_name, 'parishioner' => $certificate->parishioner_name],
                "Uploaded parishioner certificate {$certificate->file_name} to Global Search.",
                $user
            );
        }
    }
}
