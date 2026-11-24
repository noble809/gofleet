export type AdminErrorCode = 'conflict' | 'forbidden' | 'invalid' | 'refund' | 'generic';

/**
 * conflict = overlaps a booking or block; forbidden = role can't; invalid = rejected by a rule;
 * refund = the booking was cancelled but Stripe didn't take the refund (still due, retry).
 */
export class AdminError extends Error {
  readonly code: AdminErrorCode;
  constructor(code: AdminErrorCode, message?: string) {
    super(message ?? code);
    this.code = code;
  }
}
