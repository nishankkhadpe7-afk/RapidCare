import asyncio

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from pydantic import BaseModel

from backend.services.ambulance_simulation import get_ambulance_simulation_service

router = APIRouter(tags=["ambulances"])


class DispatchRequest(BaseModel):
    lat: float
    lng: float


@router.get("/ambulances")
async def get_ambulances():
    simulation = get_ambulance_simulation_service()
    ambulances = await simulation.get_all_ambulances()
    return {"ambulances": ambulances}


@router.post("/ambulances/{ambulance_id}/dispatch")
async def dispatch_ambulance(ambulance_id: str, payload: DispatchRequest):
    simulation = get_ambulance_simulation_service()
    ambulance = await simulation.dispatch(ambulance_id=ambulance_id, lat=payload.lat, lng=payload.lng)
    return {"ambulance": ambulance}


@router.websocket("/ws/ambulances")
async def ambulances_ws(websocket: WebSocket):
    simulation = get_ambulance_simulation_service()
    await simulation.connect(websocket)
    try:
        while True:
            await asyncio.sleep(30)
    except WebSocketDisconnect:
        await simulation.disconnect(websocket)
