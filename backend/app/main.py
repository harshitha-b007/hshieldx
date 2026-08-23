import asyncio
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.db.database import engine, Base, SessionLocal
from app.db.seeds import seed_database
from app.devices.telemetry_engine import telemetry_manager
from app.api.routes import (
    devices, datasets, auth_routes, patients, deception, 
    judge_wow, honeypot, features, fec, ml_ocsvm, 
    ml_isolation_forest, ml_xgboost, detection
)

# Initialize database tables
Base.metadata.create_all(bind=engine)

# Seed database on startup
db = SessionLocal()
try:
    seed_database(db)
    from app.security_engine.feature_engine import calculate_all_patient_features
    calculate_all_patient_features(db)
    from app.security_engine.fec_engine import calculate_all_patient_fec
    calculate_all_patient_fec(db)
finally:
    db.close()

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Live Healthcare Cybersecurity Investigation, Medical Device Telemetry & Defense Platform",
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# Startup event to start continuous live telemetry loop
@app.on_event("startup")
async def on_startup():
    asyncio.create_task(telemetry_manager.run_telemetry_loop())

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routes under API_V1_STR (/api/v1) and root /api
app.include_router(devices.router, prefix=settings.API_V1_STR, tags=["devices"])
app.include_router(patients.router, prefix=settings.API_V1_STR, tags=["patients"])
app.include_router(detection.router, prefix=settings.API_V1_STR, tags=["detection"])
app.include_router(features.router, prefix=settings.API_V1_STR, tags=["features"])
app.include_router(fec.router, prefix=settings.API_V1_STR, tags=["fec"])
app.include_router(honeypot.router, prefix=settings.API_V1_STR, tags=["honeypot"])
app.include_router(deception.router, prefix=settings.API_V1_STR, tags=["deception"])
app.include_router(judge_wow.router, prefix=settings.API_V1_STR, tags=["judge-wow"])
app.include_router(datasets.router, prefix=settings.API_V1_STR, tags=["datasets"])
app.include_router(auth_routes.router, prefix=settings.API_V1_STR, tags=["auth"])
app.include_router(ml_ocsvm.router, prefix=settings.API_V1_STR, tags=["ml_ocsvm"])
app.include_router(ml_isolation_forest.router, prefix=settings.API_V1_STR, tags=["ml_isolation_forest"])
app.include_router(ml_xgboost.router, prefix=settings.API_V1_STR, tags=["ml_xgboost"])

# Direct legacy / fallback aliases for root endpoints
app.include_router(devices.router, prefix="/api", tags=["devices-legacy"])
app.include_router(patients.router, prefix="/api", tags=["patients-legacy"])
app.include_router(detection.router, prefix="/api", tags=["detection-legacy"])
app.include_router(features.router, prefix="/api", tags=["features-legacy"])
app.include_router(fec.router, prefix="/api", tags=["fec-legacy"])
app.include_router(honeypot.router, prefix="/api", tags=["honeypot-legacy"])
app.include_router(deception.router, prefix="/api", tags=["deception-legacy"])
app.include_router(judge_wow.router, prefix="/api", tags=["judge-wow-legacy"])
app.include_router(datasets.router, prefix="/api", tags=["datasets-legacy"])
app.include_router(auth_routes.router, prefix="/api", tags=["auth-legacy"])
app.include_router(ml_ocsvm.router, prefix="/api", tags=["ml_ocsvm-legacy"])
app.include_router(ml_isolation_forest.router, prefix="/api", tags=["ml_isolation_forest-legacy"])
app.include_router(ml_xgboost.router, prefix="/api", tags=["ml_xgboost-legacy"])

@app.get("/")
def root():
    return {
        "status": "ONLINE",
        "platform": settings.PROJECT_NAME,
        "version": "2.0.0",
        "docs": "/docs",
        "architecture": "Live Medical IoT Telemetry Engine + Triple ML Anomaly Suite (OCSVM, iForest, XGBoost) + Fusion Engine"
    }
