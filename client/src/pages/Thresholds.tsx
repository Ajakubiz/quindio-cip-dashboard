import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useState } from "react";
import { type AlertThreshold } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Settings, Save, RotateCcw } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const PARAM_META: Record<string, { label: string; unit: string; description: string; group: string }> = {
  ph_low:              { label: "pH — Minimum",        unit: "",    description: "Alert when pH drops below this value", group: "pH" },
  ph_high:             { label: "pH — Maximum",        unit: "",    description: "Alert when pH exceeds this value",     group: "pH" },
  cyanide_low:         { label: "NaCN — Minimum",      unit: "ppm", description: "Alert when cyanide falls below",       group: "Cyanide" },
  cyanide_high:        { label: "NaCN — Maximum",      unit: "ppm", description: "Alert when cyanide exceeds",           group: "Cyanide" },
  carbon_loading_low:  { label: "Carbon — Minimum",    unit: "g/t", description: "Alert when carbon loading is low",    group: "Carbon Loading" },
  carbon_loading_high: { label: "Carbon — Maximum",    unit: "g/t", description: "Alert when carbon loading is high",   group: "Carbon Loading" },
  recovery_low:        { label: "Recovery — Minimum",  unit: "%",   description: "Alert when recovery % drops below",   group: "Gold Recovery" },
};

const DEFAULTS: Record<string, number> = {
  ph_low: 9.5, ph_high: 11.5, cyanide_low: 150, cyanide_high: 600,
  carbon_loading_low: 1000, carbon_loading_high: 8000, recovery_low: 85,
};

export default function ThresholdsPage() {
  const { toast } = useToast();

  const { data: thresholds, isLoading } = useQuery<AlertThreshold[]>({
    queryKey: ["/api/thresholds"],
    queryFn: () => apiRequest("GET", "/api/thresholds").then(r => r.json()),
  });

  const [values, setValues] = useState<Record<string, string>>({});

  const currentValues: Record<string, number> = {};
  if (thresholds) for (const t of thresholds) currentValues[t.parameter] = t.value;

  const mutation = useMutation({
    mutationFn: (data: Array<{ parameter: string; value: number; updatedAt: string }>) =>
      apiRequest("PUT", "/api/thresholds", data).then(r => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/thresholds"] });
      queryClient.invalidateQueries({ queryKey: ["/api/summary"] });
      setValues({});
      toast({ title: "Thresholds updated", description: "Alert thresholds have been saved." });
    },
    onError: () => toast({ title: "Error", description: "Failed to update thresholds.", variant: "destructive" }),
  });

  function handleSave() {
    const toUpdate = Object.entries(values)
      .filter(([, v]) => v !== "" && !isNaN(parseFloat(v)))
      .map(([parameter, v]) => ({ parameter, value: parseFloat(v), updatedAt: new Date().toISOString() }));
    if (toUpdate.length === 0) {
      toast({ title: "No changes", description: "Make changes before saving." });
      return;
    }
    mutation.mutate(toUpdate);
  }

  function handleReset() {
    const resetData = Object.entries(DEFAULTS).map(([parameter, value]) => ({
      parameter, value, updatedAt: new Date().toISOString()
    }));
    mutation.mutate(resetData);
    setValues({});
  }

  const groups = [...new Set(Object.values(PARAM_META).map(m => m.group))];

  return (
    <div className="p-6 space-y-5 max-w-[800px]">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Settings className="h-5 w-5 text-primary" /> Alert Thresholds
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">Configure limit values that trigger alerts on the dashboard</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleReset} disabled={mutation.isPending} data-testid="button-reset-thresholds">
            <RotateCcw className="h-3.5 w-3.5 mr-1.5" /> Reset Defaults
          </Button>
          <Button size="sm" onClick={handleSave} disabled={mutation.isPending} data-testid="button-save-thresholds">
            <Save className="h-3.5 w-3.5 mr-1.5" /> {mutation.isPending ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>

      {groups.map(group => {
        const params = Object.entries(PARAM_META).filter(([, m]) => m.group === group);
        return (
          <Card key={group} className="border-border">
            <CardHeader className="py-3 px-4 border-b border-border">
              <CardTitle className="text-sm font-semibold">{group}</CardTitle>
            </CardHeader>
            <CardContent className="px-4 py-3">
              <div className="space-y-3">
                {params.map(([param, meta]) => {
                  const current = currentValues[param] ?? DEFAULTS[param] ?? 0;
                  const pending = values[param];
                  const displayVal = pending !== undefined ? pending : String(current);
                  return (
                    <div key={param} className="flex items-center gap-4" data-testid={`threshold-row-${param}`}>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{meta.label}</p>
                        <p className="text-xs text-muted-foreground">{meta.description}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {isLoading ? <Skeleton className="h-8 w-28" /> : (
                          <>
                            <Input
                              type="number"
                              step="0.1"
                              value={displayVal}
                              onChange={e => setValues(prev => ({ ...prev, [param]: e.target.value }))}
                              className="w-28 text-right stat-number"
                              data-testid={`input-threshold-${param}`}
                            />
                            <span className="text-xs text-muted-foreground w-8">{meta.unit}</span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        );
      })}

      {/* Reference card */}
      <Card className="border-border bg-secondary/30">
        <CardContent className="px-4 py-3">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Typical CIP Ranges (reference)</p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs text-muted-foreground">
            <span>pH: 9.5 – 11.5 (alkaline)</span>
            <span>NaCN: 150 – 500 ppm</span>
            <span>Carbon loading: 1,000 – 8,000 g/t</span>
            <span>DO₂: &gt; 5 mg/L recommended</span>
            <span>Recovery target: ≥ 85–92%</span>
            <span>Head grade varies by deposit</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
