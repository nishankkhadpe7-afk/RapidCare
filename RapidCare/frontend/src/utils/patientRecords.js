export const REGISTRATION_STATUS_META = {
  registered: { label: "Registered / Awaiting Arrival", badge: "bg-blue-100 text-blue-700 border-blue-200" },
  en_route: { label: "En Route", badge: "bg-amber-100 text-amber-700 border-amber-200" },
  arrived: { label: "Arrived", badge: "bg-green-100 text-green-700 border-green-200" },
  admitted: { label: "Admitted", badge: "bg-teal-100 text-teal-700 border-teal-200" },
  discharged: { label: "Discharged", badge: "bg-slate-200 text-slate-700 border-slate-300" },
};

export function deriveSeverityFromRecord(record) {
  if (record?.severity) {
    return String(record.severity).toUpperCase();
  }

  const spo2 = Number(record?.spo2 ?? 0);
  const gcs = Number(record?.gcs ?? 15);
  const bpSystolic = Number(record?.bp_systolic ?? 120);
  const heartRate = Number(record?.heart_rate ?? 80);
  const painScale = Number(record?.pain_scale ?? 0);
  const temperature = Number(record?.temperature ?? 36.8);

  if ((spo2 && spo2 <= 90) || gcs <= 8 || bpSystolic < 90 || heartRate > 130) {
    return "P1";
  }

  if ((spo2 && spo2 <= 94) || gcs <= 12 || painScale >= 7 || temperature >= 39) {
    return "P2";
  }

  return "P3";
}

export function formatRecordTimestamp(value) {
  if (!value) {
    return "--";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "--";
  }

  return date.toLocaleString();
}

export function normalizeMedicationRows(medications) {
  if (!Array.isArray(medications)) {
    return [];
  }

  return medications
    .map((row) => ({
      name: String(row?.name ?? "").trim(),
      dosage: String(row?.dosage ?? "").trim(),
    }))
    .filter((row) => row.name || row.dosage);
}

export function getConflictWarnings(allergies, medications) {
  const allergySet = new Set((allergies || []).map((item) => String(item).toLowerCase()));
  const conflicts = [];

  normalizeMedicationRows(medications).forEach((medication) => {
    const key = medication.name.toLowerCase();
    if (allergySet.has(key)) {
      conflicts.push(`Medication ${medication.name} matches a listed allergy.`);
    }
  });

  return conflicts;
}
