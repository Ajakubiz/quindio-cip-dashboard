import { useState, useEffect } from "react";
import { Switch, Route, Router } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { Layout } from "@/components/Layout";
import { auth } from "@/lib/auth";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import TankReadings from "@/pages/TankReadings";
import GoldRecovery from "@/pages/GoldRecovery";
import ShiftLogPage from "@/pages/ShiftLog";
import ThresholdsPage from "@/pages/Thresholds";
import Production from "@/pages/Production";
import UserManagement from "@/pages/UserManagement";
import NotFound from "@/pages/not-found";

export default function App() {
  const [user, setUser] = useState(auth.getUser());

  useEffect(() => {
    return auth.subscribe(() => setUser(auth.getUser()));
  }, []);

  if (!user) {
    return (
      <QueryClientProvider client={queryClient}>
        <Login />
        <Toaster />
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <Router hook={useHashLocation}>
        <Layout>
          <Switch>
            <Route path="/" component={Dashboard} />
            <Route path="/tanks" component={TankReadings} />
            <Route path="/recovery" component={GoldRecovery} />
            <Route path="/production" component={Production} />
            <Route path="/shift-log" component={ShiftLogPage} />
            <Route path="/thresholds" component={ThresholdsPage} />
            <Route path="/users" component={UserManagement} />
            <Route component={NotFound} />
          </Switch>
        </Layout>
      </Router>
      <Toaster />
    </QueryClientProvider>
  );
}
