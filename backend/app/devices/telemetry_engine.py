import os
import json
import time
import random
import asyncio
import datetime
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from app.db.database import SessionLocal
from app.db.models import (
    Device, DeviceTelemetryEvent, DeviceTimelineEvent,
    DeviceAttackSession, DeviceQuarantineAction
)
from app.ml.remote_client import (
    call_remote_ocsvm, call_remote_isolation_forest, call_remote_xgboost
)

class DeviceTelemetryManager:
    def __init__(self):
        self.running = False
        self.active_attacks: Dict[str, Dict[str, Any]] = {}
        # In-memory fast telemetry history per device (last 30 frames for live charts)
        self.telemetry_history: Dict[str, List[Dict[str, Any]]] = {}
        # Event subscribers for SSE/streaming
        self.subscribers: List[asyncio.Queue] = []
        # Last known pipeline result cache
        self.device_cache: Dict[str, Dict[str, Any]] = {}

    def start_attack(self, device_id: str, attack_type: str, intensity: str = "Medium") -> Dict[str, Any]:
        device_id = device_id.upper()
        attack_type = attack_type.upper().replace(" ", "_")
        
        self.active_attacks[device_id] = {
            "attack_type": attack_type,
            "intensity": intensity,
            "started_at": datetime.datetime.utcnow(),
            "events_emitted": 0
        }
        
        # Log to DB
        db: Session = SessionLocal()
        try:
            dev = db.query(Device).filter(Device.device_id == device_id).first()
            if dev:
                dev.is_under_attack = True
                dev.active_attack_type = attack_type
                dev.attack_intensity = intensity
                
                # Add attack session record
                session = DeviceAttackSession(
                    device_id=device_id,
                    attack_type=attack_type,
                    intensity=intensity,
                    status="ACTIVE"
                )
                db.add(session)
                
                # Log timeline event
                now_str = datetime.datetime.utcnow().strftime("%H:%M:%S")
                db.add(DeviceTimelineEvent(
                    device_id=device_id,
                    timestamp=now_str,
                    event_type="ATTACK_SIMULATION_STARTED",
                    severity="HIGH",
                    description=f"Controlled {attack_type} attack simulation launched (Intensity: {intensity}).",
                    ml_attribution="Simulator -> Injected Telemetry"
                ))
                db.commit()
        finally:
            db.close()
            
        return {"status": "SUCCESS", "device_id": device_id, "attack_type": attack_type, "intensity": intensity}

    def stop_attack(self, device_id: str) -> Dict[str, Any]:
        device_id = device_id.upper()
        attack_info = self.active_attacks.pop(device_id, None)
        
        db: Session = SessionLocal()
        try:
            dev = db.query(Device).filter(Device.device_id == device_id).first()
            if dev:
                dev.is_under_attack = False
                dev.active_attack_type = None
                dev.attack_intensity = None
                
                # Update attack session
                sess = db.query(DeviceAttackSession).filter(
                    DeviceAttackSession.device_id == device_id,
                    DeviceAttackSession.status == "ACTIVE"
                ).order_by(DeviceAttackSession.id.desc()).first()
                if sess:
                    sess.status = "STOPPED"
                    sess.stopped_at = datetime.datetime.utcnow()
                    
                now_str = datetime.datetime.utcnow().strftime("%H:%M:%S")
                db.add(DeviceTimelineEvent(
                    device_id=device_id,
                    timestamp=now_str,
                    event_type="ATTACK_SIMULATION_STOPPED",
                    severity="INFO",
                    description="Attack simulation stopped. Telemetry returning toward baseline.",
                    ml_attribution="Simulator -> Baseline Restore"
                ))
                db.commit()
        finally:
            db.close()
            
        return {"status": "STOPPED", "device_id": device_id}

    def quarantine_device(self, device_id: str, reason: str = "SOC Operator manual containment") -> Dict[str, Any]:
        device_id = device_id.upper()
        self.stop_attack(device_id)
        
        db: Session = SessionLocal()
        try:
            dev = db.query(Device).filter(Device.device_id == device_id).first()
            if dev:
                prev_risk = dev.risk_score
                dev.is_quarantined = True
                now_time = datetime.datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S UTC")
                dev.quarantine_time = now_time
                dev.quarantine_reason = reason
                dev.previous_risk = prev_risk
                dev.status = "ISOLATED"
                
                # Audit Action
                db.add(DeviceQuarantineAction(
                    device_id=device_id,
                    reason=reason,
                    previous_risk=prev_risk,
                    status="ISOLATED"
                ))
                
                now_str = datetime.datetime.utcnow().strftime("%H:%M:%S")
                db.add(DeviceTimelineEvent(
                    device_id=device_id,
                    timestamp=now_str,
                    event_type="QUARANTINE_ENGAGED",
                    severity="CRITICAL",
                    description=f"Device placed in simulated network quarantine. Network port isolated. Reason: {reason}",
                    ml_attribution="SOC Containment Action"
                ))
                db.commit()
        finally:
            db.close()
            
        return {"status": "ISOLATED", "device_id": device_id, "quarantine_time": now_time}

    def unquarantine_device(self, device_id: str) -> Dict[str, Any]:
        device_id = device_id.upper()
        
        db: Session = SessionLocal()
        try:
            dev = db.query(Device).filter(Device.device_id == device_id).first()
            if dev:
                dev.is_quarantined = False
                dev.quarantine_time = None
                dev.quarantine_reason = None
                dev.status = "SECURE"
                
                now_str = datetime.datetime.utcnow().strftime("%H:%M:%S")
                db.add(DeviceTimelineEvent(
                    device_id=device_id,
                    timestamp=now_str,
                    event_type="QUARANTINE_LIFTED",
                    severity="INFO",
                    description="Device restored from quarantine. Reconnected to hospital VLAN.",
                    ml_attribution="SOC Administrative Restore"
                ))
                db.commit()
        finally:
            db.close()
            
        return {"status": "RESTORED", "device_id": device_id}

    def generate_raw_telemetry(self, device: Device) -> Dict[str, Any]:
        """
        Generates realistic continuous telemetry for a device.
        Applies baseline fluctuations and attack modifiers.
        """
        is_attack = device.device_id in self.active_attacks
        attack_info = self.active_attacks.get(device.device_id, {})
        attack_type = attack_info.get("attack_type")
        intensity = attack_info.get("intensity", "Medium")
        
        # Multiplier based on intensity
        mult = 1.0
        if intensity == "Low":
            mult = 0.6
        elif intensity == "High":
            mult = 1.6
            
        # Baseline normal values with natural continuous variations
        req_count = random.randint(2, 6)
        failed_logins = 1 if random.random() < 0.04 else 0
        records = random.randint(2, 5)
        endpoints = random.randint(2, 4)
        endpoint_disc = 0
        suspicious_dl = 0
        data_export = 0
        priv_esc = 0
        dev_change = 0
        night_act = 1 if random.random() < 0.1 else 0
        error_cnt = 1 if random.random() < 0.05 else 0
        anom_cnt = 0
        sessions = 1
        devices_cnt = 1
        resp_time = round(random.uniform(35.0, 60.0), 1)
        
        # If device is quarantined, minimal idle heartbeat traffic
        if device.is_quarantined:
            return {
                "device_id": device.device_id,
                "timestamp": datetime.datetime.utcnow().isoformat(),
                "source_ip": device.ip_address,
                "destination_ip": "10.10.0.1",
                "request_count": 1,
                "failed_login_count": 0,
                "records_accessed": 0,
                "unique_endpoints": 1,
                "endpoint_discovery_count": 0,
                "suspicious_download_count": 0,
                "data_export_count": 0,
                "privilege_escalation_count": 0,
                "device_change_count": 0,
                "night_activity_count": 0,
                "error_count": 0,
                "anomalous_event_count": 0,
                "unique_sessions": 1,
                "unique_devices": 1,
                "average_response_time_ms": 20.0,
                "is_attack_event": False,
                "attack_type": None
            }

        # Inject Attack Signals into Raw Telemetry
        if is_attack:
            attack_info["events_emitted"] = attack_info.get("events_emitted", 0) + 1
            
            if attack_type == "BRUTE_FORCE":
                failed_logins += int(random.randint(18, 35) * mult)
                error_cnt += int(random.randint(8, 20) * mult)
                sessions += int(random.randint(4, 8) * mult)
                req_count += int(random.randint(20, 45) * mult)
                resp_time += round(random.uniform(40.0, 90.0) * mult, 1)
                anom_cnt += int(random.randint(3, 7) * mult)
                
            elif attack_type == "RECONNAISSANCE":
                endpoint_disc += int(random.randint(12, 28) * mult)
                endpoints += int(random.randint(10, 22) * mult)
                req_count += int(random.randint(25, 55) * mult)
                error_cnt += int(random.randint(6, 16) * mult)
                anom_cnt += int(random.randint(4, 9) * mult)
                
            elif attack_type == "PRIVILEGE_ABUSE":
                priv_esc += int(random.randint(4, 9) * mult)
                dev_change += int(random.randint(3, 7) * mult)
                sessions += int(random.randint(3, 6) * mult)
                anom_cnt += int(random.randint(5, 12) * mult)
                req_count += int(random.randint(15, 30) * mult)
                
            elif attack_type == "SUSPICIOUS_DATA_ACCESS":
                records += int(random.randint(150, 450) * mult)
                req_count += int(random.randint(25, 60) * mult)
                suspicious_dl += int(random.randint(6, 14) * mult)
                endpoints += int(random.randint(5, 9) * mult)
                anom_cnt += int(random.randint(3, 8) * mult)
                
            elif attack_type == "DATA_EXFILTRATION":
                data_export += int(random.randint(12, 28) * mult)
                suspicious_dl += int(random.randint(16, 38) * mult)
                records += int(random.randint(350, 850) * mult)
                req_count += int(random.randint(35, 80) * mult)
                resp_time += round(random.uniform(70.0, 190.0) * mult, 1)
                anom_cnt += int(random.randint(6, 14) * mult)

        return {
            "device_id": device.device_id,
            "timestamp": datetime.datetime.utcnow().isoformat(),
            "source_ip": device.ip_address,
            "destination_ip": "10.10.1.50",
            "request_count": req_count,
            "failed_login_count": failed_logins,
            "records_accessed": records,
            "unique_endpoints": endpoints,
            "endpoint_discovery_count": endpoint_disc,
            "suspicious_download_count": suspicious_dl,
            "data_export_count": data_export,
            "privilege_escalation_count": priv_esc,
            "device_change_count": dev_change,
            "night_activity_count": night_act,
            "error_count": error_cnt,
            "anomalous_event_count": anom_cnt,
            "unique_sessions": sessions,
            "unique_devices": devices_cnt,
            "average_response_time_ms": resp_time,
            "is_attack_event": is_attack,
            "attack_type": attack_type if is_attack else None
        }

    def compute_15d_features(self, raw: Dict[str, Any]) -> Dict[str, float]:
        """
        Derives the standard 15-Dimensional feature vector required by the ML engines.
        """
        total_logins = max(1, raw["failed_login_count"] + 1)
        failed_login_rate = round(raw["failed_login_count"] / total_logins, 4)
        
        # Scaling rates to standard model feature expectations
        request_rate = round(raw["request_count"] / 60.0, 4)
        total_requests = max(1, raw["request_count"])
        error_rate = round(min(1.0, raw["error_count"] / total_requests), 4)
        
        return {
            "failed_login_rate": float(failed_login_rate),
            "request_rate": float(request_rate),
            "total_records_accessed": float(raw["records_accessed"]),
            "unique_endpoints": float(raw["unique_endpoints"]),
            "endpoint_discovery_count": float(raw["endpoint_discovery_count"]),
            "suspicious_download_count": float(raw["suspicious_download_count"]),
            "data_export_count": float(raw["data_export_count"]),
            "privilege_escalation_count": float(raw["privilege_escalation_count"]),
            "device_change_count": float(raw["device_change_count"]),
            "night_activity_count": float(raw["night_activity_count"]),
            "error_rate": float(error_rate),
            "anomalous_event_count": float(raw["anomalous_event_count"]),
            "unique_sessions": float(raw["unique_sessions"]),
            "unique_devices": float(raw["unique_devices"]),
            "average_response_time_ms": float(raw["average_response_time_ms"])
        }

    def process_pipeline_for_device(self, device: Device, raw: Dict[str, Any]) -> Dict[str, Any]:
        """
        Passes live device telemetry through 15-D Feature Engine -> FEC -> OCSVM + iForest + XGBoost -> Fusion Engine.
        """
        feat_dict = self.compute_15d_features(raw)
        
        # 1. ML Inferences
        ocsvm_res = call_remote_ocsvm(feat_dict)
        iforest_res = call_remote_isolation_forest(feat_dict)
        xgb_res = call_remote_xgboost(feat_dict)
        
        ocsvm_score = float(ocsvm_res.get("ocsvm_anomaly_score", 10.0))
        iforest_score = float(iforest_res.get("isolation_forest_anomaly_score", 10.0))
        predicted_class = xgb_res.get("predicted_class", "NORMAL")
        class_probs = xgb_res.get("class_probabilities", {"NORMAL": 95.0})
        
        p_normal = float(class_probs.get("NORMAL", 95.0)) / 100.0
        xgb_suspiciousness = round(100.0 * (1.0 - p_normal), 1)
        
        # 2. FEC Score (Assesses forensic evidence availability on device)
        # Baseline medical devices have 90-98% evidence availability; gaps emerge during anomalous hops
        fec_score = 95.0
        if raw["anomalous_event_count"] > 3:
            fec_score = 88.0
        if raw["endpoint_discovery_count"] > 5 or raw["data_export_count"] > 5:
            fec_score = 82.0
            
        # 3. Fusion Detection Score (20% FEC + 20% OCSVM + 20% IF + 40% XGB)
        # Higher score = higher threat risk
        detection_score = round(
            0.20 * (100.0 - fec_score) + # evidence gap weight
            0.20 * ocsvm_score +
            0.20 * iforest_score +
            0.40 * xgb_suspiciousness,
            1
        )
        detection_score = max(2.0, min(100.0, detection_score))
        
        # 4. Status Transition
        if device.is_quarantined:
            status = "ISOLATED"
            detection_score = 0.0
            predicted_class = "NORMAL"
        elif detection_score >= 75.0:
            status = "CRITICAL"
        elif detection_score >= 50.0:
            status = "HIGH RISK"
        elif detection_score >= 25.0:
            status = "SUSPICIOUS"
        elif detection_score >= 15.0:
            status = "MONITORING"
        else:
            status = "SECURE"
            
        # 5. Model Agreement
        ocsvm_anom = bool(ocsvm_res.get("is_anomalous", False))
        iforest_anom = bool(iforest_res.get("is_anomalous", False))
        xgb_anom = bool(predicted_class != "NORMAL")
        
        agree_count = (1 if ocsvm_anom else 0) + (1 if iforest_anom else 0) + (1 if xgb_anom else 0)
        if not ocsvm_anom and not iforest_anom and not xgb_anom:
            agree_str = "3/3 AGREE"
        elif agree_count >= 2:
            agree_str = f"{agree_count}/3 AGREE"
        else:
            agree_str = "1/3 DIVERGENT"
            
        # 6. Evidence Strength
        if agree_count == 3:
            evidence_strength = "STRONG"
        elif agree_count == 2:
            evidence_strength = "MODERATE"
        else:
            evidence_strength = "LOW"
            
        # 7. Detection Reasons
        reasons = []
        if raw["failed_login_count"] > 5:
            reasons.append(f"Failed login spike ({raw['failed_login_count']} attempts)")
        if raw["endpoint_discovery_count"] > 3:
            reasons.append(f"Endpoint discovery / port probing ({raw['endpoint_discovery_count']} probes)")
        if raw["data_export_count"] > 3:
            reasons.append(f"Bulk data export detected ({raw['data_export_count']} exports)")
        if raw["suspicious_download_count"] > 5:
            reasons.append(f"High-frequency EHR downloads ({raw['suspicious_download_count']} docs)")
        if raw["privilege_escalation_count"] > 2:
            reasons.append("Unauthorized privilege escalation attempts")
        if ocsvm_anom:
            reasons.append("One-Class SVM boundary anomaly")
        if iforest_anom:
            reasons.append("Isolation Forest multidimensional outlier")
        if xgb_anom:
            reasons.append(f"XGBoost classified as {predicted_class}")
        if not reasons:
            reasons.append("Standard telemetry baseline")

        return {
            "device_id": device.device_id,
            "device_name": device.device_name,
            "device_type": device.device_type,
            "ip_address": device.ip_address,
            "vlan": device.vlan,
            "location": device.location,
            "status": status,
            "risk_score": detection_score,
            "threat_class": predicted_class,
            "fec_score": fec_score,
            "ocsvm_score": ocsvm_score,
            "iforest_score": iforest_score,
            "xgboost_score": xgb_suspiciousness,
            "class_probabilities": class_probs,
            "model_agreement": agree_str,
            "evidence_strength": evidence_strength,
            "detection_reasons": reasons,
            "is_under_attack": device.is_under_attack,
            "active_attack_type": device.active_attack_type,
            "attack_intensity": device.attack_intensity,
            "is_quarantined": device.is_quarantined,
            "quarantine_time": device.quarantine_time,
            "quarantine_reason": device.quarantine_reason,
            "features_15d": feat_dict,
            "raw_telemetry": raw,
            "last_seen": datetime.datetime.utcnow().isoformat()
        }

    async def run_telemetry_loop(self):
        """
        Continuous background worker generating telemetry every 1.5s and updating devices.
        """
        self.running = True
        print("[*] Device Telemetry Engine started (Continuous live telemetry loop).")
        
        while self.running:
            try:
                db: Session = SessionLocal()
                devices = db.query(Device).all()
                
                updates = []
                now_str = datetime.datetime.utcnow().strftime("%H:%M:%S")
                
                for dev in devices:
                    # 1. Generate live telemetry
                    raw = self.generate_raw_telemetry(dev)
                    
                    # 2. Run full pipeline
                    res = self.process_pipeline_for_device(dev, raw)
                    
                    # 3. Update device record in DB
                    dev.risk_score = res["risk_score"]
                    dev.status = res["status"]
                    dev.threat_class = res["threat_class"]
                    dev.fec_score = res["fec_score"]
                    dev.ocsvm_score = res["ocsvm_score"]
                    dev.iforest_score = res["iforest_score"]
                    dev.xgboost_score = res["xgboost_score"]
                    dev.model_agreement = res["model_agreement"]
                    dev.evidence_strength = res["evidence_strength"]
                    dev.detection_reasons = json.dumps(res["detection_reasons"])
                    dev.last_seen = datetime.datetime.utcnow()
                    
                    # Check for notable timeline events to log
                    if dev.is_under_attack and dev.active_attack_type:
                        # Log progressive timeline alerts
                        if res["risk_score"] >= 50 and random.random() < 0.35:
                            db.add(DeviceTimelineEvent(
                                device_id=dev.device_id,
                                timestamp=now_str,
                                event_type="THREAT_PROGRESSION",
                                severity="HIGH" if res["risk_score"] < 75 else "CRITICAL",
                                description=f"Telemetry anomaly escalated: {res['threat_class']} (Risk: {res['risk_score']}%)",
                                ml_attribution=f"XGBoost ({res['threat_class']}) + Fusion ({res['status']})"
                            ))
                            
                    # 4. Cache in memory
                    self.device_cache[dev.device_id] = res
                    
                    # 5. Maintain in-memory history (last 30 frames for charts)
                    if dev.device_id not in self.telemetry_history:
                        self.telemetry_history[dev.device_id] = []
                    hist_entry = {
                        "timestamp": now_str,
                        "request_count": raw["request_count"],
                        "failed_login_count": raw["failed_login_count"],
                        "records_accessed": raw["records_accessed"],
                        "data_export_count": raw["data_export_count"],
                        "suspicious_download_count": raw["suspicious_download_count"],
                        "endpoint_discovery_count": raw["endpoint_discovery_count"],
                        "privilege_escalation_count": raw["privilege_escalation_count"],
                        "error_count": raw["error_count"],
                        "average_response_time_ms": raw["average_response_time_ms"],
                        "risk_score": res["risk_score"]
                    }
                    self.telemetry_history[dev.device_id].append(hist_entry)
                    if len(self.telemetry_history[dev.device_id]) > 30:
                        self.telemetry_history[dev.device_id].pop(0)
                        
                    updates.append(res)
                    
                db.commit()
                db.close()
                
                # Broadcast updates to active SSE subscribers
                if self.subscribers and updates:
                    data_json = json.dumps(updates)
                    dead_subs = []
                    for sub in self.subscribers:
                        try:
                            sub.put_nowait(data_json)
                        except Exception:
                            dead_subs.append(sub)
                    for ds in dead_subs:
                        if ds in self.subscribers:
                            self.subscribers.remove(ds)
                            
            except Exception as e:
                print(f"[!] Error in telemetry loop: {e}")
                
            await asyncio.sleep(1.5)

# Global Telemetry Engine Instance
telemetry_manager = DeviceTelemetryManager()
