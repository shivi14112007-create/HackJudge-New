import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { tokenStore } from "@/lib/api";
import { DEMO_TOKEN, resetDemoDb } from "@/lib/mock-backend";
import { motion, useScroll, useTransform } from "motion/react";
import {
  Play,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  ShieldCheck,
  Gauge,
  Users,
  Bot,
  Trophy,
  BarChart3,
  MessageSquare,
  Zap,
  CheckCircle2,
  Twitter,
  Github,
  Linkedin,
  Rocket,
} from "lucide-react";
import robotMascot from "@/assets/robot-mascot.png";
import floatingShapes from "@/assets/floating-shapes.png";
import rocketImg from "@/assets/rocket.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "HackJudge — AI-powered hackathon judging for organizers" },
      {
        name: "description",
        content:
          "HackJudge helps hackathon organizers run fair, insightful judging at any scale with AI-assisted scoring, live leaderboards, and organizer analytics.",
      },
      { property: "og:title", content: "HackJudge — Fair judgments. Smarter insights." },
      {
        property: "og:description",
        content:
          "AI-powered judging platform for hackathon organizers. Fair scores, smarter insights, stronger events.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <Nav />
      <Hero />
      <FeatureStrip />
      <SimpleSteps />
      <StatsBar />
      <Testimonials />
      <Pricing />
      <ClosingCTA />
      <Footer />
    </div>
  );
}

