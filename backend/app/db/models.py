import datetime
from sqlalchemy import Column, String, Integer, Float, Boolean, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.db.database import Base

# =====================================================================
# LIVE MEDICAL DEVICES & TELEMETRY MODELS
# =====================================================================

class Device(Base):
    """
    Live Medical IoT & Healthcare Endpoint Devices
    """
    __tablename__ = "devices"

    device_id = Column(String, primary_key=True, index=True) # e.g. PM-01, IP-08, VENT-04
    device_name = Column(String, nullable=False)
    device_type = Column(String, nullable=False) # Patient Monitor, Infusion Pump, Ventilator, etc.
    ip_address = Column(String, nullable=False)
    vlan = Column(String, nullable=False) # ICU VLAN, MedIoT VLAN, Lab VLAN, etc.
    location = Column(String, default="Main Hospital")
    mac_address = Column(String, default="00:1B:44:11:3A:B7")
    firmware_version = Column(String, default="v3.4.1-sec")
    
    # Live Pipeline Security State
    status = Column(String, default="SECURE") # SECURE, MONITORING, SUSPICIOUS, HIGH RISK, CRITICAL, ISOLATED
    risk_score = Column(Float, default=5.0)
    threat_class = Column(String, default="NORMAL") # NORMAL, RECONNAISSANCE, BRUTE_FORCE, PRIVILEGE_ABUSE, SUSPICIOUS_DATA_ACCESS, DATA_EXFILTRATION
    
    # ML & FEC Breakdown
    fec_score = Column(Float, default=15.0)
    ocsvm_score = Column(Float, default=10.0)
    iforest_score = Column(Float, default=12.0)
    xgboost_score = Column(Float, default=5.0)
    model_agreement = Column(String, default="3/3 AGREE")
    evidence_strength = Column(String, default="LOW")
    detection_reasons = Column(Text, default="[]") # JSON list of strings
    
    # Attack Simulation State
    is_under_attack = Column(Boolean, default=False)
    active_attack_type = Column(String, nullable=True) # e.g. DATA_EXFILTRATION
    attack_intensity = Column(String, nullable=True) # Low, Medium, High
    
    # Quarantine State
    is_quarantined = Column(Boolean, default=False)
    quarantine_time = Column(String, nullable=True)
    quarantine_reason = Column(String, nullable=True)
    previous_risk = Column(Float, nullable=True)
    
    last_seen = Column(DateTime, default=datetime.datetime.utcnow)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    telemetry_events = relationship("DeviceTelemetryEvent", back_populates="device", cascade="all, delete-orphan")
    timeline_events = relationship("DeviceTimelineEvent", back_populates="device", cascade="all, delete-orphan")


class DeviceTelemetryEvent(Base):
    """
    High-Resolution Live Telemetry Events Produced by Medical Devices
    """
    __tablename__ = "device_telemetry_events"

    id = Column(Integer, primary_key=True, autoincrement=True)
    device_id = Column(String, ForeignKey("devices.device_id"), nullable=False, index=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)
    
    # Raw Network & Telemetry Dimensions
    source_ip = Column(String, nullable=False)
    destination_ip = Column(String, nullable=False)
    request_count = Column(Integer, default=1)
    failed_login_count = Column(Integer, default=0)
    records_accessed = Column(Integer, default=0)
    unique_endpoints = Column(Integer, default=1)
    endpoint_discovery_count = Column(Integer, default=0)
    suspicious_download_count = Column(Integer, default=0)
    data_export_count = Column(Integer, default=0)
    privilege_escalation_count = Column(Integer, default=0)
    device_change_count = Column(Integer, default=0)
    night_activity_count = Column(Integer, default=0)
    error_count = Column(Integer, default=0)
    anomalous_event_count = Column(Integer, default=0)
    unique_sessions = Column(Integer, default=1)
    unique_devices = Column(Integer, default=1)
    average_response_time_ms = Column(Float, default=45.0)
    
    # Attack metadata
    is_attack_event = Column(Boolean, default=False)
    attack_type = Column(String, nullable=True)

    device = relationship("Device", back_populates="telemetry_events")


class DeviceTimelineEvent(Base):
    """
    Live Attack and Security Event Log for Medical Devices
    """
    __tablename__ = "device_timeline_events"

    id = Column(Integer, primary_key=True, autoincrement=True)
    device_id = Column(String, ForeignKey("devices.device_id"), nullable=False, index=True)
    timestamp = Column(String, nullable=False)
    event_type = Column(String, nullable=False) # e.g. NORMAL_ACTIVITY, FAILED_LOGIN_SPIKE, ENDPOINT_SCAN, DATA_EXPORT, XGBOOST_ALERT, ISOLATION_EVENT
    severity = Column(String, default="INFO") # INFO, LOW, MEDIUM, HIGH, CRITICAL
    description = Column(String, nullable=False)
    ml_attribution = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    device = relationship("Device", back_populates="timeline_events")


