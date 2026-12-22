import uuid
import datetime
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import ActionPlanItem, Skill
from ..schemas import ActionItemCreate, ActionItemUpdate, ActionItemResponse
from ..analytics.action_sync import sync_actions_for_student_goal

router = APIRouter(prefix="/api/actions", tags=["actions"])
DEFAULT_STUDENT_ID = "student-demo-1"
PRIORITY_ORDER = {"High": 0, "Medium": 1, "Low": 2}
STATUS_ORDER = {"In Progress": 0, "Not Started": 1, "Completed": 2}


def sort_actions(actions: List[ActionPlanItem]) -> List[ActionPlanItem]:
    return sorted(
        actions,
        key=lambda a: (
            1 if a.status == "Completed" else 0,
            PRIORITY_ORDER.get(a.priority, 1),
            STATUS_ORDER.get(a.status, 1),
            -(a.created_at.timestamp() if a.created_at else 0),
        ),
    )


def format_action_item(a: ActionPlanItem, db: Session) -> ActionItemResponse:
    skill_name = None
    if a.skill_id:
        sk = db.query(Skill).filter(Skill.id == a.skill_id).first()
        if sk:
            skill_name = sk.name
    return ActionItemResponse(
        id=a.id,
        student_id=a.student_id,
        skill_id=a.skill_id,
        skill_name=skill_name,
        role_id=a.role_id,
        source=a.source or "auto",
        title=a.title,
        description=a.description or "",
        reason=a.reason,
        task=a.task,
        estimated_time=a.estimated_time,
        completion_criteria=a.completion_criteria,
        priority=a.priority,
        status=a.status,
        completed_at=a.completed_at.isoformat() if a.completed_at else None,
        created_at=a.created_at.isoformat() if a.created_at else "",
    )


@router.get("", response_model=List[ActionItemResponse])
def list_actions(db: Session = Depends(get_db)):
    actions = (
        db.query(ActionPlanItem)
        .filter(ActionPlanItem.student_id == DEFAULT_STUDENT_ID)
        .all()
    )
    return [format_action_item(a, db) for a in sort_actions(actions)]


@router.post("", response_model=ActionItemResponse)
def create_action(payload: ActionItemCreate, db: Session = Depends(get_db)):
    act = ActionPlanItem(
        id=f"act-{uuid.uuid4().hex[:8]}",
        student_id=DEFAULT_STUDENT_ID,
        skill_id=payload.skill_id,
        role_id=None,
        source="custom",
        title=payload.title,
        description=payload.description or "",
        reason=payload.reason,
        task=payload.task,
        estimated_time=payload.estimated_time,
        completion_criteria=payload.completion_criteria,
        priority=payload.priority,
        status=payload.status,
        completed_at=datetime.datetime.utcnow() if payload.status == "Completed" else None,
    )
    db.add(act)
    db.commit()
    db.refresh(act)
    return format_action_item(act, db)


@router.post("/generate", response_model=List[ActionItemResponse])
def generate_grounded_actions(db: Session = Depends(get_db)):
    """Re-analyzes student evidence gaps for the active career goal and refreshes auto-generated tasks."""
    all_actions = sync_actions_for_student_goal(db, DEFAULT_STUDENT_ID, replace_other_roles=True)
    return [format_action_item(a, db) for a in sort_actions(all_actions)]


@router.patch("/{item_id}", response_model=ActionItemResponse)
def update_action(item_id: str, payload: ActionItemUpdate, db: Session = Depends(get_db)):
    act = db.query(ActionPlanItem).filter(ActionPlanItem.id == item_id).first()
    if not act:
        raise HTTPException(status_code=404, detail="Action item not found.")

    if payload.title is not None:
        act.title = payload.title
    if payload.description is not None:
        act.description = payload.description
    if payload.reason is not None:
        act.reason = payload.reason
    if payload.task is not None:
        act.task = payload.task
    if payload.estimated_time is not None:
        act.estimated_time = payload.estimated_time
    if payload.completion_criteria is not None:
        act.completion_criteria = payload.completion_criteria
    if payload.priority is not None:
        act.priority = payload.priority
    if payload.status is not None:
        old_status = act.status
        act.status = payload.status
        if payload.status == "Completed" and old_status != "Completed":
            act.completed_at = datetime.datetime.utcnow()
        elif payload.status != "Completed":
            act.completed_at = None

    db.commit()
    db.refresh(act)
    return format_action_item(act, db)


@router.delete("/{item_id}")
def delete_action(item_id: str, db: Session = Depends(get_db)):
    act = db.query(ActionPlanItem).filter(ActionPlanItem.id == item_id).first()
    if not act:
        raise HTTPException(status_code=404, detail="Action item not found.")
    db.delete(act)
    db.commit()
    return {"message": "Action item removed."}
