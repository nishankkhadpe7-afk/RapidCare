from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from backend.services.emergency_service import (
    assign_ambulance,
    confirm_reservation,
    get_hospital_feed,
    reserve_bed,
    search_hospitals,
)

router = APIRouter(tags=["rapidcare"])


class SearchHospitalsRequest(BaseModel):
    lat: float
    lng: float
    emergency_type: str


class ReserveBedRequest(BaseModel):
    hospital_id: str
    hold_minutes: int | None = None


class AssignAmbulanceRequest(BaseModel):
    lat: float
    lng: float


class ConfirmReservationRequest(BaseModel):
    reservation_id: str


@router.get("/hospitals")
def hospital_feed_route():
    try:
        return {"hospitals": get_hospital_feed()}
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=503, detail=f"Supabase request failed: {error}") from error


@router.post("/search-hospitals")
def search_hospitals_route(payload: SearchHospitalsRequest):
    try:
        hospitals = search_hospitals(payload.lat, payload.lng, payload.emergency_type)
        return {"hospitals": hospitals}
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=503, detail=f"Supabase request failed: {error}") from error


@router.post("/reserve-bed")
def reserve_bed_route(payload: ReserveBedRequest):
    try:
        return reserve_bed(payload.hospital_id, payload.hold_minutes)
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=503, detail=f"Supabase request failed: {error}") from error


@router.post("/assign-ambulance")
def assign_ambulance_route(payload: AssignAmbulanceRequest):
    try:
        return assign_ambulance(payload.lat, payload.lng)
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=503, detail=f"Supabase request failed: {error}") from error


@router.post("/confirm-reservation")
def confirm_reservation_route(payload: ConfirmReservationRequest):
    try:
        return confirm_reservation(payload.reservation_id)
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=503, detail=f"Supabase request failed: {error}") from error
