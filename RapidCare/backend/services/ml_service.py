from __future__ import annotations

import hashlib
import math
import random
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from functools import lru_cache
from pathlib import Path
from typing import Any

import joblib
import numpy as np
from fastapi import HTTPException
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LinearRegression, LogisticRegression, Ridge
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from backend.services.supabase_service import get_supabase_client
from backend.utils.geo import haversine_distance_km
from backend.utils.mappings import specialization_matches

ARTIFACT_DIR = Path(__file__).resolve().parents[1] / "ml_artifacts"
ARTIFACT_PATH = ARTIFACT_DIR / "ml_bundle.joblib"
MODEL_VERSION = 1

SYMPTOM_KEYWORD_GROUPS = {
    "cardiac": {
        "chest pain",
        "pressure",
        "palpitations",
        "left arm",
        "heart attack",
        "ecg",
        "troponin",
        "shortness of breath",
    },
    "respiratory": {
        "difficulty breathing",
        "breathlessness",
        "wheezing",
        "low oxygen",
        "asthma",
        "pneumonia",
        "cough",
        "respiratory distress",
    },
    "trauma": {
        "trauma",
        "fall",
        "fracture",
        "bleeding",
        "laceration",
        "mvc",
        "injury",
        "head injury",
    },
    "neuro": {
        "seizure",
        "stroke",
        "weakness",
        "slurred speech",
        "confusion",
        "unconscious",
        "headache",
        "focal deficit",
    },
    "pediatric": {
        "child",
        "infant",
        "baby",
        "bronchiolitis",
        "dehydration",
        "fever",
        "pediatric",
    },
}

_SEVERITY_PRIORITIES = {"P1": 1.25, "P2": 1.1, "P3": 1.0}


def _stable_seed(value: str) -> int:
    return int(hashlib.sha256(value.encode("utf-8")).hexdigest()[:8], 16)


def _pick(record: dict[str, Any], *keys: str, default=None):
    for key in keys:
        value = record.get(key)
        if value not in (None, ""):
            return value
    return default


def _normalize_specialty(value: str | None) -> str:
    return (value or "General").strip().title()


def _infer_specialty_from_symptoms(symptoms: str | None) -> str:
    text = (symptoms or "").lower()
    for specialty, keywords in SYMPTOM_KEYWORD_GROUPS.items():
        if any(keyword in text for keyword in keywords):
            return specialty.title()
    return "General"


def _severity_priority(label: str) -> float:
    return _SEVERITY_PRIORITIES.get(label, 1.0)


def _hours_features(timestamp: datetime) -> tuple[float, float, float, float, float]:
    hour = timestamp.hour + timestamp.minute / 60
    day = timestamp.weekday()
    hour_sin = math.sin((hour / 24.0) * 2 * math.pi)
    hour_cos = math.cos((hour / 24.0) * 2 * math.pi)
    day_sin = math.sin((day / 7.0) * 2 * math.pi)
    day_cos = math.cos((day / 7.0) * 2 * math.pi)
    return hour, hour_sin, hour_cos, day_sin, day_cos


