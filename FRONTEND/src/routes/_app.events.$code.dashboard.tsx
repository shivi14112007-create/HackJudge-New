import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import { ArrowLeft, AlertTriangle, Trophy, Sparkles, Flag, Gauge } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { DashboardStats, Project } from "@/lib/types";
import { StatusBadge } from "./_app.events.index";

export const Route = createFileRoute("/_app/events/$code/dashboard")({
  head: () => ({ meta: [{ title: "Event dashboard — HackJudge" }] }),
  component: DashboardPage,
});

const POLL_MS = 6000;

function DashboardPage() {
  const { code } = useParams({ from: "/_app/events/$code/dashboard" });
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [eventName, setEventName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<"score" | "team">("score");

  const load = useCallback(async () => {
    try {
      const [s, p, meta] = await Promise.all([
        api<DashboardStats>(`/api/events/${code}/dashboard-stats`),
        api<Project[]>(`/api/events/${code}/projects`),
        api<{ name: string; status: string; organizer_name: string }>(`/api/events/${code}`, {
          auth: false,
        }).catch(() => null),
      ]);
      setStats(s);
      setProjects(p);
      if (meta) setEventName(meta.name);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to load dashboard");
    }
  }, [code]);

  useEffect(() => {
    void load();
    const id = setInterval(load, POLL_MS);
    return () => clearInterval(id);
  }, [load]);

  const sorted = useMemo(() => {
    if (!projects) return null;
    const arr = [...projects];
    if (sortKey === "score") {
      arr.sort((a, b) => (b.evaluation?.total_score ?? -1) - (a.evaluation?.total_score ?? -1));
    } else {
      arr.sort((a, b) => a.team_name.localeCompare(b.team_name));
    }
    return arr;
  }, [projects, sortKey]);

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <Link
        to="/events"
        className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-[#0f1020]/60 hover:text-[#0f1020]"
      >
        <ArrowLeft className="h-4 w-4" /> All events
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-3xl font-bold">{eventName ?? "Event"}</h1>
          <div className="mt-2 flex items-center gap-3 text-sm text-[#0f1020]/60">
            <StatusBadge status="active" />
            <span className="font-mono text-xs">{code}</span>
            <span className="flex items-center gap-1 text-xs text-emerald-600">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
              Live · polling every {POLL_MS / 1000}s
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {/* Stat tiles */}
      <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatTile icon={Sparkles} label="Total submissions" value={stats?.total_submissions} tint="bg-[#ede9fe]" fg="#6366f1" />
        <StatTile icon={Trophy} label="Scored" value={stats?.scored} tint="bg-[#e0f2fe]" fg="#3b82f6" />
        <StatTile icon={Flag} label="Flagged" value={stats?.flagged} tint="bg-[#fce7f3]" fg="#ec4899" />
        <StatTile
          icon={Gauge}
          label="Average score"
          value={stats ? stats.average_score.toFixed(1) : undefined}
          tint="bg-[#dcfce7]"
          fg="#10b981"
        />
      </div>

      {/* Leaderboard */}
      <div className="mt-10 overflow-hidden rounded-3xl border border-[#0f1020]/5 bg-white soft-shadow">
        <div className="flex items-center justify-between border-b border-[#0f1020]/5 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold">Leaderboard</h2>
            <p className="text-xs text-[#0f1020]/60">Ranked by AI total score.</p>
          </div>
          <select
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as "score" | "team")}
            className="rounded-xl border-2 border-[#0f1020]/10 px-3 py-1.5 text-xs font-semibold outline-none focus:border-[#7c3aed]"
          >
            <option value="score">Sort: Highest score</option>
            <option value="team">Sort: Team name</option>
          </select>
        </div>

        {!sorted ? (
          <LeaderboardSkeleton />
        ) : sorted.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="divide-y divide-[#0f1020]/5">
            {sorted.map((p, i) => (
              <LeaderboardRow key={p.id} project={p} rank={i + 1} code={code} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  tint,
  fg,
}: {
  icon: typeof Trophy;
  label: string;
  value: number | string | undefined;
  tint: string;
  fg: string;
}) {
  return (
    <div className={`rounded-3xl p-5 soft-shadow ${tint}`}>
      <div className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: fg, color: "white" }}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="mt-4 text-3xl font-bold text-[#0f1020]">
        {value === undefined ? <span className="inline-block h-8 w-16 animate-pulse rounded bg-[#0f1020]/10" /> : value}
      </div>
      <div className="mt-1 text-xs font-medium text-[#0f1020]/60">{label}</div>
    </div>
  );
}

function LeaderboardRow({ project, rank, code }: { project: Project; rank: number; code: string }) {
  const ev = project.evaluation;
  const flagged = (project.plagiarism_flags?.length ?? 0) > 0;
  return (
    <Link
      to="/events/$code/projects/$id"
      params={{ code, id: project.id }}
      className="grid grid-cols-[auto_1fr_auto] items-center gap-4 px-6 py-4 transition hover:bg-[#f8f7fc]/60"
    >
      <div
        className={`grid h-9 w-9 place-items-center rounded-xl text-sm font-bold ${
          rank === 1
            ? "bg-[#7c3aed] text-white"
            : rank === 2
              ? "bg-[#ec4899] text-white"
              : rank === 3
                ? "bg-[#f97316] text-white"
                : "bg-[#0f1020]/5 text-[#0f1020]/60"
        }`}
      >
        {rank}
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="truncate font-semibold">{project.title}</span>
          {flagged && (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase text-red-700">
              <AlertTriangle className="h-3 w-3" /> Flagged
            </span>
          )}
        </div>
        <div className="mt-0.5 truncate text-xs text-[#0f1020]/60">
          {project.team_name}
          {ev?.status && ev.status !== "done" && (
            <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-700">
              {ev.status}
            </span>
          )}
        </div>
        {ev && ev.status === "done" && (
          <div className="mt-2 flex flex-wrap gap-1">
            <ScorePill label="Innov" v={ev.innovation_score} c="#6366f1" />
            <ScorePill label="Tech" v={ev.technical_score} c="#3b82f6" />
            <ScorePill label="Impact" v={ev.impact_score} c="#10b981" />
            <ScorePill label="UX" v={ev.presentation_score} c="#ec4899" />
          </div>
        )}
      </div>
      <div className="text-right">
        <div className="text-2xl font-bold text-[#0f1020]">
          {ev?.total_score != null ? ev.total_score.toFixed(1) : "—"}
        </div>
        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#0f1020]/50">
          Total
        </div>
      </div>
    </Link>
  );
}

function ScorePill({ label, v, c }: { label: string; v: number | null; c: string }) {
  return (
    <span
      className="rounded-md px-1.5 py-0.5 text-[10px] font-bold"
      style={{ background: `${c}20`, color: c }}
    >
      {label} {v != null ? Math.round(v) : "—"}
    </span>
  );
}

function LeaderboardSkeleton() {
  return (
    <div className="divide-y divide-[#0f1020]/5">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-6 py-4">
          <div className="h-9 w-9 animate-pulse rounded-xl bg-[#0f1020]/5" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-48 animate-pulse rounded bg-[#0f1020]/5" />
            <div className="h-3 w-24 animate-pulse rounded bg-[#0f1020]/5" />
          </div>
          <div className="h-8 w-12 animate-pulse rounded bg-[#0f1020]/5" />
        </div>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="px-6 py-16 text-center">
      <div className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-[#ede9fe] text-[#7c3aed]">
        <Sparkles className="h-8 w-8" />
      </div>
      <h3 className="mt-4 text-lg font-bold">No submissions yet</h3>
      <p className="mt-1 text-sm text-[#0f1020]/60">
        Share your submission link with teams — new projects appear here in real time.
      </p>
    </div>
  );
}