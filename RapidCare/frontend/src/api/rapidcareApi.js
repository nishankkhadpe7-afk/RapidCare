import axios from "axios";
import { apiBaseUrl } from "../lib/runtimeConfig";

const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 10000,
});

/**
 * Handles API errors and provides meaningful error messages
 */
function handleApiError(error) {
  if (error.response) {
    // Server responded with error status
    throw new Error(error.response.data?.detail || `API Error: ${error.response.status}`);
  }
  if (error.request) {
    // Request made but no response
    throw new Error("No response from server. Check your connection.");
  }
  // Something else happened
  throw error;
}

export async function searchHospitals(payload) {
  try {
    const response = await apiClient.post("/search-hospitals", payload);
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
}

export async function getHospitals() {
  try {
    const response = await apiClient.get("/hospitals");
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
}

export async function reserveBed(payload) {
  try {
    const response = await apiClient.post("/reserve-bed", payload);
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
}

export async function recommendHospitalsML(payload) {
  try {
    const response = await apiClient.post("/ml/recommend", payload, { timeout: 15000 });
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
}

export async function assignAmbulance(payload) {
  try {
    const response = await apiClient.post("/assign-ambulance", payload);
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
}

export async function confirmReservation(payload) {
  try {
    const response = await apiClient.post("/confirm-reservation", payload);
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
}

export async function getAmbulances() {
  try {
    const response = await axios.get("/ambulances", { timeout: 10000 });
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
}

export async function createPatientRecord(payload) {
  try {
    const response = await axios.post("/records/create", payload, { timeout: 15000 });
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
}

export async function getPatientRecord(recordId) {
  try {
    const response = await axios.get(`/records/${recordId}`, { timeout: 10000 });
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
}

export async function updatePatientRecordStatus(recordId, payload, userRole = "admin") {
  try {
    const response = await axios.patch(`/records/${recordId}/status`, payload, {
      timeout: 10000,
      headers: {
        "x-user-role": userRole,
      },
    });
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
}

export async function getHospitalPatientRecords(hospitalId, filters = {}) {
  try {
    const response = await axios.get(`/records/hospital/${hospitalId}`, {
      timeout: 12000,
      params: {
        status: filters.status || undefined,
        date: filters.date || undefined,
        severity: filters.severity || undefined,
      },
    });
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
}

export async function dispatchAmbulance(ambulanceId, payload) {
  try {
    const response = await axios.post(`/ambulances/${ambulanceId}/dispatch`, payload, { timeout: 10000 });
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
}

export function getAmbulanceWebSocketUrl() {
  const isAbsolute = /^https?:\/\//i.test(apiBaseUrl);
  if (isAbsolute) {
    const url = new URL(apiBaseUrl);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.pathname = "/ws/ambulances";
    url.search = "";
    return url.toString();
  }

  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const host = window.location.host;
  return `${protocol}//${host}/ws/ambulances`;
}
