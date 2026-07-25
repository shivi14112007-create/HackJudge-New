// Demo/mock backend. Activated when the auth token equals DEMO_TOKEN.
// Persists a small in-memory DB to localStorage so demo state survives reloads.
// Mirrors the FastAPI backend 1:1 so swapping to the real API is a URL change.

export const DEMO_TOKEN = "demo-token-hackjudge";
export const DEMO_ORGANIZER = {
  id: "demo-org-1",
  name: "Demo Organizer",
  email: "demo@hackjudge.dev",
  is_demo: true,
};

const DB_KEY = "hackjudge_demo_db_v3";

type Evaluation = {
  status: "pending" | "scoring" | "done" | "failed";
  innovation_score: number | null;
  technical_score: number | null;
  impact_score: number | null;
  presentation_score: number | null;
  ai_score: number | null;
  manual_score: number | null;
  total_score: number | null;
  summary: string | null;
  strengths: string[] | null;
  weaknesses: string[] | null;
  suggestions: string[] | null;
  error_message?: string | null;
};

type PlagiarismFlag = {
  similar_to_id: string;
  similar_to_title?: string;
  similarity_score: number;
  reason: string;
};

type Team = {
  id: string;
  team_id: string;
  name: string;
  leader_name?: string | null;
  email?: string | null;
  phone?: string | null;
  college?: string | null;
  members?: string | null;
  status: "registered" | "submitted" | "disqualified";
  created_at: string;
};

type Project = {
  id: string;
  team_id: string;
  team_name: string;
  leader_name?: string | null;
  team_email?: string | null;
  members?: string | null;
  title: string;
  tagline?: string | null;
  problem_statement?: string | null;
  description: string;
  github_url?: string | null;
  demo_url?: string | null;
  tech_stack?: string | null;
  track?: string | null;
  evaluation?: Evaluation | null;
  plagiarism_flags?: PlagiarismFlag[];
  created_at: string;
};

type Event = {
  id: string;
  name: string;
  submission_code: string;
  status: string;
  is_demo: boolean;
  created_at: string;
  start_date?: string | null;
  end_date?: string | null;
  ai_weight?: number; // 0-100, share of AI in blended total. Default 100.
  teams: Team[];
  projects: Project[];
};

type DB = { events: Event[]; organizer: typeof DEMO_ORGANIZER };

function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
}

function mkEval(scores: [number, number, number, number] | null, blurb = ""): Evaluation {
  if (!scores) {
    return {
      status: "pending", innovation_score: null, technical_score: null, impact_score: null,
      presentation_score: null, ai_score: null, manual_score: null, total_score: null,
      summary: null, strengths: null, weaknesses: null, suggestions: null,
    };
  }
  const [i, t, im, p] = scores;
  const ai = Math.round(((i + t + im + p) / 4) * 10) / 10;
  return {
    status: "done",
    innovation_score: i, technical_score: t, impact_score: im, presentation_score: p,
    ai_score: ai, manual_score: null, total_score: ai,
    summary: blurb || "Well-executed submission with a clear demo and thoughtful problem framing.",
    strengths: ["Polished, working end-to-end demo", "Clear problem framing and target user", "Reasonable technical scope for a hackathon"],
    weaknesses: ["Limited evaluation of edge cases", "Business model needs sharpening"],
    suggestions: ["Add a short landing explainer video", "Benchmark against the two closest incumbents"],
  };
}

/** Blend AI + manual scores using the event's ai_weight (0-100). */
function recomputeTotals(event: Event) {
  const w = Math.max(0, Math.min(100, event.ai_weight ?? 100)) / 100;
  for (const p of event.projects) {
    if (!p.evaluation) continue;
    const ai = p.evaluation.ai_score;
    const manual = p.evaluation.manual_score;
    if (ai == null && manual == null) { p.evaluation.total_score = null; continue; }
    if (manual == null) { p.evaluation.total_score = ai; continue; }
    if (ai == null) { p.evaluation.total_score = manual; continue; }
    p.evaluation.total_score = Math.round((ai * w + manual * (1 - w)) * 10) / 10;
  }
}

