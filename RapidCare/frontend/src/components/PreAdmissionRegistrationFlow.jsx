import { useMemo, useState } from "react";
import { createPatientRecord, getPatientRecord } from "../api/rapidcareApi";
import {
  downloadQrCodeForRecord,
  generatePatientRecordPdf,
} from "../utils/patientRecordPdf";
import { getConflictWarnings } from "../utils/patientRecords";

const BLOOD_GROUP_OPTIONS = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];
const GENDER_OPTIONS = ["Male", "Female", "Other"];
const ICU_TYPE_OPTIONS = ["General", "Cardiac", "Neuro", "Pediatric"];
const SYMPTOM_OPTIONS = [
  "Chest pain",
  "Breathlessness",
  "Fever",
  "Bleeding",
  "Unconsciousness",
  "Seizure",
  "Vomiting",
  "Severe headache",
  "Trauma",
  "Weakness",
];
const HISTORY_OPTIONS = ["Diabetes", "Hypertension", "Heart Disease", "Asthma", "Kidney Disease", "None"];

const GCS_LABELS = {
  3: "Deep coma",
  4: "Very severe",
  5: "Severe",
  6: "Severe",
  7: "Severe",
  8: "Critical",
  9: "Moderate",
  10: "Moderate",
  11: "Moderate",
  12: "Mild",
  13: "Mild",
  14: "Near normal",
  15: "Normal",
};

function painEmoji(value) {
  if (value <= 2) return "🙂";
  if (value <= 5) return "😐";
  if (value <= 8) return "😣";
  return "😭";
}

