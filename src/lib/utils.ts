import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Returns the first 2 characters of a company name for the card monogram tile.
 * Skips common leading punctuation and keeps Vietnamese diacritics intact.
 */
export function getCompanyInitials(companyName: string): string {
  const cleaned = companyName.trim().replace(/^[^\p{L}\p{N}]+/u, '');
  if (!cleaned) return 'CF';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${Array.from(words[0])[0] ?? ''}${Array.from(words[1])[0] ?? ''}`.toUpperCase();
  }
  return Array.from(cleaned).slice(0, 2).join('').toUpperCase();
}

/**
 * Validates returnTo URLs so login redirects only ever navigate within the same origin.
 */
export function safeReturnTo(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return '/';
  }
  try {
    const parsed = new URL(trimmed, window.location.origin);
    if (parsed.origin !== window.location.origin) {
      return '/';
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return '/';
  }
}

/**
 * Escapes special regex metacharacters to safely build case-insensitive RegExp filters.
 */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Builds a Google Maps search URL from an address string.
 */
export function getGoogleMapsUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`;
}

/**
 * Sanitizes a phone string for safe `tel:` anchor href usage.
 */
export function sanitizeTelHref(phone: string): string {
  const stripped = phone.replace(/[^\d+]/g, '');
  return `tel:${stripped}`;
}
