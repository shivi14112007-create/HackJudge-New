import { createFileRoute, useParams, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Bot, Check, Loader2, Users } from "lucide-react";
import { z } from "zod";
import { api, ApiError } from "@/lib/api";
import type { PublicEvent, TeamOut } from "@/lib/types";

export const Route = createFileRoute("/register/$code")({
  head: () => ({ meta: [{ title: "Register your team — HackJudge" }, { name: "description", content: "Register your hackathon team." }] }),
  component: RegisterTeamPage,
});

const schema = z.object({
  name: z.string().trim().min(2, "Team name is required").max(80),
  leader_name: z.string().trim().min(2, "Leader name is required").max(80),
  email: z.string().trim().email("Enter a valid email"),
  phone: z.string().trim().min(6, "Enter a valid phone").max(30),
  college: z.string().trim().min(2, "College / organization is required").max(120),
  members: z.string().trim().max(500).optional(),
});

function RegisterTeamPage() {
  const { code } = useParams({ from: "/register/$code" });
  const [ev, setEv] = useState<PublicEvent | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [form, setForm] = useState({ name: "", leader_name: "", email: "", phone: "", college: "", members: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form | "form", string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<TeamOut | null>(null);

  useEffect(() => {
    (async () => {
      try { setEv(await api<PublicEvent>(`/api/events/${code}`, { auth: false })); }
      catch (e) { if (e instanceof ApiError && e.status === 404) setNotFound(true); }
    })();
  }, [code]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setErrors(Object.fromEntries(Object.entries(flat).map(([k, v]) => [k, v?.[0]])) as never);
      return;
    }
    setErrors({}); setSubmitting(true);
    try {
      const team = await api<TeamOut>(`/api/events/${code}/register`, { method: "POST", body: parsed.data, auth: false });
      setDone(team);
    } catch (x) {
      setErrors({ form: x instanceof ApiError ? x.message : "Registration failed" });
    } finally { setSubmitting(false); }
  }

  if (notFound) return <Shell><Msg title="Event not found" body={`No event exists for the code "${code}".`} /></Shell>;

  if (done) return (
    <Shell>
      <div className="text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-emerald-600"><Check className="h-7 w-7" /></div>
        <h1 className="mt-4 text-2xl font-bold">You're registered!</h1>
        <p className="mt-2 text-sm text-[#0f1020]/70">Save your team ID — you'll need it when submitting your project.</p>
        <div className="my-6 rounded-2xl bg-[#f8f7fc] p-6">
          <div className="text-xs font-semibold uppercase tracking-widest text-[#0f1020]/50">Team ID</div>
          <div className="mt-2 font-mono text-3xl font-bold tracking-widest text-[#7c3aed]">{done.team_id}</div>
        </div>
        <Link to="/submit/$code" params={{ code }} className="btn-gradient btn-gradient-hover inline-flex rounded-full px-6 py-2.5 text-sm font-semibold">
          Submit your project →
        </Link>
      </div>
    </Shell>
  );

  return (
    <Shell>
      <div className="mb-6 text-center">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#7c3aed]/10 px-3 py-1 text-xs font-semibold text-[#7c3aed]">
          <Users className="h-3.5 w-3.5" /> Team registration
        </div>
        <h1 className="mt-3 text-2xl font-bold">{ev?.name ?? "Loading event…"}</h1>
        <p className="mt-1 text-sm text-[#0f1020]/60">Hosted by {ev?.organizer_name ?? "…"}</p>
      </div>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <TxtField label="Team name *" value={form.name} onChange={(v) => setForm({ ...form, name: v })} error={errors.name} placeholder="Neon Foxes" />
        <TxtField label="Team leader *" value={form.leader_name} onChange={(v) => setForm({ ...form, leader_name: v })} error={errors.leader_name} placeholder="Ada Lovelace" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TxtField label="Email *" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} error={errors.email} placeholder="team@example.com" />
          <TxtField label="Phone *" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} error={errors.phone} placeholder="+1 555 1234" />
        </div>
        <TxtField label="College / organization *" value={form.college} onChange={(v) => setForm({ ...form, college: v })} error={errors.college} placeholder="MIT" />
        <TxtField label="Members (comma-separated)" value={form.members} onChange={(v) => setForm({ ...form, members: v })} error={errors.members} placeholder="Ada Chen, Jamie Wu, Priya Rao" />
        {errors.form && <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{errors.form}</div>}
        <button type="submit" disabled={submitting} className="btn-gradient btn-gradient-hover flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold disabled:opacity-70">
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />} Register team
        </button>
      </form>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f8f7fc] px-4 py-10">
      <div className="mx-auto max-w-lg">
        <Link to="/" className="mb-6 flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl btn-gradient"><Bot className="h-5 w-5 text-white" /></div>
          <span className="text-lg font-bold">HackJudge</span>
        </Link>
        <div className="rounded-3xl border border-[#0f1020]/5 bg-white p-8 soft-shadow">{children}</div>
      </div>
    </div>
  );
}

function Msg({ title, body }: { title: string; body: string }) {
  return (
    <div className="text-center">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-2 text-sm text-[#0f1020]/60">{body}</p>
    </div>
  );
}

function TxtField({ label, value, onChange, error, placeholder, type = "text" }: { label: string; value: string; onChange: (v: string) => void; error?: string; placeholder?: string; type?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#0f1020]/60">{label}</span>
      <input
        type={type} value={value} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-xl border-2 px-3.5 py-2.5 text-sm outline-none focus:border-[#7c3aed] ${error ? "border-red-300" : "border-[#0f1020]/10"}`}
      />
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  );
}
