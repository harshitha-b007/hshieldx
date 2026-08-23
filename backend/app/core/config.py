import os
from pydantic import BaseModel

class Settings(BaseModel):
    PROJECT_NAME: str = "HealthShield-X 2.0"
    API_V1_STR: str = "/api/v1"
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./healthshield.db")
    LLM_API_KEY: str = os.getenv("LLM_API_KEY", os.getenv("OPENAI_API_KEY", ""))
    CORS_ORIGINS: list[str] = [
        "http://localhost:5173", "http://127.0.0.1:5173",
        "http://localhost:5174", "http://127.0.0.1:5174",
        "*"
    ]
    OCSVM_SERVICE_URL: str = os.getenv("OCSVM_SERVICE_URL", "http://127.0.0.1:8001")
    ISOLATION_FOREST_SERVICE_URL: str = os.getenv("ISOLATION_FOREST_SERVICE_URL", "http://127.0.0.1:8002")
    XGBOOST_SERVICE_URL: str = os.getenv("XGBOOST_SERVICE_URL", "http://127.0.0.1:8003")

settings = Settings()