function StepBadge({ currentStep }) {
  const progress = (currentStep / 4) * 100;
  return (
    <div className="rounded-[12px] border border-[#bfdbfe] bg-[#eff6ff] p-3">
      <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-[0.2em] text-[#1d4ed8]">
        <span>Step {currentStep} of 4</span>
        <span>{Math.round(progress)}%</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#dbeafe]">
        <div className="h-full rounded-full bg-[#3b82f6] transition-all" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}

export default function PreAdmissionRegistrationFlow({
  reservation,
  activeHospital,
  initialChiefComplaint,
  onClose,
  onCompleted,
}) {
  const [step, setStep] = useState(1);
  const [tagInput, setTagInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [record, setRecord] = useState(null);

  const [form, setForm] = useState({
    patient_name: "",
    age: "",
    gender: "Male",
    blood_group: "O+",
    icu_type: "General",
    aadhar: "",
    emergency_contact_name: "",
    emergency_contact_phone: "",

    chief_complaint: initialChiefComplaint || "",
    symptoms: [],
    allergies: [],
    medications: [{ name: "", dosage: "" }],
    medical_history: [],

    bp_systolic: "",
    bp_diastolic: "",
    heart_rate: "",
    spo2: "",
    temperature: "",
    blood_glucose: "",
    gcs: "15",
    pain_scale: "3",
  });

  const conflicts = useMemo(
    () => getConflictWarnings(form.allergies, form.medications),
    [form.allergies, form.medications]
  );

  const canAdvance = useMemo(() => {
    if (step === 1) {
      return (
        form.patient_name.trim() &&
        form.age &&
        form.gender &&
        form.blood_group &&
        form.emergency_contact_name.trim() &&
        form.emergency_contact_phone.trim()
      );
    }

    if (step === 2) {
      return form.chief_complaint.trim().length > 2;
    }

    if (step === 3) {
      return form.bp_systolic && form.bp_diastolic && form.heart_rate && form.spo2 && form.temperature;
    }

    return true;
  }, [form, step]);

  const updateField = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
  };

  const updateMedication = (index, key, value) => {
    setForm((current) => ({
      ...current,
      medications: current.medications.map((medication, rowIndex) =>
        rowIndex === index ? { ...medication, [key]: value } : medication
      ),
    }));
  };

  const addMedication = () => {
    setForm((current) => ({
      ...current,
      medications: [...current.medications, { name: "", dosage: "" }],
    }));
  };

  const removeMedication = (index) => {
    setForm((current) => ({
      ...current,
      medications: current.medications.filter((_, rowIndex) => rowIndex !== index),
    }));
  };

  const addAllergyTag = () => {
    const value = tagInput.trim();
    if (!value) {
      return;
    }
    setForm((current) => ({
      ...current,
      allergies: current.allergies.includes(value) ? current.allergies : [...current.allergies, value],
    }));
    setTagInput("");
  };

  const removeAllergyTag = (item) => {
    setForm((current) => ({
      ...current,
      allergies: current.allergies.filter((tag) => tag !== item),
    }));
  };

  const toggleSymptom = (symptom) => {
    setForm((current) => ({
      ...current,
      symptoms: current.symptoms.includes(symptom)
        ? current.symptoms.filter((item) => item !== symptom)
        : [...current.symptoms, symptom],
    }));
  };

  const toggleHistory = (item) => {
    setForm((current) => {
      if (item === "None") {
        return { ...current, medical_history: current.medical_history.includes("None") ? [] : ["None"] };
      }

      const withoutNone = current.medical_history.filter((entry) => entry !== "None");
      const exists = withoutNone.includes(item);
      return {
        ...current,
        medical_history: exists ? withoutNone.filter((entry) => entry !== item) : [...withoutNone, item],
      };
    });
  };

  const payload = useMemo(() => {
    return {
      reservation_id: reservation?.reservationId,
      hospital_id: reservation?.hospitalId,
      patient_name: form.patient_name.trim(),
      age: Number(form.age),
      gender: form.gender,
      blood_group: form.blood_group,
      icu_type: form.icu_type,
      aadhar: form.aadhar,
      emergency_contact_name: form.emergency_contact_name.trim(),
      emergency_contact_phone: form.emergency_contact_phone.trim(),
      chief_complaint: form.chief_complaint.trim(),
      symptoms: form.symptoms,
      allergies: form.allergies,
      medications: form.medications.filter((row) => row.name.trim() || row.dosage.trim()),
      medical_history: form.medical_history,
      bp_systolic: Number(form.bp_systolic),
      bp_diastolic: Number(form.bp_diastolic),
      heart_rate: Number(form.heart_rate),
      spo2: Number(form.spo2),
      temperature: Number(form.temperature),
      blood_glucose: Number(form.blood_glucose) || null,
      gcs: Number(form.gcs),
      pain_scale: Number(form.pain_scale),
    };
  }, [form, reservation?.hospitalId, reservation?.reservationId]);

  const submit = async () => {
    setSubmitting(true);
    setError("");

    try {
      const response = await createPatientRecord(payload);
      const fullRecord = await getPatientRecord(response.record_id);

      await generatePatientRecordPdf({
        record: fullRecord,
        registrationResponse: response,
        reservationDetails: {
          hospitalName: activeHospital?.name,
          hospitalAddress: activeHospital?.address,
          bedNumber: response.bed_number,
          reservationCreatedAt: reservation?.createdAt,
          icuType: form.icu_type,
          estimatedArrival: activeHospital?.etaMinutes ? `${activeHospital.etaMinutes} minutes` : "--",
        },
      });

      setResult(response);
      setRecord(fullRecord);
      onCompleted?.({ response, record: fullRecord });
    } catch (submitError) {
      setError(submitError?.message || "Failed to complete registration.");
    } finally {
      setSubmitting(false);
    }
  };

  if (result && record) {
    return (
      <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-slate-900/45 p-4">
        <div className="w-full max-w-2xl rounded-[16px] border border-[#bfdbfe] bg-white p-6 shadow-[0_24px_80px_rgba(15,23,42,0.35)]">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#3b82f6]">Registration complete</h3>
          <h2 className="mt-2 text-3xl font-bold text-slate-900">{result.registration_number}</h2>
          <p className="mt-4 text-slate-700">{result.hospital_name} | Bed/Ward: {result.bed_number || "TBD"}</p>
          <p className="mt-2 text-slate-700">ICU Type: {result.icu_type || form.icu_type}</p>
          <p className="mt-2 text-slate-600">Your registration is complete. The hospital has been notified.</p>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() =>
                generatePatientRecordPdf({
                  record,
                  registrationResponse: result,
                  reservationDetails: {
                    hospitalName: activeHospital?.name,
                    hospitalAddress: activeHospital?.address,
                    bedNumber: result.bed_number,
                    reservationCreatedAt: reservation?.createdAt,
                    icuType: form.icu_type,
                    estimatedArrival: activeHospital?.etaMinutes ? `${activeHospital.etaMinutes} minutes` : "--",
                  },
                })
              }
              className="rounded-[10px] border border-[#3b82f6] bg-[#3b82f6] px-4 py-2 text-sm font-semibold text-white"
            >
              Download PDF
            </button>
            <button
              type="button"
              onClick={() => downloadQrCodeForRecord(result.record_id, result.registration_number)}
              className="rounded-[10px] border border-[#bfdbfe] bg-[#eff6ff] px-4 py-2 text-sm font-semibold text-[#1d4ed8]"
            >
              Save QR Code
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-[10px] border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[1300] overflow-y-auto bg-slate-900/45 p-4">
      <div className="mx-auto w-full max-w-4xl rounded-[16px] border border-[#bfdbfe] bg-white p-6 shadow-[0_24px_80px_rgba(15,23,42,0.35)]">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Pre-Admission Registration</h2>
            <p className="mt-1 text-sm text-slate-600">
              Complete this form to register with {activeHospital?.name || "your selected hospital"}.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-md border border-slate-300 px-3 py-2 text-sm">
            Close
          </button>
        </div>

        <StepBadge currentStep={step} />

        {step === 1 ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="space-y-2 sm:col-span-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">Full name</span>
              <input className="input-base" value={form.patient_name} onChange={(e) => updateField("patient_name", e.target.value)} />
            </label>
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">Age</span>
              <input type="number" className="input-base" value={form.age} onChange={(e) => updateField("age", e.target.value)} />
            </label>
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">Gender</span>
              <select className="input-base" value={form.gender} onChange={(e) => updateField("gender", e.target.value)}>
                {GENDER_OPTIONS.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </label>
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">Blood group</span>
              <select className="input-base" value={form.blood_group} onChange={(e) => updateField("blood_group", e.target.value)}>
                {BLOOD_GROUP_OPTIONS.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </label>
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">ICU type</span>
              <select className="input-base" value={form.icu_type} onChange={(e) => updateField("icu_type", e.target.value)}>
                {ICU_TYPE_OPTIONS.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </label>
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">Aadhar number</span>
              <input
                className="input-base"
                value={form.aadhar}
                onChange={(e) => updateField("aadhar", e.target.value.replace(/\D/g, "").slice(0, 12))}
                placeholder="Only last 4 digits will be stored"
              />
              <p className="text-xs text-slate-500">Stored as ending in ****{(form.aadhar || "").slice(-4)}</p>
            </label>
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">Emergency contact name</span>
              <input className="input-base" value={form.emergency_contact_name} onChange={(e) => updateField("emergency_contact_name", e.target.value)} />
            </label>
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">Emergency contact phone</span>
              <input className="input-base" value={form.emergency_contact_phone} onChange={(e) => updateField("emergency_contact_phone", e.target.value)} />
            </label>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="mt-5 space-y-4">
            <label className="space-y-2 block">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">Chief complaint</span>
              <textarea className="input-base min-h-[92px]" value={form.chief_complaint} onChange={(e) => updateField("chief_complaint", e.target.value)} />
            </label>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">Symptoms</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {SYMPTOM_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => toggleSymptom(option)}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                      form.symptoms.includes(option)
                        ? "border-blue-500 bg-blue-100 text-blue-700"
                        : "border-slate-300 bg-white text-slate-700"
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">Known allergies</p>
              <div className="mt-2 flex gap-2">
                <input
                  className="input-base"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addAllergyTag();
                    }
                  }}
                />
                <button type="button" onClick={addAllergyTag} className="btn-base btn-secondary">Add</button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {form.allergies.map((item) => (
                  <button key={item} type="button" onClick={() => removeAllergyTag(item)} className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs text-rose-700">
                    {item} ×
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">Current medications</p>
              <div className="mt-2 space-y-2">
                {form.medications.map((medication, index) => (
                  <div key={`${index}-${medication.name}`} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <input
                      className="input-base"
                      placeholder="Drug name"
                      value={medication.name}
                      onChange={(e) => updateMedication(index, "name", e.target.value)}
                    />
                    <input
                      className="input-base"
                      placeholder="Dosage"
                      value={medication.dosage}
                      onChange={(e) => updateMedication(index, "dosage", e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => removeMedication(index)}
                      className="rounded-md border border-slate-300 px-3 py-2 text-xs"
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <button type="button" onClick={addMedication} className="btn-base btn-secondary text-xs">+ Add medication row</button>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">Medical history</p>
              <div className="mt-2 flex flex-wrap gap-3">
                {HISTORY_OPTIONS.map((option) => (
                  <label key={option} className="inline-flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={form.medical_history.includes(option)}
                      onChange={() => toggleHistory(option)}
                    />
                    {option}
                  </label>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">BP systolic</span>
              <input type="number" className="input-base" value={form.bp_systolic} onChange={(e) => updateField("bp_systolic", e.target.value)} />
            </label>
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">BP diastolic</span>
              <input type="number" className="input-base" value={form.bp_diastolic} onChange={(e) => updateField("bp_diastolic", e.target.value)} />
            </label>
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">Heart rate (bpm)</span>
              <input type="number" className="input-base" value={form.heart_rate} onChange={(e) => updateField("heart_rate", e.target.value)} />
            </label>
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">SpO2 (%)</span>
              <input type="number" className="input-base" value={form.spo2} onChange={(e) => updateField("spo2", e.target.value)} />
            </label>
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">Temperature (°C)</span>
              <input type="number" step="0.1" className="input-base" value={form.temperature} onChange={(e) => updateField("temperature", e.target.value)} />
            </label>
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">Blood glucose (mg/dL)</span>
              <input type="number" className="input-base" value={form.blood_glucose} onChange={(e) => updateField("blood_glucose", e.target.value)} />
            </label>
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">GCS score</span>
              <select className="input-base" value={form.gcs} onChange={(e) => updateField("gcs", e.target.value)}>
                {Array.from({ length: 13 }).map((_, index) => {
                  const score = index + 3;
                  return (
                    <option key={score} value={score}>{score} - {GCS_LABELS[score]}</option>
                  );
                })}
              </select>
            </label>
            <label className="space-y-2 sm:col-span-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">Pain scale</span>
              <input
                type="range"
                min="0"
                max="10"
                value={form.pain_scale}
                onChange={(e) => updateField("pain_scale", e.target.value)}
                className="w-full"
              />
              <div className="flex items-center justify-between text-sm text-slate-600">
                <span>0</span>
                <span className="font-semibold">{form.pain_scale}/10 {painEmoji(Number(form.pain_scale))}</span>
                <span>10</span>
              </div>
            </label>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-[12px] border border-blue-200 bg-blue-50 p-4">
              <h4 className="text-sm font-semibold uppercase tracking-wide text-blue-700">Review summary</h4>
              <div className="mt-3 grid gap-3 text-sm text-slate-700 sm:grid-cols-2">
                <div><span className="font-semibold">Name:</span> {form.patient_name}</div>
                <div><span className="font-semibold">Age/Gender:</span> {form.age} / {form.gender}</div>
                <div><span className="font-semibold">Blood group:</span> {form.blood_group}</div>
                <div><span className="font-semibold">ICU type:</span> {form.icu_type}</div>
                <div><span className="font-semibold">Aadhar:</span> ****{(form.aadhar || "").slice(-4)}</div>
                <div><span className="font-semibold">Complaint:</span> {form.chief_complaint}</div>
                <div><span className="font-semibold">Symptoms:</span> {form.symptoms.join(", ") || "--"}</div>
                <div><span className="font-semibold">Allergies:</span> {form.allergies.join(", ") || "None"}</div>
                <div><span className="font-semibold">Medical history:</span> {form.medical_history.join(", ") || "None"}</div>
                <div><span className="font-semibold">Vitals:</span> BP {form.bp_systolic}/{form.bp_diastolic}, HR {form.heart_rate}, SpO2 {form.spo2}%</div>
                <div><span className="font-semibold">Temp/GCS/Pain:</span> {form.temperature}°C, GCS {form.gcs}, Pain {form.pain_scale}</div>
              </div>
            </div>

            {conflicts.length ? (
              <div className="rounded-[12px] border border-amber-300 bg-amber-50 p-4 text-amber-800">
                <p className="text-sm font-semibold">Potential conflict warnings</p>
                <ul className="mt-2 list-disc pl-5 text-sm">
                  {conflicts.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <div className="mt-4 rounded-[10px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
        ) : null}

        <div className="mt-6 flex items-center justify-between">
          <button
            type="button"
            disabled={step === 1 || submitting}
            onClick={() => setStep((current) => Math.max(1, current - 1))}
            className="rounded-[10px] border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"
          >
            Back
          </button>

          {step < 4 ? (
            <button
              type="button"
              disabled={!canAdvance || submitting}
              onClick={() => setStep((current) => Math.min(4, current + 1))}
              className="rounded-[10px] border border-[#3b82f6] bg-[#3b82f6] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={submit}
              className="rounded-[10px] border border-[#16a34a] bg-[#16a34a] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {submitting ? "Registering..." : "Confirm & Register"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
