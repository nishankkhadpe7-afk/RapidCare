import { useEffect } from "react";
import {
  Circle,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  ZoomControl,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import HospitalMarker from "./HospitalMarker";
import { AMBULANCE_ORIGIN } from "../utils/triage";
import { getHospitalOperationalState } from "../utils/hospitalStatus";

const defaultCenter = [18.5204, 73.8567];

function createAmbulanceIcon(phase) {
  const phaseLabel = phase === "arriving" ? "Arriving" : phase === "en_route" ? "En route" : "Assigned";

  return L.divIcon({
    className: "",
    html: `
      <div class="ambulance-shell ${phase === "en_route" ? "ambulance-shell-active" : ""}">
        <div class="ambulance-dot"></div>
        <div class="ambulance-label">${phaseLabel}</div>
      </div>
    `,
    iconSize: [120, 42],
    iconAnchor: [60, 21],
  });
}

function createFleetAmbulanceIcon(status) {
  const toneClass =
    status === "dispatched"
      ? "fleet-ambulance-dispatched"
      : status === "returning"
        ? "fleet-ambulance-returning"
        : "fleet-ambulance-available";

  return L.divIcon({
    className: "",
    html: `
      <div class="fleet-ambulance ${toneClass}">
        <div class="fleet-ambulance-dot"></div>
      </div>
    `,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
}

function DispatchClickHandler({ dispatcherMode, onDispatchAtLocation }) {
  useMapEvents({
    click(event) {
      if (!dispatcherMode || !onDispatchAtLocation) {
        return;
      }
      onDispatchAtLocation(event.latlng);
    },
  });

  return null;
}

function FlyToHospital({ hospital }) {
  const map = useMap();

  useEffect(() => {
    if (!hospital) {
      return;
    }

    map.flyTo([hospital.lat, hospital.lng], Math.max(map.getZoom(), 12), {
      animate: true,
      duration: 1.2,
    });
  }, [map, hospital]);

  return null;
}

function FitHospitalsBounds({ hospitals, selectedHospital }) {
  const map = useMap();

  useEffect(() => {
    if (selectedHospital || hospitals.length === 0) {
      return;
    }

    const bounds = L.latLngBounds(hospitals.map((hospital) => [hospital.lat, hospital.lng]));
    map.fitBounds(bounds.pad(0.25), { animate: true, duration: 0.8 });
  }, [hospitals, map, selectedHospital]);

  return null;
}

function InvalidateMapSize() {
  const map = useMap();

  useEffect(() => {
    const refresh = () => {
      map.invalidateSize({ animate: false });
    };

    refresh();
    window.addEventListener("resize", refresh);

    return () => {
      window.removeEventListener("resize", refresh);
    };
  }, [map]);

  return null;
}

export default function MapView({
  hospitals,
  selectedHospitalId,
  reservation,
  ambulanceSnapshot,
  ambulances = [],
  dispatcherMode = false,
  onDispatchAtLocation,
  onSelectHospital,
}) {
  const selectedHospital = hospitals.find((hospital) => hospital.id === selectedHospitalId) || null;

  return (
    <MapContainer
      center={defaultCenter}
      zoom={11}
      zoomControl={false}
      className="rapidcare-map h-full w-full"
    >
      <ZoomControl position="bottomright" />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
      />

      <InvalidateMapSize />
      <DispatchClickHandler dispatcherMode={dispatcherMode} onDispatchAtLocation={onDispatchAtLocation} />
      <FitHospitalsBounds hospitals={hospitals} selectedHospital={selectedHospital} />
      <FlyToHospital hospital={selectedHospital} />

      {hospitals.map((hospital) => {
        const status = getHospitalOperationalState(hospital, reservation);
        return (
          <Circle
            key={`${hospital.id}-zone`}
            center={[hospital.lat, hospital.lng]}
            radius={status.key === "available" ? 1000 : status.key === "limited" ? 700 : status.key === "held" ? 920 : 460}
            pathOptions={{
              color: status.ring,
              fillColor: status.glow,
              fillOpacity: hospital.id === selectedHospitalId ? 0.3 : 0.14,
              weight: hospital.id === selectedHospitalId ? 2.5 : 1,
            }}
          />
        );
      })}

      {ambulanceSnapshot.active && selectedHospital ? (
        <>
          <Polyline
            positions={[
              [AMBULANCE_ORIGIN.lat, AMBULANCE_ORIGIN.lng],
              [selectedHospital.lat, selectedHospital.lng],
            ]}
            pathOptions={{
              color: "#22d3ee",
              weight: 3,
              opacity: 0.7,
              dashArray: "8 10",
            }}
          />
          <Marker
            position={[ambulanceSnapshot.position.lat, ambulanceSnapshot.position.lng]}
            icon={createAmbulanceIcon(ambulanceSnapshot.phase)}
          />
        </>
      ) : null}

      {ambulances.map((ambulance) => (
        <Marker
          key={ambulance.id}
          position={[ambulance.lat, ambulance.lng]}
          icon={createFleetAmbulanceIcon(ambulance.status)}
        >
          <Popup>
            <div className="space-y-1">
              <div className="font-semibold text-slate-900">{ambulance.id}</div>
              <div className="text-sm text-slate-700">Status: {ambulance.status}</div>
              <div className="text-sm text-slate-700">ETA: {ambulance.eta_minutes ?? "--"} min</div>
              <div className="text-sm text-slate-700">Hospital: {ambulance.assigned_hospital ?? "Unassigned"}</div>
            </div>
          </Popup>
        </Marker>
      ))}

      {hospitals.map((hospital) => (
        <HospitalMarker
          key={hospital.id}
          hospital={hospital}
          reservation={reservation}
          selected={hospital.id === selectedHospitalId}
          onSelect={() => onSelectHospital(hospital.id)}
        />
      ))}
    </MapContainer>
  );
}
