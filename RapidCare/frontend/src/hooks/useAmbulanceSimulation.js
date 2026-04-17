import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  dispatchAmbulance,
  getAmbulanceWebSocketUrl,
  getAmbulances,
} from "../api/rapidcareApi";

const ANIMATION_DURATION_MS = 1800;

function easeInOutQuad(value) {
  return value < 0.5 ? 2 * value * value : 1 - ((-2 * value + 2) ** 2) / 2;
}

function mapById(list) {
  const mapped = new Map();
  list.forEach((item) => mapped.set(item.id, item));
  return mapped;
}

export function useAmbulanceSimulation() {
  const [ambulances, setAmbulances] = useState([]);
  const [rawAmbulances, setRawAmbulances] = useState([]);
  const [dispatcherMode, setDispatcherMode] = useState(false);
  const [dispatching, setDispatching] = useState(false);
  const [lastDispatch, setLastDispatch] = useState(null);
  const [error, setError] = useState("");

  const animationFrameRef = useRef(null);
  const websocketRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const pollTimerRef = useRef(null);

  const animateAmbulancePositions = useCallback((targetAmbulances) => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }

    setAmbulances((currentAmbulances) => {
      const startMap = mapById(currentAmbulances);
      const endMap = mapById(targetAmbulances);
      const startTime = performance.now();

      const tick = (now) => {
        const progress = Math.min(1, (now - startTime) / ANIMATION_DURATION_MS);
        const eased = easeInOutQuad(progress);

        const nextAmbulances = targetAmbulances.map((target) => {
          const start = startMap.get(target.id) || target;
          return {
            ...target,
            lat: start.lat + (target.lat - start.lat) * eased,
            lng: start.lng + (target.lng - start.lng) * eased,
          };
        });

        setAmbulances(nextAmbulances);

        if (progress < 1) {
          animationFrameRef.current = requestAnimationFrame(tick);
        }
      };

      animationFrameRef.current = requestAnimationFrame(tick);
      return currentAmbulances.length ? currentAmbulances : targetAmbulances;
    });
  }, []);

  const fetchAmbulances = useCallback(async () => {
    try {
      const response = await getAmbulances();
      const list = response?.ambulances ?? [];
      setRawAmbulances(list);
      setError("");
    } catch (requestError) {
      setError(requestError?.message ?? "Failed to fetch ambulances.");
    }
  }, []);

  const dispatchNearest = useCallback(async (lat, lng) => {
    setDispatching(true);
    setError("");
    try {
      const response = await dispatchAmbulance("nearest", { lat, lng });
      const dispatched = response?.ambulance;
      if (dispatched) {
        setLastDispatch({
          at: new Date().toISOString(),
          ambulanceId: dispatched.id,
          etaMinutes: dispatched.eta_minutes,
          assignedHospital: dispatched.assigned_hospital,
        });
      }
    } catch (dispatchError) {
      setError(dispatchError?.message ?? "Dispatch failed.");
      throw dispatchError;
    } finally {
      setDispatching(false);
    }
  }, []);

  useEffect(() => {
    animateAmbulancePositions(rawAmbulances);
  }, [rawAmbulances, animateAmbulancePositions]);

  useEffect(() => {
    const connectWebSocket = () => {
      const ws = new WebSocket(getAmbulanceWebSocketUrl());
      websocketRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload?.type === "ambulance_update" && Array.isArray(payload.ambulances)) {
            setRawAmbulances(payload.ambulances);
            setError("");
          }
        } catch {
          // Ignore malformed payloads.
        }
      };

      ws.onerror = () => {
        setError("Ambulance live stream disconnected. Reconnecting...");
      };

      ws.onclose = () => {
        reconnectTimerRef.current = window.setTimeout(connectWebSocket, 2000);
      };
    };

    fetchAmbulances();
    connectWebSocket();

    // Fallback polling in case WS is blocked by infra.
    pollTimerRef.current = window.setInterval(fetchAmbulances, 10000);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
      }
      if (websocketRef.current) {
        websocketRef.current.close();
      }
    };
  }, [fetchAmbulances]);

  const totals = useMemo(() => {
    return ambulances.reduce(
      (acc, ambulance) => {
        acc[ambulance.status] = (acc[ambulance.status] ?? 0) + 1;
        return acc;
      },
      { available: 0, dispatched: 0, returning: 0 }
    );
  }, [ambulances]);

  return {
    ambulances,
    totals,
    dispatcherMode,
    setDispatcherMode,
    dispatching,
    dispatchNearest,
    lastDispatch,
    error,
    refreshAmbulances: fetchAmbulances,
  };
}
