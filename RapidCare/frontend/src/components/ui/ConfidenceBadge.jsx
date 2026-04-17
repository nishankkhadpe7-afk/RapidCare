import { formatFreshness, getConfidenceState } from "../../utils/hospitalStatus";

const LIGHT_TONE = {
  live: {
    pill: "border-green-200 bg-green-50 text-green-700",
    dot: "bg-green-600",
    meta: "text-green-600",
  },
  recent: {
    pill: "border-amber-200 bg-amber-50 text-amber-700",
    dot: "bg-amber-600",
    meta: "text-amber-600",
  },
  stale: {
    pill: "border-red-200 bg-red-50 text-red-700",
    dot: "bg-red-600",
    meta: "text-red-600",
  },
};

const DARK_TONE = {
  live: {
    pill: "border-green-500 bg-green-500/15 text-green-300",
    dot: "bg-green-400",
    meta: "text-green-300/80",
  },
  recent: {
    pill: "border-amber-500 bg-amber-500/15 text-amber-300",
    dot: "bg-amber-400",
    meta: "text-amber-300/80",
  },
  stale: {
    pill: "border-red-500 bg-red-500/15 text-red-300",
    dot: "bg-red-400",
    meta: "text-red-300/80",
  },
};

export default function ConfidenceBadge({ updatedAt, tone = "dark" }) {
  const confidence = getConfidenceState(updatedAt);
  const toneStyles = tone === "light" ? LIGHT_TONE : DARK_TONE;
  const styles = toneStyles[confidence.key];

  return (
    <div 
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${styles.pill}`}
      aria-label={`Data freshness: ${confidence.label}, updated ${formatFreshness(updatedAt)}`}
    >
      <span className={`h-2 w-2 rounded-full ${styles.dot}`} aria-hidden="true" />
      <span>{confidence.label}</span>
      <span className={`text-xs ${styles.meta}`}>{formatFreshness(updatedAt)}</span>
    </div>
  );
}
