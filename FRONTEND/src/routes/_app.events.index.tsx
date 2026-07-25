import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Plus, Copy, Check, Loader2, Calendar, Trash2, X, Rocket } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { EventSummary } from "@/lib/types";

export const Route = createFileRoute("/_app/events/")({
  head: () => ({ meta: [{ title: "Events — HackJudge" }] }),
  component: EventsPage,
});

function EventsPage() {
  const [events, setEvents] = useState<EventSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openCreate, setOpenCreate] = useState(false);
  const [createdEvent, setCreatedEvent] = useState<EventSummary | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await api<EventSummary[]>("/api/events");
      setEvents(list);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to load events");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">My events</h1>
          <p className="mt-1 text-sm text-[#0f1020]/60">
            Manage your hackathons and submission links.
          </p>
        </div>
        <button
          onClick={() => setOpenCreate(true)}
          className="btn-gradient btn-gradient-hover inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold"
        >
          <Plus className="h-4 w-4" /> Create event
        </button>
      </div>

      {error && (
        <div className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <div className="mt-8 overflow-hidden rounded-3xl border border-[#0f1020]/5 bg-white soft-shadow">
        {events === null ? (
          <TableSkeleton />
        ) : events.length === 0 ? (
          <EmptyEvents onCreate={() => setOpenCreate(true)} />
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-[#0f1020]/5 bg-[#f8f7fc] text-left text-xs font-semibold uppercase tracking-wider text-[#0f1020]/50">
                <th className="px-6 py-3">Event</th>
                <th className="px-6 py-3">Submission code</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Projects</th>
                <th className="px-6 py-3">Created</th>
                <th className="px-6 py-3" />
              </tr>
            </thead>
            <tbody>
              {events.map((ev) => (
                <EventRow key={ev.id} event={ev} onDeleted={load} />
              ))}
            </tbody>
          </table>
        )}
      </div>

      {openCreate && (
        <CreateEventPanel
          onClose={() => setOpenCreate(false)}
          onCreated={(ev) => {
            setCreatedEvent(ev);
            setOpenCreate(false);
            void load();
          }}
        />
      )}

      {createdEvent && (
        <CreatedEventModal event={createdEvent} onClose={() => setCreatedEvent(null)} />
      )}
    </div>
  );
}

function EventRow({ event, onDeleted }: { event: EventSummary; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <tr className="border-b border-[#0f1020]/5 last:border-none hover:bg-[#f8f7fc]/50">
      <td className="px-6 py-4">
        <Link
          to="/events/$code/dashboard"
          params={{ code: event.submission_code }}
          className="font-semibold text-[#0f1020] hover:text-[#7c3aed]"
        >
          {event.name}
        </Link>
      </td>
      <td className="px-6 py-4">
        <CopyPill value={event.submission_code} />
      </td>
      <td className="px-6 py-4">
        <StatusBadge status={event.status} />
      </td>
      <td className="px-6 py-4 text-sm font-semibold">{event.project_count}</td>
      <td className="px-6 py-4 text-sm text-[#0f1020]/60">
        {new Date(event.created_at).toLocaleDateString()}
      </td>
      <td className="px-6 py-4 text-right">
        <button
          disabled={busy}
          onClick={async () => {
            if (!confirm(`Delete event "${event.name}"? This can't be undone.`)) return;
            setBusy(true);
            try {
              await api(`/api/events/${event.submission_code}`, { method: "DELETE" });
              onDeleted();
            } finally {
              setBusy(false);
            }
          }}
          className="rounded-lg p-2 text-[#0f1020]/40 transition hover:bg-red-50 hover:text-red-600"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
        </button>
      </td>
    </tr>
  );
}

export function CopyPill({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={(e) => {
        e.preventDefault();
        navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="inline-flex items-center gap-2 rounded-full bg-[#7c3aed]/10 px-3 py-1 font-mono text-xs font-semibold text-[#7c3aed] transition hover:bg-[#7c3aed]/15"
    >
      {value}
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
    </button>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    active: "bg-emerald-100 text-emerald-700",
    draft: "bg-[#0f1020]/10 text-[#0f1020]/60",
    ended: "bg-[#0f1020]/10 text-[#0f1020]/60",
    completed: "bg-blue-100 text-blue-700",
  };
  const cls = map[status.toLowerCase()] ?? "bg-[#7c3aed]/10 text-[#7c3aed]";
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${cls}`}>
      {status}
    </span>
  );
}

function TableSkeleton() {
  return (
    <div className="divide-y divide-[#0f1020]/5">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-6 py-4">
          <div className="h-4 w-40 animate-pulse rounded bg-[#0f1020]/5" />
          <div className="h-4 w-24 animate-pulse rounded bg-[#0f1020]/5" />
          <div className="h-4 w-16 animate-pulse rounded bg-[#0f1020]/5" />
          <div className="ml-auto h-4 w-20 animate-pulse rounded bg-[#0f1020]/5" />
        </div>
      ))}
    </div>
  );
}

function EmptyEvents({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <div
        className="grid h-20 w-20 place-items-center rounded-3xl"
        style={{ background: "linear-gradient(135deg, #6366f1, #ec4899)" }}
      >
        <Rocket className="h-9 w-9 text-white" />
      </div>
      <h2 className="mt-5 text-xl font-bold">No events yet</h2>
      <p className="mt-1 max-w-sm text-sm text-[#0f1020]/60">
        Create your first hackathon and share the submission link with your teams. Setup takes
        under a minute.
      </p>
      <button
        onClick={onCreate}
        className="btn-gradient btn-gradient-hover mt-6 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold"
      >
        <Plus className="h-4 w-4" /> Create your first event
      </button>
    </div>
  );
}

function CreateEventPanel({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (ev: EventSummary) => void;
}) {
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 3) {
      setError("Event name must be at least 3 characters");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const ev = await api<EventSummary>("/api/events", {
        method: "POST",
        body: {
          name: name.trim(),
          start_date: startDate || undefined,
          end_date: endDate || undefined,
        },
      });
      onCreated(ev);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't create event");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#0f1020]/40" onClick={onClose}>
      <div
        className="h-full w-full max-w-md overflow-y-auto bg-white p-8 shadow-2xl animate-in slide-in-from-right"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-bold">Create event</h2>
          <button onClick={onClose} className="rounded-lg p-1 hover:bg-[#0f1020]/5">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#0f1020]/60">
              Event name
            </span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="AI Innovation Challenge 2026"
              className="w-full rounded-xl border-2 border-[#0f1020]/10 px-3.5 py-2.5 text-sm outline-none focus:border-[#7c3aed]"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#0f1020]/60">
                Start date
              </span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border-2 border-[#0f1020]/10 px-3 py-2.5 text-sm outline-none focus:border-[#7c3aed]"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#0f1020]/60">
                End date
              </span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border-2 border-[#0f1020]/10 px-3 py-2.5 text-sm outline-none focus:border-[#7c3aed]"
              />
            </label>
          </div>
          {error && <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
          <button
            type="submit"
            disabled={submitting}
            className="btn-gradient btn-gradient-hover flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold disabled:opacity-70"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />} Create event
          </button>
        </form>
      </div>
    </div>
  );
}

function CreatedEventModal({ event, onClose }: { event: EventSummary; onClose: () => void }) {
  const submitUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/submit/${event.submission_code}`
      : `/submit/${event.submission_code}`;
  const [copied, setCopied] = useState(false);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#0f1020]/50 px-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-full bg-emerald-100 text-emerald-600">
            <Check className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Event created</h2>
            <p className="text-sm text-[#0f1020]/60">Share the code or QR with your teams.</p>
          </div>
        </div>

        <div className="my-6 rounded-2xl bg-[#f8f7fc] p-6 text-center">
          <div className="text-xs font-semibold uppercase tracking-widest text-[#0f1020]/50">
            Submission code
          </div>
          <div className="mt-2 font-mono text-3xl font-bold tracking-widest text-[#7c3aed]">
            {event.submission_code}
          </div>
          <div className="mt-5 flex justify-center">
            <div className="rounded-2xl bg-white p-3 soft-shadow">
              <QRCodeSVG value={submitUrl} size={140} bgColor="#ffffff" fgColor="#0f1020" />
            </div>
          </div>
          <div className="mt-4 truncate rounded-lg bg-white px-3 py-2 font-mono text-xs text-[#0f1020]/60">
            {submitUrl}
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => {
              navigator.clipboard.writeText(submitUrl);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="flex-1 rounded-full border-2 border-[#0f1020]/10 py-2.5 text-sm font-semibold transition hover:border-[#0f1020]/30"
          >
            {copied ? "Copied!" : "Copy link"}
          </button>
          <Link
            to="/events/$code/dashboard"
            params={{ code: event.submission_code }}
            className="btn-gradient btn-gradient-hover flex-1 rounded-full py-2.5 text-center text-sm font-semibold"
          >
            Open dashboard
          </Link>
        </div>
        <button
          onClick={onClose}
          className="mt-3 flex w-full items-center justify-center gap-1 text-xs text-[#0f1020]/50 hover:text-[#0f1020]"
        >
          <Calendar className="h-3.5 w-3.5" /> Back to events
        </button>
      </div>
    </div>
  );
}