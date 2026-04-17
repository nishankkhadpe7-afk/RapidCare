from html import escape
from typing import Literal

from fastapi import APIRouter, Header, HTTPException, Query, Request
from pydantic import BaseModel, Field
from starlette.responses import HTMLResponse

from backend.services.records_service import (
    create_patient_record,
    get_hospital_records,
    get_record,
    update_record_status,
)

router = APIRouter(tags=["records"])


class MedicationInput(BaseModel):
    name: str
    dosage: str


class CreateRecordRequest(BaseModel):
    reservation_id: str
    hospital_id: str | None = None

    patient_name: str
    age: int = Field(ge=0, le=130)
    gender: str
    blood_group: str
    icu_type: Literal["General", "Cardiac", "Neuro", "Pediatric"] = "General"
    aadhar: str | None = None
    aadhar_last4: str | None = None
    emergency_contact_name: str
    emergency_contact_phone: str

    chief_complaint: str
    symptoms: list[str] = []
    allergies: list[str] = []
    medications: list[MedicationInput] = []
    medical_history: list[str] = []

    bp_systolic: int | None = None
    bp_diastolic: int | None = None
    heart_rate: int | None = None
    spo2: int | None = None
    temperature: float | None = None
    blood_glucose: int | None = None
    gcs: int | None = Field(default=None, ge=3, le=15)
    pain_scale: int | None = Field(default=None, ge=0, le=10)


class UpdateRecordStatusRequest(BaseModel):
    status: str
    admin_notes: str | None = None


@router.post("/records/create")
def create_record_route(payload: CreateRecordRequest):
    try:
        return create_patient_record(payload.model_dump())
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Unexpected record creation failure: {error}") from error


@router.get("/records/hospital/{hospital_id}")
def get_hospital_records_route(
    hospital_id: str,
    status: str | None = Query(default=None),
    date: str | None = Query(default=None),
    severity: str | None = Query(default=None),
):
    try:
        records = get_hospital_records(hospital_id=hospital_id, status=status, for_date=date, severity=severity)
        return {"records": records}
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Unexpected hospital records fetch failure: {error}") from error


@router.get("/records/{record_id}")
def get_record_route(record_id: str, request: Request):
    try:
                record = get_record(record_id)

                accepts_html = "text/html" in (request.headers.get("accept") or "")
                if accepts_html:
                        html = f"""
                        <!doctype html>
                        <html>
                            <head>
                                <meta charset=\"utf-8\" />
                                <meta name=\"viewport\" content=\"width=device-width,initial-scale=1\" />
                                <title>RapidCare Record {escape(str(record.get('registration_number') or ''))}</title>
                                <style>
                                    body {{ font-family: Arial, sans-serif; background:#f8fbff; color:#0f172a; margin:0; }}
                                    .wrap {{ max-width:900px; margin:32px auto; padding:0 16px; }}
                                    .card {{ background:#fff; border:1px solid #bfdbfe; border-radius:12px; padding:20px; margin-bottom:14px; }}
                                    h1 {{ margin:0 0 8px; font-size:26px; }}
                                    h2 {{ margin:0 0 10px; font-size:14px; letter-spacing:.08em; text-transform:uppercase; color:#1d4ed8; }}
                                    p {{ margin:6px 0; }}
                                </style>
                            </head>
                            <body>
                                <div class=\"wrap\">
                                    <div class=\"card\">
                                        <h2>RapidCare View-Only Record</h2>
                                        <h1>{escape(str(record.get('registration_number') or '--'))}</h1>
                                        <p><strong>Patient:</strong> {escape(str(record.get('patient_name') or '--'))}</p>
                                        <p><strong>Status:</strong> {escape(str(record.get('status') or '--'))}</p>
                                        <p><strong>Registered At:</strong> {escape(str(record.get('registered_at') or '--'))}</p>
                                    </div>
                                    <div class=\"card\">
                                        <h2>Clinical Snapshot</h2>
                                        <p><strong>Chief Complaint:</strong> {escape(str(record.get('chief_complaint') or '--'))}</p>
                                        <p><strong>Symptoms:</strong> {escape(', '.join(record.get('symptoms') or [])) or '--'}</p>
                                        <p><strong>Allergies:</strong> {escape(', '.join(record.get('allergies') or [])) or 'None'}</p>
                                        <p><strong>Vitals:</strong> BP {escape(str(record.get('bp_systolic') or '--'))}/{escape(str(record.get('bp_diastolic') or '--'))}, HR {escape(str(record.get('heart_rate') or '--'))}, SpO2 {escape(str(record.get('spo2') or '--'))}%</p>
                                    </div>
                                    <div class=\"card\">
                                        <p>This page is view-only. No edits are allowed from QR access.</p>
                                    </div>
                                </div>
                            </body>
                        </html>
                        """
                        return HTMLResponse(content=html)

                return record
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Unexpected record fetch failure: {error}") from error


@router.patch("/records/{record_id}/status")
def update_record_status_route(
    record_id: str,
    payload: UpdateRecordStatusRequest,
    x_user_role: str | None = Header(default=None),
):
    if (x_user_role or "").lower() != "admin":
        raise HTTPException(status_code=403, detail="Admin role required for status updates")

    try:
        return update_record_status(record_id=record_id, status=payload.status, admin_notes=payload.admin_notes)
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Unexpected status update failure: {error}") from error
