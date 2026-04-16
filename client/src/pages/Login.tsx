import { useState, useCallback } from "react";
import { apiRequest } from "@/lib/queryClient";
import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Delete, LogIn } from "lucide-react";

const KEYS = ["1","2","3","4","5","6","7","8","9","","0","⌫"];

export default function Login() {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const press = useCallback((key: string) => {
    if (key === "⌫") { setPin(p => p.slice(0, -1)); setError(""); return; }
    if (pin.length >= 6) return;
    const next = pin + key;
    setPin(next);
    if (next.length >= 4) tryLogin(next);
  }, [pin]);

  async function tryLogin(p: string) {
    setLoading(true);
    setError("");
    try {
      const res = await apiRequest("POST", "/api/auth/login", { pin: p });
      if (!res.ok) { setError("Invalid PIN — try again"); setPin(""); setLoading(false); return; }
      const user = await res.json();
      auth.setUser(user);
    } catch {
      setError("Connection error"); setPin(""); setLoading(false);
    }
  }

  return (
    <div className="h-dvh flex flex-col items-center justify-center bg-background">
      {/* Logo */}
      <div className="mb-8 text-center">
        <svg width="48" height="48" viewBox="0 0 32 32" fill="none" className="mx-auto mb-3" aria-label="CIP Monitor">
          <rect width="32" height="32" rx="6" fill="hsl(42 88% 48%)" />
          <path d="M8 24 L16 9 L24 24" stroke="hsl(220 15% 8%)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M11 20 L21 20" stroke="hsl(220 15% 8%)" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <h1 className="text-xl font-bold text-foreground">CIP Plant Monitor</h1>
        <p className="text-sm text-muted-foreground mt-1">Enter your shift PIN to continue</p>
      </div>

      {/* PIN display */}
      <div className="flex gap-3 mb-6" data-testid="pin-display">
        {[0,1,2,3].map(i => (
          <div key={i} className={`w-12 h-12 rounded-lg border-2 flex items-center justify-center text-2xl font-bold transition-all
            ${pin.length > i ? "border-primary bg-primary/15 text-primary" : "border-border bg-card text-muted-foreground"}`}>
            {pin.length > i ? "●" : "○"}
          </div>
        ))}
      </div>

      {/* Error */}
      {error && (
        <div className="mb-4 px-4 py-2 rounded-lg bg-destructive/15 border border-destructive/40 text-sm text-destructive font-medium" data-testid="login-error">
          {error}
        </div>
      )}

      {/* Keypad */}
      <div className="grid grid-cols-3 gap-3 w-64" data-testid="pin-keypad">
        {KEYS.map((key, i) => (
          key === "" ? <div key={i} /> :
          <Button
            key={i}
            variant={key === "⌫" ? "outline" : "secondary"}
            className="h-14 text-lg font-semibold"
            onClick={() => press(key)}
            disabled={loading || (key !== "⌫" && pin.length >= 4)}
            data-testid={`pin-key-${key}`}
          >
            {key === "⌫" ? <Delete className="h-5 w-5" /> : key}
          </Button>
        ))}
      </div>

      {loading && <p className="mt-4 text-sm text-muted-foreground animate-pulse">Verifying...</p>}

      {/* Default PINs hint */}
      <div className="mt-8 max-w-xs text-center">
        <p className="text-xs text-muted-foreground mb-2">Default PINs (change in Admin → Users):</p>
        <div className="flex flex-wrap gap-2 justify-center">
          {[["Admin","0000"],["Day Sup","1111"],["Aft Sup","2222"],["Night Sup","3333"],["Operator A","1234"],["Operator B","5678"]].map(([role, pin]) => (
            <Badge key={role} variant="outline" className="text-xs">
              {role}: <span className="font-mono ml-1 text-primary">{pin}</span>
            </Badge>
          ))}
        </div>
      </div>
    </div>
  );
}
