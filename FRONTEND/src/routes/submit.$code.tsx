import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { Bot, CheckCircle2, Loader2, AlertTriangle } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { PublicEvent } from "@/lib/types";
import submitIllustration from "@/assets/submit-illustration.png";

export const Route = createFileRoute("/submit/$code")({
  head: () => ({
    meta: [
      { title: "Submit your project — HackJudge" },
      { name: "description", content: "Submit your hackathon project via HackJudge." },
    ],
  }),
  component: SubmitPage,
});

const submitSchema = z.object({
  team_name: z.string().trim().min(2, "Team name is required").max(80),
  leader_name: z.string().trim().max(80).optional().or(z.literal("")),
  team_email: z.string().trim().email("Enter a valid email").optional().or(z.literal("")),
  members: z.string().trim().max(500).optional().or(z.literal("")),
  title: z.string().trim().min(2, "Title must be 2–120 characters").max(120, "Title must be 2–120 characters"),
  tagline: z.string().trim().max(160).optional().or(z.literal("")),
  problem_statement: z.string().trim().max(2000).optional().or(z.literal("")),
  description: z.string().trim().min(20, "Description must be at least 20 characters").max(5000),
  github_url: z.string().trim().url("Enter a valid URL").optional().or(z.literal("")),
  demo_url: z.string().trim().url("Enter a valid URL").optional().or(z.literal("")),
  tech_stack: z.string().trim().max(400).optional().or(z.literal("")),
  track: z.string().trim().max(80).optional().or(z.literal("")),
});

type FormState = z.infer<typeof submitSchema>;
type Errors = Partial<Record<keyof FormState | "form", string>>;

