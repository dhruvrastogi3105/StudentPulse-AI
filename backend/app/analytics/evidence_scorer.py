"""Evidence-Based Skill Estimation Module

Calculates estimated mastery levels for skills based on concrete student evidence,
taking into account source type weights, recency decay, and evidence sufficiency.
Never treats missing evidence as zero mastery.
"""

import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel

DEFAULT_SOURCE_WEIGHTS = {
    "assessment": 0.35,
    "project": 0.30,
    "interview": 0.20,
    "certification": 0.15,
    "activity": 0.10,
}

class EvidenceContribution(BaseModel):
    id: str
    source_type: str
    title: str
    date: str
    raw_score: float
    source_weight: float
    recency_factor: float
    effective_weight: float
    weighted_contribution: float


class SkillScoreExplanation(BaseModel):
    skill_id: str
    skill_name: str
    status: str  # "INSUFFICIENT_EVIDENCE" | "SPARSE_EVIDENCE" | "SUFFICIENT_EVIDENCE"
    status_label: str  # Human readable badge
    estimated_level: Optional[float]  # None if insufficient evidence
    confidence_score: float  # 0.0 to 1.0
    coverage_tier: str  # "NONE" | "LOW" | "MEDIUM" | "HIGH"
    evidence_count: int
    latest_evidence_date: Optional[str]
    evidence_breakdown: List[EvidenceContribution]
    calculation_summary: str


def calculate_recency_factor(evidence_date_str: str, reference_date: Optional[datetime.date] = None) -> float:
    """Calculate a recency decay multiplier between 0.70 and 1.0 based on elapsed days.
    
    Recent evidence (within 90 days) has full 1.0 weighting.
    Older evidence gradually decays to 0.70 floor.
    """
    if not reference_date:
        reference_date = datetime.date.today()

    try:
        # Support formats like YYYY-MM-DD
        ev_date = datetime.datetime.strptime(evidence_date_str.split("T")[0], "%Y-%m-%d").date()
    except Exception:
        return 0.85  # Default if date cannot be parsed

    days_old = max(0, (reference_date - ev_date).days)
    if days_old <= 90:
        return 1.0
    elif days_old <= 180:
        return 0.90
    elif days_old <= 365:
        return 0.80
    else:
        return 0.70


def compute_skill_estimate(
    skill_id: str,
    skill_name: str,
    evidence_items: List[Dict[str, Any]],
    source_weights: Optional[Dict[str, float]] = None,
    reference_date: Optional[datetime.date] = None,
) -> SkillScoreExplanation:
    """Computes the estimated skill level from a list of evidence records.
    
    If no evidence exists, returns status='INSUFFICIENT_EVIDENCE' with estimated_level=None.
    """
    weights = source_weights or DEFAULT_SOURCE_WEIGHTS
    
    if not evidence_items:
        return SkillScoreExplanation(
            skill_id=skill_id,
            skill_name=skill_name,
            status="INSUFFICIENT_EVIDENCE",
            status_label="Not enough evidence",
            estimated_level=None,
            confidence_score=0.0,
            coverage_tier="NONE",
            evidence_count=0,
            latest_evidence_date=None,
            evidence_breakdown=[],
            calculation_summary=(
                f"No verified evidence found for {skill_name}. "
                "Skill level cannot be estimated without at least one assessment, project, or practice record."
            ),
        )

    breakdown: List[EvidenceContribution] = []
    total_effective_weight = 0.0
    weighted_sum = 0.0
    latest_date_str = None
    distinct_sources = set()

    for item in evidence_items:
        source_type = item.get("source_type", "activity").lower()
        base_weight = weights.get(source_type, 0.15)
        raw_score = float(item.get("score", 70.0))
        date_str = str(item.get("date", "2026-01-01"))
        
        # Track latest date
        if latest_date_str is None or date_str > latest_date_str:
            latest_date_str = date_str

        distinct_sources.add(source_type)
        recency = calculate_recency_factor(date_str, reference_date)
        eff_weight = base_weight * recency

        weighted_contrib = raw_score * eff_weight
        weighted_sum += weighted_contrib
        total_effective_weight += eff_weight

        breakdown.append(
            EvidenceContribution(
                id=str(item.get("id", "")),
                source_type=source_type,
                title=str(item.get("title", f"{source_type.title()} Evidence")),
                date=date_str,
                raw_score=round(raw_score, 1),
                source_weight=base_weight,
                recency_factor=round(recency, 2),
                effective_weight=round(eff_weight, 3),
                weighted_contribution=round(weighted_contrib, 2),
            )
        )

    estimated_level = round(weighted_sum / total_effective_weight, 1) if total_effective_weight > 0 else 0.0
    count = len(evidence_items)

    # Determine status & confidence
    if count == 1:
        status = "SPARSE_EVIDENCE"
        status_label = "Sparse evidence"
        confidence_score = 0.45
        coverage_tier = "LOW"
        summary = (
            f"Estimated at {estimated_level}% based on 1 evidence source ({breakdown[0].source_type}). "
            "Additional evidence recommended to establish a high-confidence baseline."
        )
    elif count == 2:
        status = "SUFFICIENT_EVIDENCE"
        status_label = "Moderate evidence"
        confidence_score = 0.70 if len(distinct_sources) > 1 else 0.60
        coverage_tier = "MEDIUM"
        summary = (
            f"Estimated at {estimated_level}% across {count} evidence items. "
            f"Evidence spans {len(distinct_sources)} distinct source type(s)."
        )
    else:
        status = "SUFFICIENT_EVIDENCE"
        status_label = "Sufficient evidence"
        confidence_score = min(0.95, 0.75 + (0.05 * min(count, 4)))
        coverage_tier = "HIGH"
        summary = (
            f"Robust estimate of {estimated_level}% supported by {count} evidence records "
            f"across {len(distinct_sources)} category(ies)."
        )

    return SkillScoreExplanation(
        skill_id=skill_id,
        skill_name=skill_name,
        status=status,
        status_label=status_label,
        estimated_level=estimated_level,
        confidence_score=round(confidence_score, 2),
        coverage_tier=coverage_tier,
        evidence_count=count,
        latest_evidence_date=latest_date_str,
        evidence_breakdown=breakdown,
        calculation_summary=summary,
    )
