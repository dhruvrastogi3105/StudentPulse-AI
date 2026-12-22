"""Personalized Action Plan Recommendation Engine

Generates grounded, prioritized, and actionable recommendations based on actual
student evidence and target role requirements.

Core principle:
- If evidence is weak or absent, recommend collecting evidence or completing an
  initial assessment to establish baseline data, rather than asserting a deficiency.
- If verified evidence shows a gap against role targets, recommend concrete study/practice.
- Every item includes a concrete task, estimated time, and observable completion criteria.
"""

from typing import Dict, List, Optional, Tuple
from pydantic import BaseModel
from .readiness_scorer import RoleReadinessResult


SKILL_TASK_TEMPLATES: Dict[str, Dict[str, Tuple[str, str, str]]] = {
    "skill-cloud-devops": {
        "BASELINE_EVIDENCE": (
            "Containerize an existing backend service using a multi-stage Dockerfile and docker-compose, then verify local health-check startup.",
            "2.5 hours",
            "Push a working Dockerfile and docker-compose.yml with a passing /api/health probe check.",
        ),
        "GAP_CLOSURE": (
            "Configure a GitHub Actions CI pipeline with container build caching, automated pytest runs, and environment secret hygiene.",
            "3 hours",
            "Achieve a green CI workflow run and document deployment rollback steps.",
        ),
    },
    "skill-data-viz": {
        "BASELINE_EVIDENCE": (
            "Create an exploratory data analysis (EDA) notebook on a public dataset with 3 annotated charts highlighting cohort trends and outliers.",
            "2 - 3 hours",
            "Log your completed EDA notebook or project score with clear metric definitions.",
        ),
        "GAP_CLOSURE": (
            "Build a stakeholder-ready dashboard comparing cohort retention and segment variance with explicit confidence notes.",
            "3 hours",
            "Present 3 clear insights backed by median/IQR metrics and log a project or quiz score >= 85%.",
        ),
    },
    "skill-ui-ux": {
        "BASELINE_EVIDENCE": (
            "Conduct a 3-task moderated usability walkthrough on a student workflow and document top friction points with low-fidelity wireframes.",
            "2.5 hours",
            "Upload your usability findings and redesigned wireframe link as project evidence.",
        ),
        "GAP_CLOSURE": (
            "Audit an existing interface against WCAG AA contrast, keyboard focus order, and semantic labels, then prototype fixes.",
            "3 hours",
            "Deliver an annotated accessibility audit and updated interactive prototype.",
        ),
    },
    "skill-databases": {
        "BASELINE_EVIDENCE": (
            "Design a normalized 3NF relational schema with foreign keys and write 5 analytical SQL queries using joins and window functions.",
            "2 hours",
            "Record your SQL lab result or schema design project in Assessments/Projects.",
        ),
        "GAP_CLOSURE": (
            "Analyze EXPLAIN QUERY PLAN outputs on 3 multi-table joins, add targeted composite indexes, and compare latency before vs after.",
            "2.5 hours",
            "Document a measurable query plan improvement removing sequential table scans.",
        ),
    },
    "skill-sys-design": {
        "BASELINE_EVIDENCE": (
            "Draft a 1-page architecture diagram for a URL shortener or booking service covering load balancing, caching, and failure modes.",
            "2 hours",
            "Log a system design project or complete a distributed systems diagnostic quiz.",
        ),
        "GAP_CLOSURE": (
            "Review consensus quorum math and write a concise breakdown comparing Raft leader election vs eventual consistency trade-offs.",
            "3 hours",
            "Score 80%+ on a follow-up distributed systems quiz or complete a system design interview drill.",
        ),
    },
    "skill-api-dev": {
        "BASELINE_EVIDENCE": (
            "Build a validated 4-endpoint REST API with Pydantic schemas, clean HTTP status codes, and automated error handling.",
            "2.5 hours",
            "Log the API project with your personal endpoint ownership and test coverage notes.",
        ),
        "GAP_CLOSURE": (
            "Refactor API error handling, add pagination and rate-limiting middleware, and document OpenAPI contracts.",
            "3 hours",
            "Verify all endpoints pass boundary validation tests with zero unhandled 500 errors.",
        ),
    },
    "skill-testing": {
        "BASELINE_EVIDENCE": (
            "Write a parameterized pytest suite covering happy paths, boundary inputs, and invalid payload errors for a core module.",
            "2 hours",
            "Record your verification lab or add the tested repository under Projects.",
        ),
        "GAP_CLOSURE": (
            "Add integration tests isolating database state and eliminate brittle mocks across core API workflows.",
            "2.5 hours",
            "Achieve >= 85% coverage on core business logic modules with reproducible fixtures.",
        ),
    },
    "skill-ds-algo": {
        "BASELINE_EVIDENCE": (
            "Solve 4 timed medium problems spanning hash maps, BFS/DFS graphs, and sliding windows with explicit Big-O write-ups.",
            "2 hours",
            "Log your coding assessment or problem-set score to establish your algorithmic baseline.",
        ),
        "GAP_CLOSURE": (
            "Practice 5 dynamic programming and graph optimization problems focusing on time/space trade-offs under 35-minute timers.",
            "3.5 hours",
            "Reach 85%+ accuracy on a timed algorithmic assessment or technical interview drill.",
        ),
    },
    "skill-communication": {
        "BASELINE_EVIDENCE": (
            "Complete a 3-question behavioral and technical trade-off interview drill using the STAR framework.",
            "45 minutes",
            "Submit all 3 answers and earn >= 75% clarity and example rubric ratings.",
        ),
        "GAP_CLOSURE": (
            "Practice articulating an architecture decision record (ADR) and record 2 STAR responses citing quantified project impact.",
            "1.5 hours",
            "Complete an interview practice drill with >= 80% score across clarity and relevance.",
        ),
    },
}


