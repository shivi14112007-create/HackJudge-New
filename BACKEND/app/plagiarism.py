"""
Lightweight plagiarism / duplicate-idea detection.

Uses TF-based cosine similarity over word shingles — no external ML
dependency needed, runs instantly, good enough to catch near-duplicate
or copy-pasted project descriptions for a hackathon-scale event
(tens to low hundreds of submissions). Swap in an embeddings-based
approach later if you need semantic (not just lexical) matching.
"""
import re
import math
from collections import Counter
from typing import List, Tuple

from sqlalchemy.orm import Session

from .models import Project, PlagiarismFlag
from .config import settings

_WORD_RE = re.compile(r"[a-z0-9]+")


def _tokenize(text: str) -> Counter:
    words = _WORD_RE.findall(text.lower())
    return Counter(words)


def _cosine_similarity(a: Counter, b: Counter) -> float:
    if not a or not b:
        return 0.0
    common = set(a) & set(b)
    dot = sum(a[w] * b[w] for w in common)
    norm_a = math.sqrt(sum(v * v for v in a.values()))
    norm_b = math.sqrt(sum(v * v for v in b.values()))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)


def check_plagiarism(db: Session, project: Project) -> List[PlagiarismFlag]:
    """
    Compares `project`'s description against every other project in the
    SAME EVENT (never across events -- see models.py docstring). Creates
    PlagiarismFlag rows (both directions) for any pair above the
    configured threshold. Returns the flags created for this project.
    """
    others = (
        db.query(Project)
        .filter(Project.id != project.id, Project.event_id == project.event_id)
        .all()
    )

    this_vec = _tokenize(project.description)
    new_flags: List[PlagiarismFlag] = []

    for other in others:
        other_vec = _tokenize(other.description)
        score = _cosine_similarity(this_vec, other_vec)

        if score >= settings.PLAGIARISM_THRESHOLD:
            reason = (
                f"Description text overlaps heavily with '{other.title}' "
                f"(similarity {score:.0%})."
            )
            flag = PlagiarismFlag(
                project_id=project.id,
                similar_to_id=other.id,
                similarity_score=round(score, 3),
                reason=reason,
                source="description",
            )
            db.add(flag)
            new_flags.append(flag)

            # Mirror the flag on the other project too, so it shows up
            # no matter which one the organizer is looking at.
            mirror = PlagiarismFlag(
                project_id=other.id,
                similar_to_id=project.id,
                similarity_score=round(score, 3),
                reason=(
                    f"Description text overlaps heavily with '{project.title}' "
                    f"(similarity {score:.0%})."
                ),
                source="description",
            )
            db.add(mirror)

    db.commit()
    for f in new_flags:
        db.refresh(f)
    return new_flags


def check_code_structure(db: Session, project: Project) -> List[PlagiarismFlag]:
    """
    Second, independent plagiarism signal: compares repo FILE TREES (not
    descriptions) between projects in the same event. Catches the case
    where a team reworded their description but the repo is a copy/fork
    of another team's code. Requires github_analysis.py to have already
    populated file_tree_hash for both projects -- silently does nothing
    if either project's repo wasn't verified.
    """
    if project.repo_analysis is None or not project.repo_analysis.file_tree_hash:
        return []

    this_files = set(project.repo_analysis.file_tree_hash.split("\n"))
    if not this_files:
        return []

    others = (
        db.query(Project)
        .filter(Project.id != project.id, Project.event_id == project.event_id)
        .all()
    )

    new_flags: List[PlagiarismFlag] = []
    for other in others:
        if other.repo_analysis is None or not other.repo_analysis.file_tree_hash:
            continue
        other_files = set(other.repo_analysis.file_tree_hash.split("\n"))
        if not other_files:
            continue

        overlap = len(this_files & other_files) / len(this_files | other_files)
        if overlap >= settings.PLAGIARISM_THRESHOLD:
            reason = (
                f"Repo file structure overlaps {overlap:.0%} with '{other.title}' "
                "-- possible copied/forked codebase."
            )
            flag = PlagiarismFlag(
                project_id=project.id, similar_to_id=other.id,
                similarity_score=round(overlap, 3), reason=reason,
                source="code_structure",
            )
            db.add(flag)
            new_flags.append(flag)

    db.commit()
    for f in new_flags:
        db.refresh(f)
    return new_flags