<?php

namespace App\Services;

use App\Enums\ScheduleStatusEnum;
use App\Models\SacramentSchedule;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Validation\ValidationException;

class SacramentScheduleService
{
    /**
     * Checks for scheduling conflicts within a given time window (FR-2.2).
     * Strict half-open comparison: existing.starts_at < new.ends_at AND existing.ends_at > new.starts_at.
     * Back-to-back events (10:00-11:00 and 11:00-12:00) do NOT clash.
     *
     * Rules:
     * - Venue / parish slot: checks overlapping SCHEDULED or CONFIRMED schedules in the same parish
     *   for the same venue (or parish-wide bookings when venue_id is null).
     * - Clergy: priests/clergy can only take one schedule per hour and are unavailable for another
     *   if there is already a SCHEDULED or CONFIRMED schedule covering that time span (across all parishes).
     */
    public function detectConflicts(
        Carbon|string $startsAt,
        Carbon|string $endsAt,
        int $parishId,
        ?int $venueId = null,
        ?int $clergyId = null,
        ?int $excludeScheduleId = null
    ): Collection {
        $start = $startsAt instanceof Carbon ? $startsAt->copy() : Carbon::parse($startsAt);
        $end = $endsAt instanceof Carbon ? $endsAt->copy() : Carbon::parse($endsAt);

        $activeStatuses = [ScheduleStatusEnum::SCHEDULED, ScheduleStatusEnum::CONFIRMED];

        // 1. Venue / Parish date-time conflict candidates
        $venueCandidates = SacramentSchedule::query()
            ->where('parish_id', $parishId)
            ->whereIn('status', $activeStatuses)
            ->whereNotNull('starts_at')
            ->where('starts_at', '<', $end)
            ->when($excludeScheduleId, fn ($q) => $q->where('id', '!=', $excludeScheduleId))
            ->when($venueId !== null, function ($q) use ($venueId) {
                $q->where(function ($sub) use ($venueId) {
                    $sub->where('venue_id', $venueId)
                        ->orWhereNull('venue_id');
                });
            })
            ->with(['parish', 'venue', 'presidingClergy'])
            ->get()
            ->filter(function (SacramentSchedule $existing) use ($start): bool {
                $existingEnd = $existing->ends_at ?? $existing->starts_at->copy()->addHour();

                return $existingEnd->gt($start);
            });

        // 2. Clergy conflict candidates (1 schedule per hour minimum block, across all parishes)
        $clergyConflicts = new Collection;
        if ($clergyId !== null) {
            $clergyMinEnd = $start->copy()->addHour();
            $candidateClergyEnd = $end->gt($clergyMinEnd) ? $end : $clergyMinEnd;

            $clergyConflicts = SacramentSchedule::query()
                ->where('presiding_clergy_id', $clergyId)
                ->whereIn('status', $activeStatuses)
                ->whereNotNull('starts_at')
                ->where('starts_at', '<', $candidateClergyEnd)
                ->when($excludeScheduleId, fn ($q) => $q->where('id', '!=', $excludeScheduleId))
                ->with(['parish', 'venue', 'presidingClergy'])
                ->get()
                ->filter(function (SacramentSchedule $existing) use ($start): bool {
                    $minOneHourEnd = $existing->starts_at->copy()->addHour();
                    $existingEffectiveEnd = $existing->ends_at && $existing->ends_at->gt($minOneHourEnd)
                        ? $existing->ends_at
                        : $minOneHourEnd;

                    return $existingEffectiveEnd->gt($start);
                });
        }

        return $venueCandidates->merge($clergyConflicts)->unique('id')->values();
    }

