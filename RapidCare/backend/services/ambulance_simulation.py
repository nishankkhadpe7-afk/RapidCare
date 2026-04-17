import asyncio
import math
import random
from datetime import UTC, datetime
from typing import Any

from fastapi import HTTPException, WebSocket

SIMULATION_INTERVAL_SECONDS = 2
PUNE_CENTER = (18.5204, 73.8567)

BASE_LOCATIONS = [
    {"lat": 18.5310, "lng": 73.8440},
    {"lat": 18.5425, "lng": 73.8260},
    {"lat": 18.5142, "lng": 73.8078},
    {"lat": 18.5015, "lng": 73.8244},
    {"lat": 18.4956, "lng": 73.8611},
    {"lat": 18.5078, "lng": 73.8865},
    {"lat": 18.5203, "lng": 73.9063},
    {"lat": 18.5412, "lng": 73.8884},
    {"lat": 18.5520, "lng": 73.8672},
    {"lat": 18.5368, "lng": 73.8551},
]

HOSPITAL_HUBS = [
    {"name": "Sassoon General Hospital", "lat": 18.5288, "lng": 73.8747},
    {"name": "Jehangir Hospital", "lat": 18.5314, "lng": 73.8782},
    {"name": "Ruby Hall Clinic", "lat": 18.5362, "lng": 73.8790},
    {"name": "Deenanath Mangeshkar Hospital", "lat": 18.5022, "lng": 73.8419},
    {"name": "KEM Hospital Pune", "lat": 18.5055, "lng": 73.8649},
    {"name": "Poona Hospital", "lat": 18.5138, "lng": 73.8472},
]


