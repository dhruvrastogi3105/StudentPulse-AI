import pytest
from app.analytics.evidence_scorer import SkillScoreExplanation, EvidenceContribution
from app.analytics.readiness_scorer import calculate_role_readiness

def test_readiness_excludes_unmeasured_skills():
    """Verify that unmeasured skills do NOT drag down the readiness average to 0."""
    requirements = [
        {"skill_id": "skill-1", "skill_name": "Data Structures", "importance": "Critical", "weight": 1.0, "target_score": 80.0},
        {"skill_id": "skill-2", "skill_name": "Databases", "importance": "High", "weight": 1.0, "target_score": 80.0},
        {"skill_id": "skill-3", "skill_name": "Cloud DevOps", "importance": "High", "weight": 1.0, "target_score": 80.0},
    ]

    skill_estimates = {
        "skill-1": SkillScoreExplanation(
            skill_id="skill-1",
            skill_name="Data Structures",
            status="SUFFICIENT_EVIDENCE",
            status_label="Sufficient evidence",
            estimated_level=90.0,
            confidence_score=0.85,
            coverage_tier="HIGH",
            evidence_count=2,
            latest_evidence_date="2026-11-01",
            evidence_breakdown=[],
            calculation_summary="Robust estimate",
        ),
        "skill-2": SkillScoreExplanation(
            skill_id="skill-2",
            skill_name="Databases",
            status="SUFFICIENT_EVIDENCE",
            status_label="Sufficient evidence",
            estimated_level=80.0,
            confidence_score=0.80,
            coverage_tier="HIGH",
            evidence_count=2,
            latest_evidence_date="2026-11-01",
            evidence_breakdown=[],
            calculation_summary="Robust estimate",
        ),
        "skill-3": SkillScoreExplanation(
            skill_id="skill-3",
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
    }

    result = calculate_role_readiness("role-swe", "Software Engineer", requirements, skill_estimates)

    # Measured average is (90.0 * 1.0 + 80.0 * 1.0) / (1.0 + 1.0) = 85.0
    # It must NOT be (90 + 80 + 0) / 3 = 56.6!
    assert result.readiness_score == 85.0
    # Coverage is 2 / 3 = 66.7%
    assert result.evidence_coverage == 66.7
    assert result.total_required_skills == 3
    assert result.measured_skills_count == 2
    assert result.unmeasured_skills_count == 1
    assert len(result.unmeasured_skills) == 1
    assert result.unmeasured_skills[0].skill_id == "skill-3"
    assert "Estimated based on available student evidence" in result.disclaimer

def test_readiness_all_unmeasured():
    requirements = [
        {"skill_id": "skill-1", "skill_name": "Skill 1", "importance": "High", "weight": 1.0, "target_score": 80.0}
    ]
    skill_estimates = {
        "skill-1": SkillScoreExplanation(
            skill_id="skill-1",
            skill_name="Skill 1",
            status="INSUFFICIENT_EVIDENCE",
            status_label="Not enough evidence",
            estimated_level=None,
            confidence_score=0.0,
            coverage_tier="NONE",
            evidence_count=0,
            latest_evidence_date=None,
            evidence_breakdown=[],
            calculation_summary="No evidence",
        )
    }
    result = calculate_role_readiness("role-1", "Role 1", requirements, skill_estimates)
    assert result.readiness_score == 0.0
    assert result.evidence_coverage == 0.0
    assert result.unmeasured_skills_count == 1
