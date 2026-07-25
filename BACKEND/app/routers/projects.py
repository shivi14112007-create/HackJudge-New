from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session, joinedload

from .. import models, schemas
from ..database import get_db
from ..ai_evaluation import evaluate_project
from ..plagiarism import check_plagiarism, check_code_structure
from ..github_analysis import analyze_repo
from ..auth import get_owned_event

router = APIRouter(prefix="/api/events/{code}", tags=["projects"])


def _to_project_out(project: models.Project) -> schemas.ProjectOut:
    return schemas.ProjectOut(
        id=project.id,
        event_id=project.event_id,
        team_id=project.team_id,
        team_name=project.team.name,
        title=project.title,
        tagline=project.tagline,
        problem_statement=project.problem_statement,
        description=project.description,
        github_url=project.github_url,
        demo_url=project.demo_url,
        tech_stack=project.tech_stack,
        track=project.track,
        created_at=project.created_at,
        evaluation=schemas.EvaluationOut.model_validate(project.evaluation) if project.evaluation else None,
        repo_analysis=schemas.RepoAnalysisOut.model_validate(project.repo_analysis) if project.repo_analysis else None,
        plagiarism_flags=[schemas.PlagiarismFlagOut.model_validate(f) for f in project.plagiarism_flags],
    )


def _run_post_submit_pipeline(project_id: int, db_factory):
    """Runs repo analysis + AI scoring + both plagiarism checks for a
    freshly submitted project, as a background task so /submit returns
    immediately. Repo analysis runs FIRST so its stats can be spliced
    into the AI scoring prompt."""
    db = db_factory()
    try:
        project = db.query(models.Project).get(project_id)
        if project is None:
            return
        analyze_repo(db, project)
        evaluate_project(db, project)
        check_plagiarism(db, project)
        check_code_structure(db, project)
    finally:
        db.close()


@router.post("/submit", response_model=schemas.ProjectSubmitResponse, status_code=201)
def submit_project(
    code: str,
    payload: schemas.ProjectSubmitRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    """
    PUBLIC, unauthenticated submission endpoint -- this is the link
    organizers share with teams: /submit/{code}. No login required.
    The event is resolved purely from the code in the URL, so the
    submitted project is automatically scoped to the right organizer's
    event with zero input from the team.
    """
    event = db.query(models.Event).filter(models.Event.submission_code == code).first()
    if event is None:
        raise HTTPException(status_code=404, detail="No event found for this submission link")
    if event.status == models.EventStatus.closed:
        raise HTTPException(status_code=403, detail="This event is closed to new submissions")

    team = (
        db.query(models.Team)
        .filter(models.Team.event_id == event.id, models.Team.name == payload.team_name)
        .first()
    )
    if team is None:
        team = models.Team(
            event_id=event.id,
            name=payload.team_name,
            leader_name=payload.leader_name,
            email=payload.team_email,
            members=payload.members,
            status="submitted",
        )
        db.add(team)
        db.commit()
        db.refresh(team)
    elif team.status == "registered":
        # Team pre-registered via /register/{code} and is now submitting --
        # move them out of "registered" so the organizer's participant
        # list can distinguish "signed up" from "actually submitted".
        team.status = "submitted"
        db.commit()

    project = models.Project(
        event_id=event.id,
        team_id=team.id,
        title=payload.title,
        tagline=payload.tagline,
        problem_statement=payload.problem_statement,
        description=payload.description,
        github_url=payload.github_url,
        demo_url=payload.demo_url,
        tech_stack=payload.tech_stack,
        track=payload.track,
    )
    db.add(project)
    db.commit()
    db.refresh(project)

    from ..database import SessionLocal
    background_tasks.add_task(_run_post_submit_pipeline, project.id, SessionLocal)

    return schemas.ProjectSubmitResponse(
        id=project.id,
        message="Project submitted! AI evaluation and plagiarism check are running now -- "
                "refresh the organizer dashboard in a few seconds.",
    )


@router.get("/projects", response_model=List[schemas.ProjectOut])
def list_projects(
    only_flagged: bool = False,
    track: Optional[str] = None,
    event: models.Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    """Organizer-only. get_owned_event 403s if you don't own this event --
    this is what stops organizer A from listing organizer B's projects."""
    query = (
        db.query(models.Project)
        .options(
            joinedload(models.Project.team),
            joinedload(models.Project.evaluation),
            joinedload(models.Project.plagiarism_flags),
        )
        .filter(models.Project.event_id == event.id)
    )
    if track:
        query = query.filter(models.Project.track == track)

    projects = query.order_by(models.Project.created_at.desc()).all()
    if only_flagged:
        projects = [p for p in projects if p.plagiarism_flags]

    return [_to_project_out(p) for p in projects]


@router.get("/projects/{project_id}", response_model=schemas.ProjectOut)
def get_project(
    project_id: int,
    event: models.Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    project = (
        db.query(models.Project)
        .options(
            joinedload(models.Project.team),
            joinedload(models.Project.evaluation),
            joinedload(models.Project.plagiarism_flags),
        )
        .filter(models.Project.id == project_id, models.Project.event_id == event.id)
        .first()
    )
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found in this event")
    return _to_project_out(project)


@router.post("/projects/{project_id}/rescore", response_model=schemas.EvaluationOut)
def rescore_project(
    project_id: int,
    event: models.Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    project = (
        db.query(models.Project)
        .filter(models.Project.id == project_id, models.Project.event_id == event.id)
        .first()
    )
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found in this event")
    analyze_repo(db, project)  # retry repo check too -- useful if it failed from a rate limit before
    return evaluate_project(db, project)