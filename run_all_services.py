"""
HealthShield-X 2.0 Multi-Host Services Orchestrator
Runs all system services as isolated hosts:
  1. OCSVM ML Microservice           -> http://localhost:8001
  2. Isolation Forest ML Microservice-> http://localhost:8002
  3. XGBoost Classifier Microservice -> http://localhost:8003
  4. Core FastAPI Backend            -> http://localhost:8000
  5. Command Centre Console          -> http://localhost:5174
  6. Main Frontend Console           -> http://localhost:5173
"""

import os
import sys
import time
import signal
import subprocess
from urllib.request import urlopen

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.join(ROOT_DIR, "backend")
FRONTEND_DIR = os.path.join(ROOT_DIR, "frontend")

# Locate python in .venv
VENV_PYTHON = os.path.join(ROOT_DIR, ".venv", "Scripts", "python.exe")
if not os.path.exists(VENV_PYTHON):
    VENV_PYTHON = sys.executable

SERVICES = [
    {
        "name": "ML Host (One-Class SVM)",
        "port": 8001,
        "url": "http://localhost:8001",
        "health_url": "http://localhost:8001/health",
        "cmd": [VENV_PYTHON, "-m", "uvicorn", "app.ml_services.ocsvm_service:app", "--host", "127.0.0.1", "--port", "8001"],
        "cwd": BACKEND_DIR
    },
    {
        "name": "ML Host (Isolation Forest)",
        "port": 8002,
        "url": "http://localhost:8002",
        "health_url": "http://localhost:8002/health",
        "cmd": [VENV_PYTHON, "-m", "uvicorn", "app.ml_services.isolation_forest_service:app", "--host", "127.0.0.1", "--port", "8002"],
        "cwd": BACKEND_DIR
    },
    {
        "name": "ML Host (XGBoost Classifier)",
        "port": 8003,
        "url": "http://localhost:8003",
        "health_url": "http://localhost:8003/health",
        "cmd": [VENV_PYTHON, "-m", "uvicorn", "app.ml_services.xgboost_service:app", "--host", "127.0.0.1", "--port", "8003"],
        "cwd": BACKEND_DIR
    },
    {
        "name": "Backend Core API",
        "port": 8000,
        "url": "http://localhost:8000",
        "health_url": "http://localhost:8000/",
        "cmd": [VENV_PYTHON, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"],
        "cwd": BACKEND_DIR
    },
    {
        "name": "Command Centre (Dedicated Localhost)",
        "port": 5174,
        "url": "http://localhost:5174",
        "health_url": "http://localhost:5174",
        "cmd": ["cmd", "/c", "npm", "run", "dev:command"],
        "cwd": FRONTEND_DIR
    },
    {
        "name": "Main Frontend Web App",
        "port": 5173,
        "url": "http://localhost:5173",
        "health_url": "http://localhost:5173",
        "cmd": ["cmd", "/c", "npm", "run", "dev"],
        "cwd": FRONTEND_DIR
    }
]

LOGS_DIR = os.path.join(ROOT_DIR, "logs")
os.makedirs(LOGS_DIR, exist_ok=True)

processes = []
log_files = []

def stop_all(sig=None, frame=None):
    print("\n[!] Shutting down all HealthShield services...")
    for p in processes:
        try:
            if p.poll() is None:
                p.terminate()
        except Exception:
            pass
    time.sleep(1)
    for p in processes:
        try:
            if p.poll() is None:
                p.kill()
        except Exception:
            pass
    for lf in log_files:
        try:
            lf.close()
        except Exception:
            pass
    print("[+] All services stopped.")
    sys.exit(0)

signal.signal(signal.SIGINT, stop_all)
signal.signal(signal.SIGTERM, stop_all)

def main():
    print("=" * 70)
    print(" HEALTHSHIELD-X: MULTI-HOST SERVICES LAUNCHER")
    print("=" * 70)
    
    # 1. Start all processes
    for s in SERVICES:
        log_name = s["name"].lower().replace(" ", "_").replace("(", "").replace(")", "").replace("-", "_") + ".log"
        log_path = os.path.join(LOGS_DIR, log_name)
        log_file = open(log_path, "w", encoding="utf-8")
        log_files.append(log_file)

        print(f"[*] Starting {s['name']} on {s['url']} (Log: logs/{log_name})...")
        p = subprocess.Popen(
            s["cmd"],
            cwd=s["cwd"],
            stdout=log_file,
            stderr=subprocess.STDOUT,
            text=True
        )
        processes.append(p)
        time.sleep(1.2)

    # 2. Wait and verify health
    print("\n[*] Verifying service health status...")
    time.sleep(3)
    
    for s in SERVICES:
        status = "UNKNOWN"
        try:
            with urlopen(s["health_url"], timeout=4) as resp:
                if resp.status in (200, 304):
                    status = "ONLINE"
                else:
                    status = f"HTTP {resp.status}"
        except Exception as e:
            status = f"CONNECTING"
            
        print(f"  -> [{status:^14}] {s['name']:<36} : {s['url']}")

    print("\n" + "=" * 70)
    print("  SERVICES RUNNING SUMMARY:")
    print("  -------------------------------------------------------------------")
    print("  • Main Frontend Console:     http://localhost:5173")
    print("  • Command Centre Console:    http://localhost:5174")
    print("  • Core Backend API:          http://localhost:8000 (Docs: /docs)")
    print("  • OCSVM Model Host:          http://localhost:8001 (Docs: /docs)")
    print("  • Isolation Forest Host:     http://localhost:8002 (Docs: /docs)")
    print("  • XGBoost Classifier Host:   http://localhost:8003 (Docs: /docs)")
    print("=" * 70)
    print("[*] Press Ctrl+C to stop all services.\n")

    try:
        while True:
            time.sleep(2)
            for i, p in enumerate(processes):
                if p.poll() is not None:
                    print(f"[!] Warning: Service {SERVICES[i]['name']} exited unexpectedly with code {p.returncode}")
    except KeyboardInterrupt:
        stop_all()

if __name__ == "__main__":
    main()
