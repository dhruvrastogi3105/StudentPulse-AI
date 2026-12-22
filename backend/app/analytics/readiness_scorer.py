"""Role Readiness Calculation Module

Calculates role readiness scores and evidence coverage from a student's
evidence-based skill estimates and role requirements.

Separates measured performance from evidence coverage and explicitly
excludes unmeasured skills from the score average.
"""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel
from .evidence_scorer import SkillScoreExplanation

DISCLAIMER_TEXT = (
    "Estimated based on available student evidence. Not a hiring prediction "
    "or employment outcome guarantee."
)

class RoleSkillMetric(BaseModel):
    skill_id: str
    skill_name: str
    importance: str  # Critical, High, Medium
    role_weight: float
    target_score: float
    estimated_level: Optional[float]
    status: str
    status_label: str
    confidence_score: float
    evidence_count: int
    latest_evidence_date: Optional[str]
    is_measured: bool
    gap_to_target: Optional[float]  # target_score - estimated_level (positive means gap)
    contribution_to_readiness: Optional[float]


class RoleReadinessResult(BaseModel):
    role_id: str
    role_title: str
    readiness_score: float  # 0.0 to 100.0 (evidence-based average of measured skills)
    evidence_coverage: float  # 0.0 to 100.0 (% of required skills with >=1 evidence)
    total_required_skills: int
    measured_skills_count: int
    unmeasured_skills_count: int
    sparse_skills_count: int
    strongest_skills: List[RoleSkillMetric]
    improvement_areas: List[RoleSkillMetric]
    unmeasured_skills: List[RoleSkillMetric]
    all_role_skills: List[RoleSkillMetric]
    calculation_steps: List[str]
    disclaimer: str = DISCLAIMER_TEXT


def calculate_role_readiness(
    role_id: str,
    role_title: str,
    requirements: List[Dict[str, Any]],
    skill_estimates: Dict[str, SkillScoreExplanation],
) -> RoleReadinessResult:
    """Calculates overall role readiness score and evidence coverage.
    
    Args:
        role_id: ID of the target role.
        role_title: Name/title of target role.
        requirements: List of role requirement dicts (skill_id, importance, weight, target_score).
        skill_estimates: Dict mapping skill_id to its SkillScoreExplanation.
        
    Returns:
        RoleReadinessResult containing detailed breakdown and explanation.
    """
    if not requirements:
        return RoleReadinessResult(
            role_id=role_id,
            role_title=role_title,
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
            calculation_steps=["No required skills defined for this role."],
            disclaimer=DISCLAIMER_TEXT,
        )

    all_metrics: List[RoleSkillMetric] = []
    measured_metrics: List[RoleSkillMetric] = []
    unmeasured_metrics: List[RoleSkillMetric] = []
    sparse_metrics: List[RoleSkillMetric] = []

    total_weighted_score = 0.0
    total_measured_weight = 0.0

    for req in requirements:
        s_id = req["skill_id"]
        s_name = req.get("skill_name", s_id)
        importance = req.get("importance", "High")
        role_weight = float(req.get("weight", 1.0))
        target_score = float(req.get("target_score", 75.0))

        estimate = skill_estimates.get(s_id)
        is_measured = estimate is not None and estimate.estimated_level is not None

        if is_measured:
            est_lvl = estimate.estimated_level
            conf = estimate.confidence_score
            count = estimate.evidence_count
            latest = estimate.latest_evidence_date
            status = estimate.status
            status_label = estimate.status_label
            gap = round(target_score - est_lvl, 1)

            weighted_val = est_lvl * role_weight
            total_weighted_score += weighted_val
            total_measured_weight += role_weight

            metric = RoleSkillMetric(
                skill_id=s_id,
                skill_name=s_name,
                importance=importance,
                role_weight=role_weight,
                target_score=target_score,
                estimated_level=est_lvl,
                status=status,
                status_label=status_label,
                confidence_score=conf,
                evidence_count=count,
                latest_evidence_date=latest,
                is_measured=True,
                gap_to_target=gap,
                contribution_to_readiness=round(weighted_val, 2),
            )
            measured_metrics.append(metric)
            if status == "SPARSE_EVIDENCE":
                sparse_metrics.append(metric)
        else:
            metric = RoleSkillMetric(
                skill_id=s_id,
                skill_name=s_name,
                importance=importance,
                role_weight=role_weight,
                target_score=target_score,
                estimated_level=None,
                status="INSUFFICIENT_EVIDENCE",
                status_label="Not enough evidence",
                confidence_score=0.0,
                evidence_count=0,
                latest_evidence_date=None,
                is_measured=False,
                gap_to_target=None,
                contribution_to_readiness=None,
            )
            unmeasured_metrics.append(metric)

        all_metrics.append(metric)

    total_req_count = len(requirements)
    measured_count = len(measured_metrics)
    unmeasured_count = len(unmeasured_metrics)
    evidence_coverage = round((measured_count / total_req_count) * 100.0, 1) if total_req_count > 0 else 0.0

    if total_measured_weight > 0:
        raw_readiness = total_weighted_score / total_measured_weight
        readiness_score = round(min(100.0, max(0.0, raw_readiness)), 1)
    else:
        readiness_score = 0.0

    # Strongest supported skills: measured, high estimated level, decent confidence
    strongest_skills = sorted(
        [m for m in measured_metrics if m.estimated_level is not None and m.estimated_level >= 75.0],
        key=lambda m: (m.estimated_level or 0) * m.confidence_score,
        reverse=True,
    )[:3]

    # Improvement areas: measured skills with gap > 0 (or low score), sorted by importance and gap
    importance_order = {"Critical": 3, "High": 2, "Medium": 1}
    improvement_areas = sorted(
        [m for m in measured_metrics if m.gap_to_target is not None and m.gap_to_target > 0],
        key=lambda m: (importance_order.get(m.importance, 1), m.gap_to_target or 0),
        reverse=True,
    )[:3]

    # Transparent calculation steps
    steps = [
        f"Analyzed {total_req_count} target skill requirements for {role_title}.",
        f"Evidence Coverage: {measured_count} of {total_req_count} skills have concrete student evidence ({evidence_coverage}% coverage).",
        f"Excluded {unmeasured_count} unmeasured skill(s) from the readiness average to avoid penalizing missing evidence as zero competence.",
    ]
    if total_measured_weight > 0:
        steps.append(
            f"Role Readiness Estimate: Weighted average of {measured_count} measured skills = {readiness_score}%."
        )
    else:
        steps.append("Role Readiness Estimate: 0.0% because no role skills have verified evidence yet.")

    return RoleReadinessResult(
        role_id=role_id,
        role_title=role_title,
        readiness_score=readiness_score,
        evidence_coverage=evidence_coverage,
        total_required_skills=total_req_count,
        measured_skills_count=measured_count,
        unmeasured_skills_count=unmeasured_count,
        sparse_skills_count=len(sparse_metrics),
        strongest_skills=strongest_skills,
        improvement_areas=improvement_areas,
        unmeasured_skills=unmeasured_metrics,
        all_role_skills=all_metrics,
        calculation_steps=steps,
        disclaimer=DISCLAIMER_TEXT,
    )
