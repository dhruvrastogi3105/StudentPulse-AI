from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db
from ..seed_data import seed_database

router = APIRouter(prefix="/api/demo", tags=["demo"])

@router.post("/reset")
def reset_demo_database(db: Session = Depends(get_db)):
    """Resets and reseeds the synthetic demo dataset for Maya Lin."""
    seed_database(db, force_reset=True)
    return {
        "status": "success",
        "message": "Demo data reset successfully to clean synthetic state.",
        "student": "Maya Lin",
        "target_role": "Software Engineer (Backend & Systems)",
    }
