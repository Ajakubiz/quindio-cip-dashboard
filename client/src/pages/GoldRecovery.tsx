import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertGoldRecoverySchema, type GoldRecovery, type InsertGoldRecovery } from "@shared/schema";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Plus, TrendingUp } from "lucide-react";
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";

const formSchema = insertGoldRecoverySchema.extend({
  gradeGPT: z.coerce.number().min(0),
  recoveryPct: z.coerce.number().min(0).max(100),
  elutionGrams: z.coerce.number().min(0).optional(),
  smeltingGrams: z.coerce.number().min(0).optional(),
  tonnesProcessed: z.coerce.number().min(0).optional(),
});

export default function GoldRecoveryPage() {
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);

  const { data: records, isLoading } = useQuery<GoldRecovery[]>({
    queryKey: ["/api/gold-recovery"],
    queryFn: () => apiRequest("GET", "/api/gold-recovery").then(r => r.json()),
  });

  const form = useForm<InsertGoldRecovery>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      date: new Date().toISOString().split("T")[0],
      shift: "day",
      operatorName: "",
      gradeGPT: 2.0,
      recoveryPct: 92.0,
      elutionGrams: undefined,
      smeltingGrams: undefined,
      tonnesProcessed: undefined,
      notes: "",
    },
  });

  const mutation = useMutation({
    mutationFn: (data: InsertGoldRecovery) => apiRequest("POST", "/api/gold-recovery", data).then(r => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/gold-recovery"] });
      queryClient.invalidateQueries({ queryKey: ["/api/summary"] });
      toast({ title: "Recovery logged", description: "Gold recovery record saved." });
      form.reset();
      setShowForm(false);
    },
    onError: () => toast({ title: "Error", description: "Failed to save.", variant: "destructive" }),
  });

  const chartData = (records ?? []).slice(0, 21).reverse().map(r => ({
    label: `${r.date.slice(5)} ${r.shift.slice(0, 3)}`,
    recovery: r.recoveryPct,
    grade: r.gradeGPT,
  }));

  return (
    <div className="p-6 space-y-4 max-w-[1400px]">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Gold Recovery</h1>
          <p className="text-xs text-muted-foreground mt-0.5">Daily shift recovery, grade, and elution data</p>
        </div>
        <Button size="sm" onClick={() => setShowForm(s => !s)} data-testid="button-add-recovery">
          <Plus className="h-4 w-4 mr-1.5" /> Log Recovery
        </Button>
      </div>

      {/* Chart */}
      <Card className="border-border">
        <CardHeader className="py-3 px-4 border-b border-border">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-primary" /> Recovery % by Shift
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 py-3">
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData} barSize={16}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(220 10% 20%)" />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: "hsl(220 8% 50%)" }} tickLine={false} axisLine={false} />
              <YAxis domain={[75, 100]} tick={{ fontSize: 10, fill: "hsl(220 8% 50%)" }} tickLine={false} axisLine={false} />
              <ReferenceLine y={85} stroke="hsl(0 72% 51%)" strokeDasharray="4 2" label={{ value: "Target 85%", fill: "hsl(0 72% 51%)", fontSize: 10, position: "insideTopRight" }} />
              <Tooltip
                contentStyle={{ background: "hsl(220 14% 11%)", border: "1px solid hsl(220 10% 20%)", borderRadius: "6px", fontSize: 12 }}
                formatter={(v: number) => [`${v.toFixed(1)}%`, "Recovery"]}
              />
              <Bar dataKey="recovery" fill="hsl(42, 88%, 48%)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Entry form */}
      {showForm && (
        <Card className="border-primary/30">
          <CardHeader className="py-3 px-4 border-b border-border">
            <CardTitle className="text-sm font-semibold">Log Recovery Data</CardTitle>
          </CardHeader>
          <CardContent className="px-4 py-4">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(d => mutation.mutate(d))} className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <FormField control={form.control} name="date" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Date</FormLabel>
                    <FormControl><Input type="date" {...field} data-testid="input-date" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="shift" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Shift</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger data-testid="select-shift-recovery"><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="day">Day</SelectItem>
                        <SelectItem value="afternoon">Afternoon</SelectItem>
                        <SelectItem value="night">Night</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="operatorName" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Operator</FormLabel>
                    <FormControl><Input {...field} placeholder="Full name" data-testid="input-recovery-operator" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="gradeGPT" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Head Grade (g/t)</FormLabel>
                    <FormControl><Input {...field} type="number" step="0.01" data-testid="input-grade" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="recoveryPct" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Recovery %</FormLabel>
                    <FormControl><Input {...field} type="number" step="0.1" data-testid="input-recovery-pct" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="elutionGrams" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Elution (g)</FormLabel>
                    <FormControl><Input {...field} type="number" step="0.1" data-testid="input-elution" value={field.value ?? ""} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="smeltingGrams" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Smelting (g)</FormLabel>
                    <FormControl><Input {...field} type="number" step="0.1" data-testid="input-smelting" value={field.value ?? ""} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="tonnesProcessed" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Tonnes Processed</FormLabel>
                    <FormControl><Input {...field} type="number" step="1" data-testid="input-tonnes" value={field.value ?? ""} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <div className="col-span-2 md:col-span-4">
                  <FormField control={form.control} name="notes" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs">Notes</FormLabel>
                      <FormControl><Textarea {...field} className="h-16 resize-none" data-testid="textarea-recovery-notes" value={field.value ?? ""} /></FormControl>
                    </FormItem>
                  )} />
                </div>

                <div className="col-span-2 md:col-span-4 flex gap-2">
                  <Button type="submit" size="sm" disabled={mutation.isPending} data-testid="button-submit-recovery">
                    {mutation.isPending ? "Saving..." : "Save Recovery"}
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
      )}

      {/* Table */}
      <Card className="border-border">
        <CardHeader className="py-3 px-4 border-b border-border">
          <CardTitle className="text-sm font-semibold">Recovery History</CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-secondary">
              <tr>
                {["Date", "Shift", "Operator", "Grade (g/t)", "Recovery %", "Elution (g)", "Smelting (g)", "Tonnes"].map(h => (
                  <th key={h} className="text-left text-xs text-muted-foreground font-medium px-4 py-2 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading
                ? [...Array(5)].map((_, i) => (
                  <tr key={i} className="border-t border-border">
                    {[...Array(8)].map((_, j) => <td key={j} className="px-4 py-2"><Skeleton className="h-4 w-16" /></td>)}
                  </tr>
                ))
                : (records ?? []).slice(0, 50).map(r => (
                  <tr key={r.id} className="border-t border-border hover:bg-secondary/40 transition-colors">
                    <td className="px-4 py-2 text-xs stat-number">{r.date}</td>
                    <td className="px-4 py-2 text-xs capitalize">{r.shift}</td>
                    <td className="px-4 py-2 text-xs">{r.operatorName}</td>
                    <td className="px-4 py-2 text-xs stat-number font-medium">{r.gradeGPT.toFixed(2)}</td>
                    <td className={`px-4 py-2 text-xs stat-number font-semibold ${r.recoveryPct < 85 ? "text-red-400" : r.recoveryPct >= 92 ? "text-green-400" : "text-primary"}`}>
                      {r.recoveryPct.toFixed(1)}%
                    </td>
                    <td className="px-4 py-2 text-xs stat-number">{r.elutionGrams ? r.elutionGrams.toFixed(1) : "—"}</td>
                    <td className="px-4 py-2 text-xs stat-number">{r.smeltingGrams ? r.smeltingGrams.toFixed(1) : "—"}</td>
                    <td className="px-4 py-2 text-xs stat-number">{r.tonnesProcessed ? r.tonnesProcessed.toFixed(0) : "—"}</td>
                  </tr>
                ))
              }
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
