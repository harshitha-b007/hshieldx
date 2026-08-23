from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Dict, Any
from pydantic import BaseModel
import datetime

from app.api.deps import get_db
from app.db.models import AuditLog
from app.security_engine.judge_wow_engine import get_judge_wow_data

router = APIRouter()

class InvestigatorSubmission(BaseModel):
    hypothesis_id: str # A, B, C, or D
    user_notes: str = ""

class ContainmentRequest(BaseModel):
    action_type: str = "ISOLATE_WORKSTATION" # ISOLATE_WORKSTATION, BLOCK_DATABASE, DO_NOTHING
    target_asset: str = "Staff-PC-07"

@router.get("/judge-wow/{incident_id}")
@router.get("/incidents/{incident_id}/judge-wow")
def get_incident_judge_wow(incident_id: str = "HSX-042", db: Session = Depends(get_db)):
    return get_judge_wow_data(incident_id=incident_id)

@router.post("/incidents/{incident_id}/investigator-analysis")
def evaluate_investigator_hypothesis(
    incident_id: str,
    payload: InvestigatorSubmission,
    db: Session = Depends(get_db)
):
    wow_data = get_judge_wow_data(incident_id)
    inv_options = wow_data["investigator_mode"]["options"]
    
    selected = next((o for o in inv_options if o["id"] == payload.hypothesis_id), inv_options[0])
    
    audit = AuditLog(
        timestamp=datetime.datetime.utcnow().strftime("%H:%M:%S"),
        user="analyst@hospital-demo.org",
        action="INVESTIGATOR_HYPOTHESIS_SUBMITTED",
        incident_id=incident_id,
        details=f"Hypothesis '{selected['text']}' evaluated. AI compatibility: {selected['compatibility']}%"
    )
    db.add(audit)
    db.commit()

    return {
        "status": "EVALUATED",
        "incident_id": incident_id,
        "selected_hypothesis": selected["text"],
        "is_correct": selected["is_correct"],
        "compatibility_score": selected["compatibility"],
        "supporting_evidence_count": 6,
        "contradicting_evidence_count": 1,
        "reconstructed_attack_chain": [
            "10:24 Normal login (Staff-PC-07)",
            "10:27 Unusual device & missing MFA",
            "10:31 Privilege escalation to NT AUTHORITY\\SYSTEM",
            "10:35 Database bulk query attempt",
            "10:36 Honeypot trap triggered (Fake Pharmacy Server)",
            "10:37 Threat diverted & contained"
        ]
    }

@router.post("/incidents/{incident_id}/simulate-containment")
def simulate_containment_action(
    incident_id: str,
    payload: ContainmentRequest,
    db: Session = Depends(get_db)
):
    timestamp = datetime.datetime.utcnow().strftime("%H:%M:%S")

    if payload.action_type == "ISOLATE_WORKSTATION":
        affected_systems = 1
        clinical_risk = "LOW"
        exposure_reduced = 3
        summary = f"Simulated endpoint isolation executed for {payload.target_asset}. Network port quarantined."
    elif payload.action_type == "BLOCK_DATABASE":
        affected_systems = 2
        clinical_risk = "MEDIUM"
        exposure_reduced = 2
        summary = "Simulated database access rule enforced. SQL queries blocked for suspicious session."
    else:
        affected_systems = 4
        clinical_risk = "HIGH"
        exposure_reduced = 0
        summary = "No containment action taken. Threat path remains active."

    audit = AuditLog(
        timestamp=timestamp,
        user="soc_commander@hospital-demo.org",
        action="CONTAINMENT_SIMULATED",
        incident_id=incident_id,
        details=summary
    )
    db.add(audit)
    db.commit()

    return {
        "status": "CONTAINED",
        "incident_id": incident_id,
        "action_taken": payload.action_type,
        "target_asset": payload.target_asset,
        "blast_radius": {
            "systems_affected": affected_systems,
            "clinical_service_risk": clinical_risk,
            "exposure_reduced_count": exposure_reduced
        },
        "verification": [
            "✓ Endpoint session revoked",
            "✓ Suspicious process terminated",
            "✓ Telemetry & evidence preserved",
            "✓ Real patient records 100% safe"
        ],
        "message": summary
    }
