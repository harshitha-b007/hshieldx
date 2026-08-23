import json
import datetime
from sqlalchemy.orm import Session
from app.db.models import (
    Device, DeviceTimelineEvent, DecoyAsset, Patient
)
from app.security_engine.deception_engine.decoy_manager import DEFAULT_DECOYS
from app.db.synthetic_cohort_v1 import SYNTHETIC_PATIENTS_COHORT_V1

INITIAL_DEVICES = [
    {
        "device_id": "PM-01",
        "device_name": "Patient Monitor PM-01",
        "device_type": "Patient Monitor",
        "ip_address": "10.10.3.11",
        "vlan": "ICU VLAN",
        "location": "ICU Ward 4A (Bed 01)",
        "mac_address": "00:1B:44:11:3A:B1",
        "firmware_version": "v4.1.2-icu",
        "status": "SECURE",
        "risk_score": 6.5,
        "threat_class": "NORMAL",
        "fec_score": 96.0,
        "ocsvm_score": 7.2,
        "iforest_score": 8.0,
        "xgboost_score": 4.5,
        "model_agreement": "3/3 AGREE",
        "evidence_strength": "LOW",
        "detection_reasons": json.dumps(["Normal telemetry baseline", "Stable heartbeat & vital streams"])
    },
    {
        "device_id": "PM-04",
        "device_name": "Patient Monitor PM-04",
        "device_type": "Patient Monitor",
        "ip_address": "10.10.3.14",
        "vlan": "ICU VLAN",
        "location": "ICU Ward 4B (Bed 04)",
        "mac_address": "00:1B:44:11:3A:B4",
        "firmware_version": "v4.1.2-icu",
        "status": "SECURE",
        "risk_score": 8.0,
        "threat_class": "NORMAL",
        "fec_score": 94.5,
        "ocsvm_score": 9.1,
        "iforest_score": 10.4,
        "xgboost_score": 5.2,
        "model_agreement": "3/3 AGREE",
        "evidence_strength": "LOW",
        "detection_reasons": json.dumps(["Normal telemetry baseline", "Continuous pulse oximetry sync"])
    },
    {
        "device_id": "IP-08",
        "device_name": "Smart Infusion Pump IP-08",
        "device_type": "Infusion Pump",
        "ip_address": "10.10.3.88",
        "vlan": "MedIoT VLAN",
        "location": "Ward 2C (Room 214)",
        "mac_address": "00:1B:44:11:3A:88",
        "firmware_version": "v2.8.9-drugsafe",
        "status": "SECURE",
        "risk_score": 7.2,
        "threat_class": "NORMAL",
        "fec_score": 95.0,
        "ocsvm_score": 8.0,
        "iforest_score": 8.5,
        "xgboost_score": 5.0,
        "model_agreement": "3/3 AGREE",
        "evidence_strength": "LOW",
        "detection_reasons": json.dumps(["Normal dosing rate telemetry", "Verified dosage library"])
    },
    {
        "device_id": "VENT-04",
        "device_name": "Critical Care Ventilator Unit 04",
        "device_type": "Ventilator",
        "ip_address": "10.10.3.40",
        "vlan": "ICU VLAN",
        "location": "ICU Ward 4B (Bed 02)",
        "mac_address": "00:1B:44:11:3A:40",
        "firmware_version": "v5.0.1-resp",
        "status": "SECURE",
        "risk_score": 4.8,
        "threat_class": "NORMAL",
        "fec_score": 98.0,
        "ocsvm_score": 5.0,
        "iforest_score": 6.1,
        "xgboost_score": 3.2,
        "model_agreement": "3/3 AGREE",
        "evidence_strength": "LOW",
        "detection_reasons": json.dumps(["High integrity respiratory telemetry", "Airflow parameters stable"])
    },
    {
        "device_id": "ECG-02",
        "device_name": "12-Lead ECG Telemetry Unit 02",
        "device_type": "ECG Monitor",
        "ip_address": "10.10.2.55",
        "vlan": "ER/Cardio VLAN",
        "location": "Cardiology Trauma Suite 02",
        "mac_address": "00:1B:44:11:3A:55",
        "firmware_version": "v3.2.0-cardio",
        "status": "SECURE",
        "risk_score": 9.1,
        "threat_class": "NORMAL",
        "fec_score": 92.0,
        "ocsvm_score": 10.2,
        "iforest_score": 11.5,
        "xgboost_score": 6.0,
        "model_agreement": "3/3 AGREE",
        "evidence_strength": "LOW",
        "detection_reasons": json.dumps(["Continuous waveform transmission", "Telemetry server synced"])
    },
    {
        "device_id": "LAB-03",
        "device_name": "Automated Hematology Analyzer LAB-03",
        "device_type": "Laboratory Analyzer",
        "ip_address": "10.10.4.30",
        "vlan": "Lab VLAN",
        "location": "Central Pathology Lab",
        "mac_address": "00:1B:44:11:3A:30",
        "firmware_version": "v6.1.4-lis",
        "status": "SECURE",
        "risk_score": 11.4,
        "threat_class": "NORMAL",
        "fec_score": 91.0,
        "ocsvm_score": 12.0,
        "iforest_score": 13.1,
        "xgboost_score": 7.5,
        "model_agreement": "3/3 AGREE",
        "evidence_strength": "LOW",
        "detection_reasons": json.dumps(["LIS batch sync active", "Standard reagent audit"])
    },
    {
        "device_id": "IMG-05",
        "device_name": "DICOM Imaging Workstation IMG-05",
        "device_type": "Imaging Workstation",
        "ip_address": "10.10.4.72",
        "vlan": "Imaging VLAN",
        "location": "Radiology Suite B",
        "mac_address": "00:1B:44:11:3A:72",
        "firmware_version": "v4.9.0-pacs",
        "status": "SECURE",
        "risk_score": 12.8,
        "threat_class": "NORMAL",
        "fec_score": 90.0,
        "ocsvm_score": 13.5,
        "iforest_score": 14.0,
        "xgboost_score": 9.2,
        "model_agreement": "3/3 AGREE",
        "evidence_strength": "LOW",
        "detection_reasons": json.dumps(["PACS archive streaming", "Radiologist authenticated"])
    },
    {
        "device_id": "ADM-07",
        "device_name": "Clinical Admin Workstation ADM-07",
        "device_type": "Admin Workstation",
        "ip_address": "10.10.2.14",
        "vlan": "Admin VLAN",
        "location": "Administrative Suite 03",
        "mac_address": "00:1B:44:11:3A:14",
        "firmware_version": "v10.0.22-win11",
        "status": "SECURE",
        "risk_score": 14.2,
        "threat_class": "NORMAL",
        "fec_score": 89.0,
        "ocsvm_score": 15.0,
        "iforest_score": 16.2,
        "xgboost_score": 10.5,
        "model_agreement": "3/3 AGREE",
        "evidence_strength": "LOW",
        "detection_reasons": json.dumps(["Staff EHR portal active", "Endpoint monitoring agent active"])
    }
]

