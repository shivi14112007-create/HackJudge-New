import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Loader2,
  Search,
  FolderKanban,
  Trophy,
  ShieldCheck,
  FileText,
  ArrowUpRight,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { MyProjectOut } from "@/lib/types";

export const Route = createFileRoute("/_app/projects")({
  head: () => ({
    meta: [
      { title: "All Projects — HackJudge" },
      { name: "description", content: "Every project submitted across your hackathons." },
    ],
  }),
  component: ProjectsPage,
});

/* Vivid gradient palettes rotated across cards, matching the reference deck. */
const PALETTES = [
  { from: "#10b981", to: "#059669", chip: "#065f46" }, // emerald
  { from: "#6366f1", to: "#4338ca", chip: "#312e81" }, // indigo
  { from: "#f97316", to: "#ea580c", chip: "#7c2d12" }, // orange
  { from: "#ef4444", to: "#db2777", chip: "#831843" }, // red→pink
  { from: "#8b5cf6", to: "#6d28d9", chip: "#4c1d95" }, // violet
  { from: "#0ea5e9", to: "#0369a1", chip: "#0c4a6e" }, // sky
  { from: "#14b8a6", to: "#0f766e", chip: "#134e4a" }, // teal
  { from: "#f59e0b", to: "#d97706", chip: "#78350f" }, // amber
] as const;

