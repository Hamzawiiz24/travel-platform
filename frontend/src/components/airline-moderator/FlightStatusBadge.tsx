// FLT-30: Scheduled / Cancelled / Departed
const STYLES: Record<string, string> = {
  scheduled: 'bg-sage-soft text-sage',
  cancelled: 'bg-coral-soft text-coral',
  departed: 'bg-sand text-body',
};

export function FlightStatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-xs font-medium capitalize ${STYLES[status] ?? 'bg-sand text-body'}`}>
      {status}
    </span>
  );
}