class DeviceAttackSession(Base):
    """
    Audit Trail of Controlled Live Attack Simulations
    """
    __tablename__ = "device_attack_sessions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    device_id = Column(String, nullable=False, index=True)
    attack_type = Column(String, nullable=False) # BRUTE_FORCE, RECONNAISSANCE, PRIVILEGE_ABUSE, SUSPICIOUS_DATA_ACCESS, DATA_EXFILTRATION
    intensity = Column(String, default="Medium") # Low, Medium, High
    status = Column(String, default="ACTIVE") # ACTIVE, STOPPED, QUARANTINED
    started_at = Column(DateTime, default=datetime.datetime.utcnow)
    stopped_at = Column(DateTime, nullable=True)
    peak_risk_score = Column(Float, default=0.0)
    events_emitted = Column(Integer, default=0)


class DeviceQuarantineAction(Base):
    """
    Audit Trail of Simulated Device Quarantines
    """
    __tablename__ = "device_quarantine_actions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    device_id = Column(String, nullable=False, index=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
    reason = Column(String, nullable=False)
    previous_risk = Column(Float, default=0.0)
    status = Column(String, default="ISOLATED") # ISOLATED, RESTORED
    restored_at = Column(DateTime, nullable=True)


class PatientRecord(Base):
    __tablename__ = "patient_records"

    id = Column(String, primary_key=True, index=True) # e.g. P001, P025
    name = Column(String, nullable=False)
    diagnosis = Column(String, nullable=False)
    failed_logins = Column(Integer, default=0)
    requests_per_minute = Column(Integer, default=0)
    records_accessed = Column(Integer, default=0)
    unique_endpoints = Column(Integer, default=0)
    session_duration_min = Column(Integer, default=0)
    device_changes = Column(Integer, default=0)
    error_rate = Column(Float, default=0.0)
    unusual_access_time = Column(Integer, default=0)
    endpoint_enumeration = Column(Integer, default=0)

    # Demographic & Clinical context
    age = Column(Integer, default=45)
    gender = Column(String, default="Unspecified")
    blood_group = Column(String, default="O+")
    doctor = Column(String, default="Dr. Sarah Lin, MD")
    department = Column(String, default="General Medicine")
    status = Column(String, default="Admitted (Active)")
    room = Column(String, default="Ward 3A")
    access_history_json = Column(Text, default="[]")
    clinical_activity_json = Column(Text, default="[]")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)



# =====================================================================
# PATIENT COHORT, FEATURE ENGINE & FEC CORE MODELS (PRESERVED)
# =====================================================================

class Patient(Base):
    """
    HealthTech Shield Synthetic Patient Cohort v1 (HTS-SYN-001) Table
    """
    __tablename__ = "patients"

    id = Column(Integer, primary_key=True, autoincrement=True)
    patient_id = Column(String, unique=True, index=True, nullable=False)
    synthetic = Column(Boolean, default=True, nullable=False)
    display_name = Column(String, nullable=False)
    age = Column(Integer, nullable=False)
    sex = Column(String, nullable=False)
    city = Column(String, nullable=False)
    occupation = Column(String, nullable=False)
    organization = Column(String, nullable=False)
    primary_diagnosis = Column(String, nullable=False)

    device_count = Column(Integer, default=1)
    device_type = Column(String, default="Laptop")
    operating_system = Column(String, default="Windows 11")
    browser_type = Column(String, default="Chrome")
    network_type = Column(String, default="Home WiFi")
    account_age_days = Column(Integer, default=100)
    mfa_enabled = Column(Boolean, default=True)
    last_login_days_ago = Column(Integer, default=1)

    failed_login_attempts = Column(Integer, default=0)
    successful_login_attempts = Column(Integer, default=10)
    requests_per_minute = Column(Integer, default=10)
    session_duration_minutes = Column(Integer, default=30)
    records_accessed = Column(Integer, default=5)
    unique_records_accessed = Column(Integer, default=4)
    unique_endpoints = Column(Integer, default=3)
    api_calls = Column(Integer, default=50)
    error_rate = Column(Float, default=0.01)
    device_changes = Column(Integer, default=0)
    password_reset_count = Column(Integer, default=0)
    unusual_access_time = Column(Boolean, default=False)
    endpoint_enumeration = Column(Boolean, default=False)
    privilege_escalation_attempts = Column(Integer, default=0)
    data_export_events = Column(Integer, default=0)
    suspicious_downloads = Column(Integer, default=0)
    geographic_anomaly = Column(Boolean, default=False)
    session_anomaly = Column(Boolean, default=False)
    security_profile = Column(String, default="LOW")

    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)


