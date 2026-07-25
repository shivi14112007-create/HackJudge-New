import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  Github,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Mail,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { Project } from "@/lib/types";

export const Route = createFileRoute("/_app/events/$code/projects/$id")({
  head: () => ({ meta: [{ title: "Project detail — HackJudge" }] }),
  component: ProjectDetail,
});

type Tab = "overview" | "evaluation" | "plagiarism";

function ProjectDetail() {
  const { code, id } = useParams({ from: "/_app/events/$code/projects/$id" });
  const [project, setProject] = useState<Project | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [rescoring, setRescoring] = useState(false);

  const load = useCallback(async () => {
    try {
      const p = await api<Project>(`/api/events/${code}/projects/${id}`);
      setProject(p);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to load project");
    }
  }, [code, id]);

  useEffect(() => {
    void load();
  }, [load]);

  // If scoring is in-flight, poll every few seconds
  useEffect(() => {
    const s = project?.evaluation?.status;
    if (s !== "pending" && s !== "scoring") return;
    const iv = setInterval(load, 4000);
    return () => clearInterval(iv);
  }, [project?.evaluation?.status, load]);

  async function rescore() {
    setRescoring(true);
    try {
      await api(`/api/events/${code}/projects/${id}/rescore`, { method: "POST" });
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Re-score failed");
    } finally {
      setRescoring(false);
    }
  }

  if (error && !project) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-10">
        <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      </div>
    );
  }

  if (!project) return <DetailSkeleton />;

  const tech = (project.tech_stack ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <Link
        to="/events/$code/dashboard"
        params={{ code }}
        className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-[#0f1020]/60 hover:text-[#0f1020]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to leaderboard
      </Link>

      <div className="rounded-3xl bg-white p-8 soft-shadow">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-widest text-[#7c3aed]">
              {project.team_name}
            </div>
            <h1 className="mt-1 text-3xl font-bold">{project.title}</h1>
            {project.tagline && (
              <p className="mt-2 text-[#0f1020]/70">{project.tagline}</p>
            )}
          </div>
          <div className="text-right">
            <div className="text-4xl font-bold">
              {project.evaluation?.total_score != null
                ? project.evaluation.total_score.toFixed(1)
                : "—"}
            </div>
            <div className="text-xs font-semibold uppercase tracking-widest text-[#0f1020]/50">
              Total score
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-8 flex gap-1 border-b border-[#0f1020]/10">
          {(["overview", "evaluation", "plagiarism"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`relative px-4 py-3 text-sm font-semibold capitalize transition ${
                tab === t ? "text-[#7c3aed]" : "text-[#0f1020]/50 hover:text-[#0f1020]"
              }`}
            >
              {t === "evaluation" ? "AI evaluation" : t}
              {tab === t && (
                <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-[#7c3aed]" />
              )}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {tab === "overview" && <OverviewTab project={project} tech={tech} />}
          {tab === "evaluation" && (
            <EvaluationTab project={project} rescoring={rescoring} onRescore={rescore} />
          )}
          {tab === "plagiarism" && <PlagiarismTab project={project} code={code} />}
        </div>
      </div>
    </div>
  );
}

function OverviewTab({ project, tech }: { project: Project; tech: string[] }) {
  return (
    <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
      <div className="md:col-span-2 space-y-6">
        {project.problem_statement && (
          <Section title="Problem">
            <p className="text-sm text-[#0f1020]/80">{project.problem_statement}</p>
          </Section>
        )}
        <Section title="Description">
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#0f1020]/80">
            {project.description}
          </p>
        </Section>
        {tech.length > 0 && (
          <Section title="Tech stack">
            <div className="flex flex-wrap gap-2">
              {tech.map((t) => (
                <span
                  key={t}
                  className="rounded-full bg-[#7c3aed]/10 px-3 py-1 text-xs font-semibold text-[#7c3aed]"
                >
                  {t}
                </span>
              ))}
            </div>
          </Section>
        )}
      </div>
      <div className="space-y-5">
        <Section title="Team">
          <ul className="space-y-2 text-sm">
            {project.leader_name && (
              <li><span className="text-[#0f1020]/50">Leader:</span> {project.leader_name}</li>
            )}
            {project.team_email && (
              <li className="flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-[#0f1020]/40" />
                <a className="text-[#7c3aed] hover:underline" href={`mailto:${project.team_email}`}>{project.team_email}</a>
              </li>
            )}
            {project.members && (
              <li><span className="text-[#0f1020]/50">Members:</span> {project.members}</li>
            )}
            {project.track && (
              <li><span className="text-[#0f1020]/50">Track:</span> {project.track}</li>
            )}
          </ul>
        </Section>
        <Section title="Links">
          <div className="space-y-2 text-sm">
            {project.github_url ? (
              <a
                href={project.github_url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 text-[#7c3aed] hover:underline"
              >
                <Github className="h-4 w-4" /> GitHub repository
              </a>
            ) : <div className="text-xs text-[#0f1020]/40">No GitHub link</div>}
            {project.demo_url ? (
              <a
                href={project.demo_url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 text-[#7c3aed] hover:underline"
              >
                <ExternalLink className="h-4 w-4" /> Live demo
              </a>
            ) : <div className="text-xs text-[#0f1020]/40">No demo link</div>}
          </div>
        </Section>
      </div>
    </div>
  );
}

function EvaluationTab({
  project,
  rescoring,
  onRescore,
}: {
  project: Project;
  rescoring: boolean;
  onRescore: () => void;
}) {
  const ev = project.evaluation;

  if (!ev || ev.status === "pending" || ev.status === "scoring") {
    return (
      <div className="grid place-items-center rounded-2xl bg-[#f8f7fc] p-16 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#7c3aed]" />
        <div className="mt-4 font-semibold">AI evaluation in progress</div>
        <div className="text-sm text-[#0f1020]/60">
          Scoring usually takes 10–30 seconds. This page will update automatically.
        </div>
      </div>
    );
  }

  if (ev.status === "failed") {
    return (
      <div className="rounded-2xl bg-red-50 p-8">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div className="flex-1">
            <div className="font-semibold text-red-800">Scoring failed</div>
            <div className="mt-1 text-sm text-red-700">
              {ev.error_message ?? "The AI evaluator couldn't score this project."}
            </div>
          </div>
          <button
            onClick={onRescore}
            disabled={rescoring}
            className="btn-gradient btn-gradient-hover inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-70"
          >
            {rescoring ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Retry
          </button>
        </div>
      </div>
    );
  }

  const scores = [
    { label: "Innovation", value: ev.innovation_score, color: "#6366f1" },
    { label: "Technical", value: ev.technical_score, color: "#3b82f6" },
    { label: "Impact", value: ev.impact_score, color: "#10b981" },
    { label: "Presentation", value: ev.presentation_score, color: "#ec4899" },
  ];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold">AI evaluation</h3>
          <p className="text-xs text-[#0f1020]/60">Generated from the event rubric.</p>
        </div>
        <button
          onClick={onRescore}
          disabled={rescoring}
          className="inline-flex items-center gap-2 rounded-full border-2 border-[#0f1020]/10 px-4 py-2 text-sm font-semibold transition hover:border-[#7c3aed] hover:text-[#7c3aed] disabled:opacity-70"
        >
          {rescoring ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Re-score
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {scores.map((s) => (
          <ScoreBar key={s.label} {...s} />
        ))}
      </div>

      {ev.summary && (
        <Section title="Summary">
          <p className="text-sm leading-relaxed text-[#0f1020]/80">{ev.summary}</p>
        </Section>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <ChecklistBlock
          title="Strengths"
          items={ev.strengths ?? []}
          icon={CheckCircle2}
          tone="emerald"
        />
        <ChecklistBlock
          title="Weaknesses"
          items={ev.weaknesses ?? []}
          icon={AlertTriangle}
          tone="amber"
        />
      </div>

      {ev.suggestions && ev.suggestions.length > 0 && (
        <Section title="Suggestions">
          <ul className="space-y-2">
            {ev.suggestions.map((s, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-[#0f1020]/80">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#f97316]" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

function ScoreBar({ label, value, color }: { label: string; value: number | null; color: string }) {
  const pct = value != null ? Math.min(100, Math.max(0, (value / 100) * 100)) : 0;
  return (
    <div className="rounded-2xl border border-[#0f1020]/5 bg-white p-4">
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#0f1020]/60">{label}</span>
        <span className="text-xl font-bold" style={{ color }}>
          {value != null ? Math.round(value) : "—"}
        </span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#0f1020]/5">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

function ChecklistBlock({
  title,
  items,
  icon: Icon,
  tone,
}: {
  title: string;
  items: string[];
  icon: typeof CheckCircle2;
  tone: "emerald" | "amber";
}) {
  const color = tone === "emerald" ? "#10b981" : "#f59e0b";
  return (
    <div className="rounded-2xl border border-[#0f1020]/5 bg-white p-5">
      <h4 className="mb-3 text-sm font-bold">{title}</h4>
      {items.length === 0 ? (
        <p className="text-xs text-[#0f1020]/40">Nothing noted.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((s, i) => (
            <li key={i} className="flex items-start gap-2 text-sm text-[#0f1020]/80">
              <Icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color }} />
              <span>{s}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PlagiarismTab({ project, code }: { project: Project; code: string }) {
  const flags = project.plagiarism_flags ?? [];
  if (flags.length === 0) {
    return (
      <div className="grid place-items-center rounded-2xl bg-emerald-50 p-14 text-center">
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-100 text-emerald-600">
          <ShieldCheck className="h-7 w-7" />
        </div>
        <div className="mt-4 text-lg font-bold text-emerald-800">No similarity detected</div>
        <div className="mt-1 text-sm text-emerald-700/80">
          This project looks original against every other submission.
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {flags.map((f, i) => (
        <Link
          key={i}
          to="/events/$code/projects/$id"
          params={{ code, id: f.similar_to_id }}
          className="flex items-start gap-4 rounded-2xl border border-red-100 bg-red-50 p-4 transition hover:border-red-300"
        >
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-red-100 text-red-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-red-900">
                {f.similar_to_title ?? "Similar project"}
              </span>
              <span className="rounded-full bg-red-200 px-2 py-0.5 text-xs font-bold text-red-800">
                {Math.round(f.similarity_score)}% match
              </span>
            </div>
            <p className="mt-1 text-sm text-red-800/80">{f.reason}</p>
          </div>
        </Link>
      ))}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="mb-2 text-xs font-bold uppercase tracking-widest text-[#0f1020]/50">{title}</h4>
      {children}
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="rounded-3xl bg-white p-8 soft-shadow">
        <div className="h-3 w-24 animate-pulse rounded bg-[#0f1020]/5" />
        <div className="mt-3 h-8 w-72 animate-pulse rounded bg-[#0f1020]/5" />
        <div className="mt-8 grid grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-[#0f1020]/5" />
          ))}
        </div>
      </div>
    </div>
  );
}