function seed(): DB {
  const mkTeam = (name: string, leader: string, college: string, members: string, agoDays: number, status: Team["status"] = "submitted"): Team => ({
    id: uid("team"),
    team_id: `TM-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    name, leader_name: leader, college,
    email: `${name.toLowerCase().replace(/[^a-z]/g, "")}@example.com`,
    phone: `+1 555 ${Math.floor(1000 + Math.random() * 9000)}`,
    members, status,
    created_at: daysAgo(agoDays),
  });

  const mkProject = (team: Team, title: string, tagline: string, desc: string, tech: string, track: string, scores: [number, number, number, number] | null, agoDays: number, extras: Partial<Project> = {}): Project => ({
    id: uid("proj"), team_id: team.id, team_name: team.name,
    leader_name: team.leader_name, team_email: team.email, members: team.members,
    title, tagline,
    problem_statement: `${tagline}. Existing tools are slow, expensive, or fragmented for this use case.`,
    description: desc, github_url: "https://github.com/example/demo", demo_url: "https://example.com/demo",
    tech_stack: tech, track, evaluation: mkEval(scores, `${title} delivers a compelling take on ${track.toLowerCase()}.`),
    plagiarism_flags: [], created_at: daysAgo(agoDays), ...extras,
  });

  // ----- Event 1: Spring AI Hack (active, 10 teams, rich data) -----
  const e1Teams = [
    mkTeam("Neon Foxes", "Ada Chen", "MIT", "Ada Chen, Jamie Wu, Priya Rao", 5),
    mkTeam("Byte Bandits", "Leo Park", "Stanford", "Leo Park, Sam Lin, Maya Ortiz, Ravi Patel", 5),
    mkTeam("Quantum Quokkas", "Zoe Kim", "UC Berkeley", "Zoe Kim, Owen Silva", 4),
    mkTeam("Pixel Pirates", "Nia Adams", "CMU", "Nia Adams, Ken Ito, Fatima Diallo", 4),
    mkTeam("Cosmic Cats", "Ivy Brown", "Georgia Tech", "Ivy Brown, Tomás Ruiz", 3),
    mkTeam("Data Drakes", "Rin Sato", "Waterloo", "Rin Sato, Amelia Cook, Jared Fox, Nora Wei", 3),
    mkTeam("Signal Sharks", "Omar Aziz", "IIT Bombay", "Omar Aziz, Elena Popov", 2, "registered"),
    mkTeam("Loop Llamas", "Devi Menon", "NUS", "Devi Menon, Kai Tan, Jaya Iyer", 2, "registered"),
    mkTeam("Vector Vipers", "Hana Yoo", "Seoul Nat'l", "Hana Yoo, Min Park", 1),
    mkTeam("Neural Newts", "Bruno Costa", "USP", "Bruno Costa, Lara Alves, Pedro Lima", 1),
  ];
  const e1Projects: Project[] = [
    mkProject(e1Teams[0], "PulseSense", "Real-time crowd safety analytics", "Uses phone sensors to detect crowd density and warn organizers before dangerous crushes form.", "React Native, FastAPI, WebSockets", "Safety", [9, 8, 9, 8], 5),
    mkProject(e1Teams[1], "GreenLedger", "Carbon accounting for small teams", "Automatically imports invoices and estimates scope 1/2/3 emissions with an audit trail.", "Next.js, Postgres, LangChain", "Climate", [8, 9, 8, 7], 5),
    mkProject(e1Teams[2], "StudyLoop", "AI tutor that adapts per learner", "Generates spaced-repetition decks from any PDF and tracks mastery over time.", "Vue, tRPC, OpenAI", "EdTech", [7, 7, 8, 8], 4),
    mkProject(e1Teams[3], "MediMatch", "Faster clinical trial matching", "NLP over patient charts to suggest eligible trials in seconds instead of days.", "Python, spaCy, Postgres", "Health", [8, 8, 9, 7], 4),
    mkProject(e1Teams[4], "RiffRoom", "Async jam sessions for musicians", "Low-latency stems collaboration with AI-assisted mixing.", "WebRTC, Rust, Wasm", "Creative", [7, 8, 6, 8], 3),
    mkProject(e1Teams[5], "FieldEye", "Drone imagery for smallholder farms", "Detects crop disease from cheap phone-mounted drones.", "PyTorch, Flutter", "AgTech", [6, 7, 7, 6], 3),
    mkProject(e1Teams[8], "SafeStreet", "Pedestrian-first street routing", "Routes walkers around loud/dangerous streets using open crime & noise data.", "React, Mapbox, Node", "Safety", [7, 6, 8, 7], 1),
    mkProject(e1Teams[9], "PantryPal", "Reduce home food waste", "Scans receipts to track expiry and suggests recipes.", "React, Supabase, OpenAI", "Consumer", [6, 6, 7, 7], 1),
  ];
  // one plagiarism flag
  e1Projects[5].plagiarism_flags = [{
    similar_to_id: e1Projects[3].id, similar_to_title: e1Projects[3].title,
    similarity_score: 0.82, reason: "Problem statement and description share long overlapping passages.",
  }];

  const e1: Event = {
    id: uid("evt"), name: "Spring AI Hack 2026", submission_code: "AI2026",
    status: "active", is_demo: true, created_at: daysAgo(7),
    start_date: daysAgo(6), end_date: daysAgo(-1),
    teams: e1Teams, projects: e1Projects,
  };

  // ----- Event 2: Campus Climate Jam (completed, smaller) -----
  const e2Teams = [
    mkTeam("Solar Sparrows", "Jun Lee", "KAIST", "Jun Lee, Mia Han", 20),
    mkTeam("Green Gears", "Ella Vega", "TU Munich", "Ella Vega, Tom Braun, Anja Weiss", 20),
    mkTeam("Windy Whales", "Karan Shah", "IIT Delhi", "Karan Shah, Ria Nair", 19),
    mkTeam("Bio Bees", "Chiamaka Eze", "U. Lagos", "Chiamaka Eze, Kola Ade", 19),
  ];
  const e2Projects: Project[] = [
    mkProject(e2Teams[0], "SunStack", "Rooftop solar sizing in one photo", "Snap a rooftop, get a solar layout and 20-year payback estimate.", "React Native, ONNX", "Climate", [8, 8, 9, 8], 19),
    mkProject(e2Teams[1], "CommuteGreen", "Behavior nudges for commuters", "Weekly emissions dashboard with team leaderboards for offices.", "Next.js, Postgres", "Climate", [7, 8, 7, 8], 19),
    mkProject(e2Teams[2], "GridPeek", "Home battery arbitrage", "Predicts price windows to charge/discharge home batteries.", "Python, TimescaleDB", "Energy", [8, 9, 8, 7], 18),
    mkProject(e2Teams[3], "BeeCount", "Pollinator counts from a phone", "Detects and counts bees in short garden videos.", "PyTorch, Expo", "Nature", [7, 7, 7, 7], 18),
  ];
  const e2: Event = {
    id: uid("evt"), name: "Campus Climate Jam", submission_code: "CLIMATE",
    status: "completed", is_demo: true, created_at: daysAgo(25),
    start_date: daysAgo(22), end_date: daysAgo(18),
    teams: e2Teams, projects: e2Projects,
  };

  // ----- Event 3: FinTech Sprint (draft) -----
  const e3: Event = {
    id: uid("evt"), name: "FinTech Sprint 2026", submission_code: "FIN26",
    status: "draft", is_demo: true, created_at: daysAgo(1),
    start_date: daysAgo(-14), end_date: daysAgo(-12),
    teams: [], projects: [],
  };

  return { events: [e1, e2, e3], organizer: DEMO_ORGANIZER };
}

function load(): DB {
  if (typeof window === "undefined") return { events: [], organizer: DEMO_ORGANIZER };
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw) as DB;
  } catch {
    /* ignore */
  }
  const fresh = seed();
  localStorage.setItem(DB_KEY, JSON.stringify(fresh));
  return fresh;
}

function save(db: DB) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

export function resetDemoDb() {
  if (typeof window !== "undefined") localStorage.removeItem(DB_KEY);
}

function summarize(e: Event) {
  return {
    id: e.id, name: e.name, submission_code: e.submission_code, status: e.status,
    is_demo: e.is_demo, project_count: e.projects.length, created_at: e.created_at,
    start_date: e.start_date ?? null, end_date: e.end_date ?? null,
    ai_weight: e.ai_weight ?? 100,
  };
}

function dashboardStats(e: Event) {
  const scored = e.projects.filter((p) => p.evaluation?.status === "done").length;
  const pending = e.projects.filter((p) => !p.evaluation || p.evaluation.status === "pending" || p.evaluation.status === "scoring").length;
  const flagged = e.projects.filter((p) => (p.plagiarism_flags?.length ?? 0) > 0).length;
  const totals = e.projects.map((p) => p.evaluation?.total_score).filter((v): v is number => typeof v === "number");
  const avg = totals.length ? totals.reduce((a, b) => a + b, 0) / totals.length : 0;
  return {
    total_submissions: e.projects.length,
    scored, pending, flagged,
    average_score: Math.round(avg * 10) / 10,
  };
}

function analyticsFor(events: Event[]) {
  const all = events.flatMap((e) => e.projects);
  const scored = all.filter((p) => p.evaluation?.status === "done");
  const totals = scored.map((p) => p.evaluation!.total_score!).filter((v): v is number => typeof v === "number");
  const avg = totals.length ? Math.round((totals.reduce((a, b) => a + b, 0) / totals.length) * 100) / 100 : 0;
  const highest = totals.length ? Math.max(...totals) : 0;
  const lowest = totals.length ? Math.min(...totals) : 0;
  const dims = ["innovation_score", "technical_score", "impact_score", "presentation_score"] as const;
  const dimension_averages: Record<string, number> = {};
  for (const d of dims) {
    const vals = scored.map((p) => p.evaluation![d]).filter((v): v is number => typeof v === "number");
    dimension_averages[d] = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100 : 0;
  }
  const buckets = [0, 0, 0, 0, 0];
  for (const t of totals) buckets[Math.min(4, Math.max(0, Math.floor(t / 2)))]++;
  const score_distribution = ["0-2", "2-4", "4-6", "6-8", "8-10"].map((range, i) => ({ range, count: buckets[i] }));
  const trackCounts: Record<string, number> = {};
  const techCounts: Record<string, number> = {};
  for (const p of all) {
    const tr = (p.track || "").trim() || "Unspecified";
    trackCounts[tr] = (trackCounts[tr] || 0) + 1;
    for (const t of (p.tech_stack || "").split(",").map((x) => x.trim()).filter(Boolean)) {
      techCounts[t] = (techCounts[t] || 0) + 1;
    }
  }
  const byDay: Record<string, number> = {};
  for (const p of all) {
    const d = p.created_at.slice(0, 10);
    byDay[d] = (byDay[d] || 0) + 1;
  }
  const top = [...scored].sort((a, b) => (b.evaluation!.total_score || 0) - (a.evaluation!.total_score || 0)).slice(0, 5);
  return {
    total_events: events.length,
    active_events: events.filter((e) => e.status === "active").length,
    total_projects: all.length,
    scored_projects: scored.length,
    pending_projects: all.length - scored.length,
    flagged_projects: all.filter((p) => (p.plagiarism_flags?.length ?? 0) > 0).length,
    average_score: avg,
    highest_score: highest,
    lowest_score: lowest,
    dimension_averages,
    score_distribution,
    track_breakdown: Object.entries(trackCounts).map(([track, count]) => ({ track, count })),
    tech_breakdown: Object.entries(techCounts).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([tech, count]) => ({ tech, count })),
    submissions_over_time: Object.entries(byDay).sort().map(([date, count]) => ({ date, count })),
    top_projects: top.map((p) => ({ id: p.id, title: p.title, team_name: p.team_name, total_score: p.evaluation!.total_score })),
  };
}

function ok<T>(data: T): Response {
  return new Response(JSON.stringify(data), { status: 200, headers: { "content-type": "application/json" } });
}
function err(status: number, message: string): Response {
  return new Response(JSON.stringify({ detail: message }), { status, headers: { "content-type": "application/json" } });
}

export function isDemoActive(token: string | null | undefined): boolean {
  return token === DEMO_TOKEN;
}

/** Handle a request; returns a Response, or null if this path isn't mocked. */
export async function handleDemoRequest(path: string, method: string, body: unknown): Promise<Response | null> {
  const db = load();

  // ---- Auth ----
  if (path === "/api/organizer/me" && method === "GET") return ok(db.organizer);
  if (path === "/api/organizer/me" && method === "PATCH") {
    const b = (body ?? {}) as { name?: string; email?: string };
    if (b.name?.trim()) db.organizer.name = b.name.trim();
    if (b.email) db.organizer.email = b.email;
    save(db);
    return ok(db.organizer);
  }
  if (path === "/api/organizer/password" && method === "POST") {
    return ok({ ok: true });
  }
  if (path === "/api/organizer/login" && method === "POST") {
    return ok({ access_token: DEMO_TOKEN, organizer: db.organizer });
  }
  if (path === "/api/organizer/register" && method === "POST") {
    const b = (body ?? {}) as { name?: string; email?: string };
    if (b.name) db.organizer.name = b.name;
    if (b.email) db.organizer.email = b.email;
    save(db);
    return ok({ access_token: DEMO_TOKEN, organizer: db.organizer });
  }

  // ---- Aggregate "me" views ----
  if (path === "/api/me/projects" && method === "GET") {
    const rows = db.events.flatMap((e) => e.projects.map((p) => ({
      id: p.id, project_id: p.id, event_id: e.id, event_name: e.name, event_code: e.submission_code,
      team_name: p.team_name, title: p.title, tagline: p.tagline, track: p.track,
      total_score: p.evaluation?.total_score ?? null,
      status: p.evaluation?.status ?? "pending",
      flagged: (p.plagiarism_flags?.length ?? 0) > 0,
      created_at: p.created_at,
    })));
    rows.sort((a, b) => (b.total_score ?? -1) - (a.total_score ?? -1));
    return ok(rows);
  }
  if (path === "/api/me/participants" && method === "GET") {
    const rows = db.events.flatMap((e) => e.projects.map((p) => {
      const memberCount = Math.max(1, (p.members || "").split(",").filter((m) => m.trim()).length);
      return {
        id: p.id, team_name: p.team_name, leader_name: p.leader_name, team_email: p.team_email,
        members: p.members, member_count: memberCount,
        project_title: p.title, project_id: p.id, event_name: e.name, event_code: e.submission_code,
        created_at: p.created_at,
      };
    }));
    rows.sort((a, b) => a.team_name.localeCompare(b.team_name));
    return ok(rows);
  }
  if (path === "/api/me/analytics" && method === "GET") {
    return ok(analyticsFor(db.events));
  }

  // ---- Events collection ----
  if (path === "/api/events" && method === "GET") {
    return ok(db.events.map(summarize));
  }
  if (path === "/api/events" && method === "POST") {
    const b = (body ?? {}) as { name?: string; start_date?: string; end_date?: string };
    const code = Math.random().toString(36).slice(2, 8).toUpperCase();
    const now = new Date().toISOString();
    const e: Event = {
      id: uid("evt"), name: b.name || "Untitled event", submission_code: code,
      status: "draft", is_demo: false, created_at: now,
      start_date: b.start_date ?? null, end_date: b.end_date ?? null,
      teams: [], projects: [],
    };
    db.events.unshift(e);
    save(db);
    return ok(summarize(e));
  }

  // ---- /api/events/:code[...] ----
  const m = path.match(/^\/api\/events\/([^/]+)(\/.*)?$/);
  if (m) {
    const code = m[1];
    const rest = m[2] ?? "";
    let event = db.events.find((e) => e.submission_code === code);
    if (!event) {
      // Auto-create a placeholder event so registration/submission works for any code.
      if ((rest === "" && method === "GET") || rest === "/register" || rest === "/submit") {
        event = {
          id: uid("evt"),
          name: `Hackathon ${code}`,
          submission_code: code,
          status: "active",
          is_demo: false,
          created_at: new Date().toISOString(),
          start_date: null,
          end_date: null,
          teams: [],
          projects: [],
        };
        db.events.push(event);
        save(db);
      } else {
        return err(404, "Event not found");
      }
    }

    if (rest === "" && method === "GET") {
      return ok({ ...summarize(event), organizer_name: db.organizer.name });
    }
    if (rest === "" && method === "DELETE") {
      db.events = db.events.filter((e) => e.id !== event.id);
      save(db);
      return ok({ deleted: true });
    }
    if (rest === "" && method === "PATCH") {
      const b = (body ?? {}) as Partial<Event> & { ai_weight?: number };
      if (b.name) event.name = b.name;
      if (b.status) event.status = b.status;
      if ("start_date" in b) event.start_date = b.start_date ?? null;
      if ("end_date" in b) event.end_date = b.end_date ?? null;
      if (typeof b.ai_weight === "number") {
        event.ai_weight = Math.max(0, Math.min(100, Math.round(b.ai_weight)));
        recomputeTotals(event);
      }
      save(db);
      return ok(summarize(event));
    }
    if (rest === "/manual-scores" && method === "POST") {
      // body: { scores: [{ key: string /* team name / team_id / project id / title */, score: number }] }
      const b = (body ?? {}) as { scores?: { key?: string; score?: number }[]; clear?: boolean };
      if (b.clear) {
        for (const p of event.projects) if (p.evaluation) p.evaluation.manual_score = null;
        recomputeTotals(event);
        save(db);
        return ok({ matched: 0, cleared: true });
      }
      const rows = b.scores ?? [];
      let matched = 0;
      const unmatched: string[] = [];
      for (const row of rows) {
        const key = (row.key ?? "").toString().trim().toLowerCase();
        const score = Number(row.score);
        if (!key || !Number.isFinite(score)) continue;
        const clamped = Math.max(0, Math.min(10, score));
        const proj = event.projects.find((p) => {
          const teamId = event.teams.find((t) => t.id === p.team_id)?.team_id ?? "";
          return (
            p.team_name.toLowerCase() === key ||
            p.title.toLowerCase() === key ||
            p.id.toLowerCase() === key ||
            teamId.toLowerCase() === key
          );
        });
        if (proj) {
          if (!proj.evaluation) proj.evaluation = mkEval(null);
          proj.evaluation.manual_score = Math.round(clamped * 10) / 10;
          matched++;
        } else {
          unmatched.push(row.key ?? "");
        }
      }
      recomputeTotals(event);
      save(db);
      return ok({ matched, unmatched, total: rows.length });
    }
    if (rest === "/close" && method === "POST") {
      event.status = "closed";
      save(db);
      return ok(summarize(event));
    }
    if (rest === "/reset-demo-data" && method === "POST") {
      if (!event.is_demo) return ok({ deleted_teams: 0, message: "Not a demo event." });
      const count = event.teams.length;
      event.teams = [];
      event.projects = [];
      save(db);
      return ok({ deleted_teams: count });
    }
    if (rest === "/dashboard-stats" && method === "GET") return ok(dashboardStats(event));
    if (rest === "/analytics" && method === "GET") return ok(analyticsFor([event]));
    if (rest === "/leaderboard" && method === "GET") {
      const rows = [...event.projects]
        .sort((a, b) => (b.evaluation?.total_score ?? -1) - (a.evaluation?.total_score ?? -1))
        .map((p) => ({
          project_id: p.id, team_name: p.team_name, title: p.title,
          total_score: p.evaluation?.total_score ?? null,
          status: p.evaluation?.status ?? "pending",
          flagged: (p.plagiarism_flags?.length ?? 0) > 0,
        }));
      return ok(rows);
    }
    if (rest === "/teams" && method === "GET") {
      const rows = event.teams.map((t) => ({
        ...t,
        member_count: Math.max(1, (t.members || "").split(",").filter((x) => x.trim()).length),
      }));
      return ok(rows);
    }
    if (rest === "/register" && method === "POST") {
      const b = (body ?? {}) as Partial<Team>;
      if (!b.name || b.name.trim().length < 2) return err(400, "Team name is required");
      const team: Team = {
        id: uid("team"),
        team_id: `TM-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        name: b.name.trim(), leader_name: b.leader_name ?? null,
        email: b.email ?? null, phone: b.phone ?? null, college: b.college ?? null,
        members: b.members ?? null, status: "registered",
        created_at: new Date().toISOString(),
      };
      event.teams.push(team);
      save(db);
      return ok({ ...team, member_count: Math.max(1, (team.members || "").split(",").filter((x) => x.trim()).length) });
    }
    if (rest === "/projects" && method === "GET") {
      const list = [...event.projects].sort(
        (a, b) => (b.evaluation?.total_score ?? -1) - (a.evaluation?.total_score ?? -1),
      );
      return ok(list.map((p) => ({
        ...p, project_id: p.id,
        total_score: p.evaluation?.total_score ?? null,
        status: p.evaluation?.status ?? "pending",
        flagged: (p.plagiarism_flags?.length ?? 0) > 0,
      })));
    }
    const pm = rest.match(/^\/projects\/([^/]+)(\/.*)?$/);
    if (pm) {
      const pid = pm[1];
      const sub = pm[2] ?? "";
      const project = event.projects.find((p) => p.id === pid);
      if (!project) return err(404, "Project not found");
      if (sub === "" && method === "GET") return ok(project);
      if (sub === "/rescore" && method === "POST") {
        project.evaluation = mkEval([
          6 + Math.round(Math.random() * 3),
          6 + Math.round(Math.random() * 3),
          6 + Math.round(Math.random() * 3),
          6 + Math.round(Math.random() * 3),
        ], "Rescored using the demo evaluator. Scores are illustrative.");
        save(db);
        return ok({ ok: true });
      }
    }
    if (rest === "/submit" && method === "POST") {
      const b = (body ?? {}) as Record<string, string>;
      let team = event.teams.find((t) => t.name === b.team_name);
      if (!team) {
        team = {
          id: uid("team"),
          team_id: `TM-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
          name: b.team_name || "New Team", leader_name: b.leader_name ?? null,
          email: b.team_email ?? null, phone: null, college: null,
          members: b.members ?? null, status: "submitted",
          created_at: new Date().toISOString(),
        };
        event.teams.push(team);
      } else {
        team.status = "submitted";
      }
      const p: Project = {
        id: uid("proj"), team_id: team.id, team_name: team.name,
        leader_name: b.leader_name ?? team.leader_name, team_email: b.team_email ?? team.email,
        members: b.members ?? team.members,
        title: b.title || "Untitled", tagline: b.tagline ?? null,
        problem_statement: b.problem_statement ?? null,
        description: b.description || "", github_url: b.github_url ?? null,
        demo_url: b.demo_url ?? null, tech_stack: b.tech_stack ?? null, track: b.track ?? null,
        evaluation: mkEval(null), plagiarism_flags: [],
        created_at: new Date().toISOString(),
      };
      event.projects.push(p);
      save(db);
      // simulate AI scoring after a short delay
      setTimeout(() => {
        const db2 = load();
        const ev2 = db2.events.find((e) => e.id === event.id);
        const p2 = ev2?.projects.find((x) => x.id === p.id);
        if (p2) {
          p2.evaluation = mkEval([
            6 + Math.round(Math.random() * 3),
            6 + Math.round(Math.random() * 3),
            6 + Math.round(Math.random() * 3),
            6 + Math.round(Math.random() * 3),
          ], "Auto-scored by the demo evaluator.");
          save(db2);
        }
      }, 3000);
      return ok({ id: p.id, message: "Submission received. The AI judge will score it in a few seconds." });
    }
  }

  return null;
}
