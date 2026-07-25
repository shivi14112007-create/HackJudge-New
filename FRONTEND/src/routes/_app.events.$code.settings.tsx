import { createFileRoute, Link, useParams, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2, Save, Lock, Trash2, RefreshCw, Upload, Download, FileSpreadsheet, Sparkles, Users } from "lucide-react";
import * as XLSX from "xlsx";
import { api, ApiError } from "@/lib/api";
import type { EventSummary } from "@/lib/types";

export const Route = createFileRoute("/_app/events/$code/settings")({
  head: () => ({ meta: [{ title: "Event settings — HackJudge" }, { name: "description", content: "Manage this event's settings." }] }),
  component: EventSettingsPage,
});

type ManualRow = { key: string; score: number };
type UploadResult = { matched: number; total: number; unmatched: string[] };

function EventSettingsPage() {
  const { code } = useParams({ from: "/_app/events/$code/settings" });
  const navigate = useNavigate();
  const [ev, setEv] = useState<EventSummary | null>(null);
  const [name, setName] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [aiWeight, setAiWeight] = useState(100);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savingWeight, setSavingWeight] = useState(false);
  const [busy, setBusy] = useState<"close" | "delete" | "reset" | null>(null);

  // manual scores upload state
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<ManualRow[] | null>(null);
  const [parseErr, setParseErr] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<UploadResult | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const meta = await api<EventSummary>(`/api/events/${code}`, { auth: false });
        setEv(meta);
        setName(meta.name);
        setStart(meta.start_date ? meta.start_date.slice(0, 10) : "");
        setEnd(meta.end_date ? meta.end_date.slice(0, 10) : "");
        setAiWeight(typeof meta.ai_weight === "number" ? meta.ai_weight : 100);
      } catch (e) { setErr(e instanceof ApiError ? e.message : "Failed to load event"); }
    })();
  }, [code]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setMsg(null); setErr(null);
    try {
      await api(`/api/events/${code}`, { method: "PATCH", body: { name, start_date: start || null, end_date: end || null } });
      setMsg("Event updated.");
    } catch (x) { setErr(x instanceof ApiError ? x.message : "Update failed"); }
    finally { setSaving(false); }
  }

  async function saveWeight() {
    setSavingWeight(true); setMsg(null); setErr(null);
    try {
      await api(`/api/events/${code}`, { method: "PATCH", body: { ai_weight: aiWeight } });
      setMsg(`Scoring blend saved: ${aiWeight}% AI · ${100 - aiWeight}% manual.`);
    } catch (x) { setErr(x instanceof ApiError ? x.message : "Update failed"); }
    finally { setSavingWeight(false); }
  }

  async function close() {
    if (!confirm("Close this event to new submissions?")) return;
    setBusy("close"); setErr(null);
    try {
      await api(`/api/events/${code}/close`, { method: "POST" });
      setMsg("Event closed.");
    } catch (x) { setErr(x instanceof ApiError ? x.message : "Failed"); }
    finally { setBusy(null); }
  }

  async function reset() {
    if (!confirm("Reset demo data? All teams and projects in this event will be deleted.")) return;
    setBusy("reset"); setErr(null);
    try {
      const r = await api<{ deleted_teams: number; message?: string }>(`/api/events/${code}/reset-demo-data`, { method: "POST" });
      setMsg(r.message ?? `Deleted ${r.deleted_teams} teams.`);
    } catch (x) { setErr(x instanceof ApiError ? x.message : "Failed"); }
    finally { setBusy(null); }
  }

  async function del() {
    if (!confirm(`Delete "${name}"? This can't be undone.`)) return;
    setBusy("delete"); setErr(null);
    try {
      await api(`/api/events/${code}`, { method: "DELETE" });
      navigate({ to: "/events" });
    } catch (x) { setErr(x instanceof ApiError ? x.message : "Failed"); setBusy(null); }
  }

  async function onFile(f: File) {
    setParseErr(null); setParsed(null); setUploadResult(null);
    try {
      const buf = await f.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      if (!sheet) throw new Error("No sheet found in file.");
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
      const rows: ManualRow[] = [];
      for (const row of json) {
        const keys = Object.keys(row);
        // find team / name column and score column, case-insensitive
        const nameKey = keys.find((k) => /team|name|project|title|id/i.test(k));
        const scoreKey = keys.find((k) => /score|rating|points|marks/i.test(k));
        if (!nameKey || !scoreKey) continue;
        const key = String(row[nameKey] ?? "").trim();
        const raw = String(row[scoreKey] ?? "").trim();
        const score = Number(raw);
        if (!key || !Number.isFinite(score)) continue;
        rows.push({ key, score });
      }
      if (rows.length === 0) throw new Error("Couldn't find any rows. Expected columns like 'Team' and 'Score'.");
      setParsed(rows);
    } catch (e) {
      setParseErr(e instanceof Error ? e.message : "Failed to parse file");
    }
  }

  async function upload() {
    if (!parsed) return;
    setUploading(true); setErr(null); setMsg(null);
    try {
      const r = await api<UploadResult>(`/api/events/${code}/manual-scores`, {
        method: "POST", body: { scores: parsed },
      });
      setUploadResult(r);
      setMsg(`Applied ${r.matched} of ${r.total} manual scores. Totals recomputed using the current blend.`);
    } catch (x) { setErr(x instanceof ApiError ? x.message : "Upload failed"); }
    finally { setUploading(false); }
  }

  async function clearManual() {
    if (!confirm("Clear all manual judge scores for this event?")) return;
    setUploading(true); setErr(null); setMsg(null);
    try {
      await api(`/api/events/${code}/manual-scores`, { method: "POST", body: { clear: true } });
      setParsed(null); setUploadResult(null);
      if (fileRef.current) fileRef.current.value = "";
      setMsg("Manual scores cleared. Totals now reflect AI scoring only.");
    } catch (x) { setErr(x instanceof ApiError ? x.message : "Failed"); }
    finally { setUploading(false); }
  }

  function downloadTemplate() {
    const rows = [
      { Team: "Neon Foxes", Score: 8.5 },
      { Team: "Byte Bandits", Score: 7.2 },
    ];
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Manual scores");
    XLSX.writeFile(wb, `${code}-manual-scores-template.xlsx`);
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <Link to="/events" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-[#0f1020]/60 hover:text-[#0f1020]">
        <ArrowLeft className="h-4 w-4" /> All events
      </Link>
      <h1 className="text-3xl font-bold">{ev?.name || "Event"} · settings</h1>
      <p className="mt-1 text-sm text-[#0f1020]/60 font-mono">{code}</p>

      {msg && <div className="mt-4 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{msg}</div>}
      {err && <div className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</div>}

      <section className="mt-8 rounded-3xl border border-[#0f1020]/5 bg-white p-6 soft-shadow">
        <h2 className="text-lg font-bold">General</h2>
        <form onSubmit={save} className="mt-4 space-y-4">
          <Field label="Event name">
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border-2 border-[#0f1020]/10 px-3.5 py-2.5 text-sm outline-none focus:border-[#7c3aed]" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start date"><input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="w-full rounded-xl border-2 border-[#0f1020]/10 px-3 py-2.5 text-sm outline-none focus:border-[#7c3aed]" /></Field>
            <Field label="End date"><input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="w-full rounded-xl border-2 border-[#0f1020]/10 px-3 py-2.5 text-sm outline-none focus:border-[#7c3aed]" /></Field>
          </div>
          <button type="submit" disabled={saving} className="btn-gradient btn-gradient-hover inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-70">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save changes
          </button>
        </form>
      </section>

      {/* Scoring blend */}
      <section className="mt-6 rounded-3xl border border-[#0f1020]/5 bg-white p-6 soft-shadow">
        <h2 className="text-lg font-bold">Final score calculation</h2>
        <p className="mt-1 text-xs text-[#0f1020]/60">
          Choose how much the AI evaluator and the manual judge scores contribute to each project's final total.
          Totals recompute for every project as soon as you save.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-700"><Sparkles className="h-4 w-4" /> AI</div>
            <div className="mt-1 text-3xl font-extrabold tabular-nums text-indigo-900">{aiWeight}%</div>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-700"><Users className="h-4 w-4" /> Manual judge</div>
            <div className="mt-1 text-3xl font-extrabold tabular-nums text-amber-900">{100 - aiWeight}%</div>
          </div>
        </div>

        <input
          type="range" min={0} max={100} step={5} value={aiWeight}
          onChange={(e) => setAiWeight(Number(e.target.value))}
          className="mt-5 w-full accent-[#7c3aed]"
        />
        <div className="mt-1 flex justify-between text-[10px] font-semibold uppercase tracking-wider text-[#0f1020]/50">
          <span>0% AI · 100% manual</span>
          <span>100% AI · 0% manual</span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {[0, 25, 50, 75, 100].map((v) => (
            <button
              key={v}
              onClick={() => setAiWeight(v)}
              className={`rounded-full border-2 px-3 py-1 text-xs font-semibold transition ${aiWeight === v ? "border-[#7c3aed] bg-[#7c3aed] text-white" : "border-[#0f1020]/10 hover:border-[#0f1020]/30"}`}
            >
              {v}% AI
            </button>
          ))}
          <button
            onClick={saveWeight} disabled={savingWeight}
            className="btn-gradient btn-gradient-hover ml-auto inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold disabled:opacity-70"
          >
            {savingWeight ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save blend
          </button>
        </div>
      </section>

      {/* Manual scores upload */}
      <section className="mt-6 rounded-3xl border border-[#0f1020]/5 bg-white p-6 soft-shadow">
        <h2 className="text-lg font-bold">Upload manual judge scores</h2>
        <p className="mt-1 text-xs text-[#0f1020]/60">
          Upload an Excel (.xlsx / .xls) or CSV file. We look for a column named <b>Team</b>
          {" "}(or Team ID / Project / Title) and a column named <b>Score</b> (0–10).
          Rows are matched to submitted projects by team name, team ID, project title, or ID.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-full border-2 border-[#0f1020]/10 px-4 py-2 text-sm font-semibold hover:border-[#7c3aed]"
          >
            <Upload className="h-4 w-4" /> Choose file
          </button>
          <button
            onClick={downloadTemplate}
            className="inline-flex items-center gap-2 rounded-full border-2 border-[#0f1020]/10 px-4 py-2 text-sm font-semibold hover:border-[#0f1020]/30"
          >
            <Download className="h-4 w-4" /> Download template
          </button>
          <button
            onClick={clearManual} disabled={uploading}
            className="ml-auto inline-flex items-center gap-2 rounded-full border-2 border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
          >
            <Trash2 className="h-4 w-4" /> Clear manual scores
          </button>
          <input
            ref={fileRef} type="file" accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); }}
          />
        </div>

        {parseErr && <div className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{parseErr}</div>}

        {parsed && (
          <div className="mt-4 rounded-2xl border border-[#0f1020]/10 bg-[#faf9ff] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <FileSpreadsheet className="h-4 w-4 text-[#7c3aed]" /> Preview · {parsed.length} rows
            </div>
            <div className="mt-3 max-h-56 overflow-auto rounded-xl border border-[#0f1020]/10 bg-white">
              <table className="w-full text-sm">
                <thead className="bg-[#0f1020]/5 text-[11px] font-semibold uppercase tracking-wider text-[#0f1020]/60">
                  <tr><th className="px-3 py-2 text-left">Team / Project</th><th className="px-3 py-2 text-right">Score</th></tr>
                </thead>
                <tbody>
                  {parsed.slice(0, 25).map((r, i) => (
                    <tr key={i} className="border-t border-[#0f1020]/5">
                      <td className="px-3 py-1.5">{r.key}</td>
                      <td className="px-3 py-1.5 text-right font-semibold tabular-nums">{r.score.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {parsed.length > 25 && (
                <div className="border-t border-[#0f1020]/5 bg-[#0f1020]/5 px-3 py-1.5 text-center text-[11px] text-[#0f1020]/60">
                  …and {parsed.length - 25} more
                </div>
              )}
            </div>
            <button
              onClick={upload} disabled={uploading}
              className="btn-gradient btn-gradient-hover mt-4 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-70"
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Apply {parsed.length} manual scores
            </button>
          </div>
        )}

        {uploadResult && (
          <div className="mt-3 space-y-2 text-sm">
            <div className="text-emerald-700">Matched {uploadResult.matched} of {uploadResult.total} rows.</div>
            {uploadResult.unmatched.length > 0 && (
              <div className="rounded-xl bg-amber-50 px-3 py-2 text-amber-800">
                <div className="text-xs font-semibold uppercase tracking-wider">Unmatched ({uploadResult.unmatched.length})</div>
                <div className="mt-1 text-xs">{uploadResult.unmatched.slice(0, 10).join(", ")}{uploadResult.unmatched.length > 10 ? "…" : ""}</div>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="mt-6 rounded-3xl border border-[#0f1020]/5 bg-white p-6 soft-shadow">
        <h2 className="text-lg font-bold">Event lifecycle</h2>
        <p className="mt-1 text-xs text-[#0f1020]/60">Closing stops new submissions but keeps the dashboard viewable. Reset wipes demo data only.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button onClick={close} disabled={busy === "close"} className="inline-flex items-center gap-2 rounded-full border-2 border-[#0f1020]/10 px-4 py-2 text-sm font-semibold hover:border-[#0f1020]/30 disabled:opacity-60">
            {busy === "close" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />} Close event
          </button>
          {ev?.is_demo && (
            <button onClick={reset} disabled={busy === "reset"} className="inline-flex items-center gap-2 rounded-full border-2 border-amber-300 px-4 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-60">
              {busy === "reset" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Reset demo data
            </button>
          )}
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-red-200 bg-red-50/50 p-6">
        <h2 className="text-lg font-bold text-red-700">Danger zone</h2>
        <p className="mt-1 text-xs text-red-700/70">Deleting removes the event and all its teams & projects.</p>
        <button onClick={del} disabled={busy === "delete"} className="mt-4 inline-flex items-center gap-2 rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60">
          {busy === "delete" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Delete event
        </button>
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