class GroundedActionRecommendation(BaseModel):
    title: str
    skill_id: Optional[str]
    skill_name: Optional[str]
    action_type: str  # "BASELINE_EVIDENCE" | "GAP_CLOSURE" | "PRACTICE_DRILL" | "PORTFOLIO_PROOF"
    priority: str  # "High" | "Medium" | "Low"
    reason: str  # Grounded explanation linking to evidence or lack of evidence
    task: str  # Concrete actionable assignment
    estimated_time: str
    completion_criteria: str


def generate_recommendations(
    readiness: RoleReadinessResult,
) -> List[GroundedActionRecommendation]:
    """Generates prioritized, grounded recommendations from role readiness results.

    Returns a sorted list of actionable tasks grounded in student evidence.
    """
    recommendations: List[GroundedActionRecommendation] = []

    # 1. Unmeasured skills: Recommend collecting baseline evidence (NOT asserting deficiency)
    for unmeasured in readiness.unmeasured_skills:
        prio = "High" if unmeasured.importance in ("Critical", "High") else "Medium"
        custom = SKILL_TASK_TEMPLATES.get(unmeasured.skill_id, {}).get("BASELINE_EVIDENCE")
        task_text = (
            custom[0]
            if custom
            else f"Complete an introductory quiz, diagnostic assessment, or short lab covering {unmeasured.skill_name} fundamentals."
        )
        est_time = custom[1] if custom else "1.5 - 2 hours"
        criteria = (
            custom[2]
            if custom
            else f"Record an assessment score or upload a verified lab result for {unmeasured.skill_name} to log initial evidence."
        )

        recommendations.append(
            GroundedActionRecommendation(
                title=f"Establish Baseline Evidence for {unmeasured.skill_name}",
                skill_id=unmeasured.skill_id,
                skill_name=unmeasured.skill_name,
                action_type="BASELINE_EVIDENCE",
                priority=prio,
                reason=(
                    f"{unmeasured.skill_name} is required for {readiness.role_title} ({unmeasured.importance} priority), "
                    "but no verified assessments, projects, or practice records exist yet. "
                    "Collecting initial evidence will clarify your readiness standing."
                ),
                task=task_text,
                estimated_time=est_time,
                completion_criteria=criteria,
            )
        )

    # 2. Measured skills with verified gap: Recommend targeted skill development
    for gap_item in readiness.improvement_areas:
        gap_amt = gap_item.gap_to_target or 0.0
        prio = "High" if gap_item.importance in ("Critical", "High") else "Medium"
        custom = SKILL_TASK_TEMPLATES.get(gap_item.skill_id, {}).get("GAP_CLOSURE")
        task_text = (
            custom[0]
            if custom
            else f"Review core principles of {gap_item.skill_name}, work through 3 targeted practice exercises, and review past assessment feedback."
        )
        est_time = custom[1] if custom else "3 - 4 hours"
        criteria = (
            custom[2]
            if custom
            else f"Score 80%+ on a follow-up assessment or complete a technical interview drill in {gap_item.skill_name}."
        )

        recommendations.append(
            GroundedActionRecommendation(
                title=f"Close Proficiency Gap in {gap_item.skill_name}",
                skill_id=gap_item.skill_id,
                skill_name=gap_item.skill_name,
                action_type="GAP_CLOSURE",
                priority=prio,
                reason=(
                    f"Current estimated score is {gap_item.estimated_level}%, which is {gap_amt:.1f} points below "
                    f"the {readiness.role_title} benchmark target of {gap_item.target_score}%. "
                    f"Based on {gap_item.evidence_count} existing evidence item(s)."
                ),
                task=task_text,
                estimated_time=est_time,
                completion_criteria=criteria,
            )
        )

    # 3. Sparse evidence skills (count == 1, but score meets target): Recommend interview practice or project reinforcement
    for skill in readiness.all_role_skills:
        if skill.is_measured and skill.status == "SPARSE_EVIDENCE" and (skill.gap_to_target or 0) <= 0:
            recommendations.append(
                GroundedActionRecommendation(
                    title=f"Reinforce {skill.skill_name} with Interview Practice",
                    skill_id=skill.skill_id,
                    skill_name=skill.skill_name,
                    action_type="PRACTICE_DRILL",
                    priority="Medium",
                    reason=(
                        f"Demonstrated level for {readiness.role_title} is promising ({skill.estimated_level}%), "
                        "but supported by only 1 piece of evidence. An interactive interview drill will increase evidence confidence."
                    ),
                    task=(
                        f"Complete an interactive technical interview practice session focused on {skill.skill_name} "
                        f"for {readiness.role_title}."
                    ),
                    estimated_time="30 - 45 minutes",
                    completion_criteria=(
                        "Submit answers to 3 interview questions and receive rubric feedback with clarity >= 75%."
                    ),
                )
            )

    # 4. If role still has < 2 recommendations (e.g. student is strong across all measured skills), add a capstone showcase step
    if len(recommendations) < 2 and readiness.all_role_skills:
        top_req = sorted(
            readiness.all_role_skills,
            key=lambda m: ({"Critical": 3, "High": 2, "Medium": 1}.get(m.importance, 1), m.role_weight),
            reverse=True,
        )[0]
        if not any(r.skill_id == top_req.skill_id for r in recommendations):
            recommendations.append(
                GroundedActionRecommendation(
                    title=f"Complete {readiness.role_title} Mock Interview & Portfolio Polish",
                    skill_id=top_req.skill_id,
                    skill_name=top_req.skill_name,
                    action_type="PORTFOLIO_PROOF",
                    priority="Low",
                    reason=(
                        f"You currently meet or exceed benchmarks on measured skills for {readiness.role_title}. "
                        f"Validating {top_req.skill_name} under interview conditions keeps evidence fresh."
                    ),
                    task=(
                        f"Run a 5-question comprehensive mock interview tailored to {readiness.role_title} and refine your top project's personal contribution write-up."
                    ),
                    estimated_time="1 hour",
                    completion_criteria=(
                        "Achieve >= 80% average score across a comprehensive mock interview session."
                    ),
                )
            )

    # Sort recommendations by priority (High first, then Medium, Low)
    priority_map = {"High": 0, "Medium": 1, "Low": 2}
    recommendations.sort(key=lambda r: priority_map.get(r.priority, 1))

    return recommendations
