"""
seed_data.py
============
Run this before your demo to populate the dashboard with realistic-looking
mock teams/projects, so judges never see an empty screen.

What it creates:
- ONE demo organizer account (email/password printed at the end)
- ONE demo event owned by that organizer, with a fixed submission_code
  ("DEMO2026") so you can always find it again
- ~18 fake teams/projects inside that event, through the SAME models
  real submissions use (is_demo=True on the event is what marks them,
  nothing about the rows themselves is fake)
- 2 intentional near-duplicate description pairs so the plagiarism-flag
  feature has something to catch live in front of judges
- AI-scores every seeded project (falls back to randomized-but-plausible
  scores if no GROQ_API_KEY/ANTHROPIC_API_KEY is set, so the demo still
  works without a key)

This never touches real organizers' events -- it only ever creates or
resets the ONE demo organizer + demo event.

Usage:
    python seed_data.py            # add demo data (safe to re-run)
    python seed_data.py --reset    # wipe the demo event's data first
"""
import sys
import random
import datetime

sys.path.insert(0, ".")

from app.database import SessionLocal, engine, Base
from app import models
from app.config import settings
from app.security import hash_password
from app.plagiarism import check_plagiarism

Base.metadata.create_all(bind=engine)

random.seed(42)  # reproducible demo data run-to-run

DEMO_EVENT_CODE = "DEMO2026"

