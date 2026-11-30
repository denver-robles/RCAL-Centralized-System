<?php

namespace App\Services;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DataTableService
{
    /**
     * Allowed page sizes for server-paginated tables.
     *
     * @var array<int, int>
     */
    public const ALLOWED_PER_PAGE = [10, 15, 20, 25, 50, 100];

    /**
     * Resolves and validates table query parameters (sort, direction, group_by, per_page).
     *
     * @param  array{
     *     prefix?: string,
     *     sortable?: array<int, string>,
     *     groupable?: array<int, string>,
     *     defaultSort?: string,
     *     defaultDirection?: 'asc'|'desc',
     *     defaultGroup?: string,
     *     defaultPerPage?: int,
     *     pageName?: string
     * }  $config
     * @return array{
     *     prefix: string,
     *     sort: string,
     *     direction: 'asc'|'desc',
     *     group_by: string,
     *     per_page: int,
     *     page_name: string
     * }
     */
    public function resolveState(Request $request, array $config = []): array
    {
        $prefix = (string) ($config['prefix'] ?? '');
        $sortable = $config['sortable'] ?? [];
        $groupable = $config['groupable'] ?? [];
        $defaultSort = (string) ($config['defaultSort'] ?? 'id');
        $defaultDirection = ($config['defaultDirection'] ?? 'desc') === 'asc' ? 'asc' : 'desc';
        $defaultGroup = (string) ($config['defaultGroup'] ?? '');
        $defaultPerPage = (int) ($config['defaultPerPage'] ?? 20);
        $pageName = (string) ($config['pageName'] ?? ($prefix !== '' ? "{$prefix}page" : 'page'));

        $rawSort = (string) $request->query("{$prefix}sort", $defaultSort);
        $sort = in_array($rawSort, $sortable, true) ? $rawSort : $defaultSort;

        $rawDir = strtolower((string) $request->query("{$prefix}direction", $defaultDirection));
        $direction = $rawDir === 'asc' ? 'asc' : 'desc';

        $rawGroup = $request->has("{$prefix}group_by")
            ? (string) $request->query("{$prefix}group_by", '')
            : $defaultGroup;
        $groupBy = ($rawGroup !== '' && in_array($rawGroup, $groupable, true)) ? $rawGroup : '';

        $rawPerPage = (int) $request->query("{$prefix}per_page", $defaultPerPage);
        $perPage = in_array($rawPerPage, self::ALLOWED_PER_PAGE, true) ? $rawPerPage : $defaultPerPage;

        return [
            'prefix' => $prefix,
            'sort' => $sort,
            'direction' => $direction,
            'group_by' => $groupBy,
            'per_page' => $perPage,
            'page_name' => $pageName,
        ];
    }

    /**
     * Applies group-first ordering and allowlisted column sorting onto an Eloquent query.
     *
     * @param  array{sort: string, direction: 'asc'|'desc', group_by: string}  $state
     * @param  array<string, string|callable(Builder, string): void>  $sortableMap
     * @param  array<string, string|callable(Builder): void>  $groupableMap
     * @param  null|callable(Builder): void  $fallbackOrder
     */
    public function apply(
        Builder $query,
        array $state,
        array $sortableMap,
        array $groupableMap = [],
        ?callable $fallbackOrder = null
    ): void {
        $groupBy = $state['group_by'] ?? '';
        if ($groupBy !== '' && isset($groupableMap[$groupBy])) {
            $groupSpec = $groupableMap[$groupBy];
            if (is_callable($groupSpec)) {
                $groupSpec($query);
            } else {
                $query->orderBy($groupSpec, 'asc');
            }
        }

        $sort = $state['sort'] ?? '';
        $direction = ($state['direction'] ?? 'desc') === 'asc' ? 'asc' : 'desc';

        if ($sort !== '' && isset($sortableMap[$sort])) {
            $sortSpec = $sortableMap[$sort];
            if (is_callable($sortSpec)) {
                $sortSpec($query, $direction);
            } else {
                $query->orderBy($sortSpec, $direction);
            }
        }

        if ($fallbackOrder !== null) {
            $fallbackOrder($query);
        } else {
            $key = $query->getModel()->getQualifiedKeyName();
            $query->orderByDesc($key);
        }
    }

