from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import (
    Student,
    Role,
    RoleRequirement,
    Skill,
    Assessment,
    Project,
    InterviewSession,
    ActionPlanItem,
    ProgressSnapshot,
)
from ..schemas import (
    DashboardResponse,
    StudentResponse,
    RoleResponse,
    RoleRequirementSchema,
    ActionItemResponse,
    ProgressSnapshotDTO,
    RecentActivityDTO,
)
from ..analytics.service import get_student_role_readiness

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])

DEFAULT_STUDENT_ID = "student-demo-1"
PRIORITY_ORDER = {"High": 0, "Medium": 1, "Low": 2}


@router.get("", response_model=DashboardResponse)
def get_dashboard_summary(db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.id == DEFAULT_STUDENT_ID).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student record not found. Please re-seed demo data.")

    target_role = db.query(Role).filter(Role.id == student.target_role_id).first()
    if not target_role:
        target_role = db.query(Role).first()

    # Get requirements
    requirements = db.query(RoleRequirement).filter(RoleRequirement.role_id == target_role.id).all()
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

    role_resp = RoleResponse(
        id=target_role.id,
        title=target_role.title,
        department=target_role.department,
        description=target_role.description or "",
        is_custom=target_role.is_custom,
        requirements=req_schemas,
    )

    # Compute live readiness and coverage
    readiness = get_student_role_readiness(db, student.id)

    # Fetch Next Best Actions (sorted properly: High -> Medium -> Low)
    incomplete_actions = (
        db.query(ActionPlanItem)
        .filter(ActionPlanItem.student_id == student.id, ActionPlanItem.status != "Completed")
        .all()
    )
    incomplete_actions.sort(key=lambda a: PRIORITY_ORDER.get(a.priority, 1))
    top_actions = incomplete_actions[:4]

    action_dtos = []
    for a in top_actions:
        skill_name = None
        if a.skill_id:
            sk = db.query(Skill).filter(Skill.id == a.skill_id).first()
            skill_name = sk.name if sk else None
        action_dtos.append(
            ActionItemResponse(
                id=a.id,
                student_id=a.student_id,
                skill_id=a.skill_id,
                skill_name=skill_name,
                role_id=a.role_id,
                source=a.source or "auto",
                title=a.title,
                description=a.description or "",
                reason=a.reason,
                task=a.task,
                estimated_time=a.estimated_time,
                completion_criteria=a.completion_criteria,
                priority=a.priority,
                status=a.status,
                completed_at=a.completed_at.isoformat() if a.completed_at else None,
                created_at=a.created_at.isoformat() if a.created_at else "",
            )
        )

    # Build Recent Activity feed from assessments, projects, interviews, and completed actions
    recent_items: list[RecentActivityDTO] = []

    for asmt in db.query(Assessment).filter(Assessment.student_id == student.id).all():
        recent_items.append(
            RecentActivityDTO(
                id=f"actv-{asmt.id}",
                type="assessment",
                title=asmt.title,
                detail=f"{asmt.assessment_type} • Scored {asmt.normalized_score}% ({asmt.subject})",
                date=asmt.date,
            )
        )

    for proj in db.query(Project).filter(Project.student_id == student.id).all():
        recent_items.append(
            RecentActivityDTO(
                id=f"actv-{proj.id}",
                type="project",
                title=proj.title,
                detail=f"{proj.role_title} • {proj.tools}",
                date=proj.end_date or proj.start_date or "2026-11-01",
            )
        )

    for sess in db.query(InterviewSession).filter(InterviewSession.student_id == student.id).all():
        sess_date = sess.created_at.strftime("%Y-%m-%d") if sess.created_at else "2026-11-15"
        recent_items.append(
            RecentActivityDTO(
                id=f"actv-{sess.id}",
                type="interview",
                title=f"Interview Practice: {sess.target_role}",
                detail=f"{sess.mode.title()} session • Score {sess.overall_score}%",
                date=sess_date,
            )
        )

    for act in db.query(ActionPlanItem).filter(ActionPlanItem.student_id == student.id, ActionPlanItem.status == "Completed").all():
        done_date = act.completed_at.strftime("%Y-%m-%d") if act.completed_at else "2026-11-08"
        recent_items.append(
            RecentActivityDTO(
                id=f"actv-{act.id}",
                type="action",
                title=f"Completed: {act.title}",
                detail=f"Action plan task • {act.estimated_time}",
                date=done_date,
            )
        )

    recent_items.sort(key=lambda x: x.date, reverse=True)
    recent_items = recent_items[:6]

    # Fetch progress snapshots
    snapshots = (
        db.query(ProgressSnapshot)
        .filter(ProgressSnapshot.student_id == student.id)
        .order_by(ProgressSnapshot.date.asc())
        .all()
    )
    snapshot_dtos = [
        ProgressSnapshotDTO(
            date=s.date,
            readiness_score=s.readiness_score,
            evidence_coverage=s.evidence_coverage,
            measured_skills_count=s.measured_skills_count,
            total_skills_count=s.total_skills_count,
        )
        for s in snapshots
    ]

    # Format student response
    student_resp = StudentResponse(
        id=student.id,
        name=student.name,
        email=student.email,
        university=student.university,
        major=student.major,
        graduation_year=student.graduation_year,
        bio=student.bio or "",
        target_role_id=student.target_role_id,
        target_role_title=target_role.title,
    )

    strongest_dicts = [s.model_dump() for s in readiness.strongest_skills]
    improvement_dicts = [s.model_dump() for s in readiness.improvement_areas]
    insufficient_dicts = [s.model_dump() for s in readiness.unmeasured_skills]
    all_role_skill_dicts = [s.model_dump() for s in readiness.all_role_skills]

    scoring_audit = {
        "formula": "Readiness = Sum(Measured_Skill_Score * Weight) / Sum(Measured_Weights)",
        "source_weights": {
            "Assessments": "35%",
            "Projects": "30%",
            "Technical Interviews": "20%",
            "Certifications": "15%",
        },
        "recency_multipliers": {
            "<= 90 days": "1.00x",
            "91 - 180 days": "0.90x",
            "181 - 365 days": "0.80x",
            "> 365 days": "0.70x",
        },
        "calculation_steps": readiness.calculation_steps,
        "note": "Unmeasured skills are completely excluded from the readiness score average and tracked transparently under Evidence Coverage.",
    }

    return DashboardResponse(
        student=student_resp,
        target_role=role_resp,
        readiness_score=readiness.readiness_score,
        evidence_coverage=readiness.evidence_coverage,
        total_required_skills=readiness.total_required_skills,
        measured_skills_count=readiness.measured_skills_count,
        unmeasured_skills_count=readiness.unmeasured_skills_count,
        skills_with_insufficient_evidence=insufficient_dicts,
        strongest_skills=strongest_dicts,
        priority_improvement_areas=improvement_dicts,
        all_role_skills=all_role_skill_dicts,
        next_best_actions=action_dtos,
        recent_activity=recent_items,
        progress_history=snapshot_dtos,
        scoring_audit=scoring_audit,
        disclaimer=readiness.disclaimer,
    )
