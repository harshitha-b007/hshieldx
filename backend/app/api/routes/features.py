from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api.deps import get_db
from app.db.models import PatientFeature, AuditLog, HoneypotSecurityEvent
from app.security_engine.feature_engine import (
    calculate_all_patient_features,
    validate_all_patient_features,
    calculate_single_patient_features
)
import datetime

router = APIRouter()

@router.get("/features/patients")
def get_all_patient_features(db: Session = Depends(get_db)):
    """
    Returns the calculated features for all patients.
    """
    features = db.query(PatientFeature).all()
    # If no features exist, calculate them on the fly
    if not features:
        calculate_all_patient_features(db)
        features = db.query(PatientFeature).all()
        
    return features

@router.get("/features/patients/{patient_id}")
def get_patient_feature(patient_id: str, db: Session = Depends(get_db)):
    """
    Returns the feature vector for one patient.
    """
    feature = db.query(PatientFeature).filter(PatientFeature.patient_id == patient_id).first()
    if not feature:
        # Try to calculate if missing
        calculate_all_patient_features(db)
        feature = db.query(PatientFeature).filter(PatientFeature.patient_id == patient_id).first()
        if not feature:
            raise HTTPException(status_code=404, detail=f"Patient features not found for ID: {patient_id}")
    return feature

@router.post("/features/recalculate")
def recalculate_features(db: Session = Depends(get_db)):
    """
    Recalculates features from the existing security_events table.
    Does not generate new events.
    """
    # Trigger recalculation
    calculate_all_patient_features(db)
    
    # Run validation
    validation_res = validate_all_patient_features(db)
    
    # Create audit log
    audit = AuditLog(
        timestamp=datetime.datetime.utcnow().isoformat(),
        user="system@healthshield-x.org",
        action="FEATURES_RECALCULATED",
        incident_id="",
        details=f"Recalculated behavioral features for all 30 patients. Status: {validation_res['status_text']}."
    )
    db.add(audit)
    db.commit()
    
    return validation_res


from pydantic import BaseModel
from typing import Optional
import json

class RecomputeRequest(BaseModel):
    event_id: Optional[str] = None

@router.post("/features/recompute/{patient_id}")
def recompute_patient_features(patient_id: str, req: Optional[RecomputeRequest] = None, db: Session = Depends(get_db)):
    patient_id = patient_id.upper()
    
    try:
        updated_features = calculate_single_patient_features(patient_id, db)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
        
    # Get associated event_id
    event_id = None
    if req and req.event_id:
        event_id = req.event_id
    else:
        # Lookup latest synthetic event
        latest_evt = db.query(HoneypotSecurityEvent).filter(
            HoneypotSecurityEvent.patient_id == patient_id,
            HoneypotSecurityEvent.synthetic == True
        ).order_by(HoneypotSecurityEvent.timestamp.desc()).first()
        if latest_evt:
            event_id = latest_evt.event_id
            
    if not event_id:
        event_id = "UNKNOWN"
        
    # Record audit log
    recomp_time = datetime.datetime.utcnow().isoformat()
    audit_details = {
        "patient_id": patient_id,
        "event_id": event_id,
        "feature_recomputation_timestamp": recomp_time
    }
    
    audit = AuditLog(
        timestamp=recomp_time,
        user="simulation-engine@healthshield-x.org",
        action="FEATURE_RECOMPUTATION_SYNTHETIC",
        incident_id="",
        details=json.dumps(audit_details)
    )
    db.add(audit)
    db.commit()
    
    # Reload from database to ensure fresh session state
    db.refresh(updated_features)
    
    return updated_features

