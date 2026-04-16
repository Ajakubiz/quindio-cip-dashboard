import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Cell } from "recharts";
import { TrendingUp, Target, DollarSign, Layers, Plus, Download } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProductionTarget } from "@shared/schema";

interface WeekSummary {
  weekStart: string;
  actualOz: number;
  targetOz: number | null;
  pctOfTarget: number | null;
  revenueUsd: number | null;
  goldPriceUsd: number | null;
  shifts: number;
}

interface DailyEntry { date: string; oz: number; }

interface ProductionSummaryData {
  weeks: WeekSummary[];
  dailyBreakdown: DailyEntry[];
  currentWeek: string;
}

// Get Monday of current week
function getThisMonday(): string {
  const d = new Date();
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d.toISOString().split("T")[0];
}

function formatOz(oz: number) { return oz.toFixed(2); }
function formatUsd(n: number) { return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n); }

export default function Production() {
  const { toast } = useToast();
  const [showTargetForm, setShowTargetForm] = useState(false);
  const [newTarget, setNewTarget] = useState({ weekStart: getThisMonday(), targetOzWeek: "", goldPriceUsd: "3100" });

  const { data: summary, isLoading } = useQuery<ProductionSummaryData>({
    queryKey: ["/api/production-summary"],
    queryFn: () => apiRequest("GET", "/api/production-summary").then(r => r.json()),
    refetchInterval: 60000,
  });

  const targetMutation = useMutation({
    mutationFn: (data: Partial<ProductionTarget>) => apiRequest("PUT", "/api/production-targets", data).then(r => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/production-summary"] });
      toast({ title: "Target saved" });
      setShowTargetForm(false);
      setNewTarget({ weekStart: getThisMonday(), targetOzWeek: "", goldPriceUsd: "3100" });
    },
    onError: () => toast({ title: "Error", description: "Failed to save target.", variant: "destructive" }),
  });

  const currentWeekData = summary?.weeks?.[0];
  const totalOzMonth = summary?.weeks?.slice(0, 4).reduce((s, w) => s + w.actualOz, 0) ?? 0;
  const totalRevenueMonth = summary?.weeks?.slice(0, 4).reduce((s, w) => s + (w.revenueUsd ?? 0), 0) ?? 0;

  // Chart data — weekly
  const weeklyChartData = (summary?.weeks ?? []).slice(0, 8).reverse().map(w => ({
    label: w.weekStart.slice(5), // MM-DD
    actual: w.actualOz,
    target: w.targetOz ?? 0,
    pct: w.pctOfTarget ?? 0,
  }));

  // Daily chart
  const dailyChartData = (summary?.dailyBreakdown ?? []).map(d => ({
    label: d.date.slice(5),
    oz: d.oz,
  }));

  return (
    <div className="p-6 space-y-5 max-w-[1400px]">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" /> Gold Production Summary
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">Cumulative oz produced vs. weekly targets</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setShowTargetForm(s => !s)} data-testid="button-set-target">
            <Target className="h-3.5 w-3.5 mr-1.5" /> Set Weekly Target
          </Button>
          <Button size="sm" variant="outline" asChild>
            <a href="/api/export/recovery-csv" download data-testid="button-export-recovery">
              <Download className="h-3.5 w-3.5 mr-1.5" /> Export Recovery CSV
            </a>
          </Button>
        </div>
      </div>

      {/* Set target form */}
      {showTargetForm && (
        <Card className="border-primary/30">
          <CardHeader className="py-3 px-4 border-b border-border">
            <CardTitle className="text-sm font-semibold">Set Weekly Production Target</CardTitle>
          </CardHeader>
          <CardContent className="px-4 py-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Week Starting (Monday)</label>
                <Input type="date" value={newTarget.weekStart} onChange={e => setNewTarget(s => ({ ...s, weekStart: e.target.value }))} data-testid="input-week-start" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Target (troy oz)</label>
                <Input type="number" step="0.01" placeholder="120" value={newTarget.targetOzWeek} onChange={e => setNewTarget(s => ({ ...s, targetOzWeek: e.target.value }))} data-testid="input-target-oz" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Gold Price (USD/oz)</label>
                <Input type="number" step="1" placeholder="3100" value={newTarget.goldPriceUsd} onChange={e => setNewTarget(s => ({ ...s, goldPriceUsd: e.target.value }))} data-testid="input-gold-price" />
              </div>
            </div>
            <div className="flex gap-2 mt-3">
              <Button size="sm" disabled={!newTarget.targetOzWeek || targetMutation.isPending} data-testid="button-save-target"
                onClick={() => targetMutation.mutate({ weekStart: newTarget.weekStart, targetOzWeek: parseFloat(newTarget.targetOzWeek), goldPriceUsd: parseFloat(newTarget.goldPriceUsd) || null })}>
                {targetMutation.isPending ? "Saving..." : "Save Target"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowTargetForm(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* KPI row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* This week */}
        <Card className="border-border">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">This Week</p>
            {isLoading ? <Skeleton className="h-7 w-24 mt-1" /> : (
              <>
                <p className="text-2xl font-bold stat-number mt-1">{formatOz(currentWeekData?.actualOz ?? 0)} <span className="text-sm font-normal text-muted-foreground">oz</span></p>
                {currentWeekData?.targetOz && (
                  <p className="text-xs text-muted-foreground mt-0.5">of {currentWeekData.targetOz} oz target</p>
                )}
              </>
            )}
          </CardContent>
        </Card>
        {/* This week % */}
        <Card className={`border-border ${currentWeekData?.pctOfTarget && currentWeekData.pctOfTarget < 80 ? "border-red-500/40" : currentWeekData?.pctOfTarget && currentWeekData.pctOfTarget >= 100 ? "border-green-500/40" : ""}`}>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">vs. Target</p>
            {isLoading ? <Skeleton className="h-7 w-20 mt-1" /> : (
              <>
                <p className={`text-2xl font-bold stat-number mt-1 ${!currentWeekData?.pctOfTarget ? "text-muted-foreground" : currentWeekData.pctOfTarget >= 100 ? "text-green-400" : currentWeekData.pctOfTarget >= 80 ? "text-amber-400" : "text-red-400"}`}>
                  {currentWeekData?.pctOfTarget != null ? `${currentWeekData.pctOfTarget}%` : "—"}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">of weekly target</p>
              </>
            )}
          </CardContent>
        </Card>
        {/* 4-week oz */}
        <Card className="border-border">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-1"><Layers className="h-3 w-3" /> 4-Week Total</p>
            {isLoading ? <Skeleton className="h-7 w-24 mt-1" /> : (
              <p className="text-2xl font-bold stat-number mt-1">{formatOz(totalOzMonth)} <span className="text-sm font-normal text-muted-foreground">oz</span></p>
            )}
          </CardContent>
        </Card>
        {/* Revenue */}
        <Card className="border-border">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-1"><DollarSign className="h-3 w-3" /> Est. Revenue (4-wk)</p>
            {isLoading ? <Skeleton className="h-7 w-28 mt-1" /> : (
              <p className="text-2xl font-bold stat-number mt-1 text-primary">
                {totalRevenueMonth > 0 ? formatUsd(totalRevenueMonth) : "—"}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Weekly bar chart */}
      <Card className="border-border">
        <CardHeader className="py-3 px-4 border-b border-border">
          <CardTitle className="text-sm font-semibold">Weekly Production — Actual vs. Target (oz)</CardTitle>
        </CardHeader>
        <CardContent className="px-4 py-3">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={weeklyChartData} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(220 10% 20%)" />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: "hsl(220 8% 50%)" }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "hsl(220 8% 50%)" }} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{ background: "hsl(220 14% 11%)", border: "1px solid hsl(220 10% 20%)", borderRadius: "6px", fontSize: 12 }}
                formatter={(v: number, name: string) => [`${v.toFixed(2)} oz`, name === "actual" ? "Actual" : "Target"]}
              />
              <Bar dataKey="target" fill="hsl(220 12% 28%)" radius={[3, 3, 0, 0]} name="target" barSize={18} />
              <Bar dataKey="actual" radius={[3, 3, 0, 0]} name="actual" barSize={18}>
                {weeklyChartData.map((entry, i) => (
                  <Cell key={i} fill={entry.target > 0 && entry.actual >= entry.target ? "hsl(142 55% 45%)" : "hsl(42, 88%, 48%)"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-2 rounded bg-primary" /> Actual (below target)</span>
            <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-2 rounded bg-green-500" /> Actual (on/above target)</span>
            <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-2 rounded bg-secondary" /> Target</span>
          </div>
        </CardContent>
      </Card>

      {/* Daily breakdown — current week */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card className="border-border">
          <CardHeader className="py-3 px-4 border-b border-border">
            <CardTitle className="text-sm font-semibold">Daily Production — Current Week</CardTitle>
          </CardHeader>
          <CardContent className="px-4 py-3">
            {dailyChartData.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No data yet for this week</p>
            ) : (
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={dailyChartData} barSize={28}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(220 10% 20%)" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: "hsl(220 8% 50%)" }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "hsl(220 8% 50%)" }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ background: "hsl(220 14% 11%)", border: "1px solid hsl(220 10% 20%)", borderRadius: "6px", fontSize: 12 }}
                    formatter={(v: number) => [`${v.toFixed(2)} oz`, "Gold Produced"]}
                  />
                  <Bar dataKey="oz" fill="hsl(42, 88%, 48%)" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Weekly table */}
        <Card className="border-border">
          <CardHeader className="py-3 px-4 border-b border-border">
            <CardTitle className="text-sm font-semibold">Weekly Breakdown</CardTitle>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-secondary">
                <tr>
                  {["Week Of", "Actual (oz)", "Target (oz)", "vs. Target", "Est. Revenue"].map(h => (
                    <th key={h} className="text-left text-xs text-muted-foreground font-medium px-4 py-2 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {isLoading
                  ? [...Array(4)].map((_, i) => (
                    <tr key={i} className="border-t border-border">
                      {[...Array(5)].map((_, j) => <td key={j} className="px-4 py-2"><Skeleton className="h-4 w-16" /></td>)}
                    </tr>
                  ))
                  : (summary?.weeks ?? []).slice(0, 8).map((w, i) => (
                    <tr key={i} className="border-t border-border hover:bg-secondary/40 transition-colors" data-testid={`week-row-${w.weekStart}`}>
                      <td className="px-4 py-2 text-xs stat-number">{w.weekStart}</td>
                      <td className="px-4 py-2 text-xs stat-number font-semibold text-primary">{formatOz(w.actualOz)}</td>
                      <td className="px-4 py-2 text-xs stat-number text-muted-foreground">{w.targetOz ? formatOz(w.targetOz) : "—"}</td>
                      <td className="px-4 py-2">
                        {w.pctOfTarget != null ? (
                          <Badge variant="outline" className={`text-[10px] ${w.pctOfTarget >= 100 ? "border-green-500/40 text-green-400 bg-green-500/10" : w.pctOfTarget >= 80 ? "border-amber-500/40 text-amber-400 bg-amber-500/10" : "border-red-500/40 text-red-400 bg-red-500/10"}`}>
                            {w.pctOfTarget}%
                          </Badge>
                        ) : <span className="text-xs text-muted-foreground">No target</span>}
                      </td>
                      <td className="px-4 py-2 text-xs stat-number">{w.revenueUsd ? formatUsd(w.revenueUsd) : "—"}</td>
                    </tr>
                  ))
                }
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
