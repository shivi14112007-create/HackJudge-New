"""Pydantic (request/response) schemas -- kept separate from ORM models
so the API contract doesn't accidentally leak internal DB fields."""
import datetime
from typing import Optional, List
from pydantic import BaseModel, EmailStr, Field, ConfigDict, field_validator


# ---------- Organizer auth ----------

class OrganizerRegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)


class OrganizerLoginRequest(BaseModel):
    email: EmailStr
    password: str


class OrganizerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    email: str
    is_demo: bool


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    organizer: OrganizerOut


class OrganizerUpdateRequest(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=80)
    email: Optional[EmailStr] = None


class PasswordChangeRequest(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8, max_length=128)



# ---------- Events ----------

class EventCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    start_date: Optional[datetime.datetime] = None
    end_date: Optional[datetime.datetime] = None


class EventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    submission_code: str
    status: str
    is_demo: bool
    created_at: datetime.datetime
    project_count: int = 0


class EventPublicOut(BaseModel):
    """What an unauthenticated team sees on the public /submit/{code} page,
    and what the dashboard's public lookup call uses to show event dates."""
    name: str
    status: str
    organizer_name: str
    start_date: Optional[datetime.datetime] = None
    end_date: Optional[datetime.datetime] = None


# ---------- Submission (incoming) ----------

class ProjectSubmitRequest(BaseModel):
    team_name: str = Field(..., min_length=2, max_length=80)
    leader_name: Optional[str] = None
    team_email: Optional[EmailStr] = None
    members: Optional[str] = Field(None, description="Comma-separated member names")

    title: str = Field(..., min_length=2, max_length=120)
    tagline: Optional[str] = Field(None, max_length=160)
    problem_statement: Optional[str] = None
    description: str = Field(..., min_length=20)
    github_url: Optional[str] = None
    demo_url: Optional[str] = None
    tech_stack: Optional[str] = None
    track: Optional[str] = None


# ---------- Evaluation (outgoing) ----------

class EvaluationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    status: str
    innovation_score: Optional[float] = None
    technical_score: Optional[float] = None
    impact_score: Optional[float] = None
    presentation_score: Optional[float] = None
    total_score: Optional[float] = None
    summary: Optional[str] = None
    strengths: Optional[List[str]] = None
    weaknesses: Optional[List[str]] = None
    suggestions: Optional[List[str]] = None
    error_message: Optional[str] = None
    scored_at: Optional[datetime.datetime] = None

    @field_validator("strengths", "weaknesses", "suggestions", mode="before")
    @classmethod
    def _split_newline_text(cls, value):
        """DB stores these as newline-joined text (see ai_evaluation.py);
        the frontend renders them as bullet lists, so split back into a
        list here. Already-a-list input (e.g. from tests) passes through
        unchanged."""
        if value is None:
            return None
        if isinstance(value, list):
            return value
        return [line for line in str(value).split("\n") if line.strip()]


class PlagiarismFlagOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    similar_to_id: int
    similarity_score: float
    reason: Optional[str] = None
    source: str = "description"


class RepoAnalysisOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    exists: bool
    is_public: Optional[bool] = None
    stars: Optional[int] = None
    forks: Optional[int] = None
    commit_count: Optional[int] = None
    contributor_count: Optional[int] = None
    primary_language: Optional[str] = None
    first_commit_at: Optional[datetime.datetime] = None
    last_commit_at: Optional[datetime.datetime] = None
    readme_present: Optional[bool] = None
    error_message: Optional[str] = None
    checked_at: Optional[datetime.datetime] = None


# ---------- Project (outgoing) ----------

class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    team_id: int
    team_name: str
    title: str
    tagline: Optional[str] = None
    problem_statement: Optional[str] = None
    description: str
    github_url: Optional[str] = None
    demo_url: Optional[str] = None
    tech_stack: Optional[str] = None
    track: Optional[str] = None
    created_at: datetime.datetime
    evaluation: Optional[EvaluationOut] = None
    repo_analysis: Optional[RepoAnalysisOut] = None
    plagiarism_flags: List[PlagiarismFlagOut] = []


class ProjectSubmitResponse(BaseModel):
    id: int
    message: str


class LeaderboardEntry(BaseModel):
    project_id: int
    team_name: str
    title: str
    total_score: Optional[float] = None
    status: str
    flagged: bool


class DashboardStats(BaseModel):
    total_submissions: int
    scored: int
    pending: int
    flagged: int
    average_score: Optional[float] = None


# ---------- Aggregate "my" views (across all of an organizer's events) ----------

class TeamRegisterRequest(BaseModel):
    """Public, unauthenticated team pre-registration -- POST /api/events/{code}/register.
    Distinct from project submission: this just reserves a team name/roster
    ahead of time. The team can submit a project later via /submit using
    the SAME team name, which looks up this row instead of creating a
    new one (see routers/projects.py's submit_project)."""
    name: str = Field(min_length=2, max_length=80)
    leader_name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    phone: str = Field(min_length=6, max_length=30)
    college: str = Field(min_length=2, max_length=120)
    members: Optional[str] = None


class TeamOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    team_id: int  # same as id -- frontend reads whichever name is handy
    name: str
    leader_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    college: Optional[str] = None
    members: Optional[str] = None
    member_count: int = 1
    status: str = "registered"
    created_at: datetime.datetime


class MyProjectOut(BaseModel):
    id: int
    project_id: int
    event_id: int
    event_name: str
    event_code: str
    team_name: str
    title: str
    tagline: Optional[str] = None
    track: Optional[str] = None
    total_score: Optional[float] = None
    innovation_score: Optional[float] = None
    technical_score: Optional[float] = None
    impact_score: Optional[float] = None
    presentation_score: Optional[float] = None
    status: str
    flagged: bool
    created_at: datetime.datetime


class ParticipantOut(BaseModel):
    id: int
    team_name: str
    leader_name: Optional[str] = None
    team_email: Optional[str] = None
    members: Optional[str] = None
    member_count: int
    project_title: str
    project_id: int
    event_name: str
    event_code: str
    created_at: datetime.datetime


class ScoreDistributionBucket(BaseModel):
    range: str
    count: int


class TrackBreakdownEntry(BaseModel):
    track: str
    count: int


class TechBreakdownEntry(BaseModel):
    tech: str
    count: int


class SubmissionsOverTimeEntry(BaseModel):
    date: str
    count: int


class TopProjectEntry(BaseModel):
    id: int
    title: str
    team_name: str
    total_score: Optional[float] = None


class AnalyticsOut(BaseModel):
    total_events: int
    active_events: int
    total_projects: int
    scored_projects: int
    pending_projects: int
    flagged_projects: int
    average_score: float
    highest_score: float = 0.0
    lowest_score: float = 0.0
    dimension_averages: dict
    score_distribution: List[ScoreDistributionBucket]
    track_breakdown: List[TrackBreakdownEntry]
    tech_breakdown: List[TechBreakdownEntry] = []
    submissions_over_time: List[SubmissionsOverTimeEntry]
    top_projects: List[TopProjectEntry]