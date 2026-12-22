import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import SessionLocal
from app.seed_data import seed_database

@pytest.fixture(scope="module", autouse=True)
def setup_test_db():
    db = SessionLocal()
    seed_database(db, force_reset=True)
    db.close()
    yield

client = TestClient(app)

def test_health_check():
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "healthy"

def test_get_dashboard():
    resp = client.get("/api/dashboard")
    assert resp.status_code == 200
    data = resp.json()
    assert data["student"]["name"] == "Maya Lin"
    assert data["readiness_score"] > 0
    assert data["evidence_coverage"] > 0
    assert "disclaimer" in data
    # Verify unmeasured skill (Cloud & DevOps) is highlighted
    unmeasured = [s for s in data["skills_with_insufficient_evidence"]]
    assert len(unmeasured) >= 1
    assert any("Cloud" in s.get("skill_name", "") for s in unmeasured)

def test_assessment_crud_and_evidence():
    # 1. Create an assessment
    payload = {
        "title": "CS 204 Computer Architecture Final",
        "assessment_type": "Course Exam",
        "subject": "CS 204",
        "date": "2026-11-18",
        "raw_score": 92.0,
        "max_score": 100.0,
        "notes": "Excellent pipelining and cache coherence design.",
        "skill_ids": ["skill-sys-design"]
    }
    create_resp = client.post("/api/assessments", json=payload)
    assert create_resp.status_code == 200
    asmt = create_resp.json()
    assert asmt["normalized_score"] == 92.0
    asmt_id = asmt["id"]

    # 2. Verify evidence was added to skills
    skills_resp = client.get("/api/skills")
    assert skills_resp.status_code == 200
    sys_design_skill = next(s for s in skills_resp.json() if s["id"] == "skill-sys-design")
    assert any(ev["id"] == f"ev-asmt-{asmt_id}-skill-sys-design" for ev in sys_design_skill["evidence_breakdown"])

    # 3. Clean up
    del_resp = client.delete(f"/api/assessments/{asmt_id}")
    assert del_resp.status_code == 200

def test_project_creation_and_evidence():
    payload = {
        "title": "Microservices Observability Exporter",
        "description": "Prometheus exporter for containerized Python apps.",
        "start_date": "2026-10-01",
        "end_date": "2026-11-01",
        "tools": "Python, Docker, Prometheus",
        "role_title": "Lead Maintainer",
        "repository_url": "https://github.com/maya-lin-demo/obs-exporter",
        "personal_contribution": "Implemented custom latency histogram metric collection and configured multi-stage Docker build.",
        "demonstrated_level": 86.0,
        "skill_ids": ["skill-cloud-devops"]
    }
    resp = client.post("/api/projects", json=payload)
    assert resp.status_code == 200
    proj = resp.json()
    assert proj["title"] == payload["title"]
    proj_id = proj["id"]

    # Delete project
    del_resp = client.delete(f"/api/projects/{proj_id}")
    assert del_resp.status_code == 200

def test_interview_session_and_answer():
    start_resp = client.post("/api/interviews/start", json={
        "target_role": "Software Engineer",
        "target_skill_id": "skill-ds-algo",
        "mode": "drill"
    })
    assert start_resp.status_code == 200
    session_data = start_resp.json()
    assert len(session_data["questions"]) == 3
    q_id = session_data["questions"][0]["id"]
    sess_id = session_data["id"]

    # Answer question
    answer_resp = client.post(
        f"/api/interviews/sessions/{sess_id}/questions/{q_id}/answer",
        json={"student_answer": "In our project, we chose a hash map because O(1) lookup latency was critical. We mitigated hash collision overhead with quadratic probing."}
    )
    assert answer_resp.status_code == 200
    eval_data = answer_resp.json()
    assert eval_data["score"] is not None
    assert eval_data["feedback_clarity"] is not None
    assert eval_data["feedback_technical"] is not None

def test_action_plan_flow():
    # List actions
    actions_resp = client.get("/api/actions")
    assert actions_resp.status_code == 200
    actions = actions_resp.json()
    assert len(actions) > 0

    first_action = actions[0]
    # Toggle status to Completed
    patch_resp = client.patch(f"/api/actions/{first_action['id']}", json={"status": "Completed"})
    assert patch_resp.status_code == 200
    assert patch_resp.json()["status"] == "Completed"
    assert patch_resp.json()["completed_at"] is not None

def test_goal_change_updates_actions_and_dashboard():
    # Switch from Software Engineer to Data Analyst
    put_resp = client.put("/api/student/me", json={"target_role_id": "role-data"})
    assert put_resp.status_code == 200
    assert put_resp.json()["target_role_id"] == "role-data"

    # Dashboard should reflect Data Analyst & its required skills
    dash_resp = client.get("/api/dashboard")
    assert dash_resp.status_code == 200
    dash = dash_resp.json()
    assert dash["target_role"]["id"] == "role-data"
    assert len(dash["all_role_skills"]) >= 3

    # Action Plan should automatically contain Data Analyst tasks (e.g., Data Visualization baseline)
    actions_resp = client.get("/api/actions")
    assert actions_resp.status_code == 200
    titles = [a["title"] for a in actions_resp.json() if a["status"] != "Completed"]
    assert any("Data Visualization" in t for t in titles)

    # Restore SWE goal and verify SWE actions regenerate
    restore_resp = client.put("/api/student/me", json={"target_role_id": "role-swe"})
    assert restore_resp.status_code == 200
    swe_actions = [a["title"] for a in client.get("/api/actions").json() if a["status"] != "Completed"]
    assert any("Cloud Infrastructure" in t for t in swe_actions)


def test_demo_reset():
    resp = client.post("/api/demo/reset")
    assert resp.status_code == 200
    assert resp.json()["status"] == "success"