def _synthetic_occupancy_rate(base_load: float, timestamp: datetime, seed: int) -> float:
    _, hour_sin, hour_cos, day_sin, day_cos = _hours_features(timestamp)
    rng = random.Random(seed + int(timestamp.timestamp() // 3600))
    morning_peak = 0.16 * max(0.0, hour_sin)
    evening_peak = 0.12 * max(0.0, math.sin(((timestamp.hour - 17) / 24.0) * 2 * math.pi))
    weekly_variation = 0.06 * day_sin - 0.04 * day_cos
    noise = rng.uniform(-0.035, 0.035)
    return max(0.05, min(0.98, base_load + morning_peak + evening_peak + weekly_variation + noise + 0.03 * hour_cos))


def _generate_severity_dataset(sample_count: int = 320) -> tuple[list[str], list[str]]:
    templates = {
        "P1": [
            "severe chest pain with difficulty breathing and sweating",
            "unconscious trauma patient with heavy bleeding",
            "stroke symptoms with slurred speech and weakness",
            "low oxygen and respiratory distress after accident",
        ],
        "P2": [
            "breathlessness, fever, and chest discomfort",
            "headache with weakness and nausea",
            "fracture pain after a fall with moderate bleeding",
            "recurrent seizures but awake and responsive",
        ],
        "P3": [
            "mild fever, cough, and body aches",
            "minor abdominal pain and nausea",
            "routine checkup with headache",
            "sprain with low pain and stable vitals",
        ],
    }

    samples: list[str] = []
    labels: list[str] = []
    rng = random.Random(42)

    for label, items in templates.items():
        for index in range(sample_count // 3):
            base = items[index % len(items)]
            modifiers = [
                "",
                " urgent",
                " severe",
                " recurring",
                " since this morning",
                " with dizziness",
            ]
            symptoms = f"{base}{rng.choice(modifiers)}"
            samples.append(symptoms)
            labels.append(label)

    extra_samples = [
        ("chest pain and shortness of breath", "P1"),
        ("child with fever and dehydration", "P2"),
        ("head trauma after road accident", "P1"),
        ("slurred speech and one-sided weakness", "P1"),
        ("pneumonia with breathlessness", "P2"),
        ("sprained ankle, walking normally", "P3"),
    ]
    for symptom_text, label in extra_samples:
        samples.append(symptom_text)
        labels.append(label)

    while len(samples) < sample_count:
        template_label = rng.choice(["P1", "P2", "P3"])
        samples.append(f"synthetic case: {rng.choice(templates[template_label])}")
        labels.append(template_label)

    return samples, labels


def _generate_ranker_training_data(sample_count: int = 1200) -> tuple[np.ndarray, np.ndarray]:
    rng = np.random.default_rng(42)
    rows = []
    targets = []

    for _ in range(sample_count):
        beds_available = rng.integers(0, 22)
        distance_km = rng.uniform(0.2, 26.0)
        specialty_match = rng.integers(0, 2)
        historical_fill_rate = rng.uniform(0.1, 0.98)
        time_of_day_load = rng.uniform(0.1, 1.0)
        avg_wait_minutes = rng.uniform(4.0, 45.0)
        severity_priority = rng.choice([1.0, 1.1, 1.25])

        utility = (
            (beds_available / 22.0) * 40.0
            + (1.0 - min(distance_km / 26.0, 1.0)) * 24.0
            + specialty_match * 16.0
            + (1.0 - historical_fill_rate) * 10.0
            + (1.0 - time_of_day_load) * 6.0
            + (1.0 - min(avg_wait_minutes / 45.0, 1.0)) * 4.0
        )
        score = max(0.0, min(100.0, utility * severity_priority + rng.normal(0, 4.0)))

        rows.append(
            [
                beds_available,
                distance_km,
                specialty_match,
                historical_fill_rate,
                time_of_day_load,
                avg_wait_minutes,
                severity_priority,
            ]
        )
        targets.append(score)

    return np.asarray(rows, dtype=float), np.asarray(targets, dtype=float)


def _generate_eta_training_data(sample_count: int = 1000) -> tuple[np.ndarray, np.ndarray]:
    rng = np.random.default_rng(7)
    rows = []
    targets = []

    for _ in range(sample_count):
        distance_km = rng.uniform(0.1, 28.0)
        traffic_multiplier = rng.uniform(0.8, 2.1)
        hour = rng.uniform(0.0, 24.0)
        hour_sin = math.sin((hour / 24.0) * 2 * math.pi)
        hour_cos = math.cos((hour / 24.0) * 2 * math.pi)
        base_minutes = distance_km * 2.0 * traffic_multiplier + 3.5
        rush_hour_penalty = max(0.0, hour_sin) * 3.0 + max(0.0, -hour_cos) * 1.5
        eta_minutes = max(2.0, base_minutes + rush_hour_penalty + rng.normal(0, 1.8))

        rows.append([distance_km, traffic_multiplier, hour_sin, hour_cos])
        targets.append(eta_minutes)

    return np.asarray(rows, dtype=float), np.asarray(targets, dtype=float)


def _generate_demand_training_data(base_load: float, seed: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    rng = np.random.default_rng(seed)
    rows = []
    targets_30 = []
    targets_60 = []

    start = datetime(2026, 1, 1, 0, 0, tzinfo=UTC)
    for hour_index in range(14 * 48):
        timestamp = start + timedelta(minutes=30 * hour_index)
        current_rate = _synthetic_occupancy_rate(base_load, timestamp, seed)
        future_30 = _synthetic_occupancy_rate(base_load, timestamp + timedelta(minutes=30), seed)
        future_60 = _synthetic_occupancy_rate(base_load, timestamp + timedelta(minutes=60), seed)
        _, hour_sin, hour_cos, day_sin, day_cos = _hours_features(timestamp)

        rows.append([hour_sin, hour_cos, day_sin, day_cos, base_load, current_rate])
        targets_30.append(future_30)
        targets_60.append(future_60)

    return np.asarray(rows, dtype=float), np.asarray(targets_30, dtype=float), np.asarray(targets_60, dtype=float)


def _count_available_beds(beds: list[dict[str, Any]]) -> int:
    now = datetime.now(UTC)
    available = 0

    for bed in beds:
        status = str(_pick(bed, "status", default="available")).lower()
        hold_until = _pick(bed, "hold_until")
        expired_hold = False

        if hold_until:
          try:
              expired_hold = datetime.fromisoformat(str(hold_until).replace("Z", "+00:00")) < now
          except ValueError:
              expired_hold = True

        if status == "available" or (status == "held" and expired_hold):
            available += 1

    return available


def _bucket_time_of_day(timestamp: datetime, seed: int) -> float:
    _, hour_sin, hour_cos, day_sin, day_cos = _hours_features(timestamp)
    base = 0.58 + 0.16 * max(0.0, hour_sin) + 0.08 * max(0.0, day_cos)
    jitter = random.Random(seed + timestamp.hour).uniform(-0.04, 0.04)
    return max(0.12, min(0.98, base + jitter + 0.03 * day_sin + 0.02 * hour_cos))


@dataclass
class MLRecommendationResult:
    severity_label: str
    severity_confidence: float
    inferred_specialty: str
    required_specialty: str
    hospitals: list[dict[str, Any]]


class MLIntelligenceService:
    def __init__(self) -> None:
        ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
        self.bundle = self._load_or_train_bundle()

    def _load_or_train_bundle(self) -> dict[str, Any]:
        if ARTIFACT_PATH.exists():
            try:
                bundle = joblib.load(ARTIFACT_PATH)
                if bundle.get("version") == MODEL_VERSION:
                    return bundle
            except Exception:
                pass

        bundle = self._train_bundle()
        joblib.dump(bundle, ARTIFACT_PATH)
        return bundle

    def _train_bundle(self) -> dict[str, Any]:
        severity_samples, severity_labels = _generate_severity_dataset()
        severity_model = Pipeline(
            [
                ("tfidf", TfidfVectorizer(ngram_range=(1, 2), stop_words="english")),
                ("model", LogisticRegression(max_iter=1000, class_weight="balanced", random_state=42)),
            ]
        )
        severity_model.fit(severity_samples, severity_labels)

        ranker_X, ranker_y = _generate_ranker_training_data()
        ranker_model = Pipeline(
            [
                ("scaler", StandardScaler()),
                ("model", Ridge(alpha=1.0, random_state=42)),
            ]
        )
        ranker_model.fit(ranker_X, ranker_y)

        eta_X, eta_y = _generate_eta_training_data()
        eta_model = Pipeline(
            [
                ("scaler", StandardScaler()),
                ("model", LinearRegression()),
            ]
        )
        eta_model.fit(eta_X, eta_y)

        return {
            "version": MODEL_VERSION,
            "severity_model": severity_model,
            "ranker_model": ranker_model,
            "eta_model": eta_model,
            "demand_models": {},
        }

    def _get_demand_model(self, hospital_id: str, base_load: float) -> tuple[Pipeline, Pipeline]:
        demand_models = self.bundle.setdefault("demand_models", {})
        if hospital_id in demand_models:
            return demand_models[hospital_id]

        seed = _stable_seed(hospital_id)
        demand_X, demand_y_30, demand_y_60 = _generate_demand_training_data(base_load, seed)

        model_30 = Pipeline(
            [
                ("scaler", StandardScaler()),
                ("model", LinearRegression()),
            ]
        )
        model_60 = Pipeline(
            [
                ("scaler", StandardScaler()),
                ("model", LinearRegression()),
            ]
        )
        model_30.fit(demand_X, demand_y_30)
        model_60.fit(demand_X, demand_y_60)

        demand_models[hospital_id] = (model_30, model_60)
        return demand_models[hospital_id]

    def classify_severity(self, symptoms: str) -> tuple[str, float]:
        model = self.bundle["severity_model"]
        prediction = str(model.predict([symptoms])[0])
        probabilities = model.predict_proba([symptoms])[0]
        class_index = list(model.classes_).index(prediction)
        confidence = float(probabilities[class_index])
        return prediction, confidence

    def recommend(self, patient_location: dict[str, float], symptoms: str, required_specialty: str | None) -> MLRecommendationResult:
        if patient_location is None:
            raise HTTPException(status_code=400, detail="patient_location is required")

        lat = float(patient_location.get("lat"))
        lng = float(patient_location.get("lng"))
        if lat == 0 and lng == 0:
            raise HTTPException(status_code=400, detail="patient_location must include valid lat and lng")

        severity_label, severity_confidence = self.classify_severity(symptoms)
        inferred_specialty = _infer_specialty_from_symptoms(symptoms)
        priority_specialty = _normalize_specialty(required_specialty) if required_specialty else inferred_specialty

        supabase = get_supabase_client()
        hospitals_response = supabase.table("hospitals").select("*").execute()
        beds_response = supabase.table("beds").select("*").execute()

        if hospitals_response.error:
            raise HTTPException(status_code=503, detail=f"Failed to fetch hospitals: {hospitals_response.error}")
        if beds_response.error:
            raise HTTPException(status_code=503, detail=f"Failed to fetch beds: {beds_response.error}")

        hospitals = hospitals_response.data or []
        beds = beds_response.data or []
        beds_by_hospital: dict[str, list[dict[str, Any]]] = {}
        for bed in beds:
            hospital_key = str(_pick(bed, "hospital_id", "hospitalId", default=""))
            beds_by_hospital.setdefault(hospital_key, []).append(bed)

        now = datetime.now(UTC)
        hour, hour_sin, hour_cos, day_sin, day_cos = _hours_features(now)
        severity_priority = _severity_priority(severity_label)
        recommended_hospitals: list[dict[str, Any]] = []

        for hospital in hospitals:
            hospital_id = str(_pick(hospital, "id", "hospital_id", default=""))
            if not hospital_id:
                continue

            specialization = _normalize_specialty(_pick(hospital, "specialization", "icu_specialization", "icu_type", "type", default="General"))
            distance_km = haversine_distance_km(
                lat,
                lng,
                float(_pick(hospital, "lat", "latitude", default=0)),
                float(_pick(hospital, "lng", "longitude", default=0)),
            )
            available_beds = _count_available_beds(beds_by_hospital.get(hospital_id, []))
            total_beds = max(len(beds_by_hospital.get(hospital_id, [])), available_beds, 1)
            occupied_beds = max(0, total_beds - available_beds)
            current_occupancy = occupied_beds / total_beds
            historical_fill_rate = min(0.96, max(0.12, 0.38 + current_occupancy * 0.5 + (_stable_seed(hospital_id) % 13) / 100))
            time_of_day_load = _bucket_time_of_day(now, _stable_seed(hospital_id))
            avg_wait_minutes = max(4.0, 4.5 + historical_fill_rate * 18 + time_of_day_load * 8 + severity_priority * 3)
            specialty_match = specialization_matches(priority_specialty.lower(), specialization)

            rank_features = np.asarray([
                [
                    float(available_beds),
                    float(distance_km),
                    1.0 if specialty_match else 0.0,
                    float(historical_fill_rate),
                    float(time_of_day_load),
                    float(avg_wait_minutes),
                    float(severity_priority),
                ]
            ])
            raw_score = float(self.bundle["ranker_model"].predict(rank_features)[0])
            adjusted_score = raw_score * severity_priority
            match_score = max(1.0, min(99.0, adjusted_score))

            traffic_multiplier = 1.0 + max(0.0, time_of_day_load - 0.55) * 0.9
            eta_features = np.asarray([[distance_km, traffic_multiplier, hour_sin, hour_cos]], dtype=float)
            eta_minutes = max(1, int(round(float(self.bundle["eta_model"].predict(eta_features)[0]))))
            hold_minutes = max(5, int(round(eta_minutes + 3)))

            demand_X = np.asarray([[hour_sin, hour_cos, day_sin, day_cos, current_occupancy, current_occupancy]], dtype=float)
            model_30, model_60 = self._get_demand_model(hospital_id, current_occupancy)
            occ_30 = float(np.clip(model_30.predict(demand_X)[0], 0.0, 1.0))
            occ_60 = float(np.clip(model_60.predict(demand_X)[0], 0.0, 1.0))
            available_30 = max(0, int(round(total_beds * (1.0 - occ_30))))
            available_60 = max(0, int(round(total_beds * (1.0 - occ_60))))

            confidence = max(0.55, min(0.99, match_score / 100.0))
            if specialty_match:
                confidence = min(0.99, confidence + 0.05)
            confidence = min(0.99, confidence + (0.06 if severity_label == "P1" else 0.03 if severity_label == "P2" else 0.0))

            reasons = [
                f"{available_beds} beds open",
                f"{distance_km:.1f} km away",
                f"{specialization} specialty",
                f"{int(round((1.0 - historical_fill_rate) * 100))}% historical fill headroom",
            ]

            recommended_hospitals.append(
                {
                    "id": hospital_id,
                    "name": _pick(hospital, "name", "hospital_name", default=f"Hospital {hospital_id}"),
                    "specialization": specialization,
                    "distance_km": round(distance_km, 2),
                    "eta_minutes": eta_minutes,
                    "available_beds": available_beds,
                    "total_beds": total_beds,
                    "historical_fill_rate": round(historical_fill_rate, 3),
                    "time_of_day_load_factor": round(time_of_day_load, 3),
                    "avg_wait_minutes": round(avg_wait_minutes, 1),
                    "specialty_match": specialty_match,
                    "match_score": round(match_score, 1),
                    "confidence": round(confidence * 100, 1),
                    "severity_label": severity_label,
                    "severity_confidence": round(severity_confidence * 100, 1),
                    "predicted_occupancy_30": round(occ_30 * 100, 1),
                    "predicted_occupancy_60": round(occ_60 * 100, 1),
                    "predicted_available_beds_30": available_30,
                    "predicted_available_beds_60": available_60,
                    "recommended_hold_minutes": hold_minutes,
                    "ml_badge": True,
                    "ai_reason": reasons,
                    "updated_at": _pick(hospital, "updated_at", "last_updated", "created_at", default=now.isoformat()),
                }
            )

        recommended_hospitals.sort(key=lambda item: (-item["match_score"], item["distance_km"], -item["available_beds"]))

        for index, hospital in enumerate(recommended_hospitals):
            hospital["rank"] = index + 1
            if index == 0:
                hospital["best_match"] = True

        return MLRecommendationResult(
            severity_label=severity_label,
            severity_confidence=severity_confidence,
            inferred_specialty=inferred_specialty,
            required_specialty=priority_specialty,
            hospitals=recommended_hospitals,
        )


@lru_cache(maxsize=1)
def get_ml_intelligence_service() -> MLIntelligenceService:
    return MLIntelligenceService()
