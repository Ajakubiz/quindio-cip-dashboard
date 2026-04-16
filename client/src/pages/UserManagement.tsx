import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { UserPlus, Trash2, ShieldCheck, Users } from "lucide-react";
import type { User } from "@shared/schema";
import { auth } from "@/lib/auth";

export default function UserManagement() {
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", pin: "", role: "operator", shift: "" });

  const { data: users, isLoading } = useQuery<User[]>({
    queryKey: ["/api/users"],
    queryFn: () => apiRequest("GET", "/api/users").then(r => r.json()),
  });

  const addMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/users", data).then(r => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "User added" });
      setForm({ name: "", pin: "", role: "operator", shift: "" });
      setShowForm(false);
    },
    onError: () => toast({ title: "Error", description: "Failed to add user.", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/users/${id}`).then(r => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "User removed" });
    },
  });

  const roleColors: Record<string, string> = {
    admin: "border-primary/50 text-primary bg-primary/10",
    supervisor: "border-blue-500/40 text-blue-400 bg-blue-500/10",
    operator: "border-muted-foreground/40 text-muted-foreground",
  };

  if (!auth.isAdmin()) {
    return (
      <div className="p-6 flex flex-col items-center justify-center min-h-64">
        <ShieldCheck className="h-12 w-12 text-muted-foreground mb-3" />
        <p className="text-muted-foreground">Admin access required to manage users.</p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4 max-w-[800px]">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" /> User & PIN Management
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">Manage shift PINs and roles</p>
        </div>
        <Button size="sm" onClick={() => setShowForm(s => !s)} data-testid="button-add-user">
          <UserPlus className="h-4 w-4 mr-1.5" /> Add User
        </Button>
      </div>

      {showForm && (
        <Card className="border-primary/30">
          <CardHeader className="py-3 px-4 border-b border-border">
            <CardTitle className="text-sm font-semibold">New User</CardTitle>
          </CardHeader>
          <CardContent className="px-4 py-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Full Name</label>
                <Input value={form.name} onChange={e => setForm(s => ({ ...s, name: e.target.value }))} placeholder="J. Smith" data-testid="input-user-name" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">PIN (4 digits)</label>
                <Input value={form.pin} onChange={e => setForm(s => ({ ...s, pin: e.target.value.slice(0, 6) }))} placeholder="1234" maxLength={6} type="password" data-testid="input-user-pin" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Role</label>
                <Select value={form.role} onValueChange={v => setForm(s => ({ ...s, role: v }))}>
                  <SelectTrigger data-testid="select-role"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="supervisor">Supervisor</SelectItem>
                    <SelectItem value="operator">Operator</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Shift</label>
                <Select value={form.shift || "none"} onValueChange={v => setForm(s => ({ ...s, shift: v === "none" ? "" : v }))}>
                  <SelectTrigger data-testid="select-user-shift"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">All / Admin</SelectItem>
                    <SelectItem value="day">Day</SelectItem>
                    <SelectItem value="afternoon">Afternoon</SelectItem>
                    <SelectItem value="night">Night</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex gap-2 mt-3">
              <Button size="sm" disabled={!form.name || !form.pin || addMutation.isPending} data-testid="button-save-user"
                onClick={() => addMutation.mutate({ name: form.name, pin: form.pin, role: form.role, shift: form.shift || null, active: 1 })}>
                {addMutation.isPending ? "Saving..." : "Save User"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="border-border">
        <CardHeader className="py-3 px-4 border-b border-border">
          <CardTitle className="text-sm font-semibold">Current Users</CardTitle>
        </CardHeader>
        <div className="divide-y divide-border">
          {isLoading
            ? [...Array(4)].map((_, i) => <div key={i} className="px-4 py-3"><div className="h-8 bg-secondary rounded animate-pulse" /></div>)
            : (users ?? []).filter(u => u.active).map(u => (
              <div key={u.id} className="flex items-center justify-between px-4 py-3 hover:bg-secondary/30 transition-colors" data-testid={`user-row-${u.id}`}>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-foreground">
                    {u.name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{u.name}</p>
                    <p className="text-xs text-muted-foreground capitalize">{u.shift ? `${u.shift} shift` : "All shifts"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant="outline" className={`text-xs capitalize ${roleColors[u.role] ?? ""}`}>{u.role}</Badge>
                  <div className="text-xs text-muted-foreground font-mono bg-secondary px-2 py-0.5 rounded">
                    {"●".repeat(u.pin.length)}
                  </div>
                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                    onClick={() => deleteMutation.mutate(u.id)} data-testid={`button-delete-user-${u.id}`}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))
          }
        </div>
      </Card>

      <Card className="border-border bg-secondary/20">
        <CardContent className="px-4 py-3">
          <p className="text-xs text-muted-foreground"><span className="text-foreground font-medium">Security note:</span> PINs are stored as plain text in the local database. For a plant-floor app this is intentional — operators enter PINs quickly on shared terminals. Do not reuse PINs from other systems.</p>
        </CardContent>
      </Card>
    </div>
  );
}
