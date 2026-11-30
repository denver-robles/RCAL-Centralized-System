<?php

namespace App\Services;

use App\Enums\DocumentRequestStatusEnum;
use App\Enums\RequestStatusEnum;
use App\Enums\SacramentTypeEnum;
use App\Models\CertificateRequest;
use App\Models\Clergy;
use App\Models\ClergyAssignment;
use App\Models\DocumentRequest;
use App\Models\Parish;
use App\Models\Person;
use App\Models\SacramentalRecord;
use App\Models\User;
use App\Models\Vicariate;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class ParishScopingService
{
    /**
     * Resolves the parish the user is restricted to, or null for archdiocese-wide access.
     */
    public static function visibleParish(?User $user): ?Parish
    {
        if (! $user) {
            return null;
        }

        if ($user->isArchdioceseWide()) {
            return null;
        }

        return $user->homeParish;
    }

    /**
     * Applies multi-tenant parish scoping filter to an Eloquent query builder.
     */
    public static function scopeParish(Builder $query, ?User $user, string $column = 'originating_parish_id'): Builder
    {
        if (! $user || $user->isArchdioceseWide()) {
            return $query;
        }

        return $query->where($column, $user->home_parish_id);
    }

    public static function canViewRecord(?User $user, SacramentalRecord $record): bool
    {
        if (! $user) {
            return false;
        }

        if ($user->isArchdioceseWide()) {
            return true;
        }

        return (int) $user->home_parish_id === (int) $record->originating_parish_id;
    }

    public static function canWriteRecord(?User $user, SacramentalRecord $record): bool
    {
        if (! $user || $user->isAdmin()) {
            return false;
        }

        if ($user->isArchdioceseWide()) {
            return true;
        }

        return (int) $user->home_parish_id === (int) $record->originating_parish_id;
    }

    /**
     * Headline analytics figures across the archdiocese.
     */
    public static function archdioceseCounts(): array
    {
        return [
            'parishes' => Parish::count(),
            'vicariates' => Vicariate::count(),
            'municipalities' => Parish::whereNotNull('municipality')->distinct('municipality')->count('municipality'),
            'priests' => ClergyAssignment::whereNull('assigned_to')->distinct('clergy_id')->count('clergy_id'),
            'clergy' => Clergy::where('is_active', true)->count(),
            'records' => SacramentalRecord::count(),
            'persons' => Person::count(),
        ];
    }

    /**
     * Sacrament breakdown counts.
     */
    public static function sacramentCounts(?User $user = null): array
    {
        $query = SacramentalRecord::query();
        if ($user && ! $user->isArchdioceseWide()) {
            $query->where('originating_parish_id', $user->home_parish_id);
        }

        $rawCounts = $query->select('sacrament_type', DB::raw('count(*) as count'))
            ->groupBy('sacrament_type')
            ->pluck('count', 'sacrament_type')
            ->toArray();

        $result = [];
        foreach (SacramentTypeEnum::cases() as $sacrament) {
            $result[$sacrament->value] = $rawCounts[$sacrament->value] ?? 0;
        }

        return $result;
    }

    /**
     * Combined statistics for certificate requests and public document claims
     * using single grouped-by-status aggregate queries per table.
     */
    public static function combinedRequestStats(?User $user = null): array
    {
        $certQuery = CertificateRequest::query();
        $docQuery = DocumentRequest::query();

        if ($user && ! $user->isArchdioceseWide()) {
            $certQuery->whereHas('record', fn ($q) => $q->where('originating_parish_id', $user->home_parish_id));
            $docQuery->where(function ($q) use ($user): void {
                $q->where('targeted_parish_id', $user->home_parish_id)
                    ->orWhereHas('matchedRecord', fn ($rq) => $rq->where('originating_parish_id', $user->home_parish_id));
            });
        }

        $certCounts = $certQuery
            ->select('status', DB::raw('COUNT(*) as total'))
            ->groupBy('status')
            ->pluck('total', 'status')
            ->toArray();

        $docRows = $docQuery
            ->select(
                'status',
                DB::raw('COUNT(*) as total'),
                DB::raw('SUM(CASE WHEN certificate_request_id IS NULL THEN 1 ELSE 0 END) as unlinked_total')
            )
            ->groupBy('status')
            ->get();

        $docAllCounts = [];
        $docUnlinkedCounts = [];
        foreach ($docRows as $row) {
            $statusKey = $row->status instanceof DocumentRequestStatusEnum ? $row->status->value : (string) $row->status;
            $docAllCounts[$statusKey] = (int) $row->total;
            $docUnlinkedCounts[$statusKey] = (int) $row->unlinked_total;
        }

        $sumStatuses = static function (array $counts, array $statuses): int {
            $sum = 0;
            foreach ($statuses as $status) {
                $sum += (int) ($counts[$status] ?? 0);
            }

            return $sum;
        };

        $certOpen = $sumStatuses($certCounts, RequestStatusEnum::openValues());
        $certIssued = $sumStatuses($certCounts, ['issued', 'released', 'completed']);
        $certRejected = $sumStatuses($certCounts, [RequestStatusEnum::REJECTED->value, RequestStatusEnum::CANCELLED->value]);
        $certTotal = array_sum(array_map('intval', $certCounts));

        $unlinkedDocOpen = $sumStatuses($docUnlinkedCounts, DocumentRequestStatusEnum::openValues());
        $unlinkedDocCompleted = $sumStatuses($docUnlinkedCounts, [DocumentRequestStatusEnum::COMPLETED->value]);
        $unlinkedDocRejected = $sumStatuses($docUnlinkedCounts, [
            DocumentRequestStatusEnum::REJECTED->value,
            DocumentRequestStatusEnum::CANCELLED->value,
            DocumentRequestStatusEnum::RECORD_NOT_FOUND->value,
        ]);
        $unlinkedDocTotal = array_sum($docUnlinkedCounts);

        $docAllTotal = array_sum($docAllCounts);
        $docAllCompleted = $sumStatuses($docAllCounts, [DocumentRequestStatusEnum::COMPLETED->value]);
        $docAllPending = $sumStatuses($docAllCounts, DocumentRequestStatusEnum::openValues());

        $open = $certOpen + $unlinkedDocOpen;
        $issued = $certIssued + $unlinkedDocCompleted;
        $rejected = $certRejected + $unlinkedDocRejected;

        return [
            'open' => $open,
            'issued' => $issued,
            'pending' => $open,
            'rejected' => $rejected,
            'total' => $certTotal + $unlinkedDocTotal,
            'cert_total' => $certTotal,
            'doc_total' => $docAllTotal,
            'doc_completed' => $docAllCompleted,
            'doc_pending' => $docAllPending,
        ];
    }
}
