import uuid
from typing import List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Skill, Evidence, Student
from ..schemas import SkillResponse, EvidenceCreate, EvidenceResponse
from ..analytics.service import get_student_skill_estimates

router = APIRouter(prefix="/api/skills", tags=["skills"])
DEFAULT_STUDENT_ID = "student-demo-1"

@router.get("", response_model=List[Dict[str, Any]])
def list_skills_with_estimates(db: Session = Depends(get_db)):
    estimates = get_student_skill_estimates(db, DEFAULT_STUDENT_ID)
    skills = db.query(Skill).all()

    results = []
    for s in skills:
        est = estimates.get(s.id)
        if est:
            results.append({
                "id": s.id,
                "name": s.name,
                "category": s.category,
                "description": s.description or "",
                "status": est.status,
                "status_label": est.status_label,
                "estimated_level": est.estimated_level,
                "confidence_score": est.confidence_score,
                "coverage_tier": est.coverage_tier,
                "evidence_count": est.evidence_count,
                "latest_evidence_date": est.latest_evidence_date,
                "evidence_breakdown": [e.model_dump() for e in est.evidence_breakdown],
                "calculation_summary": est.calculation_summary,
            })
        else:
            results.append({
                "id": s.id,
                "name": s.name,
                "category": s.category,
                "description": s.description or "",
                "status": "INSUFFICIENT_EVIDENCE",
                "status_label": "Not enough evidence",
                "estimated_level": None,
                "confidence_score": 0.0,
                "coverage_tier": "NONE",
                "evidence_count": 0,
                "latest_evidence_date": None,
                "evidence_breakdown": [],
                "calculation_summary": f"No verified evidence found for {s.name}.",
            })
    return results

@router.get("/evidence", response_model=List[EvidenceResponse])
def list_all_evidence(db: Session = Depends(get_db)):
    ev_items = (
        db.query(Evidence)
        .filter(Evidence.student_id == DEFAULT_STUDENT_ID)
        .order_by(Evidence.date.desc())
        .all()
    )
    results = []
    for ev in ev_items:
        sk = db.query(Skill).filter(Skill.id == ev.skill_id).first()
        results.append(
            EvidenceResponse(
                id=ev.id,
                student_id=ev.student_id,
                skill_id=ev.skill_id,
                skill_name=sk.name if sk else ev.skill_id,
                source_type=ev.source_type,
                source_id=ev.source_id,
                title=ev.title,
                score=ev.score,
                date=ev.date,
                notes=ev.notes or "",
            )
        )
    return results

@router.post("/evidence", response_model=EvidenceResponse)
def add_evidence(payload: EvidenceCreate, db: Session = Depends(get_db)):
    skill = db.query(Skill).filter(Skill.id == payload.skill_id).first()
    if not skill:
        raise HTTPException(status_code=400, detail="Skill not found.")

    ev_id = f"ev-{uuid.uuid4().hex[:8]}"
    ev = Evidence(
        id=ev_id,
        student_id=DEFAULT_STUDENT_ID,
        skill_id=payload.skill_id,
        source_type=payload.source_type,
        source_id=payload.source_id,
        title=payload.title,
        score=payload.score,
        date=payload.date,
        notes=payload.notes or "",
    )
    db.add(ev)
    db.commit()
    db.refresh(ev)

    return EvidenceResponse(
        id=ev.id,
        student_id=ev.student_id,
        skill_id=ev.skill_id,
        skill_name=skill.name,
        source_type=ev.source_type,
        source_id=ev.source_id,
        title=ev.title,
        score=ev.score,
        date=ev.date,
        notes=ev.notes or "",
    )

@router.delete("/evidence/{evidence_id}")
def delete_evidence(evidence_id: str, db: Session = Depends(get_db)):
    ev = db.query(Evidence).filter(Evidence.id == evidence_id).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Evidence record not found.")
    db.delete(ev)
    db.commit()
    return {"message": "Evidence removed."}
