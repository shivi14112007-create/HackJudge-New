import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { AuthShell, Field, inputCls } from "./login";

export const Route = createFileRoute("/register/")({
  head: () => ({
    meta: [
      { title: "Create account — HackJudge" },
      { name: "description", content: "Create your HackJudge organizer account." },
    ],
  }),
  component: RegisterPage,
});

const schema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(8, "Use at least 8 characters"),
});

function RegisterPage() {
  const { register, organizer, loading } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string; form?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && organizer) navigate({ to: "/events" });
  }, [loading, organizer, navigate]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse({ name, email, password });
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setErrors({ name: flat.name?.[0], email: flat.email?.[0], password: flat.password?.[0] });
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await register(parsed.data.name, parsed.data.email, parsed.data.password);
      navigate({ to: "/events" });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Sign up failed. Try again.";
      setErrors({ form: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell title="Create your organizer account" subtitle="Free forever for small events.">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field label="Your name" error={errors.name}>
          <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls(!!errors.name)} placeholder="Ada Lovelace" />
        </Field>
        <Field label="Email" error={errors.email}>
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls(!!errors.email)} placeholder="you@company.com" />
        </Field>
        <Field label="Password" error={errors.password}>
          <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls(!!errors.password)} placeholder="At least 8 characters" />
        </Field>
        {errors.form && (
          <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{errors.form}</div>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="btn-gradient btn-gradient-hover flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold disabled:opacity-70"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />} Create account
        </button>
        <p className="text-center text-sm text-[#0f1020]/60">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-[#7c3aed] hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}