    /**
     * Computes full-dataset group counts (and optional numeric metrics) for active grouping.
     *
     * @param  array<string, array{
     *     select: string,
     *     groupBy?: string,
     *     joins?: callable(Builder): void,
     *     label?: callable(?string): string,
     *     metrics?: array<string, string>
     * }>  $groupSpecs
     * @return array<int, array{key: string, label: string, count: int, metrics: array<string, float>}>
     */
    public function summarizeGroups(Builder $baseQuery, string $groupBy, array $groupSpecs): array
    {
        if ($groupBy === '' || ! isset($groupSpecs[$groupBy])) {
            return [];
        }

        $spec = $groupSpecs[$groupBy];
        $summaryQuery = (clone $baseQuery)->setEagerLoads([])->reorder();

        if (isset($spec['joins']) && is_callable($spec['joins'])) {
            ($spec['joins'])($summaryQuery);
        }

        $selectExpr = $spec['select'];
        $groupExpr = $spec['groupBy'] ?? $selectExpr;

        $selectParts = ["{$selectExpr} as group_key", 'COUNT(*) as group_count'];
        $metrics = $spec['metrics'] ?? [];
        foreach ($metrics as $alias => $sqlExpr) {
            $selectParts[] = "{$sqlExpr} as metric_{$alias}";
        }

        $rows = $summaryQuery
            ->select([])
            ->selectRaw(implode(', ', $selectParts))
            ->groupByRaw($groupExpr)
            ->orderByRaw("{$groupExpr} ASC")
            ->get();

        $labelFormatter = $spec['label'] ?? null;

        return $rows->map(function ($row) use ($metrics, $labelFormatter): array {
            $rawKey = $row->group_key === null || $row->group_key === '' ? '__none__' : (string) $row->group_key;
            $label = $labelFormatter !== null
                ? $labelFormatter($row->group_key !== null ? (string) $row->group_key : null)
                : ($rawKey === '__none__' ? 'Unassigned / None' : $rawKey);

            $computedMetrics = [];
            foreach (array_keys($metrics) as $alias) {
                $field = "metric_{$alias}";
                $computedMetrics[$alias] = round((float) ($row->{$field} ?? 0), 2);
            }

            return [
                'key' => $rawKey,
                'label' => $label,
                'count' => (int) ($row->group_count ?? 0),
                'metrics' => $computedMetrics,
            ];
        })->values()->all();
    }

    /**
     * Returns driver-safe case-insensitive LIKE operator.
     */
    public function likeOperator(): string
    {
        return DB::connection()->getDriverName() === 'pgsql' ? 'ilike' : 'like';
    }

    /**
     * Returns driver-safe SQL expression extracting YYYY-MM from a date/datetime column.
     */
    public function monthExpression(string $column): string
    {
        return match (DB::connection()->getDriverName()) {
            'pgsql' => "TO_CHAR({$column}, 'YYYY-MM')",
            'sqlite' => "strftime('%Y-%m', {$column})",
            default => "DATE_FORMAT({$column}, '%Y-%m')",
        };
    }

    /**
     * Returns driver-safe SQL expression extracting YYYY-MM-DD from a date/datetime column.
     */
    public function dateExpression(string $column): string
    {
        return match (DB::connection()->getDriverName()) {
            'pgsql' => "TO_CHAR({$column}, 'YYYY-MM-DD')",
            'sqlite' => "strftime('%Y-%m-%d', {$column})",
            default => "DATE_FORMAT({$column}, '%Y-%m-%d')",
        };
    }

    /**
     * Returns driver-safe SQL expression extracting integer year from a date/datetime column.
     */
    public function yearExpression(string $column): string
    {
        return match (DB::connection()->getDriverName()) {
            'pgsql' => "CAST(EXTRACT(YEAR FROM {$column}) AS INTEGER)",
            'sqlite' => "CAST(strftime('%Y', {$column}) AS INTEGER)",
            default => "YEAR({$column})",
        };
    }
}
