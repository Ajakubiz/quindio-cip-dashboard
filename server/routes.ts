import type { Express, Request, Response } from "express";
import { Server } from "http";
import { storage } from "./storage";
import {
  insertTankReadingSchema, insertGoldRecoverySchema, insertShiftLogSchema,
  insertAlertThresholdSchema, insertUserSchema, insertProductionTargetSchema,
} from "@shared/schema";
import { z } from "zod";

export function registerRoutes(httpServer: Server, app: Express) {

  // ── AUTH ──────────────────────────────────────────────────────────
  app.post("/api/auth/login", (req, res) => {
    const { pin } = req.body;
    if (!pin) return res.status(400).json({ error: "PIN required" });
    const user = storage.getUserByPin(String(pin));
    if (!user) return res.status(401).json({ error: "Invalid PIN" });
    // Return user info (no password/token needed for simple PIN auth)
    res.json({ id: user.id, name: user.name, role: user.role, shift: user.shift });
  });

  // ── USERS (admin) ─────────────────────────────────────────────────
  app.get("/api/users", (_req, res) => res.json(storage.getUsers()));
  app.post("/api/users", (req, res) => {
    const parsed = insertUserSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    res.status(201).json(storage.insertUser(parsed.data));
  });
  app.patch("/api/users/:id", (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
    res.json(storage.updateUser(id, req.body));
  });
  app.delete("/api/users/:id", (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
    storage.deleteUser(id);
    res.json({ success: true });
  });

  // ── TANK READINGS ─────────────────────────────────────────────────
  app.get("/api/tank-readings", (_req, res) => res.json(storage.getTankReadings(300)));
  app.get("/api/tank-readings/latest", (_req, res) => res.json(storage.getLatestReadingsPerTank()));
  app.post("/api/tank-readings", (req, res) => {
    const parsed = insertTankReadingSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    res.status(201).json(storage.insertTankReading(parsed.data));
  });

  // ── GOLD RECOVERY ─────────────────────────────────────────────────
  app.get("/api/gold-recovery", (_req, res) => res.json(storage.getGoldRecovery(90)));
  app.post("/api/gold-recovery", (req, res) => {
    const parsed = insertGoldRecoverySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    res.status(201).json(storage.insertGoldRecovery(parsed.data));
  });

  // ── SHIFT LOGS ────────────────────────────────────────────────────
  app.get("/api/shift-logs", (_req, res) => res.json(storage.getShiftLogs(50)));
  app.post("/api/shift-logs", (req, res) => {
    const parsed = insertShiftLogSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    res.status(201).json(storage.insertShiftLog(parsed.data));
  });

  // ── EXPORT: Shift Report CSV ──────────────────────────────────────
  app.get("/api/export/shift-report-csv", (req, res) => {
    const logs = storage.getShiftLogs(200);
    const headers = ["Date", "Shift", "Supervisor", "Operators", "Equipment Status", "Incident", "NaCN Used (kg)", "Lime Used (kg)", "Power (kWh)", "Notes"];
    const rows = logs.map(l => {
      const ops = (() => { try { return JSON.parse(l.operatorNames).join(" | "); } catch { return l.operatorNames; } })();
      return [
        l.logDate, l.shift, l.supervisorName, ops, l.equipmentStatus,
        l.incidentsOccurred ? l.incidentDescription ?? "Yes" : "No",
        l.reagentUsageCyanide ?? "", l.reagentUsageLime ?? "", l.powerConsumption ?? "",
        (l.generalNotes ?? "").replace(/,/g, ";"),
      ].join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="shift-report-${new Date().toISOString().split("T")[0]}.csv"`);
    res.send(csv);
  });

  // ── EXPORT: Gold Recovery CSV ─────────────────────────────────────
  app.get("/api/export/recovery-csv", (_req, res) => {
    const records = storage.getGoldRecovery(500);
    const headers = ["Date", "Shift", "Operator", "Head Grade (g/t)", "Recovery %", "Elution (g)", "Smelting (g)", "Tonnes Processed", "Notes"];
    const rows = records.map(r => [
      r.date, r.shift, r.operatorName, r.gradeGPT, r.recoveryPct,
      r.elutionGrams ?? "", r.smeltingGrams ?? "", r.tonnesProcessed ?? "",
      (r.notes ?? "").replace(/,/g, ";"),
    ].join(","));
    const csv = [headers.join(","), ...rows].join("\n");
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="gold-recovery-${new Date().toISOString().split("T")[0]}.csv"`);
    res.send(csv);
  });

  // ── PRODUCTION TARGETS ────────────────────────────────────────────
  app.get("/api/production-targets", (_req, res) => res.json(storage.getProductionTargets()));
  app.put("/api/production-targets", (req, res) => {
    const parsed = insertProductionTargetSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    res.json(storage.upsertProductionTarget(parsed.data));
  });

  // ── PRODUCTION SUMMARY ────────────────────────────────────────────
  app.get("/api/production-summary", (_req, res) => {
    const recovery = storage.getGoldRecovery(90);
    const targets = storage.getProductionTargets();

    // Group recovery by week (Monday-anchored)
    const weeklyMap: Record<string, { oz: number; records: typeof recovery }> = {};
    for (const r of recovery) {
      const d = new Date(r.date);
      const day = d.getDay();
      const diff = day === 0 ? -6 : 1 - day;
      const monday = new Date(d);
      monday.setDate(d.getDate() + diff);
      const weekKey = monday.toISOString().split("T")[0];
      if (!weeklyMap[weekKey]) weeklyMap[weekKey] = { oz: 0, records: [] };
      const grams =
        r.elutionGrams ??
        (r.gradeGPT * (r.tonnesProcessed ?? 500) * (r.recoveryPct / 100)) / 1000;
      weeklyMap[weekKey].oz += grams / 31.1035;
      weeklyMap[weekKey].records.push(r);
    }

    // Build weekly summary rows
    const weeks = Object.entries(weeklyMap)
      .map(([weekStart, data]) => {
        const target = targets.find((t) => t.weekStart === weekStart);
        const targetOz = target?.targetOzWeek ?? null;
        const actualOz = +data.oz.toFixed(2);
        const revenueUsd = target?.goldPriceUsd
          ? +(actualOz * target.goldPriceUsd).toFixed(0)
          : null;
        const pctOfTarget = targetOz
          ? +((actualOz / targetOz) * 100).toFixed(1)
          : null;
        return {
          weekStart,
          actualOz,
          targetOz,
          pctOfTarget,
          revenueUsd,
          goldPriceUsd: target?.goldPriceUsd ?? null,
          shifts: data.records.length,
        };
      })
      .sort((a, b) => b.weekStart.localeCompare(a.weekStart));

    // Daily breakdown for current week
    const todayStr = new Date().toISOString().split("T")[0];
    const thisMonday = (() => {
      const d = new Date();
      const day = d.getDay();
      const diff = day === 0 ? -6 : 1 - day;
      d.setDate(d.getDate() + diff);
      return d.toISOString().split("T")[0];
    })();

    const dailyThisWeek: Record<string, number> = {};
    for (const r of recovery) {
      if (r.date >= thisMonday && r.date <= todayStr) {
        if (!dailyThisWeek[r.date]) dailyThisWeek[r.date] = 0;
        const grams =
          r.elutionGrams ??
          (r.gradeGPT * (r.tonnesProcessed ?? 500) * (r.recoveryPct / 100)) / 1000;
        dailyThisWeek[r.date] += grams / 31.1035;
      }
    }

    const dailyBreakdown = Object.entries(dailyThisWeek)
      .map(([date, oz]) => ({ date, oz: +oz.toFixed(2) }))
      .sort((a, b) => a.date.localeCompare(b.date));

    res.json({ weeks, dailyBreakdown, currentWeek: thisMonday });
  });

  // ── ROLLING AVERAGES ──────────────────────────────────────────────
  app.get("/api/rolling-averages", (req, res) => {
    const daysParam = parseInt(req.query.days as string);
    const days: 7 | 30 = daysParam === 30 ? 30 : 7;
    res.json(storage.getRollingAverages(days));
  });

  // ── VARIANCE FLAGS ────────────────────────────────────────────────
  app.get("/api/variance-flags", (req, res) => {
    const limitParam = parseInt(req.query.limit as string);
    const limit = isNaN(limitParam) ? 50 : Math.min(limitParam, 200);
    res.json(storage.getVarianceFlags(limit));
  });

  // ── ALERT THRESHOLDS ─────────────────────────────────────────────
  app.get("/api/thresholds", (_req, res) => res.json(storage.getAlertThresholds()));
  app.put("/api/thresholds", (req, res) => {
    const schema = z.array(insertAlertThresholdSchema);
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    res.json(parsed.data.map(t => storage.upsertAlertThreshold(t)));
  });

  // ── SUMMARY (dashboard) ───────────────────────────────────────────
  app.get("/api/summary", (_req, res) => {
    const latestTanks = storage.getLatestReadingsPerTank();
    const recovery = storage.getGoldRecovery(3);
    const thresholds = storage.getAlertThresholds();
    const rollingAvg = storage.getRollingAverages(7);
    const varianceFlags = storage.getVarianceFlags(100);

    const thMap: Record<string, number> = {};
    for (const t of thresholds) thMap[t.parameter] = t.value;

    const alerts: Array<{
      tank?: number;
      tankType?: string;
      parameter: string;
      value: number;
      threshold: number;
      type: "high" | "low";
    }> = [];

    for (const r of latestTanks) {
      if (r.phLevel < (thMap.ph_low ?? 9.5))
        alerts.push({ tank: r.tankNumber, tankType: r.tankType, parameter: "pH", value: r.phLevel, threshold: thMap.ph_low ?? 9.5, type: "low" });
      if (r.phLevel > (thMap.ph_high ?? 11.5))
        alerts.push({ tank: r.tankNumber, tankType: r.tankType, parameter: "pH", value: r.phLevel, threshold: thMap.ph_high ?? 11.5, type: "high" });
      if (r.cyanideLevel < (thMap.cyanide_low ?? 150))
        alerts.push({ tank: r.tankNumber, tankType: r.tankType, parameter: "Cyanide", value: r.cyanideLevel, threshold: thMap.cyanide_low ?? 150, type: "low" });
      if (r.cyanideLevel > (thMap.cyanide_high ?? 600))
        alerts.push({ tank: r.tankNumber, tankType: r.tankType, parameter: "Cyanide", value: r.cyanideLevel, threshold: thMap.cyanide_high ?? 600, type: "high" });
      if (r.carbonLoading < (thMap.carbon_loading_low ?? 1000))
        alerts.push({ tank: r.tankNumber, tankType: r.tankType, parameter: "Carbon Loading", value: r.carbonLoading, threshold: thMap.carbon_loading_low ?? 1000, type: "low" });
      if (r.carbonLoading > (thMap.carbon_loading_high ?? 8000))
        alerts.push({ tank: r.tankNumber, tankType: r.tankType, parameter: "Carbon Loading", value: r.carbonLoading, threshold: thMap.carbon_loading_high ?? 8000, type: "high" });
    }

    // Recovery alert using 90% target
    const avgRecovery =
      recovery.length > 0
        ? recovery.reduce((s, r) => s + r.recoveryPct, 0) / recovery.length
        : 0;

    if (avgRecovery < (thMap.recovery_low ?? 90)) {
      alerts.push({
        parameter: "Recovery",
        value: +avgRecovery.toFixed(1),
        threshold: thMap.recovery_low ?? 90,
        type: "low",
      });
    }

    const varianceFlagCount7d = varianceFlags.filter((f) => {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 7);
      return new Date(f.date) >= cutoff;
    }).length;

    res.json({
      latestTanks,
      recentRecovery: recovery,
      alerts,
      avgRecovery: +avgRecovery.toFixed(1),
      recovery7day: rollingAvg.recovery,
      recoveryTarget: thMap.recovery_target ?? 90,
      varianceFlagCount7d,
      thresholds: thMap,
    });
  });
}