DEMO_TEAMS = [
    {
        "team": "Byte Force", "members": "Aarav, Isha, Rohan", "leader": "Aarav",
        "title": "FinGuard AI", "tagline": "Real-time fraud detection for UPI payments",
        "track": "Fintech", "tech_stack": "FastAPI, XGBoost, React",
        "description": (
            "FinGuard AI monitors UPI transaction streams in real time and flags "
            "anomalous payment patterns using a lightweight gradient-boosted model "
            "trained on synthetic fraud data. It exposes a dashboard for banks to "
            "review flagged transactions, approve or reject them, and retrain the "
            "model on corrected labels."
        ),
        "github": "https://github.com/example/finguard-ai",
    },
    {
        "team": "Nightowls", "members": "Priya, Karan", "leader": "Priya",
        "title": "EcoTrack", "tagline": "Carbon footprint tracking from your bank statements",
        "track": "Climate", "tech_stack": "Next.js, Python ETL",
        "description": (
            "EcoTrack parses uploaded bank/credit-card statements, categorizes "
            "purchases, and estimates the carbon footprint of each transaction using "
            "an open emissions-factor dataset. Users get a monthly footprint score, "
            "personalized reduction tips, and can compare themselves anonymously "
            "against similar households."
        ),
        "github": "https://github.com/example/ecotrack",
    },
    {
        "team": "Quantum Leap", "members": "Dev, Sana, Yash, Meera", "leader": "Dev",
        "title": "MedAssist", "tagline": "AI triage assistant for rural health clinics",
        "track": "Healthcare", "tech_stack": "React Native, SQLite",
        "description": (
            "MedAssist is a low-bandwidth chatbot for rural clinic frontdesk staff. "
            "It asks patients structured symptom questions in the local language, "
            "produces a triage priority score, and drafts a summary note for the "
            "attending doctor. Designed to work offline-first on cheap Android "
            "devices with periodic sync."
        ),
        "github": "https://github.com/example/medassist",
    },
    {
        "team": "Code Crusaders", "members": "Ananya, Vivek", "leader": "Ananya",
        "title": "StudyBuddy", "tagline": "Turns lecture recordings into spaced-repetition flashcards",
        "track": "EdTech", "tech_stack": "Whisper, Flask",
        "description": (
            "StudyBuddy transcribes uploaded lecture audio, extracts key concepts "
            "and definitions, and auto-generates spaced-repetition flashcards that "
            "sync to a mobile app. Students can edit cards, track retention over "
            "time, and share decks with classmates."
        ),
        "github": "https://github.com/example/studybuddy",
    },
    {
        "team": "Pixel Pioneers", "members": "Riya, Aditya, Neha", "leader": "Riya",
        "title": "FarmSense", "tagline": "Soil-health monitoring for smallholder farmers",
        "track": "AgriTech", "tech_stack": "LoRa, React Native",
        "description": (
            "FarmSense pairs a low-cost soil-moisture/NPK sensor kit with a mobile "
            "app that gives smallholder farmers plain-language irrigation and "
            "fertilizer recommendations. Data is logged over LoRa to a hub, synced "
            "to the cloud, and shown as simple trend charts even with intermittent "
            "connectivity."
        ),
        "github": "https://github.com/example/farmsense",
    },
    {
        "team": "Stack Overflowers", "members": "Ishaan, Tara", "leader": "Ishaan",
        "title": "CivicVoice", "tagline": "Crowdsourced pothole & civic-issue reporting",
        "track": "Civic Tech", "tech_stack": "Flutter, PostGIS",
        "description": (
            "CivicVoice lets residents photograph and geotag civic issues like "
            "potholes or broken streetlights, automatically routes reports to the "
            "correct municipal department based on location, and shows a public map "
            "of open vs resolved issues to keep local government accountable."
        ),
        "github": "https://github.com/example/civicvoice",
    },
    {
        "team": "Binary Beasts", "members": "Om, Simran, Arjun", "leader": "Om",
        "title": "SkillSwap", "tagline": "Peer-to-peer micro-learning marketplace",
        "track": "EdTech", "tech_stack": "Node.js, WebRTC",
        "description": (
            "SkillSwap matches people who want to learn a skill with nearby peers "
            "who can teach it, using a credit system instead of money -- teach one "
            "hour, learn one hour. Includes scheduling, video-call integration, and "
            "a trust/rating system to keep the marketplace safe."
        ),
        "github": "https://github.com/example/skillswap",
    },
    {
        "team": "Ctrl Alt Elite", "members": "Kabir, Diya", "leader": "Kabir",
        "title": "ShelfSense", "tagline": "Computer-vision inventory tracking for kirana stores",
        "track": "Retail Tech", "tech_stack": "YOLOv8, Django",
        "description": (
            "ShelfSense uses a phone camera to scan store shelves, detects which "
            "products are running low using a lightweight object-detection model, "
            "and auto-generates a reorder list for the shop owner. Designed for "
            "small kirana stores that can't afford enterprise inventory software."
        ),
        "github": "https://github.com/example/shelfsense",
    },
    {
        "team": "Data Dragons", "members": "Rhea, Aryan, Kavya", "leader": "Rhea",
        "title": "MoodMap", "tagline": "Anonymous campus mental-health pulse tracker",
        "track": "Healthcare", "tech_stack": "Vue, PostgreSQL",
        "description": (
            "MoodMap lets students anonymously log their mood daily via a quick "
            "check-in, and gives college counseling centers an aggregated, "
            "privacy-preserving view of campus-wide mental health trends so they "
            "can act early -- e.g. before exam season spikes in stress."
        ),
        "github": "https://github.com/example/moodmap",
    },
    {
        "team": "Async Avengers", "members": "Vihaan, Pooja", "leader": "Vihaan",
        "title": "RouteSaver", "tagline": "AI-optimized delivery routing for local couriers",
        "track": "Logistics", "tech_stack": "Python, genetic algorithms",
        "description": (
            "RouteSaver takes a courier's list of delivery stops and computes a "
            "near-optimal route using a genetic algorithm, accounting for live "
            "traffic and delivery time windows. Small delivery businesses save fuel "
            "and time without needing enterprise fleet-management software."
        ),
        "github": "https://github.com/example/routesaver",
    },
    {
        "team": "Silicon Sirens", "members": "Anika, Reyansh, Ira", "leader": "Anika",
        "title": "InternMatch", "tagline": "Bias-aware resume-to-internship matching",
        "track": "HR Tech", "tech_stack": "sentence-transformers, FastAPI",
        "description": (
            "InternMatch matches student resumes to internship postings using "
            "skills-based embeddings rather than keyword matching, and includes a "
            "bias-audit layer that flags when a matching model appears to "
            "systematically disadvantage any demographic group."
        ),
        "github": "https://github.com/example/internmatch",
    },
    {
        "team": "Kernel Panic", "members": "Advait, Myra", "leader": "Advait",
        "title": "GridGuard", "tagline": "Predictive maintenance for local power transformers",
        "track": "Energy", "tech_stack": "InfluxDB, Prophet",
        "description": (
            "GridGuard ingests sensor readings (temperature, load, vibration) from "
            "local power transformers and predicts failure risk days in advance "
            "using a simple time-series anomaly model, helping utilities schedule "
            "maintenance before an outage rather than reacting after one."
        ),
        "github": "https://github.com/example/gridguard",
    },
    # --- Intentional near-duplicate pair #1 (to trigger plagiarism demo) ---
    {
        "team": "Team Vortex", "members": "Nitya, Kabir", "leader": "Nitya",
        "title": "FinGuard Pro", "tagline": "Real-time fraud detection for digital payments",
        "track": "Fintech", "tech_stack": "FastAPI, React",
        "description": (
            "FinGuard Pro monitors payment transaction streams in real time and "
            "flags anomalous patterns using a lightweight gradient-boosted model "
            "trained on synthetic fraud data. It exposes a dashboard for banks to "
            "review flagged transactions, approve or reject them, and retrain the "
            "model on corrected labels."
        ),
        "github": "https://github.com/example/finguard-pro",
    },
    # --- Intentional near-duplicate pair #2 ---
    {
        "team": "Logic Lords", "members": "Zara, Yuvraj", "leader": "Zara",
        "title": "GreenTrack", "tagline": "Carbon footprint estimation from bank statements",
        "track": "Climate", "tech_stack": "Next.js, Python",
        "description": (
            "GreenTrack parses uploaded bank statements, categorizes purchases, and "
            "estimates the carbon footprint of each transaction using an open "
            "emissions-factor dataset. Users get a monthly footprint score and "
            "personalized tips to reduce it, plus anonymous comparison with similar "
            "households."
        ),
        "github": "https://github.com/example/greentrack",
    },
    {
        "team": "Hex Hunters", "members": "Aarohi, Dhruv, Naina", "leader": "Aarohi",
        "title": "VoiceGov", "tagline": "Voice-based government scheme discovery for rural users",
        "track": "Civic Tech", "tech_stack": "Twilio, Rasa",
        "description": (
            "VoiceGov is an IVR + WhatsApp bot that lets rural users in low-literacy "
            "areas ask, in their own language, what government welfare schemes "
            "they're eligible for, and walks them through the application process "
            "step by step over voice notes."
        ),
        "github": "https://github.com/example/voicegov",
    },
    {
        "team": "Recursive Rebels", "members": "Veer, Anaya", "leader": "Veer",
        "title": "SafeRoute", "tagline": "Crowdsourced safety-aware walking directions",
        "track": "Civic Tech", "tech_stack": "Mapbox, Node.js",
        "description": (
            "SafeRoute layers crowdsourced safety ratings on top of standard "
            "walking-direction APIs, letting users (especially women walking alone "
            "at night) choose the safest route rather than just the fastest one, "
            "based on lighting, foot traffic, and past incident reports."
        ),
        "github": "https://github.com/example/saferoute",
    },
    {
        "team": "The Null Pointers", "members": "Ishita, Kiaan", "leader": "Ishita",
        "title": "ResumeRadar", "tagline": "ATS-readability checker with actionable rewrites",
        "track": "HR Tech", "tech_stack": "Distilled LLM, FastAPI",
        "description": (
            "ResumeRadar scores a resume against a target job description for ATS "
            "readability, then suggests specific line-level rewrites -- not generic "
            "advice -- to close the gap, using a fine-tuned small language model."
        ),
        "github": "https://github.com/example/resumeradar",
    },
    {
        "team": "Overclocked", "members": "Rudra, Saanvi, Kiara", "leader": "Rudra",
        "title": "WaterWatch", "tagline": "Leak detection for municipal water pipelines",
        "track": "Infrastructure", "tech_stack": "Acoustic sensors, edge ML",
        "description": (
            "WaterWatch uses cheap acoustic sensors clipped onto municipal water "
            "pipes to detect the distinctive sound signature of leaks, localizes "
            "the leak position via time-difference-of-arrival between sensors, and "
            "alerts the water utility before it becomes a major loss."
        ),
        "github": "https://github.com/example/waterwatch",
    },
]


