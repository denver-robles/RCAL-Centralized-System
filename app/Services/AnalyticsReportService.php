<?php

namespace App\Services;

use App\Models\User;
use Carbon\Carbon;

class AnalyticsReportService
{
    /**
     * Resolves human-readable report scope, period, comparison, and active filter descriptions.
     *
     * @param  array<string, mixed>  $pageData
     * @return array{
     *     scopeLabel: string,
     *     periodLabel: string,
     *     comparisonLabel: string,
     *     activeFilters: array<int, string>
     * }
     */
    public function describeScopeAndFilters(array $pageData): array
    {
        $filters = $pageData['filters'] ?? [];
        $parishes = collect($pageData['parishes'] ?? []);
        $vicariates = collect($pageData['vicariates'] ?? []);
        $clergyList = collect($pageData['clergyList'] ?? []);
        $encodersList = collect($pageData['encodersList'] ?? []);
        $isArchdiocese = (bool) ($pageData['isArchdioceseWide'] ?? false);
        $userHomeParish = $pageData['userHomeParish'] ?? null;

        if (! $isArchdiocese) {
            $scopeLabel = (string) ($userHomeParish['name'] ?? 'Assigned Parish');
        } elseif (! empty($filters['parish_id'])) {
            $match = $parishes->firstWhere('id', (int) $filters['parish_id']);
            $scopeLabel = (string) (is_array($match) ? ($match['name'] ?? 'Specific Parish') : ($match->name ?? 'Specific Parish'));
        } elseif (! empty($filters['vicariate_id'])) {
            $vMatch = $vicariates->firstWhere('id', (int) $filters['vicariate_id']);
            $vName = is_array($vMatch) ? ($vMatch['name'] ?? 'Vicariate') : ($vMatch->name ?? 'Vicariate');
            $scopeLabel = "{$vName} (All Parishes)";
        } else {
            $scopeLabel = 'All Parishes (Archdiocese-Wide)';
        }

        $period = (string) ($filters['period'] ?? 'all');
        $periodLabel = match ($period) {
            'year' => 'Calendar Year '.($filters['year'] ?? date('Y')),
            'month' => (function () use ($filters): string {
                $yr = (int) ($filters['year'] ?? date('Y'));
                $m = (int) ($filters['month_num'] ?? (explode('-', (string) ($filters['month'] ?? date('Y-m')))[1] ?? date('n')));

                return Carbon::create($yr, max(1, min(12, $m)), 1)->format('F Y');
            })(),
            'day' => 'Date: '.($filters['date'] ?? date('Y-m-d')),
            'this_month' => 'This Month ('.now()->startOfMonth()->toDateString().' to '.now()->endOfMonth()->toDateString().')',
            'last_month' => 'Last Month ('.now()->subMonthNoOverflow()->startOfMonth()->toDateString().' to '.now()->subMonthNoOverflow()->endOfMonth()->toDateString().')',
            'this_quarter' => 'This Quarter ('.now()->firstOfQuarter()->toDateString().' to '.now()->lastOfQuarter()->toDateString().')',
            'ytd' => 'Year-to-Date ('.now()->startOfYear()->toDateString().' to '.now()->toDateString().')',
            'last_12_months' => 'Last 12 Months ('.now()->subMonths(11)->startOfMonth()->toDateString().' to '.now()->endOfMonth()->toDateString().')',
            'custom' => ($filters['date_from'] || $filters['date_to'])
                ? (($filters['date_from'] ?: 'Beginning').' to '.($filters['date_to'] ?: 'Present'))
                : 'Custom Date Range',
            default => 'All Time (Archival History)',
        };

        $comp = $pageData['sacraments']['comparison'] ?? $pageData['finance']['comparison'] ?? null;
        $comparisonLabel = $comp
            ? (($comp['label'] ?? 'Comparison').' ('.($comp['window']['from'] ?? '').' to '.($comp['window']['to'] ?? '').')')
            : 'None';

        $activeFilters = [];
        if (($filters['sacrament_type'] ?? 'all') !== 'all') {
            $activeFilters[] = 'Sacrament: '.ucfirst((string) $filters['sacrament_type']);
        }
        if (($filters['sacrament_status'] ?? 'all') !== 'all') {
            $activeFilters[] = 'Sacrament Status: '.ucfirst((string) $filters['sacrament_status']);
        }
        if (! empty($filters['clergy_id'])) {
            $cl = $clergyList->firstWhere('id', (int) $filters['clergy_id']);
            $activeFilters[] = 'Clergy: '.(is_array($cl) ? ($cl['name'] ?? $filters['clergy_id']) : ($cl->name ?? $filters['clergy_id']));
        }
        if (($filters['tx_type'] ?? 'all') !== 'all') {
            $activeFilters[] = 'Transaction Flow: '.($filters['tx_type'] === 'receipt' ? 'Cash In (Receipts)' : 'Cash Out (Checks)');
        }
        if (($filters['account_category'] ?? 'all') !== 'all') {
            $activeFilters[] = 'Account Category: '.ucfirst((string) $filters['account_category']);
        }
        if (! empty($filters['account_code'])) {
            $activeFilters[] = 'Account Code: '.$filters['account_code'];
        }
        if (($filters['expense_category'] ?? 'all') !== 'all') {
            $activeFilters[] = 'Expense Prefix: '.$filters['expense_category'].'xx';
        }
        if (($filters['payment_method'] ?? 'all') !== 'all') {
            $activeFilters[] = 'Payment Method: '.str_replace('_', ' ', (string) $filters['payment_method']);
        }
        if (($filters['tx_status'] ?? 'all') !== 'all') {
            $activeFilters[] = 'Ledger Status: '.ucfirst((string) $filters['tx_status']);
        }
        if (! empty($filters['encoded_by'])) {
            $enc = $encodersList->firstWhere('id', (int) $filters['encoded_by']);
            $activeFilters[] = 'Encoded By: '.(is_array($enc) ? ($enc['name'] ?? $filters['encoded_by']) : ($enc->name ?? $filters['encoded_by']));
        }
        if (($filters['amount_min'] ?? null) !== null || ($filters['amount_max'] ?? null) !== null) {
            $min = $filters['amount_min'] !== null ? number_format((float) $filters['amount_min'], 2) : '0.00';
            $max = $filters['amount_max'] !== null ? number_format((float) $filters['amount_max'], 2) : 'No Limit';
            $activeFilters[] = "Amount Range: PHP {$min} - {$max}";
        }

        return [
            'scopeLabel' => $scopeLabel,
            'periodLabel' => $periodLabel,
            'comparisonLabel' => $comparisonLabel,
            'activeFilters' => $activeFilters,
        ];
    }

