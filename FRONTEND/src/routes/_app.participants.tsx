import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Loader2, Search, Users, Mail } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { ParticipantOut } from "@/lib/types";

export const Route = createFileRoute("/_app/participants")({
  head: () => ({ meta: [{ title: "Participants — HackJudge" }, { name: "description", content: "Everyone participating across your hackathons." }] }),
  component: ParticipantsPage,
});

function ParticipantsPage() {
  const [rows, setRows] = useState<ParticipantOut[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    (async () => {
      try {
        setRows(await api<ParticipantOut[]>("/api/me/participants"));
      } catch (e) {
        setError(e instanceof ApiError ? e.message : "Failed to load participants");
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    if (!rows) return null;
    if (!q) return rows;
    const s = q.toLowerCase();
    return rows.filter((r) => `${r.team_name} ${r.leader_name ?? ""} ${r.members ?? ""} ${r.event_name}`.toLowerCase().includes(s));
  }, [rows, q]);

  const totalTeams = rows?.length ?? 0;
  const totalMembers = rows?.reduce((a, r) => a + r.member_count, 0) ?? 0;

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <h1 className="text-3xl font-bold">Participants</h1>
      <p className="mt-1 text-sm text-[#0f1020]/60">Every team that has submitted across your events.</p>

      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
        <Stat label="Teams" value={totalTeams} tint="bg-[#ede9fe]" fg="#7c3aed" icon={Users} />
        <Stat label="Members" value={totalMembers} tint="bg-[#e0f2fe]" fg="#3b82f6" icon={Users} />
        <Stat label="Events involved" value={new Set(rows?.map((r) => r.event_code)).size} tint="bg-[#dcfce7]" fg="#10b981" icon={Users} />
      </div>

      <div className="mt-6 relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0f1020]/40" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search team, leader, members…"
          className="w-full rounded-xl border-2 border-[#0f1020]/10 bg-white pl-9 pr-3 py-2.5 text-sm outline-none focus:border-[#7c3aed]"
        />
      </div>

      {error && <div className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="mt-6 overflow-hidden rounded-3xl border border-[#0f1020]/5 bg-white soft-shadow">
        {!filtered ? (
          <div className="grid place-items-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#7c3aed]" /></div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-16 text-center text-sm text-[#0f1020]/60">No participants yet.</div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-[#0f1020]/5 bg-[#f8f7fc] text-left text-xs font-semibold uppercase tracking-wider text-[#0f1020]/50">
                <th className="px-6 py-3">Team</th>
                <th className="px-6 py-3">Leader</th>
                <th className="px-6 py-3">Members</th>
                <th className="px-6 py-3">Project</th>
                <th className="px-6 py-3">Event</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-b border-[#0f1020]/5 last:border-none hover:bg-[#f8f7fc]/50">
                  <td className="px-6 py-4">
                    <div className="font-semibold">{r.team_name}</div>
                    {r.team_email && (
                      <a href={`mailto:${r.team_email}`} className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#7c3aed] hover:underline">
                        <Mail className="h-3 w-3" /> {r.team_email}
                      </a>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm">{r.leader_name ?? "—"}</td>
                  <td className="px-6 py-4 text-sm text-[#0f1020]/70">
                    <span className="inline-flex rounded-full bg-[#7c3aed]/10 px-2 py-0.5 text-xs font-semibold text-[#7c3aed]">{r.member_count}</span>
                    <span className="ml-2 text-xs text-[#0f1020]/50">{r.members ?? ""}</span>
                  </td>
                  <td className="px-6 py-4">
                    <Link
                      to="/events/$code/projects/$id"
                      params={{ code: r.event_code, id: r.project_id }}
                      className="text-sm font-medium text-[#0f1020] hover:text-[#7c3aed]"
                    >
                      {r.project_title}
                    </Link>
                  </td>
                  <td className="px-6 py-4 text-sm text-[#0f1020]/70">{r.event_name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, tint, fg, icon: Icon }: { label: string; value: number; tint: string; fg: string; icon: typeof Users }) {
  return (
    <div className={`rounded-3xl p-5 soft-shadow ${tint}`}>
      <div className="grid h-10 w-10 place-items-center rounded-xl text-white" style={{ background: fg }}><Icon className="h-5 w-5" /></div>
      <div className="mt-4 text-3xl font-bold">{value}</div>
      <div className="mt-1 text-xs font-medium text-[#0f1020]/60">{label}</div>
    </div>
  );
}
