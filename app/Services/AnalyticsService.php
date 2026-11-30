<?php

namespace App\Services;

use App\Enums\DocumentRequestStatusEnum;
use App\Enums\RequestStatusEnum;
use App\Enums\ScheduleStatusEnum;
use App\Models\CertificateRequest;
use App\Models\ChartOfAccount;
use App\Models\Clergy;
use App\Models\DocumentRequest;
use App\Models\Parish;
use App\Models\SacramentalRecord;
use App\Models\SacramentSchedule;
use App\Models\Transaction;
use App\Models\TransactionLine;
use App\Models\User;
use App\Models\Vicariate;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class AnalyticsService
{
    /**
     * Resolves request filters, parish/vicariate scoping, dropdown options,
     * and full analytics payload for both the Analytics page and Staff Dashboard.
     *
     * @return array<string, mixed>
     */
    public function getAnalyticsPageData(User $user, Request $request): array
    {
        $isArchdiocese = $user->isArchdioceseWide();

        $vicariateId = $isArchdiocese && $request->filled('vicariate_id')
            ? $request->integer('vicariate_id')
            : null;

        $parishId = $isArchdiocese
            ? ($request->filled('parish_id') ? $request->integer('parish_id') : null)
            : $user->home_parish_id;

        if ($isArchdiocese && $vicariateId !== null && $parishId !== null) {
            $belongsToVicariate = Parish::query()
                ->where('id', $parishId)
                ->where('vicariate_id', $vicariateId)
                ->exists();

            if (! $belongsToVicariate) {
                $parishId = null;
            }
        }

        $filters = [
            'vicariate_id' => $vicariateId,
            'parish_id' => $parishId,
            'period' => (string) $request->input('period', 'all'),
            'year' => (int) $request->input('year', date('Y')),
            'month' => (string) $request->input('month', date('Y-m')),
            'month_num' => $request->filled('month_num') ? $request->integer('month_num') : null,
            'date' => (string) $request->input('date', date('Y-m-d')),
            'date_from' => $request->filled('date_from') ? (string) $request->input('date_from') : null,
            'date_to' => $request->filled('date_to') ? (string) $request->input('date_to') : null,
            'compare' => (string) $request->input('compare', 'none'),

            // Sacraments tab filters & sorting
            'sacrament_type' => (string) $request->input('sacrament_type', 'all'),
            'sacrament_status' => (string) $request->input('sacrament_status', 'all'),
            'clergy_id' => $request->filled('clergy_id') ? $request->integer('clergy_id') : null,
            'sacrament_sort' => (string) $request->input('sacrament_sort', 'total_desc'),

            // Finance tab filters, grouping & sorting
            'tx_type' => (string) $request->input('tx_type', 'all'),
            'account_category' => (string) $request->input('account_category', 'all'),
            'account_code' => $request->filled('account_code') ? (string) $request->input('account_code') : '',
            'expense_category' => (string) $request->input('expense_category', 'all'),
            'payment_method' => (string) $request->input('payment_method', 'all'),
            'tx_status' => (string) $request->input('tx_status', 'all'),
            'amount_min' => $request->filled('amount_min') ? (float) $request->input('amount_min') : null,
            'amount_max' => $request->filled('amount_max') ? (float) $request->input('amount_max') : null,
            'encoded_by' => $request->filled('encoded_by') ? $request->integer('encoded_by') : null,
            'group_by' => (string) $request->input('group_by', 'month'),
            'finance_sort' => (string) $request->input('finance_sort', 'amount_desc'),
        ];

        $scopedParishIds = $this->resolveParishIds($parishId, $filters);
        $analytics = $this->getFullAnalytics($parishId, $filters, $isArchdiocese);

        $vicariates = $isArchdiocese
            ? Vicariate::query()->orderBy('name')->get(['id', 'name'])
            : collect();

        $parishes = $isArchdiocese
            ? Parish::query()
                ->when($vicariateId !== null, fn ($q) => $q->where('vicariate_id', $vicariateId))
                ->orderBy('name')
                ->get(['id', 'name', 'vicariate_id'])
            : ($user->homeParish ? collect([['id' => $user->homeParish->id, 'name' => $user->homeParish->name, 'vicariate_id' => $user->homeParish->vicariate_id]]) : collect());

        $clergyList = Clergy::query()
            ->when($scopedParishIds !== null, fn ($q) => $q->whereHas('assignments', fn ($a) => $a->whereIn('parish_id', $scopedParishIds)))
            ->orderBy('last_name')
            ->get(['id', 'first_name', 'last_name', 'title'])
            ->map(fn (Clergy $c) => [
                'id' => $c->id,
                'name' => $c->titled_name,
            ]);

        $accountsList = ChartOfAccount::query()
            ->where('is_active', true)
            ->orderBy('code')
            ->get(['id', 'code', 'title', 'type']);

        $encoderIds = Transaction::query()
            ->whereNotNull('prepared_by')
            ->when($scopedParishIds !== null, fn ($q) => $q->whereIn('parish_id', $scopedParishIds))
            ->distinct()
            ->pluck('prepared_by');

        $encodersList = User::query()
            ->whereIn('id', $encoderIds)
            ->orderBy('display_name')
            ->get(['id', 'display_name', 'username'])
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->display_name_or_username,
            ]);

        $availableYears = $this->getAvailableYears($scopedParishIds);

        return [
            'sacraments' => $analytics['sacraments'],
            'finance' => $analytics['finance'],
            'allParishesComparison' => $analytics['all_parishes_comparison'],
            'vicariates' => $vicariates,
            'parishes' => $parishes,
            'clergyList' => $clergyList,
            'accountsList' => $accountsList,
            'encodersList' => $encodersList,
            'isArchdioceseWide' => $isArchdiocese,
            'userHomeParish' => $user->homeParish ? ['id' => $user->homeParish->id, 'name' => $user->homeParish->name] : null,
            'availableYears' => $availableYears,
            'filters' => $filters,
        ];
    }

    /**
     * Prepares data packages for both tabs with parish, vicariate, date, and tab filters applied.
     */
    public function getFullAnalytics(?int $parishId = null, array $filters = [], bool $includeAllParishesComparison = false): array
    {
        $sacraments = $this->getSacramentAnalytics($parishId, $filters);
        $finance = $this->getFinanceAnalytics($parishId, $filters);

        $allParishesComparison = ($includeAllParishesComparison && $parishId === null)
            ? $this->getAllParishesComparison($filters)
            : null;

        return [
            'sacraments' => $sacraments,
            'finance' => $finance,
            'all_parishes_comparison' => $allParishesComparison,
        ];
    }

    /**
     * Resolves scoped parish IDs when a single parish or vicariate filter is active.
     *
     * @return array<int, int>|null
     */
    private function resolveParishIds(?int $parishId, array $filters = []): ?array
    {
        if ($parishId !== null) {
            return [$parishId];
        }

        if (! empty($filters['vicariate_id'])) {
            $ids = Parish::query()
                ->where('vicariate_id', (int) $filters['vicariate_id'])
                ->pluck('id')
                ->all();

            return empty($ids) ? [-1] : $ids;
        }

        return null;
    }

    /**
     * Resolves the active date window [Carbon $start, Carbon $end] or null for All Time.
     *
     * @return array{0: Carbon, 1: Carbon}|null
     */
    private function resolveDateWindow(array $filters): ?array
    {
        $period = $filters['period'] ?? 'all';
        $year = (int) ($filters['year'] ?? date('Y'));
        $month = (string) ($filters['month'] ?? date('Y-m'));
        $monthNum = ! empty($filters['month_num']) ? (int) $filters['month_num'] : null;
        $date = (string) ($filters['date'] ?? date('Y-m-d'));

        return match ($period) {
            'year' => [
                Carbon::create($year, 1, 1)->startOfDay(),
                Carbon::create($year, 12, 31)->endOfDay(),
            ],
            'month' => (function () use ($year, $month, $monthNum): array {
                if ($monthNum !== null && $monthNum >= 1 && $monthNum <= 12) {
                    $start = Carbon::create($year, $monthNum, 1)->startOfMonth();

                    return [$start, $start->copy()->endOfMonth()];
                }

                $parts = explode('-', $month);
                $y = (int) ($parts[0] ?? $year);
                $m = max(1, min(12, (int) ($parts[1] ?? date('m'))));
                $start = Carbon::create($y, $m, 1)->startOfMonth();

                return [$start, $start->copy()->endOfMonth()];
            })(),
            'day' => [
                Carbon::parse($date)->startOfDay(),
                Carbon::parse($date)->endOfDay(),
            ],
            'this_month' => [
                Carbon::now()->startOfMonth(),
                Carbon::now()->endOfMonth(),
            ],
            'last_month' => [
                Carbon::now()->subMonthNoOverflow()->startOfMonth(),
                Carbon::now()->subMonthNoOverflow()->endOfMonth(),
            ],
            'this_quarter' => [
                Carbon::now()->startOfQuarter(),
                Carbon::now()->endOfQuarter(),
            ],
            'ytd' => [
                Carbon::now()->startOfYear(),
                Carbon::now()->endOfDay(),
            ],
            'last_12_months' => [
                Carbon::now()->subMonths(11)->startOfMonth(),
                Carbon::now()->endOfDay(),
            ],
            'custom' => (function () use ($filters): ?array {
                $from = ! empty($filters['date_from']) ? Carbon::parse($filters['date_from'])->startOfDay() : null;
                $to = ! empty($filters['date_to']) ? Carbon::parse($filters['date_to'])->endOfDay() : null;

                if (! $from && ! $to) {
                    return null;
                }

                $start = $from ?? $to->copy()->startOfYear();
                $end = $to ?? Carbon::now()->endOfDay();

                if ($start->gt($end)) {
                    [$start, $end] = [$end->copy()->startOfDay(), $start->copy()->endOfDay()];
                }

                return [$start, $end];
            })(),
            default => null,
        };
    }

    /**
     * Resolves the comparison window for 'previous_period' or 'same_period_last_year'.
     *
     * @param  array{0: Carbon, 1: Carbon}|null  $currentWindow
     * @return array{0: Carbon, 1: Carbon}|null
     */
    private function resolveComparisonWindow(?array $currentWindow, array $filters): ?array
    {
        $compare = $filters['compare'] ?? 'none';
        if ($currentWindow === null || $compare === 'none' || $compare === '') {
            return null;
        }

        [$start, $end] = $currentWindow;

        if ($compare === 'same_period_last_year') {
            return [$start->copy()->subYear(), $end->copy()->subYear()];
        }

        $period = $filters['period'] ?? 'all';

        if ($period === 'year') {
            return [$start->copy()->subYear(), $end->copy()->subYear()];
        }

        if (in_array($period, ['month', 'this_month', 'last_month'], true)) {
            $prevStart = $start->copy()->subMonthNoOverflow()->startOfMonth();

            return [$prevStart, $prevStart->copy()->endOfMonth()];
        }

        if ($period === 'this_quarter') {
            $prevStart = $start->copy()->subQuarterNoOverflow()->startOfQuarter();

            return [$prevStart, $prevStart->copy()->endOfQuarter()];
        }

        $days = max(1, (int) $start->diffInDays($end) + 1);
        $prevEnd = $start->copy()->subDay()->endOfDay();
        $prevStart = $prevEnd->copy()->subDays($days - 1)->startOfDay();

        return [$prevStart, $prevEnd];
    }

    /**
     * Builds a standardized KPI comparison payload.
     *
     * @return array<string, mixed>
     */
    private function buildDelta(float|int $current, float|int $previous): array
    {
        $diff = round($current - $previous, 2);

        if (abs((float) $previous) < 0.0001) {
            $changePct = abs((float) $current) < 0.0001 ? 0.0 : 100.0;
        } else {
            $changePct = round(($diff / abs((float) $previous)) * 100, 1);
        }

        return [
            'current' => $current,
            'previous' => $previous,
            'diff' => $diff,
            'change_pct' => $changePct,
            'direction' => $diff > 0 ? 'up' : ($diff < 0 ? 'down' : 'flat'),
        ];
    }

    /**
     * Returns only calendar years that actually contain records or transactions.
     *
     * @param  array<int, int>|null  $parishIds
     * @return array<int, int>
     */
    private function getAvailableYears(?array $parishIds): array
    {
        $yearExpr = fn (string $column): string => match (DB::getDriverName()) {
            'pgsql' => "EXTRACT(YEAR FROM {$column})::int",
            'sqlite' => "CAST(strftime('%Y', {$column}) AS INTEGER)",
            default => "YEAR({$column})",
        };

        $recordYears = SacramentalRecord::query()
            ->when($parishIds !== null, fn ($q) => $q->whereIn('originating_parish_id', $parishIds))
            ->whereNotNull('event_date')
            ->selectRaw("{$yearExpr('event_date')} as yr")
            ->distinct()
            ->pluck('yr')
            ->all();

        $scheduleYears = SacramentSchedule::query()
            ->when($parishIds !== null, fn ($q) => $q->whereIn('parish_id', $parishIds))
            ->whereNotNull('starts_at')
            ->selectRaw("{$yearExpr('starts_at')} as yr")
            ->distinct()
            ->pluck('yr')
            ->all();

        $txYears = Transaction::query()
            ->when($parishIds !== null, fn ($q) => $q->whereIn('parish_id', $parishIds))
            ->whereNotNull('transaction_date')
            ->selectRaw("{$yearExpr('transaction_date')} as yr")
            ->distinct()
            ->pluck('yr')
            ->all();

        $certYears = CertificateRequest::query()
            ->join('sacramental_records', 'certificate_requests.record_id', '=', 'sacramental_records.id')
            ->when($parishIds !== null, fn ($q) => $q->whereIn('sacramental_records.originating_parish_id', $parishIds))
            ->selectRaw("{$yearExpr('certificate_requests.created_at')} as yr")
            ->distinct()
            ->pluck('yr')
            ->all();

        $years = array_values(array_unique(array_filter(
            array_map('intval', array_merge($recordYears, $scheduleYears, $txYears, $certYears)),
            fn (int $y): bool => $y >= 1900 && $y <= 2100
        )));

        rsort($years);

        return ! empty($years) ? $years : [(int) date('Y')];
    }

    /**
     * =========================================================================
     * TAB 1: SACRAMENTS ANALYTICS
     * =========================================================================
     */
    public function getSacramentAnalytics(?int $parishId = null, array $filters = []): array
    {
        $parishIds = $this->resolveParishIds($parishId, $filters);
        $sacramentStatus = (string) ($filters['sacrament_status'] ?? 'all');

        // 1. Certificate Requests (Pending vs Processed) — single combined query per table
        $pendingCertStatuses = match ($sacramentStatus) {
            'completed', 'cancelled' => [],
            default => RequestStatusEnum::openValues(),
        };
        $pendingDocStatuses = match ($sacramentStatus) {
            'completed', 'cancelled' => [],
            default => DocumentRequestStatusEnum::openValues(),
        };

        $processedCertStatuses = match ($sacramentStatus) {
            'upcoming', 'pending' => [],
            'cancelled' => ['rejected', 'cancelled'],
            default => ['issued', 'released', 'completed'],
        };
        $processedDocStatuses = match ($sacramentStatus) {
            'upcoming', 'pending' => [],
            'cancelled' => [
                DocumentRequestStatusEnum::REJECTED->value,
                DocumentRequestStatusEnum::CANCELLED->value,
                DocumentRequestStatusEnum::RECORD_NOT_FOUND->value,
            ],
            default => [DocumentRequestStatusEnum::COMPLETED->value],
        };

        [$pendingCertificates, $processedCertificates] = $this->countCertificatesByTypePair(
            $parishIds,
            $pendingCertStatuses,
            $pendingDocStatuses,
            $processedCertStatuses,
            $processedDocStatuses,
            $filters
        );

        // 2. Shared SacramentalRecord grouped count & 12-month TO_CHAR trend (computed once and reused)
        $recordsQuery = SacramentalRecord::query()
            ->when($parishIds !== null, fn ($q) => $q->whereIn('originating_parish_id', $parishIds));
        $this->applySacramentRecordFilters($recordsQuery, $filters);
        $this->applyDateFilter($recordsQuery, $filters, 'event_date');

        $recordsByType = $recordsQuery
            ->select('sacrament_type', DB::raw('COUNT(*) as total'))
            ->groupBy('sacrament_type')
            ->pluck('total', 'sacrament_type')
            ->toArray();

        $monthlyTrends = $this->getMonthlySeries($parishIds, 12, $filters);

        // 3. Sacrament Appointments (Pending vs Completed)
        $pendingScheduleStatuses = match ($sacramentStatus) {
            'upcoming' => [ScheduleStatusEnum::SCHEDULED->value, ScheduleStatusEnum::CONFIRMED->value],
            'pending' => [ScheduleStatusEnum::REQUESTED->value, ScheduleStatusEnum::ON_HOLD->value, ScheduleStatusEnum::PROCESSING->value],
            'completed' => [],
            'cancelled' => [ScheduleStatusEnum::CANCELLED->value],
            default => ScheduleStatusEnum::openValues(),
        };

        $pendingAppointments = ! empty($pendingScheduleStatuses)
            ? $this->countSchedulesByType($parishIds, $pendingScheduleStatuses, $filters)
            : $this->emptyAppointmentBucket();

        $completedAppointments = in_array($sacramentStatus, ['all', 'completed'], true)
            ? $this->countCompletedSacraments($parishIds, $filters, $recordsByType)
            : $this->emptyAppointmentBucket();

        // 4. Descriptive Historical Metrics (reusing $recordsByType and $monthlyTrends)
        $descriptive = $this->getDescriptiveMetrics(
            $parishIds,
            $filters,
            $pendingCertificates['total'],
            $recordsByType,
            $monthlyTrends
        );

        // 5. Predictive 3-Month Forecast (reusing 12-month baseline when no date window filter is active)
        $forecastingBaseline = $this->resolveDateWindow($filters) === null
            ? $monthlyTrends
            : $this->getMonthlySeries($parishIds, 12, array_merge($filters, ['period' => 'all']));
        $predictive = $this->getPredictiveForecast($forecastingBaseline, 3);

        // 5. Prescriptive Operational Recommendations
        $prescriptive = $this->getPrescriptiveRecommendations($descriptive, $predictive, $parishIds);

        // 6. Period Comparison Deltas (when compare !== 'none' and bounded date window active)
        $comparison = $this->getSacramentComparison($parishIds, $filters, [
            'pending_certificates' => $pendingCertificates['total'],
            'processed_certificates' => $processedCertificates['total'],
            'pending_appointments' => $pendingAppointments['total'],
            'completed_sacraments' => $completedAppointments['total'],
            'total_records' => $descriptive['summary']['total_records'],
        ]);

        return [
            'certificates' => [
                'pending' => $pendingCertificates,
                'processed' => $processedCertificates,
            ],
            'appointments' => [
                'pending' => $pendingAppointments,
                'completed' => $completedAppointments,
            ],
            'descriptive' => $descriptive,
            'predictive' => $predictive,
            'prescriptive' => $prescriptive,
            'comparison' => $comparison,
        ];
    }

    /**
     * Computes comparison deltas for Sacraments KPIs against the previous or prior-year window.
     *
     * @param  array<int, int>|null  $parishIds
     * @param  array<string, int>  $currentMetrics
     * @return array<string, mixed>|null
     */
    private function getSacramentComparison(?array $parishIds, array $filters, array $currentMetrics): ?array
    {
        $currentWindow = $this->resolveDateWindow($filters);
        $compWindow = $this->resolveComparisonWindow($currentWindow, $filters);
        if ($compWindow === null) {
            return null;
        }

        $compFilters = array_merge($filters, [
            'period' => 'custom',
            'date_from' => $compWindow[0]->toDateString(),
            'date_to' => $compWindow[1]->toDateString(),
            'compare' => 'none',
        ]);

        $sacramentStatus = (string) ($compFilters['sacrament_status'] ?? 'all');

        [$prevPendingCertsBucket, $prevProcessedCertsBucket] = $this->countCertificatesByTypePair(
            $parishIds,
            in_array($sacramentStatus, ['completed', 'cancelled'], true) ? [] : RequestStatusEnum::openValues(),
            in_array($sacramentStatus, ['completed', 'cancelled'], true) ? [] : DocumentRequestStatusEnum::openValues(),
            in_array($sacramentStatus, ['upcoming', 'pending'], true) ? [] : ($sacramentStatus === 'cancelled' ? ['rejected', 'cancelled'] : ['issued', 'released', 'completed']),
            in_array($sacramentStatus, ['upcoming', 'pending'], true) ? [] : ($sacramentStatus === 'cancelled' ? [DocumentRequestStatusEnum::REJECTED->value, DocumentRequestStatusEnum::CANCELLED->value, DocumentRequestStatusEnum::RECORD_NOT_FOUND->value] : [DocumentRequestStatusEnum::COMPLETED->value]),
            $compFilters
        );
        $prevPendingCerts = $prevPendingCertsBucket['total'];
        $prevProcessedCerts = $prevProcessedCertsBucket['total'];

        $pendingScheduleStatuses = match ($sacramentStatus) {
            'upcoming' => [ScheduleStatusEnum::SCHEDULED->value, ScheduleStatusEnum::CONFIRMED->value],
            'pending' => [ScheduleStatusEnum::REQUESTED->value, ScheduleStatusEnum::ON_HOLD->value, ScheduleStatusEnum::PROCESSING->value],
            'completed' => [],
            'cancelled' => [ScheduleStatusEnum::CANCELLED->value],
            default => ScheduleStatusEnum::openValues(),
        };

        $prevPendingAppts = ! empty($pendingScheduleStatuses)
            ? $this->countSchedulesByType($parishIds, $pendingScheduleStatuses, $compFilters)['total']
            : 0;

        $prevCompletedAppts = in_array($sacramentStatus, ['all', 'completed'], true)
            ? $this->countCompletedSacraments($parishIds, $compFilters)['total']
            : 0;

        $prevRecordsQuery = SacramentalRecord::query()
            ->when($parishIds !== null, fn ($q) => $q->whereIn('originating_parish_id', $parishIds));
        $this->applySacramentRecordFilters($prevRecordsQuery, $compFilters);
        $this->applyDateFilter($prevRecordsQuery, $compFilters, 'event_date');
        $prevTotalRecords = (int) $prevRecordsQuery->count();

        return [
            'label' => ($filters['compare'] ?? 'none') === 'same_period_last_year' ? 'vs. Same Period Last Year' : 'vs. Previous Period',
            'window' => [
                'from' => $compWindow[0]->toDateString(),
                'to' => $compWindow[1]->toDateString(),
            ],
            'metrics' => [
                'pending_certificates' => $this->buildDelta($currentMetrics['pending_certificates'], $prevPendingCerts),
                'processed_certificates' => $this->buildDelta($currentMetrics['processed_certificates'], $prevProcessedCerts),
                'pending_appointments' => $this->buildDelta($currentMetrics['pending_appointments'], $prevPendingAppts),
                'completed_sacraments' => $this->buildDelta($currentMetrics['completed_sacraments'], $prevCompletedAppts),
                'total_records' => $this->buildDelta($currentMetrics['total_records'], $prevTotalRecords),
            ],
        ];
    }

    /**
     * @return array<string, int>
     */
    private function emptyAppointmentBucket(): array
    {
        return [
            'total' => 0,
            'baptism' => 0,
            'confirmation' => 0,
            'marriage' => 0,
            'funeral' => 0,
            'others' => 0,
        ];
    }

    /**
     * Applies the resolved date window to any Eloquent / DB query.
     */
    private function applyDateFilter($query, array $filters, string $column): void
    {
        $window = $this->resolveDateWindow($filters);
        if ($window === null) {
            return;
        }

        [$start, $end] = $window;
        $query->whereBetween($column, [$start, $end]);
    }

    /**
     * Normalizes a sacrament type filter value into raw DB enum values.
     *
     * @return array<int, string>
     */
    private function sacramentBucketValues(string $bucket): array
    {
        return match (strtolower(trim($bucket))) {
            'baptism' => ['baptism', 'binyag'],
            'confirmation' => ['confirmation', 'kumpil'],
            'marriage' => ['marriage', 'matrimony', 'wedding', 'kasal'],
            'funeral' => ['funeral', 'death', 'patay'],
            default => [],
        };
    }

    /**
     * Applies sacrament_type and clergy_id filters to SacramentalRecord queries.
     */
    private function applySacramentRecordFilters($query, array $filters, string $tablePrefix = ''): void
    {
        $col = fn (string $name): string => $tablePrefix !== '' ? "{$tablePrefix}.{$name}" : $name;

        $sacramentType = (string) ($filters['sacrament_type'] ?? 'all');
        if ($sacramentType !== '' && $sacramentType !== 'all') {
            if ($sacramentType === 'others') {
                $known = array_merge(
                    $this->sacramentBucketValues('baptism'),
                    $this->sacramentBucketValues('confirmation'),
                    $this->sacramentBucketValues('marriage'),
                    $this->sacramentBucketValues('funeral')
                );
                $query->whereNotIn($col('sacrament_type'), $known);
            } else {
                $values = $this->sacramentBucketValues($sacramentType);
                if (! empty($values)) {
                    $query->whereIn($col('sacrament_type'), $values);
                }
            }
        }

        if (! empty($filters['clergy_id'])) {
            $query->where($col('performed_by_clergy_id'), (int) $filters['clergy_id']);
        }
    }

    /**
     * Applies sacrament_type and clergy_id filters to SacramentSchedule queries.
     */
    private function applyScheduleFilters($query, array $filters): void
    {
        $sacramentType = (string) ($filters['sacrament_type'] ?? 'all');
        if ($sacramentType !== '' && $sacramentType !== 'all') {
            $known = array_merge(
                $this->sacramentBucketValues('baptism'),
                $this->sacramentBucketValues('confirmation'),
                $this->sacramentBucketValues('marriage'),
                $this->sacramentBucketValues('funeral')
            );

            if ($sacramentType === 'others') {
                $query->whereNotIn('sacrament_type', $known);
            } else {
                $values = $this->sacramentBucketValues($sacramentType);
                if (! empty($values)) {
                    $query->whereIn('sacrament_type', $values);
                }
            }
        }

        if (! empty($filters['clergy_id'])) {
            $clergyId = (int) $filters['clergy_id'];
            $query->where(function ($q) use ($clergyId): void {
                $q->where('presiding_clergy_id', $clergyId)
                    ->orWhere('requested_clergy_id', $clergyId);
            });
        }
    }

    /**
     * Counts pending and processed certificate requests & unlinked document claims
     * in a single grouped query per table.
     *
     * @param  array<int, int>|null  $parishIds
     * @return array{0: array<string, int>, 1: array<string, int>}
     */
    private function countCertificatesByTypePair(
        ?array $parishIds,
        array $pendingCertStatuses,
        array $pendingDocStatuses,
        array $processedCertStatuses,
        array $processedDocStatuses,
        array $filters = []
    ): array {
        $allCertStatuses = array_values(array_unique(array_merge($pendingCertStatuses, $processedCertStatuses)));
        $allDocStatuses = array_values(array_unique(array_merge($pendingDocStatuses, $processedDocStatuses)));

        $pendingBucket = ['baptism' => 0, 'confirmation' => 0, 'marriage' => 0, 'death' => 0];
        $processedBucket = ['baptism' => 0, 'confirmation' => 0, 'marriage' => 0, 'death' => 0];

        $accumulate = static function (array &$bucket, string $rawType, int $count): void {
            $key = strtolower(trim($rawType));
            match (true) {
                in_array($key, ['baptism', 'binyag'], true) => $bucket['baptism'] += $count,
                in_array($key, ['confirmation', 'kumpil'], true) => $bucket['confirmation'] += $count,
                in_array($key, ['marriage', 'matrimony', 'wedding', 'kasal'], true) => $bucket['marriage'] += $count,
                in_array($key, ['death', 'funeral', 'patay'], true) => $bucket['death'] += $count,
                default => null,
            };
        };

        if (! empty($allCertStatuses)) {
            $certQuery = CertificateRequest::query()
                ->join('sacramental_records', 'certificate_requests.record_id', '=', 'sacramental_records.id')
                ->when($parishIds !== null, fn ($q) => $q->whereIn('sacramental_records.originating_parish_id', $parishIds))
                ->whereIn('certificate_requests.status', $allCertStatuses);

            $this->applySacramentRecordFilters($certQuery, $filters, 'sacramental_records');
            $this->applyDateFilter($certQuery, $filters, 'certificate_requests.created_at');

            $certRows = $certQuery
                ->select('sacramental_records.sacrament_type', 'certificate_requests.status', DB::raw('COUNT(*) as total'))
                ->groupBy('sacramental_records.sacrament_type', 'certificate_requests.status')
                ->get();

            foreach ($certRows as $row) {
                $statusVal = $row->status instanceof \BackedEnum ? (string) $row->status->value : (string) $row->status;
                $typeVal = $row->sacrament_type instanceof \BackedEnum ? (string) $row->sacrament_type->value : (string) $row->sacrament_type;
                $count = (int) $row->total;

                if (in_array($statusVal, $pendingCertStatuses, true)) {
                    $accumulate($pendingBucket, $typeVal, $count);
                }
                if (in_array($statusVal, $processedCertStatuses, true)) {
                    $accumulate($processedBucket, $typeVal, $count);
                }
            }
        }

        if (! empty($allDocStatuses) && empty($filters['clergy_id'])) {
            $docQuery = DocumentRequest::query()
                ->whereNull('document_requests.certificate_request_id')
                ->when($parishIds !== null, function ($q) use ($parishIds): void {
                    $q->where(function ($sub) use ($parishIds): void {
                        $sub->whereIn('document_requests.targeted_parish_id', $parishIds)
                            ->orWhereHas('matchedRecord', fn ($rq) => $rq->whereIn('originating_parish_id', $parishIds));
                    });
                })
                ->whereIn('document_requests.status', $allDocStatuses);

            $sacramentType = (string) ($filters['sacrament_type'] ?? 'all');
            if ($sacramentType !== '' && $sacramentType !== 'all') {
                $values = $this->sacramentBucketValues($sacramentType);
                if ($sacramentType === 'others') {
                    $docQuery->whereRaw('1 = 0');
                } elseif (! empty($values)) {
                    $docQuery->whereIn('document_requests.sacrament_type', $values);
                }
            }

            $this->applyDateFilter($docQuery, $filters, 'document_requests.created_at');

            $docRows = $docQuery
                ->select('document_requests.sacrament_type', 'document_requests.status', DB::raw('COUNT(*) as total'))
                ->groupBy('document_requests.sacrament_type', 'document_requests.status')
                ->get();

            foreach ($docRows as $row) {
                $statusVal = $row->status instanceof \BackedEnum ? (string) $row->status->value : (string) $row->status;
                $typeVal = $row->sacrament_type instanceof \BackedEnum ? (string) $row->sacrament_type->value : (string) $row->sacrament_type;
                $count = (int) $row->total;

                if (in_array($statusVal, $pendingDocStatuses, true)) {
                    $accumulate($pendingBucket, $typeVal, $count);
                }
                if (in_array($statusVal, $processedDocStatuses, true)) {
                    $accumulate($processedBucket, $typeVal, $count);
                }
            }
        }

        $pendingBucket['total'] = $pendingBucket['baptism'] + $pendingBucket['confirmation'] + $pendingBucket['marriage'] + $pendingBucket['death'];
        $processedBucket['total'] = $processedBucket['baptism'] + $processedBucket['confirmation'] + $processedBucket['marriage'] + $processedBucket['death'];

        return [
            [
                'total' => $pendingBucket['total'],
                'baptism' => $pendingBucket['baptism'],
                'confirmation' => $pendingBucket['confirmation'],
                'marriage' => $pendingBucket['marriage'],
                'death' => $pendingBucket['death'],
            ],
            [
                'total' => $processedBucket['total'],
                'baptism' => $processedBucket['baptism'],
                'confirmation' => $processedBucket['confirmation'],
                'marriage' => $processedBucket['marriage'],
                'death' => $processedBucket['death'],
            ],
        ];
    }

    /**
     * Counts certificate requests & unlinked document claims by sacrament type.
     *
     * @param  array<int, int>|null  $parishIds
     */
    private function countCertificatesByType(
        ?array $parishIds,
        array $certStatuses,
        array $docStatuses = [],
        array $filters = []
    ): array {
        $rawCerts = [];
        if (! empty($certStatuses)) {
            $certQuery = CertificateRequest::query()
                ->join('sacramental_records', 'certificate_requests.record_id', '=', 'sacramental_records.id')
                ->when($parishIds !== null, fn ($q) => $q->whereIn('sacramental_records.originating_parish_id', $parishIds))
                ->whereIn('certificate_requests.status', $certStatuses);

            $this->applySacramentRecordFilters($certQuery, $filters, 'sacramental_records');
            $this->applyDateFilter($certQuery, $filters, 'certificate_requests.created_at');

            $rawCerts = $certQuery
                ->select('sacramental_records.sacrament_type', DB::raw('COUNT(*) as total'))
                ->groupBy('sacramental_records.sacrament_type')
                ->pluck('total', 'sacramental_records.sacrament_type')
                ->toArray();
        }

        $rawDocs = [];
        if (! empty($docStatuses) && empty($filters['clergy_id'])) {
            $docQuery = DocumentRequest::query()
                ->whereNull('document_requests.certificate_request_id')
                ->when($parishIds !== null, function ($q) use ($parishIds): void {
                    $q->where(function ($sub) use ($parishIds): void {
                        $sub->whereIn('document_requests.targeted_parish_id', $parishIds)
                            ->orWhereHas('matchedRecord', fn ($rq) => $rq->whereIn('originating_parish_id', $parishIds));
                    });
                })
                ->whereIn('document_requests.status', $docStatuses);

            $sacramentType = (string) ($filters['sacrament_type'] ?? 'all');
            if ($sacramentType !== '' && $sacramentType !== 'all') {
                $values = $this->sacramentBucketValues($sacramentType);
                if ($sacramentType === 'others') {
                    $docQuery->whereRaw('1 = 0');
                } elseif (! empty($values)) {
                    $docQuery->whereIn('document_requests.sacrament_type', $values);
                }
            }

            $this->applyDateFilter($docQuery, $filters, 'document_requests.created_at');

            $rawDocs = $docQuery
                ->select('document_requests.sacrament_type', DB::raw('COUNT(*) as total'))
                ->groupBy('document_requests.sacrament_type')
                ->pluck('total', 'document_requests.sacrament_type')
                ->toArray();
        }

        $baptism = 0;
        $confirmation = 0;
        $marriage = 0;
        $death = 0;

        foreach ([$rawCerts, $rawDocs] as $bucket) {
            foreach ($bucket as $type => $count) {
                $key = strtolower(trim((string) $type));
                $value = (int) $count;

                match (true) {
                    in_array($key, ['baptism', 'binyag'], true) => $baptism += $value,
                    in_array($key, ['confirmation', 'kumpil'], true) => $confirmation += $value,
                    in_array($key, ['marriage', 'matrimony', 'wedding', 'kasal'], true) => $marriage += $value,
                    in_array($key, ['death', 'funeral', 'patay'], true) => $death += $value,
                    default => null,
                };
            }
        }

        return [
            'total' => $baptism + $confirmation + $marriage + $death,
            'baptism' => $baptism,
            'confirmation' => $confirmation,
            'marriage' => $marriage,
            'death' => $death,
        ];
    }

    /**
     * Counts scheduled sacrament appointments sorted into canonical buckets.
     *
     * @param  array<int, int>|null  $parishIds
     */
    private function countSchedulesByType(?array $parishIds, array $statuses, array $filters = []): array
    {
        $query = SacramentSchedule::query()
            ->when($parishIds !== null, fn ($q) => $q->whereIn('parish_id', $parishIds))
            ->whereIn('status', $statuses);

        $this->applyScheduleFilters($query, $filters);
        $this->applyDateFilter($query, $filters, 'starts_at');

        $raw = $query
            ->select('sacrament_type', DB::raw('COUNT(*) as total'))
            ->groupBy('sacrament_type')
            ->pluck('total', 'sacrament_type')
            ->toArray();

        $baptism = 0;
        $confirmation = 0;
        $marriage = 0;
        $funeral = 0;
        $others = 0;

        foreach ($raw as $type => $count) {
            $key = strtolower(trim((string) $type));
            $value = (int) $count;

            match (true) {
                in_array($key, ['baptism', 'binyag']) => $baptism += $value,
                in_array($key, ['confirmation', 'kumpil']) => $confirmation += $value,
                in_array($key, ['marriage', 'matrimony', 'wedding', 'kasal']) => $marriage += $value,
                in_array($key, ['funeral', 'death', 'patay']) => $funeral += $value,
                default => $others += $value,
            };
        }

        return [
            'total' => $baptism + $confirmation + $marriage + $funeral + $others,
            'baptism' => $baptism,
            'confirmation' => $confirmation,
            'marriage' => $marriage,
            'funeral' => $funeral,
            'others' => $others,
        ];
    }

    /**
     * Counts completed sacraments from canonical registry records (Baptism, Confirmation,
     * Marriage, Funeral) and completed non-registry liturgical services (Others).
     *
     * @param  array<int, int>|null  $parishIds
     * @param  array<string, int>|null  $precomputedRecordsByType
     */
    private function countCompletedSacraments(?array $parishIds, array $filters = [], ?array $precomputedRecordsByType = null): array
    {
        $sacramentFilter = (string) ($filters['sacrament_type'] ?? 'all');

        $baptism = 0;
        $confirmation = 0;
        $marriage = 0;
        $funeral = 0;

        if ($sacramentFilter !== 'others') {
            if ($precomputedRecordsByType !== null) {
                $rawRecords = $precomputedRecordsByType;
            } else {
                $recordsQuery = SacramentalRecord::query()
                    ->when($parishIds !== null, fn ($q) => $q->whereIn('originating_parish_id', $parishIds));

                $this->applySacramentRecordFilters($recordsQuery, $filters);
                $this->applyDateFilter($recordsQuery, $filters, 'event_date');

                $rawRecords = $recordsQuery
                    ->select('sacrament_type', DB::raw('COUNT(*) as total'))
                    ->groupBy('sacrament_type')
                    ->pluck('total', 'sacrament_type')
                    ->toArray();
            }

            foreach ($rawRecords as $type => $count) {
                $key = strtolower(trim((string) $type));
                $value = (int) $count;

                match (true) {
                    in_array($key, ['baptism', 'binyag']) => $baptism += $value,
                    in_array($key, ['confirmation', 'kumpil']) => $confirmation += $value,
                    in_array($key, ['marriage', 'matrimony', 'wedding', 'kasal']) => $marriage += $value,
                    in_array($key, ['death', 'funeral', 'patay']) => $funeral += $value,
                    default => null,
                };
            }
        }

        $others = 0;
        if ($sacramentFilter === 'all' || $sacramentFilter === 'others') {
            $nonRegistryTypes = [
                'blessing',
                'sponsored_mass',
                'bone_transfer',
                'eucharist',
                'anointing',
                'reconciliation',
                'meeting',
                'office_activity',
                'other',
            ];

            $schedulesQuery = SacramentSchedule::query()
                ->when($parishIds !== null, fn ($q) => $q->whereIn('parish_id', $parishIds))
                ->where('status', 'completed')
                ->where(function ($q) use ($nonRegistryTypes): void {
                    $q->whereIn('sacrament_type', $nonRegistryTypes)
                        ->orWhere(function ($sub): void {
                            $sub->whereNotIn('sacrament_type', [
                                'baptism', 'binyag',
                                'confirmation', 'kumpil',
                                'wedding', 'matrimony', 'marriage', 'kasal',
                                'funeral', 'death', 'patay',
                            ])->whereNull('record_id');
                        });
                });

            if (! empty($filters['clergy_id'])) {
                $clergyId = (int) $filters['clergy_id'];
                $schedulesQuery->where(function ($q) use ($clergyId): void {
                    $q->where('presiding_clergy_id', $clergyId)
                        ->orWhere('requested_clergy_id', $clergyId);
                });
            }

            $this->applyDateFilter($schedulesQuery, $filters, 'starts_at');
            $others = (int) $schedulesQuery->count();
        }

        return [
            'total' => $baptism + $confirmation + $marriage + $funeral + $others,
            'baptism' => $baptism,
            'confirmation' => $confirmation,
            'marriage' => $marriage,
            'funeral' => $funeral,
            'others' => $others,
        ];
    }

    /**
     * Computes descriptive canonical metrics and statistical dispersion.
     *
     * @param  array<int, int>|null  $parishIds
     * @param  array<string, int>|null  $precomputedRecordsByType
     * @param  array<int, array<string, mixed>>|null  $precomputedMonthlyTrends
     */
    public function getDescriptiveMetrics(
        ?array $parishIds = null,
        array $filters = [],
        ?int $pendingCertificatesOverride = null,
        ?array $precomputedRecordsByType = null,
        ?array $precomputedMonthlyTrends = null
    ): array {
        if ($precomputedRecordsByType !== null) {
            $recordsByType = $precomputedRecordsByType;
        } else {
            $recordsQuery = SacramentalRecord::query()
                ->when($parishIds !== null, fn ($q) => $q->whereIn('originating_parish_id', $parishIds));
            $this->applySacramentRecordFilters($recordsQuery, $filters);
            $this->applyDateFilter($recordsQuery, $filters, 'event_date');

            $recordsByType = $recordsQuery
                ->select('sacrament_type', DB::raw('COUNT(*) as total'))
                ->groupBy('sacrament_type')
                ->pluck('total', 'sacrament_type')
                ->toArray();
        }

        $scheduleQuery = SacramentSchedule::query()
            ->when($parishIds !== null, fn ($q) => $q->whereIn('parish_id', $parishIds));
        $this->applyScheduleFilters($scheduleQuery, $filters);
        $this->applyDateFilter($scheduleQuery, $filters, 'starts_at');

        $scheduleStats = $scheduleQuery
            ->select('status', DB::raw('COUNT(*) as total'))
            ->groupBy('status')
            ->pluck('total', 'status')
            ->toArray();

        $monthlyTrends = $precomputedMonthlyTrends ?? $this->getMonthlySeries($parishIds, 12, $filters);

        $counts = array_column($monthlyTrends, 'count');
        $n = count($counts);
        $mean = $n > 0 ? array_sum($counts) / $n : 0;
        $variance = $n > 0
            ? array_sum(array_map(fn ($x) => pow($x - $mean, 2), $counts)) / $n
            : 0;

        $pendingCertificates = $pendingCertificatesOverride ?? $this->countCertificatesByType(
            $parishIds,
            RequestStatusEnum::openValues(),
            DocumentRequestStatusEnum::openValues(),
            $filters
        )['total'];

        return [
            'records_by_type' => $recordsByType,
            'schedule_stats' => $scheduleStats,
            'monthly_trends' => $monthlyTrends,
            'summary' => [
                'total_records' => array_sum($recordsByType),
                'monthly_average' => round($mean, 2),
                'monthly_std_dev' => round(sqrt($variance), 2),
                'pending_certificates' => $pendingCertificates,
            ],
        ];
    }

    /**
     * Ordinary Least Squares linear regression to forecast upcoming demand.
     * Requires at least 6 months with recorded data before generating projections.
     */
    public function getPredictiveForecast(array $historicalTrends, int $monthsToPredict = 3): array
    {
        $minimumMonths = 6;
        $monthsWithData = count(array_filter(
            $historicalTrends,
            fn (array $item): bool => ((int) ($item['count'] ?? 0)) > 0
        ));

        if ($monthsWithData < $minimumMonths) {
            return [
                'slope' => 0,
                'trend_direction' => 'insufficient_data',
                'has_enough_data' => false,
                'months_with_data' => $monthsWithData,
                'minimum_months_required' => $minimumMonths,
                'message' => 'Not enough data to forecast yet.',
                'forecast' => [],
            ];
        }

        $activeSeries = $historicalTrends;
        while (! empty($activeSeries) && ((int) ($activeSeries[0]['count'] ?? 0)) === 0) {
            array_shift($activeSeries);
        }

        $n = count($activeSeries);
        if ($n < $minimumMonths) {
            return [
                'slope' => 0,
                'trend_direction' => 'insufficient_data',
                'has_enough_data' => false,
                'months_with_data' => $monthsWithData,
                'minimum_months_required' => $minimumMonths,
                'message' => 'Not enough data to forecast yet.',
                'forecast' => [],
            ];
        }

        $x = range(1, $n);
        $y = array_column($activeSeries, 'count');

        $sumX = array_sum($x);
        $sumY = array_sum($y);
        $sumXY = 0;
        $sumX2 = 0;

        for ($i = 0; $i < $n; $i++) {
            $sumXY += ($x[$i] * $y[$i]);
            $sumX2 += ($x[$i] * $x[$i]);
        }

        $denominator = ($n * $sumX2) - ($sumX * $sumX);
        $slope = $denominator != 0 ? (($n * $sumXY) - ($sumX * $sumY)) / $denominator : 0;
        $intercept = ($sumY - ($slope * $sumX)) / $n;

        $forecast = [];
        $lastDate = Carbon::parse(end($activeSeries)['month'].'-01');

        for ($step = 1; $step <= $monthsToPredict; $step++) {
            $futureX = $n + $step;
            $predictedValue = max(0, round(($slope * $futureX) + $intercept));
            $futureMonth = $lastDate->copy()->addMonths($step)->format('Y-m');

            $forecast[] = [
                'month' => $futureMonth,
                'predicted_count' => (int) $predictedValue,
                'is_forecast' => true,
            ];
        }

        return [
            'slope' => round($slope, 3),
            'trend_direction' => $slope > 0.2 ? 'upward' : ($slope < -0.2 ? 'downward' : 'stable'),
            'has_enough_data' => true,
            'months_with_data' => $monthsWithData,
            'minimum_months_required' => $minimumMonths,
            'message' => null,
            'forecast' => $forecast,
        ];
    }

    /**
     * Actionable operational recommendations based on metrics.
     *
     * @param  array<int, int>|null  $parishIds
     */
    public function getPrescriptiveRecommendations(array $descriptive, array $predictive, ?array $parishIds = null): array
    {
        $recommendations = [];
        $monthlyAvg = $descriptive['summary']['monthly_average'];

        $surgeMonths = [];
        $highestPeak = 0;

        foreach ($predictive['forecast'] as $futureMonth) {
            if ($monthlyAvg > 0 && $futureMonth['predicted_count'] > ($monthlyAvg * 1.25)) {
                $surgeMonths[] = "{$futureMonth['month']} ({$futureMonth['predicted_count']} est.)";
                if ($futureMonth['predicted_count'] > $highestPeak) {
                    $highestPeak = $futureMonth['predicted_count'];
                }
            }
        }

        if (! empty($surgeMonths)) {
            $increasePct = round((($highestPeak - $monthlyAvg) / $monthlyAvg) * 100);
            $monthList = implode(', ', $surgeMonths);
            $recommendations[] = [
                'category' => 'Scheduling & Capacity',
                'priority' => 'high',
                'title' => 'Multi-Month Demand Surge Projected',
                'insight' => "Forecasted volume peaks up to {$increasePct}% above monthly average ({$monthlyAvg}) across: {$monthList}.",
                'action' => 'Open additional weekend sacrament slots and pre-assign assisting clergy.',
            ];
        } else {
            $scheduledCount = $descriptive['schedule_stats']['scheduled'] ?? ($descriptive['schedule_stats']['confirmed'] ?? 0);
            $requestedCount = $descriptive['schedule_stats']['requested'] ?? ($descriptive['schedule_stats']['pending'] ?? 0);

            if ($requestedCount > 0 || $scheduledCount > 0) {
                $recommendations[] = [
                    'category' => 'Scheduling & Capacity',
                    'priority' => 'medium',
                    'title' => 'Active Sacrament Booking Management',
                    'insight' => "Parish booking capacity: {$scheduledCount} confirmed booking(s) and {$requestedCount} pending request(s).",
                    'action' => 'Review pending ceremony reservations and confirm presiding clergy availability.',
                ];
            } else {
                $recommendations[] = [
                    'category' => 'Scheduling & Capacity',
                    'priority' => 'low',
                    'title' => 'Scheduling Capacity Stable',
                    'insight' => 'No critical appointment backlogs identified.',
                    'action' => 'Maintain current calendar slot distribution.',
                ];
            }
        }

        if (! empty($descriptive['records_by_type'])) {
            arsort($descriptive['records_by_type']);
            $topSacrament = array_key_first($descriptive['records_by_type']);
            $topCount = $descriptive['records_by_type'][$topSacrament];
            $totalRecords = $descriptive['summary']['total_records'];

            if ($totalRecords > 0 && ($topCount / $totalRecords) >= 0.45) {
                $sharePct = round(($topCount / $totalRecords) * 100);
                $formattedName = ucfirst($topSacrament);
                $recommendations[] = [
                    'category' => 'Sacrament Focus',
                    'priority' => 'medium',
                    'title' => "High Concentration in {$formattedName} Records ({$sharePct}%)",
                    'insight' => "{$formattedName} accounts for {$topCount} out of {$totalRecords} total records.",
                    'action' => "Pre-prepare {$formattedName} certificates and schedule priority seminars.",
                ];
            }
        }

        $pendingCerts = $descriptive['summary']['pending_certificates'];
        if ($pendingCerts >= 15) {
            $recommendations[] = [
                'category' => 'Document Processing',
                'priority' => 'medium',
                'title' => "Certificate Backlog Alert ({$pendingCerts} Pending)",
                'insight' => 'Pending certificate requests have crossed the 15-request threshold.',
                'action' => 'Schedule a dedicated verification and printing window.',
            ];
        }

        $activeClergyCount = Clergy::query()
            ->when($parishIds !== null, fn ($q) => $q->whereHas('assignments', fn ($a) => $a->whereIn('parish_id', $parishIds)))
            ->count();

        if ($activeClergyCount > 0 && ($monthlyAvg / $activeClergyCount) > 25) {
            $recommendations[] = [
                'category' => 'Clergy Allocation',
                'priority' => 'high',
                'title' => 'High Clergy-to-Sacrament Ratio',
                'insight' => 'Average monthly sacraments per active clergy member exceeds 25 ceremonies.',
                'action' => 'Request visiting clergy support for peak weekends.',
            ];
        }

        if (empty($recommendations)) {
            $recommendations[] = [
                'category' => 'System Status',
                'priority' => 'low',
                'title' => 'Optimal Parish Operations',
                'insight' => 'Sacrament demand, clergy ratios, and certificate queues are within normal thresholds.',
                'action' => 'Maintain current scheduling intervals and standard staff rotation.',
            ];
        }

        return $recommendations;
    }

    /**
     * Builds time-series monthly trend counts for sacramental records grouped by settlement/event date.
     *
     * @param  array<int, int>|null  $parishIds
     */
    private function getMonthlySeries(?array $parishIds, int $months, array $filters = []): array
    {
        $dateExpr = 'COALESCE(event_date, CAST(created_at AS DATE))';
        $dateFormat = match (DB::getDriverName()) {
            'pgsql' => "TO_CHAR({$dateExpr}, 'YYYY-MM')",
            'sqlite' => "strftime('%Y-%m', {$dateExpr})",
            default => "DATE_FORMAT({$dateExpr}, '%Y-%m')",
        };

        $window = $this->resolveDateWindow($filters);
        if ($window !== null) {
            $startDate = $window[0]->copy()->startOfMonth();
            $endDate = $window[1]->copy()->endOfMonth();
        } else {
            $startDate = Carbon::now()->subMonths($months - 1)->startOfMonth();
            $endDate = Carbon::now()->endOfMonth();
        }

        $raw = SacramentalRecord::query()
            ->when($parishIds !== null, fn ($q) => $q->whereIn('originating_parish_id', $parishIds))
            ->whereRaw("{$dateExpr} BETWEEN ? AND ?", [$startDate->toDateString(), $endDate->toDateString()]);

        $this->applySacramentRecordFilters($raw, $filters);

        $countsByMonth = $raw
            ->select(DB::raw("$dateFormat as month"), DB::raw('COUNT(*) as count'))
            ->groupBy('month')
            ->pluck('count', 'month')
            ->toArray();

        $series = [];
        $cursor = $startDate->copy();
        while ($cursor->lte($endDate)) {
            $monthKey = $cursor->format('Y-m');
            $series[] = [
                'month' => $monthKey,
                'count' => (int) ($countsByMonth[$monthKey] ?? 0),
                'is_forecast' => false,
            ];
            $cursor->addMonth();
        }

        return $series;
    }

    /**
     * =========================================================================
     * TAB 2: FINANCE ANALYTICS
     * =========================================================================
     */
    public function getFinanceAnalytics(?int $parishId = null, array $filters = [], int $months = 6): array
    {
        $parishIds = $this->resolveParishIds($parishId, $filters);
        $txType = (string) ($filters['tx_type'] ?? 'all');

        $totalCashIn = $txType === 'check'
            ? 0.0
            : $this->sumFinanceSide($parishIds, 'receipt', $filters);

        $totalCashOut = $txType === 'receipt'
            ? 0.0
            : $this->sumFinanceSide($parishIds, 'check', $filters);

        $netTotal = round($totalCashIn - $totalCashOut, 2);

        $accountCategory = (string) ($filters['account_category'] ?? 'all');

        $inflowTypes = $accountCategory === 'all'
            ? ['revenue']
            : ($accountCategory === 'revenue' ? ['revenue'] : ($accountCategory === 'liability' ? ['liability'] : []));

        $outflowExpenseTypes = ($accountCategory === 'all' || $accountCategory === 'expense') ? ['expense'] : [];
        $outflowOtherTypes = match ($accountCategory) {
            'all' => ['asset', 'liability', 'equity'],
            'asset' => ['asset'],
            'liability' => ['liability'],
            default => [],
        };

        $inflowByAccount = ($txType === 'check' || empty($inflowTypes))
            ? []
            : $this->getAccountCodeBreakdown($parishIds, 'receipt', $filters, $inflowTypes);

        $outflowByAccount = ($txType === 'receipt' || empty($outflowExpenseTypes))
            ? []
            : $this->getAccountCodeBreakdown($parishIds, 'check', $filters, $outflowExpenseTypes);

        $assetOutflowByAccount = ($txType === 'receipt' || empty($outflowOtherTypes))
            ? []
            : $this->getAccountCodeBreakdown($parishIds, 'check', $filters, $outflowOtherTypes);

        // If user explicitly filters to Liability or Asset on receipts/checks, also populate asset/liability inflows if applicable
        if ($accountCategory === 'asset' && $txType === 'receipt') {
            $inflowByAccount = $this->getAccountCodeBreakdown($parishIds, 'receipt', $filters, ['asset']);
        }

        $monthlyCashflow = $this->getMonthlyCashflowSeries($parishIds, $filters, $months);
        $groupedBreakdown = $this->getFinanceGroupedBreakdown($parishIds, $filters, $months);
        $comparison = $this->getFinanceComparison($parishIds, $filters, [
            'total_cash_in' => round($totalCashIn, 2),
            'total_cash_out' => round($totalCashOut, 2),
            'net_total' => $netTotal,
        ]);

        return [
            'summary' => [
                'total_cash_in' => round($totalCashIn, 2),
                'total_cash_out' => round($totalCashOut, 2),
                'net_total' => $netTotal,
                'is_surplus' => $netTotal >= 0,
            ],
            'inflow_by_account' => $inflowByAccount,
            'outflow_by_account' => $outflowByAccount,
            'asset_outflow_by_account' => $assetOutflowByAccount,
            'monthly_cashflow' => $monthlyCashflow,
            'grouped_breakdown' => $groupedBreakdown,
            'comparison' => $comparison,
        ];
    }

    /**
     * Sums filtered credit_amount (for receipts) or debit_amount (for checks).
     *
     * @param  array<int, int>|null  $parishIds
     */
    private function sumFinanceSide(?array $parishIds, string $transactionType, array $filters): float
    {
        $amountColumn = $transactionType === 'receipt' ? 'credit_amount' : 'debit_amount';

        $query = TransactionLine::query()
            ->join('transactions', 'transaction_lines.transaction_id', '=', 'transactions.id')
            ->join('chart_of_accounts', 'transaction_lines.chart_of_account_id', '=', 'chart_of_accounts.id')
            ->when($parishIds !== null, fn ($q) => $q->whereIn('transactions.parish_id', $parishIds))
            ->where('transactions.type', $transactionType)
            ->where("transaction_lines.{$amountColumn}", '>', 0);

        $this->applyFinanceFilters($query, $filters, $transactionType);
        $this->applyDateFilter($query, $filters, 'transactions.transaction_date');

        return (float) $query->sum("transaction_lines.{$amountColumn}");
    }

    /**
     * Applies Finance tab filters (status, encoder, account category/code, expense category,
     * payment method, and transaction amount range).
     */
    private function applyFinanceFilters($query, array $filters, ?string $transactionType = null): void
    {
        // Account Category filter
        $accountCategory = (string) ($filters['account_category'] ?? 'all');
        if ($accountCategory !== '' && $accountCategory !== 'all') {
            $query->where('chart_of_accounts.type', $accountCategory);
        } elseif ($transactionType === 'receipt') {
            // Exclude cash/asset contra-debit lines on receipts; only credit revenue/liability lines represent inflows
            $query->whereIn('chart_of_accounts.type', ['revenue', 'liability']);
        } elseif ($transactionType === 'check') {
            // Exclude cash/bank contra-credit lines; debits represent expense/asset/liability uses
            $query->whereIn('chart_of_accounts.type', ['expense', 'asset', 'liability', 'equity']);
        }

        // Specific Account Code
        if (! empty($filters['account_code'])) {
            $query->where('chart_of_accounts.code', (string) $filters['account_code']);
        }

        // Expense Category prefix (e.g. 51 = Pastoral, 52 = Operating, etc.)
        $expenseCategory = (string) ($filters['expense_category'] ?? 'all');
        if ($expenseCategory !== '' && $expenseCategory !== 'all') {
            $query->where('chart_of_accounts.code', 'like', "{$expenseCategory}%");
        }

        // Transaction Status
        $txStatus = (string) ($filters['tx_status'] ?? 'all');
        if ($txStatus !== '' && $txStatus !== 'all') {
            if ($txStatus === 'pending') {
                $query->whereIn('transactions.status', ['pending', 'pending_approval', 'draft']);
            } else {
                $query->where('transactions.status', $txStatus);
            }
        }

        // Encoded By (prepared_by)
        if (! empty($filters['encoded_by'])) {
            $query->where('transactions.prepared_by', (int) $filters['encoded_by']);
        }

        // Payment Method filter (based on transaction type / contra-line notes or cash/bank account)
        $paymentMethod = (string) ($filters['payment_method'] ?? 'all');
        if ($paymentMethod !== '' && $paymentMethod !== 'all') {
            $query->whereExists(function ($sub) use ($paymentMethod): void {
                $sub->select(DB::raw(1))
                    ->from('transaction_lines as pm_lines')
                    ->join('chart_of_accounts as pm_coa', 'pm_lines.chart_of_account_id', '=', 'pm_coa.id')
                    ->whereColumn('pm_lines.transaction_id', 'transactions.id');

                match ($paymentMethod) {
                    'check' => $sub->where(function ($w): void {
                        $w->where('transactions.type', 'check')
                            ->orWhereRaw('LOWER(COALESCE(pm_lines.notes, \'\')) LIKE ?', ['%check%']);
                    }),
                    'bank_transfer' => $sub->where(function ($w): void {
                        $w->where('pm_coa.code', 'like', '1103%')
                            ->orWhere('pm_coa.code', 'like', '1104%')
                            ->orWhereRaw('LOWER(COALESCE(pm_lines.notes, \'\')) LIKE ?', ['%bank%'])
                            ->orWhereRaw('LOWER(COALESCE(pm_lines.notes, \'\')) LIKE ?', ['%transfer%']);
                    }),
                    'gcash_online' => $sub->where(function ($w): void {
                        $w->whereRaw('LOWER(COALESCE(pm_lines.notes, \'\')) LIKE ?', ['%gcash%'])
                            ->orWhereRaw('LOWER(COALESCE(pm_lines.notes, \'\')) LIKE ?', ['%online%'])
                            ->orWhereRaw('LOWER(COALESCE(pm_lines.notes, \'\')) LIKE ?', ['%maya%']);
                    }),
                    default => $sub->where(function ($w): void {
                        $w->whereIn('pm_coa.code', ['1010', '1101', '1102'])
                            ->orWhereRaw('LOWER(COALESCE(pm_lines.notes, \'\')) LIKE ?', ['%cash%']);
                    }),
                };
            });
        }

        // Transaction Amount Range (on transaction total debit = total credit)
        $amountMin = $filters['amount_min'] ?? null;
        $amountMax = $filters['amount_max'] ?? null;
        if ($amountMin !== null) {
            $query->whereRaw(
                '(SELECT COALESCE(SUM(tl_amt.debit_amount), 0) FROM transaction_lines tl_amt WHERE tl_amt.transaction_id = transactions.id) >= CAST(? AS DECIMAL(15, 2))',
                [(float) $amountMin]
            );
        }
        if ($amountMax !== null) {
            $query->whereRaw(
                '(SELECT COALESCE(SUM(tl_amt.debit_amount), 0) FROM transaction_lines tl_amt WHERE tl_amt.transaction_id = transactions.id) <= CAST(? AS DECIMAL(15, 2))',
                [(float) $amountMax]
            );
        }
    }

    /**
     * Sorts ranked Finance arrays by Amount (desc), Account Code, or Name (A-Z).
     *
     * @param  array<int, array<string, mixed>>  $rows
     * @return array<int, array<string, mixed>>
     */
    private function sortFinanceRows(array $rows, string $sortBy, string $amountKey = 'total', string $codeKey = 'account_code', string $nameKey = 'account_name'): array
    {
        usort($rows, function (array $a, array $b) use ($sortBy, $amountKey, $codeKey, $nameKey): int {
            return match ($sortBy) {
                'account_code' => strcmp((string) ($a[$codeKey] ?? ''), (string) ($b[$codeKey] ?? '')),
                'name_asc' => strcasecmp((string) ($a[$nameKey] ?? $a['label'] ?? ''), (string) ($b[$nameKey] ?? $b['label'] ?? '')),
                default => ($b[$amountKey] ?? 0) <=> ($a[$amountKey] ?? 0),
            };
        });

        return $rows;
    }

    /**
     * Account code breakdown for receipts (credit_amount) or checks (debit_amount),
     * filtered by Chart of Accounts type and sorted per finance_sort.
     *
     * @param  array<int, int>|null  $parishIds
     */
    private function getAccountCodeBreakdown(
        ?array $parishIds,
        string $transactionType,
        array $filters = [],
        array $accountTypes = []
    ): array {
        $amountColumn = $transactionType === 'receipt' ? 'credit_amount' : 'debit_amount';

        $query = TransactionLine::query()
            ->join('transactions', 'transaction_lines.transaction_id', '=', 'transactions.id')
            ->join('chart_of_accounts', 'transaction_lines.chart_of_account_id', '=', 'chart_of_accounts.id')
            ->when($parishIds !== null, fn ($q) => $q->whereIn('transactions.parish_id', $parishIds))
            ->when(! empty($accountTypes), fn ($q) => $q->whereIn('chart_of_accounts.type', $accountTypes))
            ->where('transactions.type', $transactionType)
            ->where("transaction_lines.{$amountColumn}", '>', 0);

        $this->applyFinanceFilters($query, $filters, $transactionType);
        $this->applyDateFilter($query, $filters, 'transactions.transaction_date');

        $rows = $query
            ->select(
                'chart_of_accounts.code as account_code',
                'chart_of_accounts.title as account_name',
                'chart_of_accounts.type as account_type',
                DB::raw("SUM(transaction_lines.{$amountColumn}) as total_amount"),
                DB::raw('COUNT(transaction_lines.id) as entry_count')
            )
            ->groupBy('chart_of_accounts.code', 'chart_of_accounts.title', 'chart_of_accounts.type')
            ->get()
            ->map(fn ($row) => [
                'account_code' => $row->account_code,
                'account_name' => $row->account_name,
                'account_type' => $row->account_type,
                'label' => "{$row->account_code} - {$row->account_name}",
                'total' => round((float) $row->total_amount, 2),
                'entry_count' => (int) $row->entry_count,
            ])
            ->toArray();

        return $this->sortFinanceRows($rows, (string) ($filters['finance_sort'] ?? 'amount_desc'));
    }

    /**
     * Builds cashflow series (cash_in and cash_out by month).
     *
     * @param  array<int, int>|null  $parishIds
     */
    private function getMonthlyCashflowSeries(?array $parishIds, array $filters = [], int $months = 6): array
    {
        $dateFormat = match (DB::getDriverName()) {
            'pgsql' => "TO_CHAR(transactions.transaction_date, 'YYYY-MM')",
            'sqlite' => "strftime('%Y-%m', transactions.transaction_date)",
            default => "DATE_FORMAT(transactions.transaction_date, '%Y-%m')",
        };

        $window = $this->resolveDateWindow($filters);
        if ($window !== null) {
            $startDate = $window[0]->copy()->startOfMonth();
            $endDate = $window[1]->copy()->endOfMonth();
        } else {
            $startDate = Carbon::now()->subMonths($months - 1)->startOfMonth();
            $endDate = Carbon::now()->endOfMonth();
        }

        $monthsToGenerate = [];
        $cursor = $startDate->copy();
        while ($cursor->lte($endDate)) {
            $monthsToGenerate[] = $cursor->format('Y-m');
            $cursor->addMonth();
        }

        $txType = (string) ($filters['tx_type'] ?? 'all');

        $inRows = [];
        if ($txType !== 'check') {
            $inQuery = TransactionLine::query()
                ->join('transactions', 'transaction_lines.transaction_id', '=', 'transactions.id')
                ->join('chart_of_accounts', 'transaction_lines.chart_of_account_id', '=', 'chart_of_accounts.id')
                ->when($parishIds !== null, fn ($q) => $q->whereIn('transactions.parish_id', $parishIds))
                ->where('transactions.type', 'receipt')
                ->where('transaction_lines.credit_amount', '>', 0)
                ->whereBetween('transactions.transaction_date', [$startDate, $endDate]);

            $this->applyFinanceFilters($inQuery, $filters, 'receipt');

            $inRows = $inQuery
                ->select(DB::raw("$dateFormat as month"), DB::raw('SUM(transaction_lines.credit_amount) as total'))
                ->groupBy('month')
                ->pluck('total', 'month')
                ->toArray();
        }

        $outRows = [];
        if ($txType !== 'receipt') {
            $outQuery = TransactionLine::query()
                ->join('transactions', 'transaction_lines.transaction_id', '=', 'transactions.id')
                ->join('chart_of_accounts', 'transaction_lines.chart_of_account_id', '=', 'chart_of_accounts.id')
                ->when($parishIds !== null, fn ($q) => $q->whereIn('transactions.parish_id', $parishIds))
                ->where('transactions.type', 'check')
                ->where('transaction_lines.debit_amount', '>', 0)
                ->whereBetween('transactions.transaction_date', [$startDate, $endDate]);

            $this->applyFinanceFilters($outQuery, $filters, 'check');

            $outRows = $outQuery
                ->select(DB::raw("$dateFormat as month"), DB::raw('SUM(transaction_lines.debit_amount) as total'))
                ->groupBy('month')
                ->pluck('total', 'month')
                ->toArray();
        }

        $series = [];
        foreach ($monthsToGenerate as $mKey) {
            $series[] = [
                'month' => $mKey,
                'cash_in' => round((float) ($inRows[$mKey] ?? 0), 2),
                'cash_out' => round((float) ($outRows[$mKey] ?? 0), 2),
            ];
        }

        return $series;
    }

    /**
     * Produces grouped finance breakdown by Month, Quarter, Account Code, or Parish.
     *
     * @param  array<int, int>|null  $parishIds
     * @return array<int, array<string, mixed>>
     */
    private function getFinanceGroupedBreakdown(?array $parishIds, array $filters, int $months = 6): array
    {
        $groupBy = (string) ($filters['group_by'] ?? 'month');
        $sortBy = (string) ($filters['finance_sort'] ?? 'amount_desc');
        $txType = (string) ($filters['tx_type'] ?? 'all');

        if ($groupBy === 'quarter') {
            $monthly = $this->getMonthlyCashflowSeries($parishIds, $filters, max($months, 12));
            $quarters = [];
            foreach ($monthly as $row) {
                [$yr, $mo] = explode('-', $row['month']);
                $qNum = (int) ceil(((int) $mo) / 3);
                $qKey = "{$yr}-Q{$qNum}";
                if (! isset($quarters[$qKey])) {
                    $quarters[$qKey] = ['group_key' => $qKey, 'label' => $qKey, 'cash_in' => 0.0, 'cash_out' => 0.0, 'net' => 0.0];
                }
                $quarters[$qKey]['cash_in'] = round($quarters[$qKey]['cash_in'] + $row['cash_in'], 2);
                $quarters[$qKey]['cash_out'] = round($quarters[$qKey]['cash_out'] + $row['cash_out'], 2);
                $quarters[$qKey]['net'] = round($quarters[$qKey]['cash_in'] - $quarters[$qKey]['cash_out'], 2);
            }

            return array_values($quarters);
        }

        if ($groupBy === 'account_code') {
            $combined = [];

            $inRows = $txType === 'check' ? [] : $this->getAccountCodeBreakdown($parishIds, 'receipt', $filters);
            $outRows = $txType === 'receipt' ? [] : $this->getAccountCodeBreakdown($parishIds, 'check', $filters);

            foreach ($inRows as $row) {
                $code = $row['account_code'];
                $combined[$code] = [
                    'group_key' => $code,
                    'account_code' => $code,
                    'account_name' => $row['account_name'],
                    'label' => $row['label'],
                    'cash_in' => $row['total'],
                    'cash_out' => 0.0,
                    'net' => $row['total'],
                    'total' => $row['total'],
                ];
            }

            foreach ($outRows as $row) {
                $code = $row['account_code'];
                if (! isset($combined[$code])) {
                    $combined[$code] = [
                        'group_key' => $code,
                        'account_code' => $code,
                        'account_name' => $row['account_name'],
                        'label' => $row['label'],
                        'cash_in' => 0.0,
                        'cash_out' => 0.0,
                        'net' => 0.0,
                        'total' => 0.0,
                    ];
                }
                $combined[$code]['cash_out'] = round($combined[$code]['cash_out'] + $row['total'], 2);
                $combined[$code]['net'] = round($combined[$code]['cash_in'] - $combined[$code]['cash_out'], 2);
                $combined[$code]['total'] = round(max($combined[$code]['cash_in'], $combined[$code]['cash_out']), 2);
            }

            return $this->sortFinanceRows(array_values($combined), $sortBy, 'total', 'account_code', 'account_name');
        }

        if ($groupBy === 'parish') {
            $parishes = Parish::query()
                ->when($parishIds !== null, fn ($q) => $q->whereIn('id', $parishIds))
                ->orderBy('name')
                ->get(['id', 'name']);

            $inByParish = [];
            if ($txType !== 'check') {
                $qIn = TransactionLine::query()
                    ->join('transactions', 'transaction_lines.transaction_id', '=', 'transactions.id')
                    ->join('chart_of_accounts', 'transaction_lines.chart_of_account_id', '=', 'chart_of_accounts.id')
                    ->when($parishIds !== null, fn ($q) => $q->whereIn('transactions.parish_id', $parishIds))
                    ->where('transactions.type', 'receipt')
                    ->where('transaction_lines.credit_amount', '>', 0);
                $this->applyFinanceFilters($qIn, $filters, 'receipt');
                $this->applyDateFilter($qIn, $filters, 'transactions.transaction_date');
                $inByParish = $qIn->select('transactions.parish_id', DB::raw('SUM(transaction_lines.credit_amount) as total'))
                    ->groupBy('transactions.parish_id')
                    ->pluck('total', 'transactions.parish_id')
                    ->toArray();
            }

            $outByParish = [];
            if ($txType !== 'receipt') {
                $qOut = TransactionLine::query()
                    ->join('transactions', 'transaction_lines.transaction_id', '=', 'transactions.id')
                    ->join('chart_of_accounts', 'transaction_lines.chart_of_account_id', '=', 'chart_of_accounts.id')
                    ->when($parishIds !== null, fn ($q) => $q->whereIn('transactions.parish_id', $parishIds))
                    ->where('transactions.type', 'check')
                    ->where('transaction_lines.debit_amount', '>', 0);
                $this->applyFinanceFilters($qOut, $filters, 'check');
                $this->applyDateFilter($qOut, $filters, 'transactions.transaction_date');
                $outByParish = $qOut->select('transactions.parish_id', DB::raw('SUM(transaction_lines.debit_amount) as total'))
                    ->groupBy('transactions.parish_id')
                    ->pluck('total', 'transactions.parish_id')
                    ->toArray();
            }

            $rows = $parishes->map(function (Parish $parish) use ($inByParish, $outByParish): array {
                $in = round((float) ($inByParish[$parish->id] ?? 0), 2);
                $out = round((float) ($outByParish[$parish->id] ?? 0), 2);

                return [
                    'group_key' => (string) $parish->id,
                    'account_code' => (string) $parish->id,
                    'account_name' => $parish->name,
                    'label' => $parish->name,
                    'cash_in' => $in,
                    'cash_out' => $out,
                    'net' => round($in - $out, 2),
                    'total' => round($in + $out, 2),
                ];
            })->all();

            return $this->sortFinanceRows($rows, $sortBy, 'total', 'account_code', 'account_name');
        }

        // Default: month
        return array_map(fn (array $m): array => [
            'group_key' => $m['month'],
            'label' => $m['month'],
            'cash_in' => $m['cash_in'],
            'cash_out' => $m['cash_out'],
            'net' => round($m['cash_in'] - $m['cash_out'], 2),
        ], $this->getMonthlyCashflowSeries($parishIds, $filters, $months));
    }

    /**
     * Computes comparison deltas for Finance summary cards against previous or prior-year window.
     *
     * @param  array<int, int>|null  $parishIds
     * @param  array<string, float>  $currentSummary
     * @return array<string, mixed>|null
     */
    private function getFinanceComparison(?array $parishIds, array $filters, array $currentSummary): ?array
    {
        $currentWindow = $this->resolveDateWindow($filters);
        $compWindow = $this->resolveComparisonWindow($currentWindow, $filters);
        if ($compWindow === null) {
            return null;
        }

        $compFilters = array_merge($filters, [
            'period' => 'custom',
            'date_from' => $compWindow[0]->toDateString(),
            'date_to' => $compWindow[1]->toDateString(),
            'compare' => 'none',
        ]);

        $txType = (string) ($compFilters['tx_type'] ?? 'all');
        $prevIn = $txType === 'check' ? 0.0 : round($this->sumFinanceSide($parishIds, 'receipt', $compFilters), 2);
        $prevOut = $txType === 'receipt' ? 0.0 : round($this->sumFinanceSide($parishIds, 'check', $compFilters), 2);
        $prevNet = round($prevIn - $prevOut, 2);

        return [
            'label' => ($filters['compare'] ?? 'none') === 'same_period_last_year' ? 'vs. Same Period Last Year' : 'vs. Previous Period',
            'window' => [
                'from' => $compWindow[0]->toDateString(),
                'to' => $compWindow[1]->toDateString(),
            ],
            'metrics' => [
                'total_cash_in' => $this->buildDelta($currentSummary['total_cash_in'], $prevIn),
                'total_cash_out' => $this->buildDelta($currentSummary['total_cash_out'], $prevOut),
                'net_total' => $this->buildDelta($currentSummary['net_total'], $prevNet),
            ],
        ];
    }

    /**
     * Builds All-Parishes comparison highlights (Highest Income, Highest Expenses,
     * Biggest Deficit, Most Sacraments) and per-parish breakdown rows.
     *
     * @return array<string, mixed>
     */
    public function getAllParishesComparison(array $filters = []): array
    {
        $parishes = Parish::query()
            ->when(! empty($filters['vicariate_id']), fn ($q) => $q->where('vicariate_id', (int) $filters['vicariate_id']))
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name']);

        if ($parishes->isEmpty()) {
            return [
                'highlights' => null,
                'rows' => [],
            ];
        }

        $parishIds = $parishes->pluck('id')->all();

        $inQuery = TransactionLine::query()
            ->join('transactions', 'transaction_lines.transaction_id', '=', 'transactions.id')
            ->join('chart_of_accounts', 'transaction_lines.chart_of_account_id', '=', 'chart_of_accounts.id')
            ->whereIn('transactions.parish_id', $parishIds)
            ->where('transactions.type', 'receipt')
            ->where('transaction_lines.credit_amount', '>', 0);
        $this->applyFinanceFilters($inQuery, $filters, 'receipt');
        $this->applyDateFilter($inQuery, $filters, 'transactions.transaction_date');
        $inByParish = $inQuery->select('transactions.parish_id', DB::raw('SUM(transaction_lines.credit_amount) as total'))
            ->groupBy('transactions.parish_id')
            ->pluck('total', 'transactions.parish_id')
            ->toArray();

        $outQuery = TransactionLine::query()
            ->join('transactions', 'transaction_lines.transaction_id', '=', 'transactions.id')
            ->join('chart_of_accounts', 'transaction_lines.chart_of_account_id', '=', 'chart_of_accounts.id')
            ->whereIn('transactions.parish_id', $parishIds)
            ->where('transactions.type', 'check')
            ->where('transaction_lines.debit_amount', '>', 0);
        $this->applyFinanceFilters($outQuery, $filters, 'check');
        $this->applyDateFilter($outQuery, $filters, 'transactions.transaction_date');
        $outByParish = $outQuery->select('transactions.parish_id', DB::raw('SUM(transaction_lines.debit_amount) as total'))
            ->groupBy('transactions.parish_id')
            ->pluck('total', 'transactions.parish_id')
            ->toArray();

        $recordsQuery = SacramentalRecord::query()
            ->whereIn('originating_parish_id', $parishIds);
        $this->applySacramentRecordFilters($recordsQuery, $filters);
        $this->applyDateFilter($recordsQuery, $filters, 'event_date');
        $recordsByParish = $recordsQuery->select('originating_parish_id', DB::raw('COUNT(*) as total'))
            ->groupBy('originating_parish_id')
            ->pluck('total', 'originating_parish_id')
            ->toArray();

        $schedQuery = SacramentSchedule::query()
            ->whereIn('parish_id', $parishIds)
            ->whereIn('status', ScheduleStatusEnum::openValues());
        $this->applyScheduleFilters($schedQuery, $filters);
        $this->applyDateFilter($schedQuery, $filters, 'starts_at');
        $schedByParish = $schedQuery->select('parish_id', DB::raw('COUNT(*) as total'))
            ->groupBy('parish_id')
            ->pluck('total', 'parish_id')
            ->toArray();

        $rows = $parishes->map(function (Parish $parish) use ($inByParish, $outByParish, $recordsByParish, $schedByParish): array {
            $income = round((float) ($inByParish[$parish->id] ?? 0), 2);
            $expenses = round((float) ($outByParish[$parish->id] ?? 0), 2);
            $sacraments = (int) ($recordsByParish[$parish->id] ?? 0) + (int) ($schedByParish[$parish->id] ?? 0);

            return [
                'parish_id' => $parish->id,
                'parish_name' => $parish->name,
                'income' => $income,
                'expenses' => $expenses,
                'net' => round($income - $expenses, 2),
                'sacraments_count' => $sacraments,
            ];
        })->values()->all();

        $highestIncome = collect($rows)->sortByDesc('income')->first();
        $highestExpenses = collect($rows)->sortByDesc('expenses')->first();
        $biggestDeficit = collect($rows)->sortBy('net')->first();
        $mostSacraments = collect($rows)->sortByDesc('sacraments_count')->first();

        return [
            'highlights' => [
                'highest_income' => $highestIncome,
                'highest_expenses' => $highestExpenses,
                'biggest_deficit' => $biggestDeficit,
                'most_sacraments' => $mostSacraments,
            ],
            'rows' => $rows,
        ];
    }
}
