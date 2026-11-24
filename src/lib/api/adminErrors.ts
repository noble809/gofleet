export type AdminErrorCode = 'conflict' | 'forbidden' | 'invalid' | 'generic';

/** conflict = overlaps a booking or block; forbidden = role can't; invalid = rejected by a rule. */
export class AdminError extends Error {
  readonly code: AdminErrorCode;
  constructor(code: AdminErrorCode, message?: string) {
    super(message ?? code);
    this.code = code;
  }
}
