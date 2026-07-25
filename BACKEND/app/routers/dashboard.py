from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload

from .. import models, schemas
from ..database import get_db
from ..auth import get_owned_event

router = APIRouter(prefix="/api/events/{code}", tags=["dashboard"])


@router.get("/dashboard-stats", response_model=schemas.DashboardStats)
def dashboard_stats(event: models.Event = Depends(get_owned_event), db: Session = Depends(get_db)):
    projects = (
        db.query(models.Project)
        .options(joinedload(models.Project.evaluation))
        .filter(models.Project.event_id == event.id)
        .all()
    )
    total = len(projects)
    scored = [p for p in projects if p.evaluation and p.evaluation.status == models.EvaluationStatus.done]
    pending = [
        p for p in projects
        if not p.evaluation or p.evaluation.status in (models.EvaluationStatus.pending, models.EvaluationStatus.scoring)
    ]
    flagged = (
        db.query(models.PlagiarismFlag.project_id)
        .join(models.Project, models.Project.id == models.PlagiarismFlag.project_id)
        .filter(models.Project.event_id == event.id)
        .distinct()
        .count()
    )
    avg = round(sum(p.evaluation.total_score for p in scored) / len(scored), 2) if scored else None

    return schemas.DashboardStats(
        total_submissions=total,
        scored=len(scored),
        pending=len(pending),
        flagged=flagged,
        average_score=avg,
    )


@router.get("/leaderboard", response_model=List[schemas.LeaderboardEntry])
def leaderboard(event: models.Event = Depends(get_owned_event), db: Session = Depends(get_db)):
    projects = (
        db.query(models.Project)
        .options(
            joinedload(models.Project.team),
            joinedload(models.Project.evaluation),
            joinedload(models.Project.plagiarism_flags),
        )
        .filter(models.Project.event_id == event.id)
        .all()
    )

    entries = []
    for p in projects:
        status = p.evaluation.status.value if p.evaluation else "pending"
        total = p.evaluation.total_score if p.evaluation else None
        entries.append(
            schemas.LeaderboardEntry(
                project_id=p.id,
                team_name=p.team.name,
                title=p.title,
                total_score=total,
                status=status,
                flagged=len(p.plagiarism_flags) > 0,
            )
        )

    entries.sort(key=lambda e: (e.total_score is None, -(e.total_score or 0)))
    return entries


@router.post("/reset-demo-data")
def reset_demo_data(event: models.Event = Depends(get_owned_event), db: Session = Depends(get_db)):
    """
    Only works on events marked is_demo=True. Deletes all teams/projects
    in that demo event so you can reseed cleanly. Real events can't be
    wiped through this endpoint -- guards against an accidental click
    nuking real hackathon submissions.
    """
    if not event.is_demo:
        return {"deleted_teams": 0, "message": "This is not a demo event -- refusing to reset it."}

    teams = db.query(models.Team).filter(models.Team.event_id == event.id).all()
    count = len(teams)
    for team in teams:
        db.delete(team)  # cascades to projects -> evaluations/flags
    db.commit()
    return {"deleted_teams": count}
