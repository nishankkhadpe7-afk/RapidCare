import { useEffect, useMemo, useState } from "react";
import MapView from "./components/MapView";
import HospitalCard from "./components/HospitalCard";
import EmergencyButton from "./components/EmergencyButton";
import Topbar from "./components/Topbar";
import AmbulanceSidebar from "./components/AmbulanceSidebar";
import { useEmergencyFlow } from "./hooks/useEmergencyFlow";
import { useHospitalFeed } from "./hooks/useHospitalFeed";
import { useSupabaseAuth } from "./hooks/useSupabaseAuth";
import { useAmbulanceSimulation } from "./hooks/useAmbulanceSimulation";
import AuthScreen from "./components/AuthScreen";
import AdminConsole from "./components/AdminConsole";
import ErrorBoundary from "./components/ErrorBoundary";
import PreAdmissionRegistrationFlow from "./components/PreAdmissionRegistrationFlow";
import { getHospitalOperationalState } from "./utils/hospitalStatus";
import { COMMAND_CENTER, formatDistance, formatEta } from "./utils/triage";

const AI_SPECIALTY_OPTIONS = ["General", "Cardiac", "Neuro", "Pediatric"];

export default function App() {
  const { hospitals, connectionState, lastUpdated, latestUpdateHealth, refreshHospitals } = useHospitalFeed();
  const auth = useSupabaseAuth();
  const {
    ambulances,
    totals: ambulanceTotals,
    dispatcherMode,
    setDispatcherMode,
    dispatching,
    dispatchNearest,
    lastDispatch,
    error: ambulanceError,
    refreshAmbulances,
  } = useAmbulanceSimulation();
  const [surgeMode, setSurgeMode] = useState(false);
  const [showRegistrationFlow, setShowRegistrationFlow] = useState(false);
  const [registrationResult, setRegistrationResult] = useState(null);
  const [aiSymptoms, setAiSymptoms] = useState("Chest pain, difficulty breathing");
  const [aiSpecialty, setAiSpecialty] = useState("General");

  const liveSummary = useMemo(() => {
    return hospitals.reduce(
      (accumulator, hospital) => {
        accumulator.totalBeds += Number(hospital.beds) || 0;

        if ((Number(hospital.beds) || 0) <= 0) {
          accumulator.fullHospitals += 1;
        } else if ((Number(hospital.beds) || 0) <= 4) {
          accumulator.lowHospitals += 1;
        } else {
          accumulator.openHospitals += 1;
        }

        if ((Number(hospital.beds) || 0) <= 2 && (Number(hospital.beds) || 0) > 0) {
          accumulator.criticalHospitals += 1;
        }

        return accumulator;
      },
      { totalBeds: 0, openHospitals: 0, lowHospitals: 0, fullHospitals: 0, criticalHospitals: 0 }
    );
  }, [hospitals]);
  const {
    activeHospital,
    ambulanceSnapshot,
    bestMatchId,
    holdTimeRemaining,
    rankedHospitals,
    reservation,
    mlRecommendation,
    searchMessage,
    searchState,
    shareLink,
    selectHospital,
    reserveHospital,
    confirmReservation,
    selectedHospitalId,
    startEmergencySearch,
  } = useEmergencyFlow(hospitals, { surgeMode, onHospitalDataChanged: refreshHospitals });

  const handleRunAiTriage = () => {
    startEmergencySearch({
      symptoms: aiSymptoms,
      requiredSpecialty: aiSpecialty,
      patientLocation: COMMAND_CENTER,
    });
  };

  useEffect(() => {
    setShowRegistrationFlow(false);
    setRegistrationResult(null);
  }, [reservation?.reservationId]);

  const totals = useMemo(() => {
    return rankedHospitals.reduce(
      (accumulator, hospital) => {
        const status = getHospitalOperationalState(hospital, reservation);
        accumulator.totalBeds += hospital.beds;
        accumulator[status.key] = (accumulator[status.key] ?? 0) + 1;
        return accumulator;
      },
      { totalBeds: 0, available: 0, limited: 0, full: 0, held: 0, reserved: 0 }
    );
  }, [rankedHospitals, reservation]);

  const hospitalsActive = rankedHospitals.filter((hospital) => hospital.beds > 0).length;

  const handleDispatchAtMapLocation = async (latlng) => {
    if (!dispatcherMode || dispatching) {
      return;
    }

    try {
      await dispatchNearest(latlng.lat, latlng.lng);
      setDispatcherMode(false);
    } catch {
      // Error is already surfaced by useAmbulanceSimulation.
    }
  };

  if (auth.loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8fbff] text-[#1d4ed8]">
        <div className="rounded-[12px] border border-[#bfdbfe] bg-white px-5 py-4 shadow-[0_10px_28px_rgba(59,130,246,0.12)]">
          Loading your session...
        </div>
      </div>
    );
  }

  if (!auth.isConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8fbff] text-rose-600">
        <div className="max-w-md rounded-[12px] border border-rose-200 bg-white px-6 py-5 shadow-[0_10px_28px_rgba(59,130,246,0.12)]">
          <h1 className="text-lg font-semibold">Configuration Error</h1>
          <p className="mt-2 text-sm text-slate-600">
            Supabase is not configured. Please check your environment variables:
            VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
          </p>
        </div>
      </div>
    );
  }

  if (!auth.session) {
    return (
      <AuthScreen
        hospitals={hospitals}
        error={auth.error}
        isConfigured={auth.isConfigured}
        loading={auth.loading}
        onSignIn={({ email, password, selectedRole }) => auth.signIn({ email, password, selectedRole })}
        onSignUp={({ email, password, selectedRole, hospital }) => auth.signUp({ email, password, selectedRole, hospital })}
      />
    );
  }

  if (auth.role === "admin") {
    return (
      <ErrorBoundary>
        <AdminConsole
          hospitals={hospitals}
          hospitalId={auth.hospitalId}
          hospitalName={auth.hospitalName}
          lastUpdated={lastUpdated}
          onRefreshHospitals={refreshHospitals}
          onSignOut={auth.signOut}
        />
      </ErrorBoundary>
    );
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#f8fbff] text-slate-900">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(59,130,246,0.12),_transparent_42%),linear-gradient(180deg,_#ffffff_0px,_#ffffff_160px,_#f3f8ff_160px,_#f3f8ff_100%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-20 [background-image:linear-gradient(rgba(96,165,250,0.16)_1px,transparent_1px),linear-gradient(90deg,rgba(96,165,250,0.16)_1px,transparent_1px)] [background-size:84px_84px]" />

      <div className="relative z-10 flex min-h-screen flex-col">
        <Topbar
            connectionState={connectionState}
            dataHealth={latestUpdateHealth}
            hospitalsActive={hospitalsActive}
          surgeMode={surgeMode}
          onToggleSurgeMode={() => setSurgeMode((current) => !current)}
            onRefreshHospitals={refreshHospitals}
          onSignOut={auth.signOut}
          totals={totals}
        />

        <div className="px-4 pt-3 lg:px-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#93c5fd]/60 bg-white px-5 py-3 text-[0.96rem] text-[#1e3a8a] shadow-[0_10px_30px_rgba(59,130,246,0.12)]">
              <div className="font-info">
                {liveSummary.totalBeds} ICU beds live | {hospitalsActive} hospitals active | ranking priority: beds available + nearest distance
              </div>
              <button
                type="button"
                onClick={refreshHospitals}
                className="font-info rounded-[10px] border border-[#bfdbfe] bg-[#eff6ff] px-3 py-2 text-[0.88rem] font-semibold text-[#1d4ed8] transition hover:bg-[#dbeafe]"
              >
                Sync live feed
              </button>
          </div>
        </div>

        <main className="relative z-10 flex flex-1 flex-col gap-4 px-4 pb-28 pt-3 lg:px-5 lg:pb-8">
            <section className="grid gap-4 lg:grid-cols-4">
            <div className="rounded-[12px] border border-[#bfdbfe] bg-white p-4 shadow-[0_10px_28px_rgba(59,130,246,0.1)]">
              <p className="font-info text-[11px] uppercase tracking-[0.24em] text-[#3b82f6]">Current mode</p>
              <p className="font-info mt-2 text-[0.98rem] text-slate-700">
                {searchState === "searching" ? "Finding best match..." : searchMessage}
              </p>
            </div>

              <div className="rounded-[12px] border border-[#bfdbfe] bg-white p-4 shadow-[0_10px_28px_rgba(59,130,246,0.1)]">
                <p className="font-info text-[11px] uppercase tracking-[0.24em] text-[#3b82f6]">Live capacity</p>
                <h2 className="font-display mt-2 text-[1.45rem] font-semibold text-[#0f172a]">{liveSummary.openHospitals} open hospitals</h2>
                <p className="font-info mt-2 text-[0.95rem] text-slate-600">
                  {liveSummary.criticalHospitals} critical, {liveSummary.lowHospitals} low-stock.
                </p>
              </div>

            <div className="rounded-[12px] border border-[#bfdbfe] bg-white p-4 shadow-[0_10px_28px_rgba(59,130,246,0.1)]">
              <p className="font-info text-[11px] uppercase tracking-[0.24em] text-[#3b82f6]">Top hospital</p>
              <h2 className="font-display mt-2 text-[1.45rem] font-semibold text-[#0f172a]">
                {activeHospital?.name ?? "No hospital selected"}
              </h2>
              <p className="font-info mt-2 text-[0.95rem] text-slate-600">
                {activeHospital ? `${formatDistance(activeHospital.distanceKm)} away | ${formatEta(activeHospital.etaMinutes)} | ${activeHospital.beds} beds` : "Run search to evaluate hospitals."}
              </p>
            </div>

            <div className="rounded-[12px] border border-[#bfdbfe] bg-white p-4 shadow-[0_10px_28px_rgba(59,130,246,0.1)]">
              <p className="font-info text-[11px] uppercase tracking-[0.24em] text-[#3b82f6]">Booking status</p>
              <p className="font-info mt-2 text-[0.95rem] text-slate-700">
                {reservation?.status === "reserved"
                  ? "Reservation confirmed"
                  : reservation?.status === "held"
                    ? `Temporary hold active (${holdTimeRemaining}s)`
                    : "No active reservation"}
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={confirmReservation}
                  disabled={!reservation || reservation.status === "reserved"}
                  className="font-info rounded-[10px] border border-[#3b82f6] bg-[#3b82f6] px-4 py-2 text-[0.9rem] text-white transition hover:bg-[#2563eb] disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-400"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => window.navigator.clipboard?.writeText(shareLink)}
                  className="font-info rounded-[10px] border border-[#93c5fd] bg-[#eff6ff] px-4 py-2 text-[0.9rem] text-[#1d4ed8] transition hover:bg-[#dbeafe]"
                >
                  Share
                </button>
              </div>

              {reservation?.status === "reserved" ? (
                <div className="mt-3 space-y-2">
                  {!registrationResult ? (
                    <button
                      type="button"
                      onClick={() => setShowRegistrationFlow(true)}
                      className="font-info rounded-[10px] border border-[#16a34a] bg-[#16a34a] px-4 py-2 text-[0.9rem] font-semibold text-white transition hover:bg-[#15803d]"
                    >
                      Complete Registration
                    </button>
                  ) : (
                    <div className="rounded-[10px] border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                      Registered: {registrationResult.response?.registration_number}
                    </div>
                  )}
                </div>
              ) : null}

              <p className="font-info mt-3 text-[0.82rem] text-slate-500">Admin bed edits are reflected here on refresh and background polling.</p>
            </div>
          </section>

          <section className="rounded-[12px] border border-[#93c5fd]/70 bg-gradient-to-r from-[#eff6ff] to-white p-4 shadow-[0_10px_28px_rgba(59,130,246,0.1)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-info text-[11px] uppercase tracking-[0.24em] text-[#1d4ed8]">AI triage</p>
                <h3 className="font-display mt-1 text-xl font-semibold text-[#0f172a]">Model-assisted hospital ranking</h3>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full border border-[#bfdbfe] bg-white px-3 py-1 text-[0.78rem] font-semibold uppercase tracking-[0.2em] text-[#1d4ed8]">
                <span className="h-2 w-2 rounded-full bg-[#2563eb]" aria-hidden="true" />
                AI
              </span>
            </div>

            <div className="mt-4 grid gap-3 lg:grid-cols-[2fr_1fr_auto]">
              <label className="space-y-2">
                <span className="font-info text-[11px] uppercase tracking-[0.22em] text-slate-500">Symptoms</span>
                <textarea
                  value={aiSymptoms}
                  onChange={(event) => setAiSymptoms(event.target.value)}
                  className="input-base min-h-[88px]"
                  placeholder="Describe symptoms like chest pain, difficulty breathing"
                />
              </label>

              <label className="space-y-2">
                <span className="font-info text-[11px] uppercase tracking-[0.22em] text-slate-500">Required specialty</span>
                <select value={aiSpecialty} onChange={(event) => setAiSpecialty(event.target.value)} className="input-base">
                  {AI_SPECIALTY_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={handleRunAiTriage}
                className="self-end rounded-[10px] border border-[#1d4ed8] bg-[#1d4ed8] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#1e40af]"
              >
                Run AI ranking
              </button>
            </div>

            {mlRecommendation ? (
              <div className="mt-4 grid gap-3 rounded-[12px] border border-[#bfdbfe] bg-white p-4 text-sm text-slate-700 md:grid-cols-3">
                <div>
                  <p className="font-info text-[11px] uppercase tracking-[0.2em] text-[#1d4ed8]">Severity</p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {mlRecommendation.severity?.label} ({Math.round(mlRecommendation.severity?.confidence || 0)}%)
                  </p>
                </div>
                <div>
                  <p className="font-info text-[11px] uppercase tracking-[0.2em] text-[#1d4ed8]">Priority specialty</p>
                  <p className="mt-1 font-semibold text-slate-900">{mlRecommendation.required_specialty || aiSpecialty}</p>
                </div>
                <div>
                  <p className="font-info text-[11px] uppercase tracking-[0.2em] text-[#1d4ed8]">Top match confidence</p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {mlRecommendation.hospitals?.[0] ? `${Math.round(mlRecommendation.hospitals[0].confidence)}%` : "--"}
                  </p>
                </div>
              </div>
            ) : null}
          </section>

          <section className="rounded-[12px] border border-[#bfdbfe] bg-white p-3 shadow-[0_10px_28px_rgba(59,130,246,0.1)]">
            <div className="mb-3 flex items-center justify-between px-2">
              <p className="font-info text-[11px] uppercase tracking-[0.24em] text-[#3b82f6]">Live map</p>
              <p className="font-info text-[0.88rem] text-slate-600">
                {dispatcherMode ? "Dispatcher mode active: click map to dispatch nearest ambulance" : "Click marker to inspect"}
              </p>
            </div>
            <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
              <div className="relative h-[min(56vh,560px)] min-h-[420px] overflow-hidden rounded-[10px] border border-[#dbeafe] bg-[#f8fbff]">
                <MapView
                  hospitals={rankedHospitals}
                  selectedHospitalId={selectedHospitalId}
                  reservation={reservation}
                  ambulanceSnapshot={ambulanceSnapshot}
                  ambulances={ambulances}
                  dispatcherMode={dispatcherMode}
                  onDispatchAtLocation={handleDispatchAtMapLocation}
                  onSelectHospital={selectHospital}
                />
              </div>

              <AmbulanceSidebar
                ambulances={ambulances}
                totals={ambulanceTotals}
                dispatcherMode={dispatcherMode}
                setDispatcherMode={setDispatcherMode}
                dispatching={dispatching}
                onRefresh={refreshAmbulances}
                lastDispatch={lastDispatch}
                error={ambulanceError}
              />
            </div>
          </section>

          <section className="rounded-[12px] border border-[#bfdbfe] bg-white p-4 shadow-[0_10px_28px_rgba(59,130,246,0.1)]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-info text-[11px] uppercase tracking-[0.24em] text-[#3b82f6]">Hospital cards</p>
                <h3 className="font-display mt-1 text-2xl font-semibold text-[#0f172a]">Select and book directly</h3>
              </div>
              <div className="font-info rounded-[10px] border border-[#dbeafe] bg-[#eff6ff] px-3 py-2 text-[0.9rem] text-[#1e40af]">
                Feed updated {lastUpdated}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {rankedHospitals.map((hospital, index) => (
                <HospitalCard
                  key={hospital.id}
                  hospital={hospital}
                  rank={index + 1}
                  bestMatch={hospital.id === bestMatchId || index === 0}
                  reservation={reservation}
                  selected={hospital.id === selectedHospitalId}
                  onReserve={() => reserveHospital(hospital.id)}
                  onSelect={() => selectHospital(hospital.id)}
                />
              ))}
            </div>
          </section>

          <EmergencyButton
            onRequest={() =>
              startEmergencySearch({
                symptoms: aiSymptoms,
                requiredSpecialty: aiSpecialty,
                patientLocation: COMMAND_CENTER,
              })
            }
            searchState={searchState}
          />
        </main>
      </div>

      {showRegistrationFlow ? (
        <PreAdmissionRegistrationFlow
          reservation={reservation}
          activeHospital={activeHospital}
          initialChiefComplaint={searchMessage}
          onClose={() => setShowRegistrationFlow(false)}
          onCompleted={(payload) => setRegistrationResult(payload)}
        />
      ) : null}
    </div>
  );
}
