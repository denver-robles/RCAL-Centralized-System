const personNamePattern = /^[\p{L}\p{M}\d\s.'’&(),\-]+$/u;

export function getLocalDateString(): string {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    return `${now.getFullYear()}-${month}-${day}`;
}

export function containsLetter(value: string): boolean {
    return /\p{L}/u.test(value);
}

export function isValidPersonName(value: string): boolean {
    const normalized = value.trim();

    return normalized.length > 0
        && containsLetter(normalized)
        && personNamePattern.test(normalized);
}

export function isValidContactNumber(value: string): boolean {
    return normalizePhilippineMobileNumber(value) !== null;
}

export function normalizePhilippineMobileNumber(value: string): string | null {
    const number = value.trim();
    let normalized: string;

    if (/^09\d{9}$/.test(number)) {
        normalized = `+63${number.slice(1)}`;
    } else if (/^639\d{9}$/.test(number)) {
        normalized = `+${number}`;
    } else if (/^\+639\d{9}$/.test(number)) {
        normalized = number;
    } else {
        return null;
    }

    const mobilePrefix = Number(`09${normalized.slice(4, 6)}`);
    if (mobilePrefix < 905 || mobilePrefix > 999) {
        return null;
    }

    const subscriberNumber = normalized.slice(-7);
    if (/^(\d)\1{6}$/.test(subscriberNumber)) {
        return null;
    }

    return normalized;
}
