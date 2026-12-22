/**
 * adoptions.status:
 *  pending_payment -> checkout started, not paid. The project stays available.
 *  active          -> paid for, or free
 *  resurrected     -> the adopter finished it
 *  cancelled       -> checkout failed to start, or someone else paid first
 */
export const SETTLED_STATUSES = ['active', 'resurrected']

export function isSettled(status: string | null | undefined): boolean {
  return SETTLED_STATUSES.includes(status ?? '')
}
