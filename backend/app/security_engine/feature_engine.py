import datetime
import math
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.db.models import Patient, HoneypotSecurityEvent, PatientFeature

# Clearly document definitions and time windows
NIGHT_START_HOUR = 22  # 10:00 PM
NIGHT_END_HOUR = 6     # 06:00 AM
DEFAULT_OBSERVATION_WINDOW_HOURS = 720.0  # 30 days fallback

def calculate_all_patient_features(db: Session):
    """
    Recalculates behavioral features for all patients from the existing security_events table.
    Updates or inserts records into the patient_features table.
    """
    patients = db.query(Patient).all()
    for patient in patients:
        calculate_single_patient_features(patient.patient_id, db)


def calculate_single_patient_features(pid: str, db: Session) -> PatientFeature:
    """
    Recalculates behavioral features for a single patient from the existing security_events table.
    Updates or inserts record into the patient_features table.
    """
    patient = db.query(Patient).filter(Patient.patient_id == pid.upper()).first()
    if not patient:
        raise ValueError(f"Patient {pid} not found.")
        
    events = db.query(HoneypotSecurityEvent).filter(HoneypotSecurityEvent.patient_id == pid.upper()).all()
    total_evts = len(events)
    
    # 1. Counts of specific event types
    normal_login = 0
    failed_login = 0
    api_request = 0
    record_access = 0
    endpoint_discovery = 0
    suspicious_download = 0
    data_export = 0
    privilege_escalation = 0
    device_change = 0
    unusual_access_time = 0
    error_cnt = 0
    anomalous_evt_cnt = 0
    night_activity = 0
    
    # Totals and distinct lists
    records_accessed_sum = 0
    endpoints_set = set()
    sessions_set = set()
    devices_set = set()
    response_times = []
    
    timestamps = []
    
    for evt in events:
        etype = evt.event_type.upper() if evt.event_type else ""
        
        if etype == 'NORMAL_LOGIN':
            normal_login += 1
        elif etype in ['FAILED_LOGIN', 'BRUTE_FORCE_ATTEMPT']:
            failed_login += 1
        elif etype == 'API_REQUEST':
            api_request += 1
        elif etype == 'RECORD_ACCESS':
            record_access += 1
        elif etype == 'ENDPOINT_DISCOVERY':
            endpoint_discovery += 1
        elif etype == 'SUSPICIOUS_DOWNLOAD':
            suspicious_download += 1
        elif etype == 'DATA_EXPORT':
            data_export += 1
        elif etype == 'PRIVILEGE_ESCALATION_ATTEMPT':
            privilege_escalation += 1
        elif etype == 'DEVICE_CHANGE':
            device_change += 1
        elif etype == 'UNUSUAL_ACCESS_TIME':
            unusual_access_time += 1
            
        # Records accessed
        if evt.records_accessed:
            records_accessed_sum += evt.records_accessed
            
        # Distinct counts
        if evt.endpoint:
            endpoints_set.add(evt.endpoint)
        if evt.session_id:
            sessions_set.add(evt.session_id)
        if evt.device_id:
            devices_set.add(evt.device_id)
            
        # Response times
        if evt.response_time_ms is not None:
            response_times.append(evt.response_time_ms)
            
        # Errors
        if evt.response_status and evt.response_status >= 400:
            error_cnt += 1
            
        # Anomalies
        if evt.is_anomalous_baseline:
            anomalous_evt_cnt += 1
            
        # Timestamps
        if evt.timestamp:
            timestamps.append(evt.timestamp)
            try:
                # Check night activity window (22:00 - 06:00 inclusive)
                dt = datetime.datetime.fromisoformat(evt.timestamp).replace(tzinfo=None)
                if dt.hour >= NIGHT_START_HOUR or dt.hour < NIGHT_END_HOUR:
                    night_activity += 1
            except ValueError:
                pass
                
    # Calculate Rates and Averages
    auth_attempts = normal_login + failed_login
    failed_login_rate = failed_login / max(auth_attempts, 1)
    error_rate = error_cnt / max(total_evts, 1)
    avg_resp_time = sum(response_times) / max(len(response_times), 1) if response_times else 0.0
    
    # Calculate observed duration in hours
    observed_duration_hours = 0.0
    if len(timestamps) >= 2:
        try:
            parsed_ts = [datetime.datetime.fromisoformat(ts).replace(tzinfo=None) for ts in timestamps]
            min_t = min(parsed_ts)
            max_t = max(parsed_ts)
            observed_duration_hours = (max_t - min_t).total_seconds() / 3600.0
        except ValueError:
            pass
            
    # If observed duration is invalid or 0, fallback to fixed observation window
    if observed_duration_hours <= 0:
        observed_duration_hours = DEFAULT_OBSERVATION_WINDOW_HOURS
        
    request_rate = api_request / observed_duration_hours
    
    # Save or update in database
    feat = db.query(PatientFeature).filter(PatientFeature.patient_id == pid.upper()).first()
    if not feat:
        feat = PatientFeature(patient_id=pid.upper())
        db.add(feat)
        
    feat.calculated_at = datetime.datetime.utcnow()
    feat.feature_version = "v1"
    
    feat.total_events = total_evts
    feat.normal_login_count = normal_login
    feat.failed_login_count = failed_login
    feat.failed_login_rate = failed_login_rate
    feat.api_request_count = api_request
    feat.request_rate = request_rate
    feat.record_access_count = record_access
    feat.total_records_accessed = records_accessed_sum
    feat.unique_endpoints = len(endpoints_set)
    feat.endpoint_discovery_count = endpoint_discovery
    feat.suspicious_download_count = suspicious_download
    feat.data_export_count = data_export
    feat.privilege_escalation_count = privilege_escalation
    feat.device_change_count = device_change
    feat.unusual_access_time_count = unusual_access_time
    feat.error_count = error_cnt
    feat.error_rate = error_rate
    feat.unique_sessions = len(sessions_set)
    feat.unique_devices = len(devices_set)
    feat.average_response_time_ms = avg_resp_time
    feat.night_activity_count = night_activity
    feat.anomalous_event_count = anomalous_evt_cnt
    
    db.commit()
    return feat


