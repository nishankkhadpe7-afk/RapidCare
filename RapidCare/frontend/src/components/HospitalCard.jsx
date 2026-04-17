import { motion } from "framer-motion";
import ConfidenceBadge from "./ui/ConfidenceBadge";
import StatusBadge from "./ui/StatusBadge";
import { getHospitalOperationalState } from "../utils/hospitalStatus";
import { formatDistance, formatEta } from "../utils/triage";

function Sparkline({ values = [] }) {
  if (!values.length) {
    return null;
  }

  const width = 96;
  const height = 28;
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const range = Math.max(1, maxValue - minValue);
  const points = values
    .map((value, index) => {
      const x = (index / Math.max(1, values.length - 1)) * width;
      const normalized = (value - minValue) / range;
      const y = height - normalized * (height - 4) - 2;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-7 w-24 overflow-visible" aria-hidden="true">
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export default function HospitalCard({ bestMatch = false, hospital, reservation, rank, selected, onSelect, onReserve }) {
  const status = getHospitalOperationalState(hospital, reservation);
  const reserveDisabled = status.key === "full" || status.key === "reserved";
  const predictionTag = hospital.beds <= 2 ? "High demand expected" : null;
  const aiEnabled = Boolean(hospital.mlBadge || hospital.matchScore || hospital.confidence);
  const forecastValues = [
    Number(hospital.beds ?? 0),
    Number(hospital.predictedAvailability30 ?? hospital.beds ?? 0),
    Number(hospital.predictedAvailability60 ?? hospital.beds ?? 0),
  ];

  return (
    <motion.article
      layout
      whileHover={{ y: -2 }}
      transition={{ type: "spring", stiffness: 240, damping: 24 }}
      className={`group relative overflow-hidden rounded-lg border p-4 transition-all ${
        selected
          ? "border-blue-500 bg-blue-50 shadow-lg"
          : "border-blue-200 bg-white hover:border-blue-300 hover:shadow-md"
      }`}
      role="region"
      aria-label={`Hospital ${rank}: ${hospital.name}`}
    >
      {/* Status indicator bar */}
      <div
        className="absolute inset-y-0 left-0 w-1 rounded-r"
        style={{ background: status.ring, boxShadow: `0 0 12px ${status.shadow}` }}
        aria-hidden="true"
      />

      {/* Header with rank and selection */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-md border border-blue-200 bg-blue-100 text-sm font-bold text-blue-700">
            #{rank}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-bold text-slate-900 text-lg">{hospital.name}</h3>
            <p className="mt-0.5 text-sm text-slate-600">{hospital.type} ICU</p>
            {bestMatch ? (
              <span className="mt-2 inline-flex rounded-md border border-blue-300 bg-blue-100 px-2 py-1 text-xs font-semibold uppercase tracking-wide text-blue-700">
                Top Match
              </span>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={onSelect}
          aria-label={`Select ${hospital.name}`}
          className="rounded-md border border-blue-300 bg-blue-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-blue-700 transition hover:bg-blue-100 hover:border-blue-400 focus:ring-2 focus:ring-blue-500 flex-shrink-0"
        >
          Select
        </button>
      </div>

      {/* Stats grid */}
      <div className="mt-4 grid grid-cols-3 gap-2">
        <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2.5">
          <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">Beds</div>
          <div className="mt-1.5 text-lg font-bold text-slate-900">{hospital.beds}</div>
        </div>
        <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2.5">
          <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">ETA</div>
          <div className="mt-1.5 text-lg font-bold text-slate-900">{formatEta(hospital.etaMinutes)}</div>
        </div>
        <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2.5">
          <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">Distance</div>
          <div className="mt-1.5 text-lg font-bold text-slate-900">{formatDistance(hospital.distanceKm)}</div>
        </div>
      </div>

      {/* Status badges */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <StatusBadge status={status} />
        <ConfidenceBadge updatedAt={hospital.updatedAt} tone="light" />
        {aiEnabled ? (
          <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700">
            <span className="h-2 w-2 rounded-full bg-indigo-500" aria-hidden="true" />
            AI {Math.round(Number(hospital.matchScore || hospital.confidence || 0))}%
          </span>
        ) : null}
        {predictionTag ? (
          <span className="inline-flex rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-700">
            {predictionTag}
          </span>
        ) : null}
      </div>

      {aiEnabled ? (
        <div className="mt-3 flex items-center justify-between rounded-md border border-indigo-100 bg-indigo-50/70 px-3 py-2 text-xs text-indigo-800">
          <div>
            <div className="font-semibold">Predicted availability in 30 min</div>
            <div>{hospital.predictedAvailability30 ?? hospital.beds ?? 0} beds</div>
          </div>
          <div className="text-indigo-500">
            <Sparkline values={forecastValues} />
          </div>
        </div>
      ) : null}

      {/* Footer with description and reserve button */}
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-xs text-slate-600">
          Ranked by bed availability first, then nearest distance.
        </p>

        <button
          type="button"
          onClick={onReserve}
          disabled={reserveDisabled}
          aria-label={status.key === "held" ? "Bed temporarily held" : status.key === "reserved" ? "Bed already reserved" : `Reserve bed at ${hospital.name}`}
          className={`rounded-md border px-3 py-2 text-sm font-semibold uppercase tracking-wide transition-all flex-shrink-0 ${
            reserveDisabled
              ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
              : "border-blue-600 bg-blue-600 text-white hover:bg-blue-700 hover:shadow-md focus:ring-2 focus:ring-blue-500"
          }`}
        >
          {status.key === "held" ? "Held" : status.key === "reserved" ? "Reserved" : "Reserve"}
        </button>
      </div>
    </motion.article>
  );
}
