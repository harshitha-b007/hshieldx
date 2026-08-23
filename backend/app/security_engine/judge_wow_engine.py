import datetime
from typing import Dict, Any, List

def get_judge_wow_data(incident_id: str = "HSX-042") -> Dict[str, Any]:
    """
    Generates unified JUDGE-WOW incident story data structure for HSX-042 / INC-0241.
    All 15 features are coherent and interconnected.
    """
    # 1. 🧬 THREAT DNA
    threat_dna = {
        "incident_id": incident_id,
        "signature_flow": "CRED → PRIV → LATERAL → DECOY",
        "dna_hash": f"HSX-DNA::{incident_id}::CRED-PRIV-LAT-DB::94%",
        "similarity_match": {
            "target_incident": "HSX-2047",
            "similarity_percent": 94.0,
            "pattern_summary": "Credential Access → Privilege Escalation → Lateral Movement → Synthetic DB Access"
        },
        "breakdown": {
            "credential_access": 92,
            "privilege_escalation": 81,
            "lateral_movement": 74,
            "database_access": 88
        }
    }

    # 2. ▶️ ATTACK REPLAY STEPS (Instant visual state changes)
    attack_replay_steps = [
        {
            "timestamp": "10:24 AM",
            "title": "Normal Staff Authentication",
            "status": "NORMAL",
            "risk_score": 18,
            "source": "Staff-PC-07",
            "icon": "user-check",
            "details": "User staff_admin_07 logged into VPN from internal subnet."
        },
        {
            "timestamp": "10:27 AM",
            "title": "Unusual Device & Missing MFA",
            "status": "SUSPICIOUS",
            "risk_score": 34,
            "source": "Staff-PC-07",
            "icon": "smartphone",
            "details": "Session initialized from unknown device fingerprint. MFA challenge skipped."
        },
        {
            "timestamp": "10:31 AM",
            "title": "Privilege Escalation Anomaly",
            "status": "WARNING",
            "risk_score": 61,
            "source": "Staff-PC-07",
            "icon": "shield-alert",
            "details": "System token upgraded to NT AUTHORITY\\SYSTEM via process injection."
        },
        {
            "timestamp": "10:35 AM",
            "title": "Abnormal Database Access Attempt",
            "status": "CRITICAL",
            "risk_score": 89,
            "source": "Staff-PC-07 → Server-02",
            "icon": "database",
            "details": "Bulk SQL query executed targeting medication management database."
        },
        {
            "timestamp": "10:36 AM",
            "title": "Decoy Honeypot Intercepted",
            "status": "CONTAINED",
            "risk_score": 99.8,
            "source": "Staff-PC-07 → Fake Pharmacy Server",
            "icon": "check-circle",
            "details": "Attacker trapped by synthetic honeypot. Real critical assets protected."
        }
    ]

    # 3. 🕰️ SECURITY TIME MACHINE & 4. 🧩 EVIDENCE EVOLUTION
    time_machine_states = [
        {
            "timestamp": "10:24 AM",
            "known_evidence": ["✓ Normal VPN Authentication"],
            "risk_score": 18,
            "risk_change": "+18%",
            "most_influential_evidence": "Valid user credentials",
            "confidence": 0.95
        },
        {
            "timestamp": "10:27 AM",
            "known_evidence": ["✓ Unusual device detected", "⚠ Missing MFA event"],
            "risk_score": 34,
            "risk_change": "+16%",
            "most_influential_evidence": "Missing MFA verification",
            "confidence": 0.96
        },
        {
            "timestamp": "10:31 AM",
            "known_evidence": ["✓ Unusual device", "⚠ Missing MFA", "⚡ Privilege escalation anomaly"],
            "risk_score": 61,
            "risk_change": "+27%",
            "most_influential_evidence": "Privilege anomaly",
            "confidence": 0.97
        },
        {
            "timestamp": "10:35 AM",
            "known_evidence": ["✓ Unusual device", "⚠ Missing MFA", "⚡ Privilege anomaly", "💥 Abnormal database query"],
            "risk_score": 89,
            "risk_change": "+28%",
            "most_influential_evidence": "Abnormal database access",
            "confidence": 0.98
        },
        {
            "timestamp": "10:36 AM",
            "known_evidence": ["✓ All prior telemetry", "🍯 Decoy Fake Pharmacy Server touched"],
            "risk_score": 99.8,
            "risk_change": "+10.8%",
            "most_influential_evidence": "Decoy asset interaction",
            "confidence": 0.998
        }
    ]

    # 5. 🫥 INVISIBLE ATTACK DETECTOR
    invisible_attack_detection = {
        "alert_title": "⚠ EXPECTED SECURITY EVENT ABSENT",
        "expected_sequence": ["LOGIN", "MFA VERIFICATION", "APPLICATION ACCESS", "LOGOUT"],
        "observed_sequence": ["LOGIN", "APPLICATION ACCESS", "LOGOUT"],
        "missing_event": "MFA verification",
        "risk_contribution": 16.0,
        "explanation": "Security telemetry indicates direct login without recorded multi-factor authentication token validation."
    }

    # 6. 🔮 ATTACK PATH PREDICTION
    attack_path_prediction = {
        "current_source": "Staff-PC-07",
        "label": "MODEL PREDICTIONS (SIMULATED)",
        "targets": [
            {"target": "Hospital Application", "probability": 82, "risk_level": "HIGH"},
            {"target": "File Server", "probability": 67, "risk_level": "MEDIUM"},
            {"target": "Pharmacy Database", "probability": 54, "risk_level": "MEDIUM"},
            {"target": "PACS System", "probability": 41, "risk_level": "LOW"}
        ]
    }

    # 7. 🏥 CLINICAL SERVICE IMPACT ANALYSIS
    clinical_service_impact = {
        "title": "POTENTIAL CLINICAL SERVICE IMPACT",
        "disclaimer": "Simulated operational workflow impact model. Does not represent actual patient health outcomes.",
        "chain": [
            "Compromised Workstation (Staff-PC-07)",
            "Medication Management System",
            "Medication Administration Workflow",
            "Potential Operational Disruption"
        ],
        "services": [
            {"service": "Medication Management", "impact_level": "HIGH", "badge_color": "rose"},
            {"service": "Laboratory Information System", "impact_level": "MEDIUM", "badge_color": "amber"},
            {"service": "PACS Imaging System", "impact_level": "LOW", "badge_color": "emerald"},
            {"service": "Patient Telemetry Monitoring", "impact_level": "LOW", "badge_color": "emerald"}
        ]
    }

    # 8. 👁️ SECURITY X-RAY SCAN
    security_xray = {
        "asset_id": "PATIENT-MONITOR-12",
        "scan_title": "AI SECURITY X-RAY SCAN",
        "dimensions": {
            "network": 92,
            "process": 71,
            "identity": 98,
            "behavior": 38,
            "integrity": 89
        },
        "hidden_anomaly": {
            "title": "⚠ HIDDEN ANOMALY DETECTED",
            "chain": "Suspicious process → External connection → Privilege anomaly"
        }
    }

    # 9. 🧠 SECURITY MEMORY
    security_memory = {
        "title": "HEALTHSHIELD-X INSTITUTIONAL MEMORY",
        "current_incident": incident_id,
        "similar_incidents": ["HSX-018", "HSX-027", "HSX-031"],
        "behavioral_similarity": 94.0,
        "common_pattern": "Credential → Privilege → Lateral Movement → Database Access",
        "alert": "⚠ POSSIBLE RECURRING ATTACK PATTERN",
        "summary": "This incident shares behavioral characteristics with 3 previous simulated healthcare incidents."
    }

    # 10. ⚖️ ADVERSARIAL AI / SECURITY COURTROOM
    security_courtroom = {
        "title": "⚖ AI EVIDENCE COURTROOM",
        "prosecutor_ai": {
            "name": "PROSECUTOR AI (THREAT HYPOTHESIS)",
            "arguments": [
                "✓ Unusual device fingerprint registered",
                "✓ Privilege escalation process anomaly detected",
                "✓ Abnormal bulk DB query pattern",
                "✓ Missing MFA verification token"
            ],
            "threat_confidence": 87.0
        },
        "defender_ai": {
            "name": "DEFENDER AI (BENIGN HYPOTHESIS)",
            "arguments": [
                "✓ Maintenance account credentials used",
                "✓ Activity overlaps with scheduled IT maintenance window"
            ],
            "legitimate_confidence": 31.0
        },
        "verdict": {
            "assessment": "HIGH RISK (87% vs 31%)",
            "recommendation": "HUMAN REVIEW RECOMMENDED",
            "disclaimer": "Prototype dual-hypothesis reasoning models."
        }
    }

    # 11. 🕵️ INVESTIGATOR MODE
    investigator_mode = {
        "title": "🕵️ INCIDENT INVESTIGATOR MODE",
        "incident_id": incident_id,
        "available_evidence": [
            "✓ Authentication logs",
            "✓ Threat DNA fingerprint",
            "✓ Replay timeline",
            "✓ Network graph topology",
            "✓ User behavior baseline",
            "✓ Missing event detector",
            "✓ Clinical service mapping"
        ],
        "question": "WHAT DO YOU THINK HAPPENED?",
        "options": [
            {"id": "A", "text": "Credential compromise", "is_correct": True, "compatibility": 84.0},
            {"id": "B", "text": "Insider misuse", "is_correct": False, "compatibility": 38.0},
            {"id": "C", "text": "Malware activity", "is_correct": False, "compatibility": 42.0},
            {"id": "D", "text": "Legitimate administrative activity", "is_correct": False, "compatibility": 15.0}
        ],
        "investigation_result": {
            "supporting_evidence_count": 6,
            "contradicting_evidence_count": 1,
            "unknown_count": 2
        }
    }

    # 12. 🧠 COUNTERFACTUAL SECURITY & 13. 🛡️ BLAST RADIUS
    counterfactual = {
        "title": "COUNTERFACTUAL SIMULATION & BLAST RADIUS",
        "current_path": ["Workstation (Staff-PC-07)", "Hospital Application", "File Server"],
        "options": [
            {
                "id": "A",
                "title": "OPTION A: DO NOTHING",
                "potential_reachable_assets": 4,
                "exposure_reduced": 0,
                "blast_radius": "HIGH (4 Assets Exposed)"
            },
            {
                "id": "B",
                "title": "OPTION B: ISOLATE WORKSTATION",
                "potential_reachable_assets": 1,
                "exposure_reduced": 3,
                "blast_radius": "LOW (1 Asset Affected)",
                "recommended": True
            },
            {
                "id": "C",
                "title": "OPTION C: BLOCK DATABASE ACCESS",
                "potential_reachable_assets": 2,
                "exposure_reduced": 2,
                "blast_radius": "MEDIUM (2 Assets Affected)"
            }
        ],
        "containment_blast_radius": {
            "systems_affected": 1,
            "clinical_service_risk": "LOW",
            "action_button": "CONFIRM CONTAINMENT"
        }
    }

    return {
        "incident_id": incident_id,
        "threat_dna": threat_dna,
        "attack_replay_steps": attack_replay_steps,
        "time_machine_states": time_machine_states,
        "invisible_attack_detection": invisible_attack_detection,
        "attack_path_prediction": attack_path_prediction,
        "clinical_service_impact": clinical_service_impact,
        "security_xray": security_xray,
        "security_memory": security_memory,
        "security_courtroom": security_courtroom,
        "investigator_mode": investigator_mode,
        "counterfactual": counterfactual
    }