def get_or_create_demo_organizer(db):
    existing = db.query(models.Organizer).filter(models.Organizer.is_demo == True).first()  # noqa: E712
    if existing:
        return existing
    organizer = models.Organizer(
        name="Demo Organizer",
        email=settings.DEMO_ORGANIZER_EMAIL,
        hashed_password=hash_password(settings.DEMO_ORGANIZER_PASSWORD),
        is_demo=True,
    )
    db.add(organizer)
    db.commit()
    db.refresh(organizer)
    return organizer


def get_or_create_demo_event(db, organizer):
    existing = db.query(models.Event).filter(models.Event.submission_code == DEMO_EVENT_CODE).first()
    if existing:
        return existing
    event = models.Event(
        organizer_id=organizer.id,
        name="HackJudge Demo Hackathon 2026",
        submission_code=DEMO_EVENT_CODE,
        is_demo=True,
        status=models.EventStatus.active,
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


def fallback_random_scores():
    """Used only if no AI key is set, so the demo dashboard still shows
    a populated, sorted leaderboard."""
    innovation = round(random.uniform(4, 9.5), 1)
    technical = round(random.uniform(4, 9.5), 1)
    impact = round(random.uniform(4, 9.5), 1)
    presentation = round(random.uniform(4, 9.5), 1)
    return innovation, technical, impact, presentation


def reset_demo_event(db, event):
    teams = db.query(models.Team).filter(models.Team.event_id == event.id).all()
    print(f"Resetting {len(teams)} existing demo teams...")
    for t in teams:
        db.delete(t)
    db.commit()


def main():
    reset = "--reset" in sys.argv
    db = SessionLocal()

    try:
        organizer = get_or_create_demo_organizer(db)
        event = get_or_create_demo_event(db, organizer)

        if reset:
            reset_demo_event(db, event)

        print(f"Seeding {len(DEMO_TEAMS)} demo teams/projects into event '{event.name}' "
              f"(code: {event.submission_code})...")

        active_key = settings.ANTHROPIC_API_KEY if settings.AI_PROVIDER == "anthropic" else settings.GROQ_API_KEY
        use_live_ai = bool(active_key)
        if not use_live_ai:
            key_name = "ANTHROPIC_API_KEY" if settings.AI_PROVIDER == "anthropic" else "GROQ_API_KEY"
            print(f"NOTE: {key_name} not set -- using randomized fallback scores instead of "
                  "live AI evaluation. Get a free Groq key at https://console.groq.com/keys")

        created_projects = []
        for entry in DEMO_TEAMS:
            team = (
                db.query(models.Team)
                .filter(models.Team.event_id == event.id, models.Team.name == entry["team"])
                .first()
            )
            if team is None:
                team = models.Team(
                    event_id=event.id, name=entry["team"], leader_name=entry["leader"],
                    members=entry["members"],
                )
                db.add(team)
                db.commit()
                db.refresh(team)

            project = models.Project(
                event_id=event.id,
                team_id=team.id,
                title=entry["title"],
                tagline=entry["tagline"],
                description=entry["description"],
                github_url=entry["github"],
                tech_stack=entry["tech_stack"],
                track=entry["track"],
            )
            db.add(project)
            db.commit()
            db.refresh(project)
            created_projects.append(project)

        from app.ai_evaluation import evaluate_project

        for project in created_projects:
            evaluation_done = False
            if use_live_ai:
                print(f"  Scoring '{project.title}'...")
                evaluate_project(db, project)
                db.refresh(project)
                # evaluate_project fails soft internally (marks status=failed
                # on any exception) rather than raising -- so check the
                # actual result here and fall back per-project if it didn't
                # come back "done". This is what keeps a flaky connection or
                # a momentary rate limit from leaving a demo project scoreless
                # right before judges look at it.
                if project.evaluation and project.evaluation.status == models.EvaluationStatus.done:
                    evaluation_done = True
                else:
                    reason = project.evaluation.error_message if project.evaluation else "unknown error"
                    print(f"    Live scoring failed ({reason}) -- using fallback scores instead.")

            if not evaluation_done:
                innovation, technical, impact, presentation = fallback_random_scores()
                existing = db.query(models.Evaluation).filter(models.Evaluation.project_id == project.id).first()
                if existing:
                    db.delete(existing)
                    db.commit()
                evaluation = models.Evaluation(
                    project_id=project.id,
                    status=models.EvaluationStatus.done,
                    innovation_score=innovation,
                    technical_score=technical,
                    impact_score=impact,
                    presentation_score=presentation,
                    total_score=round(innovation + technical + impact + presentation, 2),
                    summary=f"{project.title} is a demo submission for the '{project.track}' track.",
                    strengths="Clear problem framing\nReasonable technical scope",
                    weaknesses="Needs more detail on validation/testing",
                    suggestions="Add a short demo video\nInclude test coverage numbers",
                    scored_at=datetime.datetime.utcnow(),
                )
                db.add(evaluation)
                db.commit()

        print("Running plagiarism checks within the demo event "
              "(will flag the two intentional near-duplicate pairs)...")
        for project in created_projects:
            check_plagiarism(db, project)

        print("\nDone.")
        print(f"Seeded {len(created_projects)} projects across {len(DEMO_TEAMS)} teams.")
        print("\nDemo organizer login:")
        print(f"  email:    {organizer.email}")
        print(f"  password: {settings.DEMO_ORGANIZER_PASSWORD}")
        print(f"\nDemo event submission link:  /submit/{event.submission_code}")
        print("\nStart the API with:  uvicorn app.main:app --reload")
        print("Then: POST /api/organizer/login -> use the access_token as")
        print(f"'Authorization: Bearer <token>' to call GET /api/events/{event.submission_code}/leaderboard")

    finally:
        db.close()


if __name__ == "__main__":
    main()