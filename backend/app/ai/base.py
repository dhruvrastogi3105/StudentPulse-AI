"""AI Provider Base Interface

Defines contracts for interview question generation, answer evaluation,
and action plan enhancement with strict output schemas.
"""

from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional
from pydantic import BaseModel

class GeneratedQuestion(BaseModel):
    id: str
    question_text: str
    category: str  # Technical, Behavioral, System Design, Problem Solving
    difficulty: str  # Foundational, Intermediate, Advanced
    target_skill_name: str
    tip: str


class EvaluationResult(BaseModel):
    score: float  # 0.0 to 100.0
    feedback_clarity: str
    feedback_relevance: str
    feedback_examples: str
    feedback_technical: str
    next_steps: str
    provider_used: str
    is_fallback: bool


class AIProvider(ABC):
    @abstractmethod
    def generate_interview_questions(
        self,
        role_title: str,
        skill_name: Optional[str] = None,
        count: int = 3,
    ) -> List[GeneratedQuestion]:
        """Generate tailored interview practice questions."""
        pass

    @abstractmethod
    def evaluate_interview_answer(
        self,
        question_text: str,
        category: str,
        student_answer: str,
        student_context: Optional[Dict[str, Any]] = None,
    ) -> EvaluationResult:
        """Evaluate a student's interview response against a clear rubric."""
        pass
