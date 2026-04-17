import { AnimatePresence, motion } from "framer-motion";
import HospitalCard from "./HospitalCard";

export default function Sidebar({
  bestMatchId,
  hospitals,
  reservation,
  searchState,
  searchMessage,
  selectedHospitalId,
  onReserveHospital,
  onSelectHospital,
  lastUpdated,
}) {
  return (
    <aside className="rounded-lg border border-blue-200 bg-white p-4 shadow-lg" aria-label="Hospital search and ranking sidebar">
      <div className="rounded-md border border-blue-100 bg-blue-50 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Hospital Ranking</p>
        <h2 className="mt-2 text-2xl font-bold leading-tight text-slate-900">
          Search, select, reserve, and track
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Every card shows operational status, confidence, and route timing so triage teams can commit quickly.
        </p>

        <div className="mt-4 flex items-center justify-between gap-3 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-slate-700">
          <span className="flex items-center gap-2 text-sm">
            <span className="inline-block h-2 w-2 rounded-full bg-green-500" aria-hidden="true" />
            Feed updated {lastUpdated}
          </span>
          <span className="inline-block rounded-sm border border-blue-300 bg-white px-2 py-1 text-xs font-medium uppercase tracking-wide text-blue-700">
            {hospitals.length} hospitals
          </span>
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={searchState}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          className="mt-4 rounded-md border border-blue-100 bg-blue-50 px-3 py-3"
        >
          <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">System state</div>
          <div className="mt-2 flex items-center gap-2">
            <div
              className={`h-2 w-2 rounded-full ${
                searchState === "searching" ? "bg-blue-500 animate-pulse" : "bg-green-500"
              }`}
              aria-hidden="true"
            />
            <p className="text-sm text-slate-700">{searchMessage}</p>
          </div>
        </motion.div>
      </AnimatePresence>

      <div className="mt-4 space-y-3">
        {hospitals.map((hospital, index) => (
          <HospitalCard
            bestMatch={hospital.id === bestMatchId}
            key={hospital.id}
            hospital={hospital}
            rank={index + 1}
            reservation={reservation}
            selected={hospital.id === selectedHospitalId}
            onReserve={() => onReserveHospital(hospital.id)}
            onSelect={() => onSelectHospital(hospital.id)}
          />
        ))}
      </div>
    </aside>
  );
}
