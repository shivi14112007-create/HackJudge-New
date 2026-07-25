import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { Bot, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { tokenStore } from "@/lib/api";
import { DEMO_TOKEN, resetDemoDb } from "@/lib/mock-backend";
import shieldImg from "@/assets/shield-lock.png";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Login — HackJudge" },
      { name: "description", content: "Sign in to your HackJudge organizer account." },
    ],
  }),
  component: LoginPage,
});

const schema = z.object({
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

function LoginPage() {
  const { login, organizer, loading, refresh } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  useEffect(() => {
    if (!loading && organizer) navigate({ to: "/events" });
  }, [loading, organizer, navigate]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse({ email, password });
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setErrors({ email: flat.email?.[0], password: flat.password?.[0] });
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await login(parsed.data.email, parsed.data.password);
      navigate({ to: "/events" });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Login failed. Try again.";
      setErrors({ form: msg });
    } finally {
      setSubmitting(false);
    }
  }

  async function startDemo(fresh: boolean) {
    setDemoLoading(true);
    try {
      if (fresh) resetDemoDb();
      tokenStore.set(DEMO_TOKEN);
      await refresh();
      navigate({ to: "/events" });
    } finally {
      setDemoLoading(false);
    }
  }

  return <AuthShell title="Welcome back" subtitle="Sign in to manage your hackathons.">
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field label="Email" error={errors.email}>
        <input
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputCls(!!errors.email)}
          placeholder="you@company.com"
        />
      </Field>
      <Field label="Password" error={errors.password}>
        <input
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputCls(!!errors.password)}
          placeholder="••••••••"
        />
      </Field>
      {errors.form && (
        <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{errors.form}</div>
      )}
      <button
        type="submit"
        disabled={submitting}
        className="btn-gradient btn-gradient-hover flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold disabled:opacity-70"
      >
        {submitting && <Loader2 className="h-4 w-4 animate-spin" />} Sign in
      </button>
      <p className="text-center text-sm text-[#0f1020]/60">
        New to HackJudge?{" "}
        <Link to="/register" className="font-semibold text-[#7c3aed] hover:underline">
          Create an account
        </Link>
      </p>
    </form>
    <div className="mt-6 rounded-2xl border border-dashed border-[#7c3aed]/30 bg-[#7c3aed]/5 p-4">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#7c3aed]">
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#7c3aed]" /> Try the demo
      </div>
      <p className="text-xs text-[#0f1020]/60">
        Skip signup and explore HackJudge with a preseeded event, 8 sample submissions, AI scores and a plagiarism flag.
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => startDemo(false)}
          disabled={demoLoading}
          className="flex-1 rounded-full bg-[#0f1020] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0f1020]/90 disabled:opacity-60"
        >
          {demoLoading ? "Loading…" : "Enter demo"}
        </button>
        <button
          type="button"
          onClick={() => startDemo(true)}
          disabled={demoLoading}
          className="rounded-full border border-[#0f1020]/15 px-4 py-2 text-xs font-semibold text-[#0f1020]/70 transition hover:bg-white disabled:opacity-60"
        >
          Reset & enter
        </button>
      </div>
    </div>
  </AuthShell>;
}

/* Shared UI */
export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f8f7fc] px-6 py-12">
      <div className="pointer-events-none absolute -left-32 top-10 h-96 w-96 rounded-full bg-[#7c3aed]/15 blur-3xl" />
      <div className="pointer-events-none absolute -right-32 bottom-10 h-96 w-96 rounded-full bg-[#ec4899]/15 blur-3xl" />
      <Link to="/" className="relative z-10 inline-flex items-center gap-2">
        <div className="grid h-9 w-9 place-items-center rounded-xl btn-gradient">
          <Bot className="h-5 w-5 text-white" />
        </div>
        <span className="text-lg font-bold tracking-tight text-[#0f1020]">HackJudge</span>
      </Link>
      <div className="relative z-10 mx-auto mt-10 grid max-w-5xl grid-cols-1 items-center gap-10 md:grid-cols-2">
        <div className="hidden justify-center md:flex">
          <img
            src={shieldImg}
            alt=""
            width={1024}
            height={1024}
            loading="lazy"
            className="h-80 w-80 object-contain anim-float"
          />
        </div>
        <div className="rounded-3xl bg-white p-8 soft-shadow">
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="mt-1 text-sm text-[#0f1020]/60">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#0f1020]/60">
        {label}
      </span>
      {children}
      {error && <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>}
    </label>
  );
}

export function inputCls(hasError: boolean) {
  return `w-full rounded-xl border-2 bg-white px-3.5 py-2.5 text-sm outline-none transition placeholder:text-[#0f1020]/30 focus:border-[#7c3aed] ${
    hasError ? "border-red-400" : "border-[#0f1020]/10"
  }`;
}