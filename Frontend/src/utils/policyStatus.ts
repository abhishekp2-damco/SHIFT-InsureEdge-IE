// QA IP-16: one display label per status on every policy screen. DONOTRENEW is how the
// status is stored. Go-Live WP-4: PENDINGCANCELLATION is set by the late-installment job.
export const PENDING_CANCELLATION = 'PENDINGCANCELLATION';

export function policyStatusLabel(status: string | null | undefined): string {
  if (status === 'DONOTRENEW') return 'Do Not Renew';
  if (status === PENDING_CANCELLATION) return 'Pending Cancellation';
  return status ?? '';
}
