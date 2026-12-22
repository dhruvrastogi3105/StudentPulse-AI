"""Deterministic Fallback AI Provider

Provides reliable, zero-cost, offline rubric-based question generation
and student answer evaluations without requiring an API key.
"""

import uuid
import re
from typing import Any, Dict, List, Optional
from .base import AIProvider, GeneratedQuestion, EvaluationResult

ROLE_QUESTION_BANKS = {
    "software engineer": [
        {
            "category": "Technical",
            "difficulty": "Intermediate",
            "skill": "Data Structures & Algorithms",
            "question": "Can you describe a scenario where you chose between a Hash Map and a Tree Map (or Balanced BST)? What were the time/space trade-offs?",
            "tip": "Explain average vs. worst-case time complexities (O(1) vs O(log n)) and ordered vs. unordered key traversal requirements."
        },
        {
            "category": "System Design",
            "difficulty": "Intermediate",
            "skill": "System Architecture & API Design",
            "question": "Walk me through how you would design a rate limiter for an external public REST API. Where would it sit in your architecture?",
            "tip": "Consider token bucket or sliding window algorithms, Redis or in-memory stores, and returning HTTP 429 Too Many Requests."
        },
        {
            "category": "Technical",
            "difficulty": "Intermediate",
            "skill": "Database Design & SQL",
            "question": "How do you decide between indexing a database column versus avoiding excessive indexes in a high-write application?",
            "tip": "Discuss read amplification vs write overhead, B-tree index maintenance, and query execution plans (EXPLAIN)."
        },
        {
            "category": "Behavioral",
            "difficulty": "Foundational",
            "skill": "Communication & Teamwork",
            "question": "Tell me about a time you had a technical disagreement with a teammate on a project or lab assignment. How did you resolve it?",
            "tip": "Use the STAR format: Situation, Task, Action, Result. Focus on listening, objective data/prototyping, and mutual respect."
        },
        {
            "category": "Technical",
            "difficulty": "Intermediate",
            "skill": "Testing & Code Quality",
            "question": "What is your approach to writing unit and integration tests? How do you ensure you are testing behavior rather than implementation details?",
            "tip": "Mention mock vs stub vs real database boundaries, code coverage vs mutation testing, and the testing pyramid."
        }
    ],
    "data analyst": [
        {
            "category": "Technical",
            "difficulty": "Intermediate",
            "skill": "SQL & Data Modeling",
            "question": "What is the difference between WHERE and HAVING in SQL, and how would you optimize a slow window function query on 10M rows?",
            "tip": "Explain aggregation execution order, partition filtering, and indexing on partitioning keys."
        },
        {
            "category": "Analytical",
            "difficulty": "Intermediate",
            "skill": "Data Visualization & EDA",
            "question": "When presenting ambiguous data to non-technical stakeholders, how do you handle outliers and communicate data quality caveats?",
            "tip": "Discuss median vs mean, box plots, annotation of anomalies, and proactive stakeholder expectations."
        },
        {
            "category": "Technical",
            "difficulty": "Foundational",
            "skill": "Statistical Analysis",
            "question": "How do you explain the difference between correlation and causation to a product manager pushing for a feature change?",
            "tip": "Use a clear concrete example, mention confounding variables, and suggest an A/B test or cohort analysis."
        }
    ],
    "ux designer": [
        {
            "category": "Design & UX",
            "difficulty": "Intermediate",
            "skill": "User Research & Testing",
            "question": "Walk through your process for conducting usability testing on a new workflow when user feedback is contradictory.",
            "tip": "Explain behavioral analytics vs self-reported feedback, synthesizing common themes, and iterative prototype testing."
        },
        {
            "category": "Design Systems",
            "difficulty": "Intermediate",
            "skill": "Interaction Design & Accessibility",
            "question": "How do you ensure WCAG AA accessibility compliance in color contrast, focus management, and screen reader navigation?",
            "tip": "Mention contrast ratios (4.5:1), keyboard focus rings, semantic HTML, and ARIA roles."
        }
    ],
    "cloud / devops engineer": [
        {
            "category": "Systems & Infrastructure",
            "difficulty": "Intermediate",
            "skill": "Cloud & Containerization",
            "question": "Explain how multi-stage Docker builds reduce container image attack surface and production bundle size.",
            "tip": "Separate build tooling and compilers from minimal runtime distroless or alpine images."
        },
        {
            "category": "Systems & Infrastructure",
            "difficulty": "Advanced",
            "skill": "CI/CD & Reliability",
            "question": "How do you structure a zero-downtime rolling deployment or blue/green release for a backend service?",
            "tip": "Discuss health check probes (readiness vs liveness), backward-compatible database migrations, and canary traffic shifting."
        }
    ]
}

