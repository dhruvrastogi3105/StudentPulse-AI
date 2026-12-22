import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Project, ProjectSkillMapping, Skill, Evidence
from ..schemas import ProjectCreate, ProjectUpdate, ProjectResponse

router = APIRouter(prefix="/api/projects", tags=["projects"])
DEFAULT_STUDENT_ID = "student-demo-1"

def format_project(p: Project, db: Session) -> ProjectResponse:
    mappings = db.query(ProjectSkillMapping).filter(ProjectSkillMapping.project_id == p.id).all()
    mapped = []
    for m in mappings:
        sk = db.query(Skill).filter(Skill.id == m.skill_id).first()
        mapped.append({
            "skill_id": m.skill_id,
            "skill_name": sk.name if sk else m.skill_id,
            "contribution_weight": m.contribution_weight,
        })
    return ProjectResponse(
        id=p.id,
        student_id=p.student_id,
        title=p.title,
        description=p.description or "",
        start_date=p.start_date or "",
        end_date=p.end_date or "",
        tools=p.tools or "",
        role_title=p.role_title or "Contributor",
        repository_url=p.repository_url or "",
        live_url=p.live_url or "",
        personal_contribution=p.personal_contribution or "",
        demonstrated_level=p.demonstrated_level,
        mapped_skills=mapped,
    )

@router.get("", response_model=List[ProjectResponse])
def list_projects(db: Session = Depends(get_db)):
    projects = (
        db.query(Project)
        .filter(Project.student_id == DEFAULT_STUDENT_ID)
        .order_by(Project.created_at.desc())
        .all()
    )
    return [format_project(p, db) for p in projects]

@router.post("", response_model=ProjectResponse)
def create_project(payload: ProjectCreate, db: Session = Depends(get_db)):
    proj_id = f"proj-{uuid.uuid4().hex[:8]}"
    proj = Project(
        id=proj_id,
        student_id=DEFAULT_STUDENT_ID,
        title=payload.title,
        description=payload.description,
        start_date=payload.start_date,
        end_date=payload.end_date,
        tools=payload.tools,
        role_title=payload.role_title,
        repository_url=payload.repository_url or "",
        live_url=payload.live_url or "",
        personal_contribution=payload.personal_contribution,
        demonstrated_level=payload.demonstrated_level,
    )
    db.add(proj)
    db.commit()

    # Mappings and evidence
    date_val = payload.end_date or payload.start_date or "2026-11-01"
    for s_id in payload.skill_ids:
        skill = db.query(Skill).filter(Skill.id == s_id).first()
        if not skill:
            continue
        mapping = ProjectSkillMapping(
            id=f"psm-{uuid.uuid4().hex[:8]}",
            project_id=proj.id,
            skill_id=s_id,
            contribution_weight=1.0,
        )
        db.add(mapping)

        # Create calibrated project evidence
        ev = Evidence(
            id=f"ev-proj-{proj.id}-{s_id}",
            student_id=DEFAULT_STUDENT_ID,
            skill_id=s_id,
            source_type="project",
            source_id=proj.id,
            title=f"Project: {proj.title} ({proj.role_title})",
            score=payload.demonstrated_level,
            date=date_val,
            notes=f"Personal Contribution: {payload.personal_contribution}",
        )
        db.add(ev)

    db.commit()
    db.refresh(proj)
    return format_project(proj, db)

@router.put("/{project_id}", response_model=ProjectResponse)
def update_project(project_id: str, payload: ProjectUpdate, db: Session = Depends(get_db)):
    proj = db.query(Project).filter(Project.id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")

    if payload.title is not None:
        proj.title = payload.title
    if payload.description is not None:
        proj.description = payload.description
    if payload.start_date is not None:
        proj.start_date = payload.start_date
    if payload.end_date is not None:
        proj.end_date = payload.end_date
    if payload.tools is not None:
        proj.tools = payload.tools
    if payload.role_title is not None:
        proj.role_title = payload.role_title
    if payload.repository_url is not None:
        proj.repository_url = payload.repository_url
    if payload.live_url is not None:
        proj.live_url = payload.live_url
    if payload.personal_contribution is not None:
        proj.personal_contribution = payload.personal_contribution
    if payload.demonstrated_level is not None:
        proj.demonstrated_level = payload.demonstrated_level

    # Update skills and evidence if skill_ids specified
    if payload.skill_ids is not None:
        db.query(ProjectSkillMapping).filter(ProjectSkillMapping.project_id == proj.id).delete()
        db.query(Evidence).filter(Evidence.source_id == proj.id, Evidence.source_type == "project").delete()
        date_val = proj.end_date or proj.start_date or "2026-11-01"
        for s_id in payload.skill_ids:
            skill = db.query(Skill).filter(Skill.id == s_id).first()
            if not skill:
                continue
            mapping = ProjectSkillMapping(
                id=f"psm-{uuid.uuid4().hex[:8]}",
                project_id=proj.id,
                skill_id=s_id,
                contribution_weight=1.0,
            )
            db.add(mapping)
            db.add(
                Evidence(
                    id=f"ev-proj-{proj.id}-{s_id}",
                    student_id=DEFAULT_STUDENT_ID,
                    skill_id=s_id,
                    source_type="project",
                    source_id=proj.id,
                    title=f"Project: {proj.title} ({proj.role_title})",
                    score=proj.demonstrated_level,
                    date=date_val,
                    notes=f"Personal Contribution: {proj.personal_contribution}",
                )
            )

    db.commit()
    db.refresh(proj)
    return format_project(proj, db)

@router.delete("/{project_id}")
def delete_project(project_id: str, db: Session = Depends(get_db)):
    proj = db.query(Project).filter(Project.id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")

    db.query(Evidence).filter(Evidence.source_id == proj.id, Evidence.source_type == "project").delete()
    db.delete(proj)
    db.commit()
    return {"message": "Project and associated evidence removed."}
