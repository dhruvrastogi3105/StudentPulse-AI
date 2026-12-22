import uuid
import datetime
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import InterviewSession, InterviewQuestion, Student, Role, Skill, Evidence
from ..schemas import InterviewStartRequest, InterviewAnswerSubmit, InterviewSessionDTO, InterviewQuestionDTO
from ..ai.service import ai_service

router = APIRouter(prefix="/api/interviews", tags=["interviews"])
DEFAULT_STUDENT_ID = "student-demo-1"

def format_session(s: InterviewSession, db: Session) -> InterviewSessionDTO:
    questions = db.query(InterviewQuestion).filter(InterviewQuestion.session_id == s.id).all()
    q_dtos = [
        InterviewQuestionDTO(
            id=q.id,
            question_text=q.question_text,
            category=q.category,
            difficulty=q.difficulty,
            tip=q.tip or "",
            student_answer=q.student_answer,
            score=q.score,
            feedback_clarity=q.feedback_clarity,
            feedback_relevance=q.feedback_relevance,
            feedback_examples=q.feedback_examples,
            feedback_technical=q.feedback_technical,
            next_steps=q.next_steps,
        )
        for q in questions
    ]
    return InterviewSessionDTO(
        id=s.id,
        student_id=s.student_id,
        target_role=s.target_role,
        target_skill_id=s.target_skill_id,
        mode=s.mode,
        overall_score=s.overall_score,
        summary=s.summary or "",
        provider_used=s.provider_used,
        is_fallback=s.is_fallback,
        created_at=s.created_at.isoformat() if s.created_at else "",
        questions=q_dtos,
    )

@router.get("/sessions", response_model=List[InterviewSessionDTO])
def list_sessions(db: Session = Depends(get_db)):
    sessions = (
        db.query(InterviewSession)
        .filter(InterviewSession.student_id == DEFAULT_STUDENT_ID)
        .order_by(InterviewSession.created_at.desc())
        .all()
    )
    return [format_session(s, db) for s in sessions]

@router.get("/sessions/{session_id}", response_model=InterviewSessionDTO)
def get_session(session_id: str, db: Session = Depends(get_db)):
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    return format_session(session, db)

@router.post("/start", response_model=InterviewSessionDTO)
def start_interview_session(payload: InterviewStartRequest, db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.id == DEFAULT_STUDENT_ID).first()
    target_role_title = payload.target_role
    if not target_role_title and student and student.target_role_id:
        role = db.query(Role).filter(Role.id == student.target_role_id).first()
        target_role_title = role.title if role else "Software Engineer"
    elif not target_role_title:
        target_role_title = "Software Engineer"

    skill_name = None
    if payload.target_skill_id:
        sk = db.query(Skill).filter(Skill.id == payload.target_skill_id).first()
        if sk:
            skill_name = sk.name

    q_count = 5 if payload.mode == "comprehensive" else 3
    generated = ai_service.generate_interview_questions(
        role_title=target_role_title,
        skill_name=skill_name,
        count=q_count,
    )

    sess_id = f"int-sess-{uuid.uuid4().hex[:8]}"
    session = InterviewSession(
        id=sess_id,
        student_id=DEFAULT_STUDENT_ID,
        target_role=target_role_title,
        target_skill_id=payload.target_skill_id,
        mode=payload.mode,
        overall_score=0.0,
        summary="Session in progress. Submit answers to receive feedback.",
        provider_used="StudentPulse Deterministic Fallback Engine (Grounded Rubric)",
        is_fallback=True,
    )
    db.add(session)
    db.commit()

    for gq in generated:
        question = InterviewQuestion(
            id=f"int-q-{uuid.uuid4().hex[:8]}",
            session_id=session.id,
            question_text=gq.question_text,
            category=gq.category,
            difficulty=gq.difficulty,
            tip=gq.tip,
        )
        db.add(question)

    db.commit()
    db.refresh(session)
    return format_session(session, db)

@router.post("/sessions/{session_id}/questions/{question_id}/answer", response_model=InterviewQuestionDTO)
def answer_question(
    session_id: str,
    question_id: str,
    payload: InterviewAnswerSubmit,
    db: Session = Depends(get_db),
):
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")

    question = db.query(InterviewQuestion).filter(
        InterviewQuestion.id == question_id,
        InterviewQuestion.session_id == session_id,
    ).first()
    if not question:
        raise HTTPException(status_code=404, detail="Question not found in this session.")

    student = db.query(Student).filter(Student.id == session.student_id).first()
    student_ctx = {
        "student_id": student.id if student else DEFAULT_STUDENT_ID,
        "target_role": session.target_role,
    }

    eval_result = ai_service.evaluate_interview_answer(
        question_text=question.question_text,
        category=question.category,
        student_answer=payload.student_answer,
        student_context=student_ctx,
    )

    question.student_answer = payload.student_answer
    question.score = eval_result.score
    question.feedback_clarity = eval_result.feedback_clarity
    question.feedback_relevance = eval_result.feedback_relevance
    question.feedback_examples = eval_result.feedback_examples
    question.feedback_technical = eval_result.feedback_technical
    question.next_steps = eval_result.next_steps
    question.answered_at = datetime.datetime.utcnow()

    # Update session overall score (average of answered questions)
    all_questions = db.query(InterviewQuestion).filter(InterviewQuestion.session_id == session.id).all()
    answered = [q for q in all_questions if q.score is not None]
    if answered:
        avg_score = sum(q.score for q in answered) / len(answered)
        session.overall_score = round(avg_score, 1)
        session.provider_used = eval_result.provider_used
        session.is_fallback = eval_result.is_fallback
        session.summary = f"Completed {len(answered)} of {len(all_questions)} questions with an average score of {session.overall_score}%."

    # If target_skill_id is set or mapped, log evidence
    target_skill = session.target_skill_id or "skill-communication"
    skill_rec = db.query(Skill).filter(Skill.id == target_skill).first()
    if skill_rec:
        today_str = datetime.date.today().isoformat()
        db.add(
            Evidence(
                id=f"ev-int-{question.id}",
                student_id=DEFAULT_STUDENT_ID,
                skill_id=target_skill,
                source_type="interview",
                source_id=session.id,
                title=f"Interview Practice: {question.question_text[:50]}...",
                score=eval_result.score,
                date=today_str,
                notes=f"Clarity: {eval_result.feedback_clarity} | Tech: {eval_result.feedback_technical}",
            )
        )

    db.commit()
    db.refresh(question)

    return InterviewQuestionDTO(
        id=question.id,
        question_text=question.question_text,
        category=question.category,
        difficulty=question.difficulty,
        tip=question.tip or "",
        student_answer=question.student_answer,
        score=question.score,
        feedback_clarity=question.feedback_clarity,
        feedback_relevance=question.feedback_relevance,
        feedback_examples=question.feedback_examples,
        feedback_technical=question.feedback_technical,
        next_steps=question.next_steps,
    )
