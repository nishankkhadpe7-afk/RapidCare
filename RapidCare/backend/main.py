from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.routes.ambulances import router as ambulances_router
from backend.routes.emergency import router as emergency_router
from backend.routes.ml import router as ml_router
from backend.routes.records import router as records_router
from backend.services.ambulance_simulation import get_ambulance_simulation_service
from backend.services.ml_service import get_ml_intelligence_service

app = FastAPI(title="RapidCare API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check():
    return {"status": "ok"}


app.include_router(emergency_router, prefix="/api")
app.include_router(ambulances_router)
app.include_router(ml_router)
app.include_router(records_router)


@app.on_event("startup")
async def startup_event() -> None:
    simulation = get_ambulance_simulation_service()
    await simulation.start()
    get_ml_intelligence_service()


@app.on_event("shutdown")
async def shutdown_event() -> None:
    simulation = get_ambulance_simulation_service()
    await simulation.stop()
