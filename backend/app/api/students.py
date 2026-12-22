from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Student, Role
from ..schemas import StudentResponse, StudentUpdate
from ..analytics.action_sync import sync_actions_for_student_goal

router = APIRouter(prefix="/api/student", tags=["student"])
DEFAULT_STUDENT_ID = "student-demo-1"


@router.get("/me", response_model=StudentResponse)
def get_current_student(db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.id == DEFAULT_STUDENT_ID).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    target_role_title = None
    if student.target_role_id:
        role = db.query(Role).filter(Role.id == student.target_role_id).first()
        if role:
            target_role_title = role.title

    return StudentResponse(
        id=student.id,
        name=student.name,
        email=student.email,
        university=student.university,
        major=student.major,
        graduation_year=student.graduation_year,
        bio=student.bio or "",
        target_role_id=student.target_role_id,
        target_role_title=target_role_title,
    )


@router.put("/me", response_model=StudentResponse)
def update_current_student(payload: StudentUpdate, db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.id == DEFAULT_STUDENT_ID).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    previous_role_id = student.target_role_id

    if payload.name is not None:
        student.name = payload.name
    if payload.email is not None:
        student.email = payload.email
    if payload.university is not None:
        student.university = payload.university
    if payload.major is not None:
        student.major = payload.major
    if payload.graduation_year is not None:
        student.graduation_year = payload.graduation_year
    if payload.bio is not None:
        student.bio = payload.bio
    if payload.target_role_id is not None:
        role = db.query(Role).filter(Role.id == payload.target_role_id).first()
        if not role:
            raise HTTPException(status_code=400, detail="Specified target_role_id does not exist.")
        student.target_role_id = payload.target_role_id

    db.commit()
    db.refresh(student)

    # Automatically sync Personalized Action Plan tasks when target career goal changes
    if payload.target_role_id is not None and payload.target_role_id != previous_role_id:
        sync_actions_for_student_goal(db, student.id, replace_other_roles=True)

    target_role_title = None
    if student.target_role_id:
        role = db.query(Role).filter(Role.id == student.target_role_id).first()
        if role:
            target_role_title = role.title

    return StudentResponse(
        id=student.id,
        name=student.name,
        email=student.email,
        university=student.university,
        major=student.major,
        graduation_year=student.graduation_year,
        bio=student.bio or "",
        target_role_id=student.target_role_id,
        target_role_title=target_role_title,
    )
