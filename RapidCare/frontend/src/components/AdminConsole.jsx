import { useEffect, useMemo, useRef, useState } from "react";
import PatientRecordsTab from "./PatientRecordsTab";
import { setHospitalAvailableBeds } from "../lib/hospitalAdmin";
import { formatDistance, formatEta } from "../utils/triage";

/* ─── Inline SVG Icons ─── */
const BedIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/>
  </svg>
);

const AmbulanceIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10 10H6"/><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/>
    <path d="M19 18h2a1 1 0 0 0 1-1v-3.28a1 1 0 0 0-.684-.948l-1.923-.641a1 1 0 0 1-.578-.502l-1.539-3.076A1 1 0 0 0 16.382 8H14"/>
    <circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>
  </svg>
);

const ActivityIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 12h-4l-3 9L9 3l-3 9H2"/>
  </svg>
);

const BookingIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/>
  </svg>
);

const HeartIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
  </svg>
);

const UserIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
  </svg>
);

const CloseIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/>
  </svg>
);

const ChevronRightIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m9 18 6-6-6-6"/>
  </svg>
);

/* ─── Animated Number Component ─── */
function AnimatedNumber({ value, duration = 600 }) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);
  const frameRef = useRef(null);

  useEffect(() => {
    const from = prevRef.current;
    const to = value;
    prevRef.current = value;

    if (from === to) return;

    const start = performance.now();
    const animate = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (to - from) * eased));
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate);
      }
    };
    frameRef.current = requestAnimationFrame(animate);

    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [value, duration]);

  return <span className="animated-number">{display}</span>;
}

/* ─── Live Timer (seconds ago) ─── */
function LiveTimer({ label = "Last updated" }) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    setSeconds(0);
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <span className="text-xs text-slate-400">
      {label}: {seconds}s ago
    </span>
  );
}

