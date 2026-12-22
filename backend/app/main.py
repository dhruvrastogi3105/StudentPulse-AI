import os
from pathlib import Path
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from .config import settings
from .database import engine, Base, SessionLocal
from .seed_data import seed_database
from .api import (
    dashboard,
    students,
    roles,
    assessments,
    skills,
    projects,
    interviews,
    actions,
    demo,
)


def ensure_schema_compatibility():
    """Safely add newer columns to existing SQLite databases without losing data."""
    if not settings.database_url.startswith("sqlite"):
        return
    with engine.connect() as conn:
        cols = [row[1] for row in conn.execute(text("PRAGMA table_info(action_plan_items)")).fetchall()]
        if "role_id" not in cols:
            conn.execute(text("ALTER TABLE action_plan_items ADD COLUMN role_id VARCHAR(64)"))
        if "source" not in cols:
            conn.execute(text("ALTER TABLE action_plan_items ADD COLUMN source VARCHAR(32) DEFAULT 'auto'"))
        conn.commit()


# Initialize DB tables
Base.metadata.create_all(bind=engine)
ensure_schema_compatibility()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Seed database on startup if empty
    db = SessionLocal()
    try:
        seed_database(db, force_reset=False)
    finally:
        db.close()
    yield


app = FastAPI(
    title="StudentPulse AI Backend API",
    description="Evidence-based skill intelligence, role readiness, and career planning engine.",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API routers
app.include_router(dashboard.router)
app.include_router(students.router)
app.include_router(roles.router)
app.include_router(assessments.router)
app.include_router(skills.router)
app.include_router(projects.router)
app.include_router(interviews.router)
app.include_router(actions.router)
app.include_router(demo.router)


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "app": settings.app_name,
        "ai_provider": settings.ai_provider,
        "database": "sqlite_ready",
    }


# Mount static frontend production build if present
DIST_DIR = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if DIST_DIR.exists():
    app.mount("/", StaticFiles(directory=str(DIST_DIR), html=True), name="frontend")
