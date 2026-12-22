"""Pydantic Schemas for API Requests and Responses

Fully validates input and output structures across all StudentPulse AI workflows.
Uses modern Pydantic v2 ConfigDict.
"""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, ConfigDict

# ----------------- Student -----------------
class StudentBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=128)
    email: str = Field(..., max_length=128)
    university: str = Field(..., max_length=256)
    major: str = Field(..., max_length=128)
    graduation_year: int = Field(..., ge=2020, le=2035)
    bio: Optional[str] = ""
    target_role_id: Optional[str] = None


class StudentCreate(StudentBase):
    pass


class StudentUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    university: Optional[str] = None
    major: Optional[str] = None
    graduation_year: Optional[int] = None
    bio: Optional[str] = None
    target_role_id: Optional[str] = None


class StudentResponse(StudentBase):
    id: str
    target_role_title: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)


# ----------------- Skills & Roles -----------------
class SkillBase(BaseModel):
    id: str
    name: str
    category: str = "Technical"
    description: Optional[str] = ""


class SkillResponse(SkillBase):
    model_config = ConfigDict(from_attributes=True)


class RoleRequirementSchema(BaseModel):
    skill_id: str
    skill_name: Optional[str] = None
    importance: str = "High"  # Critical, High, Medium
    weight: float = 1.0
    target_score: float = 75.0


class RoleBase(BaseModel):
    id: str
    title: str
    department: str = "Engineering"
    description: Optional[str] = ""
    is_custom: bool = False


class RoleCreate(RoleBase):
    requirements: List[RoleRequirementSchema] = []


class RoleUpdate(BaseModel):
    title: Optional[str] = None
    department: Optional[str] = None
    description: Optional[str] = None
    requirements: Optional[List[RoleRequirementSchema]] = None


class RoleResponse(RoleBase):
    requirements: List[RoleRequirementSchema] = []
    model_config = ConfigDict(from_attributes=True)


# ----------------- Assessments -----------------
class AssessmentSkillInput(BaseModel):
    skill_id: str
    contribution_weight: float = 1.0


class AssessmentCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=256)
    assessment_type: str = "Course Exam"
    subject: str = Field(..., min_length=2, max_length=128)
    date: str  # YYYY-MM-DD
    raw_score: float = Field(..., ge=0)
    max_score: float = Field(..., gt=0)
    notes: Optional[str] = ""
    skill_ids: List[str] = []


class AssessmentUpdate(BaseModel):
    title: Optional[str] = None
    assessment_type: Optional[str] = None
    subject: Optional[str] = None
    date: Optional[str] = None
    raw_score: Optional[float] = None
    max_score: Optional[float] = None
    notes: Optional[str] = None
    skill_ids: Optional[List[str]] = None


class AssessmentResponse(BaseModel):
    id: str
    student_id: str
    title: str
    assessment_type: str
    subject: str
    date: str
    raw_score: float
    max_score: float
    normalized_score: float
    notes: Optional[str]
    mapped_skills: List[Dict[str, Any]] = []
    model_config = ConfigDict(from_attributes=True)


# ----------------- Projects -----------------
class ProjectCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=256)
    description: str = ""
    start_date: str = ""
    end_date: str = ""
    tools: str = ""
    role_title: str = "Contributor"
    repository_url: Optional[str] = ""
    live_url: Optional[str] = ""
    personal_contribution: str = Field(..., min_length=5, description="What the student personally built")
    demonstrated_level: float = Field(80.0, ge=0, le=100)
    skill_ids: List[str] = []


class ProjectUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    tools: Optional[str] = None
    role_title: Optional[str] = None
    repository_url: Optional[str] = None
    live_url: Optional[str] = None
    personal_contribution: Optional[str] = None
    demonstrated_level: Optional[float] = None
    skill_ids: Optional[List[str]] = None


class ProjectResponse(BaseModel):
    id: str
    student_id: str
    title: str
    description: str
    start_date: str
    end_date: str
    tools: str
    role_title: str
    repository_url: str
    live_url: str
    personal_contribution: str
    demonstrated_level: float
    mapped_skills: List[Dict[str, Any]] = []
    model_config = ConfigDict(from_attributes=True)


