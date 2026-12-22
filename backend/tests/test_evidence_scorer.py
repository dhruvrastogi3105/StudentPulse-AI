import datetime
import pytest
from app.analytics.evidence_scorer import (
    compute_skill_estimate,
    calculate_recency_factor,
    DEFAULT_SOURCE_WEIGHTS,
)

def test_missing_evidence_honesty():
    """Verify that a skill with no evidence is labeled 'INSUFFICIENT_EVIDENCE' and never 0 mastery."""
    result = compute_skill_estimate(
        skill_id="skill-cloud",
        skill_name="Cloud Infrastructure & Docker",
        evidence_items=[],
    )
    assert result.status == "INSUFFICIENT_EVIDENCE"
    assert result.status_label == "Not enough evidence"
    assert result.estimated_level is None
    assert result.confidence_score == 0.0
    assert result.coverage_tier == "NONE"
    assert result.evidence_count == 0
    assert "No verified evidence found" in result.calculation_summary

def test_single_evidence_sparse():
    """Single evidence item is marked sparse with low confidence."""
    evidence = [{
        "id": "ev-1",
        "source_type": "assessment",
        "title": "SQL Quiz",
        "date": "2026-11-01",
        "score": 85.0,
    }]
    ref_date = datetime.date(2026, 11, 15)
    result = compute_skill_estimate("skill-sql", "SQL", evidence, reference_date=ref_date)

    assert result.status == "SPARSE_EVIDENCE"
    assert result.status_label == "Sparse evidence"
    assert result.estimated_level == 85.0
    assert result.confidence_score == 0.45
    assert result.coverage_tier == "LOW"
    assert result.evidence_count == 1

def test_multiple_evidence_weighting():
    """Verify weighted blending across assessments and projects."""
    ref_date = datetime.date(2026, 11, 15)
    # Assessment: weight 0.35, recent (multiplier 1.0) -> eff weight 0.35 * 1.0 = 0.35. Score 90
    # Project: weight 0.30, recent (multiplier 1.0) -> eff weight 0.30 * 1.0 = 0.30. Score 80
    # Total effective weight = 0.65
    # Weighted sum = (90 * 0.35) + (80 * 0.30) = 31.5 + 24.0 = 55.5
    # Estimate = 55.5 / 0.65 = 85.38 -> 85.4
    evidence = [
        {"id": "ev-1", "source_type": "assessment", "title": "Exam", "date": "2026-11-01", "score": 90.0},
        {"id": "ev-2", "source_type": "project", "title": "Web App", "date": "2026-10-20", "score": 80.0},
    ]
    result = compute_skill_estimate("skill-algo", "Algorithms", evidence, reference_date=ref_date)
    assert result.status == "SUFFICIENT_EVIDENCE"
    assert result.estimated_level == 85.4
    assert result.evidence_count == 2
    assert result.confidence_score >= 0.70

def test_recency_decay():
    """Verify older evidence is discounted."""
    ref_date = datetime.date(2026, 11, 15)
    # Within 90 days
    assert calculate_recency_factor("2026-10-01", ref_date) == 1.0
    # Between 91 and 180 days
    assert calculate_recency_factor("2026-06-01", ref_date) == 0.90
    # Older than 365 days
    assert calculate_recency_factor("2024-01-01", ref_date) == 0.70