class HoneypotSecurityEvent(Base):
    """
    Synthetic Honeypot Security Events Table (security_events)
    """
    __tablename__ = "security_events"

    event_id = Column(String, primary_key=True, index=True, nullable=False)
    patient_id = Column(String, index=True, nullable=False)
    timestamp = Column(String, nullable=False)
    event_type = Column(String, nullable=False)
    severity = Column(String, nullable=False)
    source = Column(String, nullable=False)
    endpoint = Column(String, nullable=False)
    session_id = Column(String, index=True, nullable=False)
    device_id = Column(String, nullable=False)
    request_count = Column(Integer, default=1)
    records_accessed = Column(Integer, default=0)
    failed_login_attempts = Column(Integer, default=0)
    response_status = Column(Integer, default=200)
    response_time_ms = Column(Integer, default=100)
    user_agent = Column(String, default="Mozilla/5.0")
    network_zone = Column(String, default="INTERNAL")
    is_anomalous_baseline = Column(Boolean, default=False)
    synthetic = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class PatientFeature(Base):
    __tablename__ = "patient_features"

    feature_id = Column(Integer, primary_key=True, autoincrement=True)
    patient_id = Column(String, ForeignKey("patients.patient_id"), nullable=False, unique=True, index=True)
    calculated_at = Column(DateTime, default=datetime.datetime.utcnow, nullable=False)
    feature_version = Column(String, default="v1", nullable=False)

    total_events = Column(Integer, default=0, nullable=False)
    normal_login_count = Column(Integer, default=0, nullable=False)
    failed_login_count = Column(Integer, default=0, nullable=False)
    failed_login_rate = Column(Float, default=0.0, nullable=False)
    api_request_count = Column(Integer, default=0, nullable=False)
    request_rate = Column(Float, default=0.0, nullable=False)
    record_access_count = Column(Integer, default=0, nullable=False)
    total_records_accessed = Column(Integer, default=0, nullable=False)
    unique_endpoints = Column(Integer, default=0, nullable=False)
    endpoint_discovery_count = Column(Integer, default=0, nullable=False)
    suspicious_download_count = Column(Integer, default=0, nullable=False)
    data_export_count = Column(Integer, default=0, nullable=False)
    privilege_escalation_count = Column(Integer, default=0, nullable=False)
    device_change_count = Column(Integer, default=0, nullable=False)
    unusual_access_time_count = Column(Integer, default=0, nullable=False)
    error_count = Column(Integer, default=0, nullable=False)
    error_rate = Column(Float, default=0.0, nullable=False)
    unique_sessions = Column(Integer, default=0, nullable=False)
    unique_devices = Column(Integer, default=0, nullable=False)
    average_response_time_ms = Column(Float, default=0.0, nullable=False)
    night_activity_count = Column(Integer, default=0, nullable=False)
    anomalous_event_count = Column(Integer, default=0, nullable=False)

    patient = relationship("Patient")


class PatientFEC(Base):
    __tablename__ = "patient_fec"

    fec_id = Column(Integer, primary_key=True, autoincrement=True)
    patient_id = Column(String, ForeignKey("patients.patient_id"), nullable=False, unique=True, index=True)
    fec_score = Column(Float, nullable=False)
    authentication_component = Column(Float, nullable=False)
    request_access_component = Column(Float, nullable=False)
    record_exposure_component = Column(Float, nullable=False)
    endpoint_anomaly_component = Column(Float, nullable=False)
    data_movement_component = Column(Float, nullable=False)
    device_anomaly_component = Column(Float, nullable=False)
    time_anomaly_component = Column(Float, nullable=False)
    general_anomaly_component = Column(Float, nullable=False)
    fec_version = Column(String, default="v1", nullable=False)
    calculated_at = Column(DateTime, default=datetime.datetime.utcnow, nullable=False)

    patient = relationship("Patient")


# =====================================================================
# DECEPTION & AUDIT MODELS (PRESERVED)
# =====================================================================

class DecoyAsset(Base):
    __tablename__ = "decoy_assets"

    id = Column(String, primary_key=True, index=True) # e.g. DEC-PHARM-01
    name = Column(String, nullable=False)
    asset_type = Column(String, nullable=False)
    department = Column(String, nullable=False)
    is_decoy = Column(Boolean, default=True)
    clinical_criticality = Column(String, default="HIGH")
    risk_score = Column(Float, default=98.5)
    status = Column(String, default="ARMED") # ARMED, TRIGGERED, DEACTIVATED
    ip_address = Column(String, default="")
    interaction_count = Column(Integer, default=0)
    last_interaction = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class DeceptionEvent(Base):
    __tablename__ = "deception_events"

    id = Column(String, primary_key=True, index=True)
    incident_id = Column(String, nullable=False)
    timestamp = Column(String, nullable=False)
    source_asset = Column(String, nullable=False)
    target_decoy_id = Column(String, nullable=False)
    event_type = Column(String, default="DECOY_TRIGGERED")
    severity = Column(String, default="CRITICAL")
    confidence = Column(Float, default=0.998)
    details = Column(Text, default="")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    timestamp = Column(String, nullable=False)
    user = Column(String, default="investigator@hospital-demo.org")
    action = Column(String, nullable=False)
    incident_id = Column(String, default="")
    details = Column(Text, default="")
