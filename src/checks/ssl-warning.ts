const DAY_MS = 24 * 60 * 60 * 1000;

// Days before expiry at which a warning is sent, once each per certificate.
export const SSL_WARN_DAYS = [14, 3];

export const daysUntil = (expiry: Date, now: Date) =>
  Math.floor((expiry.getTime() - now.getTime()) / DAY_MS);

/**
 * The threshold to warn about now, or null. `sent` is the lowest threshold
 * already warned about, so each one is sent only once.
 */
export function sslWarningLevel(daysLeft: number, sent: number | null): number | null {
  const crossed = SSL_WARN_DAYS.filter((days) => daysLeft <= days);
  if (crossed.length === 0) return null;
  const lowest = Math.min(...crossed);
  return sent === null || lowest < sent ? lowest : null;
}

/** A later expiry date means the certificate was renewed. */
export const certificateRenewed = (previous: Date | null, next: Date | null) =>
  previous !== null && next !== null && next.getTime() > previous.getTime() + DAY_MS;
