"""
AI evaluation of hackathon submissions using the Claude API.

Scores each project 0-10 on four axes (innovation, technical depth,
impact, presentation quality) and produces a short human-readable
summary + strengths/weaknesses. Designed to fail soft: if the API key
is missing or the call errors out, the evaluation is marked `failed`
instead of crashing the request.
"""
import json
import datetime
import logging

from sqlalchemy.orm import Session

from .config import settings
from .models import Project, Evaluation, EvaluationStatus

logger = logging.getLogger("hackjudge.ai_evaluation")

SCORING_PROMPT = """You are a fair, experienced hackathon judge. Evaluate the project below \
and respond with ONLY a JSON object (no markdown fences, no preamble), matching this schema:

{{
  "innovation_score": <0-10 float>,
  "technical_score": <0-10 float>,
  "impact_score": <0-10 float>,
  "presentation_score": <0-10 float>,
  "summary": "<2-3 sentence neutral summary of what the project does>",
  "strengths": ["<short strength 1>", "<short strength 2>", ...],
  "weaknesses": ["<short weakness 1>", "<short weakness 2>", ...],
  "suggestions": ["<short actionable suggestion 1>", "<short actionable suggestion 2>", ...]
}}

Scoring guide:
- innovation_score: originality of the idea, novelty of approach
- technical_score: implementation depth, technical difficulty, quality signals in the repo/description
- impact_score: real-world usefulness, clarity of target problem and audience
- presentation_score: how clearly the submission communicates what was built

Be a strict but fair grader. Do not give every project a 9 or 10 — reserve high scores for \
genuinely exceptional submissions. Base your scores only on the information given below; do not \
assume unstated capabilities.

PROJECT TITLE: {title}
TRACK: {track}
TAGLINE: {tagline}
DESCRIPTION:
{description}

GITHUB: {github_url}
LIVE DEMO: {demo_url}
REPO STATS: {repo_summary}
"""


def _call_groq(prompt: str) -> str:
    """
    Groq's chat-completions API — OpenAI-compatible, and free (no credit
    card needed). Get a key at https://console.groq.com/keys
    """
    import requests

    response = requests.post(
        "https://api.groq.com/openai/v1/chat/completions",
        headers={
            "Authorization": f"Bearer {settings.GROQ_API_KEY}",
            "Content-Type": "application/json",
        },
        json={
            "model": settings.GROQ_MODEL,
            "messages": [{"role": "user", "content": prompt}],
            "max_tokens": 1024,
            "temperature": 0.3,
        },
        timeout=30,
    )
    response.raise_for_status()
    data = response.json()
    return data["choices"][0]["message"]["content"]


def _call_claude(prompt: str) -> str:
    """Thin wrapper around the Anthropic SDK (paid) — used only if
    AI_PROVIDER=anthropic is explicitly set."""
    import anthropic

    client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
    response = client.messages.create(
        model=settings.AI_MODEL,
        max_tokens=1024,
        messages=[{"role": "user", "content": prompt}],
    )
    parts = [block.text for block in response.content if block.type == "text"]
    return "".join(parts)


def _call_ai(prompt: str) -> str:
    """Routes to whichever provider is configured. Groq (free) by default."""
    if settings.AI_PROVIDER == "anthropic":
        return _call_claude(prompt)
    return _call_groq(prompt)


def _active_api_key() -> str:
    if settings.AI_PROVIDER == "anthropic":
        return settings.ANTHROPIC_API_KEY
    return settings.GROQ_API_KEY


def evaluate_project(db: Session, project: Project) -> Evaluation:
    """
    Runs AI scoring for a single project and persists the result.
    Safe to call synchronously from the request path for a hackathon-scale
    tool; swap for a background task/queue if submission volume grows.
    """
    evaluation = project.evaluation
    if evaluation is None:
        evaluation = Evaluation(project_id=project.id)
        db.add(evaluation)

    evaluation.status = EvaluationStatus.scoring
    db.commit()

    if not _active_api_key():
        key_name = "ANTHROPIC_API_KEY" if settings.AI_PROVIDER == "anthropic" else "GROQ_API_KEY"
        evaluation.status = EvaluationStatus.failed
        evaluation.error_message = (
            f"{key_name} is not set on the server. Get a free Groq key at "
            "https://console.groq.com/keys and set it as an environment variable."
        )
        db.commit()
        db.refresh(evaluation)
        return evaluation

    from .github_analysis import repo_summary_for_prompt

    prompt = SCORING_PROMPT.format(
        title=project.title,
        track=project.track or "General",
        tagline=project.tagline or "",
        description=project.description,
        github_url=project.github_url or "N/A",
        demo_url=project.demo_url or "N/A",
        repo_summary=repo_summary_for_prompt(project.repo_analysis),
    )

    try:
        raw = _call_ai(prompt)
        cleaned = raw.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
        data = json.loads(cleaned)

        innovation = float(data["innovation_score"])
        technical = float(data["technical_score"])
        impact = float(data["impact_score"])
        presentation = float(data["presentation_score"])

        evaluation.innovation_score = innovation
        evaluation.technical_score = technical
        evaluation.impact_score = impact
        evaluation.presentation_score = presentation
        evaluation.total_score = round(innovation + technical + impact + presentation, 2)
        evaluation.summary = data.get("summary", "")
        evaluation.strengths = "\n".join(data.get("strengths", []))
        evaluation.weaknesses = "\n".join(data.get("weaknesses", []))
        evaluation.suggestions = "\n".join(data.get("suggestions", []))
        evaluation.status = EvaluationStatus.done
        evaluation.error_message = None
        evaluation.scored_at = datetime.datetime.utcnow()

    except Exception as exc:  # noqa: BLE001 — deliberately broad: never crash the submit flow
        logger.exception("AI evaluation failed for project %s", project.id)
        evaluation.status = EvaluationStatus.failed
        evaluation.error_message = str(exc)

    db.commit()
    db.refresh(evaluation)
    return evaluation