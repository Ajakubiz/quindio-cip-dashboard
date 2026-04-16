import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertShiftLogSchema, type ShiftLog, type InsertShiftLog } from "@shared/schema";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ClipboardList, AlertTriangle, CheckCircle, AlertCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const formSchema = insertShiftLogSchema.extend({
  reagentUsageCyanide: z.coerce.number().min(0).optional(),
  reagentUsageLime: z.coerce.number().min(0).optional(),
  powerConsumption: z.coerce.number().min(0).optional(),
  incidentsOccurred: z.coerce.number().min(0).max(1).default(0),
});

const statusIcon = (s: string) => {
  if (s === "shutdown") return <AlertCircle className="h-3.5 w-3.5 text-red-400" />;
  if (s === "warning") return <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />;
  return <CheckCircle className="h-3.5 w-3.5 text-green-400" />;
};

export default function ShiftLogPage() {
  const { toast } = useToast();

  const { data: logs, isLoading } = useQuery<ShiftLog[]>({
    queryKey: ["/api/shift-logs"],
    queryFn: () => apiRequest("GET", "/api/shift-logs").then(r => r.json()),
  });

  const form = useForm<InsertShiftLog>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      logDate: new Date().toISOString().split("T")[0],
      shift: "day",
      supervisorName: "",
      operatorNames: JSON.stringify([]),
      equipmentStatus: "normal",
      incidentsOccurred: 0,
      incidentDescription: "",
      reagentUsageCyanide: undefined,
      reagentUsageLime: undefined,
      powerConsumption: undefined,
      generalNotes: "",
      createdAt: new Date().toISOString(),
    },
  });

  const watchIncident = form.watch("incidentsOccurred");

  const mutation = useMutation({
    mutationFn: (data: InsertShiftLog) => apiRequest("POST", "/api/shift-logs", data).then(r => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shift-logs"] });
      toast({ title: "Shift log saved", description: "Shift report has been recorded." });
      form.reset({
        logDate: new Date().toISOString().split("T")[0],
        shift: "day",
        supervisorName: "",
        operatorNames: JSON.stringify([]),
        equipmentStatus: "normal",
        incidentsOccurred: 0,
        incidentDescription: "",
        generalNotes: "",
        createdAt: new Date().toISOString(),
      });
    },
    onError: () => toast({ title: "Error", description: "Failed to save log.", variant: "destructive" }),
  });

  function onSubmit(data: InsertShiftLog) {
    // Parse operator names from comma-separated input
    let ops = data.operatorNames;
    try {
      JSON.parse(ops); // already JSON
    } catch {
      // convert comma-separated to JSON
      ops = JSON.stringify(ops.split(",").map(s => s.trim()).filter(Boolean));
    }
    mutation.mutate({ ...data, operatorNames: ops, createdAt: new Date().toISOString() });
  }

  return (
    <div className="p-6 space-y-5 max-w-[1100px]">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <ClipboardList className="h-5 w-5 text-primary" /> Shift Log Entry
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">Complete end-of-shift report and process summary</p>
      </div>

      {/* Shift Log Form */}
      <Card className="border-primary/20">
        <CardHeader className="py-3 px-4 border-b border-border">
          <CardTitle className="text-sm font-semibold">New Shift Report</CardTitle>
        </CardHeader>
        <CardContent className="px-4 py-4">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">

              {/* Section 1: Identification */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <FormField control={form.control} name="logDate" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Shift Date</FormLabel>
                    <FormControl><Input type="date" {...field} data-testid="input-log-date" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="shift" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Shift</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger data-testid="select-shift-log"><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="day">Day (06:00–14:00)</SelectItem>
                        <SelectItem value="afternoon">Afternoon (14:00–22:00)</SelectItem>
                        <SelectItem value="night">Night (22:00–06:00)</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="supervisorName" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Shift Supervisor</FormLabel>
                    <FormControl><Input {...field} placeholder="Full name" data-testid="input-supervisor" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="operatorNames" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Operators (comma-separated)</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="A. Smith, B. Jones"
                        data-testid="input-operators"
                        value={(() => {
                          try { const p = JSON.parse(field.value); return Array.isArray(p) ? p.join(", ") : field.value; } catch { return field.value; }
                        })()}
                        onChange={e => field.onChange(e.target.value)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              {/* Section 2: Equipment */}
              <div className="border border-border rounded-lg p-4 space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Equipment & Operations</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <FormField control={form.control} name="equipmentStatus" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs">Equipment Status</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger data-testid="select-equipment-status"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="normal">Normal</SelectItem>
                          <SelectItem value="warning">Warning</SelectItem>
                          <SelectItem value="shutdown">Shutdown</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="reagentUsageCyanide" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs">NaCN Used (kg)</FormLabel>
                      <FormControl><Input {...field} type="number" step="0.1" placeholder="90" data-testid="input-cyanide-usage" value={field.value ?? ""} /></FormControl>
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="reagentUsageLime" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs">Lime Used (kg)</FormLabel>
                      <FormControl><Input {...field} type="number" step="0.1" placeholder="130" data-testid="input-lime-usage" value={field.value ?? ""} /></FormControl>
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="powerConsumption" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs">Power (kWh)</FormLabel>
                      <FormControl><Input {...field} type="number" step="1" placeholder="4400" data-testid="input-power" value={field.value ?? ""} /></FormControl>
                    </FormItem>
                  )} />
                </div>
              </div>

              {/* Section 3: Incidents */}
              <div className="border border-border rounded-lg p-4 space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Incidents & Safety</p>
                <FormField control={form.control} name="incidentsOccurred" render={({ field }) => (
                  <FormItem className="flex items-center gap-3">
                    <FormLabel className="text-sm m-0">Incident occurred this shift?</FormLabel>
                    <FormControl>
                      <Switch
                        checked={field.value === 1}
                        onCheckedChange={v => field.onChange(v ? 1 : 0)}
                        data-testid="switch-incident"
                      />
                    </FormControl>
                  </FormItem>
                )} />
                {watchIncident === 1 && (
                  <FormField control={form.control} name="incidentDescription" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs">Incident Description</FormLabel>
                      <FormControl>
                        <Textarea {...field} className="h-20 resize-none" placeholder="Describe the incident, affected equipment, corrective actions taken..." data-testid="textarea-incident" value={field.value ?? ""} />
                      </FormControl>
                    </FormItem>
                  )} />
                )}
              </div>

              {/* Section 4: General Notes */}
              <FormField control={form.control} name="generalNotes" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs">General Shift Notes</FormLabel>
                  <FormControl>
                    <Textarea {...field} className="h-24 resize-none" placeholder="Process observations, maintenance items, handover notes for next shift..." data-testid="textarea-general-notes" value={field.value ?? ""} />
                  </FormControl>
                </FormItem>
              )} />

              <Button type="submit" disabled={mutation.isPending} data-testid="button-submit-shift-log">
                {mutation.isPending ? "Saving..." : "Submit Shift Log"}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      {/* Log history */}
      <Card className="border-border">
        <CardHeader className="py-3 px-4 border-b border-border">
          <CardTitle className="text-sm font-semibold">Recent Shift Logs</CardTitle>
        </CardHeader>
        <div className="divide-y divide-border">
          {isLoading
            ? [...Array(3)].map((_, i) => <div key={i} className="px-4 py-3"><Skeleton className="h-16" /></div>)
            : (logs ?? []).slice(0, 20).map(log => {
              const ops = (() => { try { return JSON.parse(log.operatorNames); } catch { return [log.operatorNames]; } })();
              return (
                <div key={log.id} className="px-4 py-3 hover:bg-secondary/30 transition-colors" data-testid={`log-entry-${log.id}`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-2 min-w-0">
                      {statusIcon(log.equipmentStatus)}
                      <div>
                        <div className="text-sm font-medium flex items-center gap-2">
                          {log.logDate} · <span className="capitalize">{log.shift}</span> shift
                          {log.incidentsOccurred === 1 && (
                            <Badge variant="outline" className="text-[10px] border-red-500/40 text-red-400 bg-red-500/10 ml-1">Incident</Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Supervisor: {log.supervisorName} · Operators: {Array.isArray(ops) ? ops.join(", ") : ops}
                        </div>
                      </div>
                    </div>
                    <div className="text-xs text-right text-muted-foreground shrink-0">
                      {log.reagentUsageCyanide && <div>NaCN: {log.reagentUsageCyanide} kg</div>}
                      {log.powerConsumption && <div>Power: {log.powerConsumption.toLocaleString()} kWh</div>}
                    </div>
                  </div>
                  {log.generalNotes && (
                    <p className="mt-1.5 text-xs text-muted-foreground line-clamp-2">{log.generalNotes}</p>
                  )}
                  {log.incidentDescription && (
                    <div className="mt-1.5 flex items-start gap-1.5 text-xs text-red-300 bg-red-500/10 rounded px-2 py-1">
                      <AlertTriangle className="h-3 w-3 shrink-0 mt-0.5" />
                      <span className="line-clamp-2">{log.incidentDescription}</span>
                    </div>
                  )}
                </div>
              );
            })
          }
        </div>
      </Card>
    </div>
  );
}
