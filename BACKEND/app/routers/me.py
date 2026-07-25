"""
Aggregate "my stuff" views -- across ALL of the logged-in organizer's
events at once. These back the sidebar's Projects / Participants /
Analytics pages, which (unlike the per-event dashboard) show a single
combined view instead of requiring the organizer to pick one event first.

Isolation works the same way as everywhere else: every query is filtered
down to `models.Event.organizer_id == organizer.id` before anything else
touches it, so one organizer can never see another's teams or projects.
"""
from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload

from .. import models, schemas
from ..database import get_db
from ..auth import get_current_organizer

router = APIRouter(prefix="/api/me", tags=["me"])


def _owned_events(db: Session, organizer: models.Organizer) -> List[models.Event]:
    return (
        db.query(models.Event)
        .options(
            joinedload(models.Event.projects).joinedload(models.Project.team),
            joinedload(models.Event.projects).joinedload(models.Project.evaluation),
            joinedload(models.Event.projects).joinedload(models.Project.plagiarism_flags),
        )
        .filter(models.Event.organizer_id == organizer.id)
        .all()
    )


@router.get("/projects", response_model=List[schemas.MyProjectOut])
def my_projects(
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
):
    """Every project submitted across every event this organizer runs,
    newest-scored-first -- backs the sidebar's 'Projects' page."""
    rows: List[schemas.MyProjectOut] = []
    for event in _owned_events(db, organizer):
        for project in event.projects:
            rows.append(
                schemas.MyProjectOut(
                    id=project.id,
                    project_id=project.id,
                    event_id=event.id,
                    event_name=event.name,
                    event_code=event.submission_code,
                    team_name=project.team.name,
                    title=project.title,
                    tagline=project.tagline,
                    track=project.track,
                    total_score=project.evaluation.total_score if project.evaluation else None,
                    innovation_score=project.evaluation.innovation_score if project.evaluation else None,
                    technical_score=project.evaluation.technical_score if project.evaluation else None,
                    impact_score=project.evaluation.impact_score if project.evaluation else None,
                    presentation_score=project.evaluation.presentation_score if project.evaluation else None,
                    status=project.evaluation.status.value if project.evaluation else "pending",
                    flagged=len(project.plagiarism_flags) > 0,
                    created_at=project.created_at,
                )
            )
    rows.sort(key=lambda r: (r.total_score is None, -(r.total_score or 0)))
    return rows


@router.get("/participants", response_model=List[schemas.ParticipantOut])
def my_participants(
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
):
    """One row per submitted project's team, across every event --
    backs the sidebar's 'Participants' page. (Teams are per-event, so a
    team that submits to two events of the same organizer shows twice,
    once per event -- that mirrors how the two submissions are judged
    independently.)"""
    rows: List[schemas.ParticipantOut] = []
    for event in _owned_events(db, organizer):
        for project in event.projects:
            team = project.team
            member_count = (
                len([m for m in (team.members or "").split(",") if m.strip()]) or 1
            )
            rows.append(
                schemas.ParticipantOut(
                    id=project.id,
                    team_name=team.name,
                    leader_name=team.leader_name,
                    team_email=team.email,
                    members=team.members,
                    member_count=member_count,
                    project_title=project.title,
                    project_id=project.id,
                    event_name=event.name,
                    event_code=event.submission_code,
                    created_at=project.created_at,
                )
            )
    rows.sort(key=lambda r: r.team_name.lower())
    return rows


@router.get("/analytics", response_model=schemas.AnalyticsOut)
def my_analytics(
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
):
    """Cross-event analytics -- score distribution, per-dimension
    averages, track breakdown, submissions over time, top projects.
    Backs the sidebar's 'Analytics' page."""
    events = _owned_events(db, organizer)
    all_projects = [p for e in events for p in e.projects]
    scored = [
        p for p in all_projects
        if p.evaluation and p.evaluation.status == models.EvaluationStatus.done
    ]
    totals = [p.evaluation.total_score for p in scored if p.evaluation.total_score is not None]
    avg = round(sum(totals) / len(totals), 2) if totals else 0.0
    highest = round(max(totals), 2) if totals else 0.0
    lowest = round(min(totals), 2) if totals else 0.0

    dims = ["innovation_score", "technical_score", "impact_score", "presentation_score"]
    dimension_averages = {}
    for d in dims:
        vals = [getattr(p.evaluation, d) for p in scored if getattr(p.evaluation, d) is not None]
        dimension_averages[d] = round(sum(vals) / len(vals), 2) if vals else 0.0

    buckets = [0, 0, 0, 0, 0]  # 0-2, 2-4, 4-6, 6-8, 8-10
    for t in totals:
        idx = min(4, max(0, int(t // 2)))
        buckets[idx] += 1
    score_distribution = [
        {"range": "0-2", "count": buckets[0]},
        {"range": "2-4", "count": buckets[1]},
        {"range": "4-6", "count": buckets[2]},
        {"range": "6-8", "count": buckets[3]},
        {"range": "8-10", "count": buckets[4]},
    ]

    track_counts: dict[str, int] = {}
    for p in all_projects:
        t = (p.track or "").strip() or "Unspecified"
        track_counts[t] = track_counts.get(t, 0) + 1
    track_breakdown = [{"track": k, "count": v} for k, v in track_counts.items()]

    tech_counts: dict[str, int] = {}
    for p in all_projects:
        for tech in (p.tech_stack or "").split(","):
            tech = tech.strip()
            if tech:
                tech_counts[tech] = tech_counts.get(tech, 0) + 1
    tech_breakdown = sorted(
        [{"tech": k, "count": v} for k, v in tech_counts.items()],
        key=lambda x: -x["count"],
    )[:10]  # top 10, keeps the bar chart readable

    by_day: dict[str, int] = {}
    for p in all_projects:
        day = p.created_at.strftime("%Y-%m-%d")
        by_day[day] = by_day.get(day, 0) + 1
    submissions_over_time = [
        {"date": d, "count": c} for d, c in sorted(by_day.items())
    ]

    flagged = sum(1 for p in all_projects if p.plagiarism_flags)

    top = sorted(
        [p for p in all_projects if p.evaluation and p.evaluation.total_score is not None],
        key=lambda p: p.evaluation.total_score,
        reverse=True,
    )[:5]
    top_projects = [
        {"id": p.id, "title": p.title, "team_name": p.team.name, "total_score": p.evaluation.total_score}
        for p in top
    ]

    return schemas.AnalyticsOut(
        total_events=len(events),
        active_events=len([e for e in events if e.status == models.EventStatus.active]),
        total_projects=len(all_projects),
        scored_projects=len(scored),
        pending_projects=len(all_projects) - len(scored),
        flagged_projects=flagged,
        average_score=avg,
        highest_score=highest,
        lowest_score=lowest,
        dimension_averages=dimension_averages,
        score_distribution=score_distribution,
        track_breakdown=track_breakdown,
        tech_breakdown=tech_breakdown,
        submissions_over_time=submissions_over_time,
        top_projects=top_projects,
    )