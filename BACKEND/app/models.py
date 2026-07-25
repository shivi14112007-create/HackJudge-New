"""
ORM models — multi-organizer architecture.

Key design (per the recommended architecture):

    Organizer  --creates-->  Event (has unique submission_code)
                                  |
                                  v
                              Team / Project

Projects do NOT have an organizer_id. They belong to an Event, and the
Event belongs to an Organizer. This is what makes multi-organizer
isolation work cleanly: "show me my projects" is really "show me
projects for events I organize" -- one join, no chance of leaking
another organizer's data by mistake.
"""
import datetime
import enum
import secrets
import string

from sqlalchemy import (
    Column, Integer, String, Text, Float, Boolean, DateTime,
    ForeignKey, Enum, UniqueConstraint
)
from sqlalchemy.orm import relationship
from .database import Base


class EvaluationStatus(str, enum.Enum):
    pending = "pending"
    scoring = "scoring"
    done = "done"
    failed = "failed"


class EventStatus(str, enum.Enum):
    draft = "draft"
    active = "active"
    closed = "closed"


def generate_submission_code(length: int = 6) -> str:
    """Short, human-typeable code for the public submission link,
    e.g. hackjudge.com/submit/9XK7LQ"""
    alphabet = string.ascii_uppercase + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(length))


class Organizer(Base):
    """
    Any number of organizer accounts can exist. Each one only ever sees
    the events (and, through them, the projects) they created.
    """
    __tablename__ = "organizers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False, index=True)
    hashed_password = Column(String, nullable=False)
    is_demo = Column(Boolean, default=False)  # the ready-made demo organizer
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    events = relationship("Event", back_populates="organizer", cascade="all, delete-orphan")


class Event(Base):
    """
    One hackathon run by one organizer. The submission_code is what
    teams use in the public link -- /submit/{code} -- so teams never
    need to know or choose an organizer.
    """
    __tablename__ = "events"

    id = Column(Integer, primary_key=True, index=True)
    organizer_id = Column(Integer, ForeignKey("organizers.id"), nullable=False)

    name = Column(String, nullable=False)
    submission_code = Column(String, unique=True, nullable=False, index=True,
                              default=generate_submission_code)
    status = Column(Enum(EventStatus), default=EventStatus.active)
    start_date = Column(DateTime, nullable=True)
    end_date = Column(DateTime, nullable=True)

    is_demo = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    organizer = relationship("Organizer", back_populates="events")
    teams = relationship("Team", back_populates="event", cascade="all, delete-orphan")
    projects = relationship("Project", back_populates="event", cascade="all, delete-orphan")


class Team(Base):
    __tablename__ = "teams"
    __table_args__ = (UniqueConstraint("event_id", "name", name="uq_team_name_per_event"),)

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(Integer, ForeignKey("events.id"), nullable=False)

    name = Column(String, nullable=False)
    leader_name = Column(String, nullable=True)
    email = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    college = Column(String, nullable=True)
    members = Column(String, nullable=True)  # comma-separated names, kept simple
    status = Column(String, default="registered")  # registered -> submitted -> (optionally) disqualified

    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    event = relationship("Event", back_populates="teams")
    projects = relationship("Project", back_populates="team", cascade="all, delete-orphan")


class RepoAnalysis(Base):
    """
    GitHub repo verification + stats for one project. One-to-one with
    Project. Populated by app/github_analysis.py right after submission
    (and again on rescore). Designed to fail soft: a missing/invalid repo
    or a rate-limited API call marks exists=False with an error_message
    instead of blocking the submission.
    """
    __tablename__ = "repo_analyses"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), unique=True, nullable=False)

    exists = Column(Boolean, default=False)
    is_public = Column(Boolean, nullable=True)
    stars = Column(Integer, nullable=True)
    forks = Column(Integer, nullable=True)
    commit_count = Column(Integer, nullable=True)
    contributor_count = Column(Integer, nullable=True)
    primary_language = Column(String, nullable=True)
    first_commit_at = Column(DateTime, nullable=True)
    last_commit_at = Column(DateTime, nullable=True)
    readme_present = Column(Boolean, nullable=True)
    file_tree_hash = Column(Text, nullable=True)  # newline-joined sorted file paths, for code_structure plagiarism check

    error_message = Column(Text, nullable=True)
    checked_at = Column(DateTime, nullable=True)

    project = relationship("Project", back_populates="repo_analysis")


class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(Integer, ForeignKey("events.id"), nullable=False)
    team_id = Column(Integer, ForeignKey("teams.id"), nullable=False)

    title = Column(String, nullable=False)
    tagline = Column(String, nullable=True)
    problem_statement = Column(Text, nullable=True)
    description = Column(Text, nullable=False)
    github_url = Column(String, nullable=True)
    demo_url = Column(String, nullable=True)
    tech_stack = Column(String, nullable=True)
    track = Column(String, nullable=True)

    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    event = relationship("Event", back_populates="projects")
    team = relationship("Team", back_populates="projects")
    evaluation = relationship(
        "Evaluation", back_populates="project", uselist=False,
        cascade="all, delete-orphan"
    )
    repo_analysis = relationship(
        "RepoAnalysis", back_populates="project", uselist=False,
        cascade="all, delete-orphan"
    )
    plagiarism_flags = relationship(
        "PlagiarismFlag", back_populates="project",
        foreign_keys="PlagiarismFlag.project_id",
        cascade="all, delete-orphan"
    )


class Evaluation(Base):
    """AI-generated scoring for a project. One-to-one with Project."""
    __tablename__ = "evaluations"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), unique=True, nullable=False)

    status = Column(Enum(EvaluationStatus), default=EvaluationStatus.pending)

    innovation_score = Column(Float, nullable=True)
    technical_score = Column(Float, nullable=True)
    impact_score = Column(Float, nullable=True)
    presentation_score = Column(Float, nullable=True)
    total_score = Column(Float, nullable=True)

    summary = Column(Text, nullable=True)
    strengths = Column(Text, nullable=True)
    weaknesses = Column(Text, nullable=True)
    suggestions = Column(Text, nullable=True)

    error_message = Column(Text, nullable=True)
    scored_at = Column(DateTime, nullable=True)

    project = relationship("Project", back_populates="evaluation")


class PlagiarismFlag(Base):
    """
    Records suspected similarity between two projects IN THE SAME EVENT.
    Comparisons never cross event boundaries -- a fintech project in one
    hackathon shouldn't get flagged against an unrelated one in another.
    """
    __tablename__ = "plagiarism_flags"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    similar_to_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    similarity_score = Column(Float, nullable=False)  # 0-1
    reason = Column(Text, nullable=True)
    source = Column(String, default="description")  # "description" or "code_structure"
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    project = relationship("Project", back_populates="plagiarism_flags", foreign_keys=[project_id])