DEFAULT_QUESTIONS = [
    {
        "category": "Problem Solving",
        "difficulty": "Intermediate",
        "skill": "Technical Problem Solving",
        "question": "Describe a challenging bug or technical roadblock you encountered in a recent project. How did you isolate and diagnose the root cause?",
        "tip": "Walk through your systematic debugging process: reproducing the issue, reading logs/stack traces, isolating variables, and verifying the fix."
    },
    {
        "category": "Behavioral",
        "difficulty": "Foundational",
        "skill": "Project Ownership",
        "question": "Can you describe a project where you took personal initiative beyond the basic requirements? What was the outcome?",
        "tip": "Highlight your personal contribution, decisions made under ambiguity, and the final impact."
    },
    {
        "category": "Technical",
        "difficulty": "Intermediate",
        "skill": "Architecture & Maintainability",
        "question": "How do you organize your code to keep it maintainable, modular, and easy for new contributors to understand?",
        "tip": "Discuss separation of concerns, clear interface boundaries, documentation, and automated linting/formatting."
    }
]


class DeterministicFallbackProvider(AIProvider):
    """Deterministic, grounded fallback provider for offline and local operation."""

    def generate_interview_questions(
        self,
        role_title: str,
        skill_name: Optional[str] = None,
        count: int = 3,
    ) -> List[GeneratedQuestion]:
        normalized_role = role_title.strip().lower()
        
        bank = None
        for key in ROLE_QUESTION_BANKS:
            if key in normalized_role or normalized_role in key:
                bank = ROLE_QUESTION_BANKS[key]
                break

        if not bank:
            bank = DEFAULT_QUESTIONS

        # Filter by skill if requested
        if skill_name:
            filtered = [q for q in bank if skill_name.lower() in q["skill"].lower()]
            if filtered:
                bank = filtered

        selected = bank[:count]
        # If requested count > available, pad with DEFAULT_QUESTIONS
        if len(selected) < count:
            for item in DEFAULT_QUESTIONS:
                if len(selected) >= count:
                    break
                if item not in selected:
                    selected.append(item)

        results: List[GeneratedQuestion] = []
        for q in selected:
            results.append(
                GeneratedQuestion(
                    id=f"q-{uuid.uuid4().hex[:8]}",
                    question_text=q["question"],
                    category=q["category"],
                    difficulty=q["difficulty"],
                    target_skill_name=q["skill"],
                    tip=q["tip"],
                )
            )

        return results

    def evaluate_interview_answer(
        self,
        question_text: str,
        category: str,
        student_answer: str,
        student_context: Optional[Dict[str, Any]] = None,
    ) -> EvaluationResult:
        cleaned_answer = student_answer.strip()
        word_count = len(re.findall(r"\b\w+\b", cleaned_answer))

        # Check for STAR structure markers (Situation, Task, Action, Result)
        has_star_markers = any(term in cleaned_answer.lower() for term in [
            "situation", "task", "action", "result", "initially", "because", "decided to", "outcome", "learned"
        ])
        # Check for technical depth markers
        has_metrics_or_tradeoffs = any(term in cleaned_answer.lower() for term in [
            "trade-off", "tradeoff", "latency", "scale", "performance", "complexity", "database", "memory", "%", "seconds", "cache"
        ])

        # Scoring heuristics
        if word_count < 25:
            score = round(max(45.0, min(65.0, 40.0 + word_count * 0.8)), 1)
            feedback_clarity = "Your response is very concise, but lacks the necessary structure to demonstrate thorough understanding."
            feedback_relevance = "Directly touches the topic, but does not explore the nuances or context."
            feedback_examples = "Missing specific examples, project experiences, or concrete code/scenario references."
            feedback_technical = "Limited technical depth. Key architectural or algorithmic concepts were left unstated."
            next_steps = "Expand your response using the STAR method: describe a specific situation, the technical task, what you implemented, and the measurable outcome."
        elif word_count < 80:
            score = round(max(68.0, min(82.0, 65.0 + (word_count - 25) * 0.3 + (5.0 if has_metrics_or_tradeoffs else 0.0))), 1)
            feedback_clarity = "Clear and articulate opening. The core concept is communicated effectively."
            feedback_relevance = "Directly addresses the question prompt with relevant rationale."
            feedback_examples = "Includes general context. Citing an exact project, metrics, or personal contribution would make it stronger."
            feedback_technical = "Sound fundamental reasoning. Consider explicitly detailing time/space complexity or specific failure modes."
            next_steps = "Quantify your impact (e.g., latency reduction, test coverage, team adoption) and mention one alternative solution you evaluated."
        else:
            base = 82.0
            if has_star_markers:
                base += 5.0
            if has_metrics_or_tradeoffs:
                base += 5.0
            score = round(min(96.0, base), 1)
            feedback_clarity = "Well-structured, comprehensive answer. Logical flow from problem setup to solution."
            feedback_relevance = "Thoroughly answers the prompt while demonstrating practical engineering awareness."
            feedback_examples = "Strong illustrative examples that ground your technical knowledge in real experience."
            feedback_technical = "High technical maturity: good attention to trade-offs, constraints, and edge cases."
            next_steps = "Excellent answer. Practice delivering this response smoothly within 90-120 seconds in an in-person or live video setting."

        return EvaluationResult(
            score=score,
            feedback_clarity=feedback_clarity,
            feedback_relevance=feedback_relevance,
            feedback_examples=feedback_examples,
            feedback_technical=feedback_technical,
            next_steps=next_steps,
            provider_used="StudentPulse Deterministic Fallback Engine (Grounded Rubric)",
            is_fallback=True,
        )
