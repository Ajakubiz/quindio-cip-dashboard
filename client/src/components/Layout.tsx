import { Link } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { cn } from "@/lib/utils";
import { LayoutDashboard, FlaskConical, TrendingUp, ClipboardList, Settings, Activity, BarChart3, Users, LogOut, Download } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, roles: ["admin","supervisor","operator"] },
  { href: "/tanks", label: "Tank Readings", icon: FlaskConical, roles: ["admin","supervisor","operator"] },
  { href: "/recovery", label: "Gold Recovery", icon: TrendingUp, roles: ["admin","supervisor","operator"] },
  { href: "/production", label: "Production", icon: BarChart3, roles: ["admin","supervisor","operator"] },
  { href: "/shift-log", label: "Shift Log", icon: ClipboardList, roles: ["admin","supervisor","operator"] },
  { href: "/thresholds", label: "Thresholds", icon: Settings, roles: ["admin","supervisor"] },
  { href: "/users", label: "Users & PINs", icon: Users, roles: ["admin"] },
];

function CIPLogo() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-label="CIP Monitor" xmlns="http://www.w3.org/2000/svg">
      <rect width="32" height="32" rx="6" fill="hsl(42 88% 48%)" />
      <path d="M8 24 L16 9 L24 24" stroke="hsl(220 15% 8%)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M11 20 L21 20" stroke="hsl(220 15% 8%)" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="16" cy="9" r="1.5" fill="hsl(220 15% 8%)" />
    </svg>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useHashLocation();
  const user = auth.getUser();

  const { data: summary } = useQuery<{ alerts: any[] }>({
    queryKey: ["/api/summary"],
    queryFn: () => apiRequest("GET", "/api/summary").then(r => r.json()),
    refetchInterval: 30000,
  });

  const alertCount = summary?.alerts?.length ?? 0;
  const visibleNav = navItems.filter(n => user && n.roles.includes(user.role));

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      {/* Sidebar */}
      <aside className="w-56 flex-shrink-0 flex flex-col border-r border-border bg-card overflow-y-auto overscroll-contain">
        {/* Brand */}
        <div className="flex items-center gap-3 px-4 py-4 border-b border-border">
          <CIPLogo />
          <div>
            <div className="text-sm font-bold text-foreground leading-tight">CIP Monitor</div>
            <div className="text-xs text-muted-foreground leading-tight">Gold Processing</div>
          </div>
        </div>

        {/* Logged-in user */}
        {user && (
          <div className="flex items-center justify-between px-4 py-2 border-b border-border">
            <div className="min-w-0">
              <p className="text-xs font-medium text-foreground truncate">{user.name}</p>
              <p className="text-[10px] text-muted-foreground capitalize">{user.role}{user.shift ? ` · ${user.shift}` : ""}</p>
            </div>
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground shrink-0"
              onClick={() => auth.setUser(null)} title="Sign out" data-testid="button-logout">
              <LogOut className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}

        {/* Live indicator */}
        <div className="flex items-center gap-2 px-4 py-2 border-b border-border">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
          </span>
          <span className="text-xs text-muted-foreground">Live — 30s refresh</span>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-2 py-3 space-y-0.5">
          {visibleNav.map(({ href, label, icon: Icon }) => {
            const isActive = href === "/" ? location === "/" || location === "" : location.startsWith(href);
            return (
              <Link key={href} href={href}>
                <a
                  data-testid={`nav-${label.toLowerCase().replace(/\s+/g, "-")}`}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-all duration-150",
                    isActive
                      ? "bg-primary/15 text-primary font-semibold"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                  )}
                >
                  <Icon className="h-4 w-4 flex-shrink-0" />
                  <span>{label}</span>
                  {label === "Dashboard" && alertCount > 0 && (
                    <span className="ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-white">
                      {alertCount}
                    </span>
                  )}
                </a>
              </Link>
            );
          })}
        </nav>

        {/* Exports */}
        <div className="px-2 py-2 border-t border-border space-y-1">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider px-2 mb-1">Export</p>
          <a href="/api/export/shift-report-csv" download className="flex items-center gap-2 px-3 py-1.5 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors" data-testid="link-export-shifts">
            <Download className="h-3.5 w-3.5" /> Shift Reports CSV
          </a>
          <a href="/api/export/recovery-csv" download className="flex items-center gap-2 px-3 py-1.5 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors" data-testid="link-export-recovery">
            <Download className="h-3.5 w-3.5" /> Recovery Data CSV
          </a>
        </div>

        {/* Bottom status */}
        <div className="px-4 py-3 border-t border-border">
          <div className="flex items-center gap-2">
            <Activity className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              {alertCount > 0
                ? <span className="text-amber-400 font-semibold">{alertCount} Active Alert{alertCount !== 1 ? "s" : ""}</span>
                : <span className="text-green-400">All Systems Normal</span>
              }
            </span>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto overscroll-contain">
        {children}
      </main>
    </div>
  );
}
