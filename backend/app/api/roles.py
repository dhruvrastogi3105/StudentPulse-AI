import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Role, RoleRequirement, Skill, Student
from ..schemas import RoleResponse, RoleCreate, RoleUpdate, RoleRequirementSchema
from ..analytics.action_sync import sync_actions_for_student_goal

router = APIRouter(prefix="/api/roles", tags=["roles"])
DEFAULT_STUDENT_ID = "student-demo-1"


def format_role_response(role: Role, db: Session) -> RoleResponse:
    requirements = db.query(RoleRequirement).filter(RoleRequirement.role_id == role.id).all()
    req_schemas = []
    for r in requirements:
        skill = db.query(Skill).filter(Skill.id == r.skill_id).first()
        req_schemas.append(RoleRequirementSchema(
            skill_id=r.skill_id,
            skill_name=skill.name if skill else r.skill_id,
            importance=r.importance,
            weight=r.weight,
            target_score=r.target_score,
        ))
    return RoleResponse(
        id=role.id,
        title=role.title,
        department=role.department,
        description=role.description or "",
        is_custom=role.is_custom,
        requirements=req_schemas,
    )


@router.get("", response_model=List[RoleResponse])
def list_roles(db: Session = Depends(get_db)):
    roles = db.query(Role).all()
    return [format_role_response(r, db) for r in roles]


@router.get("/{role_id}", response_model=RoleResponse)
def get_role(role_id: str, db: Session = Depends(get_db)):
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found.")
    return format_role_response(role, db)


@router.post("", response_model=RoleResponse)
def create_role(payload: RoleCreate, db: Session = Depends(get_db)):
    existing = db.query(Role).filter(Role.id == payload.id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Role with this ID already exists.")

    role = Role(
        id=payload.id,
        title=payload.title,
        department=payload.department,
        description=payload.description or "",
        is_custom=True,
    )
    db.add(role)
    db.commit()

    for req in payload.requirements:
        skill = db.query(Skill).filter(Skill.id == req.skill_id).first()
        if not skill:
            continue
        rr = RoleRequirement(
            id=f"req-{uuid.uuid4().hex[:8]}",
            role_id=role.id,
            skill_id=req.skill_id,
            importance=req.importance,
            weight=req.weight,
            target_score=req.target_score,
        )
        db.add(rr)
    db.commit()

    return format_role_response(role, db)


@router.put("/{role_id}", response_model=RoleResponse)
def update_role(role_id: str, payload: RoleUpdate, db: Session = Depends(get_db)):
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found.")

    if payload.title is not None:
        role.title = payload.title
    if payload.department is not None:
        role.department = payload.department
    if payload.description is not None:
        role.description = payload.description

    if payload.requirements is not None:
        db.query(RoleRequirement).filter(RoleRequirement.role_id == role.id).delete()
        for req in payload.requirements:
            skill = db.query(Skill).filter(Skill.id == req.skill_id).first()
            if not skill:
                continue
            db.add(RoleRequirement(
                id=f"req-{uuid.uuid4().hex[:8]}",
                role_id=role.id,
                skill_id=req.skill_id,
                importance=req.importance,
                weight=req.weight,
                target_score=req.target_score,
            ))

    db.commit()
    db.refresh(role)

    # Re-sync actions if this is the student's active target role
    student = db.query(Student).filter(Student.id == DEFAULT_STUDENT_ID).first()
    if student and student.target_role_id == role.id:
        sync_actions_for_student_goal(db, student.id, replace_other_roles=True)

    return format_role_response(role, db)
