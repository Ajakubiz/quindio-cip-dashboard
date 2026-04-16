import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertTankReadingSchema, type TankReading, type InsertTankReading } from "@shared/schema";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Plus, FlaskConical } from "lucide-react";
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";

const formSchema = insertTankReadingSchema.extend({
  phLevel: z.coerce.number().min(0).max(14),
  cyanideLevel: z.coerce.number().min(0),
  carbonLoading: z.coerce.number().min(0),
  tankNumber: z.coerce.number().int().min(1).max(12),
  dissolved_o2: z.coerce.number().min(0).optional(),
});

export default function TankReadings() {
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);

  const { data: readings, isLoading } = useQuery<TankReading[]>({
    queryKey: ["/api/tank-readings"],
    queryFn: () => apiRequest("GET", "/api/tank-readings").then(r => r.json()),
  });

  const { data: thresholds } = useQuery<any[]>({
    queryKey: ["/api/thresholds"],
    queryFn: () => apiRequest("GET", "/api/thresholds").then(r => r.json()),
  });

  const thMap: Record<string, number> = {};
  if (thresholds) for (const t of thresholds) thMap[t.parameter] = t.value;

  const form = useForm<InsertTankReading>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      recordedAt: new Date().toISOString(),
      shift: "day",
      operatorName: "",
      tankNumber: 1,
      phLevel: 10.5,
      cyanideLevel: 280,
      carbonLoading: 3500,
      notes: "",
    },
  });

  const mutation = useMutation({
    mutationFn: (data: InsertTankReading) => apiRequest("POST", "/api/tank-readings", data).then(r => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tank-readings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/summary"] });
      toast({ title: "Reading logged", description: "Tank reading saved successfully." });
      form.reset();
      setShowForm(false);
    },
    onError: () => toast({ title: "Error", description: "Failed to save reading.", variant: "destructive" }),
  });

  function getStatus(r: TankReading) {
    const phOk = r.phLevel >= (thMap.ph_low ?? 9.5) && r.phLevel <= (thMap.ph_high ?? 11.5);
    const cnOk = r.cyanideLevel >= (thMap.cyanide_low ?? 150) && r.cyanideLevel <= (thMap.cyanide_high ?? 600);
    const clOk = r.carbonLoading >= (thMap.carbon_loading_low ?? 1000) && r.carbonLoading <= (thMap.carbon_loading_high ?? 8000);
    return phOk && cnOk && clOk ? "normal" : "alert";
  }

  return (
    <div className="p-6 space-y-4 max-w-[1400px]">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Tank Readings</h1>
          <p className="text-xs text-muted-foreground mt-0.5">Log and review per-tank process chemistry</p>
        </div>
        <Button size="sm" onClick={() => setShowForm(s => !s)} data-testid="button-add-reading">
          <Plus className="h-4 w-4 mr-1.5" /> Log Reading
        </Button>
      </div>

      {/* Entry form */}
      {showForm && (
        <Card className="border-primary/30">
          <CardHeader className="py-3 px-4 border-b border-border">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-primary" /> New Tank Reading
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 py-4">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(d => mutation.mutate(d))} className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <FormField control={form.control} name="shift" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Shift</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger data-testid="select-shift"><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="day">Day (06:00–14:00)</SelectItem>
                        <SelectItem value="afternoon">Afternoon (14:00–22:00)</SelectItem>
                        <SelectItem value="night">Night (22:00–06:00)</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="operatorName" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Operator</FormLabel>
                    <FormControl><Input {...field} placeholder="Full name" data-testid="input-operator-name" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="tankNumber" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Tank #</FormLabel>
                    <Select onValueChange={v => field.onChange(+v)} defaultValue={String(field.value)}>
                      <FormControl><SelectTrigger data-testid="select-tank"><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        {[1,2,3,4,5,6,7,8].map(n => <SelectItem key={n} value={String(n)}>Tank {n}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="recordedAt" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Date/Time</FormLabel>
                    <FormControl>
                      <Input type="datetime-local" data-testid="input-recorded-at"
                        value={field.value ? new Date(field.value).toISOString().slice(0, 16) : ""}
                        onChange={e => field.onChange(new Date(e.target.value).toISOString())}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="phLevel" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">pH Level</FormLabel>
                    <FormControl><Input {...field} type="number" step="0.01" placeholder="10.5" data-testid="input-ph-level" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="cyanideLevel" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Cyanide (ppm)</FormLabel>
                    <FormControl><Input {...field} type="number" step="1" placeholder="280" data-testid="input-cyanide" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="carbonLoading" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Carbon Loading (g/t)</FormLabel>
                    <FormControl><Input {...field} type="number" step="10" placeholder="3500" data-testid="input-carbon" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="dissolved_o2" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">DO₂ (mg/L) — optional</FormLabel>
                    <FormControl><Input {...field} type="number" step="0.1" placeholder="6.5" data-testid="input-do2" value={field.value ?? ""} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <div className="col-span-2 md:col-span-4">
                  <FormField control={form.control} name="notes" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs">Notes (optional)</FormLabel>
                      <FormControl><Textarea {...field} placeholder="Any observations..." className="h-16 resize-none" data-testid="textarea-notes" value={field.value ?? ""} /></FormControl>
                    </FormItem>
                  )} />
                </div>

                <div className="col-span-2 md:col-span-4 flex gap-2">
                  <Button type="submit" size="sm" disabled={mutation.isPending} data-testid="button-submit-reading">
                    {mutation.isPending ? "Saving..." : "Save Reading"}
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
      )}

      {/* Readings table */}
      <Card className="border-border">
        <CardHeader className="py-3 px-4 border-b border-border">
          <CardTitle className="text-sm font-semibold">Reading History</CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="readings-table">
            <thead className="bg-secondary">
              <tr>
                {["Date/Time", "Shift", "Operator", "Tank", "pH", "NaCN (ppm)", "Carbon (g/t)", "DO₂", "Status"].map(h => (
                  <th key={h} className="text-left text-xs text-muted-foreground font-medium px-4 py-2 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading
                ? [...Array(5)].map((_, i) => (
                  <tr key={i} className="border-t border-border">
                    {[...Array(9)].map((_, j) => <td key={j} className="px-4 py-2"><Skeleton className="h-4 w-16" /></td>)}
                  </tr>
                ))
                : (readings ?? []).slice(0, 60).map(r => {
                  const status = getStatus(r);
                  return (
                    <tr key={r.id} className="border-t border-border hover:bg-secondary/40 transition-colors" data-testid={`reading-row-${r.id}`}>
                      <td className="px-4 py-2 text-xs text-muted-foreground whitespace-nowrap stat-number">{format(new Date(r.recordedAt), "MM/dd HH:mm")}</td>
                      <td className="px-4 py-2 text-xs capitalize">{r.shift}</td>
                      <td className="px-4 py-2 text-xs">{r.operatorName}</td>
                      <td className="px-4 py-2 text-xs font-semibold">T{r.tankNumber}</td>
                      <td className="px-4 py-2 text-xs stat-number font-medium">{r.phLevel.toFixed(2)}</td>
                      <td className="px-4 py-2 text-xs stat-number">{r.cyanideLevel.toFixed(0)}</td>
                      <td className="px-4 py-2 text-xs stat-number">{r.carbonLoading.toFixed(0)}</td>
                      <td className="px-4 py-2 text-xs stat-number">{r.dissolved_o2 ? r.dissolved_o2.toFixed(1) : "—"}</td>
                      <td className="px-4 py-2">
                        {status === "alert"
                          ? <Badge variant="outline" className="text-[10px] border-amber-500/50 text-amber-400 bg-amber-500/10">Alert</Badge>
                          : <Badge variant="outline" className="text-[10px] border-green-500/40 text-green-400 bg-green-500/10">OK</Badge>
                        }
                      </td>
                    </tr>
                  );
                })
              }
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
