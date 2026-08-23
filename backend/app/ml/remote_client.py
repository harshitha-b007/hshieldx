import httpx
from typing import Dict, Any, Optional
from app.core.config import settings
from app.ml.inference import predict_ocsvm as local_predict_ocsvm
from app.ml.inference import predict_isolation_forest as local_predict_isolation_forest
from app.ml.inference import predict_xgboost as local_predict_xgboost

TIMEOUT = 3.0

def call_remote_ocsvm(features: Dict[str, Any]) -> Dict[str, Any]:
    url = f"{settings.OCSVM_SERVICE_URL.rstrip('/')}/predict"
    try:
        with httpx.Client(timeout=TIMEOUT) as client:
            resp = client.post(url, json={"features": features})
            if resp.status_code == 200:
                data = resp.json()
                data["host_source"] = f"microservice ({settings.OCSVM_SERVICE_URL})"
                return data
    except Exception:
        pass
    # Local fallback
    res = local_predict_ocsvm(features)
    res["host_source"] = "local_fallback"
    return res

def call_remote_isolation_forest(features: Dict[str, Any]) -> Dict[str, Any]:
    url = f"{settings.ISOLATION_FOREST_SERVICE_URL.rstrip('/')}/predict"
    try:
        with httpx.Client(timeout=TIMEOUT) as client:
            resp = client.post(url, json={"features": features})
            if resp.status_code == 200:
                data = resp.json()
                data["host_source"] = f"microservice ({settings.ISOLATION_FOREST_SERVICE_URL})"
                return data
    except Exception:
        pass
    # Local fallback
    res = local_predict_isolation_forest(features)
    res["host_source"] = "local_fallback"
    return res

def call_remote_xgboost(features: Dict[str, Any]) -> Dict[str, Any]:
    url = f"{settings.XGBOOST_SERVICE_URL.rstrip('/')}/predict"
    try:
        with httpx.Client(timeout=TIMEOUT) as client:
            resp = client.post(url, json={"features": features})
            if resp.status_code == 200:
                data = resp.json()
                data["host_source"] = f"microservice ({settings.XGBOOST_SERVICE_URL})"
                return data
    except Exception:
        pass
    # Local fallback
    res = local_predict_xgboost(features)
    res["host_source"] = "local_fallback"
    return res
