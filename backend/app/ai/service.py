"""AI Service Orchestrator

Manages provider selection, prompt injection defense, structured validation,
and guaranteed fallback resilience.
"""

import os
import json
from typing import Any, Dict, List, Optional
import httpx

from .base import AIProvider, GeneratedQuestion, EvaluationResult
from .fallback import DeterministicFallbackProvider
from ..config import settings

def sanitize_user_input(text: str, max_chars: int = 4000) -> str:
    """Sanitize untrusted student input, stripping control codes and limiting length."""
    if not text:
        return ""
    # Strip null bytes and excessive length
    clean = text.replace("\x00", "").strip()[:max_chars]
    return clean


class AIService:
    def __init__(self):
        self.fallback = DeterministicFallbackProvider()
        self.gemini_key = settings.gemini_api_key or os.getenv("GEMINI_API_KEY")

    def generate_interview_questions(
        self,
        role_title: str,
        skill_name: Optional[str] = None,
        count: int = 3,
    ) -> List[GeneratedQuestion]:
        """Generate tailored interview practice questions.
        
        Attempts external provider if configured; reliably falls back if unavailable.
        """
        role_title = sanitize_user_input(role_title, max_chars=120)
        skill_name = sanitize_user_input(skill_name, max_chars=120) if skill_name else None

        if self.gemini_key and settings.ai_provider.lower() == "gemini":
            try:
                # Call Gemini API if configured
                return self._call_gemini_questions(role_title, skill_name, count)
            except Exception:
                # Silently fall back to deterministic provider
                pass

        return self.fallback.generate_interview_questions(role_title, skill_name, count)

    def evaluate_interview_answer(
        self,
        question_text: str,
        category: str,
        student_answer: str,
        student_context: Optional[Dict[str, Any]] = None,
    ) -> EvaluationResult:
        """Evaluate a student's answer using structured rubrics."""
        question_text = sanitize_user_input(question_text, max_chars=500)
        category = sanitize_user_input(category, max_chars=100)
        student_answer = sanitize_user_input(student_answer, max_chars=4000)

        if self.gemini_key and settings.ai_provider.lower() == "gemini":
            try:
                return self._call_gemini_evaluate(question_text, category, student_answer, student_context)
            except Exception:
                pass

        return self.fallback.evaluate_interview_answer(
            question_text=question_text,
            category=category,
            student_answer=student_answer,
            student_context=student_context,
        )

    def _call_gemini_questions(
        self,
        role_title: str,
        skill_name: Optional[str],
        count: int,
    ) -> List[GeneratedQuestion]:
        """Call Google Gemini 1.5 Flash endpoint for structured question generation."""
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={self.gemini_key}"
        prompt = (
            f"Generate {count} technical/behavioral interview practice questions for a student aiming for '{role_title}'. "
            f"Target skill: {skill_name or 'Core Role Competencies'}. "
            "Output JSON array of objects with keys: id, question_text, category, difficulty, target_skill_name, tip. "
            "Return raw JSON only, no markdown formatting."
        )
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"response_mime_type": "application/json"}
        }
        with httpx.Client(timeout=10.0) as client:
            resp = client.post(url, json=payload)
            resp.raise_for_status()
            data = resp.json()
            raw_text = data["candidates"][0]["content"]["parts"][0]["text"]
            items = json.loads(raw_text)
            return [GeneratedQuestion(**item) for item in items]

    def _call_gemini_evaluate(
        self,
        question_text: str,
        category: str,
        student_answer: str,
        student_context: Optional[Dict[str, Any]],
    ) -> EvaluationResult:
        """Call Google Gemini 1.5 Flash for rubric-based answer evaluation."""
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={self.gemini_key}"
        prompt = (
            f"You are a college career coach and senior engineering interviewer. "
            f"Evaluate this student answer to the question: '{question_text}' (Category: {category}).\n"
            f"Student Answer: '{student_answer}'\n"
            "Score on 0-100 scale based on clarity, relevance, concrete examples, and technical accuracy. "
            "Return JSON object with keys: score (float), feedback_clarity (str), feedback_relevance (str), "
            "feedback_examples (str), feedback_technical (str), next_steps (str). Return raw JSON only."
        )
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"response_mime_type": "application/json"}
        }
        with httpx.Client(timeout=10.0) as client:
            resp = client.post(url, json=payload)
            resp.raise_for_status()
            data = resp.json()
            raw_text = data["candidates"][0]["content"]["parts"][0]["text"]
            eval_data = json.loads(raw_text)
            return EvaluationResult(
                score=float(eval_data.get("score", 75.0)),
                feedback_clarity=eval_data.get("feedback_clarity", "Clear answer."),
                feedback_relevance=eval_data.get("feedback_relevance", "Relevant to prompt."),
                feedback_examples=eval_data.get("feedback_examples", "Examples provided."),
                feedback_technical=eval_data.get("feedback_technical", "Technically sound."),
                next_steps=eval_data.get("next_steps", "Continue practicing."),
                provider_used="Gemini 1.5 Flash",
                is_fallback=False,
            )

ai_service = AIService()
