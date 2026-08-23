import json
import asyncio
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Body
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from app.api.deps import get_db
from app.db.models import Device, DeviceTimelineEvent, DeviceAttackSession, DeviceQuarantineAction
from app.devices.telemetry_engine import telemetry_manager

router = APIRouter()

@router.get("/devices")
def get_all_devices(db: Session = Depends(get_db)):
    """
    Returns live state, risk scores, ML breakdown, and threat class for all medical devices.
    """
    devices = db.query(Device).order_by(Device.device_id).all()
    results = []
    for d in devices:
        cached = telemetry_manager.device_cache.get(d.device_id)
        if cached:
            results.append(cached)
        else:
            # Fallback reading from DB
            reasons = []
            try:
                reasons = json.loads(d.detection_reasons) if d.detection_reasons else []
            except Exception:
                pass
            results.append({
                "device_id": d.device_id,
                "device_name": d.device_name,
                "device_type": d.device_type,
                "ip_address": d.ip_address,
                "vlan": d.vlan,
                "location": d.location,
                "status": d.status,
                "risk_score": d.risk_score,
                "threat_class": d.threat_class,
                "fec_score": d.fec_score,
                "ocsvm_score": d.ocsvm_score,
                "iforest_score": d.iforest_score,
                "xgboost_score": d.xgboost_score,
                "model_agreement": d.model_agreement,
                "evidence_strength": d.evidence_strength,
                "detection_reasons": reasons,
                "is_under_attack": d.is_under_attack,
                "active_attack_type": d.active_attack_type,
                "attack_intensity": d.attack_intensity,
                "is_quarantined": d.is_quarantined,
                "quarantine_time": d.quarantine_time,
                "quarantine_reason": d.quarantine_reason,
                "last_seen": d.last_seen.isoformat() if d.last_seen else None
            })
    return results


@router.get("/devices/{device_id}")
def get_device_details(device_id: str, db: Session = Depends(get_db)):
    """
    Returns detailed live telemetry, current 15-D feature vector, and ML status for a specific device.
    """
    device_id = device_id.upper()
    cached = telemetry_manager.device_cache.get(device_id)
    if cached:
        return cached
        
    dev = db.query(Device).filter(Device.device_id == device_id).first()
    if not dev:
        raise HTTPException(status_code=404, detail=f"Device {device_id} not found")
        
    reasons = []
    try:
        reasons = json.loads(dev.detection_reasons) if dev.detection_reasons else []
    except Exception:
        pass
        
    return {
        "device_id": dev.device_id,
        "device_name": dev.device_name,
        "device_type": dev.device_type,
        "ip_address": dev.ip_address,
        "vlan": dev.vlan,
        "location": dev.location,
        "status": dev.status,
        "risk_score": dev.risk_score,
        "threat_class": dev.threat_class,
        "fec_score": dev.fec_score,
        "ocsvm_score": dev.ocsvm_score,
        "iforest_score": dev.iforest_score,
        "xgboost_score": dev.xgboost_score,
        "model_agreement": dev.model_agreement,
        "evidence_strength": dev.evidence_strength,
        "detection_reasons": reasons,
        "is_under_attack": dev.is_under_attack,
        "active_attack_type": dev.active_attack_type,
        "attack_intensity": dev.attack_intensity,
        "is_quarantined": dev.is_quarantined,
        "quarantine_time": dev.quarantine_time,
        "quarantine_reason": dev.quarantine_reason,
        "last_seen": dev.last_seen.isoformat() if dev.last_seen else None
    }


@router.get("/devices/{device_id}/telemetry-history")
def get_device_telemetry_history(device_id: str):
    """
    Returns time-series history (up to last 30 frames) for real-time frontend charts.
    """
    device_id = device_id.upper()
    history = telemetry_manager.telemetry_history.get(device_id, [])
    return history


@router.get("/devices/{device_id}/timeline")
def get_device_timeline(device_id: str, db: Session = Depends(get_db)):
    """
    Returns dynamic chronological event log for the selected device.
    """
    device_id = device_id.upper()
    events = db.query(DeviceTimelineEvent).filter(
        DeviceTimelineEvent.device_id == device_id
    ).order_by(DeviceTimelineEvent.id.desc()).limit(50).all()
    
    return [
        {
            "id": e.id,
            "device_id": e.device_id,
            "timestamp": e.timestamp,
            "event_type": e.event_type,
            "severity": e.severity,
            "description": e.description,
            "ml_attribution": e.ml_attribution
        }
        for e in events
    ]


@router.post("/devices/{device_id}/attack/start")
def start_device_attack(device_id: str, payload: Dict[str, Any] = Body(...)):
    """
    Launches a controlled simulated attack against the target device.
    Supported types: BRUTE_FORCE, RECONNAISSANCE, PRIVILEGE_ABUSE, SUSPICIOUS_DATA_ACCESS, DATA_EXFILTRATION.
    """
    attack_type = payload.get("attack_type", "DATA_EXFILTRATION")
    intensity = payload.get("intensity", "Medium")
    
    res = telemetry_manager.start_attack(device_id, attack_type, intensity)
    return res


@router.post("/devices/{device_id}/attack/stop")
def stop_device_attack(device_id: str):
    """
    Stops the active attack simulation on the target device.
    """
    res = telemetry_manager.stop_attack(device_id)
    return res


@router.post("/devices/{device_id}/quarantine")
def quarantine_device_endpoint(device_id: str, payload: Dict[str, Any] = Body(default={})):
    """
    Engages simulated network port quarantine on the device.
    """
    reason = payload.get("reason", "Operator initiated quarantine via HealthShield SOC")
    res = telemetry_manager.quarantine_device(device_id, reason)
    return res


@router.post("/devices/{device_id}/unquarantine")
def unquarantine_device_endpoint(device_id: str):
    """
    Restores the quarantined device to normal network connectivity.
    """
    res = telemetry_manager.unquarantine_device(device_id)
    return res


@router.get("/devices/stream")
async def stream_device_updates():
    """
    Server-Sent Events (SSE) stream broadcasting real-time device updates to the UI.
    """
    queue = asyncio.Queue()
    telemetry_manager.subscribers.append(queue)
    
    async def event_generator():
        try:
            # First send immediate current cache
            initial_data = list(telemetry_manager.device_cache.values())
            if initial_data:
                yield f"data: {json.dumps(initial_data)}\n\n"
                
            while True:
                data = await queue.get()
                yield f"data: {data}\n\n"
        except asyncio.CancelledError:
            pass
        finally:
            if queue in telemetry_manager.subscribers:
                telemetry_manager.subscribers.remove(queue)

    return StreamingResponse(event_generator(), media_type="text/event-stream")
