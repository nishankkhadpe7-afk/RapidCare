import random
import string
from datetime import UTC, date, datetime
from typing import Any

from fastapi import HTTPException

from backend.services.supabase_service import get_supabase_client


def _pick(record: dict[str, Any], *keys: str, default=None):
    for key in keys:
        value = record.get(key)
        if value not in (None, ""):
            return value
    return default


def _parse_iso_datetime(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


def _normalize_array(value: Any) -> list[str]:
    if value is None:
        return []
    if isinstance(value, list):
        return [str(item).strip() for item in value if str(item).strip()]
    return [str(value).strip()] if str(value).strip() else []


def _normalize_icu_type(value: Any) -> str:
    allowed_types = {"General", "Cardiac", "Neuro", "Pediatric"}
    normalized = str(value or "General").strip().title()

    if normalized not in allowed_types:
        return "General"

    return normalized


def _derive_severity(record: dict[str, Any]) -> str:
    spo2 = int(record.get("spo2") or 0)
    gcs = int(record.get("gcs") or 15)
    bp_systolic = int(record.get("bp_systolic") or 120)
    heart_rate = int(record.get("heart_rate") or 80)
    pain_scale = int(record.get("pain_scale") or 0)
    temperature = float(record.get("temperature") or 36.8)

    if spo2 and spo2 <= 90:
        return "P1"
    if gcs <= 8:
        return "P1"
    if bp_systolic < 90:
        return "P1"
    if heart_rate > 130:
        return "P1"

    if spo2 and spo2 <= 94:
        return "P2"
    if gcs <= 12:
        return "P2"
    if pain_scale >= 7:
        return "P2"
    if temperature >= 39:
        return "P2"

    return "P3"


def _generate_registration_number() -> str:
    prefix = datetime.now(UTC).strftime("%Y%m%d")
    suffix = "".join(random.choices(string.ascii_uppercase + string.digits, k=4))
    return f"RC-{prefix}-{suffix}"


def create_patient_record(payload: dict[str, Any]) -> dict[str, Any]:
    supabase = get_supabase_client()

    reservation_id = str(payload.get("reservation_id") or "").strip()
    if not reservation_id:
        raise HTTPException(status_code=400, detail="reservation_id is required")

    reservation_response = (
        supabase.table("reservations")
        .select("id,hospital_id,bed_id,created_at")
        .eq("id", reservation_id)
        .limit(1)
        .execute()
    )
    if reservation_response.error:
        raise HTTPException(status_code=503, detail=f"Failed to fetch reservation: {reservation_response.error}")

    reservation = (reservation_response.data or [None])[0]
    if not reservation:
        raise HTTPException(status_code=404, detail="Reservation not found")

    hospital_id = str(payload.get("hospital_id") or reservation.get("hospital_id") or "").strip()
    if not hospital_id:
        raise HTTPException(status_code=400, detail="hospital_id is required")

    aadhar_raw = str(payload.get("aadhar") or payload.get("aadhar_last4") or "").strip()
    aadhar_last4 = aadhar_raw[-4:] if aadhar_raw else ""

    registration_number = _generate_registration_number()
    now = datetime.now(UTC)

    record_to_insert = {
        "reservation_id": reservation_id,
        "hospital_id": hospital_id,
        "registration_number": registration_number,
        "patient_name": payload.get("patient_name"),
        "age": payload.get("age"),
        "gender": payload.get("gender"),
        "blood_group": payload.get("blood_group"),
        "icu_type": _normalize_icu_type(payload.get("icu_type")),
        "aadhar_last4": aadhar_last4,
        "emergency_contact_name": payload.get("emergency_contact_name"),
        "emergency_contact_phone": payload.get("emergency_contact_phone"),
        "chief_complaint": payload.get("chief_complaint"),
        "symptoms": _normalize_array(payload.get("symptoms")),
        "allergies": _normalize_array(payload.get("allergies")),
        "medications": payload.get("medications") or [],
        "medical_history": _normalize_array(payload.get("medical_history")),
        "bp_systolic": payload.get("bp_systolic"),
        "bp_diastolic": payload.get("bp_diastolic"),
        "heart_rate": payload.get("heart_rate"),
        "spo2": payload.get("spo2"),
        "temperature": payload.get("temperature"),
        "blood_glucose": payload.get("blood_glucose"),
        "gcs": payload.get("gcs"),
        "pain_scale": payload.get("pain_scale"),
        "status": "registered",
        "admin_notes": payload.get("admin_notes") or "",
        "registered_at": now.isoformat(),
        "outcome": payload.get("outcome") or "ongoing",
        "severity_level": _derive_severity(payload),
    }

    insert_response = supabase.table("patient_records").insert(record_to_insert).execute()
    if insert_response.error:
        raise HTTPException(status_code=503, detail=f"Failed to create patient record: {insert_response.error}")

    inserted = (insert_response.data or [None])[0]
    if not inserted:
        raise HTTPException(status_code=500, detail="Patient record creation returned empty response")

    hospital_response = (
        supabase.table("hospitals")
        .select("name,hospital_name,address")
        .eq("id", hospital_id)
        .limit(1)
        .execute()
    )
    if hospital_response.error:
        raise HTTPException(status_code=503, detail=f"Failed to fetch hospital details: {hospital_response.error}")

    hospital = (hospital_response.data or [None])[0] or {}

    return {
        "record_id": inserted.get("id"),
        "registration_number": inserted.get("registration_number"),
        "icu_type": inserted.get("icu_type"),
        "hospital_name": _pick(hospital, "name", "hospital_name", default="Unknown Hospital"),
        "hospital_address": hospital.get("address"),
        "bed_number": reservation.get("bed_id"),
        "registered_at": inserted.get("registered_at"),
    }


def get_record(record_id: str) -> dict[str, Any]:
    supabase = get_supabase_client()
    response = (
        supabase.table("patient_records")
        .select("*")
        .eq("id", record_id)
        .limit(1)
        .execute()
    )

    if response.error:
        raise HTTPException(status_code=503, detail=f"Failed to fetch record: {response.error}")

    record = (response.data or [None])[0]
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")

    record["severity"] = _derive_severity(record)
    return record


def update_record_status(record_id: str, status: str, admin_notes: str | None) -> dict[str, Any]:
    supabase = get_supabase_client()

    allowed_statuses = {"registered", "en_route", "arrived", "admitted", "discharged"}
    if status not in allowed_statuses:
        raise HTTPException(status_code=400, detail=f"status must be one of: {', '.join(sorted(allowed_statuses))}")

    updates: dict[str, Any] = {"status": status}

    now = datetime.now(UTC).isoformat()
    if status == "arrived":
        updates["arrived_at"] = now
    if status == "discharged":
        updates["discharged_at"] = now

    if admin_notes is not None:
        updates["admin_notes"] = admin_notes

    response = (
        supabase.table("patient_records")
        .update(updates)
        .eq("id", record_id)
        .execute()
    )

    if response.error:
        raise HTTPException(status_code=503, detail=f"Failed to update record status: {response.error}")

    updated = (response.data or [None])[0]
    if not updated:
        raise HTTPException(status_code=404, detail="Record not found")

    updated["severity"] = _derive_severity(updated)
    return updated


def get_hospital_records(hospital_id: str, status: str | None, for_date: str | None, severity: str | None) -> list[dict[str, Any]]:
    supabase = get_supabase_client()

    response = (
        supabase.table("patient_records")
        .select("*")
        .eq("hospital_id", hospital_id)
        .order("registered_at", desc=True)
        .execute()
    )

    if response.error:
        raise HTTPException(status_code=503, detail=f"Failed to fetch hospital records: {response.error}")

    records = response.data or []

    if status:
        records = [record for record in records if str(record.get("status")) == status]

    if for_date:
        try:
            parsed_date = date.fromisoformat(for_date)
        except ValueError as error:
            raise HTTPException(status_code=400, detail="date filter must be YYYY-MM-DD") from error

        filtered: list[dict[str, Any]] = []
        for record in records:
            registered_dt = _parse_iso_datetime(record.get("registered_at"))
            if registered_dt and registered_dt.date() == parsed_date:
                filtered.append(record)
        records = filtered

    for record in records:
        record["severity"] = _derive_severity(record)

    if severity:
        severity_upper = severity.upper()
        records = [record for record in records if str(record.get("severity")) == severity_upper]

    return records
