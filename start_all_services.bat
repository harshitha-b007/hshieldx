@echo off
echo ======================================================================
echo  HealthShield-X: Starting Multi-Host Architecture
echo  - Frontend:       http://localhost:5173
echo  - Command Centre: http://localhost:5174
echo  - Backend:        http://localhost:8000
echo  - OCSVM ML Host:  http://localhost:8001
echo  - IF ML Host:     http://localhost:8002
echo  - XGBoost Host:   http://localhost:8003
echo ======================================================================

.venv\Scripts\python.exe run_all_services.py
