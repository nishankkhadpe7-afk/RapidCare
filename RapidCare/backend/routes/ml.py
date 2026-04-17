from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from backend.services.ml_service import get_ml_intelligence_service

router = APIRouter(prefix="/ml", tags=["ml"])


class PatientLocationInput(BaseModel):
    lat: float
    lng: float


class MlRecommendRequest(BaseModel):
    patient_location: PatientLocationInput
    symptoms: str = Field(min_length=2)
    required_specialty: str | None = None


@router.post("/recommend")
def ml_recommend_route(payload: MlRecommendRequest):
    try:
        service = get_ml_intelligence_service()
        recommendation = service.recommend(
            patient_location=payload.patient_location.model_dump(),
            symptoms=payload.symptoms,
            required_specialty=payload.required_specialty,
        )
        return {
            "severity": {
                "label": recommendation.severity_label,
                "confidence": round(recommendation.severity_confidence * 100, 1),
            },
            "required_specialty": recommendation.required_specialty,
            "inferred_specialty": recommendation.inferred_specialty,
            "hospitals": recommendation.hospitals,
        }
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"ML recommendation failed: {error}") from error