/* ─── Last Synced Timer for Navbar ─── */
function SyncTimer({ lastSyncedAt }) {
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    const id = setInterval(() => forceUpdate((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const elapsed = Math.floor((Date.now() - lastSyncedAt) / 1000);
  const display = elapsed < 60 ? `${elapsed}s ago` : `${Math.floor(elapsed / 60)}m ago`;

  return <span className="text-xs text-slate-500">Last synced: {display}</span>;
}

/* ─── Metric Card Component ─── */
function MetricCard({ title, value, icon, accentClass, trendText, isFlashing }) {
  return (
    <div
      className={`relative bg-white border border-slate-200 rounded-xl p-4 ${accentClass} transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg cursor-default ${
        isFlashing ? "animate-cardFlash" : ""
      }`}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{title}</p>
          <div className="mt-2 text-3xl font-bold text-slate-900">
            <AnimatedNumber value={value} />
          </div>
          {trendText && (
            <p className="mt-1.5 text-xs text-slate-400">{trendText}</p>
          )}
        </div>
        <div className="text-slate-300">{icon}</div>
      </div>
    </div>
  );
}

/* ─── ICU Type Card with Progress ─── */
function IcuTypeCard({ type, total, occupied }) {
  const available = Math.max(0, total - occupied);
  const pct = total > 0 ? (available / total) * 100 : 0;
  const barColor =
    pct > 50 ? "bg-emerald-500" : pct > 25 ? "bg-amber-500" : "bg-red-500";

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">{type}</span>
        <span className="text-sm font-bold text-slate-900">{available}/{total}</span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/* ─── Ambulance Card ─── */
function AmbulanceCard({ ambulance, onDispatch }) {
  const isAvailable = ambulance.status === "available";
  const dotColor = isAvailable ? "bg-emerald-500" : ambulance.status === "dispatched" ? "bg-amber-500" : "bg-slate-400";
  const statusLabel = ambulance.status.charAt(0).toUpperCase() + ambulance.status.slice(1);

  return (
    <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3 transition-all duration-200 hover:border-slate-300">
      <div className="flex items-center gap-3">
        <div className={`h-2.5 w-2.5 rounded-full ${dotColor} ${!isAvailable ? "animate-livePulse" : ""}`} />
        <div>
          <p className="text-sm font-semibold text-slate-900">{ambulance.id}</p>
          <p className="text-xs text-slate-400">
            {ambulance.assigned_hospital ?? "Base Station"} • {statusLabel}
          </p>
        </div>
      </div>
      <button
        type="button"
        disabled={!isAvailable}
        onClick={onDispatch}
        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${
          isAvailable
            ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
            : "border border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed"
        }`}
      >
        Dispatch
      </button>
    </div>
  );
}

/* ─── Activity Feed ─── */
const ACTIVITY_TYPES = [
  { action: "Bed reserved for cardiac ICU", type: "success", icon: "🛏️" },
  { action: "Patient registered — ER intake", type: "info", icon: "📋" },
  { action: "Ambulance AMB-01 dispatched to scene", type: "warning", icon: "🚑" },
  { action: "Admin updated beds — Apex Trauma", type: "info", icon: "✏️" },
  { action: "P1 critical patient — neuro ICU", type: "critical", icon: "🔴" },
  { action: "Ambulance AMB-03 returned to base", type: "success", icon: "✅" },
  { action: "Bed released — general ICU", type: "info", icon: "🔓" },
  { action: "Patient discharged — Metro Cardiac", type: "success", icon: "👤" },
];

function getActivityDotColor(type) {
  switch (type) {
    case "success": return "bg-emerald-500";
    case "warning": return "bg-amber-500";
    case "critical": return "bg-red-500";
    default: return "bg-blue-500";
  }
}

function generateActivityFeed() {
  const now = Date.now();
  return ACTIVITY_TYPES.map((entry, i) => ({
    ...entry,
    id: `activity-${i}-${now}`,
    timestamp: new Date(now - i * 45000).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    }),
  }));
}

/* ─── Active Patients Table ─── */
function SeverityBadge({ severity }) {
  const colors = {
    P1: "bg-red-50 text-red-700 border-red-200",
    P2: "bg-amber-50 text-amber-700 border-amber-200",
    P3: "bg-emerald-50 text-emerald-700 border-emerald-200",
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${colors[severity] || colors.P3}`}>
      {severity}
    </span>
  );
}

function StatusPill({ status }) {
  const colors = {
    registered: "bg-blue-50 text-blue-700 border-blue-200",
    en_route: "bg-amber-50 text-amber-700 border-amber-200",
    arrived: "bg-emerald-50 text-emerald-700 border-emerald-200",
    admitted: "bg-teal-50 text-teal-700 border-teal-200",
    discharged: "bg-slate-100 text-slate-600 border-slate-200",
  };
  const label = {
    registered: "Registered",
    en_route: "En Route",
    arrived: "Arrived",
    admitted: "Admitted",
    discharged: "Discharged",
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${colors[status] || colors.registered}`}>
      {label[status] || status}
    </span>
  );
}

function timeSince(dateStr) {
  if (!dateStr) return "--";
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (diff < 60) return `${diff}s`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  return `${Math.floor(diff / 3600)}h ${Math.floor((diff % 3600) / 60)}m`;
}

/* ─── Patient Detail Slide Panel ─── */
function PatientDetailPanel({ record, onClose }) {
  if (!record) return null;

  return (
    <div className="fixed inset-0 z-[1500] flex justify-end">
      <div className="absolute inset-0 bg-slate-900/30 backdrop-blur-sm" onClick={onClose} />
      <div className="slide-panel relative z-10 h-full w-full max-w-lg overflow-y-auto bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">{record.registration_number || "Patient Details"}</h3>
            <p className="text-sm text-slate-500">{record.patient_name}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-all">
            <CloseIcon />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <InfoBlock label="Age" value={record.age || "--"} />
            <InfoBlock label="Gender" value={record.gender || "--"} />
            <InfoBlock label="Blood Group" value={record.blood_group || "--"} />
            <InfoBlock label="Severity" value={record.severity || "P3"} />
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Chief Complaint</h4>
            <p className="text-sm text-slate-700">{record.chief_complaint || "No complaint recorded"}</p>
          </div>

          {record.symptoms && record.symptoms.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Symptoms</h4>
              <div className="flex flex-wrap gap-1.5">
                {record.symptoms.map((s, i) => (
                  <span key={i} className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs text-blue-700">{s}</span>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">Vitals</h4>
            <div className="grid grid-cols-3 gap-3">
              <VitalBlock label="BP" value={record.bp_systolic && record.bp_diastolic ? `${record.bp_systolic}/${record.bp_diastolic}` : "--"} />
              <VitalBlock label="HR" value={record.heart_rate || "--"} />
              <VitalBlock label="SpO2" value={record.spo2 ? `${record.spo2}%` : "--"} />
              <VitalBlock label="Temp" value={record.temperature ? `${record.temperature}°C` : "--"} />
              <VitalBlock label="GCS" value={record.gcs || "--"} />
              <VitalBlock label="Pain" value={record.pain_scale || "--"} />
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Timeline</h4>
            <TimelineEntry label="Registered" time={record.registered_at} />
            <TimelineEntry label="Arrived" time={record.arrived_at} />
            <TimelineEntry label="Discharged" time={record.discharged_at} />
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoBlock({ label, value }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-slate-900">{value}</p>
    </div>
  );
}

function VitalBlock({ label, value }) {
  return (
    <div className="text-center">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-0.5 text-sm font-bold text-slate-900">{value}</p>
    </div>
  );
}

function TimelineEntry({ label, time }) {
  return (
    <div className="flex items-center gap-2 py-1">
      <div className="h-1.5 w-1.5 rounded-full bg-slate-300" />
      <span className="text-xs text-slate-600">{label}:</span>
      <span className="text-xs text-slate-400">{time ? new Date(time).toLocaleString() : "--"}</span>
    </div>
  );
}

/* ─── Main Admin Console ─── */
export default function AdminConsole({
  hospitals,
  hospitalId,
  hospitalName,
  lastUpdated,
  onRefreshHospitals,
  onSignOut,
}) {
  const validHospitals = hospitals && Array.isArray(hospitals) ? hospitals : [];
  const defaultHospitalId = hospitalId || validHospitals[0]?.id || "";

  const [selectedHospitalId, setSelectedHospitalId] = useState(defaultHospitalId);
  const [availableBeds, setAvailableBeds] = useState("");
  const [activeTab, setActiveTab] = useState("beds");
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("Select a hospital and update the live bed count.");
  const [flashCards, setFlashCards] = useState(new Set());
  const [activities, setActivities] = useState(() => generateActivityFeed());
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [lastSyncedAt, setLastSyncedAt] = useState(Date.now());
  const prevStatsRef = useRef(null);

  useEffect(() => {
    console.log("[AdminConsole] mounted", {
      hospitalId,
      hospitalName,
      hospitalsCount: validHospitals.length,
    });
  }, [hospitalId, hospitalName, validHospitals.length]);

  const selectedHospital = useMemo(
    () => validHospitals.find((hospital) => hospital.id === selectedHospitalId) ?? validHospitals[0] ?? null,
    [validHospitals, selectedHospitalId]
  );

  useEffect(() => {
    if (!selectedHospitalId && validHospitals[0]?.id) {
      setSelectedHospitalId(validHospitals[0].id);
    }
  }, [validHospitals, selectedHospitalId]);

  useEffect(() => {
    if (selectedHospital && !isDirty) {
      setAvailableBeds(String(selectedHospital.beds ?? 0));
      setIsDirty(false);
    }
  }, [isDirty, selectedHospital?.beds, selectedHospital?.id]);

  const dashboardStats = useMemo(() => {
    const stats = validHospitals.reduce(
      (acc, hospital) => {
        const beds = Number(hospital.beds) || 0;
        acc.totalBeds += beds;
        if (beds <= 0) acc.fullHospitals += 1;
        else if (beds <= 4) acc.lowHospitals += 1;
        else acc.openHospitals += 1;
        return acc;
      },
      { totalBeds: 0, openHospitals: 0, lowHospitals: 0, fullHospitals: 0 }
    );

    // Total ICU beds (simulated total capacity)
    stats.totalIcuBeds = validHospitals.length * 15; // approximate capacity
    stats.occupiedBeds = Math.max(0, stats.totalIcuBeds - stats.totalBeds);
    stats.totalAmbulances = 3; // from mock simulation
    stats.availableAmbulances = 2;
    stats.activeBookings = stats.lowHospitals + stats.fullHospitals;

    return stats;
  }, [validHospitals]);

  // Flash cards when stats change
  useEffect(() => {
    if (prevStatsRef.current) {
      const prev = prevStatsRef.current;
      const changed = new Set();
      if (prev.totalIcuBeds !== dashboardStats.totalIcuBeds) changed.add("totalIcu");
      if (prev.totalBeds !== dashboardStats.totalBeds) changed.add("available");
      if (prev.occupiedBeds !== dashboardStats.occupiedBeds) changed.add("occupied");
      if (prev.activeBookings !== dashboardStats.activeBookings) changed.add("bookings");
      if (changed.size > 0) {
        setFlashCards(changed);
        setLastSyncedAt(Date.now());
        setTimeout(() => setFlashCards(new Set()), 800);
      }
    }
    prevStatsRef.current = dashboardStats;
  }, [dashboardStats]);

  // Rotate activity feed periodically
  useEffect(() => {
    const id = setInterval(() => {
      setActivities(() => generateActivityFeed());
    }, 30000);
    return () => clearInterval(id);
  }, []);

  // ICU type breakdown for selected hospital
  const icuBreakdown = useMemo(() => {
    const types = ["General", "Cardiac", "Neuro", "Pediatric"];
    const totalBeds = selectedHospital?.beds ?? 0;
    return types.map((type, i) => {
      const total = Math.max(2, Math.floor(totalBeds / types.length) + (i === 0 ? totalBeds % types.length : 0));
      const occupied = Math.floor(Math.random() * total * 0.8);
      return { type, total, occupied };
    });
  }, [selectedHospital?.id, selectedHospital?.beds]);

  // Occupancy percentage
  const occupancy = useMemo(() => {
    if (dashboardStats.totalIcuBeds <= 0) return 0;
    return Math.round((dashboardStats.occupiedBeds / dashboardStats.totalIcuBeds) * 100);
  }, [dashboardStats]);

  const updateAvailableBeds = (nextValue) => {
    const parsedValue = Number.parseInt(String(nextValue), 10);
    setIsDirty(true);
    setAvailableBeds(String(Number.isFinite(parsedValue) ? Math.max(0, parsedValue) : 0));
  };

  const shiftBeds = (delta) => {
    const baseValue = Number.parseInt(availableBeds, 10);
    const currentValue = Number.isFinite(baseValue) ? baseValue : selectedHospital?.beds ?? 0;
    updateAvailableBeds(currentValue + delta);
  };

  const handleSave = async () => {
    if (!selectedHospital) {
      setMessage("Please select a hospital first.");
      return;
    }

    const parsedBeds = Number.parseInt(availableBeds, 10);
    if (!Number.isFinite(parsedBeds)) {
      setMessage("Enter a valid available bed count before saving.");
      return;
    }

    setSaving(true);
    setMessage("Saving bed availability...");

    try {
      const result = await setHospitalAvailableBeds(selectedHospital.id, parsedBeds);
      setAvailableBeds(String(result.availableBeds ?? 0));
      setIsDirty(false);
      setMessage(`✓ Updated ${selectedHospital.name}: ${result.availableBeds} available beds.`);
      onRefreshHospitals?.();
    } catch (error) {
      setMessage(error?.message ?? "Failed to update hospital beds. Try again.");
    } finally {
      setSaving(false);
    }
  };

  // Simulated patient records for table
  const mockPatients = useMemo(() => [
    { id: "p1", registration_number: "RC-2026-0418-001", patient_name: "Arjun Mehta", severity: "P1", icu_type: "Cardiac", status: "admitted", registered_at: new Date(Date.now() - 3600000).toISOString(), age: 62, gender: "Male", blood_group: "B+", chief_complaint: "Acute MI — ST elevation, troponin positive", spo2: 88, gcs: 10, bp_systolic: 85, bp_diastolic: 55, heart_rate: 135, temperature: 37.8, pain_scale: 8, symptoms: ["Chest pain", "Breathlessness", "Diaphoresis"] },
    { id: "p2", registration_number: "RC-2026-0418-002", patient_name: "Priya Sharma", severity: "P2", icu_type: "Neuro", status: "en_route", registered_at: new Date(Date.now() - 1800000).toISOString(), age: 45, gender: "Female", blood_group: "O+", chief_complaint: "Acute ischemic stroke — left MCA territory", spo2: 94, gcs: 13, bp_systolic: 160, bp_diastolic: 95, heart_rate: 92, temperature: 37.2, pain_scale: 7, symptoms: ["Severe headache", "Right-sided weakness", "Slurred speech"] },
    { id: "p3", registration_number: "RC-2026-0418-003", patient_name: "Rahul Patel", severity: "P3", icu_type: "General", status: "registered", registered_at: new Date(Date.now() - 900000).toISOString(), age: 34, gender: "Male", blood_group: "A+", chief_complaint: "Severe pneumonia — requires ventilatory support", spo2: 96, gcs: 15, bp_systolic: 120, bp_diastolic: 80, heart_rate: 78, temperature: 38.5, pain_scale: 3, symptoms: ["Fever", "Cough", "Breathlessness"] },
    { id: "p4", registration_number: "RC-2026-0418-004", patient_name: "Ananya Desai", severity: "P1", icu_type: "General", status: "arrived", registered_at: new Date(Date.now() - 5400000).toISOString(), age: 28, gender: "Female", blood_group: "AB-", chief_complaint: "Polytrauma — MVC, hemodynamically unstable", spo2: 89, gcs: 8, bp_systolic: 88, bp_diastolic: 50, heart_rate: 140, temperature: 36.2, pain_scale: 9, symptoms: ["Trauma", "Bleeding", "Unconsciousness"] },
    { id: "p5", registration_number: "RC-2026-0418-005", patient_name: "Baby Vikram", severity: "P2", icu_type: "Pediatric", status: "admitted", registered_at: new Date(Date.now() - 7200000).toISOString(), age: 3, gender: "Male", blood_group: "O-", chief_complaint: "Acute bronchiolitis — respiratory distress", spo2: 92, gcs: 15, bp_systolic: 80, bp_diastolic: 50, heart_rate: 150, temperature: 38.8, pain_scale: 5, symptoms: ["Fever", "Breathlessness", "Wheezing"] },
  ], []);

  // Simulated ambulances for fleet
  const mockAmbulances = useMemo(() => [
    { id: "AMB-01", status: "available", assigned_hospital: "Base Station", lat: 19.0852, lng: 72.8811 },
    { id: "AMB-02", status: "dispatched", assigned_hospital: "Apex Trauma Center", lat: 19.0689, lng: 72.8984 },
    { id: "AMB-03", status: "available", assigned_hospital: "Base Station", lat: 19.0976, lng: 72.8562 },
  ], []);

  const ambulanceAvailableCount = mockAmbulances.filter((a) => a.status === "available").length;

  if (!selectedHospital && validHospitals.length === 0) {
    return (
      <div className="admin-bg-grid relative flex min-h-screen items-center justify-center px-4 py-6 text-slate-900">
        <div className="rounded-xl border border-red-200 bg-white px-6 py-5 shadow-md">
          <h1 className="text-lg font-bold text-red-900">No Hospitals Available</h1>
          <p className="mt-2 text-sm text-red-700">No hospitals found. Please contact support.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-bg-grid relative min-h-screen text-slate-900">
      {/* ─── Navbar ─── */}
      <nav className="sticky top-0 z-50 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5">
            <UserIcon />
            <span className="text-sm font-medium text-slate-600">
              {hospitalName || "Admin"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <HeartIcon />
          <h1 className="text-lg font-bold text-slate-900">RapidCare Admin</h1>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="live-dot h-2.5 w-2.5 rounded-full bg-emerald-500" />
            <span className="text-sm font-medium text-emerald-600">Live System</span>
          </div>
          <SyncTimer lastSyncedAt={lastSyncedAt} />
          <button
            type="button"
            onClick={onSignOut}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-600 transition-all duration-200 hover:bg-slate-50 hover:border-slate-300"
          >
            Logout
          </button>
        </div>
      </nav>

      <div className="mx-auto max-w-[1440px] px-6 py-6 space-y-6">
        {/* ─── Metric Cards Row ─── */}
        <section className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          <MetricCard
            title="Total ICU Beds"
            value={dashboardStats.totalIcuBeds}
            icon={<BedIcon />}
            accentClass="metric-accent-blue"
            trendText="▲ 2 since last hour"
            isFlashing={flashCards.has("totalIcu")}
          />
          <MetricCard
            title="Available Beds"
            value={dashboardStats.totalBeds}
            icon={<BedIcon />}
            accentClass="metric-accent-green"
            trendText={`${Math.round((dashboardStats.totalBeds / Math.max(1, dashboardStats.totalIcuBeds)) * 100)}% capacity free`}
            isFlashing={flashCards.has("available")}
          />
          <MetricCard
            title="Occupied Beds"
            value={dashboardStats.occupiedBeds}
            icon={<BedIcon />}
            accentClass="metric-accent-red"
            trendText="▼ 1 since last hour"
            isFlashing={flashCards.has("occupied")}
          />
          <MetricCard
            title="Total Ambulances"
            value={dashboardStats.totalAmbulances}
            icon={<AmbulanceIcon />}
            accentClass="metric-accent-blue"
            trendText="Fleet fully operational"
          />
          <MetricCard
            title="Available Ambulances"
            value={dashboardStats.availableAmbulances}
            icon={<AmbulanceIcon />}
            accentClass="metric-accent-green"
            trendText={`${dashboardStats.availableAmbulances}/${dashboardStats.totalAmbulances} ready`}
          />
          <MetricCard
            title="Active Bookings"
            value={dashboardStats.activeBookings}
            icon={<BookingIcon />}
            accentClass="metric-accent-violet"
            trendText="▲ 1 new booking"
            isFlashing={flashCards.has("bookings")}
          />
        </section>

        {/* ─── Main Content Grid ─── */}
        <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          {/* ─── Hospital Card with ICU Breakdown ─── */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {selectedHospital?.name || "Hospital"}
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">{selectedHospital?.type} ICU • {formatDistance(selectedHospital?.distanceKm)} away</p>
              </div>
              <select
                value={selectedHospitalId}
                onChange={(e) => setSelectedHospitalId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
              >
                {validHospitals.map((h) => (
                  <option key={h.id} value={h.id}>{h.name}</option>
                ))}
              </select>
            </div>

            {/* ICU Type Cards */}
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {icuBreakdown.map((icu) => (
                <IcuTypeCard key={icu.type} type={icu.type} total={icu.total} occupied={icu.occupied} />
              ))}
            </div>

            {/* Occupancy Progress Bar */}
            <div className="mt-5">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Overall Occupancy</span>
                <span className="text-sm font-bold text-slate-900">{occupancy}%</span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full occupancy-gradient transition-all duration-700"
                  style={{ width: `${occupancy}%` }}
                />
              </div>
            </div>

            {/* Bed Edit Section */}
            <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex-1 min-w-[140px]">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    Available ICU Beds
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={availableBeds}
                    onChange={(e) => updateAvailableBeds(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-300"
                  />
                </div>
                <div className="flex gap-1.5">
                  {[
                    { label: "-5", delta: -5 },
                    { label: "-1", delta: -1 },
                    { label: "+1", delta: 1 },
                    { label: "+5", delta: 5 },
                  ].map((btn) => (
                    <button
                      key={btn.label}
                      type="button"
                      onClick={() => shiftBeds(btn.delta)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition-all hover:bg-slate-100"
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving || !selectedHospital}
                  className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white transition-all hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {saving ? "Saving..." : "Update"}
                </button>
              </div>
              {message && (
                <p className="mt-2 text-xs text-slate-500">{message}</p>
              )}
            </div>

            <LiveTimer label="Last updated" />
          </div>

          {/* ─── Right Column: Ambulance Fleet + Activity Feed ─── */}
          <div className="space-y-6">
            {/* Ambulance Fleet */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Ambulance Fleet</h2>
                  <p className="text-sm text-slate-500">Real-time unit tracking</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">{ambulanceAvailableCount}/{mockAmbulances.length}</span>
                  <div className="flex gap-1">
                    {mockAmbulances.map((a) => (
                      <div
                        key={a.id}
                        className={`h-3.5 w-3.5 rounded-full border-2 border-white shadow-sm ${
                          a.status === "available" ? "bg-emerald-500" : "bg-slate-300"
                        }`}
                        title={`${a.id}: ${a.status}`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                {mockAmbulances.map((ambulance) => (
                  <AmbulanceCard
                    key={ambulance.id}
                    ambulance={ambulance}
                    onDispatch={() => {}}
                  />
                ))}
              </div>
            </div>

            {/* Live Activity Feed */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <ActivityIcon />
                  <h2 className="text-lg font-bold text-slate-900">Live Activity</h2>
                </div>
                <div className="live-dot h-2 w-2 rounded-full bg-emerald-500" />
              </div>

              <div className="space-y-1">
                {activities.slice(0, 8).map((entry, index) => (
                  <div
                    key={entry.id}
                    className="activity-feed-item flex items-start gap-3 rounded-lg px-3 py-2 transition-all hover:bg-slate-50"
                    style={{ animationDelay: `${index * 50}ms` }}
                  >
                    <div className={`mt-1.5 h-2 w-2 flex-shrink-0 rounded-full ${getActivityDotColor(entry.type)}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-slate-700 truncate">{entry.icon} {entry.action}</p>
                    </div>
                    <span className="flex-shrink-0 text-xs text-slate-400">{entry.timestamp}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ─── Active Patients Section ─── */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Active Patients</h2>
              <p className="text-sm text-slate-500">{mockPatients.length} patients registered</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("beds")}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                  activeTab === "beds"
                    ? "bg-blue-600 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                Dashboard
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("records")}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                  activeTab === "records"
                    ? "bg-blue-600 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                Patient Records
              </button>
            </div>
          </div>

          {activeTab === "records" ? (
            <PatientRecordsTab
              hospitalId={selectedHospitalId}
              hospitalName={hospitalName}
              hospitals={validHospitals}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="pb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Registration No</th>
                    <th className="pb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Patient Name</th>
                    <th className="pb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Severity</th>
                    <th className="pb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">ICU Type</th>
                    <th className="pb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Status</th>
                    <th className="pb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Time</th>
                    <th className="pb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {mockPatients.map((patient) => (
                    <tr
                      key={patient.id}
                      className={`border-b border-slate-100 transition-all hover:bg-slate-50 ${
                        patient.severity === "P1" ? "severity-p1-row" : ""
                      }`}
                    >
                      <td className="py-3 text-sm font-mono font-medium text-slate-900">{patient.registration_number}</td>
                      <td className="py-3 text-sm text-slate-700">{patient.patient_name}</td>
                      <td className="py-3"><SeverityBadge severity={patient.severity} /></td>
                      <td className="py-3 text-sm text-slate-600">{patient.icu_type}</td>
                      <td className="py-3"><StatusPill status={patient.status} /></td>
                      <td className="py-3 text-sm text-slate-500">{timeSince(patient.registered_at)}</td>
                      <td className="py-3">
                        <button
                          type="button"
                          onClick={() => setSelectedPatient(patient)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-all hover:bg-slate-50 hover:border-slate-300"
                        >
                          View Details
                          <ChevronRightIcon />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ─── Hospital Status Feed (existing functionality) ─── */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Hospital Status Feed</h2>
              <p className="text-sm text-slate-500">All hospitals in the network</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-500">
                Updated {lastUpdated}
              </span>
              <button
                type="button"
                onClick={onRefreshHospitals}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-600 transition-all hover:bg-slate-50 hover:border-slate-300"
              >
                Refresh
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {validHospitals.map((hospital) => {
              const bedPct = Math.min(100, Math.max(8, hospital.beds * 8));
              const barColor =
                hospital.beds <= 0 ? "bg-red-500" : hospital.beds <= 4 ? "bg-amber-500" : "bg-emerald-500";

              return (
                <article
                  key={hospital.id}
                  className={`rounded-xl border p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${
                    hospital.id === selectedHospitalId
                      ? "border-blue-300 bg-blue-50/40"
                      : "border-slate-200 bg-white"
                  }`}
                  onClick={() => {
                    setSelectedHospitalId(hospital.id);
                    setAvailableBeds(String(hospital.beds));
                    setIsDirty(false);
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <h3 className="font-semibold text-slate-900">{hospital.name}</h3>
                      <p className="mt-0.5 text-xs text-slate-500">{hospital.type} ICU</p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-right">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Beds</div>
                      <div className="text-lg font-bold text-slate-900">{hospital.beds}</div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                    <span>{formatDistance(hospital.distanceKm)}</span>
                    <span className="text-slate-300">•</span>
                    <span>{formatEta(hospital.etaMinutes)}</span>
                    <span className="text-slate-300">•</span>
                    <span className={`font-medium ${
                      hospital.beds <= 0 ? "text-red-600" : hospital.beds <= 4 ? "text-amber-600" : "text-emerald-600"
                    }`}>
                      {hospital.beds <= 0 ? "Full" : hospital.beds <= 4 ? "Low" : "Open"}
                    </span>
                  </div>

                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                      style={{ width: `${bedPct}%` }}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>

      {/* ─── Patient Detail Slide Panel ─── */}
      {selectedPatient && (
        <PatientDetailPanel
          record={selectedPatient}
          onClose={() => setSelectedPatient(null)}
        />
      )}
    </div>
  );
}