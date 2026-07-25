import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, Copy, Check, Download, Share2, Users, Mail, Phone, GraduationCap, Loader2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { TeamOut } from "@/lib/types";
import { StatusBadge } from "./_app.events.index";

export const Route = createFileRoute("/_app/events/$code/teams")({
  head: () => ({ meta: [{ title: "Teams — HackJudge" }, { name: "description", content: "Registered teams for this event." }] }),
  component: TeamsPage,
});

function TeamsPage() {
  const { code } = useParams({ from: "/_app/events/$code/teams" });
  const [teams, setTeams] = useState<TeamOut[] | null>(null);
  const [eventName, setEventName] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [t, meta] = await Promise.all([
        api<TeamOut[]>(`/api/events/${code}/teams`),
        api<{ name: string }>(`/api/events/${code}`, { auth: false }).catch(() => null),
      ]);
      setTeams(t);
      if (meta) setEventName(meta.name);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to load teams");
    }
  }, [code]);

  useEffect(() => { void load(); }, [load]);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const regUrl = `${origin}/register/${code}`;
  const submitUrl = `${origin}/submit/${code}`;

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <Link to="/events" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-[#0f1020]/60 hover:text-[#0f1020]">
        <ArrowLeft className="h-4 w-4" /> All events
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{eventName || "Teams"}</h1>
          <div className="mt-2 flex items-center gap-3 text-sm text-[#0f1020]/60">
            <StatusBadge status="active" />
            <span className="font-mono text-xs">{code}</span>
          </div>
        </div>
      </div>

      {error && <div className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ShareCard title="Team registration link" url={regUrl} label="Share with teams to register first" filename={`register-${code}.svg`} />
        <ShareCard title="Project submission link" url={submitUrl} label="Registered teams submit their project here" filename={`submit-${code}.svg`} />
      </div>

      <div className="mt-8 overflow-hidden rounded-3xl border border-[#0f1020]/5 bg-white soft-shadow">
        <div className="border-b border-[#0f1020]/5 px-6 py-4">
          <h2 className="text-lg font-bold">Registered teams</h2>
          <p className="text-xs text-[#0f1020]/60">{teams?.length ?? 0} team{(teams?.length ?? 0) === 1 ? "" : "s"}</p>
        </div>
        {!teams ? (
          <div className="grid place-items-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#7c3aed]" /></div>
        ) : teams.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <div className="grid h-16 w-16 place-items-center rounded-3xl bg-[#ede9fe] text-[#7c3aed]"><Users className="h-8 w-8" /></div>
            <h3 className="mt-4 text-lg font-bold">No teams yet</h3>
            <p className="mt-1 text-sm text-[#0f1020]/60">Share the registration link above.</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-[#0f1020]/5 bg-[#f8f7fc] text-left text-xs font-semibold uppercase tracking-wider text-[#0f1020]/50">
                <th className="px-6 py-3">Team</th>
                <th className="px-6 py-3">Leader</th>
                <th className="px-6 py-3">Contact</th>
                <th className="px-6 py-3">College</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {teams.map((t) => (
                <tr key={t.id} className="border-b border-[#0f1020]/5 last:border-none hover:bg-[#f8f7fc]/50">
                  <td className="px-6 py-4">
                    <div className="font-semibold">{t.name}</div>
                    <div className="mt-0.5 font-mono text-[10px] uppercase text-[#0f1020]/50">{t.team_id}</div>
                    <div className="mt-1 text-xs text-[#0f1020]/60">{t.member_count} member{t.member_count === 1 ? "" : "s"}</div>
                  </td>
                  <td className="px-6 py-4 text-sm">{t.leader_name ?? "—"}</td>
                  <td className="px-6 py-4 text-xs text-[#0f1020]/70 space-y-1">
                    {t.email && <div className="flex items-center gap-1"><Mail className="h-3 w-3" /> {t.email}</div>}
                    {t.phone && <div className="flex items-center gap-1"><Phone className="h-3 w-3" /> {t.phone}</div>}
                  </td>
                  <td className="px-6 py-4 text-sm text-[#0f1020]/70">
                    {t.college ? (<span className="inline-flex items-center gap-1"><GraduationCap className="h-3 w-3" /> {t.college}</span>) : "—"}
                  </td>
                  <td className="px-6 py-4"><StatusBadge status={t.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function ShareCard({ title, url, label, filename }: { title: string; url: string; label: string; filename: string }) {
  const [copied, setCopied] = useState(false);
  const qrId = `qr-${filename}`;

  function copy() { navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); }
  async function share() {
    if (navigator.share) { try { await navigator.share({ title, url }); } catch { /* cancelled */ } }
    else copy();
  }
  function download() {
    const svg = document.getElementById(qrId);
    if (!svg) return;
    const src = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([src], { type: "image/svg+xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = filename; a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="rounded-3xl border border-[#0f1020]/5 bg-white p-6 soft-shadow">
      <h3 className="text-sm font-bold uppercase tracking-wider text-[#0f1020]/60">{title}</h3>
      <p className="mt-1 text-xs text-[#0f1020]/60">{label}</p>
      <div className="mt-4 flex items-center gap-5">
        <div className="rounded-2xl bg-[#f8f7fc] p-3">
          <QRCodeSVG id={qrId} value={url} size={128} bgColor="transparent" fgColor="#0f1020" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate rounded-lg bg-[#f8f7fc] px-3 py-2 font-mono text-xs text-[#0f1020]/70">{url}</div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={copy} className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0f1020]/10 px-3 py-1.5 text-xs font-semibold hover:border-[#7c3aed] hover:text-[#7c3aed]">
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />} {copied ? "Copied" : "Copy"}
            </button>
            <button onClick={share} className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0f1020]/10 px-3 py-1.5 text-xs font-semibold hover:border-[#7c3aed] hover:text-[#7c3aed]">
              <Share2 className="h-3 w-3" /> Share
            </button>
            <button onClick={download} className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0f1020]/10 px-3 py-1.5 text-xs font-semibold hover:border-[#7c3aed] hover:text-[#7c3aed]">
              <Download className="h-3 w-3" /> QR
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
