"""Synthetic Seed Data Generator for StudentPulse AI

Constructs a realistic, privacy-safe university student journey.
Explicitly includes at least one skill with insufficient evidence (Cloud & DevOps)
to demonstrate honest handling of missing data.
"""

import uuid
import datetime
from sqlalchemy.orm import Session
from .models import (
    Student,
    Role,
    RoleRequirement,
    Skill,
    Assessment,
    AssessmentSkillMapping,
    Project,
    ProjectSkillMapping,
    Evidence,
    InterviewSession,
    InterviewQuestion,
    ActionPlanItem,
    ProgressSnapshot,
)

def seed_database(db: Session, force_reset: bool = False):
    """Seed initial demo data if the database is uninitialized or forced."""
    if not force_reset and db.query(Student).first():
        return  # Already seeded

    # Clean existing
    if force_reset:
        db.query(ActionPlanItem).delete()
        db.query(InterviewQuestion).delete()
        db.query(InterviewSession).delete()
        db.query(Evidence).delete()
        db.query(ProjectSkillMapping).delete()
        db.query(Project).delete()
        db.query(AssessmentSkillMapping).delete()
        db.query(Assessment).delete()
        db.query(RoleRequirement).delete()
        db.query(Role).delete()
        db.query(Skill).delete()
        db.query(ProgressSnapshot).delete()
        db.query(Student).delete()
        db.commit()

    # 1. Skills
    skills_data = [
        {"id": "skill-ds-algo", "name": "Data Structures & Algorithms", "category": "Core Computer Science", "description": "Graph algorithms, trees, dynamic programming, and computational complexity analysis."},
        {"id": "skill-databases", "name": "Database Systems & SQL", "category": "Data & Modeling", "description": "Relational schema design, query optimization, indexing strategies, and ACID transactions."},
        {"id": "skill-sys-design", "name": "Distributed Systems & Architecture", "category": "Systems & Infrastructure", "description": "Scalability, caching patterns, consensus mechanisms, and fault-tolerant service decomposition."},
        {"id": "skill-api-dev", "name": "Backend & REST API Development", "category": "Software Engineering", "description": "API design standards, asynchronous request handling, schema validation, and secure authentication."},
        {"id": "skill-cloud-devops", "name": "Cloud Infrastructure & Containerization", "category": "Systems & Infrastructure", "description": "Docker containerization, CI/CD deployment pipelines, and cloud hosting architectures."},
        {"id": "skill-testing", "name": "Testing & Code Quality", "category": "Software Engineering", "description": "Unit testing, integration testing, boundary analysis, and test-driven refactoring."},
        {"id": "skill-communication", "name": "Technical Communication & Teamwork", "category": "Professional & Collaboration", "description": "Clear verbal and written explanation of engineering trade-offs, code reviews, and cross-functional alignment."},
        {"id": "skill-data-viz", "name": "Data Visualization & EDA", "category": "Data & Modeling", "description": "Exploratory data analysis, interactive dashboards, and statistical interpretation."},
        {"id": "skill-ui-ux", "name": "User Research & Interaction Design", "category": "Design & UX", "description": "User journeys, wireframing, WCAG accessibility, and high-fidelity component prototyping."},
    ]
    for s in skills_data:
        db.add(Skill(**s))
    db.commit()

    # 2. Roles & Requirements
    swe_role = Role(
        id="role-swe",
        title="Software Engineer (Backend & Systems)",
        department="Engineering",
        description="Builds scalable backend services, robust APIs, and performant data processing systems.",
        is_custom=False,
    )
    data_role = Role(
        id="role-data",
        title="Data Analyst & Business Intelligence",
        department="Analytics",
        description="Transforms raw business data into actionable dashboards, SQL models, and executive insights.",
        is_custom=False,
    )
    ux_role = Role(
        id="role-ux",
        title="UX / Product Designer",
        department="Design",
        description="Crafts intuitive user experiences, conducts student user research, and maintains design systems.",
        is_custom=False,
    )
    cloud_role = Role(
        id="role-cloud",
        title="Cloud & DevOps Engineer",
        department="Infrastructure",
        description="Automates cloud delivery pipelines, monitors system health, and manages container fleets.",
        is_custom=False,
    )
    db.add_all([swe_role, data_role, ux_role, cloud_role])
    db.commit()

    # Requirements for Software Engineer (7 required skills)
    swe_requirements = [
        {"role_id": "role-swe", "skill_id": "skill-ds-algo", "importance": "Critical", "weight": 1.0, "target_score": 85.0},
        {"role_id": "role-swe", "skill_id": "skill-api-dev", "importance": "Critical", "weight": 1.0, "target_score": 85.0},
        {"role_id": "role-swe", "skill_id": "skill-databases", "importance": "High", "weight": 0.9, "target_score": 80.0},
        {"role_id": "role-swe", "skill_id": "skill-sys-design", "importance": "High", "weight": 0.85, "target_score": 80.0},
        {"role_id": "role-swe", "skill_id": "skill-testing", "importance": "High", "weight": 0.8, "target_score": 80.0},
        {"role_id": "role-swe", "skill_id": "skill-communication", "importance": "Medium", "weight": 0.7, "target_score": 75.0},
        # NOTE: Cloud DevOps is a role requirement with ZERO student evidence initially!
        {"role_id": "role-swe", "skill_id": "skill-cloud-devops", "importance": "High", "weight": 0.85, "target_score": 80.0},
    ]
    for r in swe_requirements:
        db.add(RoleRequirement(id=f"req-{uuid.uuid4().hex[:8]}", **r))

    # Requirements for Data Analyst
    data_requirements = [
        {"role_id": "role-data", "skill_id": "skill-databases", "importance": "Critical", "weight": 1.0, "target_score": 90.0},
        {"role_id": "role-data", "skill_id": "skill-data-viz", "importance": "Critical", "weight": 1.0, "target_score": 85.0},
        {"role_id": "role-data", "skill_id": "skill-communication", "importance": "High", "weight": 0.85, "target_score": 80.0},
        {"role_id": "role-data", "skill_id": "skill-testing", "importance": "Medium", "weight": 0.7, "target_score": 75.0},
    ]
    for r in data_requirements:
        db.add(RoleRequirement(id=f"req-{uuid.uuid4().hex[:8]}", **r))

    # Requirements for UX / Product Designer
    ux_requirements = [
        {"role_id": "role-ux", "skill_id": "skill-ui-ux", "importance": "Critical", "weight": 1.0, "target_score": 88.0},
        {"role_id": "role-ux", "skill_id": "skill-communication", "importance": "Critical", "weight": 0.95, "target_score": 85.0},
        {"role_id": "role-ux", "skill_id": "skill-data-viz", "importance": "High", "weight": 0.8, "target_score": 80.0},
        {"role_id": "role-ux", "skill_id": "skill-testing", "importance": "Medium", "weight": 0.7, "target_score": 75.0},
    ]
    for r in ux_requirements:
        db.add(RoleRequirement(id=f"req-{uuid.uuid4().hex[:8]}", **r))

    # Requirements for Cloud & DevOps Engineer
    cloud_requirements = [
        {"role_id": "role-cloud", "skill_id": "skill-cloud-devops", "importance": "Critical", "weight": 1.0, "target_score": 88.0},
        {"role_id": "role-cloud", "skill_id": "skill-sys-design", "importance": "Critical", "weight": 0.95, "target_score": 85.0},
        {"role_id": "role-cloud", "skill_id": "skill-api-dev", "importance": "High", "weight": 0.85, "target_score": 80.0},
        {"role_id": "role-cloud", "skill_id": "skill-testing", "importance": "High", "weight": 0.85, "target_score": 82.0},
        {"role_id": "role-cloud", "skill_id": "skill-databases", "importance": "Medium", "weight": 0.75, "target_score": 78.0},
    ]
    for r in cloud_requirements:
        db.add(RoleRequirement(id=f"req-{uuid.uuid4().hex[:8]}", **r))

    db.commit()

    # 3. Student (Maya Lin)
    student = Student(
        id="student-demo-1",
        name="Maya Lin",
        email="maya.lin@pacificcrest.edu",
        university="Pacific Crest University",
        major="Computer Science & Data Systems",
        graduation_year=2027,
        bio="Junior CS undergraduate passionate about distributed systems, backend reliability, and clean API design. Seeking summer 2027 software engineering internship.",
        target_role_id="role-swe",
    )
    db.add(student)
    db.commit()

    # 4. Assessments & Mappings & Evidence
    assessments_data = [
        {
            "id": "asmt-1",
            "title": "CS301 Advanced Data Structures Midterm",
            "assessment_type": "Course Exam",
            "subject": "CS 301 - Data Structures & Algorithms",
            "date": "2026-10-14",
            "raw_score": 94.0,
            "max_score": 100.0,
            "normalized_score": 94.0,
            "notes": "Top 5% score in cohort. Excellent proofs on amortized complexity for fibonacci heaps and bipartite graph traversal.",
            "skills": [("skill-ds-algo", 1.0)],
        },
        {
            "id": "asmt-2",
            "title": "CS340 Database Systems SQL & Schema Lab",
            "assessment_type": "Lab Practical",
            "subject": "CS 340 - Relational Database Systems",
            "date": "2026-10-28",
            "raw_score": 86.0,
            "max_score": 100.0,
            "normalized_score": 86.0,
            "notes": "Solid BCNF normalization and complex JOIN queries. Slight deduction on index selectivity explanation.",
            "skills": [("skill-databases", 1.0)],
        },
        {
            "id": "asmt-3",
            "title": "CS420 Distributed Systems Consensus Quiz",
            "assessment_type": "Quiz",
            "subject": "CS 420 - Distributed Operating Systems",
            "date": "2026-11-04",
            "raw_score": 74.0,
            "max_score": 100.0,
            "normalized_score": 74.0,
            "notes": "Demonstrated understanding of split-brain scenarios, but struggled with Paxos phase 2 quorum calculations.",
            "skills": [("skill-sys-design", 1.0)],
        },
        {
            "id": "asmt-4",
            "title": "CS315 Software Verification & Testing Practicum",
            "assessment_type": "Technical Certification",
            "subject": "CS 315 - Software Engineering Methodology",
            "date": "2026-11-12",
            "raw_score": 88.0,
            "max_score": 100.0,
            "normalized_score": 88.0,
            "notes": "Constructed comprehensive boundary test cases using pytest and parameterized fixtures with 92% mutation coverage.",
            "skills": [("skill-testing", 1.0)],
        },
    ]

    for a_data in assessments_data:
        skills = a_data.pop("skills")
        asmt = Assessment(student_id="student-demo-1", **a_data)
        db.add(asmt)
        db.commit()

        for s_id, weight in skills:
            mapping = AssessmentSkillMapping(
                id=f"asm-{uuid.uuid4().hex[:8]}",
                assessment_id=asmt.id,
                skill_id=s_id,
                contribution_weight=weight,
            )
            db.add(mapping)
            # Add to evidence table
            db.add(
                Evidence(
                    id=f"ev-asmt-{asmt.id}",
                    student_id="student-demo-1",
                    skill_id=s_id,
                    source_type="assessment",
                    source_id=asmt.id,
                    title=f"Assessment: {asmt.title}",
                    score=asmt.normalized_score,
                    date=asmt.date,
                    notes=asmt.notes,
                )
            )
    db.commit()

    # 5. Projects & Mappings & Evidence
    proj1 = Project(
        id="proj-1",
        student_id="student-demo-1",
        title="Campus Pulse: Real-Time Event Booking Platform",
        description="Collaborative campus web service serving 2,500 active university students for study room and workshop reservations.",
        start_date="2026-08-20",
        end_date="2026-10-10",
        tools="Python, FastAPI, SQLite, React, Vite, Redis",
        role_title="Backend & API Lead",
        repository_url="https://github.com/maya-lin-demo/campus-pulse",
        live_url="https://campus-pulse.demo.university.edu",
        personal_contribution="Designed and implemented 18 RESTful API endpoints in FastAPI with Pydantic validation. Wrote an automated concurrency testing suite that simulated 50 concurrent seat reservations without double-booking.",
        demonstrated_level=88.0,
    )
    proj2 = Project(
        id="proj-2",
        student_id="student-demo-1",
        title="Distributed In-Memory Key-Value Cache",
        description="High-performance lightweight distributed caching service featuring LRU eviction and consistent hashing ring.",
        start_date="2026-09-15",
        end_date="2026-11-01",
        tools="Go, gRPC, Protocol Buffers, Docker",
        role_title="Systems Architect (Solo Project)",
        repository_url="https://github.com/maya-lin-demo/distributed-kv-cache",
        live_url="",
        personal_contribution="Authored concurrent safe storage with sync.RWMutex, benchmarked sub-millisecond p99 latency under 2,000 req/sec, and documented architecture trade-offs between linearizable vs eventual consistency.",
        demonstrated_level=84.0,
    )
    db.add_all([proj1, proj2])
    db.commit()

    # Project skill mappings & evidence
    proj_mappings = [
        (proj1.id, "skill-api-dev", 1.0, 90.0, "Campus Pulse: Backend & API Lead (18 REST endpoints)"),
        (proj1.id, "skill-testing", 0.9, 84.0, "Campus Pulse: Concurrency and integration test suites"),
        (proj2.id, "skill-sys-design", 1.0, 83.0, "Distributed KV Cache: Consistent hashing and cache eviction"),
        (proj2.id, "skill-ds-algo", 0.85, 87.0, "Distributed KV Cache: LRU doubly linked list and hash index"),
    ]
    for p_id, s_id, weight, demonstrated_score, notes in proj_mappings:
        db.add(ProjectSkillMapping(
            id=f"psm-{uuid.uuid4().hex[:8]}",
            project_id=p_id,
            skill_id=s_id,
            contribution_weight=weight,
        ))
        db.add(Evidence(
            id=f"ev-proj-{p_id}-{s_id}",
            student_id="student-demo-1",
            skill_id=s_id,
            source_type="project",
            source_id=p_id,
            title=f"Project: {notes}",
            score=demonstrated_score,
            date="2026-11-01",
            notes=notes,
        ))
    db.commit()

    # 6. Completed Interview Practice Session & Evidence
    interview_session = InterviewSession(
        id="int-sess-demo-1",
        student_id="student-demo-1",
        target_role="Software Engineer (Backend & Systems)",
        target_skill_id="skill-communication",
        mode="drill",
        overall_score=86.0,
        summary="Demonstrated articulate technical communication, clear STAR methodology structuring, and thoughtful discussion of hash collisions.",
        provider_used="StudentPulse Deterministic Fallback Engine (Grounded Rubric)",
        is_fallback=True,
    )
    db.add(interview_session)
    db.commit()

    q1 = InterviewQuestion(
        id="int-q-1",
        session_id=interview_session.id,
        question_text="Can you describe a scenario where you chose between a Hash Map and a Tree Map? What were the time/space trade-offs?",
        category="Technical",
        difficulty="Intermediate",
        tip="Explain average vs worst-case time complexities (O(1) vs O(log n)) and ordered vs unordered key traversal.",
        student_answer=(
            "In my Distributed KV Cache project, I used a Hash Map for the primary key lookups because our primary SLA was O(1) average lookup latency. "
            "However, when implementing range scans for prefix-based keys, a Hash Map would require O(N) full-table scans. "
            "We evaluated a balanced Tree Map (or B-Tree) which guarantees O(log N) worst-case time and allows ordered range iteration. "
            "We chose a dual-layer approach: Hash Map for point reads and a small in-memory skiplist for sorted prefix range queries."
        ),
        score=88.0,
        feedback_clarity="Well-structured, comprehensive answer. Logical flow from problem setup to solution.",
        feedback_relevance="Thoroughly answers the prompt while demonstrating practical engineering awareness.",
        feedback_examples="Strong illustrative examples citing your Distributed KV Cache project and range queries.",
        feedback_technical="High technical maturity: good attention to trade-offs (O(1) point vs O(log N) ordered range queries).",
        next_steps="Mention hash collision handling (chaining vs open addressing) to make this answer perfect.",
        answered_at=datetime.datetime.utcnow(),
    )
    db.add(q1)
    db.commit()

    # Evidence from interview session
    db.add(Evidence(
        id="ev-int-1",
        student_id="student-demo-1",
        skill_id="skill-communication",
        source_type="interview",
        source_id=interview_session.id,
        title="Technical Interview Drill: Hash Map vs Tree Map Trade-offs",
        score=88.0,
        date="2026-11-15",
        notes="Articulated complex algorithmic trade-offs using STAR structure.",
    ))
    db.commit()

    # 7. Action Plan Items
    actions = [
        ActionPlanItem(
            id="act-1",
            student_id="student-demo-1",
            skill_id="skill-cloud-devops",
            role_id="role-swe",
            source="auto",
            title="Establish Baseline Evidence for Cloud Infrastructure & Containerization",
            description="Complete a hands-on Docker containerization lab for your FastAPI Campus Pulse project.",
            reason="Cloud Infrastructure & Containerization is a High-importance requirement for Software Engineer, but has 0 verified evidence records. Baseline evidence is required to evaluate readiness.",
            task="Write a multi-stage Dockerfile for Campus Pulse, configure docker-compose with Redis and SQLite, and test container startup.",
            estimated_time="2.5 hours",
            completion_criteria="Push working Dockerfile and docker-compose.yml to GitHub repository with verified passing health check.",
            priority="High",
            status="Not Started",
        ),
        ActionPlanItem(
            id="act-2",
            student_id="student-demo-1",
            skill_id="skill-sys-design",
            role_id="role-swe",
            source="auto",
            title="Close Proficiency Gap in Distributed Consensus",
            description="Deepen understanding of leader election and quorum requirements following recent 74% exam score.",
            reason="CS420 quiz score showed a gap in Paxos phase 2 quorum calculations (current estimated score 78.5% vs 80.0% target).",
            task="Review Raft consensus paper (Ongaro & Ousterhout) sections 5.2 and 5.4, and write a 2-page synthesis on split-vote resolution.",
            estimated_time="3 hours",
            completion_criteria="Complete 5 self-check practice problems on distributed consensus quorums with >=80% accuracy.",
            priority="High",
            status="In Progress",
        ),
        ActionPlanItem(
            id="act-3",
            student_id="student-demo-1",
            skill_id="skill-testing",
            role_id="role-swe",
            source="auto",
            title="Implement Automated Integration Test Suite for Campus Pulse",
            description="Set up CI pipeline running unit tests on GitHub Actions.",
            reason="Reinforces code quality evidence by establishing continuous automated verification.",
            task="Add GitHub Actions workflow `.github/workflows/test.yml` running pytest across all backend endpoints on pull requests.",
            estimated_time="1.5 hours",
            completion_criteria="GitHub Actions badge displays green passing status across all 24 unit tests.",
            priority="Medium",
            status="Completed",
            completed_at=datetime.datetime.utcnow() - datetime.timedelta(days=7),
        ),
        ActionPlanItem(
            id="act-4",
            student_id="student-demo-1",
            skill_id="skill-databases",
            role_id="role-swe",
            source="auto",
            title="Conduct SQL Indexing & Query Plan Optimization Drill",
            description="Practice analyzing PostgreSQL and SQLite EXPLAIN QUERY PLAN outputs on multi-table joins.",
            reason="Supports database mastery goals before upcoming technical phone screens.",
            task="Analyze query execution plans for 3 complex analytic queries with subqueries and verify covering index performance.",
            estimated_time="2 hours",
            completion_criteria="Generate query plan execution diff showing zero sequential scans on indexed tables.",
            priority="Medium",
            status="Not Started",
        ),
    ]
    db.add_all(actions)
    db.commit()

    # 8. Historical Progress Snapshots (showing progress over the last 4 months)
    snapshots = [
        ProgressSnapshot(
            id="snap-1",
            student_id="student-demo-1",
            date="2026-08-15",
            readiness_score=71.2,
            evidence_coverage=42.8,
            measured_skills_count=3,
            total_skills_count=7,
        ),
        ProgressSnapshot(
            id="snap-2",
            student_id="student-demo-1",
            date="2026-09-15",
            readiness_score=76.8,
            evidence_coverage=57.1,
            measured_skills_count=4,
            total_skills_count=7,
        ),
        ProgressSnapshot(
            id="snap-3",
            student_id="student-demo-1",
            date="2026-10-15",
            readiness_score=81.5,
            evidence_coverage=71.4,
            measured_skills_count=5,
            total_skills_count=7,
        ),
        ProgressSnapshot(
            id="snap-4",
            student_id="student-demo-1",
            date="2026-11-15",
            readiness_score=86.3,
            evidence_coverage=85.7,
            measured_skills_count=6,
            total_skills_count=7,
        ),
    ]
    db.add_all(snapshots)
    db.commit()
