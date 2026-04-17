import AnimatedNumber from "./ui/AnimatedNumber";

export default function Topbar({
  connectionState,
  dataHealth,
  hospitalsActive,
  onSignOut,
  onRefreshHospitals,
  onToggleSurgeMode,
  surgeMode,
  totals,
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-blue-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 lg:gap-6 lg:px-6">
        {/* Logo section */}
        <div className="flex items-center gap-3 min-w-fit">
          <div className="grid h-12 w-12 place-items-center overflow-hidden rounded-lg bg-blue-100 ring-1 ring-blue-200">
            <img src="/logo.png" alt="RapidCare logo" className="h-full w-full object-contain" />
          </div>
          <div className="flex flex-col justify-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
              Emergency Response
            </p>
            <h1 className="text-xl font-bold text-slate-900">RapidCare</h1>
          </div>
        </div>

        {/* Live feed stats */}
        <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5">
          <div className="hidden sm:block">
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Live feed</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-green-200 bg-green-50 px-2 py-1 text-xs font-semibold text-green-700">
                <span className="h-2 w-2 rounded-full bg-green-500" aria-hidden="true" />
                <AnimatedNumber value={totals.available} />
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-700">
                <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
                <AnimatedNumber value={totals.limited} />
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs font-semibold text-red-700">
                <span className="h-2 w-2 rounded-full bg-red-500" aria-hidden="true" />
                <AnimatedNumber value={totals.full} />
              </span>
              <span className="ml-1 rounded-md border border-blue-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700">
                {hospitalsActive} active
              </span>
            </div>
          </div>
        </div>

        {/* Sync status */}
        <div className="hidden sm:block rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Sync</p>
          <div className="mt-1 text-sm font-medium text-slate-900">{connectionState}</div>
          <div className="text-xs text-slate-600">{dataHealth?.label ?? "Unknown"}</div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2 ml-auto">
          {onRefreshHospitals ? (
            <button
              type="button"
              onClick={onRefreshHospitals}
              aria-label="Refresh hospital feed"
              className="rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 hover:shadow-md focus:ring-2 focus:ring-blue-500"
            >
              Refresh
            </button>
          ) : null}

          {onToggleSurgeMode ? (
            <button
              type="button"
              onClick={onToggleSurgeMode}
              aria-pressed={surgeMode}
              aria-label={surgeMode ? "Disable surge mode" : "Enable surge mode"}
              className={`rounded-lg border px-3 py-2 text-sm font-semibold transition focus:ring-2 ${
                surgeMode
                  ? "border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-200 focus:ring-amber-500"
                  : "border-blue-200 bg-white text-slate-700 hover:bg-blue-50 focus:ring-blue-500 hover:shadow-md"
              }`}
            >
              {surgeMode ? "🔥 Surge" : "Surge"}
            </button>
          ) : null}

          {onSignOut ? (
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out from RapidCare"
              className="rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-blue-50 hover:shadow-md focus:ring-2 focus:ring-blue-500"
            >
              Sign out
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
