import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Assessment, AssessmentSkillMapping, Skill, Evidence
from ..schemas import AssessmentCreate, AssessmentUpdate, AssessmentResponse
from ..analytics.normalizer import normalize_score

router = APIRouter(prefix="/api/assessments", tags=["assessments"])
DEFAULT_STUDENT_ID = "student-demo-1"

def format_assessment(a: Assessment, db: Session) -> AssessmentResponse:
    mappings = db.query(AssessmentSkillMapping).filter(AssessmentSkillMapping.assessment_id == a.id).all()
    mapped = []
    for m in mappings:
        sk = db.query(Skill).filter(Skill.id == m.skill_id).first()
        mapped.append({
            "skill_id": m.skill_id,
            "skill_name": sk.name if sk else m.skill_id,
            "contribution_weight": m.contribution_weight,
        })
    return AssessmentResponse(
        id=a.id,
        student_id=a.student_id,
        title=a.title,
        assessment_type=a.assessment_type,
        subject=a.subject,
        date=a.date,
        raw_score=a.raw_score,
        max_score=a.max_score,
        normalized_score=a.normalized_score,
        notes=a.notes or "",
        mapped_skills=mapped,
    )

@router.get("", response_model=List[AssessmentResponse])
def list_assessments(db: Session = Depends(get_db)):
    assessments = (
        db.query(Assessment)
        .filter(Assessment.student_id == DEFAULT_STUDENT_ID)
        .order_by(Assessment.date.desc())
        .all()
    )
    return [format_assessment(a, db) for a in assessments]

@router.post("", response_model=AssessmentResponse)
def create_assessment(payload: AssessmentCreate, db: Session = Depends(get_db)):
    try:
        norm_score = normalize_score(payload.raw_score, payload.max_score)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    asmt_id = f"asmt-{uuid.uuid4().hex[:8]}"
    asmt = Assessment(
        id=asmt_id,
        student_id=DEFAULT_STUDENT_ID,
        title=payload.title,
        assessment_type=payload.assessment_type,
        subject=payload.subject,
        date=payload.date,
        raw_score=payload.raw_score,
        max_score=payload.max_score,
        normalized_score=norm_score,
        notes=payload.notes or "",
    )
    db.add(asmt)
    db.commit()

    # Mappings and evidence
    for s_id in payload.skill_ids:
        skill = db.query(Skill).filter(Skill.id == s_id).first()
        if not skill:
            continue
        mapping = AssessmentSkillMapping(
            id=f"asm-{uuid.uuid4().hex[:8]}",
            assessment_id=asmt.id,
            skill_id=s_id,
            contribution_weight=1.0,
        )
        db.add(mapping)

        # Create concrete evidence record
        evidence = Evidence(
            id=f"ev-asmt-{asmt.id}-{s_id}",
            student_id=DEFAULT_STUDENT_ID,
            skill_id=s_id,
            source_type="assessment",
            source_id=asmt.id,
            title=f"Assessment: {asmt.title}",
            score=norm_score,
            date=asmt.date,
            notes=asmt.notes or "",
        )
        db.add(evidence)

    db.commit()
    db.refresh(asmt)
    return format_assessment(asmt, db)

@router.put("/{assessment_id}", response_model=AssessmentResponse)
def update_assessment(assessment_id: str, payload: AssessmentUpdate, db: Session = Depends(get_db)):
    asmt = db.query(Assessment).filter(Assessment.id == assessment_id).first()
    if not asmt:
        raise HTTPException(status_code=404, detail="Assessment not found.")

    if payload.title is not None:
        asmt.title = payload.title
    if payload.assessment_type is not None:
        asmt.assessment_type = payload.assessment_type
    if payload.subject is not None:
        asmt.subject = payload.subject
    if payload.date is not None:
        asmt.date = payload.date
    if payload.notes is not None:
        asmt.notes = payload.notes

    raw = payload.raw_score if payload.raw_score is not None else asmt.raw_score
    max_s = payload.max_score if payload.max_score is not None else asmt.max_score
    try:
        norm_score = normalize_score(raw, max_s)
        asmt.raw_score = raw
        asmt.max_score = max_s
        asmt.normalized_score = norm_score
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    # Update skill mappings and evidence if skill_ids provided
    if payload.skill_ids is not None:
        db.query(AssessmentSkillMapping).filter(AssessmentSkillMapping.assessment_id == asmt.id).delete()
        db.query(Evidence).filter(Evidence.source_id == asmt.id, Evidence.source_type == "assessment").delete()
        for s_id in payload.skill_ids:
            skill = db.query(Skill).filter(Skill.id == s_id).first()
            if not skill:
                continue
            mapping = AssessmentSkillMapping(
                id=f"asm-{uuid.uuid4().hex[:8]}",
                assessment_id=asmt.id,
                skill_id=s_id,
                contribution_weight=1.0,
            )
            db.add(mapping)
            db.add(
                Evidence(
                    id=f"ev-asmt-{asmt.id}-{s_id}",
                    student_id=DEFAULT_STUDENT_ID,
                    skill_id=s_id,
                    source_type="assessment",
                    source_id=asmt.id,
                    title=f"Assessment: {asmt.title}",
                    score=norm_score,
                    date=asmt.date,
                    notes=asmt.notes or "",
                )
            )
    else:
        # Update existing evidence scores
        evidence_items = db.query(Evidence).filter(Evidence.source_id == asmt.id, Evidence.source_type == "assessment").all()
        for ev in evidence_items:
            ev.score = norm_score
            ev.date = asmt.date
            ev.title = f"Assessment: {asmt.title}"

    db.commit()
    db.refresh(asmt)
    return format_assessment(asmt, db)

@router.delete("/{assessment_id}")
def delete_assessment(assessment_id: str, db: Session = Depends(get_db)):
    asmt = db.query(Assessment).filter(Assessment.id == assessment_id).first()
    if not asmt:
        raise HTTPException(status_code=404, detail="Assessment not found.")

    # Remove associated evidence
    db.query(Evidence).filter(Evidence.source_id == asmt.id, Evidence.source_type == "assessment").delete()
    db.delete(asmt)
    db.commit()
    return {"message": "Assessment and associated evidence deleted successfully."}
