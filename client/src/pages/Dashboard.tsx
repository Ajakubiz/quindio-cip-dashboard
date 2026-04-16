import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, TrendingUp, Droplets, FlaskConical, Zap } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from "recharts";
import { format } from "date-fns";
import type { TankReading, GoldRecovery } from "@shared/schema";

interface SummaryData {
  latestTanks: TankReading[];
  recentRecovery: GoldRecovery[];
  alerts: Array<{ tank?: number; parameter: string; value: number; threshold: number; type: "high" | "low" }>;
  avgRecovery: number;
  thresholds: Record<string, number>;
}

function KPICard({ title, value, unit, icon: Icon, status, subtitle }: {
  title: string; value: string | number; unit: string;
  icon: any; status: "normal" | "warning" | "critical"; subtitle?: string;
}) {
  return (
    <Card className={`border ${status === "critical" ? "border-red-500/60 alert-critical" : status === "warning" ? "border-amber-500/40" : "border-border"}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{title}</p>
            <p className="text-2xl font-bold text-foreground stat-number mt-1">
              {value}<span className="text-sm text-muted-foreground font-normal ml-1">{unit}</span>
            </p>
            {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
          </div>
          <div className={`p-2 rounded-lg ${status === "critical" ? "bg-red-500/15" : status === "warning" ? "bg-amber-500/15" : "bg-primary/10"}`}>
            <Icon className={`h-4 w-4 ${status === "critical" ? "text-red-400" : status === "warning" ? "text-amber-400" : "text-primary"}`} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function TankCard({ tank, thresholds }: { tank: TankReading; thresholds: Record<string, number> }) {
  const phOk = tank.phLevel >= (thresholds.ph_low ?? 9.5) && tank.phLevel <= (thresholds.ph_high ?? 11.5);
  const cnOk = tank.cyanideLevel >= (thresholds.cyanide_low ?? 150) && tank.cyanideLevel <= (thresholds.cyanide_high ?? 600);
  const clOk = tank.carbonLoading >= (thresholds.carbon_loading_low ?? 1000) && tank.carbonLoading <= (thresholds.carbon_loading_high ?? 8000);

  const hasAlert = !phOk || !cnOk || !clOk;

  const clPct = Math.min(100, Math.max(0, ((tank.carbonLoading - 500) / (8500 - 500)) * 100));
  const phPct = Math.min(100, Math.max(0, ((tank.phLevel - 8) / (13 - 8)) * 100));
  const cnPct = Math.min(100, Math.max(0, ((tank.cyanideLevel - 0) / (700 - 0)) * 100));

  return (
    <Card className={`border ${hasAlert ? "border-amber-500/50" : "border-border"}`} data-testid={`tank-card-${tank.tankNumber}`}>
      <CardHeader className="pb-2 pt-3 px-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold">Tank {tank.tankNumber}</CardTitle>
          {hasAlert
            ? <Badge variant="outline" className="text-xs border-amber-500/50 text-amber-400 bg-amber-500/10">Alert</Badge>
            : <Badge variant="outline" className="text-xs border-green-500/40 text-green-400 bg-green-500/10">Normal</Badge>
          }
        </div>
        <p className="text-xs text-muted-foreground">{tank.shift} shift · {tank.operatorName}</p>
      </CardHeader>
      <CardContent className="px-4 pb-3 space-y-2">
        {/* pH */}
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-muted-foreground">pH</span>
            <span className={`font-semibold stat-number ${!phOk ? "text-amber-400" : "text-foreground"}`}>{tank.phLevel.toFixed(2)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
            <div className={`h-full rounded-full gauge-bar ${!phOk ? "bg-amber-400" : "bg-primary"}`} style={{ width: `${phPct}%` }} />
          </div>
        </div>
        {/* Cyanide */}
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-muted-foreground">NaCN</span>
            <span className={`font-semibold stat-number ${!cnOk ? "text-amber-400" : "text-foreground"}`}>{tank.cyanideLevel.toFixed(0)} <span className="font-normal text-muted-foreground">ppm</span></span>
          </div>
          <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
            <div className={`h-full rounded-full gauge-bar ${!cnOk ? "bg-amber-400" : "bg-blue-400"}`} style={{ width: `${cnPct}%` }} />
          </div>
        </div>
        {/* Carbon Loading */}
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-muted-foreground">Carbon</span>
            <span className={`font-semibold stat-number ${!clOk ? "text-amber-400" : "text-foreground"}`}>{tank.carbonLoading.toFixed(0)} <span className="font-normal text-muted-foreground">g/t</span></span>
          </div>
          <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
            <div className={`h-full rounded-full gauge-bar ${!clOk ? "bg-amber-400" : "bg-emerald-400"}`} style={{ width: `${clPct}%` }} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { data: summary, isLoading } = useQuery<SummaryData>({
    queryKey: ["/api/summary"],
    queryFn: () => apiRequest("GET", "/api/summary").then(r => r.json()),
    refetchInterval: 30000,
  });

  const { data: allRecovery } = useQuery<GoldRecovery[]>({
    queryKey: ["/api/gold-recovery"],
    queryFn: () => apiRequest("GET", "/api/gold-recovery").then(r => r.json()),
    refetchInterval: 60000,
  });

  const { data: allReadings } = useQuery<TankReading[]>({
    queryKey: ["/api/tank-readings"],
    queryFn: () => apiRequest("GET", "/api/tank-readings").then(r => r.json()),
    refetchInterval: 30000,
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24" />)}
        </div>
      </div>
    );
  }

  const tanks = summary?.latestTanks ?? [];
  const thresholds = summary?.thresholds ?? {};
  const alerts = summary?.alerts ?? [];
  const avgRecovery = summary?.avgRecovery ?? 0;

  // Build recovery chart data (last 21 readings grouped by date+shift)
  const recoveryChartData = (allRecovery ?? []).slice(0, 21).reverse().map(r => ({
    label: `${r.date} ${r.shift}`,
    recovery: r.recoveryPct,
    grade: r.gradeGPT,
  }));

  // Build pH trend for tank 1 over last readings
  const tank1Readings = (allReadings ?? []).filter(r => r.tankNumber === 1).slice(0, 14).reverse();
  const phTrendData = tank1Readings.map(r => ({
    time: format(new Date(r.recordedAt), "MM/dd HH:mm"),
    ph: r.phLevel,
    cn: r.cyanideLevel,
  }));

  const avgPH = tanks.length > 0 ? (tanks.reduce((s, t) => s + t.phLevel, 0) / tanks.length) : 0;
  const avgCN = tanks.length > 0 ? (tanks.reduce((s, t) => s + t.cyanideLevel, 0) / tanks.length) : 0;
  const avgCL = tanks.length > 0 ? (tanks.reduce((s, t) => s + t.carbonLoading, 0) / tanks.length) : 0;

  const phStatus = avgPH < (thresholds.ph_low ?? 9.5) || avgPH > (thresholds.ph_high ?? 11.5) ? "warning" : "normal";
  const cnStatus = avgCN < (thresholds.cyanide_low ?? 150) || avgCN > (thresholds.cyanide_high ?? 600) ? "warning" : "normal";
  const recovStatus = avgRecovery < (thresholds.recovery_low ?? 85) ? "critical" : "normal";

  return (
    <div className="p-6 space-y-6 max-w-[1400px]">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">Plant Overview</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Last updated: {new Date().toLocaleString("en-CA", { timeZone: "America/Vancouver" })} PDT
          </p>
        </div>
        <div className="flex items-center gap-2">
          {alerts.length > 0 && (
            <Badge variant="destructive" className="gap-1 alert-pulse" data-testid="alert-badge">
              <AlertTriangle className="h-3 w-3" />
              {alerts.length} Alert{alerts.length !== 1 ? "s" : ""}
            </Badge>
          )}
        </div>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3" data-testid="kpi-row">
        <KPICard title="Avg pH" value={avgPH.toFixed(2)} unit="" icon={Droplets} status={phStatus} subtitle={`Target: ${thresholds.ph_low ?? 9.5}–${thresholds.ph_high ?? 11.5}`} />
        <KPICard title="Avg NaCN" value={avgCN.toFixed(0)} unit="ppm" icon={FlaskConical} status={cnStatus} subtitle={`Target: ${thresholds.cyanide_low ?? 150}–${thresholds.cyanide_high ?? 600}`} />
        <KPICard title="Avg Carbon" value={(avgCL / 1000).toFixed(1)} unit="kg/t" icon={Zap} status="normal" subtitle={`${tanks.length} tanks active`} />
        <KPICard title="Recovery (3-shift avg)" value={avgRecovery.toFixed(1)} unit="%" icon={TrendingUp} status={recovStatus} subtitle={`Target ≥ ${thresholds.recovery_low ?? 85}%`} />
      </div>

      {/* Active Alerts */}
      {alerts.length > 0 && (
        <Card className="border-amber-500/40 bg-amber-500/5">
          <CardHeader className="py-3 px-4">
            <CardTitle className="text-sm font-semibold text-amber-400 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" /> Active Alerts
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-3">
            <div className="space-y-1.5">
              {alerts.map((a, i) => (
                <div key={i} className="flex items-center justify-between text-sm" data-testid={`alert-item-${i}`}>
                  <span className="text-foreground">
                    {a.tank ? `Tank ${a.tank} — ` : ""}{a.parameter}
                    <span className="text-amber-400 ml-1">({a.type === "high" ? "↑ High" : "↓ Low"})</span>
                  </span>
                  <span className="text-xs text-muted-foreground stat-number">
                    {a.value.toFixed(2)} · threshold {a.threshold}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tank grid */}
      <div>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Live Tank Status</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3" data-testid="tank-grid">
          {tanks.length === 0
            ? [...Array(6)].map((_, i) => <Skeleton key={i} className="h-44" />)
            : tanks.map(t => <TankCard key={t.tankNumber} tank={t} thresholds={thresholds} />)
          }
        </div>
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Gold Recovery trend */}
        <Card className="border-border">
          <CardHeader className="py-3 px-4 border-b border-border">
            <CardTitle className="text-sm font-semibold">Gold Recovery % — Last 7 Days</CardTitle>
          </CardHeader>
          <CardContent className="px-4 py-3">
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={recoveryChartData}>
                <defs>
                  <linearGradient id="recovGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(42, 88%, 48%)" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(42, 88%, 48%)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(220 10% 20%)" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "hsl(220 8% 50%)" }} interval="preserveStartEnd" tickLine={false} axisLine={false} />
                <YAxis domain={[80, 100]} tick={{ fontSize: 10, fill: "hsl(220 8% 50%)" }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ background: "hsl(220 14% 11%)", border: "1px solid hsl(220 10% 20%)", borderRadius: "6px", fontSize: 12 }}
                  labelStyle={{ color: "hsl(45 20% 88%)" }}
                  formatter={(v: number) => [`${v.toFixed(1)}%`, "Recovery"]}
                />
                <Area type="monotone" dataKey="recovery" stroke="hsl(42, 88%, 48%)" fill="url(#recovGrad)" strokeWidth={2} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* pH trend — Tank 1 */}
        <Card className="border-border">
          <CardHeader className="py-3 px-4 border-b border-border">
            <CardTitle className="text-sm font-semibold">pH & NaCN Trend — Tank 1</CardTitle>
          </CardHeader>
          <CardContent className="px-4 py-3">
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={phTrendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(220 10% 20%)" />
                <XAxis dataKey="time" tick={{ fontSize: 10, fill: "hsl(220 8% 50%)" }} interval="preserveStartEnd" tickLine={false} axisLine={false} />
                <YAxis yAxisId="ph" domain={[8, 13]} tick={{ fontSize: 10, fill: "hsl(220 8% 50%)" }} tickLine={false} axisLine={false} width={28} />
                <YAxis yAxisId="cn" orientation="right" domain={[0, 700]} tick={{ fontSize: 10, fill: "hsl(220 8% 50%)" }} tickLine={false} axisLine={false} width={35} />
                <Tooltip
                  contentStyle={{ background: "hsl(220 14% 11%)", border: "1px solid hsl(220 10% 20%)", borderRadius: "6px", fontSize: 12 }}
                  labelStyle={{ color: "hsl(45 20% 88%)" }}
                />
                <Line yAxisId="ph" type="monotone" dataKey="ph" stroke="hsl(195 70% 52%)" strokeWidth={2} dot={false} name="pH" />
                <Line yAxisId="cn" type="monotone" dataKey="cn" stroke="hsl(142 55% 48%)" strokeWidth={2} dot={false} name="NaCN (ppm)" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