/* ---------- Reusable reveal ---------- */
function Reveal({
  children,
  delay = 0,
  y = 24,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/* ---------- Nav ---------- */
function Nav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const links = ["Features", "For Organizers", "Demo", "Pricing", "Docs"];
  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled
          ? "bg-background/75 shadow-[0_4px_20px_-12px_rgba(10,10,26,0.15)] backdrop-blur-xl"
          : "bg-transparent"
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <Link to="/" className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl btn-gradient">
            <Bot className="h-5 w-5 text-white" />
          </div>
          <span className="text-lg font-bold tracking-tight">HackJudge</span>
        </Link>
        <nav className="hidden items-center gap-8 md:flex">
          {links.map((l) => (
            <a
              key={l}
              href={`#${l.toLowerCase().replace(/\s+/g, "-")}`}
              className="text-sm font-medium text-foreground/70 transition hover:text-foreground"
            >
              {l}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link
            to="/login"
            className="hidden rounded-full px-4 py-2 text-sm font-medium text-foreground/80 transition hover:bg-foreground/5 sm:block"
          >
            Login
          </Link>
          <Link
            to="/register"
            className="btn-gradient btn-gradient-hover rounded-full px-5 py-2.5 text-sm font-semibold"
          >
            Get Started Free
          </Link>
        </div>
      </div>
    </header>
  );
}

/* ---------- Hero ---------- */
function Hero() {
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const yShapes = useTransform(scrollYProgress, [0, 1], [0, -120]);
  const rotateShapes = useTransform(scrollYProgress, [0, 1], [0, 20]);

  function startDemo() {
    resetDemoDb();
    tokenStore.set(DEMO_TOKEN);
    navigate({ to: "/events" });
  }

  return (
    <section ref={ref} className="relative overflow-hidden pt-8 pb-24 md:pt-16 md:pb-40">
      {/* soft radial blob */}
      <div className="pointer-events-none absolute -left-40 top-10 h-[520px] w-[520px] rounded-full bg-primary/15 blur-3xl" />
      <div className="pointer-events-none absolute -right-32 top-40 h-[420px] w-[420px] rounded-full bg-[#7c3aed]/15 blur-3xl" />

      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-14 px-6 lg:grid-cols-[1.05fr_1fr]">
        {/* Left copy */}
        <div className="relative z-10">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-foreground/10 bg-white/70 px-4 py-1.5 text-xs font-semibold text-primary backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" /> Now with GPT-powered rubric scoring
            </span>
          </Reveal>
          <Reveal delay={0.08}>
            <h1 className="mt-6 text-[42px] font-bold leading-[1.05] tracking-tight sm:text-[56px] lg:text-[72px]">
              <span className="text-gradient-brand">Fair judgments.</span>
              <br />
              <span className="text-gradient-brand">Smarter insights.</span>
              <br />
              Stronger hackathons.
            </h1>
          </Reveal>
          <Reveal delay={0.16}>
            <p className="mt-6 max-w-xl text-lg text-foreground/70">
              HackJudge blends structured rubrics with AI-assisted scoring so organizers can
              run trustworthy judging — from a 50-person meetup to a 5,000-team global.
            </p>
          </Reveal>
          <Reveal delay={0.24}>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/register"
                className="btn-gradient btn-gradient-hover inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold"
              >
                Start your hackathon <ArrowRight className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={startDemo}
                className="group inline-flex items-center gap-2 rounded-full border-2 border-foreground/15 bg-white/60 px-6 py-3.5 text-sm font-semibold text-foreground backdrop-blur transition hover:border-foreground/40 hover:scale-[1.02] hover:shadow-lg"
              >
                <span className="grid h-6 w-6 place-items-center rounded-full btn-gradient">
                  <Play className="h-3 w-3 fill-white text-white" />
                </span>
                Watch demo
              </button>
            </div>
          </Reveal>
          <Reveal delay={0.32}>
            <div className="mt-10 flex items-center gap-4 text-xs text-foreground/50">
              <div className="flex -space-x-2">
                {["#4f46e5", "#6366f1", "#7c3aed", "#ec4899"].map((c) => (
                  <div
                    key={c}
                    className="h-7 w-7 rounded-full border-2 border-background"
                    style={{ background: c }}
                  />
                ))}
              </div>
              Trusted by 500+ hackathon organizers worldwide
            </div>
          </Reveal>
        </div>

        {/* Right visual */}
        <div className="relative">
          {/* floating shapes bg */}
          <motion.img
            src={floatingShapes}
            alt=""
            aria-hidden
            style={{ y: yShapes, rotate: rotateShapes }}
            className="pointer-events-none absolute -inset-10 h-[120%] w-[120%] object-contain opacity-90"
          />

          {/* dashboard mock card */}
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="anim-float relative z-10 rounded-3xl bg-card p-5 soft-shadow"
          >
            <div className="flex items-center justify-between border-b border-foreground/5 pb-3">
              <div className="flex items-center gap-2">
                <div className="h-2.5 w-2.5 rounded-full bg-[#ec4899]" />
                <div className="h-2.5 w-2.5 rounded-full bg-[#f97316]" />
                <div className="h-2.5 w-2.5 rounded-full bg-[#10b981]" />
              </div>
              <span className="text-xs font-semibold text-foreground/50">
                Judging · Round 2
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3">
              {[
                { label: "Submissions", val: "412", tone: "bg-primary/10 text-primary" },
                { label: "Scored", val: "308", tone: "bg-[#10b981]/10 text-[#10b981]" },
                { label: "Avg. score", val: "8.4", tone: "bg-[#ec4899]/10 text-[#ec4899]" },
              ].map((t) => (
                <div key={t.label} className={`rounded-xl p-3 ${t.tone}`}>
                  <div className="text-[10px] font-semibold uppercase tracking-wider opacity-70">
                    {t.label}
                  </div>
                  <div className="mt-1 text-2xl font-bold">{t.val}</div>
                </div>
              ))}
            </div>

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-foreground/60">
                <span>Live leaderboard</span>
                <span className="flex items-center gap-1 text-[#10b981]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#10b981]" />
                  Live
                </span>
              </div>
              <ul className="space-y-2">
                {[
                  { rank: 1, name: "Team Nebula", score: 9.4, color: "#4f46e5" },
                  { rank: 2, name: "Prompt Pilots", score: 9.1, color: "#7c3aed" },
                  { rank: 3, name: "QuantumLoop", score: 8.8, color: "#6366f1" },
                  { rank: 4, name: "Byte Foundry", score: 8.5, color: "#ec4899" },
                ].map((t) => (
                  <li
                    key={t.rank}
                    className="flex items-center gap-3 rounded-xl bg-background p-2.5"
                  >
                    <div
                      className="grid h-7 w-7 place-items-center rounded-lg text-xs font-bold text-white"
                      style={{ background: t.color }}
                    >
                      {t.rank}
                    </div>
                    <div className="flex-1 text-sm font-semibold">{t.name}</div>
                    <div className="text-sm font-bold text-foreground/80">{t.score}</div>
                    <div className="h-1.5 w-16 overflow-hidden rounded-full bg-foreground/5">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${t.score * 10}%`, background: t.color }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>

          {/* mascot */}
          <motion.img
            src={robotMascot}
            alt="HackJudge mascot holding a trophy"
            width={1024}
            height={1024}
            className="anim-float-alt pointer-events-none absolute -right-6 -bottom-16 z-20 h-56 w-56 object-contain sm:h-72 sm:w-72 lg:-right-14 lg:-bottom-20"
          />
        </div>
      </div>
    </section>
  );
}

/* ---------- Feature strip ---------- */
const FEATURES = [
  {
    icon: Bot,
    title: "AI Rubric Scoring",
    desc: "GPT-assisted scoring calibrated to your rubric.",
  },
  {
    icon: ShieldCheck,
    title: "Bias Detection",
    desc: "Surface outlier judges and flag inconsistencies.",
  },
  {
    icon: BarChart3,
    title: "Live Analytics",
    desc: "Track submissions, scoring pace and coverage.",
  },
  {
    icon: MessageSquare,
    title: "Rich Feedback",
    desc: "Auto-summarized comments for every team.",
  },
  {
    icon: Zap,
    title: "1-Click Setup",
    desc: "Import Devpost, DoraHacks or a CSV in minutes.",
  },
];

function FeatureStrip() {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const scrollBy = (dir: number) => {
    scrollerRef.current?.scrollBy({ left: dir * 340, behavior: "smooth" });
  };
  return (
    <section id="features" className="relative py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-6">
        <div className="flex items-end justify-between gap-8">
          <Reveal>
            <div>
              <p className="text-sm font-semibold uppercase tracking-widest text-primary">
                Built for organizers
              </p>
              <h2 className="mt-3 max-w-2xl text-3xl font-bold sm:text-5xl">
                Every part of judging, quietly automated.
              </h2>
            </div>
          </Reveal>
          <div className="hidden gap-2 md:flex">
            <button
              aria-label="Scroll left"
              onClick={() => scrollBy(-1)}
              className="grid h-11 w-11 place-items-center rounded-full border border-foreground/10 bg-card transition hover:scale-105 hover:shadow-lg"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              aria-label="Scroll right"
              onClick={() => scrollBy(1)}
              className="grid h-11 w-11 place-items-center rounded-full border border-foreground/10 bg-card transition hover:scale-105 hover:shadow-lg"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth px-6 pb-6 md:mx-auto md:max-w-7xl"
        style={{ scrollbarWidth: "none" }}
      >
        {FEATURES.map((f, i) => {
          const Icon = f.icon;
          return (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.35, delay: i * 0.08 }}
              className="group relative min-w-[280px] max-w-[300px] shrink-0 snap-start rounded-3xl p-6 text-white soft-shadow transition hover:-translate-y-1"
              style={{ background: "linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)" }}
            >
              <div className="mb-14 grid h-12 w-12 place-items-center rounded-2xl bg-white/20 backdrop-blur">
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="text-2xl font-bold">{f.title}</h3>
              <p className="mt-2 text-sm text-white/85">{f.desc}</p>
              <div className="mt-6 flex items-center gap-1 text-xs font-semibold opacity-80 transition group-hover:gap-2 group-hover:opacity-100">
                Learn more <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </motion.div>
          );
        })}
        <div className="w-4 shrink-0" />
      </div>
    </section>
  );
}

/* ---------- Simple steps ---------- */
const STEPS = [
  { n: 1, title: "Set your rubric", desc: "Pick a template or design your own." },
  { n: 2, title: "Invite judges", desc: "Bulk-invite by email or magic link." },
  { n: 3, title: "Score with AI", desc: "AI drafts scores judges refine." },
  { n: 4, title: "Announce winners", desc: "Publish leaderboards and feedback." },
];
function SimpleSteps() {
  return (
    <section
      id="for-organizers"
      className="relative overflow-hidden py-24"
      style={{
        background: "linear-gradient(135deg, #0a0a1a 0%, #1e1e5a 55%, #4f46e5 100%)",
      }}
    >
      <img
        src={floatingShapes}
        aria-hidden
        alt=""
        className="anim-spin-slow pointer-events-none absolute -left-32 top-10 h-96 w-96 opacity-20"
      />
      <img
        src={floatingShapes}
        aria-hidden
        alt=""
        className="anim-float pointer-events-none absolute -right-24 bottom-0 h-80 w-80 opacity-25"
      />

      <div className="relative mx-auto max-w-7xl px-6 text-white">
        <Reveal>
          <p className="text-sm font-semibold uppercase tracking-widest text-white/70">
            How it works
          </p>
          <h2 className="mt-3 max-w-2xl text-3xl font-bold sm:text-5xl">
            From rubric to winners in four steps.
          </h2>
        </Reveal>

        <div className="relative mt-16">
          {/* dashed line */}
          <div
            aria-hidden
            className="absolute left-8 right-8 top-8 hidden border-t-2 border-dashed border-white/30 md:block"
          />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-4">
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 0.08}>
                <div className="relative rounded-3xl bg-white/10 p-6 backdrop-blur transition hover:-translate-y-1 hover:bg-white/15">
                  <div className="mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-white text-2xl font-bold text-primary soft-shadow">
                    {s.n}
                  </div>
                  <h3 className="text-xl font-bold">{s.title}</h3>
                  <p className="mt-2 text-sm text-white/75">{s.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Stats ---------- */
const STATS = [
  { icon: Trophy, val: "500+", label: "Hackathons hosted", tint: "#ede9fe", fg: "#4f46e5" },
  { icon: Sparkles, val: "10,000+", label: "Projects evaluated", tint: "#ede9fe", fg: "#7c3aed" },
  { icon: Users, val: "50,000+", label: "Participants judged", tint: "#ede9fe", fg: "#6366f1" },
  { icon: Gauge, val: "99.8%", label: "Accuracy rate", tint: "#ede9fe", fg: "#4f46e5" },
];
function StatsBar() {
  return (
    <section className="py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-6">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6">
          {STATS.map((s, i) => {
            const Icon = s.icon;
            return (
              <Reveal key={s.label} delay={i * 0.08}>
                <div
                  className="rounded-3xl p-6 soft-shadow transition hover:-translate-y-1"
                  style={{ background: s.tint }}
                >
                  <div
                    className="grid h-11 w-11 place-items-center rounded-xl"
                    style={{ background: s.fg, color: "white" }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="mt-4 text-3xl font-bold text-foreground sm:text-4xl">
                    {s.val}
                  </div>
                  <div className="mt-1 text-sm font-medium text-foreground/60">{s.label}</div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ---------- Testimonials ---------- */
const TESTIMONIALS = [
  {
    tint: "#ede9fe",
    accent: "#4f46e5",
    quote:
      "We judged 340 projects in one weekend without a single spreadsheet. HackJudge just… ran itself.",
    name: "Amara Okafor",
    role: "Director, LagosHacks",
  },
  {
    tint: "#e0e7ff",
    accent: "#6366f1",
    quote:
      "The bias detection surfaced two judges wildly off the mean. That alone paid for the tool.",
    name: "Jonas Weber",
    role: "Program Lead, MunichBuild",
  },
  {
    tint: "#f5f3ff",
    accent: "#7c3aed",
    quote:
      "Setup took 20 minutes and our judges actually enjoyed using it. Unheard of.",
    name: "Priya Menon",
    role: "Founder, DevFestSouth",
  },
];
function Avatar({ color, name }: { color: string; name: string }) {
  const initial = name[0];
  return (
    <div
      className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-lg font-bold text-white soft-shadow"
      style={{ background: color }}
    >
      {initial}
    </div>
  );
}
function Testimonials() {
  return (
    <section id="demo" className="py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-6">
        <Reveal>
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-widest text-primary">
              Loved by organizers
            </p>
            <h2 className="mt-3 text-3xl font-bold sm:text-5xl">
              Real events. Real judging. Real relief.
            </h2>
          </div>
        </Reveal>

        <div className="mt-12 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible">
          {TESTIMONIALS.map((t, i) => (
            <Reveal key={t.name} delay={i * 0.1}>
              <div
                className="flex h-full min-w-[300px] max-w-[380px] shrink-0 snap-start flex-col rounded-3xl p-7 soft-shadow md:min-w-0 md:max-w-none"
                style={{ background: t.tint }}
              >
                <div className="text-5xl leading-none" style={{ color: t.accent }}>
                  &ldquo;
                </div>
                <p className="mt-2 text-lg font-medium leading-relaxed text-foreground/85">
                  {t.quote}
                </p>
                <div className="mt-8 flex items-center gap-3">
                  <Avatar color={t.accent} name={t.name} />
                  <div>
                    <div className="font-semibold">{t.name}</div>
                    <div className="text-sm text-foreground/60">{t.role}</div>
                  </div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Pricing ---------- */
const TIERS = [
  {
    name: "Starter",
    price: "Free",
    sub: "For small meetups",
    features: ["Up to 50 submissions", "Basic AI scoring", "Community support", "Public leaderboard"],
    cta: "Start free",
    popular: false,
  },
  {
    name: "Pro",
    price: "$29",
    priceSuffix: "/ event",
    sub: "For serious hackathons",
    features: [
      "Unlimited submissions",
      "Advanced AI + bias detection",
      "Custom rubrics",
      "Judge analytics",
      "Priority support",
    ],
    cta: "Choose Pro",
    popular: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    sub: "For campuses & sponsors",
    features: ["SSO & SCIM", "White-label branding", "Dedicated success manager", "SLA & DPA"],
    cta: "Talk to sales",
    popular: false,
  },
];
function Pricing() {
  return (
    <section id="pricing" className="py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-6">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-widest text-primary">
              Pricing
            </p>
            <h2 className="mt-3 text-3xl font-bold sm:text-5xl">
              Priced per event, never per judge.
            </h2>
            <p className="mt-4 text-foreground/60">
              Judges shouldn't be a line item. Scale from a weekend meetup to a global final
              without rebuying seats.
            </p>
          </div>
        </Reveal>

        <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-3">
          {TIERS.map((t, i) => (
            <Reveal key={t.name} delay={i * 0.08}>
              <div
                className={`relative flex h-full flex-col rounded-3xl bg-card p-7 transition ${
                  t.popular
                    ? "border-2 border-primary shadow-[0_30px_60px_-20px_rgba(79,70,229,0.35)] md:-translate-y-4"
                    : "border border-foreground/10 soft-shadow"
                }`}
              >
                {t.popular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full btn-gradient px-4 py-1 text-xs font-semibold">
                    Most popular
                  </span>
                )}
                <div className="text-sm font-semibold text-foreground/60">{t.name}</div>
                <div className="mt-3 flex items-baseline gap-1">
                  <div className="text-5xl font-bold">{t.price}</div>
                  {t.priceSuffix && (
                    <div className="text-sm text-foreground/60">{t.priceSuffix}</div>
                  )}
                </div>
                <div className="mt-1 text-sm text-foreground/60">{t.sub}</div>
                <ul className="mt-6 space-y-3">
                  {t.features.map((f) => (
                    <li key={f} className="flex items-start gap-3 text-sm">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  to="/register"
                  className={`mt-8 rounded-full py-3 text-center text-sm font-semibold transition hover:scale-[1.02] hover:shadow-lg ${
                    t.popular
                      ? "btn-gradient btn-gradient-hover"
                      : "border-2 border-foreground/15 bg-card text-foreground hover:border-foreground/40"
                  }`}
                >
                  {t.cta}
                </Link>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Closing CTA ---------- */
function ClosingCTA() {
  return (
    <section className="px-6 pb-20">
      <div
        className="relative mx-auto max-w-7xl overflow-hidden rounded-[36px] p-10 text-white md:p-16"
        style={{
          background:
            "linear-gradient(120deg, #0a0a1a 0%, #1e1e5a 45%, #4f46e5 75%, #7c3aed 100%)",
        }}
      >
        <img
          src={rocketImg}
          alt=""
          aria-hidden
          className="anim-float pointer-events-none absolute -right-10 -bottom-10 h-56 w-56 rotate-12 md:-right-6 md:-bottom-16 md:h-80 md:w-80"
        />
        <div className="relative max-w-2xl">
          <Reveal>
            <h2 className="text-3xl font-bold leading-tight sm:text-5xl">
              Run your next hackathon with a judge on your shoulder.
            </h2>
          </Reveal>
          <Reveal delay={0.08}>
            <p className="mt-4 text-white/80 sm:text-lg">
              Free forever for small events. Set up your first hackathon in under 10 minutes —
              no credit card required.
            </p>
          </Reveal>
          <Reveal delay={0.16}>
            <Link
              to="/register"
              className="mt-8 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-semibold text-foreground transition hover:scale-105 hover:shadow-2xl"
            >
              <Rocket className="h-4 w-4" /> Launch HackJudge
            </Link>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ---------- Footer ---------- */
function Footer() {
  const cols = {
    Product: ["Features", "Pricing", "Demo", "Changelog"],
    Resources: ["Docs", "Rubric library", "Guides", "API"],
    Company: ["About", "Blog", "Careers", "Contact"],
  };
  return (
    <footer className="bg-[#0a0a1a] text-white">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-10 px-6 py-16 md:grid-cols-5">
        <div className="col-span-2">
          <div className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-xl btn-gradient">
              <Bot className="h-5 w-5 text-white" />
            </div>
            <span className="text-lg font-bold tracking-tight">HackJudge</span>
          </div>
          <p className="mt-4 max-w-sm text-sm text-white/60">
            AI-powered judging for hackathon organizers. Fair, fast, and delightful — for
            teams, judges and finalists alike.
          </p>
          <div className="mt-6 flex gap-3">
            {[Twitter, Github, Linkedin].map((I, i) => (
              <a
                key={i}
                href="#"
                className="grid h-10 w-10 place-items-center rounded-full bg-white/5 transition hover:scale-110 hover:bg-white/10"
              >
                <I className="h-4 w-4" />
              </a>
            ))}
          </div>
        </div>
        {Object.entries(cols).map(([title, links]) => (
          <div key={title}>
            <div className="text-xs font-semibold uppercase tracking-widest text-white/50">
              {title}
            </div>
            <ul className="mt-4 space-y-2 text-sm">
              {links.map((l) => (
                <li key={l}>
                  <a
                    href="#"
                    className="text-white/75 transition hover:text-white"
                  >
                    {l}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-6 py-6 text-xs text-white/50 sm:flex-row sm:items-center">
          <div>© {new Date().getFullYear()} HackJudge. All rights reserved.</div>
          <div className="flex gap-6">
            <a href="#" className="hover:text-white">Privacy</a>
            <a href="#" className="hover:text-white">Terms</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