class AmbulanceSimulationService:
    def __init__(self) -> None:
        self._random = random.Random(42)
        self._lock = asyncio.Lock()
        self._clients: set[WebSocket] = set()
        self._task: asyncio.Task | None = None
        self._running = False
        self._ambulances: dict[str, dict[str, Any]] = {}
        self._init_ambulances()

    def _init_ambulances(self) -> None:
        for index, base in enumerate(BASE_LOCATIONS, start=1):
            ambulance_id = f"AMB-{index:02d}"
            speed = self._random.uniform(36, 52)
            self._ambulances[ambulance_id] = {
                "id": ambulance_id,
                "lat": base["lat"],
                "lng": base["lng"],
                "status": "available",
                "speed": round(speed, 1),
                "assigned_hospital": None,
                "destination": None,
                "eta_minutes": None,
                "base": base,
                "mission_phase": "idle",
                "passenger_onboard": False,
                "patient_location": None,
                "hospital": None,
                "path": [],
                "path_index": 0,
                "updated_at": datetime.now(UTC).isoformat(),
            }

    async def start(self) -> None:
        if self._running:
            return
        self._running = True
        self._task = asyncio.create_task(self._run_loop(), name="ambulance-simulation-loop")

    async def stop(self) -> None:
        self._running = False
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None

    async def get_all_ambulances(self) -> list[dict[str, Any]]:
        async with self._lock:
            return [self._public_snapshot(amb) for amb in self._ambulances.values()]

    async def dispatch(self, ambulance_id: str, lat: float, lng: float) -> dict[str, Any]:
        async with self._lock:
            target = self._select_ambulance_for_dispatch(ambulance_id, lat, lng)
            hospital = self._pick_hospital(lat, lng)
            target["status"] = "dispatched"
            target["mission_phase"] = "to_patient"
            target["passenger_onboard"] = False
            target["patient_location"] = {"lat": lat, "lng": lng}
            target["hospital"] = hospital
            target["assigned_hospital"] = hospital["name"]
            target["destination"] = {"lat": lat, "lng": lng}
            target["path"] = self._build_route(
                (target["lat"], target["lng"]),
                (lat, lng),
                complexity=2,
            )
            target["path_index"] = 0
            target["eta_minutes"] = self._estimate_route_eta_minutes(target)
            target["updated_at"] = datetime.now(UTC).isoformat()
            snapshot = self._public_snapshot(target)

        await self._broadcast_all()
        return snapshot

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self._clients.add(websocket)
        await websocket.send_json(
            {
                "type": "ambulance_update",
                "timestamp": datetime.now(UTC).isoformat(),
                "ambulances": await self.get_all_ambulances(),
            }
        )

    async def disconnect(self, websocket: WebSocket) -> None:
        self._clients.discard(websocket)

    def _select_ambulance_for_dispatch(self, ambulance_id: str, lat: float, lng: float) -> dict[str, Any]:
        available = [amb for amb in self._ambulances.values() if amb["status"] == "available"]
        if not available:
            raise HTTPException(status_code=409, detail="No available ambulances right now.")

        if ambulance_id == "nearest":
            return min(
                available,
                key=lambda amb: self._haversine_km(amb["lat"], amb["lng"], lat, lng),
            )

        ambulance = self._ambulances.get(ambulance_id)
        if not ambulance:
            raise HTTPException(status_code=404, detail=f"Ambulance {ambulance_id} not found.")
        if ambulance["status"] != "available":
            raise HTTPException(status_code=409, detail=f"Ambulance {ambulance_id} is not available.")
        return ambulance

    def _pick_hospital(self, lat: float, lng: float) -> dict[str, Any]:
        return min(
            HOSPITAL_HUBS,
            key=lambda hub: self._haversine_km(lat, lng, hub["lat"], hub["lng"]),
        )

    async def _run_loop(self) -> None:
        while self._running:
            async with self._lock:
                for ambulance in self._ambulances.values():
                    self._step_ambulance(ambulance)
            await self._broadcast_all()
            await asyncio.sleep(SIMULATION_INTERVAL_SECONDS)

    def _step_ambulance(self, ambulance: dict[str, Any]) -> None:
        if not ambulance["path"] or ambulance["path_index"] >= len(ambulance["path"]):
            return

        step_distance_km = (ambulance["speed"] * SIMULATION_INTERVAL_SECONDS) / 3600
        remaining_step = step_distance_km

        while remaining_step > 0 and ambulance["path_index"] < len(ambulance["path"]):
            waypoint = ambulance["path"][ambulance["path_index"]]
            segment_km = self._haversine_km(ambulance["lat"], ambulance["lng"], waypoint[0], waypoint[1])

            if segment_km <= 0.003:
                ambulance["lat"], ambulance["lng"] = waypoint
                ambulance["path_index"] += 1
                continue

            if segment_km <= remaining_step:
                ambulance["lat"], ambulance["lng"] = waypoint
                ambulance["path_index"] += 1
                remaining_step -= segment_km
                continue

            ratio = remaining_step / segment_km
            ambulance["lat"] = ambulance["lat"] + (waypoint[0] - ambulance["lat"]) * ratio
            ambulance["lng"] = ambulance["lng"] + (waypoint[1] - ambulance["lng"]) * ratio
            remaining_step = 0

        if ambulance["path_index"] >= len(ambulance["path"]):
            self._advance_mission(ambulance)
        else:
            ambulance["eta_minutes"] = self._estimate_route_eta_minutes(ambulance)
            ambulance["updated_at"] = datetime.now(UTC).isoformat()

    def _advance_mission(self, ambulance: dict[str, Any]) -> None:
        phase = ambulance["mission_phase"]

        if phase == "to_patient":
            hospital = ambulance["hospital"]
            if not hospital:
                self._reset_to_base(ambulance)
                return

            ambulance["passenger_onboard"] = True
            ambulance["mission_phase"] = "to_hospital"
            ambulance["status"] = "dispatched"
            ambulance["destination"] = {"lat": hospital["lat"], "lng": hospital["lng"]}
            ambulance["path"] = self._build_route(
                (ambulance["lat"], ambulance["lng"]),
                (hospital["lat"], hospital["lng"]),
                complexity=2,
            )
            ambulance["path_index"] = 0
            ambulance["eta_minutes"] = self._estimate_route_eta_minutes(ambulance)
            ambulance["updated_at"] = datetime.now(UTC).isoformat()
            return

        if phase == "to_hospital":
            base = ambulance["base"]
            ambulance["passenger_onboard"] = False
            ambulance["mission_phase"] = "returning"
            ambulance["status"] = "returning"
            ambulance["destination"] = {"lat": base["lat"], "lng": base["lng"]}
            ambulance["path"] = self._build_route(
                (ambulance["lat"], ambulance["lng"]),
                (base["lat"], base["lng"]),
                complexity=1,
            )
            ambulance["path_index"] = 0
            ambulance["eta_minutes"] = self._estimate_route_eta_minutes(ambulance)
            ambulance["updated_at"] = datetime.now(UTC).isoformat()
            return

        self._reset_to_base(ambulance)

    def _reset_to_base(self, ambulance: dict[str, Any]) -> None:
        ambulance["status"] = "available"
        ambulance["mission_phase"] = "idle"
        ambulance["passenger_onboard"] = False
        ambulance["assigned_hospital"] = None
        ambulance["destination"] = None
        ambulance["eta_minutes"] = None
        ambulance["patient_location"] = None
        ambulance["hospital"] = None
        ambulance["path"] = []
        ambulance["path_index"] = 0
        ambulance["updated_at"] = datetime.now(UTC).isoformat()

    async def _broadcast_all(self) -> None:
        if not self._clients:
            return

        payload = {
            "type": "ambulance_update",
            "timestamp": datetime.now(UTC).isoformat(),
            "ambulances": await self.get_all_ambulances(),
        }
        stale: list[WebSocket] = []

        for client in self._clients:
            try:
                await client.send_json(payload)
            except Exception:
                stale.append(client)

        for client in stale:
            self._clients.discard(client)

    def _public_snapshot(self, ambulance: dict[str, Any]) -> dict[str, Any]:
        return {
            "id": ambulance["id"],
            "lat": round(float(ambulance["lat"]), 6),
            "lng": round(float(ambulance["lng"]), 6),
            "status": ambulance["status"],
            "speed": ambulance["speed"],
            "assigned_hospital": ambulance["assigned_hospital"],
            "destination": ambulance["destination"],
            "eta_minutes": ambulance["eta_minutes"],
            "mission_phase": ambulance["mission_phase"],
            "passenger_onboard": ambulance["passenger_onboard"],
            "updated_at": ambulance["updated_at"],
        }

    def _estimate_route_eta_minutes(self, ambulance: dict[str, Any]) -> int | None:
        path = ambulance["path"]
        if not path or ambulance["path_index"] >= len(path):
            return None

        distance = 0.0
        cur_lat = ambulance["lat"]
        cur_lng = ambulance["lng"]
        for point in path[ambulance["path_index"] :]:
            distance += self._haversine_km(cur_lat, cur_lng, point[0], point[1])
            cur_lat, cur_lng = point

        speed = max(20.0, float(ambulance["speed"]))
        eta_hours = distance / speed
        eta_minutes = max(1, int(round(eta_hours * 60)))
        return eta_minutes

    def _build_route(self, start: tuple[float, float], end: tuple[float, float], complexity: int = 2) -> list[tuple[float, float]]:
        start_lat, start_lng = start
        end_lat, end_lng = end
        points: list[tuple[float, float]] = []

        for idx in range(1, complexity + 1):
            t = idx / (complexity + 1)
            base_lat = start_lat + (end_lat - start_lat) * t
            base_lng = start_lng + (end_lng - start_lng) * t

            dx = end_lng - start_lng
            dy = end_lat - start_lat
            length = math.sqrt(dx * dx + dy * dy) or 1.0
            normal_lat = -dx / length
            normal_lng = dy / length

            offset = self._random.uniform(-0.0045, 0.0045)
            waypoint_lat = base_lat + normal_lat * offset
            waypoint_lng = base_lng + normal_lng * offset
            points.append((waypoint_lat, waypoint_lng))

        points.append((end_lat, end_lng))
        return points

    @staticmethod
    def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
        earth_radius_km = 6371.0
        d_lat = math.radians(lat2 - lat1)
        d_lng = math.radians(lng2 - lng1)
        a = (
            math.sin(d_lat / 2) ** 2
            + math.cos(math.radians(lat1))
            * math.cos(math.radians(lat2))
            * math.sin(d_lng / 2) ** 2
        )
        c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
        return earth_radius_km * c


_simulation_service = AmbulanceSimulationService()


def get_ambulance_simulation_service() -> AmbulanceSimulationService:
    return _simulation_service
