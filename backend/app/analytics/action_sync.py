"""Action Plan Goal Synchronization Helper

Keeps the student's Personalized Action Plan aligned with their active target career goal
and latest evidence state.
"""

import uuid
from typing import List
from sqlalchemy.orm import Session
from ..models import ActionPlanItem
from .service import get_student_role_readiness
from .recommender import generate_recommendations


def sync_actions_for_student_goal(
    db: Session,
    student_id: str,
    replace_other_roles: bool = True,
) -> List[ActionPlanItem]:
    """Synchronizes auto-generated action plan items with the student's current target role.

    - Preserves user-created custom tasks (source == 'custom') and completed items.
    - When replace_other_roles is True, clears pending auto-generated items from previous goals
      so switching goals immediately refreshes the student's Next Best Actions and Action Plan.
    """
    readiness = get_student_role_readiness(db, student_id)
    recommendations = generate_recommendations(readiness)

    if replace_other_roles:
        db.query(ActionPlanItem).filter(
            ActionPlanItem.student_id == student_id,
            ActionPlanItem.source == "auto",
            ActionPlanItem.status != "Completed",
        ).delete(synchronize_session=False)
        db.flush()

    existing_items = (
        db.query(ActionPlanItem)
        .filter(ActionPlanItem.student_id == student_id)
        .all()
    )
    existing_active_keys = {
        (a.title, a.role_id)
        for a in existing_items
        if a.status != "Completed"
    }

    for rec in recommendations:
        key = (rec.title, readiness.role_id)
        if key in existing_active_keys:
            continue
        act = ActionPlanItem(
            id=f"act-{uuid.uuid4().hex[:8]}",
            student_id=student_id,
            skill_id=rec.skill_id,
            role_id=readiness.role_id,
            source="auto",
            title=rec.title,
            description=f"Goal-aligned recommendation for {readiness.role_title}.",
            reason=rec.reason,
            task=rec.task,
            estimated_time=rec.estimated_time,
            completion_criteria=rec.completion_criteria,
            priority=rec.priority,
            status="Not Started",
        )
        db.add(act)

    db.commit()

    return (
        db.query(ActionPlanItem)
        .filter(ActionPlanItem.student_id == student_id)
        .all()
    )
