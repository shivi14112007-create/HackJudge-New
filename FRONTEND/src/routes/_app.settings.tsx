import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Save, KeyRound, User } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_app/settings")({
  head: () => ({ meta: [{ title: "Settings — HackJudge" }, { name: "description", content: "Update your organizer profile and password." }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { organizer, refresh } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (organizer) { setName(organizer.name); setEmail(organizer.email); }
  }, [organizer]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setMsg(null); setErr(null);
    try {
      await api("/api/organizer/me", { method: "PATCH", body: { name, email } });
      await refresh();
      setMsg("Profile updated.");
    } catch (x) {
      setErr(x instanceof ApiError ? x.message : "Update failed");
    } finally { setSaving(false); }
  }

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);
  const [pwSaving, setPwSaving] = useState(false);

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwSaving(true); setPwMsg(null); setPwErr(null);
    if (next.length < 8) { setPwErr("New password must be at least 8 characters"); setPwSaving(false); return; }
    try {
      await api("/api/organizer/password", { method: "POST", body: { current_password: current, new_password: next } });
      setCurrent(""); setNext("");
      setPwMsg("Password updated.");
    } catch (x) {
      setPwErr(x instanceof ApiError ? x.message : "Update failed");
    } finally { setPwSaving(false); }
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-3xl font-bold">Settings</h1>
      <p className="mt-1 text-sm text-[#0f1020]/60">Manage your organizer account.</p>

      <section className="mt-8 rounded-3xl border border-[#0f1020]/5 bg-white p-6 soft-shadow">
        <div className="flex items-center gap-2"><User className="h-4 w-4 text-[#7c3aed]" /><h2 className="text-lg font-bold">Profile</h2></div>
        <form onSubmit={saveProfile} className="mt-4 space-y-4">
          <Field label="Display name">
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border-2 border-[#0f1020]/10 px-3.5 py-2.5 text-sm outline-none focus:border-[#7c3aed]" />
          </Field>
          <Field label="Email">
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border-2 border-[#0f1020]/10 px-3.5 py-2.5 text-sm outline-none focus:border-[#7c3aed]" />
          </Field>
          {msg && <div className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{msg}</div>}
          {err && <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</div>}
          <button type="submit" disabled={saving} className="btn-gradient btn-gradient-hover inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-70">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save profile
          </button>
        </form>
      </section>

      <section className="mt-6 rounded-3xl border border-[#0f1020]/5 bg-white p-6 soft-shadow">
        <div className="flex items-center gap-2"><KeyRound className="h-4 w-4 text-[#7c3aed]" /><h2 className="text-lg font-bold">Password</h2></div>
        <form onSubmit={changePassword} className="mt-4 space-y-4">
          <Field label="Current password">
            <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} className="w-full rounded-xl border-2 border-[#0f1020]/10 px-3.5 py-2.5 text-sm outline-none focus:border-[#7c3aed]" />
          </Field>
          <Field label="New password">
            <input type="password" value={next} onChange={(e) => setNext(e.target.value)} className="w-full rounded-xl border-2 border-[#0f1020]/10 px-3.5 py-2.5 text-sm outline-none focus:border-[#7c3aed]" />
          </Field>
          {pwMsg && <div className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{pwMsg}</div>}
          {pwErr && <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{pwErr}</div>}
          <button type="submit" disabled={pwSaving} className="btn-gradient btn-gradient-hover inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-70">
            {pwSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Update password
          </button>
        </form>
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#0f1020]/60">{label}</span>
      {children}
    </label>
  );
}
