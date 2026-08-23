import os
import json
import joblib
import pandas as pd
from typing import Dict, Any
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

app = FastAPI(
    title="HealthShield Isolation Forest Microservice",
    description="Dedicated Machine Learning Host for Isolation Forest Anomaly Detection",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MODELS_DIR = os.path.join(BASE_DIR, "models")
PIPELINE_PATH = os.path.join(MODELS_DIR, "isolation_forest_pipeline.joblib")
METADATA_PATH = os.path.join(MODELS_DIR, "isolation_forest_metadata.json")

def load_isolation_forest():
    if not os.path.exists(PIPELINE_PATH) or not os.path.exists(METADATA_PATH):
        raise FileNotFoundError(f"Isolation Forest pipeline ({PIPELINE_PATH}) or metadata ({METADATA_PATH}) not found.")
    pipeline = joblib.load(PIPELINE_PATH)
    with open(METADATA_PATH, "r") as f:
        metadata = json.load(f)
    return pipeline, metadata

@app.get("/")
@app.get("/health")
def health_check():
    loaded = os.path.exists(PIPELINE_PATH) and os.path.exists(METADATA_PATH)
    return {
        "status": "ONLINE",
        "service": "Isolation Forest Anomaly Detection Host",
        "port": 8002,
        "model_loaded": loaded,
        "docs": "/docs"
    }

@app.get("/status")
@app.get("/models/isolation-forest/status")
def get_status():
    if not os.path.exists(METADATA_PATH):
        return {
            "model_loaded": False,
            "model_version": None,
            "training_timestamp": None,
            "feature_count": 0
        }
    try:
        with open(METADATA_PATH, "r") as f:
            metadata = json.load(f)
        return {
            "model_loaded": True,
            "service": "Isolation Forest Microservice",
            "model_version": metadata.get("model_version", "isolation_forest_v1"),
            "training_timestamp": metadata.get("training_timestamp"),
            "feature_count": len(metadata.get("features", [])),
            "normalization_bounds": metadata.get("normalization_bounds", {})
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read Isolation Forest metadata: {e}")

@app.post("/predict")
@app.post("/models/isolation-forest/predict")
def predict_isolation_forest(payload: Dict[str, Any]):
    try:
        features = payload.get("features", payload)
        pipeline, metadata = load_isolation_forest()
        feature_cols = metadata["features"]
        
        feat_vector = [float(features.get(col, 0)) for col in feature_cols]
        df_feat = pd.DataFrame([feat_vector], columns=feature_cols)
        
        d_score = float(pipeline.decision_function(df_feat)[0])
        raw_pred = pipeline.predict(df_feat)[0]
        is_anom = bool(raw_pred == -1)
        
        d_min = metadata["normalization_bounds"]["dmin"]
        d_max = metadata["normalization_bounds"]["dmax"]
        
        if d_max != d_min:
            anomaly_score = 100.0 * (d_max - d_score) / (d_max - d_min)
        else:
            anomaly_score = 50.0
            
        anomaly_score = max(0.0, min(100.0, float(anomaly_score)))
        
        return {
            "model_name": "Isolation Forest",
            "model_version": metadata.get("model_version", "isolation_forest_v1"),
            "isolation_forest_decision": "Anomalous" if is_anom else "Normal",
            "isolation_forest_raw_score": round(d_score, 4),
            "isolation_forest_anomaly_score": round(anomaly_score, 1),
            "is_anomalous": is_anom
        }
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Isolation Forest inference error: {e}")

if __name__ == "__main__":
    uvicorn.run("isolation_forest_service:app", host="0.0.0.0", port=8002, reload=False)
