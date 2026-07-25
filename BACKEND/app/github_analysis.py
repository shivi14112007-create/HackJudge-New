"""
GitHub repo verification + stats.

Given a project's github_url, this:
  1. Confirms the repo actually exists and is public
  2. Pulls commit count, contributor count, primary language, first/last
     commit timestamps, and whether a README exists
  3. Builds a sorted file-tree fingerprint used as a second, code-level
     plagiarism signal (see plagiarism.py's check_code_structure)

Fails soft everywhere: a bad URL, a private repo, a rate-limited call, or
any network error results in exists=False + a clear error_message, never
an exception that blocks the submission pipeline.
"""
import re
import datetime
import logging

import requests
from sqlalchemy.orm import Session

from .config import settings
from .models import Project, RepoAnalysis

logger = logging.getLogger("hackjudge.github_analysis")

GITHUB_API = "https://api.github.com"
_REPO_URL_RE = re.compile(r"github\.com/([^/\s]+)/([^/\s#?]+)")


def _headers() -> dict:
    headers = {"Accept": "application/vnd.github+json"}
    if settings.GITHUB_TOKEN:
        headers["Authorization"] = f"Bearer {settings.GITHUB_TOKEN}"
    return headers


def _parse_owner_repo(github_url: str) -> tuple[str, str] | None:
    if not github_url:
        return None
    match = _REPO_URL_RE.search(github_url)
    if not match:
        return None
    owner, repo = match.group(1), match.group(2)
    repo = repo.removesuffix(".git")
    return owner, repo


def _get_or_create(db: Session, project: Project) -> RepoAnalysis:
    analysis = project.repo_analysis
    if analysis is None:
        analysis = RepoAnalysis(project_id=project.id)
        db.add(analysis)
    return analysis


