import pytest
from app.analytics.readiness_scorer import calculate_role_readiness
from app.analytics.evidence_scorer import SkillScoreExplanation
from app.analytics.recommender import generate_recommendations

def test_recommendation_prioritization_and_grounding():
    requirements = [
        {"skill_id": "skill-gap", "skill_name": "Distributed Systems", "importance": "Critical", "weight": 1.0, "target_score": 85.0},
        {"skill_id": "skill-unmeasured", "skill_name": "Cloud DevOps", "importance": "Critical", "weight": 1.0, "target_score": 80.0},
        {"skill_id": "skill-sparse", "skill_name": "API Testing", "importance": "Medium", "weight": 0.8, "target_score": 75.0},
    ]

    skill_estimates = {
        # Gap skill: score 70 vs target 85
        "skill-gap": SkillScoreExplanation(
            skill_id="skill-gap",
            skill_name="Distributed Systems",
            status="SUFFICIENT_EVIDENCE",
            status_label="Sufficient evidence",
            estimated_level=70.0,
            confidence_score=0.85,
            coverage_tier="HIGH",
            evidence_count=2,
            latest_evidence_date="2026-11-01",
            evidence_breakdown=[],
            calculation_summary="Summary",
        ),
        # Unmeasured skill
        "skill-unmeasured": SkillScoreExplanation(
            skill_id="skill-unmeasured",
            skill_name="Cloud DevOps",
            status="INSUFFICIENT_EVIDENCE",
            status_label="Not enough evidence",
            estimated_level=None,
            confidence_score=0.0,
            coverage_tier="NONE",
            evidence_count=0,
            latest_evidence_date=None,
            evidence_breakdown=[],
            calculation_summary="No evidence",
        ),
        # Sparse skill: score 80 vs target 75 (no gap, but only 1 evidence)
        "skill-sparse": SkillScoreExplanation(
            skill_id="skill-sparse",
            skill_name="API Testing",
            status="SPARSE_EVIDENCE",
            status_label="Sparse evidence",
            estimated_level=80.0,
            confidence_score=0.45,
            coverage_tier="LOW",
            evidence_count=1,
            latest_evidence_date="2026-11-01",
            evidence_breakdown=[],
            calculation_summary="Sparse",
        ),
    }

    readiness = calculate_role_readiness("role-swe", "Software Engineer", requirements, skill_estimates)
    recommendations = generate_recommendations(readiness)

    # Must contain baseline evidence recommendation for unmeasured skill
    unmeasured_recs = [r for r in recommendations if r.skill_id == "skill-unmeasured"]
    assert len(unmeasured_recs) == 1
    assert unmeasured_recs[0].action_type == "BASELINE_EVIDENCE"
    assert "no verified assessments, projects, or practice records exist" in unmeasured_recs[0].reason
    # Ensure it did not claim student is bad/deficient, but recommends baseline collection
    assert "Establish Baseline Evidence" in unmeasured_recs[0].title

    # Must contain gap closure for skill-gap
    gap_recs = [r for r in recommendations if r.skill_id == "skill-gap"]
    assert len(gap_recs) == 1
    assert gap_recs[0].action_type == "GAP_CLOSURE"
    assert "70.0%" in gap_recs[0].reason
    assert "85.0%" in gap_recs[0].reason

    # Must contain reinforcement drill for sparse skill
    sparse_recs = [r for r in recommendations if r.skill_id == "skill-sparse"]
    assert len(sparse_recs) == 1
    assert sparse_recs[0].action_type == "PRACTICE_DRILL"

    # Priority sorting check
    assert recommendations[0].priority == "High"
