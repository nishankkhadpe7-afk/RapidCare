import { AnimatePresence, motion } from "framer-motion";
import ConfidenceBadge from "./ui/ConfidenceBadge";
import StatusBadge from "./ui/StatusBadge";
import WorkflowRail from "./ui/WorkflowRail";
import { formatDistance, formatEta } from "../utils/triage";

function StatRow({ label, value, accent = "text-slate-900" }) {
  return (
    <div className="flex items-center justify-between rounded-md border border-blue-200 bg-blue-50 px-4 py-3">
      <span className="text-sm text-slate-700">{label}</span>
      <span className={`text-sm font-semibold ${accent}`}>{value}</span>
    </div>
  );
}

const ambulanceStatusLabel = {
  assigned: "Assigned",
  en_route: "En route",
  arriving: "Arriving",
  idle: "Awaiting dispatch",
};

export default function RightPanel({
  activeHospital,
  ambulanceSnapshot,
  currentState,
  fallbackHospitals,
  holdTimeRemaining,
  noBedsAvailable,
  onConfirmReservation,
  panelOpen,
  reservation,
  shareLink,
  searchMessage,
  searchState,
  workflowSteps,
}) {
  return (
    <aside className="rounded-lg border border-blue-200 bg-white p-4 shadow-lg" aria-label="Emergency dispatch and action center">
      <div className="rounded-md border border-blue-100 bg-blue-50 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Emergency Action Center</p>
        <h2 className="mt-2 text-2xl font-bold text-slate-900">
          {searchState === "searching" ? "Routing incident" : noBedsAvailable ? "Fail-safe routing" : "Dispatch overview"}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{searchMessage}</p>
      </div>

      <div className="mt-4">
        <WorkflowRail steps={workflowSteps} />
      </div>

      <div className="mt-4 rounded-md border border-blue-100 bg-blue-50 p-4">
        <AnimatePresence mode="wait">
          {panelOpen && activeHospital ? (
            <motion.div
              key={activeHospital.id + searchState}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Selected destination</p>
                  <h3 className="mt-1 text-xl font-bold text-slate-900">{activeHospital.name}</h3>
                  <p className="text-sm text-slate-600">{activeHospital.type} ICU</p>
                </div>

                <div className="flex flex-col items-end gap-2">
                  {currentState ? <StatusBadge status={currentState} /> : null}
                  <ConfidenceBadge updatedAt={activeHospital.updatedAt} tone="light" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-md border border-blue-200 bg-white px-3 py-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">Beds</div>
                  <div className="mt-2 text-xl font-bold text-slate-900">{activeHospital.beds}</div>
                </div>
                <div className="rounded-md border border-blue-200 bg-white px-3 py-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">ETA</div>
                  <div className="mt-2 text-xl font-bold text-slate-900">{formatEta(activeHospital.etaMinutes)}</div>
                </div>
                <div className="rounded-md border border-blue-200 bg-white px-3 py-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">Distance</div>
                  <div className="mt-2 text-xl font-bold text-slate-900">{formatDistance(activeHospital.distanceKm)}</div>
                </div>
              </div>

              {reservation?.status === "held" ? (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  Bed temporarily reserved for <span className="font-semibold">{holdTimeRemaining}s</span>. Confirm to convert the hold
                  into a reservation before timeout.
                </div>
              ) : null}

              <div className="space-y-2">
                <StatRow label="Routing state" value={searchState === "searching" ? "Searching hospitals" : "Best-fit hospital selected"} accent="text-blue-700" />
                <StatRow label="Reservation" value={reservation?.status === "reserved" ? "Reserved" : reservation?.status === "held" ? "Temporary hold" : "Not reserved"} accent="text-blue-700" />
                <StatRow label="Ambulance status" value={ambulanceStatusLabel[ambulanceSnapshot.phase]} accent="text-blue-700" />
                <StatRow label="ETA countdown" value={ambulanceSnapshot.active ? `${ambulanceSnapshot.etaMinutes} min` : "--"} accent="text-blue-700" />
              </div>

              <div className="rounded-md border border-blue-200 bg-white p-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">Ambulance tracking</div>
                    <div className="mt-1 text-lg font-bold text-slate-900">
                      {ambulanceStatusLabel[ambulanceSnapshot.phase]}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-600">Distance left</div>
                    <div className="mt-1 text-lg font-bold text-slate-900">
                      {ambulanceSnapshot.active ? `${ambulanceSnapshot.distanceKm} km` : "--"}
                    </div>
                  </div>
                </div>

                <div className="mt-3 h-2 overflow-hidden rounded-full bg-blue-100">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 via-blue-400 to-cyan-400"
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max(8, ambulanceSnapshot.progress * 100)}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onConfirmReservation}
                  disabled={!reservation || reservation.status === "reserved"}
                  aria-label={reservation?.status === "reserved" ? "Reservation already confirmed" : "Confirm the bed reservation"}
                  className={`rounded-md border px-4 py-2 text-sm font-semibold transition-all ${
                    !reservation || reservation.status === "reserved"
                      ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                      : "border-green-500 bg-green-500 text-white hover:bg-green-600 hover:shadow-md"
                  }`}
                >
                  {reservation?.status === "reserved" ? "Reservation confirmed" : "Confirm reservation"}
                </button>
                <button
                  type="button"
                  onClick={() => window.navigator.clipboard?.writeText(shareLink)}
                  aria-label="Copy emergency status link to clipboard"
                  className="rounded-md border border-blue-300 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700 transition-all hover:bg-blue-100 hover:shadow-md"
                >
                  Share Emergency Status
                </button>
              </div>

              <div className="text-xs leading-relaxed text-slate-600">
                Auto-dispatch remains locked to the current hospital until hold expires.
              </div>

              <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-xs text-slate-600">
                <span className="font-medium">Share link:</span> <span className="text-blue-700 font-mono">{shareLink}</span>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="empty-state"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="rounded-md border-2 border-dashed border-blue-200 px-4 py-8 text-center text-slate-600"
            >
              <p className="text-sm">Trigger an emergency search or select a hospital to open the action lane.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {noBedsAvailable ? (
        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Fail-safe</p>
          <h3 className="mt-2 text-lg font-bold text-slate-900">Expanding search radius...</h3>
          <p className="mt-2 text-sm text-amber-800">
            No open ICU beds are available in the primary radius. RapidCare is surfacing the nearest fallback hospitals.
          </p>

          <div className="mt-3 space-y-2">
            {fallbackHospitals.map((hospital) => (
              <div key={hospital.id} className="flex items-center justify-between rounded-md border border-blue-200 bg-white px-3 py-2">
                <div>
                  <div className="text-sm font-medium text-slate-900">{hospital.name}</div>
                  <div className="text-xs text-slate-600">{hospital.type} ICU</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-medium text-slate-900">{formatEta(hospital.etaMinutes)}</div>
                  <div className="text-xs text-slate-600">{formatDistance(hospital.distanceKm)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </aside>
  );
}
