from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database import engine, Base
from .routers import projects, organizer, events, dashboard, me

# Creates tables on startup if they don't exist yet (fine for SQLite /
# a hackathon-scale project; use Alembic migrations if this grows up).
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="HackJudge API",
    description="Multi-organizer hackathon platform: each organizer runs their own "
                 "event(s) with an isolated set of submissions, AI evaluation, and "
                 "plagiarism detection.",
    version="2.0.0",
)

# Wide-open CORS since the frontend will likely be a separate dev server /
# static host. Tighten allow_origins to your real frontend URL before you
# actually ship this beyond the hackathon.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(organizer.router)
app.include_router(events.router)
app.include_router(projects.router)
app.include_router(dashboard.router)
app.include_router(me.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok"}