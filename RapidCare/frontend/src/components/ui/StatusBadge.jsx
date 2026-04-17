export default function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold uppercase tracking-wide ${status.pill}`}
      aria-label={`Hospital operational status: ${status.label}`}
    >
      <span 
        className="h-2 w-2 rounded-full flex-shrink-0" 
        style={{ backgroundColor: status.ring }} 
        aria-hidden="true"
      />
      {status.label}
    </span>
  );
}
