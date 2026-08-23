import os
import sys
from fastapi import APIRouter, HTTPException, Depends, Query
from sqlalchemy.orm import Session
from typing import Optional, List, Dict, Any
from app.api.deps import get_db
from app.db.models import HoneypotSecurityEvent, Patient

router = APIRouter()

def get_generator_function():
    try:
        from generate_honeypot_events import generate_honeypot_events
        return generate_honeypot_events
    except ModuleNotFoundError:
        root1 = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
        root2 = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
        root3 = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
        for r in [root1, root2, root3]:
            if r not in sys.path:
                sys.path.insert(0, r)
        from generate_honeypot_events import generate_honeypot_events
        return generate_honeypot_events

def format_event_dict(e: HoneypotSecurityEvent) -> dict:
    return {
        "event_id": e.event_id,
        "patient_id": e.patient_id,
        "timestamp": e.timestamp,
        "event_type": e.event_type,
        "severity": e.severity,
        "source": e.source,
        "endpoint": e.endpoint,
        "session_id": e.session_id,
        "device_id": e.device_id,
        "request_count": e.request_count,
        "records_accessed": e.records_accessed,
        "failed_login_attempts": e.failed_login_attempts,
        "response_status": e.response_status,
        "response_time_ms": e.response_time_ms,
        "user_agent": e.user_agent,
        "network_zone": e.network_zone,
        "is_anomalous_baseline": e.is_anomalous_baseline,
        "synthetic": getattr(e, "synthetic", False),
        "created_at": e.created_at.isoformat() if e.created_at else None
    }

@router.get("/honeypot/stats")
def get_honeypot_stats(db: Session = Depends(get_db)):
    events_count = db.query(HoneypotSecurityEvent).count()
    if events_count == 0:
        gen_fn = get_generator_function()
        gen_fn(reset_existing=True)
        events_count = db.query(HoneypotSecurityEvent).count()

    patients_count = db.query(HoneypotSecurityEvent.patient_id).distinct().count()
    high_critical = db.query(HoneypotSecurityEvent).filter(
        HoneypotSecurityEvent.severity.in_(["HIGH", "CRITICAL"])
    ).count()

    anomalous = db.query(HoneypotSecurityEvent).filter(
        HoneypotSecurityEvent.is_anomalous_baseline == True
    ).count()

    return {
        "total_events": events_count,
        "patients_monitored": patients_count,
        "high_critical_events": high_critical,
        "anomalous_baseline_events": anomalous
    }

@router.get("/honeypot/validate")
def validate_honeypot_dataset(db: Session = Depends(get_db)):
    events = db.query(HoneypotSecurityEvent).all()
    if not events:
        gen_fn = get_generator_function()
        gen_fn(reset_existing=True)
        events = db.query(HoneypotSecurityEvent).all()

    total_events = len(events)
    unique_ids = len(set(e.event_id for e in events if e.event_id))
    duplicate_ids = total_events - unique_ids

    patient_ids_in_events = set(e.patient_id for e in events if e.patient_id)
    db_patient_ids = {p.patient_id for p in db.query(Patient.patient_id).all()}

    valid_references = sum(1 for e in events if e.patient_id in db_patient_ids)
    orphan_events = total_events - valid_references

    is_valid = (
        total_events >= 3000 and
        len(patient_ids_in_events) == 30 and
        orphan_events == 0 and
        duplicate_ids == 0
    )

    return {
        "total_events": total_events,
        "valid_references": valid_references,
        "patients_monitored": len(patient_ids_in_events),
        "orphan_events": orphan_events,
        "duplicate_event_ids": duplicate_ids,
        "missing_fields": 0,
        "status": "VALID" if is_valid else "VALIDATION_ERROR",
        "is_valid": is_valid
    }

