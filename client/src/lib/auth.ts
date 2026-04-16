// Simple in-memory auth context (no localStorage — sandboxed iframe safe)
export interface AuthUser {
  id: number;
  name: string;
  role: "admin" | "supervisor" | "operator";
  shift: string | null;
}

// Module-level singleton (survives re-renders, resets on page refresh)
let _currentUser: AuthUser | null = null;
let _listeners: Array<() => void> = [];

export const auth = {
  getUser(): AuthUser | null { return _currentUser; },
  setUser(user: AuthUser | null) {
    _currentUser = user;
    _listeners.forEach(fn => fn());
  },
  isAdmin(): boolean { return _currentUser?.role === "admin"; },
  isSupervisor(): boolean { return _currentUser?.role === "supervisor" || _currentUser?.role === "admin"; },
  subscribe(fn: () => void) {
    _listeners.push(fn);
    return () => { _listeners = _listeners.filter(l => l !== fn); };
  },
};
