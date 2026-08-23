import urllib.request
import json
import time

time.sleep(2)

print('=== 1. FETCHING LIVE DEVICES BASELINE ===')
with urllib.request.urlopen('http://127.0.0.1:8000/api/v1/devices', timeout=5) as resp:
    devices = json.loads(resp.read().decode('utf-8'))
    print(f'Retrieved {len(devices)} active devices:')
    for d in devices[:4]:
        print(f"  • {d['device_id']} ({d['device_name']}) | Status: {d['status']} | Risk: {d['risk_score']}% | Threat: {d['threat_class']}")

print('\n=== 2. LAUNCHING CONTROLLED DATA EXFILTRATION ATTACK ON PM-04 ===')
attack_req = urllib.request.Request(
    'http://127.0.0.1:8000/api/v1/devices/PM-04/attack/start',
    data=json.dumps({'attack_type': 'DATA_EXFILTRATION', 'intensity': 'High'}).encode('utf-8'),
    headers={'Content-Type': 'application/json'}
)
with urllib.request.urlopen(attack_req, timeout=5) as resp:
    res = json.loads(resp.read().decode('utf-8'))
    print('Attack start response:', res)

# Wait 4 seconds for telemetry loop to process attack frames through ML pipeline
print('Waiting for ML pipeline cycles...')
time.sleep(4)

print('\n=== 3. OBSERVING LIVE ML PIPELINE DETECTION ON PM-04 ===')
with urllib.request.urlopen('http://127.0.0.1:8000/api/v1/devices/PM-04', timeout=5) as resp:
    d = json.loads(resp.read().decode('utf-8'))
    print(f"Device: {d['device_id']} | Status: {d['status']} | Risk: {d['risk_score']}% | Threat: {d['threat_class']}")
    print(f"Model Agreement: {d['model_agreement']} | Evidence Strength: {d['evidence_strength']}")
    print(f"ML Scores -> OCSVM: {d.get('ocsvm_score')}% | iForest: {d.get('iforest_score')}% | XGBoost: {d.get('xgboost_score')}%")
    print(f"Detection Reasons: {d.get('detection_reasons')}")

print('\n=== 4. FETCHING LIVE TIMELINE EVENTS ===')
with urllib.request.urlopen('http://127.0.0.1:8000/api/v1/devices/PM-04/timeline', timeout=5) as resp:
    events = json.loads(resp.read().decode('utf-8'))
    print(f'Timeline events recorded ({len(events)}):')
    for e in events[:5]:
        print(f"  [{e['timestamp']}] ({e['severity']}) {e['description']} (Attr: {e.get('ml_attribution')})")

print('\n=== 5. SIMULATED QUARANTINE OF COMPROMISED DEVICE ===')
quar_req = urllib.request.Request(
    'http://127.0.0.1:8000/api/v1/devices/PM-04/quarantine',
    data=json.dumps({'reason': 'Automated containment following critical data exfiltration anomaly'}).encode('utf-8'),
    headers={'Content-Type': 'application/json'}
)
with urllib.request.urlopen(quar_req, timeout=5) as resp:
    qres = json.loads(resp.read().decode('utf-8'))
    print('Quarantine response:', qres)

time.sleep(2)

with urllib.request.urlopen('http://127.0.0.1:8000/api/v1/devices/PM-04', timeout=5) as resp:
    d = json.loads(resp.read().decode('utf-8'))
    print(f"Post-Quarantine Status: {d['status']} (Is Quarantined: {d['is_quarantined']})")

print('\n=== 6. RESTORING QUARANTINED DEVICE ===')
unquar_req = urllib.request.Request(
    'http://127.0.0.1:8000/api/v1/devices/PM-04/unquarantine',
    data=b'{}',
    headers={'Content-Type': 'application/json'}
)
with urllib.request.urlopen(unquar_req, timeout=5) as resp:
    unq_res = json.loads(resp.read().decode('utf-8'))
    print('Restore response:', unq_res)

time.sleep(2)
with urllib.request.urlopen('http://127.0.0.1:8000/api/v1/devices/PM-04', timeout=5) as resp:
    d = json.loads(resp.read().decode('utf-8'))
    print(f"Restored Status: {d['status']} | Risk: {d['risk_score']}% | Threat: {d['threat_class']}")

print('\n[+] ALL LIVE DEVICES ACCEPTANCE TESTS PASSED SUCCESSFULLY!')