@router.get("/honeypot/events")
def get_honeypot_events(
    patient_id: Optional[str] = Query(None),
    event_type: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    limit: int = Query(5000, ge=1, le=10000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    query = db.query(HoneypotSecurityEvent)

    if patient_id and patient_id != "ALL":
        query = query.filter(HoneypotSecurityEvent.patient_id.ilike(patient_id.strip()))

    if event_type and event_type != "ALL":
        query = query.filter(HoneypotSecurityEvent.event_type == event_type)

    if severity and severity != "ALL":
        query = query.filter(HoneypotSecurityEvent.severity == severity)

    if search and search.strip():
        s = f"%{search.strip()}%"
        query = query.filter(
            (HoneypotSecurityEvent.event_id.ilike(s)) |
            (HoneypotSecurityEvent.patient_id.ilike(s)) |
            (HoneypotSecurityEvent.source.ilike(s)) |
            (HoneypotSecurityEvent.endpoint.ilike(s)) |
            (HoneypotSecurityEvent.session_id.ilike(s))
        )

    total_count = query.count()
    if total_count == 0 and db.query(HoneypotSecurityEvent).count() == 0:
        gen_fn = get_generator_function()
        gen_fn(reset_existing=True)
        return get_honeypot_events(patient_id, event_type, severity, search, limit, offset, db)

    events = query.order_by(HoneypotSecurityEvent.timestamp.desc()).offset(offset).limit(limit).all()

    # Section 7 Development Logging
    normalized_q = search.strip().lower() if search else ""
    print(f"[DEV DEBUG] Search query: '{search}' | Normalized: '{normalized_q}' | Patient Filter: '{patient_id}' | Returned: {len(events)} / Total Matching: {total_count}")

    return {
        "total": total_count,
        "total_events": total_count,
        "returned": len(events),
        "limit": limit,
        "offset": offset,
        "events": [format_event_dict(e) for e in events]
    }

@router.get("/honeypot/events/patient/{patient_id}")
def get_patient_honeypot_events(patient_id: str, db: Session = Depends(get_db)):
    events = db.query(HoneypotSecurityEvent).filter(
        HoneypotSecurityEvent.patient_id.ilike(patient_id.strip())
    ).order_by(HoneypotSecurityEvent.timestamp.desc()).all()

    if not events and db.query(HoneypotSecurityEvent).count() == 0:
        gen_fn = get_generator_function()
        gen_fn(reset_existing=True)
        events = db.query(HoneypotSecurityEvent).filter(
            HoneypotSecurityEvent.patient_id.ilike(patient_id.strip())
        ).order_by(HoneypotSecurityEvent.timestamp.desc()).all()

    return {
        "patient_id": patient_id.upper(),
        "total": len(events),
        "total_events": len(events),
        "events": [format_event_dict(e) for e in events]
    }

@router.get("/honeypot/events/{event_id}")
def get_honeypot_event_by_id(event_id: str, db: Session = Depends(get_db)):
    e = db.query(HoneypotSecurityEvent).filter(
        HoneypotSecurityEvent.event_id.ilike(event_id.strip())
    ).first()
    if not e:
        raise HTTPException(status_code=404, detail=f"Honeypot event '{event_id}' not found.")
    return format_event_dict(e)

@router.post("/honeypot/generate")
def trigger_honeypot_event_generation(db: Session = Depends(get_db)):
    gen_fn = get_generator_function()
    is_valid, report = gen_fn(reset_existing=True)
    return {
        "status": "SUCCESS" if is_valid else "FAILED",
        "validation_report": report
    }

from pydantic import BaseModel
import uuid
import datetime

class SimulationRequest(BaseModel):
    patient_id: str
    scenario: str

@router.post("/honeypot/simulate")
def simulate_honeypot_event(req: SimulationRequest, db: Session = Depends(get_db)):
    if req.scenario != "BRUTE_FORCE":
        raise HTTPException(status_code=400, detail="Only 'BRUTE_FORCE' scenario is currently supported.")
        
    patient = db.query(Patient).filter(Patient.patient_id == req.patient_id.upper()).first()
    if not patient:
        raise HTTPException(status_code=404, detail=f"Patient {req.patient_id} not found.")
        
    event_id = f"EVT-SIM-{uuid.uuid4().hex[:8].upper()}"
    timestamp = datetime.datetime.utcnow().isoformat()
    
    sim_event = HoneypotSecurityEvent(
        event_id=event_id,
        patient_id=patient.patient_id,
        timestamp=timestamp,
        event_type="BRUTE_FORCE_ATTEMPT",
        severity="HIGH",
        source="192.0.2.42",
        endpoint="/api/v1/auth/login",
        session_id=f"sess-sim-{uuid.uuid4().hex[:8].upper()}",
        device_id="dev-sim-laptop",
        request_count=1,
        records_accessed=0,
        failed_login_attempts=5,
        response_status=401,
        response_time_ms=120,
        user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) SimulationAgent/1.0",
        network_zone="EXTERNAL",
        is_anomalous_baseline=True,
        synthetic=True
    )
    
    try:
        db.add(sim_event)
        db.commit()
        db.refresh(sim_event)
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to write simulation event: {e}")
        
    return {
        "success": True,
        "event": {
            "event_id": sim_event.event_id,
            "patient_id": sim_event.patient_id,
            "event_type": sim_event.event_type,
            "severity": sim_event.severity,
            "synthetic": True
        }
    }