# ----------------- Evidence -----------------
class EvidenceCreate(BaseModel):
    skill_id: str
    source_type: str  # assessment, project, interview, certification, activity
    source_id: Optional[str] = None
    title: str
    score: float = Field(..., ge=0, le=100)
    date: str
    notes: Optional[str] = ""


class EvidenceResponse(BaseModel):
    id: str
    student_id: str
    skill_id: str
    skill_name: Optional[str] = None
    source_type: str
    source_id: Optional[str]
    title: str
    score: float
    date: str
    notes: Optional[str]
    model_config = ConfigDict(from_attributes=True)


# ----------------- Interview Practice -----------------
class InterviewStartRequest(BaseModel):
    target_role: Optional[str] = None
    target_skill_id: Optional[str] = None
    mode: str = "drill"  # "drill" (3 questions) or "comprehensive" (5 questions)


class InterviewAnswerSubmit(BaseModel):
    student_answer: str = Field(..., min_length=3)


class InterviewQuestionDTO(BaseModel):
    id: str
    question_text: str
    category: str
    difficulty: str
    tip: str
    student_answer: Optional[str] = None
    score: Optional[float] = None
    feedback_clarity: Optional[str] = None
    feedback_relevance: Optional[str] = None
    feedback_examples: Optional[str] = None
    feedback_technical: Optional[str] = None
    next_steps: Optional[str] = None


class InterviewSessionDTO(BaseModel):
    id: str
    student_id: str
    target_role: str
    target_skill_id: Optional[str]
    mode: str
    overall_score: float
    summary: str
    provider_used: str
    is_fallback: bool
    created_at: str
    questions: List[InterviewQuestionDTO] = []


# ----------------- Action Plan -----------------
class ActionItemCreate(BaseModel):
    skill_id: Optional[str] = None
    title: str = Field(..., min_length=3, max_length=256)
    description: Optional[str] = ""
    reason: str = Field(..., min_length=5)
    task: str = Field(..., min_length=5)
    estimated_time: str = "2-3 hours"
    completion_criteria: str = Field(..., min_length=5)
    priority: str = "Medium"  # High, Medium, Low
    status: str = "Not Started"  # Not Started, In Progress, Completed


class ActionItemUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    reason: Optional[str] = None
    task: Optional[str] = None
    estimated_time: Optional[str] = None
    completion_criteria: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None


class ActionItemResponse(BaseModel):
    id: str
    student_id: str
    skill_id: Optional[str]
    skill_name: Optional[str] = None
    role_id: Optional[str] = None
    source: str = "auto"
    title: str
    description: str
    reason: str
    task: str
    estimated_time: str
    completion_criteria: str
    priority: str
    status: str
    completed_at: Optional[str]
    created_at: str
    model_config = ConfigDict(from_attributes=True)


# ----------------- Dashboard & Snapshots -----------------
class ProgressSnapshotDTO(BaseModel):
    date: str
    readiness_score: float
    evidence_coverage: float
    measured_skills_count: int
    total_skills_count: int


class RecentActivityDTO(BaseModel):
    id: str
    type: str  # assessment | project | interview | action
    title: str
    detail: str
    date: str


class DashboardResponse(BaseModel):
    student: StudentResponse
    target_role: RoleResponse
    readiness_score: float
    evidence_coverage: float
    total_required_skills: int
    measured_skills_count: int
    unmeasured_skills_count: int
    skills_with_insufficient_evidence: List[Dict[str, Any]]
    strongest_skills: List[Dict[str, Any]]
    priority_improvement_areas: List[Dict[str, Any]]
    all_role_skills: List[Dict[str, Any]] = []
    next_best_actions: List[ActionItemResponse]
    recent_activity: List[RecentActivityDTO] = []
    progress_history: List[ProgressSnapshotDTO]
    scoring_audit: Dict[str, Any]
    disclaimer: str
