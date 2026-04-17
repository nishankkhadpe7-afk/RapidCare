import { useCallback, useEffect, useMemo, useState } from "react";
import { mockHospitals } from "../data/mockHospitals";
import { getConfidenceState } from "../utils/hospitalStatus";
import { getHospitals as getHospitalsRequest } from "../api/rapidcareApi";

const freshnessOffsets = {
  h1: 18_000,
  h2: 84_000,
  h3: 365_000,
  h4: 28_000,
  h5: 148_000,
  h6: 46_000,
  h7: 332_000,
  h8: 58_000,
};

const REFRESH_STORAGE_KEY = "rapidcare:hospital-feed-refresh";

function normalizeHospital(hospital, index) {
  const fallbackHospital = mockHospitals[index % mockHospitals.length];
  const updatedAt = hospital.updatedAt ?? new Date(Date.now() - (freshnessOffsets[hospital.id] ?? 45_000)).toISOString();

  return {
    id: String(hospital.id ?? `hospital-${index + 1}`),
    name: hospital.name ?? `Hospital ${index + 1}`,
    beds: Number.isFinite(Number(hospital.beds)) ? Number(hospital.beds) : 0,
    type: hospital.type ?? "General",
    lat: Number(hospital.lat) || fallbackHospital.lat,
    lng: Number(hospital.lng) || fallbackHospital.lng,
    updatedAt,
  };
}

function createBackendSnapshot(hospitalRows) {
  return hospitalRows.map((hospital, index) =>
    normalizeHospital(
      {
        id: hospital.id,
        name: hospital.name,
        beds: hospital.available_beds,
        type: hospital.specialization,
        lat: hospital.lat,
        lng: hospital.lng,
        updatedAt: hospital.updated_at,
      },
      index
    )
  );
}

function formatUpdatedTime(date) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

export function useHospitalFeed() {
  const [hospitals, setHospitals] = useState(mockHospitals.map(normalizeHospital));
  const [connectionState, setConnectionState] = useState("connecting");
  const [lastUpdatedAt, setLastUpdatedAt] = useState(new Date());
  const [refreshToken, setRefreshToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadSnapshot() {
      try {
        const response = await getHospitalsRequest();
        const backendHospitals = response?.hospitals ?? [];

        if (!cancelled) {
          setHospitals(createBackendSnapshot(backendHospitals));
          setConnectionState("live");
          setLastUpdatedAt(new Date());
        }
      } catch (error) {
        console.warn("[useHospitalFeed] Failed to fetch hospitals, falling back to mock mode:", error?.message);
        if (!cancelled) {
          setConnectionState("mock mode");

          const now = Date.now();
          setHospitals((currentHospitals) =>
            currentHospitals.map((hospital, index) => {
              const offset = Math.floor(Math.random() * 3) - 1;
              const freshnessBias = (freshnessOffsets[hospital.id] ?? 30_000) + ((now / 1000 + index * 17) % 24) * 1000;

              return normalizeHospital(
                {
                  ...hospital,
                  beds: Math.max(0, hospital.beds + offset),
                  updatedAt: new Date(now - freshnessBias).toISOString(),
                },
                index
              );
            })
          );
          setLastUpdatedAt(new Date());
        }
      }
    }

    loadSnapshot();
    const intervalId = window.setInterval(loadSnapshot, 12000);

    const handleStorageEvent = (event) => {
      if (event.key === REFRESH_STORAGE_KEY) {
        setRefreshToken((current) => current + 1);
      }
    };

    window.addEventListener("storage", handleStorageEvent);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener("storage", handleStorageEvent);
    };
  }, [refreshToken]);

  const refreshHospitals = useCallback(() => {
    setRefreshToken((current) => current + 1);
    try {
      window.localStorage.setItem(REFRESH_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage failures in restricted environments.
    }
  }, []);

  return useMemo(() => {
    const freshestHospital = hospitals.reduce((latest, hospital) => {
      if (!latest) {
        return hospital;
      }

      return new Date(hospital.updatedAt).getTime() > new Date(latest.updatedAt).getTime() ? hospital : latest;
    }, null);

    return {
      hospitals,
      connectionState,
      lastUpdated: formatUpdatedTime(lastUpdatedAt),
      latestUpdateHealth: freshestHospital ? getConfidenceState(freshestHospital.updatedAt) : getConfidenceState(new Date().toISOString()),
      refreshHospitals,
    };
  }, [connectionState, hospitals, lastUpdatedAt]);
}
