import datetime
from sqlalchemy import (
    Column,
    String,
    Integer,
    Float,
    Boolean,
    DateTime,
    ForeignKey,
    Text,
)
from sqlalchemy.orm import relationship
from .database import Base

class Student(Base):
    __tablename__ = "students"

    id = Column(String(64), primary_key=True, index=True)
    name = Column(String(128), nullable=False)
    email = Column(String(128), unique=True, index=True, nullable=False)
    university = Column(String(256), nullable=False)
    major = Column(String(128), nullable=False)
    graduation_year = Column(Integer, nullable=False)
    bio = Column(Text, default="")
    target_role_id = Column(String(64), ForeignKey("roles.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    target_role = relationship("Role", back_populates="students")
    assessments = relationship("Assessment", back_populates="student", cascade="all, delete-orphan")
    projects = relationship("Project", back_populates="student", cascade="all, delete-orphan")
    evidence_items = relationship("Evidence", back_populates="student", cascade="all, delete-orphan")
    interview_sessions = relationship("InterviewSession", back_populates="student", cascade="all, delete-orphan")
    action_items = relationship("ActionPlanItem", back_populates="student", cascade="all, delete-orphan")
    snapshots = relationship("ProgressSnapshot", back_populates="student", cascade="all, delete-orphan")


class Role(Base):
    __tablename__ = "roles"

    id = Column(String(64), primary_key=True, index=True)
    title = Column(String(128), nullable=False)
    department = Column(String(128), default="Engineering")
    description = Column(Text, default="")
    is_custom = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    students = relationship("Student", back_populates="target_role")
    requirements = relationship("RoleRequirement", back_populates="role", cascade="all, delete-orphan")


class Skill(Base):
    __tablename__ = "skills"

    id = Column(String(64), primary_key=True, index=True)
    name = Column(String(128), nullable=False)
    category = Column(String(128), default="Technical")
    description = Column(Text, default="")

    requirements = relationship("RoleRequirement", back_populates="skill")
    evidence_items = relationship("Evidence", back_populates="skill")
    assessment_mappings = relationship("AssessmentSkillMapping", back_populates="skill")
    project_mappings = relationship("ProjectSkillMapping", back_populates="skill")


class RoleRequirement(Base):
    __tablename__ = "role_requirements"

    id = Column(String(64), primary_key=True, index=True)
    role_id = Column(String(64), ForeignKey("roles.id"), nullable=False)
    skill_id = Column(String(64), ForeignKey("skills.id"), nullable=False)
    importance = Column(String(32), default="High")  # Critical, High, Medium
    weight = Column(Float, default=1.0)  # relative weight in role readiness
    target_score = Column(Float, default=75.0)  # benchmark level expected

    role = relationship("Role", back_populates="requirements")
    skill = relationship("Skill", back_populates="requirements")


class Assessment(Base):
    __tablename__ = "assessments"

    id = Column(String(64), primary_key=True, index=True)
    student_id = Column(String(64), ForeignKey("students.id"), nullable=False)
    title = Column(String(256), nullable=False)
    assessment_type = Column(String(64), default="Course Exam")
    subject = Column(String(128), nullable=False)
    date = Column(String(32), nullable=False)
    raw_score = Column(Float, nullable=False)
    max_score = Column(Float, nullable=False)
    normalized_score = Column(Float, nullable=False)
    notes = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    student = relationship("Student", back_populates="assessments")
    skill_mappings = relationship("AssessmentSkillMapping", back_populates="assessment", cascade="all, delete-orphan")


class AssessmentSkillMapping(Base):
    __tablename__ = "assessment_skill_mappings"

    id = Column(String(64), primary_key=True, index=True)
    assessment_id = Column(String(64), ForeignKey("assessments.id"), nullable=False)
    skill_id = Column(String(64), ForeignKey("skills.id"), nullable=False)
    contribution_weight = Column(Float, default=1.0)

    assessment = relationship("Assessment", back_populates="skill_mappings")
    skill = relationship("Skill", back_populates="assessment_mappings")


class Project(Base):
    __tablename__ = "projects"

    id = Column(String(64), primary_key=True, index=True)
    student_id = Column(String(64), ForeignKey("students.id"), nullable=False)
    title = Column(String(256), nullable=False)
    description = Column(Text, default="")
    start_date = Column(String(32), default="")
    end_date = Column(String(32), default="")
    tools = Column(String(256), default="")
    role_title = Column(String(128), default="Contributor")
    repository_url = Column(String(512), default="")
    live_url = Column(String(512), default="")
    personal_contribution = Column(Text, default="")
    demonstrated_level = Column(Float, default=80.0)  # 0-100
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    student = relationship("Student", back_populates="projects")
    skill_mappings = relationship("ProjectSkillMapping", back_populates="project", cascade="all, delete-orphan")


class ProjectSkillMapping(Base):
    __tablename__ = "project_skill_mappings"

    id = Column(String(64), primary_key=True, index=True)
    project_id = Column(String(64), ForeignKey("projects.id"), nullable=False)
    skill_id = Column(String(64), ForeignKey("skills.id"), nullable=False)
    contribution_weight = Column(Float, default=1.0)

    project = relationship("Project", back_populates="skill_mappings")
    skill = relationship("Skill", back_populates="project_mappings")


class Evidence(Base):
    __tablename__ = "evidence"

    id = Column(String(64), primary_key=True, index=True)
    student_id = Column(String(64), ForeignKey("students.id"), nullable=False)
    skill_id = Column(String(64), ForeignKey("skills.id"), nullable=False)
    source_type = Column(String(32), nullable=False)  # assessment, project, interview, certification, activity
    source_id = Column(String(64), nullable=True)
    title = Column(String(256), nullable=False)
    score = Column(Float, nullable=False)  # normalized 0-100
    date = Column(String(32), nullable=False)
    notes = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    student = relationship("Student", back_populates="evidence_items")
    skill = relationship("Skill", back_populates="evidence_items")


class InterviewSession(Base):
    __tablename__ = "interview_sessions"

    id = Column(String(64), primary_key=True, index=True)
    student_id = Column(String(64), ForeignKey("students.id"), nullable=False)
    target_role = Column(String(128), nullable=False)
    target_skill_id = Column(String(64), ForeignKey("skills.id"), nullable=True)
    mode = Column(String(32), default="drill")  # drill (3 questions) or comprehensive (5 questions)
    overall_score = Column(Float, default=0.0)
    summary = Column(Text, default="")
    provider_used = Column(String(64), default="fallback")
    is_fallback = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    student = relationship("Student", back_populates="interview_sessions")
    questions = relationship("InterviewQuestion", back_populates="session", cascade="all, delete-orphan")


class InterviewQuestion(Base):
    __tablename__ = "interview_questions"

    id = Column(String(64), primary_key=True, index=True)
    session_id = Column(String(64), ForeignKey("interview_sessions.id"), nullable=False)
    question_text = Column(Text, nullable=False)
    category = Column(String(64), default="Technical")
    difficulty = Column(String(32), default="Intermediate")
    tip = Column(Text, default="")
    student_answer = Column(Text, nullable=True)
    score = Column(Float, nullable=True)  # 0-100
    feedback_clarity = Column(Text, nullable=True)
    feedback_relevance = Column(Text, nullable=True)
    feedback_examples = Column(Text, nullable=True)
    feedback_technical = Column(Text, nullable=True)
    next_steps = Column(Text, nullable=True)
    answered_at = Column(DateTime, nullable=True)

    session = relationship("InterviewSession", back_populates="questions")


class ActionPlanItem(Base):
    __tablename__ = "action_plan_items"

    id = Column(String(64), primary_key=True, index=True)
    student_id = Column(String(64), ForeignKey("students.id"), nullable=False)
    skill_id = Column(String(64), ForeignKey("skills.id"), nullable=True)
    role_id = Column(String(64), nullable=True)
    source = Column(String(32), default="auto")  # "auto" (goal-synced) or "custom" (user-created)
    title = Column(String(256), nullable=False)
    description = Column(Text, default="")
    reason = Column(Text, nullable=False)  # grounded evidence gap explanation
    task = Column(Text, nullable=False)
    estimated_time = Column(String(64), default="2-3 hours")
    completion_criteria = Column(Text, nullable=False)
    priority = Column(String(32), default="Medium")  # High, Medium, Low
    status = Column(String(32), default="Not Started")  # Not Started, In Progress, Completed
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    student = relationship("Student", back_populates="action_items")


class ProgressSnapshot(Base):
    __tablename__ = "progress_snapshots"

    id = Column(String(64), primary_key=True, index=True)
    student_id = Column(String(64), ForeignKey("students.id"), nullable=False)
    date = Column(String(32), nullable=False)
    readiness_score = Column(Float, nullable=False)
    evidence_coverage = Column(Float, nullable=False)
    measured_skills_count = Column(Integer, nullable=False)
    total_skills_count = Column(Integer, nullable=False)

    student = relationship("Student", back_populates="snapshots")
