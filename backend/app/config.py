import os
from pathlib import Path
from pydantic import BaseModel

BASE_DIR = Path(__file__).resolve().parent.parent

class Settings(BaseModel):
    app_name: str = "StudentPulse AI"
    database_url: str = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR}/studentpulse.db")
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]
    ai_provider: str = os.getenv("AI_PROVIDER", "fallback")
    gemini_api_key: str | None = os.getenv("GEMINI_API_KEY", None)
    openai_api_key: str | None = os.getenv("OPENAI_API_KEY", None)

settings = Settings()
