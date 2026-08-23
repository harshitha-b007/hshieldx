import os
import json
import joblib
import pandas as pd
from typing import Dict, Any
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

app = FastAPI(
    title="HealthShield XGBoost Classifier Microservice",
    description="Dedicated Machine Learning Host for XGBoost Multi-Class Threat Classification",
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
PIPELINE_PATH = os.path.join(MODELS_DIR, "xgboost_pipeline.joblib")
METADATA_PATH = os.path.join(MODELS_DIR, "xgboost_metadata.json")

def load_xgboost():
    if not os.path.exists(PIPELINE_PATH) or not os.path.exists(METADATA_PATH):
        raise FileNotFoundError(f"XGBoost pipeline ({PIPELINE_PATH}) or metadata ({METADATA_PATH}) not found.")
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
        "service": "XGBoost Threat Classification Host",
        "port": 8003,
        "model_loaded": loaded,
        "docs": "/docs"
    }

@app.get("/status")
@app.get("/models/xgboost/status")
def get_status():
    if not os.path.exists(METADATA_PATH):
        return {
            "model_loaded": False,
            "model_version": None,
            "training_timestamp": None,
            "feature_count": 0,
            "classes": []
        }
    try:
        with open(METADATA_PATH, "r") as f:
            metadata = json.load(f)
        return {
            "model_loaded": True,
            "service": "XGBoost Microservice",
            "model_version": metadata.get("model_version", "xgboost_v1"),
            "training_timestamp": metadata.get("training_timestamp"),
            "feature_count": len(metadata.get("features", [])),
            "classes": metadata.get("classes", [])
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read XGBoost metadata: {e}")

@app.post("/predict")
@app.post("/models/xgboost/predict")
def predict_xgboost(payload: Dict[str, Any]):
    try:
        features = payload.get("features", payload)
        pipeline, metadata = load_xgboost()
        feature_cols = metadata["features"]
        
        feat_vector = [float(features.get(col, 0)) for col in feature_cols]
        df_feat = pd.DataFrame([feat_vector], columns=feature_cols)
        
        model = pipeline["model"]
        le = pipeline["label_encoder"]
        
        probs = model.predict_proba(df_feat)[0]
        predicted_idx = int(model.predict(df_feat)[0])
        predicted_class = str(le.inverse_transform([predicted_idx])[0])
        confidence = float(probs[predicted_idx])
        
        class_probabilities = {
            str(le.inverse_transform([i])[0]): float(round(p * 100.0, 1))
            for i, p in enumerate(probs)
        }
        
        return {
            "model_name": "XGBoost Classifier",
            "model_version": metadata.get("model_version", "xgboost_v1"),
            "predicted_class": predicted_class,
            "confidence": float(round(confidence * 100.0, 1)),
            "class_probabilities": class_probabilities
        }
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"XGBoost inference error: {e}")

if __name__ == "__main__":
    uvicorn.run("xgboost_service:app", host="0.0.0.0", port=8003, reload=False)
