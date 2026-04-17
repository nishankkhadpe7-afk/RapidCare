import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getHospitalPatientRecords,
  getPatientRecord,
  updatePatientRecordStatus,
} from "../api/rapidcareApi";
import { supabase } from "../lib/supabase";
import { deriveSeverityFromRecord } from "../utils/patientRecords";

export function usePatientRecords(hospitalId) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);

  const [filters, setFilters] = useState({
    status: "",
    date: "",
    severity: "",
  });

  const loadRecords = useCallback(async () => {
    if (!hospitalId) {
      setRecords([]);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await getHospitalPatientRecords(hospitalId, filters);
      const normalized = (response.records || []).map((record) => ({
        ...record,
        severity: deriveSeverityFromRecord(record),
      }));
      setRecords(normalized);
    } catch (fetchError) {
      setError(fetchError?.message || "Failed to load patient records");
    } finally {
      setLoading(false);
    }
  }, [filters, hospitalId]);

  const refreshRecord = useCallback(async (recordId) => {
    if (!recordId) {
      return;
    }

    try {
      const record = await getPatientRecord(recordId);
      setRecords((current) => {
        const exists = current.some((item) => item.id === record.id);
        if (!exists) {
          return [{ ...record, severity: deriveSeverityFromRecord(record) }, ...current];
        }

        return current.map((item) =>
          item.id === record.id ? { ...record, severity: deriveSeverityFromRecord(record) } : item
        );
      });
    } catch {
      // Keep current list as-is on transient refresh failures.
    }
  }, []);

  const patchStatus = useCallback(async ({ recordId, status, adminNotes }) => {
    const updated = await updatePatientRecordStatus(
      recordId,
      {
        status,
        admin_notes: adminNotes,
      },
      "admin"
    );

    setRecords((current) =>
      current.map((record) =>
        record.id === recordId ? { ...updated, severity: deriveSeverityFromRecord(updated) } : record
      )
    );

    return updated;
  }, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    if (!hospitalId || !supabase) {
      return undefined;
    }

    const channel = supabase
      .channel(`patient_records_${hospitalId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "patient_records",
          filter: `hospital_id=eq.${hospitalId}`,
        },
        async (payload) => {
          if (payload.eventType === "INSERT") {
            const fresh = {
              ...(payload.new || {}),
              severity: deriveSeverityFromRecord(payload.new || {}),
            };
            setRecords((current) => [fresh, ...current.filter((item) => item.id !== fresh.id)]);
            setToast(`New patient registered - ${fresh.registration_number}`);
            return;
          }

          if (payload.eventType === "UPDATE") {
            await refreshRecord(payload.new?.id);
            return;
          }

          if (payload.eventType === "DELETE") {
            setRecords((current) => current.filter((record) => record.id !== payload.old?.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [hospitalId, refreshRecord]);

  useEffect(() => {
    if (!toast) {
      return undefined;
    }

    const timeout = window.setTimeout(() => {
      setToast(null);
    }, 4500);

    return () => window.clearTimeout(timeout);
  }, [toast]);

  const summary = useMemo(() => {
    return records.reduce(
      (accumulator, record) => {
        accumulator.total += 1;
        accumulator[record.status] = (accumulator[record.status] || 0) + 1;
        return accumulator;
      },
      { total: 0, registered: 0, en_route: 0, arrived: 0, admitted: 0, discharged: 0 }
    );
  }, [records]);

  return {
    records,
    loading,
    error,
    filters,
    setFilters,
    toast,
    clearToast: () => setToast(null),
    refresh: loadRecords,
    patchStatus,
    summary,
  };
}
