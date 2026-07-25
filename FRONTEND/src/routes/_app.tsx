import {
  createFileRoute,
  Link,
  Outlet,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Bot, LayoutDashboard, Calendar, Settings, LogOut, Loader2, Menu, X,
  FolderKanban, Users, BarChart3,
} from "lucide-react";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function AppLayout() {
  const { organizer, loading, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const routerState = useRouterState();
  const pathname = routerState.location.pathname;

  useEffect(() => {
    if (!loading && !organizer) navigate({ to: "/login" });
  }, [loading, organizer, navigate]);

  useEffect(() => setMobileOpen(false), [pathname]);

  if (loading || !organizer) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f8f7fc]">
        <Loader2 className="h-6 w-6 animate-spin text-[#7c3aed]" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#f8f7fc] text-[#0f1020]">
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 shrink-0 border-r border-[#0f1020]/5 bg-white px-4 py-6 transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between">
          <Link to="/events" className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-xl btn-gradient">
              <Bot className="h-5 w-5 text-white" />
            </div>
            <span className="text-lg font-bold tracking-tight">HackJudge</span>
          </Link>
          <button aria-label="Close menu" onClick={() => setMobileOpen(false)} className="md:hidden">
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="mt-8 space-y-1">
          <NavItem to="/events" icon={Calendar} label="Events" active={pathname === "/events" || /^\/events\/[^/]+/.test(pathname)} />
          <NavItem to="/projects" icon={FolderKanban} label="Projects" active={pathname.startsWith("/projects")} />
          <NavItem to="/participants" icon={Users} label="Participants" active={pathname.startsWith("/participants")} />
          <NavItem to="/analytics" icon={BarChart3} label="Analytics" active={pathname.startsWith("/analytics")} />
          <NavItem to="/settings" icon={Settings} label="Settings" active={pathname.startsWith("/settings")} />
        </nav>

        {/* Contextual event sub-nav */}
        {(() => {
          const m = pathname.match(/^\/events\/([^/]+)/);
          if (!m) return null;
          const code = m[1];
          return (
            <div className="mt-8 border-t border-[#0f1020]/5 pt-6">
              <div className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-[#0f1020]/40">
                This event
              </div>
              <SubNav to="/events/$code/dashboard" code={code} icon={LayoutDashboard} label="Dashboard" active={pathname.endsWith("/dashboard")} />
              <SubNav to="/events/$code/teams" code={code} icon={Users} label="Teams" active={pathname.endsWith("/teams")} />
              <SubNav to="/events/$code/analytics" code={code} icon={BarChart3} label="Analytics" active={pathname.endsWith("/analytics") && pathname.includes("/events/")} />
              <SubNav to="/events/$code/settings" code={code} icon={Settings} label="Settings" active={pathname.endsWith("/settings") && pathname.includes("/events/")} />
            </div>
          );
        })()}

        <div className="absolute inset-x-4 bottom-6">
          <div className="mb-3 flex items-center gap-3 rounded-2xl bg-[#f8f7fc] p-3">
            <div className="grid h-9 w-9 place-items-center rounded-full btn-gradient text-sm font-bold text-white">
              {organizer.name[0]?.toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{organizer.name}</div>
              <div className="truncate text-xs text-[#0f1020]/50">{organizer.email}</div>
            </div>
          </div>
          <button
            onClick={() => { logout(); navigate({ to: "/login" }); }}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[#0f1020]/70 transition hover:bg-[#0f1020]/5"
          >
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-30 bg-[#0f1020]/40 md:hidden" onClick={() => setMobileOpen(false)} />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[#0f1020]/5 bg-white/80 px-4 py-3 backdrop-blur md:hidden">
          <button aria-label="Open menu" onClick={() => setMobileOpen(true)}>
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="grid h-7 w-7 place-items-center rounded-lg btn-gradient">
              <Bot className="h-4 w-4 text-white" />
            </div>
            <span className="text-sm font-bold">HackJudge</span>
          </div>
          <div className="w-6" />
        </div>

        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function NavItem({
  to, icon: Icon, label, active,
}: {
  to: "/events" | "/projects" | "/participants" | "/analytics" | "/settings";
  icon: typeof Calendar; label: string; active?: boolean;
}) {
  const cls = `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
    active ? "bg-[#7c3aed]/10 text-[#7c3aed]" : "text-[#0f1020]/70 hover:bg-[#0f1020]/5"
  }`;
  return (
    <Link to={to} className={cls}>
      <Icon className="h-4 w-4" /> {label}
    </Link>
  );
}

function SubNav({
  to, code, icon: Icon, label, active,
}: {
  to: "/events/$code/dashboard" | "/events/$code/teams" | "/events/$code/analytics" | "/events/$code/settings";
  code: string; icon: typeof Calendar; label: string; active?: boolean;
}) {
  const cls = `flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${
    active ? "bg-[#7c3aed]/10 font-semibold text-[#7c3aed]" : "text-[#0f1020]/60 hover:bg-[#0f1020]/5"
  }`;
  return (
    <Link to={to} params={{ code }} className={cls}>
      <Icon className="h-4 w-4" /> {label}
    </Link>
  );
}
