from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api.deps import get_db
from app.db.models import PatientFEC, Patient, PatientFeature, AuditLog
from app.security_engine.fec_engine import (
    calculate_all_patient_fec,
    validate_fec_dataset
)
import datetime

router = APIRouter()

@router.get("/fec/patients")
def get_all_patient_fec(db: Session = Depends(get_db)):
    """
    Returns patient FEC records for all patients, joined with patient display name.
    """
    records = db.query(PatientFEC).all()
    # Calculate on-the-fly if not present
    if not records:
        calculate_all_patient_fec(db)
        records = db.query(PatientFEC).all()
        
    result = []
    for rec in records:
        patient = db.query(Patient).filter(Patient.patient_id == rec.patient_id).first()
        result.append({
            "patient_id": rec.patient_id,
            "display_name": patient.display_name if patient else "Unknown Patient",
            "fec_score": rec.fec_score,
            "authentication_component": rec.authentication_component,
            "request_access_component": rec.request_access_component,
            "record_exposure_component": rec.record_exposure_component,
            "endpoint_anomaly_component": rec.endpoint_anomaly_component,
            "data_movement_component": rec.data_movement_component,
            "device_anomaly_component": rec.device_anomaly_component,
            "time_anomaly_component": rec.time_anomaly_component,
            "general_anomaly_component": rec.general_anomaly_component,
            "fec_version": rec.fec_version,
            "calculated_at": rec.calculated_at.isoformat() if rec.calculated_at else None
        })
    return result

@router.get("/fec/patients/{patient_id}")
def get_patient_fec_detail(patient_id: str, db: Session = Depends(get_db)):
    """
    Returns detailed FEC breakdown and dynamic explanation for a single patient.
    """
    rec = db.query(PatientFEC).filter(PatientFEC.patient_id == patient_id).first()
    if not rec:
        # Calculate on-the-fly if missing
        calculate_all_patient_fec(db)
        rec = db.query(PatientFEC).filter(PatientFEC.patient_id == patient_id).first()
        if not rec:
            raise HTTPException(status_code=404, detail=f"FEC record not found for patient {patient_id}")
            
    patient = db.query(Patient).filter(Patient.patient_id == patient_id).first()
    feat = db.query(PatientFeature).filter(PatientFeature.patient_id == patient_id).first()
    
    if not feat:
        raise HTTPException(status_code=404, detail=f"Feature extraction data not found for patient {patient_id}")
        
    # Map component scores
    components = {
        "Authentication": rec.authentication_component,
        "Request / Access": rec.request_access_component,
        "Record Exposure": rec.record_exposure_component,
        "Endpoint Anomaly": rec.endpoint_anomaly_component,
        "Data Movement": rec.data_movement_component,
        "Device Anomaly": rec.device_anomaly_component,
        "Time Anomaly": rec.time_anomaly_component,
        "General Anomaly": rec.general_anomaly_component
    }
    
    # Sort descending by score to identify top 3 contributors
    sorted_components = sorted(components.items(), key=lambda item: item[1], reverse=True)
    top_3 = [name for name, score in sorted_components[:3]]
    
    # Compile dynamic explanations for top 3 components based on raw features
    explanation_mapping = {
        "Record Exposure": lambda f: [f"{f.total_records_accessed} records accessed"],
        "Endpoint Anomaly": lambda f: [
            f"{f.unique_endpoints} unique endpoints",
            f"{f.endpoint_discovery_count} endpoint discovery events"
        ],
        "Data Movement": lambda f: [
            line for line in [
                f"{f.data_export_count} data exports" if f.data_export_count > 0 else None,
                f"{f.suspicious_download_count} suspicious downloads" if f.suspicious_download_count > 0 else None,
                f"{f.privilege_escalation_count} privilege escalation attempts" if f.privilege_escalation_count > 0 else None
            ] if line is not None
        ] if (f.data_export_count > 0 or f.suspicious_download_count > 0 or f.privilege_escalation_count > 0) else [
            "0 data exports",
            "0 suspicious downloads",
            "0 privilege escalation attempts"
        ],
        "Authentication": lambda f: [f"{f.failed_login_count} failed logins"],
        "Request / Access": lambda f: [f"{f.request_rate:.2f} requests/hour"],
        "Device Anomaly": lambda f: [f"{f.device_change_count} device changes"],
        "Time Anomaly": lambda f: [f"{f.night_activity_count} night activity events"],
        "General Anomaly": lambda f: [
            f"{f.error_rate * 100:.1f}% error rate",
            f"{f.anomalous_event_count} anomalous events"
        ]
     }
    
    explanations = []
    for comp in top_3:
        if comp in explanation_mapping:
            explanations.extend(explanation_mapping[comp](feat))
            
    return {
        "patient_id": rec.patient_id,
        "display_name": patient.display_name if patient else "Unknown Patient",
        "primary_diagnosis": patient.primary_diagnosis if patient else "N/A",
        "fec_score": rec.fec_score,
        "components": components,
        "top_contributors": top_3,
        "explanations": explanations,
        "fec_version": rec.fec_version,
        "calculated_at": rec.calculated_at.isoformat() if rec.calculated_at else None
    }

@router.post("/fec/recalculate")
def recalculate_patient_fec(db: Session = Depends(get_db)):
    """
    Recalculates patient FEC scores using the current Feature Extraction data.
    """
    # Trigger recalculation
    calculate_all_patient_fec(db)
    
    # Run validation
    validation_res = validate_fec_dataset(db)
    
    # Log audit event
    audit = AuditLog(
        timestamp=datetime.datetime.utcnow().isoformat(),
        user="system@healthshield-x.org",
        action="FEC_RECALCULATED",
        incident_id="",
        details=f"Recalculated Feature Exposure Composite for all 30 patients. Status: {validation_res['status_text']}."
    )
    db.add(audit)
    db.commit()
    
    return validation_res