from app.db.models import (
    Device, DeviceTimelineEvent, DecoyAsset, Patient, PatientRecord
)
from app.ml.dataset_generator import PATIENTS_30_DATA

def seed_database(db: Session):
    # 1. Seed HTS-SYN-001 Cohort Patients Table (for ML Core)
    for pdata in SYNTHETIC_PATIENTS_COHORT_V1:
        if not db.query(Patient).filter(Patient.patient_id == pdata["patient_id"]).first():
            db.add(Patient(**pdata))
    db.commit()

    # Seed 30 Synthetic Patient Records
    for pdata in PATIENTS_30_DATA:
        if not db.query(PatientRecord).filter(PatientRecord.id == pdata["id"]).first():
            db.add(PatientRecord(
                id=pdata["id"],
                name=pdata["name"],
                diagnosis=pdata["diagnosis"],
                failed_logins=pdata["failed_logins"],
                requests_per_minute=pdata["requests_per_minute"],
                records_accessed=pdata["records_accessed"],
                unique_endpoints=pdata["unique_endpoints"],
                session_duration_min=pdata["session_duration_min"],
                device_changes=pdata["device_changes"],
                error_rate=pdata["error_rate"],
                unusual_access_time=pdata["unusual_access_time"],
                endpoint_enumeration=pdata["endpoint_enumeration"],
                age=pdata["age"],
                gender=pdata["gender"],
                blood_group=pdata["blood_group"],
                doctor=pdata["doctor"],
                department=pdata["department"],
                status="Admitted (Active)",
                room=f"Ward {pdata['id'][-2:]}",
                access_history_json=json.dumps([
                    {"timestamp": "10:30:15", "user": "doctor_demo", "action": "VIEW_PATIENT_RECORD", "status": "Authorized"}
                ]),
                clinical_activity_json=json.dumps([
                    {"timestamp": "09:00:00", "activity": f"Vitals & {pdata['diagnosis']} check", "clinician": pdata["doctor"], "status": "Normal"}
                ])
            ))
    db.commit()

    # 2. Seed Medical Devices
    now_str = datetime.datetime.utcnow().strftime("%H:%M:%S")
    for dev in INITIAL_DEVICES:
        existing = db.query(Device).filter(Device.device_id == dev["device_id"]).first()
        if not existing:
            device_obj = Device(**dev)
            db.add(device_obj)
            db.commit()
            
            # Initial baseline timeline event
            db.add(DeviceTimelineEvent(
                device_id=dev["device_id"],
                timestamp=now_str,
                event_type="NORMAL_ACTIVITY",
                severity="INFO",
                description=f"Device initialized on {dev['vlan']} with verified baseline telemetry.",
                ml_attribution="XGBoost -> NORMAL"
            ))
    db.commit()

    # 3. Seed Decoy Assets if not present
    for decoy_data in DEFAULT_DECOYS:
        if not db.query(DecoyAsset).filter(DecoyAsset.id == decoy_data["id"]).first():
            db.add(DecoyAsset(
                id=decoy_data["id"],
                name=decoy_data["name"],
                asset_type=decoy_data["asset_type"],
                department=decoy_data["department"],
                is_decoy=decoy_data["is_decoy"],
                clinical_criticality=decoy_data["clinical_criticality"],
                risk_score=decoy_data["risk_score"],
                status=decoy_data["status"],
                ip_address=decoy_data["ip_address"],
                interaction_count=decoy_data["interaction_count"],
                last_interaction=decoy_data["last_interaction"]
            ))
    db.commit()