function SubmitPage() {
  const { code } = useParams({ from: "/submit/$code" });
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [eventError, setEventError] = useState<string | null>(null);
  const [loadingEvent, setLoadingEvent] = useState(true);

  const [form, setForm] = useState<FormState>({
    team_name: "",
    leader_name: "",
    team_email: "",
    members: "",
    title: "",
    tagline: "",
    problem_statement: "",
    description: "",
    github_url: "",
    demo_url: "",
    tech_stack: "",
    track: "",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const ev = await api<PublicEvent>(`/api/events/${code}`, { auth: false });
        if (alive) setEvent(ev);
      } catch (e) {
        if (alive) setEventError(e instanceof ApiError ? e.message : "Couldn't load event");
      } finally {
        if (alive) setLoadingEvent(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [code]);

  function upd<K extends keyof FormState>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = submitSchema.safeParse(form);
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      const next: Errors = {};
      for (const [k, v] of Object.entries(flat)) {
        if (v && v[0]) next[k as keyof FormState] = v[0];
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      // strip empty optional strings so backend gets undefined, not ""
      const payload: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed.data)) {
        if (typeof v === "string" && v.length > 0) payload[k] = v;
      }
      const res = await api<{ id: string; message: string }>(
        `/api/events/${code}/submit`,
        { method: "POST", body: payload, auth: false },
      );
      setSubmitted(res.message || "Your project has been submitted.");
    } catch (err) {
      setErrors({ form: err instanceof ApiError ? err.message : "Submission failed. Try again." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f8f7fc] pb-20">
      <header className="border-b border-[#0f1020]/5 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-xl btn-gradient">
              <Bot className="h-5 w-5 text-white" />
            </div>
            <span className="text-lg font-bold tracking-tight">HackJudge</span>
          </Link>
          <div className="text-right">
            <div className="text-xs font-semibold uppercase tracking-widest text-[#0f1020]/50">
              Submitting to
            </div>
            <div className="text-sm font-bold">
              {loadingEvent ? "…" : event?.name ?? "—"}
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-6 pt-10">
        {loadingEvent ? (
          <div className="grid place-items-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-[#7c3aed]" />
          </div>
        ) : eventError || !event ? (
          <div className="mx-auto max-w-md rounded-3xl bg-white p-10 text-center soft-shadow">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-100 text-red-600">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <h1 className="mt-4 text-xl font-bold">This link isn't valid</h1>
            <p className="mt-2 text-sm text-[#0f1020]/60">
              Double-check the submission code with the organizer.
            </p>
          </div>
        ) : submitted ? (
          <SuccessCard message={submitted} eventName={event.name} />
        ) : (
          <>
            <div className="mb-8 flex items-center gap-6">
              <img
                src={submitIllustration}
                alt=""
                width={1024}
                height={1024}
                loading="lazy"
                className="hidden h-32 w-32 object-contain sm:block"
              />
              <div>
                <h1 className="text-3xl font-bold">Submit your project</h1>
                <p className="mt-1 text-sm text-[#0f1020]/60">
                  Share your innovation with the {event.name} organizers.
                </p>
              </div>
            </div>

            <form onSubmit={onSubmit} className="space-y-6 rounded-3xl bg-white p-6 sm:p-8 soft-shadow" noValidate>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Team name *" error={errors.team_name}>
                  <input value={form.team_name} onChange={(e) => upd("team_name", e.target.value)} className={inp(!!errors.team_name)} placeholder="Team Nebula" />
                </FormField>
                <FormField label="Leader name" error={errors.leader_name}>
                  <input value={form.leader_name} onChange={(e) => upd("leader_name", e.target.value)} className={inp(!!errors.leader_name)} placeholder="Ada Lovelace" />
                </FormField>
                <FormField label="Team email" error={errors.team_email}>
                  <input type="email" value={form.team_email} onChange={(e) => upd("team_email", e.target.value)} className={inp(!!errors.team_email)} placeholder="team@school.edu" />
                </FormField>
                <FormField label="Members (comma-separated)" error={errors.members}>
                  <input value={form.members} onChange={(e) => upd("members", e.target.value)} className={inp(!!errors.members)} placeholder="Alex, Priya, Jonas" />
                </FormField>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <FormField label="Project title *" error={errors.title}>
                  <input value={form.title} onChange={(e) => upd("title", e.target.value)} className={inp(!!errors.title)} placeholder="e.g. EcoTrack AI" />
                </FormField>
                <FormField label="Tagline" error={errors.tagline}>
                  <input value={form.tagline} onChange={(e) => upd("tagline", e.target.value)} className={inp(!!errors.tagline)} placeholder="One-sentence pitch" />
                </FormField>
                <FormField label="Problem statement" error={errors.problem_statement}>
                  <textarea rows={3} value={form.problem_statement} onChange={(e) => upd("problem_statement", e.target.value)} className={inp(!!errors.problem_statement)} placeholder="What problem does this solve?" />
                </FormField>
                <FormField label="Description *" hint="At least 20 characters" error={errors.description}>
                  <textarea rows={6} value={form.description} onChange={(e) => upd("description", e.target.value)} className={inp(!!errors.description)} placeholder="How does it work? What's the impact?" />
                </FormField>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="GitHub URL" error={errors.github_url}>
                  <input value={form.github_url} onChange={(e) => upd("github_url", e.target.value)} className={inp(!!errors.github_url)} placeholder="https://github.com/…" />
                </FormField>
                <FormField label="Demo URL" error={errors.demo_url}>
                  <input value={form.demo_url} onChange={(e) => upd("demo_url", e.target.value)} className={inp(!!errors.demo_url)} placeholder="https://…" />
                </FormField>
                <FormField label="Tech stack" error={errors.tech_stack}>
                  <input value={form.tech_stack} onChange={(e) => upd("tech_stack", e.target.value)} className={inp(!!errors.tech_stack)} placeholder="React, FastAPI, Postgres" />
                </FormField>
                <FormField label="Track" error={errors.track}>
                  <input value={form.track} onChange={(e) => upd("track", e.target.value)} className={inp(!!errors.track)} placeholder="e.g. AI for good" />
                </FormField>
              </div>

              {errors.form && (
                <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{errors.form}</div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn-gradient btn-gradient-hover flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold disabled:opacity-70"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />} Submit project
              </button>
              <p className="text-center text-xs text-[#0f1020]/50">
                Your submission will be evaluated by AI and reviewed by the organizer.
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

function FormField({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#0f1020]/60">{label}</span>
        {hint && <span className="text-[10px] text-[#0f1020]/40">{hint}</span>}
      </div>
      {children}
      {error && <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>}
    </label>
  );
}

function inp(hasError: boolean) {
  return `w-full rounded-xl border-2 bg-white px-3.5 py-2.5 text-sm outline-none transition placeholder:text-[#0f1020]/30 focus:border-[#7c3aed] ${
    hasError ? "border-red-400" : "border-[#0f1020]/10"
  }`;
}

function SuccessCard({ message, eventName }: { message: string; eventName: string }) {
  return (
    <div className="mx-auto max-w-md rounded-3xl bg-white p-10 text-center soft-shadow">
      <div className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-emerald-100 text-emerald-600">
        <CheckCircle2 className="h-8 w-8" />
      </div>
      <h2 className="mt-5 text-2xl font-bold">Project submitted!</h2>
      <p className="mt-2 text-sm text-[#0f1020]/70">{message}</p>
      <p className="mt-4 text-xs text-[#0f1020]/50">
        Your project is now in the queue for AI evaluation at{" "}
        <span className="font-semibold">{eventName}</span>.
      </p>
    </div>
  );
}