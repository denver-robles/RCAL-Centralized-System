<?php

namespace App\Enums;

enum DocumentRequestStatusEnum: string
{
    case SUBMITTED = 'submitted';
    case UNDER_REVIEW = 'under_review';
    case RECORD_NOT_FOUND = 'record_not_found';
    case PROCESSING = 'processing';
    case READY = 'ready';
    case OUT_FOR_DELIVERY = 'out_for_delivery';
    case COMPLETED = 'completed';
    case REJECTED = 'rejected';
    case CANCELLED = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::SUBMITTED => 'Submitted',
            self::UNDER_REVIEW => 'Being Verified',
            self::RECORD_NOT_FOUND => 'Record Not Found',
            self::PROCESSING => 'Being Prepared',
            self::READY => 'Ready for Pickup',
            self::OUT_FOR_DELIVERY => 'Out for Delivery',
            self::COMPLETED => 'Completed',
            self::REJECTED => 'Rejected',
            self::CANCELLED => 'Cancelled',
        };
    }

    public function isOpen(): bool
    {
        return in_array($this->value, self::openValues(), true);
    }

    /**
     * @return array<int, string>
     */
    public static function openValues(): array
    {
        return [
            self::SUBMITTED->value,
            self::UNDER_REVIEW->value,
            self::PROCESSING->value,
            self::READY->value,
            self::OUT_FOR_DELIVERY->value,
        ];
    }

    public function isClosed(): bool
    {
        return ! $this->isOpen();
    }
}
