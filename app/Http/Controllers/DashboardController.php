<?php

namespace App\Http\Controllers;

use App\Enums\RequestStatusEnum;
use App\Enums\SacramentTypeEnum;
use App\Enums\ScheduleStatusEnum;
use App\Models\CertificateRequest;
use App\Models\Clergy;
use App\Models\Parish;
use App\Models\SacramentalRecord;
use App\Models\SacramentSchedule;
use App\Services\AnalyticsService;
use App\Services\ParishScopingService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __construct(
        protected AnalyticsService $analyticsService
    ) {}

    public function index(Request $request): Response
    {
        $user = $request->user();
        $parishId = $user->isArchdioceseWide() ? 'archdiocese' : (string) $user->home_parish_id;
        $queryParams = $request->query();
        $cacheKey = empty($queryParams)
            ? "dashboard_parish_{$parishId}"
            : "dashboard_parish_{$parishId}_".md5((string) json_encode($queryParams));

        $payload = Cache::remember($cacheKey, now()->addMinutes(5), function () use ($user, $request, $queryParams): array {
            $stats = ParishScopingService::combinedRequestStats($user);
            $analyticsData = $this->analyticsService->getAnalyticsPageData($user, $request);

            // Reuse sacramental_records grouped count from AnalyticsService when unfiltered
            if (empty($queryParams)) {
                $rawCounts = $analyticsData['sacraments']['descriptive']['records_by_type'] ?? [];
                $sacramentCounts = [];
                foreach (SacramentTypeEnum::cases() as $sacrament) {
                    $sacramentCounts[$sacrament->value] = (int) ($rawCounts[$sacrament->value] ?? 0);
                }
                $activeSchedules = (int) ($analyticsData['sacraments']['appointments']['pending']['total'] ?? 0);
            } else {
                $sacramentCounts = ParishScopingService::sacramentCounts($user);
                $activeSchedules = SacramentSchedule::when(! $user->isArchdioceseWide(), fn ($q) => $q->where('parish_id', $user->home_parish_id))
                    ->whereIn('status', ScheduleStatusEnum::openValues())
                    ->count();
            }

            // Urgent certificate queue requiring staff verification, approval, or seal
            $urgentCertificates = CertificateRequest::query()
                ->with(['record.person', 'record.originatingParish'])
                ->when(! $user->isArchdioceseWide(), function ($q) use ($user): void {
                    $q->whereHas('record', fn ($rq) => $rq->where('originating_parish_id', $user->home_parish_id));
                })
                ->whereIn('status', RequestStatusEnum::openValues())
                ->orderBy('created_at', 'desc')
                ->limit(5)
                ->get();

            // Upcoming sacrament ceremonies & pastoral timetable
            $upcomingSchedules = SacramentSchedule::query()
                ->with(['presidingClergy', 'parish', 'venue'])
                ->when(! $user->isArchdioceseWide(), function ($q) use ($user): void {
                    $q->where('parish_id', $user->home_parish_id);
                })
                ->where('starts_at', '>=', now()->startOfDay())
                ->orderBy('starts_at', 'asc')
                ->limit(5)
                ->get();

            // Recent inscribed canonical folios (Canon 535)
            $recentRecords = SacramentalRecord::query()
                ->with(['person', 'originatingParish'])
                ->when(! $user->isArchdioceseWide(), function ($q) use ($user): void {
                    $q->where('originating_parish_id', $user->home_parish_id);
                })
                ->orderBy('created_at', 'desc')
                ->limit(5)
                ->get();

            // Diocesan & Parish KPI Overview (reusing $sacramentCounts and $stats)
            $kpiOverview = [
                'totalRecords' => array_sum($sacramentCounts),
                'openCertificates' => $stats['open'],
                'activeSchedules' => $activeSchedules,
                'parishesCount' => Parish::where('is_active', true)->count(),
                'clergyCount' => Clergy::where('is_active', true)->count(),
            ];

            return [
                'stats' => $stats,
                'sacramentCounts' => $sacramentCounts,
                'urgentCertificates' => $urgentCertificates,
                'upcomingSchedules' => $upcomingSchedules,
                'recentRecords' => $recentRecords,
                'kpiOverview' => $kpiOverview,
                ...$analyticsData,
            ];
        });

        return Inertia::render('Staff/Dashboard', $payload);
    }
}
