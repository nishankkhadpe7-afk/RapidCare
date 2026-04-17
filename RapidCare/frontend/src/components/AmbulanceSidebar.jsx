function statusBadge(status) {
  if (status === "dispatched") {
    return "border-red-200 bg-red-50 text-red-700";
  }
  if (status === "returning") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  return "border-green-200 bg-green-50 text-green-700";
}

function statusDot(status) {
  if (status === "dispatched") {
    return "bg-red-500";
  }
  if (status === "returning") {
    return "bg-amber-500";
  }
  return "bg-green-500";
}

export default function AmbulanceSidebar({
  ambulances,
  totals,
  dispatcherMode,
  setDispatcherMode,
  dispatching,
  onRefresh,
  lastDispatch,
  error,
}) {
  return (
    <aside className="rounded-[12px] border border-[#bfdbfe] bg-white p-4 shadow-[0_10px_28px_rgba(59,130,246,0.1)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#3b82f6]">Ambulance Fleet</p>
          <h3 className="mt-1 text-xl font-semibold text-slate-900">Pune live simulation</h3>
          <p className="mt-2 text-sm text-slate-600">Click dispatcher mode, then click on the map to dispatch nearest available ambulance.</p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="rounded-[10px] border border-[#bfdbfe] bg-[#eff6ff] px-3 py-2 text-xs font-semibold text-[#1d4ed8] transition hover:bg-[#dbeafe]"
        >
          Refresh
        </button>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-[10px] border border-green-200 bg-green-50 px-2 py-2">
          <div className="text-xs uppercase tracking-wide text-green-700">Available</div>
          <div className="mt-1 text-lg font-semibold text-green-800">{totals.available}</div>
        </div>
        <div className="rounded-[10px] border border-red-200 bg-red-50 px-2 py-2">
          <div className="text-xs uppercase tracking-wide text-red-700">Dispatched</div>
          <div className="mt-1 text-lg font-semibold text-red-800">{totals.dispatched}</div>
        </div>
        <div className="rounded-[10px] border border-amber-200 bg-amber-50 px-2 py-2">
          <div className="text-xs uppercase tracking-wide text-amber-700">Returning</div>
          <div className="mt-1 text-lg font-semibold text-amber-800">{totals.returning}</div>
        </div>
      </div>

      <div className="mt-4 rounded-[10px] border border-[#dbeafe] bg-[#f8fbff] p-3">
        <button
          type="button"
          onClick={() => setDispatcherMode((current) => !current)}
          disabled={dispatching}
          className={`w-full rounded-[10px] border px-4 py-2 text-sm font-semibold transition ${
            dispatcherMode
              ? "border-red-300 bg-red-50 text-red-700"
              : "border-[#93c5fd] bg-white text-[#1d4ed8] hover:bg-[#eff6ff]"
          }`}
        >
          {dispatcherMode ? "Dispatcher Mode: ON (tap map)" : "Enable Dispatcher Mode"}
        </button>
        {lastDispatch ? (
          <p className="mt-2 text-xs text-slate-600">
            Last dispatch: {lastDispatch.ambulanceId} • ETA {lastDispatch.etaMinutes ?? "--"} min • {lastDispatch.assignedHospital}
          </p>
        ) : null}
        {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
      </div>

      <div className="mt-4 max-h-[380px] space-y-2 overflow-y-auto pr-1">
        {ambulances.map((ambulance) => (
          <article key={ambulance.id} className="rounded-[10px] border border-[#dbeafe] bg-white p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="font-semibold text-slate-900">{ambulance.id}</h4>
                <p className="text-xs text-slate-500">Speed {ambulance.speed} km/h</p>
              </div>
              <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold uppercase tracking-wide ${statusBadge(ambulance.status)}`}>
                <span className={`h-2 w-2 rounded-full ${statusDot(ambulance.status)}`} />
                {ambulance.status}
              </span>
            </div>

            <div className="mt-2 text-xs text-slate-600">
              <div>ETA: {ambulance.eta_minutes ?? "--"} min</div>
              <div>Hospital: {ambulance.assigned_hospital ?? "Unassigned"}</div>
              <div>Lat/Lng: {ambulance.lat.toFixed(4)}, {ambulance.lng.toFixed(4)}</div>
            </div>
          </article>
        ))}
      </div>
    </aside>
  );
}