    /**
     * Returns availability snapshot for a given parish and time window, including
     * taken venue IDs, unavailable clergy IDs, and confirmed slots on that date.
     *
     * @return array{
     *     taken_venue_ids: array<int, int>,
     *     parish_wide_taken: bool,
     *     unavailable_clergy_ids: array<int, int>,
     *     confirmed_slots_on_date: array<int, array<string, mixed>>
     * }
     */
    public function getAvailabilitySnapshot(
        Carbon|string $startsAt,
        Carbon|string $endsAt,
        int $parishId,
        ?int $excludeScheduleId = null
    ): array {
        $start = $startsAt instanceof Carbon ? $startsAt->copy() : Carbon::parse($startsAt);
        $end = $endsAt instanceof Carbon ? $endsAt->copy() : Carbon::parse($endsAt);
        $clergyMinEnd = $start->copy()->addHour();
        $candidateClergyEnd = $end->gt($clergyMinEnd) ? $end : $clergyMinEnd;

        $activeStatuses = [ScheduleStatusEnum::SCHEDULED, ScheduleStatusEnum::CONFIRMED];

        $overlappingParishSchedules = SacramentSchedule::query()
            ->where('parish_id', $parishId)
            ->whereIn('status', $activeStatuses)
            ->whereNotNull('starts_at')
            ->where('starts_at', '<', $end)
            ->when($excludeScheduleId, fn ($q) => $q->where('id', '!=', $excludeScheduleId))
            ->get()
            ->filter(function (SacramentSchedule $existing) use ($start): bool {
                $existingEnd = $existing->ends_at ?? $existing->starts_at->copy()->addHour();

                return $existingEnd->gt($start);
            });

        $takenVenueIds = $overlappingParishSchedules
            ->pluck('venue_id')
            ->filter()
            ->unique()
            ->map(fn ($id) => (int) $id)
            ->values()
            ->all();

        $parishWideTaken = $overlappingParishSchedules->contains(
            fn (SacramentSchedule $s) => $s->venue_id === null
        ) || $overlappingParishSchedules->isNotEmpty();

        // Clergy unavailable across all parishes for the 1-hour minimum / time span
        $unavailableClergyIds = SacramentSchedule::query()
            ->whereNotNull('presiding_clergy_id')
            ->whereIn('status', $activeStatuses)
            ->whereNotNull('starts_at')
            ->where('starts_at', '<', $candidateClergyEnd)
            ->when($excludeScheduleId, fn ($q) => $q->where('id', '!=', $excludeScheduleId))
            ->get()
            ->filter(function (SacramentSchedule $existing) use ($start): bool {
                $minOneHourEnd = $existing->starts_at->copy()->addHour();
                $existingEffectiveEnd = $existing->ends_at && $existing->ends_at->gt($minOneHourEnd)
                    ? $existing->ends_at
                    : $minOneHourEnd;

                return $existingEffectiveEnd->gt($start);
            })
            ->pluck('presiding_clergy_id')
            ->filter()
            ->unique()
            ->map(fn ($id) => (int) $id)
            ->values()
            ->all();

        $dayStart = $start->copy()->startOfDay();
        $dayEnd = $start->copy()->endOfDay();

        $confirmedSlotsOnDate = SacramentSchedule::query()
            ->with('venue:id,name')
            ->where('parish_id', $parishId)
            ->whereIn('status', $activeStatuses)
            ->whereBetween('starts_at', [$dayStart, $dayEnd])
            ->when($excludeScheduleId, fn ($q) => $q->where('id', '!=', $excludeScheduleId))
            ->orderBy('starts_at')
            ->get()
            ->map(fn (SacramentSchedule $s) => [
                'id' => $s->id,
                'starts_at' => $s->starts_at->format('g:i A'),
                'ends_at' => ($s->ends_at ?? $s->starts_at->copy()->addHour())->format('g:i A'),
                'venue_id' => $s->venue_id,
                'venue_name' => $s->venue?->name ?? 'Main Parish Church',
                'status' => $s->status instanceof \BackedEnum ? $s->status->value : (string) $s->status,
            ])
            ->values()
            ->all();

        return [
            'taken_venue_ids' => $takenVenueIds,
            'parish_wide_taken' => $parishWideTaken,
            'unavailable_clergy_ids' => $unavailableClergyIds,
            'confirmed_slots_on_date' => $confirmedSlotsOnDate,
        ];
    }

    /**
     * Formulates human-readable conflict explanation.
     */
    public function describeConflict(SacramentSchedule $schedule, ?int $venueId = null, ?int $clergyId = null): string
    {
        $reasons = [];
        if ($venueId !== null && $schedule->venue_id === $venueId && $schedule->venue) {
            $reasons[] = "{$schedule->venue->name} is already booked";
        } elseif ($venueId === null || $schedule->venue_id === null) {
            $venueLabel = $schedule->venue?->name ?? 'This parish date and time slot';
            $reasons[] = "{$venueLabel} is already confirmed/scheduled";
        }
        if ($clergyId !== null && $schedule->presiding_clergy_id === $clergyId && $schedule->presidingClergy) {
            $reasons[] = "{$schedule->presidingClergy->titled_name} is already officiating during this hour/time span";
        }
        if (empty($reasons)) {
            $reasons[] = 'Time interval overlaps an existing confirmed schedule';
        }

        $effectiveEnd = $schedule->ends_at ?? $schedule->starts_at->copy()->addHour();
        $timeWindow = $schedule->starts_at->format('d M Y H:i').'–'.$effectiveEnd->format('H:i');

        return implode('; ', $reasons)." ({$timeWindow}): {$schedule->title}";
    }

    /**
     * Validates and schedules a sacrament appointment.
     * Enforces the non-negotiable invariant: ZERO Mass Intentions.
     */
    public function bookSacrament(array $data, ?User $actor = null): SacramentSchedule
    {
        // Non-negotiable invariant check
        $type = $data['sacrament_type'] ?? '';
        if (is_string($type) && str_contains(strtolower($type), 'intention')) {
            throw new \DomainException('Strict Prohibition: Mass Intentions are forbidden by RCAL project guidelines.');
        }

        $startsAt = Carbon::parse($data['starts_at']);
        $endsAt = Carbon::parse($data['ends_at']);

        if ($endsAt->lte($startsAt)) {
            throw ValidationException::withMessages([
                'ends_at' => 'End time must be after the start time.',
            ]);
        }

        $conflicts = $this->detectConflicts(
            $startsAt,
            $endsAt,
            (int) $data['parish_id'],
            isset($data['venue_id']) ? (int) $data['venue_id'] : null,
            isset($data['presiding_clergy_id']) ? (int) $data['presiding_clergy_id'] : null
        );

        if ($conflicts->isNotEmpty()) {
            $desc = $this->describeConflict(
                $conflicts->first(),
                isset($data['venue_id']) ? (int) $data['venue_id'] : null,
                isset($data['presiding_clergy_id']) ? (int) $data['presiding_clergy_id'] : null
            );
            throw ValidationException::withMessages([
                'starts_at' => "Schedule conflict detected: {$desc}",
            ]);
        }

        return SacramentSchedule::create([
            'parish_id' => $data['parish_id'],
            'venue_id' => $data['venue_id'] ?? null,
            'presiding_clergy_id' => $data['presiding_clergy_id'] ?? null,
            'requester_user_id' => $data['requester_user_id'] ?? $actor?->id,
            'sacrament_type' => $data['sacrament_type'],
            'title' => $data['title'],
            'description' => $data['description'] ?? null,
            'starts_at' => $startsAt,
            'ends_at' => $endsAt,
            'status' => $data['status'] ?? ScheduleStatusEnum::SCHEDULED,
            'requester_name' => $data['requester_name'] ?? null,
            'requester_contact' => $data['requester_contact'] ?? null,
            'expected_attendees' => $data['expected_attendees'] ?? null,
        ]);
    }
}
