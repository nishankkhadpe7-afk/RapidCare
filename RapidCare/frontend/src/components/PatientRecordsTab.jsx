import { useMemo, useState } from "react";
import { getPatientRecord } from "../api/rapidcareApi";
import { usePatientRecords } from "../hooks/usePatientRecords";
import { generatePatientRecordPdf } from "../utils/patientRecordPdf";
import {
  deriveSeverityFromRecord,
  formatRecordTimestamp,
  REGISTRATION_STATUS_META,
} from "../utils/patientRecords";

function StatusBadge({ status }) {
  const meta = REGISTRATION_STATUS_META[status] || REGISTRATION_STATUS_META.registered;
  return <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${meta.badge}`}>{meta.label}</span>;
}

function SeverityBadge({ severity }) {
  const tone =
    severity === "P1"
      ? "border-rose-200 bg-rose-50 text-rose-700"
      : severity === "P2"
      ? "border-amber-200 bg-amber-50 text-amber-700"
      : "border-emerald-200 bg-emerald-50 text-emerald-700";

  return <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${tone}`}>{severity}</span>;
}

export default function PatientRecordsTab({ hospitalId, hospitalName, hospitals }) {
  const {
    records,
    loading,
    error,
    filters,
    setFilters,
    toast,
    clearToast,
    refresh,
    patchStatus,
    summary,
  } = usePatientRecords(hospitalId);

  const [selectedRecord, setSelectedRecord] = useState(null);
  const [selectedRecordLoading, setSelectedRecordLoading] = useState(false);
  const [statusValue, setStatusValue] = useState("registered");
  const [notesValue, setNotesValue] = useState("");
  const [updating, setUpdating] = useState(false);
  const [modalError, setModalError] = useState("");

  const hospitalLookup = useMemo(() => {
    return new Map((hospitals || []).map((hospital) => [hospital.id, hospital]));
  }, [hospitals]);

  const openRecord = async (recordId) => {
    setSelectedRecordLoading(true);
    setModalError("");

    try {
      const full = await getPatientRecord(recordId);
      setSelectedRecord({ ...full, severity: deriveSeverityFromRecord(full) });
      setStatusValue(full.status || "registered");
      setNotesValue(full.admin_notes || "");
    } catch (fetchError) {
      setModalError(fetchError?.message || "Failed to load record.");
    } finally {
      setSelectedRecordLoading(false);
    }
  };

  const closeModal = () => {
    setSelectedRecord(null);
    setModalError("");
  };

  const updateStatus = async () => {
    if (!selectedRecord) {
      return;
    }

    setUpdating(true);
    setModalError("");

    try {
      const updated = await patchStatus({
        recordId: selectedRecord.id,
        status: statusValue,
        adminNotes: notesValue,
      });

      setSelectedRecord({ ...updated, severity: deriveSeverityFromRecord(updated) });
    } catch (updateError) {
      setModalError(updateError?.message || "Failed to update status.");
    } finally {
      setUpdating(false);
    }
  };

  return (
    <section className="card relative">
      {toast ? (
        <div className="absolute right-4 top-4 z-20 rounded-[10px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 shadow-md">
          <div className="flex items-center gap-3">
            <span>{toast}</span>
            <button type="button" onClick={clearToast} className="text-xs">Dismiss</button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Patient records</p>
          <h2 className="mt-1 text-2xl font-bold text-slate-900">{hospitalName || "Hospital"} - Live registrations</h2>
          <p className="mt-2 text-sm text-slate-600">Permanent records with realtime registration updates.</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button className="btn-base btn-secondary" type="button" onClick={refresh}>Refresh</button>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm"><span className="font-semibold">Total:</span> {summary.total}</div>
        <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm"><span className="font-semibold">Registered:</span> {summary.registered}</div>
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm"><span className="font-semibold">En Route:</span> {summary.en_route}</div>
        <div className="rounded-md border border-green-200 bg-green-50 p-3 text-sm"><span className="font-semibold">Arrived:</span> {summary.arrived}</div>
        <div className="rounded-md border border-teal-200 bg-teal-50 p-3 text-sm"><span className="font-semibold">Admitted:</span> {summary.admitted}</div>
        <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm"><span className="font-semibold">Discharged:</span> {summary.discharged}</div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <select className="input-base" value={filters.status} onChange={(e) => setFilters((c) => ({ ...c, status: e.target.value }))}>
          <option value="">All statuses</option>
          <option value="registered">registered</option>
          <option value="en_route">en_route</option>
          <option value="arrived">arrived</option>
          <option value="admitted">admitted</option>
          <option value="discharged">discharged</option>
        </select>
        <input className="input-base" type="date" value={filters.date} onChange={(e) => setFilters((c) => ({ ...c, date: e.target.value }))} />
        <select className="input-base" value={filters.severity} onChange={(e) => setFilters((c) => ({ ...c, severity: e.target.value }))}>
          <option value="">All severity</option>
          <option value="P1">P1</option>
          <option value="P2">P2</option>
          <option value="P3">P3</option>
        </select>
      </div>

      {error ? <div className="mt-4 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div> : null}

      <div className="mt-5 grid gap-3">
        {loading ? <div className="text-sm text-slate-600">Loading patient records...</div> : null}
        {!loading && !records.length ? <div className="text-sm text-slate-600">No patient records found.</div> : null}

        {records.map((record) => {
          const severity = deriveSeverityFromRecord(record);
          return (
            <article key={record.id} className="rounded-[12px] border border-blue-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-slate-900">{record.registration_number}</div>
                  <div className="text-xs text-slate-500">{formatRecordTimestamp(record.registered_at)}</div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={severity} />
                  <StatusBadge status={record.status} />
                </div>
              </div>

              <div className="mt-3 grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
                <div><span className="font-semibold">Patient:</span> {record.patient_name}</div>
                <div><span className="font-semibold">Age/Blood:</span> {record.age} / {record.blood_group}</div>
                <div className="sm:col-span-2"><span className="font-semibold">Chief complaint:</span> {record.chief_complaint || "--"}</div>
              </div>

              <div className="mt-4">
                <button type="button" onClick={() => openRecord(record.id)} className="btn-base btn-secondary text-xs">
                  View Full Record
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {selectedRecord || selectedRecordLoading ? (
        <div className="fixed inset-0 z-[1400] flex items-center justify-center bg-slate-900/45 p-4">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-[14px] border border-blue-200 bg-white p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-2xl font-bold text-slate-900">{selectedRecord?.registration_number || "Loading..."}</h3>
                <p className="text-sm text-slate-600">{selectedRecord?.patient_name || ""}</p>
              </div>
              <button type="button" onClick={closeModal} className="rounded-md border border-slate-300 px-3 py-2 text-sm">Close</button>
            </div>

            {selectedRecordLoading ? <div className="mt-5 text-sm text-slate-600">Loading record...</div> : null}

            {selectedRecord ? (
              <>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-md border border-blue-200 bg-blue-50 p-4 text-sm text-slate-700">
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-blue-700">Patient information</h4>
                    <p><span className="font-semibold">Name:</span> {selectedRecord.patient_name}</p>
                    <p><span className="font-semibold">Age:</span> {selectedRecord.age}</p>
                    <p><span className="font-semibold">Gender:</span> {selectedRecord.gender}</p>
                    <p><span className="font-semibold">Blood Group:</span> {selectedRecord.blood_group}</p>
                    <p><span className="font-semibold">ICU Type:</span> {selectedRecord.icu_type || "General"}</p>
                    <p><span className="font-semibold">Aadhar Last4:</span> {selectedRecord.aadhar_last4 || "--"}</p>
                    <p><span className="font-semibold">Emergency Contact:</span> {selectedRecord.emergency_contact_name} ({selectedRecord.emergency_contact_phone})</p>
                  </div>

                  <div className="rounded-md border border-blue-200 bg-blue-50 p-4 text-sm text-slate-700">
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-blue-700">Medical information</h4>
                    <p><span className="font-semibold">Chief Complaint:</span> {selectedRecord.chief_complaint || "--"}</p>
                    <p><span className="font-semibold">Symptoms:</span> {(selectedRecord.symptoms || []).join(", ") || "--"}</p>
                    <p><span className="font-semibold">Allergies:</span> {(selectedRecord.allergies || []).join(", ") || "None"}</p>
                    <p><span className="font-semibold">History:</span> {(selectedRecord.medical_history || []).join(", ") || "None"}</p>
                  </div>

                  <div className="rounded-md border border-blue-200 bg-blue-50 p-4 text-sm text-slate-700 sm:col-span-2">
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-blue-700">Vitals</h4>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <p><span className="font-semibold">BP:</span> {selectedRecord.bp_systolic}/{selectedRecord.bp_diastolic}</p>
                      <p><span className="font-semibold">HR:</span> {selectedRecord.heart_rate}</p>
                      <p><span className="font-semibold">SpO2:</span> {selectedRecord.spo2}%</p>
                      <p><span className="font-semibold">Temp:</span> {selectedRecord.temperature}°C</p>
                      <p><span className="font-semibold">Glucose:</span> {selectedRecord.blood_glucose || "--"}</p>
                      <p><span className="font-semibold">GCS/Pain:</span> {selectedRecord.gcs} / {selectedRecord.pain_scale}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-5 rounded-md border border-slate-200 p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-700">Status update</h4>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <select className="input-base" value={statusValue} onChange={(e) => setStatusValue(e.target.value)}>
                      <option value="registered">registered</option>
                      <option value="en_route">en_route</option>
                      <option value="arrived">arrived</option>
                      <option value="admitted">admitted</option>
                      <option value="discharged">discharged</option>
                    </select>
                    <button type="button" onClick={updateStatus} disabled={updating} className="btn-base btn-primary justify-center">
                      {updating ? "Updating..." : "Update Status"}
                    </button>
                  </div>
                  <textarea className="input-base mt-3 min-h-[90px]" value={notesValue} onChange={(e) => setNotesValue(e.target.value)} placeholder="Admin notes" />
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await generatePatientRecordPdf({
                          record: selectedRecord,
                          registrationResponse: {
                            record_id: selectedRecord.id,
                            registration_number: selectedRecord.registration_number,
                            icu_type: selectedRecord.icu_type,
                            hospital_name:
                              hospitalLookup.get(selectedRecord.hospital_id)?.name || hospitalName || "Hospital",
                            hospital_address: hospitalLookup.get(selectedRecord.hospital_id)?.address || "",
                            bed_number: "Assigned by reservation",
                            registered_at: selectedRecord.registered_at,
                          },
                          reservationDetails: {
                            hospitalName:
                              hospitalLookup.get(selectedRecord.hospital_id)?.name || hospitalName || "Hospital",
                            hospitalAddress: hospitalLookup.get(selectedRecord.hospital_id)?.address || "",
                            bedNumber: "Assigned by reservation",
                            reservationCreatedAt: selectedRecord.registered_at,
                            icuType: selectedRecord.icu_type,
                            estimatedArrival: "--",
                          },
                        });
                      } catch (pdfError) {
                        setModalError(pdfError?.message || "Failed to generate PDF. Please try again.");
                      }
                    }}
                    className="btn-base btn-secondary"
                  >
                    Download PDF
                  </button>
                </div>

                <div className="mt-4 rounded-md border border-blue-200 bg-blue-50 p-4 text-sm text-slate-700">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-blue-700">Timeline</h4>
                  <p className="mt-2">Registered at {formatRecordTimestamp(selectedRecord.registered_at)}</p>
                  <p>Arrived at {formatRecordTimestamp(selectedRecord.arrived_at)}</p>
                  <p>Discharged at {formatRecordTimestamp(selectedRecord.discharged_at)}</p>
                </div>

                {modalError ? <div className="mt-4 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{modalError}</div> : null}
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