    /**
     * Builds flat CSV rows representing the filtered analytics report.
     *
     * @param  array<string, mixed>  $pageData
     * @return array<int, array<int, string|int|float>>
     */
    public function buildCsvRows(array $pageData, User $user, string $section = 'all'): array
    {
        $meta = $this->describeScopeAndFilters($pageData);
        $filters = $pageData['filters'] ?? [];
        $rows = [];

        $rows[] = ['ARCHDIOCESE OF LIPA - RCAL PIMS ANALYTICS REPORT'];
        $rows[] = ['Generated At', now()->format('Y-m-d H:i:s')];
        $rows[] = ['Generated By', $user->display_name_or_username.' (@'.$user->username.')'];
        $rows[] = ['Report Section', strtoupper($section)];
        $rows[] = ['Jurisdiction Scope', $meta['scopeLabel']];
        $rows[] = ['Active Period', $meta['periodLabel']];
        $rows[] = ['Period Comparison', $meta['comparisonLabel']];
        $rows[] = ['Applied Filters', empty($meta['activeFilters']) ? 'None (Default View)' : implode('; ', $meta['activeFilters'])];
        $rows[] = [];

        $sacraments = $pageData['sacraments'] ?? [];
        if ($section === 'all' || $section === 'sacraments') {
            $rows[] = ['=== SECTION 1: SACRAMENTS & FORECASTING ==='];
            $rows[] = ['Certificates Queue Summary', 'Pending', 'Processed', 'Total'];
            $pendingTotal = (int) ($sacraments['certificates']['pending']['total'] ?? 0);
            $processedTotal = (int) ($sacraments['certificates']['processed']['total'] ?? 0);
            $rows[] = ['All Certificates', $pendingTotal, $processedTotal, $pendingTotal + $processedTotal];
            $rows[] = [
                'Baptism Certificates',
                (int) ($sacraments['certificates']['pending']['baptism'] ?? 0),
                (int) ($sacraments['certificates']['processed']['baptism'] ?? 0),
                (int) ($sacraments['certificates']['pending']['baptism'] ?? 0) + (int) ($sacraments['certificates']['processed']['baptism'] ?? 0),
            ];
            $rows[] = [
                'Confirmation Certificates',
                (int) ($sacraments['certificates']['pending']['confirmation'] ?? 0),
                (int) ($sacraments['certificates']['processed']['confirmation'] ?? 0),
                (int) ($sacraments['certificates']['pending']['confirmation'] ?? 0) + (int) ($sacraments['certificates']['processed']['confirmation'] ?? 0),
            ];
            $rows[] = [];

            $rows[] = ['Sacrament Appointments Breakdown', 'Pending / Upcoming', 'Completed / Recorded', 'Total'];
            foreach (['baptism' => 'Baptism', 'confirmation' => 'Confirmation', 'marriage' => 'Marriage', 'funeral' => 'Funeral', 'others' => 'Others'] as $key => $label) {
                $p = (int) ($sacraments['appointments']['pending'][$key] ?? 0);
                $c = (int) ($sacraments['appointments']['completed'][$key] ?? 0);
                $rows[] = [$label, $p, $c, $p + $c];
            }
            $rows[] = [
                'Total Appointments',
                (int) ($sacraments['appointments']['pending']['total'] ?? 0),
                (int) ($sacraments['appointments']['completed']['total'] ?? 0),
                (int) ($sacraments['appointments']['pending']['total'] ?? 0) + (int) ($sacraments['appointments']['completed']['total'] ?? 0),
            ];
            $rows[] = [];

            $predictive = $sacraments['predictive'] ?? [];
            $rows[] = ['Predictive Demand & 6-Month Baseline Status', ($predictive['eligible'] ?? false) ? 'Active Forecast' : 'Minimum 6 Months Not Met'];
            if (! ($predictive['eligible'] ?? false)) {
                $rows[] = ['Note', (string) ($predictive['reason'] ?? 'Not enough data to forecast yet.')];
            } else {
                $rows[] = ['Period (YYYY-MM)', 'Type', 'Sacrament Count'];
                foreach (($predictive['series'] ?? []) as $pt) {
                    $rows[] = [
                        (string) ($pt['month'] ?? ''),
                        ! empty($pt['is_forecast']) ? 'Projected Forecast' : 'Historical Settled',
                        (int) ($pt['count'] ?? 0),
                    ];
                }
            }
            $rows[] = [];

            if (! empty($sacraments['prescriptive'])) {
                $rows[] = ['Operational Insights', 'Priority', 'Title', 'Insight', 'Recommended Action'];
                foreach ($sacraments['prescriptive'] as $rec) {
                    $rows[] = [
                        'Insight',
                        strtoupper((string) ($rec['priority'] ?? 'low')),
                        (string) ($rec['title'] ?? ''),
                        (string) ($rec['insight'] ?? ''),
                        (string) ($rec['action'] ?? ''),
                    ];
                }
                $rows[] = [];
            }
        }

        $finance = $pageData['finance'] ?? [];
        if ($section === 'all' || $section === 'finance') {
            $summary = $finance['summary'] ?? [];
            $rows[] = ['=== SECTION 2: FINANCE & ACCOUNT CODES ==='];
            $rows[] = ['Metric', 'Amount (PHP)', 'Comparison Delta (%)'];
            $inDelta = $finance['comparison']['metrics']['total_cash_in']['percent'] ?? null;
            $outDelta = $finance['comparison']['metrics']['total_cash_out']['percent'] ?? null;
            $netDelta = $finance['comparison']['metrics']['net_total']['percent'] ?? null;

            $rows[] = ['Total Cash In (Receipts)', number_format((float) ($summary['total_cash_in'] ?? 0), 2, '.', ''), $inDelta !== null ? "{$inDelta}%" : '—'];
            $rows[] = ['Total Cash Out (Disbursements)', number_format((float) ($summary['total_cash_out'] ?? 0), 2, '.', ''), $outDelta !== null ? "{$outDelta}%" : '—'];
            $rows[] = ['Net Surplus / Deficit', number_format((float) ($summary['net_total'] ?? 0), 2, '.', ''), $netDelta !== null ? "{$netDelta}%" : '—'];
            $rows[] = [];

            $groupBy = (string) ($filters['group_by'] ?? 'month');
            $rows[] = ['Grouped Cash Flow (Grouped By: '.strtoupper($groupBy).')', 'Cash In (PHP)', 'Cash Out (PHP)', 'Net (PHP)'];
            foreach (($finance['grouped_breakdown'] ?? []) as $row) {
                $rows[] = [
                    (string) ($row['label'] ?? $row['group_key'] ?? ''),
                    number_format((float) ($row['cash_in'] ?? 0), 2, '.', ''),
                    number_format((float) ($row['cash_out'] ?? 0), 2, '.', ''),
                    number_format((float) ($row['net'] ?? ((float) ($row['cash_in'] ?? 0) - (float) ($row['cash_out'] ?? 0))), 2, '.', ''),
                ];
            }
            $rows[] = [];

            $rows[] = ['Where Funds Come From (Inflows by Account)', 'Account Code', 'Account Title', 'Type', 'Total (PHP)'];
            foreach (($finance['inflow_by_account'] ?? []) as $item) {
                $rows[] = [
                    'Inflow',
                    (string) ($item['account_code'] ?? ''),
                    (string) ($item['account_title'] ?? ''),
                    (string) ($item['account_type'] ?? 'revenue'),
                    number_format((float) ($item['total'] ?? 0), 2, '.', ''),
                ];
            }
            $rows[] = [];

            $rows[] = ['Where Funds Are Spent (Expenses by Account)', 'Account Code', 'Account Title', 'Type', 'Total (PHP)'];
            foreach (($finance['outflow_by_account'] ?? []) as $item) {
                $rows[] = [
                    'Expense',
                    (string) ($item['account_code'] ?? ''),
                    (string) ($item['account_title'] ?? ''),
                    (string) ($item['account_type'] ?? 'expense'),
                    number_format((float) ($item['total'] ?? 0), 2, '.', ''),
                ];
            }
            $rows[] = [];

            if (! empty($finance['asset_outflow_by_account'])) {
                $rows[] = ['Non-Expense Balance Sheet Disbursements (Assets & Liabilities)', 'Account Code', 'Account Title', 'Type', 'Total (PHP)'];
                foreach ($finance['asset_outflow_by_account'] as $item) {
                    $rows[] = [
                        'Balance Sheet Outflow',
                        (string) ($item['account_code'] ?? ''),
                        (string) ($item['account_title'] ?? ''),
                        (string) ($item['account_type'] ?? 'asset'),
                        number_format((float) ($item['total'] ?? 0), 2, '.', ''),
                    ];
                }
                $rows[] = [];
            }
        }

        $parishesComp = $pageData['allParishesComparison'] ?? null;
        if (($section === 'all' || $section === 'parishes') && ! empty($parishesComp['rows'])) {
            $rows[] = ['=== SECTION 3: ALL-PARISHES COMPARISON ==='];
            $rows[] = ['Parish Name', 'Income (PHP)', 'Expenses (PHP)', 'Net Standing (PHP)', 'Total Sacraments'];
            foreach ($parishesComp['rows'] as $row) {
                $rows[] = [
                    (string) ($row['parish_name'] ?? ''),
                    number_format((float) ($row['income'] ?? 0), 2, '.', ''),
                    number_format((float) ($row['expenses'] ?? 0), 2, '.', ''),
                    number_format((float) ($row['net'] ?? 0), 2, '.', ''),
                    (int) ($row['sacraments_count'] ?? 0),
                ];
            }
        }

        return $rows;
    }
}
