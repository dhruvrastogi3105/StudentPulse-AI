"""Analytics Orchestrator Service

Queries database records for a student and executes the Python analytics pipeline:
- Score normalization
- Evidence weighting and recency decay
- Skill estimate explanations
- Target role readiness calculation
"""

from typing import Dict, List
from sqlalchemy.orm import Session
from ..models import Student, Role, RoleRequirement, Skill, Evidence, ProgressSnapshot
from .evidence_scorer import compute_skill_estimate, SkillScoreExplanation
from .readiness_scorer import calculate_role_readiness, RoleReadinessResult

def get_student_skill_estimates(db: Session, student_id: str) -> Dict[str, SkillScoreExplanation]:
    """Computes evidence-backed estimates for all skills in the catalog for a student."""
    skills = db.query(Skill).all()
    evidence_items = db.query(Evidence).filter(Evidence.student_id == student_id).all()

    # Group evidence by skill_id
    evidence_by_skill: Dict[str, List[dict]] = {s.id: [] for s in skills}
    for ev in evidence_items:
        if ev.skill_id in evidence_by_skill:
            evidence_by_skill[ev.skill_id].append({
                "id": ev.id,
                "source_type": ev.source_type,
                "title": ev.title,
                "date": ev.date,
                "score": ev.score,
                "notes": ev.notes or "",
            })

    estimates: Dict[str, SkillScoreExplanation] = {}
    for s in skills:
        estimates[s.id] = compute_skill_estimate(
            skill_id=s.id,
            skill_name=s.name,
            evidence_items=evidence_by_skill[s.id],
        )

    return estimates


def get_student_role_readiness(db: Session, student_id: str) -> RoleReadinessResult:
    """Computes role readiness and evidence coverage for a student's chosen target role."""
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student or not student.target_role_id:
        # Default role if none chosen
        role = db.query(Role).first()
    else:
        role = db.query(Role).filter(Role.id == student.target_role_id).first()

    if not role:
        return RoleReadinessResult(
            role_id="none",
            role_title="No Target Role Selected",
            readiness_score=0.0,
            evidence_coverage=0.0,
            total_required_skills=0,
            measured_skills_count=0,
            unmeasured_skills_count=0,
            sparse_skills_count=0,
            strongest_skills=[],
            improvement_areas=[],
            unmeasured_skills=[],
            all_role_skills=[],
            calculation_steps=["Select a target role in your profile to view readiness."],
        )

    # Fetch role requirements
    requirements_records = db.query(RoleRequirement).filter(RoleRequirement.role_id == role.id).all()
    requirements = []
    for req in requirements_records:
        skill = db.query(Skill).filter(Skill.id == req.skill_id).first()
        requirements.append({
            "skill_id": req.skill_id,
            "skill_name": skill.name if skill else req.skill_id,
            "importance": req.importance,
            "weight": req.weight,
            "target_score": req.target_score,
        })

    skill_estimates = get_student_skill_estimates(db, student_id)
    return calculate_role_readiness(
        role_id=role.id,
        role_title=role.title,
        requirements=requirements,
        skill_estimates=skill_estimates,
    )
