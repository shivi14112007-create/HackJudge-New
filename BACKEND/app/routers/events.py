from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..auth import get_current_organizer, get_owned_event

router = APIRouter(prefix="/api/events", tags=["events"])


@router.post("", response_model=schemas.EventOut, status_code=201)
def create_event(
    payload: schemas.EventCreateRequest,
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
):
    """
    Creates a new hackathon event owned by the logged-in organizer.
    Generates a unique submission_code -- that code is the public link:
    hackjudge.com/submit/{code}. Teams never see or choose an organizer.
    """
    event = models.Event(
        organizer_id=organizer.id,
        name=payload.name,
        start_date=payload.start_date,
        end_date=payload.end_date,
        submission_code=models.generate_submission_code(),
    )
    # extremely unlikely, but guard against a code collision
    while db.query(models.Event).filter(models.Event.submission_code == event.submission_code).first():
        event.submission_code = models.generate_submission_code()

    db.add(event)
    db.commit()
    db.refresh(event)

    out = schemas.EventOut.model_validate(event)
    out.project_count = 0
    return out


@router.get("", response_model=List[schemas.EventOut])
def list_my_events(
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
):
    """Lists only events owned by the logged-in organizer -- this is the
    isolation boundary: organizer A never sees organizer B's events."""
    events = db.query(models.Event).filter(models.Event.organizer_id == organizer.id).all()
    results = []
    for e in events:
        out = schemas.EventOut.model_validate(e)
        out.project_count = len(e.projects)
        results.append(out)
    return results


@router.get("/{code}", response_model=schemas.EventPublicOut)
def get_event_public(code: str, db: Session = Depends(get_db)):
    """
    Public, unauthenticated lookup used by the /submit/{code} page to
    show teams which event they're submitting to. Exposes only the
    event name/status/organizer name -- nothing sensitive.
    """
    event = db.query(models.Event).filter(models.Event.submission_code == code).first()
    if event is None:
        raise HTTPException(status_code=404, detail="No event found for this submission link")
    return schemas.EventPublicOut(
        name=event.name,
        status=event.status.value,
        organizer_name=event.organizer.name,
        start_date=event.start_date,
        end_date=event.end_date,
    )


@router.post("/{code}/register", response_model=schemas.TeamOut, status_code=201)
def register_team(
    code: str,
    payload: schemas.TeamRegisterRequest,
    db: Session = Depends(get_db),
):
    """
    PUBLIC, unauthenticated team pre-registration -- this is what
    /register/{code} on the frontend posts to. Distinct from project
    submission (/submit/{code}): this just reserves a team name/roster
    ahead of time and hands back a team_id. The team can submit their
    project later via /submit using the SAME team name -- submit_project
    looks up this exact row by (event_id, name) instead of creating a
    duplicate (see routers/projects.py).
    """
    event = db.query(models.Event).filter(models.Event.submission_code == code).first()
    if event is None:
        raise HTTPException(status_code=404, detail="No event found for this registration link")
    if event.status == models.EventStatus.closed:
        raise HTTPException(status_code=403, detail="This event is closed to new registrations")

    existing = (
        db.query(models.Team)
        .filter(models.Team.event_id == event.id, models.Team.name == payload.name)
        .first()
    )
    if existing is not None:
        raise HTTPException(status_code=409, detail="A team with this name is already registered for this event")

    team = models.Team(
        event_id=event.id,
        name=payload.name,
        leader_name=payload.leader_name,
        email=payload.email,
        phone=payload.phone,
        college=payload.college,
        members=payload.members,
        status="registered",
    )
    db.add(team)
    db.commit()
    db.refresh(team)

    member_count = len([m for m in (team.members or "").split(",") if m.strip()]) or 1
    return schemas.TeamOut(
        id=team.id,
        team_id=team.id,
        name=team.name,
        leader_name=team.leader_name,
        email=team.email,
        phone=team.phone,
        college=team.college,
        members=team.members,
        member_count=member_count,
        status=team.status,
        created_at=team.created_at,
    )


@router.delete("/{code}")
def delete_event(event: models.Event = Depends(get_owned_event), db: Session = Depends(get_db)):
    """Deletes an event (and cascades to its teams/projects). Ownership
    is enforced by get_owned_event -- 403s if you don't own it."""
    db.delete(event)
    db.commit()
    return {"deleted": True}