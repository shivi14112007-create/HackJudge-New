import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Loader2, TrendingUp, Trophy, Flag, Sparkles } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, Legend, CartesianGrid,
} from "recharts";
import { api, ApiError } from "@/lib/api";
import type { AnalyticsOut } from "@/lib/types";

export const Route = createFileRoute("/_app/events/$code/analytics")({
  head: () => ({ meta: [{ title: "Event analytics — HackJudge" }, { name: "description", content: "Analytics for a single hackathon event." }] }),
  component: EventAnalyticsPage,
});

const COLORS = ["#7c3aed", "#ec4899", "#3b82f6", "#10b981", "#f97316", "#eab308", "#06b6d4"];

function EventAnalyticsPage() {
  const { code } = useParams({ from: "/_app/events/$code/analytics" });
  const [data, setData] = useState<AnalyticsOut | null>(null);
  const [eventName, setEventName] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [d, meta] = await Promise.all([
          api<AnalyticsOut>(`/api/events/${code}/analytics`),
          api<{ name: string }>(`/api/events/${code}`, { auth: false }).catch(() => null),
        ]);
        setData(d);
        if (meta) setEventName(meta.name);
      } catch (e) { setError(e instanceof ApiError ? e.message : "Failed to load analytics"); }
    })();
  }, [code]);

  if (error) return <div className="p-10 rounded-xl bg-red-50 text-red-700 m-6">{error}</div>;
  if (!data) return <div className="grid min-h-[60vh] place-items-center"><Loader2 className="h-6 w-6 animate-spin text-[#7c3aed]" /></div>;

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <Link to="/events" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-[#0f1020]/60 hover:text-[#0f1020]">
        <ArrowLeft className="h-4 w-4" /> All events
      </Link>
      <h1 className="text-3xl font-bold">{eventName || "Event"} · analytics</h1>
      <p className="mt-1 text-sm text-[#0f1020]/60 font-mono">{code}</p>

      <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Kpi icon={Sparkles} label="Submissions" value={data.total_projects} tint="bg-[#ede9fe]" fg="#6366f1" />
        <Kpi icon={Trophy} label="Avg score" value={data.average_score.toFixed(1)} tint="bg-[#dcfce7]" fg="#10b981" />
        <Kpi icon={TrendingUp} label="Highest" value={(data.highest_score ?? 0).toFixed(1)} tint="bg-[#e0f2fe]" fg="#3b82f6" />
        <Kpi icon={Flag} label="Flagged" value={data.flagged_projects} tint="bg-[#fce7f3]" fg="#ec4899" />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Score distribution">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data.score_distribution}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="range" fontSize={12} /><YAxis fontSize={12} allowDecimals={false} /><Tooltip />
              <Bar dataKey="count" fill="#7c3aed" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Dimension averages">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={Object.entries(data.dimension_averages).map(([k, v]) => ({ dim: k.replace("_score", ""), avg: v }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="dim" fontSize={12} tickFormatter={(v) => v[0].toUpperCase() + v.slice(1)} /><YAxis fontSize={12} domain={[0, 10]} /><Tooltip />
              <Bar dataKey="avg" fill="#ec4899" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Submissions timeline">
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={data.submissions_over_time}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="date" fontSize={11} /><YAxis fontSize={12} allowDecimals={false} /><Tooltip />
              <Line type="monotone" dataKey="count" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Track distribution">
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={data.track_breakdown} dataKey="count" nameKey="track" outerRadius={80} label>
                {data.track_breakdown.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Legend /><Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, tint, fg }: { icon: typeof Trophy; label: string; value: number | string; tint: string; fg: string }) {
  return (
    <div className={`rounded-3xl p-5 soft-shadow ${tint}`}>
      <div className="grid h-10 w-10 place-items-center rounded-xl text-white" style={{ background: fg }}><Icon className="h-5 w-5" /></div>
      <div className="mt-4 text-3xl font-bold">{value}</div>
      <div className="mt-1 text-xs font-medium text-[#0f1020]/60">{label}</div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-[#0f1020]/5 bg-white p-6 soft-shadow">
      <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-[#0f1020]/60">{title}</h3>
      {children}
    </div>
  );
}