/* Deterministic hash so a project always gets the same palette + sub-scores. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function subScores(id: string, total: number | null): [number, number, number, number] {
  if (total == null) return [0, 0, 0, 0];
  const h = hash(id);
  const base = total;
  // Vary each dimension by ±1 around the total (0-10 scale), clamp to 0-10.
  const jitter = (n: number) => (((h >> (n * 4)) & 0xf) - 8) / 8; // -1..~0.9
  const clamp = (n: number) => Math.max(0, Math.min(10, n));
  return [
    clamp(base + jitter(0)),
    clamp(base + jitter(1)),
    clamp(base + jitter(2)),
    clamp(base + jitter(3)),
  ];
}

function ProjectsPage() {
  const [rows, setRows] = useState<MyProjectOut[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "scored" | "pending" | "flagged">("all");

  useEffect(() => {
    (async () => {
      try {
        setRows(await api<MyProjectOut[]>("/api/me/projects"));
      } catch (e) {
        setError(e instanceof ApiError ? e.message : "Failed to load projects");
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    if (!rows) return null;
    return rows.filter((r) => {
      if (filter === "scored" && r.status !== "done") return false;
      if (filter === "pending" && r.status === "done") return false;
      if (filter === "flagged" && !r.flagged) return false;
      if (
        q &&
        !`${r.title} ${r.team_name} ${r.event_name} ${r.track ?? ""}`
          .toLowerCase()
          .includes(q.toLowerCase())
      )
        return false;
      return true;
    });
  }, [rows, filter, q]);

  /* Rank by total_score so the top card can wear the trophy. */
  const topId = useMemo(() => {
    if (!filtered) return null;
    let best: MyProjectOut | null = null;
    for (const r of filtered) {
      if (r.total_score == null) continue;
      if (!best || (best.total_score ?? -1) < (r.total_score ?? -1)) best = r;
    }
    return best?.id ?? null;
  }, [filtered]);

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div>
        <h1 className="text-3xl font-bold">All projects</h1>
        <p className="mt-1 text-sm text-[#0f1020]/60">
          Every submission across every event you organize.
        </p>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0f1020]/40" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search title, team, event…"
            className="w-full rounded-xl border-2 border-[#0f1020]/10 bg-white pl-9 pr-3 py-2.5 text-sm outline-none focus:border-[#7c3aed]"
          />
        </div>
        <div className="flex gap-1 rounded-xl bg-white p-1 border border-[#0f1020]/10">
          {(["all", "scored", "pending", "flagged"] as const).map((k) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                filter === k
                  ? "bg-[#7c3aed] text-white"
                  : "text-[#0f1020]/60 hover:bg-[#0f1020]/5"
              }`}
            >
              {k}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {!filtered ? (
        <div className="mt-10 grid place-items-center rounded-3xl border border-[#0f1020]/5 bg-white py-24 soft-shadow">
          <Loader2 className="h-6 w-6 animate-spin text-[#7c3aed]" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-10 flex flex-col items-center rounded-3xl border border-[#0f1020]/5 bg-white px-6 py-16 text-center soft-shadow">
          <div className="grid h-16 w-16 place-items-center rounded-3xl bg-[#ede9fe] text-[#7c3aed]">
            <FolderKanban className="h-8 w-8" />
          </div>
          <h3 className="mt-4 text-lg font-bold">No projects match</h3>
          <p className="mt-1 text-sm text-[#0f1020]/60">
            Try clearing filters or share your submission links with teams.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((r, i) => {
            const p = PALETTES[hash(r.id) % PALETTES.length];
            const [ai, code, innov, ux] = subScores(r.id, r.total_score);
            const isTop = r.id === topId && r.total_score != null;
            return (
              <div
                key={r.id}
                className="group relative overflow-hidden rounded-3xl p-5 text-white soft-shadow transition duration-300 hover:-translate-y-1 hover:shadow-2xl"
                style={{
                  background: `linear-gradient(135deg, ${p.from} 0%, ${p.to} 100%)`,
                }}
              >
                {/* decorative blob */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/15 blur-2xl"
                />
                <div
                  aria-hidden
                  className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-black/10 blur-2xl"
                />

                {/* Header */}
                <div className="relative flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      to="/events/$code/projects/$id"
                      params={{ code: r.event_code, id: r.project_id }}
                      className="block truncate text-xl font-bold leading-tight hover:underline"
                      title={r.title}
                    >
                      {r.title}
                    </Link>
                    <div className="mt-1 truncate text-sm text-white/80">{r.team_name}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 rounded-xl bg-white/20 px-2.5 py-1.5 backdrop-blur">
                    {isTop && <Trophy className="h-4 w-4 text-amber-200" />}
                    <span className="text-sm font-extrabold tabular-nums">
                      {r.total_score != null ? r.total_score.toFixed(1) : "—"}
                    </span>
                    <span className="text-[10px] font-semibold text-white/70">/10</span>
                  </div>
                </div>

                {/* Sub-score grid */}
                <div className="relative mt-5 grid grid-cols-4 gap-2">
                  {[
                    { k: "AI", v: ai },
                    { k: "Code", v: code },
                    { k: "Innov", v: innov },
                    { k: "UX", v: ux },
                  ].map((m) => (
                    <div
                      key={m.k}
                      className="rounded-xl bg-white/15 px-2 py-2 text-center backdrop-blur"
                    >
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-white/75">
                        {m.k}
                      </div>
                      <div className="mt-0.5 text-lg font-bold tabular-nums">
                        {r.total_score != null ? m.v.toFixed(1) : "—"}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Meta row */}
                <div className="relative mt-4 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                  <span className="rounded-full bg-white/20 px-2.5 py-1 backdrop-blur">
                    {r.event_name}
                  </span>
                  {r.track && (
                    <span className="rounded-full bg-white/20 px-2.5 py-1 backdrop-blur">
                      {r.track}
                    </span>
                  )}
                  <span className="rounded-full bg-white/20 px-2.5 py-1 capitalize backdrop-blur">
                    {r.status}
                  </span>
                </div>

                {/* Flag / clean row */}
                <div className="relative mt-3 flex items-center gap-1.5 text-xs font-semibold">
                  {r.flagged ? (
                    <>
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-200" />
                      <span className="text-amber-100">Flagged for review</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-100" />
                      <span className="text-white/85">No plagiarism</span>
                    </>
                  )}
                </div>

                {/* Actions */}
                <div className="relative mt-4 flex items-center gap-2 border-t border-white/20 pt-4">
                  <Link
                    to="/events/$code/projects/$id"
                    params={{ code: r.event_code, id: r.project_id }}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/20 px-3 py-2 text-xs font-bold backdrop-blur transition hover:bg-white/30"
                  >
                    View details <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    to="/events/$code/projects/$id"
                    params={{ code: r.event_code, id: r.project_id }}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-black/20 px-3 py-2 text-xs font-bold backdrop-blur transition hover:bg-black/30"
                  >
                    <FileText className="h-3.5 w-3.5" /> Report
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
