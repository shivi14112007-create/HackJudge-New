# HackJudge — Backend (multi-organizer)

FastAPI backend for a hackathon submission + AI-judging platform. Any number
of organizers can register; each one runs their own event(s) with a
completely isolated set of teams, projects, and scores.

## Architecture

```
Organizer  --creates-->  Event (has unique submission_code)
                              |
                              v
                        Team / Project
```

Projects belong to an **Event**, not directly to an organizer. An event
belongs to exactly one organizer. This is what makes isolation airtight:
"show me my projects" is really "show me projects for events I organize" —
one ownership check (`get_owned_event`), enforced on every protected route.
Organizer A can never see organizer B's data, even by guessing IDs.

- **No participant login.** Teams just visit `/submit/{event_code}` — a link
  or QR code the organizer shares — and submit. The event is resolved from
  the code in the URL, so the team never chooses or even sees an organizer.
- **AI scoring** runs automatically in the background right after submission.
- **Plagiarism detection** only ever compares projects *within the same
  event* — a fintech idea in one hackathon won't get flagged against an
  unrelated one in another.

## AI scoring — free, no credit card
Default provider is **Groq** (free):
1. https://console.groq.com/keys → sign in → "Create API Key"
2. `export GROQ_API_KEY=gsk_...`

(Set `AI_PROVIDER=anthropic` + `ANTHROPIC_API_KEY` if you'd rather use Claude — paid.)

## Quick start

```bash
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt

export GROQ_API_KEY=gsk_...             # free, see above
export SECRET_KEY=$(python -c "import secrets; print(secrets.token_hex(32))")   # sign login tokens

# 1. Seed a ready-made demo organizer + demo event + 18 mock projects
python seed_data.py --reset

# 2. Run the API
uvicorn app.main:app --reload
```

Interactive API docs: http://127.0.0.1:8000/docs

Any real organizer signs up themselves — there's no separate setup script
needed:
```bash
curl -X POST http://127.0.0.1:8000/api/organizer/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Shivangi","email":"shivangi@example.com","password":"pass1234"}'
```
This returns an `access_token` — send it as `Authorization: Bearer <token>`
on every organizer-only route from then on.

## Endpoint map

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/organizer/register` | — | Create an organizer account (unlimited organizers) |
| POST | `/api/organizer/login` | — | Log in, get an access token |
| GET | `/api/organizer/me` | organizer | Whoami |
| POST | `/api/events` | organizer | Create a new hackathon event, generates a unique `submission_code` |
| GET | `/api/events` | organizer | List **only your own** events |
| DELETE | `/api/events/{code}` | organizer (must own it) | Delete an event and everything in it |
| GET | `/api/events/{code}` | — public | Event name/status, for the `/submit/{code}` page header |
| POST | `/api/events/{code}/submit` | — public | **The team submission form posts here.** No login. |
| GET | `/api/events/{code}/projects` | organizer (must own event) | List submissions for that event |
| GET | `/api/events/{code}/projects/{id}` | organizer (must own event) | Full detail incl. AI scores + plagiarism flags |
| POST | `/api/events/{code}/projects/{id}/rescore` | organizer (must own event) | Re-run AI scoring synchronously |
| GET | `/api/events/{code}/dashboard-stats` | organizer (must own event) | Totals: submissions, scored, pending, flagged, avg |
| GET | `/api/events/{code}/leaderboard` | organizer (must own event) | Ranked list |
| POST | `/api/events/{code}/reset-demo-data` | organizer (must own event) | Wipes an event's data — only works if `is_demo=True` |
| GET | `/api/health` | — | Liveness check |

Every organizer-only route depends on `get_owned_event`, which 404s if the
event doesn't exist and 403s if you're logged in as the wrong organizer —
that's the single choke point that guarantees isolation.

## Demo day flow
1. `python seed_data.py --reset` — creates (or refreshes) **one** demo
   organizer + **one** demo event (`DEMO2026`) with 18 mock teams, scores,
   and two intentional near-duplicate pairs to show off plagiarism
   detection.
2. Log in as the demo organizer (`demo@hackjudge.dev` / printed password),
   show judges the populated dashboard for event `DEMO2026`.
3. Live "magic moment": submit a real project through
   `POST /api/events/DEMO2026/submit` (or your frontend's `/submit/DEMO2026`
   page) in front of judges — dashboard updates and gets an AI score within
   seconds.
4. To show off multi-organizer isolation specifically: register a second
   organizer live, have them create their own event, submit a project to
   it, and show that neither organizer can see the other's dashboard.

## Project structure
```
app/
  main.py           FastAPI app, CORS, router registration
  database.py       SQLAlchemy engine/session (SQLite by default)
  models.py         Organizer, Event, Team, Project, Evaluation, PlagiarismFlag
  schemas.py        Pydantic request/response models
  config.py         Env-var settings (AI provider, thresholds, demo creds)
  security.py       Password hashing (PBKDF2) + signed session tokens (hmac)
  auth.py           get_current_organizer / get_owned_event dependencies
  ai_evaluation.py  Groq/Claude scoring, fails soft if key missing/errors
  plagiarism.py     Cosine-similarity duplicate-description detection, scoped per event
  routers/
    organizer.py    register / login / me
    events.py       create / list / delete events, public event lookup
    projects.py     public submit + event-scoped list/detail/rescore
    dashboard.py     event-scoped stats / leaderboard / demo reset
seed_data.py         One demo organizer + one demo event + 18 mock projects
requirements.txt
```

## Notes on design choices
- **SQLite** by default — zero setup; swap `DATABASE_URL` for Postgres later, no code changes elsewhere.
- **Auth tokens** are a minimal signed payload (`{organizer_id, exp}` + hmac-sha256), not full JWT — no extra dependency, 7-day expiry, verified on every request via `Authorization: Bearer <token>`. Set a real `SECRET_KEY` in production; if unset, a placeholder default is used (fine for local dev only).
- **Events, not organizer_id, own projects** — this one modeling choice is what makes multi-tenant isolation simple and hard to get wrong, instead of needing an organizer_id check sprinkled everywhere.
- **Plagiarism checks never cross events** — comparing across unrelated hackathons would just create noise.
