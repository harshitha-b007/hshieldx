"""
HealthShield-X 2.0 Unified Single Localhost Launcher
Starts everything unified under ONE single localhost entrypoint:
  -> http://localhost:5173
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

VENV_PYTHON = os.path.join(ROOT_DIR, ".venv", "Scripts", "python.exe")
if not os.path.exists(VENV_PYTHON):
    VENV_PYTHON = sys.executable

LOGS_DIR = os.path.join(ROOT_DIR, "logs")
os.makedirs(LOGS_DIR, exist_ok=True)

processes = []
log_files = []

def stop_all(sig=None, frame=None):
    print("\n[!] Stopping HealthShield Unified Platform...")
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
    print("[+] All components stopped.")
    sys.exit(0)

signal.signal(signal.SIGINT, stop_all)
signal.signal(signal.SIGTERM, stop_all)

def main():
    print("=" * 70)
    print(" HEALTHSHIELD-X 2.0: UNIFIED SINGLE LOCALHOST")
    print("=" * 70)
    
    # 1. Start Backend Core (handles DB, APIs, and unified ML models)
    backend_log = open(os.path.join(LOGS_DIR, "unified_backend.log"), "w", encoding="utf-8")
    log_files.append(backend_log)
    print("[*] Launching Backend Engine (APIs, Database, ML Engines)...")
    p_backend = subprocess.Popen(
        [VENV_PYTHON, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"],
        cwd=BACKEND_DIR,
        stdout=backend_log,
        stderr=subprocess.STDOUT,
        text=True
    )
    processes.append(p_backend)

    time.sleep(2)

    # 2. Start Frontend (Single Localhost Gateway on 5173 with proxy)
    frontend_log = open(os.path.join(LOGS_DIR, "unified_frontend.log"), "w", encoding="utf-8")
    log_files.append(frontend_log)
    print("[*] Launching Unified Web Console & Command Centre...")
    p_frontend = subprocess.Popen(
        ["cmd", "/c", "npm", "run", "dev"],
        cwd=FRONTEND_DIR,
        stdout=frontend_log,
        stderr=subprocess.STDOUT,
        text=True
    )
    processes.append(p_frontend)

    # 3. Wait for readiness
    time.sleep(3)
    
    print("\n" + "=" * 70)
    print("  HEALTHSHIELD IS READY ON ONE UNIFIED LOCALHOST:")
    print("  ===================================================================")
    print("  👉  http://localhost:5173")
    print("  ===================================================================")
    print("  Included on http://localhost:5173:")
    print("    • ▣ SOC Command Centre")
    print("    • 🏥 Patient Health Telemetry & ML Anomaly Risk")
    print("    • 🍯 AI Honeypots & Deception Engine")
    print("    • 📊 Security Feature Analysis (15 dimensions)")
    print("    • 🛡️ Forensic Evidence Classification (FEC)")
    print("    • 🕸️ Attack Graph & Blast Radius")
    print("    • 💉 Medical IoT Device Quarantine")
    print("    • 🕒 Incident Investigation & Kill Chain")
    print("    • 🤖 AI Defense & Containment Assistant")
    print("    • 📚 Unified API & ML Docs: http://localhost:5173/docs")
    print("=" * 70)
    print("[*] Press Ctrl+C to stop.\n")

    try:
        while True:
            time.sleep(2)
            if p_backend.poll() is not None:
                print(f"[!] Warning: Backend exited unexpectedly (code {p_backend.returncode})")
            if p_frontend.poll() is not None:
                print(f"[!] Warning: Frontend exited unexpectedly (code {p_frontend.returncode})")
    except KeyboardInterrupt:
        stop_all()

if __name__ == "__main__":
    main()