def analyze_repo(db: Session, project: Project) -> RepoAnalysis:
    """Runs the full check and persists it. Safe to call repeatedly
    (e.g. from a rescore action) -- it just overwrites the prior result."""
    analysis = _get_or_create(db, project)
    analysis.checked_at = datetime.datetime.utcnow()

    parsed = _parse_owner_repo(project.github_url or "")
    if parsed is None:
        analysis.exists = False
        analysis.error_message = (
            "No valid GitHub repo URL found (expected something like "
            "https://github.com/owner/repo)."
        )
        db.commit()
        db.refresh(analysis)
        return analysis

    owner, repo = parsed

    try:
        repo_resp = requests.get(f"{GITHUB_API}/repos/{owner}/{repo}", headers=_headers(), timeout=15)

        if repo_resp.status_code == 404:
            analysis.exists = False
            analysis.error_message = f"Repo {owner}/{repo} not found (private or doesn't exist)."
            db.commit()
            db.refresh(analysis)
            return analysis

        if repo_resp.status_code == 403 and "rate limit" in repo_resp.text.lower():
            analysis.exists = False
            analysis.error_message = (
                "GitHub API rate limit hit. Set GITHUB_TOKEN in .env to raise the "
                "limit from 60/hour to 5000/hour. Get one at "
                "https://github.com/settings/tokens"
            )
            db.commit()
            db.refresh(analysis)
            return analysis

        repo_resp.raise_for_status()
        repo_data = repo_resp.json()

        analysis.exists = True
        analysis.is_public = not repo_data.get("private", False)
        analysis.stars = repo_data.get("stargazers_count")
        analysis.forks = repo_data.get("forks_count")
        analysis.primary_language = repo_data.get("language")
        default_branch = repo_data.get("default_branch", "main")

        # --- commits: count via pagination metadata + first/last timestamps ---
        commits_resp = requests.get(
            f"{GITHUB_API}/repos/{owner}/{repo}/commits",
            headers=_headers(), params={"per_page": 1}, timeout=15,
        )
        if commits_resp.ok:
            analysis.commit_count = _count_from_link_header(commits_resp) or len(commits_resp.json())
            recent_commits = commits_resp.json()
            if recent_commits:
                analysis.last_commit_at = _parse_gh_date(recent_commits[0]["commit"]["committer"]["date"])

        first_commit_resp = requests.get(
            f"{GITHUB_API}/repos/{owner}/{repo}/commits",
            headers=_headers(), params={"per_page": 1, "until": "2100-01-01T00:00:00Z"}, timeout=15,
        )
        # Cheap way to get the FIRST commit: ask for the last page.
        last_page = _last_page_from_link_header(first_commit_resp)
        if last_page and last_page > 1:
            oldest_resp = requests.get(
                f"{GITHUB_API}/repos/{owner}/{repo}/commits",
                headers=_headers(), params={"per_page": 1, "page": last_page}, timeout=15,
            )
            if oldest_resp.ok and oldest_resp.json():
                analysis.first_commit_at = _parse_gh_date(oldest_resp.json()[0]["commit"]["committer"]["date"])
        elif first_commit_resp.ok and first_commit_resp.json():
            analysis.first_commit_at = analysis.last_commit_at

        # --- contributors ---
        contrib_resp = requests.get(
            f"{GITHUB_API}/repos/{owner}/{repo}/contributors",
            headers=_headers(), params={"per_page": 100, "anon": "true"}, timeout=15,
        )
        if contrib_resp.ok:
            analysis.contributor_count = len(contrib_resp.json())

        # --- README presence ---
        readme_resp = requests.get(f"{GITHUB_API}/repos/{owner}/{repo}/readme", headers=_headers(), timeout=15)
        analysis.readme_present = readme_resp.status_code == 200

        # --- file tree fingerprint, for code-structure plagiarism check ---
        tree_resp = requests.get(
            f"{GITHUB_API}/repos/{owner}/{repo}/git/trees/{default_branch}",
            headers=_headers(), params={"recursive": "true"}, timeout=15,
        )
        if tree_resp.ok:
            paths = sorted(item["path"] for item in tree_resp.json().get("tree", []) if item["type"] == "blob")
            analysis.file_tree_hash = "\n".join(paths[:500])  # cap to keep the row small

        analysis.error_message = None

    except requests.RequestException as exc:
        logger.exception("GitHub analysis failed for %s/%s", owner, repo)
        analysis.exists = False
        analysis.error_message = f"Network error reaching GitHub API: {exc}"

    db.commit()
    db.refresh(analysis)
    return analysis


def _parse_gh_date(date_str: str) -> datetime.datetime:
    return datetime.datetime.strptime(date_str, "%Y-%m-%dT%H:%M:%SZ")


def _count_from_link_header(resp: requests.Response) -> int | None:
    """When per_page=1, the Link header's 'last' page number equals the
    total commit count -- a cheap way to get a count without paginating
    through everything."""
    return _last_page_from_link_header(resp)


def _last_page_from_link_header(resp: requests.Response) -> int | None:
    link = resp.headers.get("Link", "")
    match = re.search(r'page=(\d+)>; rel="last"', link)
    return int(match.group(1)) if match else None


def repo_summary_for_prompt(analysis: RepoAnalysis | None) -> str:
    """Short plain-text block to splice into the AI scoring prompt."""
    if analysis is None or not analysis.exists:
        reason = analysis.error_message if analysis else "not yet checked"
        return f"GitHub repo could not be verified ({reason})."

    age = ""
    if analysis.first_commit_at and analysis.last_commit_at:
        span = analysis.last_commit_at - analysis.first_commit_at
        age = f", developed over {span.days} day(s)"

    return (
        f"Repo verified: {analysis.commit_count or 'unknown'} commits, "
        f"{analysis.contributor_count or 'unknown'} contributor(s){age}, "
        f"primary language {analysis.primary_language or 'unknown'}, "
        f"README {'present' if analysis.readme_present else 'missing'}."
    )