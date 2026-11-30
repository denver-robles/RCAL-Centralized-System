<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use InvalidArgumentException;

class PhilippineMobileNumber implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || self::normalizeOrNull($value) === null) {
            $fail('Please enter a valid Philippine mobile number.');
        }
    }

    public static function normalize(string $value): string
    {
        return self::normalizeOrNull($value)
            ?? throw new InvalidArgumentException('Cannot normalize an invalid Philippine mobile number.');
    }

    private static function normalizeOrNull(string $value): ?string
    {
        $number = trim($value);

        if (preg_match('/^09\d{9}$/D', $number) === 1) {
            $normalized = '+63'.substr($number, 1);
        } elseif (preg_match('/^639\d{9}$/D', $number) === 1) {
            $normalized = '+'.$number;
        } elseif (preg_match('/^\+639\d{9}$/D', $number) === 1) {
            $normalized = $number;
        } else {
            return null;
        }

        $mobilePrefix = (int) ('09'.substr($normalized, 4, 2));
        if ($mobilePrefix < 905 || $mobilePrefix > 999) {
            return null;
        }

        $subscriberNumber = substr($normalized, -7);
        if (preg_match('/^(\d)\1{6}$/D', $subscriberNumber) === 1) {
            return null;
        }

        return $normalized;
    }
}
