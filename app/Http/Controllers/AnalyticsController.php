<?php

namespace App\Http\Controllers;

use App\Enums\AuditActionEnum;
use App\Services\AnalyticsReportService;
use App\Services\AnalyticsService;
use App\Services\AuditService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AnalyticsController extends Controller
{
    public function __construct(
        protected AnalyticsService $analyticsService,
        protected AnalyticsReportService $reportService
    ) {}

    public function index(Request $request): Response
    {
        return Inertia::render(
            'Analytics/Index',
            $this->analyticsService->getAnalyticsPageData($request->user(), $request)
        );
    }

    /**
     * Render printable / PDF-ready Archdiocesan Analytics Report view.
     */
    public function report(Request $request): Response
    {
        $user = $request->user();
        $rawSection = (string) $request->query('section', 'all');
        $section = in_array($rawSection, ['all', 'sacraments', 'finance'], true) ? $rawSection : 'all';

        $pageData = $this->analyticsService->getAnalyticsPageData($user, $request);
        $reportMeta = $this->reportService->describeScopeAndFilters($pageData);

        AuditService::log(
            $request,
            AuditActionEnum::PRINT,
            'analytics_report',
            null,
            "Opened printable analytics report ({$section}) for {$reportMeta['scopeLabel']}"
        );

        return Inertia::render('Analytics/Report', [
            ...$pageData,
            'reportMeta' => [
                ...$reportMeta,
                'section' => $section,
                'generatedAt' => now()->format('F d, Y h:i A'),
                'generatedBy' => $user->display_name_or_username.' (@'.$user->username.')',
            ],
        ]);
    }

    /**
     * Stream an Excel-compatible UTF-8 CSV analytics report matching active filters.
     */
    public function exportCsv(Request $request): StreamedResponse
    {
        $user = $request->user();
        $rawSection = (string) $request->query('section', 'all');
        $section = in_array($rawSection, ['all', 'sacraments', 'finance', 'parishes'], true) ? $rawSection : 'all';

        $pageData = $this->analyticsService->getAnalyticsPageData($user, $request);
        $reportMeta = $this->reportService->describeScopeAndFilters($pageData);
        $csvRows = $this->reportService->buildCsvRows($pageData, $user, $section);

        AuditService::log(
            $request,
            AuditActionEnum::EXPORT,
            'analytics_report',
            null,
            "Exported analytics CSV ({$section}) for {$reportMeta['scopeLabel']} ({$reportMeta['periodLabel']})"
        );

        $filename = sprintf('rcal-pims-analytics-%s-%s.csv', $section, now()->format('Y-m-d'));

        return response()->streamDownload(function () use ($csvRows): void {
            $handle = fopen('php://output', 'w');
            if ($handle === false) {
                return;
            }
            // UTF-8 BOM so Microsoft Excel preserves Philippine Peso (₱) and diacritics
            fwrite($handle, "\xEF\xBB\xBF");
            foreach ($csvRows as $row) {
                fputcsv($handle, $row);
            }
            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}