def validate_all_patient_features(db: Session):
    """
    Validates the generated features dataset.
    Returns validation diagnostics dictionary.
    """
    # 1. Total patients from patients table
    all_patients = db.query(Patient.patient_id).all()
    patient_ids = {p.patient_id for p in all_patients}
    patient_count = len(patient_ids)
    
    # 2. Total feature records
    feature_records = db.query(PatientFeature).all()
    feature_count = len(feature_records)
    
    invalid_references = 0
    missing_feature_values = 0
    
    for feat in feature_records:
        # Check invalid reference
        if feat.patient_id not in patient_ids:
            invalid_references += 1
            
        # Check required fields are not null
        fields_to_check = [
            feat.total_events, feat.normal_login_count, feat.failed_login_count,
            feat.failed_login_rate, feat.api_request_count, feat.request_rate,
            feat.record_access_count, feat.total_records_accessed, feat.unique_endpoints,
            feat.endpoint_discovery_count, feat.suspicious_download_count, feat.data_export_count,
            feat.privilege_escalation_count, feat.device_change_count, feat.unusual_access_time_count,
            feat.error_count, feat.error_rate, feat.unique_sessions, feat.unique_devices,
            feat.average_response_time_ms, feat.night_activity_count, feat.anomalous_event_count
        ]
        
        for val in fields_to_check:
            if val is None:
                missing_feature_values += 1
            elif isinstance(val, (int, float)):
                # Ensure counts are non-negative
                if isinstance(val, int) and val < 0:
                    missing_feature_values += 1
                # Ensure rates and averages are finite
                if isinstance(val, float) and (math.isnan(val) or math.isinf(val) or val < 0):
                    missing_feature_values += 1

    valid = (
        patient_count == 30 and 
        feature_count == 30 and 
        invalid_references == 0 and 
        missing_feature_values == 0
    )
    
    status_text = "● FEATURE DATASET VALID" if valid else "● FEATURE DATASET INVALID"
    
    return {
        "valid": valid,
        "patients": patient_count,
        "feature_records": feature_count,
        "invalid_references": invalid_references,
        "missing_feature_values": missing_feature_values,
        "status_text": status_text
    }
