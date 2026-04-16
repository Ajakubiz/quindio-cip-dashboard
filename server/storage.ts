import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import { eq, desc, and, gte } from "drizzle-orm";
import {
  tankReadings, goldRecovery, shiftLogs, alertThresholds, users, productionTargets,
  type TankReading, type InsertTankReading,
  type GoldRecovery, type InsertGoldRecovery,
  type ShiftLog, type InsertShiftLog,
  type AlertThreshold, type InsertAlertThreshold,
  type User, type InsertUser,
  type ProductionTarget, type InsertProductionTarget,
} from "@shared/schema";

const sqlite = new Database("cip.db");
const db = drizzle(sqlite);

// ── CREATE TABLES ─────────────────────────────────────────────────
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS tank_readings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recorded_at TEXT NOT NULL,
    shift TEXT NOT NULL,
    operator_name TEXT NOT NULL,
    tank_number INTEGER NOT NULL,
    tank_type TEXT NOT NULL DEFAULT 'carbon',
    ph_level REAL NOT NULL,
    cyanide_level REAL NOT NULL,
    carbon_loading REAL NOT NULL,
    dissolved_o2 REAL,
    is_flagged INTEGER NOT NULL DEFAULT 0,
    notes TEXT
  );
  CREATE TABLE IF NOT EXISTS gold_recovery (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    shift TEXT NOT NULL,
    operator_name TEXT NOT NULL,
    grade_gpt REAL NOT NULL,
    recovery_pct REAL NOT NULL,
    elution_grams REAL,
    smelting_grams REAL,
    tonnes_processed REAL,
    reason_code TEXT,
    is_flagged INTEGER NOT NULL DEFAULT 0,
    deviation_pct REAL,
    notes TEXT
  );
  CREATE TABLE IF NOT EXISTS shift_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    log_date TEXT NOT NULL,
    shift TEXT NOT NULL,
    supervisor_name TEXT NOT NULL,
    operator_names TEXT NOT NULL,
    equipment_status TEXT NOT NULL,
    incidents_occurred INTEGER NOT NULL DEFAULT 0,
    incident_description TEXT,
    reagent_usage_cyanide REAL,
    reagent_usage_lime REAL,
    power_consumption REAL,
    general_notes TEXT,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS alert_thresholds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    parameter TEXT NOT NULL UNIQUE,
    value REAL NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    pin TEXT NOT NULL,
    role TEXT NOT NULL,
    shift TEXT,
    active INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS production_targets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    week_start TEXT NOT NULL UNIQUE,
    target_oz_week REAL NOT NULL,
    gold_price_usd REAL,
    notes TEXT
  );
`);

// ── SEED DEFAULT THRESHOLDS ───────────────────────────────────────
const existingThresholds = db.select().from(alertThresholds).all();
if (existingThresholds.length === 0) {
  const now = new Date().toISOString();
  const defaults = [
    { parameter: "ph_low",              value: 9.5,  updatedAt: now },
    { parameter: "ph_high",             value: 11.5, updatedAt: now },
    { parameter: "cyanide_low",         value: 150,  updatedAt: now },
    { parameter: "cyanide_high",        value: 600,  updatedAt: now },
    { parameter: "carbon_loading_low",  value: 1000, updatedAt: now },
    { parameter: "carbon_loading_high", value: 8000, updatedAt: now },
    { parameter: "recovery_low",        value: 90,   updatedAt: now },
    { parameter: "recovery_target",     value: 90,   updatedAt: now },
  ];
  for (const t of defaults) {
    db.insert(alertThresholds).values(t).run();
  }
}

// ── SEED DEFAULT USERS ────────────────────────────────────────────
const existingUsers = db.select().from(users).all();
if (existingUsers.length === 0) {
  const defaultUsers = [
    { name: "Admin",                pin: "0000", role: "admin",      shift: null,        active: 1 },
    { name: "Day Supervisor",       pin: "1111", role: "supervisor", shift: "day",        active: 1 },
    { name: "Afternoon Supervisor", pin: "2222", role: "supervisor", shift: "afternoon",  active: 1 },
    { name: "Night Supervisor",     pin: "3333", role: "supervisor", shift: "night",      active: 1 },
    { name: "Operator A",           pin: "1234", role: "operator",   shift: "day",        active: 1 },
    { name: "Operator B",           pin: "5678", role: "operator",   shift: "afternoon",  active: 1 },
  ];
  for (const u of defaultUsers) {
    db.insert(users).values(u).run();
  }
}

// ── SEED PRODUCTION TARGETS ───────────────────────────────────────
const existingTargets = db.select().from(productionTargets).all();
if (existingTargets.length === 0) {
  const now = new Date();
  const day = now.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diff);
  for (let w = 3; w >= 0; w--) {
    const weekDate = new Date(monday);
    weekDate.setDate(monday.getDate() - w * 7);
    const weekStr = weekDate.toISOString().split("T")[0];
    db.insert(productionTargets).values({
      weekStart: weekStr,
      targetOzWeek: 120 + Math.round(Math.random() * 20),
      goldPriceUsd: 3050 + Math.round(Math.random() * 200),
      notes: "Standard weekly target",
    }).run();
  }
}

// ── SEED DEMO TANK READINGS — 18 tanks (4 cyanide + 14 carbon) ────
const existingReadings = db.select().from(tankReadings).limit(1).all();
if (existingReadings.length === 0) {
  const shifts = ["day", "afternoon", "night"] as const;
  const operators = ["Carlos M.", "Diego R.", "Ana P.", "Luis G."];
  const tanks: { number: number; type: "cyanide" | "carbon" }[] = [
    { number: 1, type: "cyanide" }, { number: 2, type: "cyanide" },
    { number: 3, type: "cyanide" }, { number: 4, type: "cyanide" },
    { number: 1,  type: "carbon" }, { number: 2,  type: "carbon" },
    { number: 3,  type: "carbon" }, { number: 4,  type: "carbon" },
    { number: 5,  type: "carbon" }, { number: 6,  type: "carbon" },
    { number: 7,  type: "carbon" }, { number: 8,  type: "carbon" },
    { number: 9,  type: "carbon" }, { number: 10, type: "carbon" },
    { number: 11, type: "carbon" }, { number: 12, type: "carbon" },
    { number: 13, type: "carbon" }, { number: 14, type: "carbon" },
  ];

  for (let daysAgo = 6; daysAgo >= 0; daysAgo--) {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    for (const shift of shifts) {
      for (const tank of tanks) {
        const isCyanide = tank.type === "cyanide";
        db.insert(tankReadings).values({
          recordedAt: new Date(d).toISOString(),
          shift,
          operatorName: operators[Math.floor(Math.random() * operators.length)],
          tankNumber: tank.number,
          tankType: tank.type,
          phLevel: +(10.0 + Math.random() * 1.2).toFixed(2),
          cyanideLevel: isCyanide
            ? +(300 + Math.random() * 150).toFixed(1)
            : +(80  + Math.random() * 80).toFixed(1),
          carbonLoading: isCyanide
            ? +(200  + Math.random() * 200).toFixed(0)
            : +(3000 + Math.random() * 3000).toFixed(0),
          dissolved_o2: +(5.5 + Math.random() * 2).toFixed(2),
          is_flagged: 0,
          notes: null,
        }).run();
      }
    }
  }
}

// ── SEED DEMO GOLD RECOVERY — 7 days × 3 shifts at 90–95% ────────
const existingRecovery = db.select().from(goldRecovery).limit(1).all();
if (existingRecovery.length === 0) {
  const shifts = ["day", "afternoon", "night"] as const;
  const operators = ["Carlos M.", "Diego R.", "Ana P.", "Luis G."];
  for (let daysAgo = 6; daysAgo >= 0; daysAgo--) {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    const dateStr = d.toISOString().split("T")[0];
    for (const shift of shifts) {
      const rec = +(90 + Math.random() * 5).toFixed(2);
      db.insert(goldRecovery).values({
        date: dateStr,
        shift,
        operatorName: operators[Math.floor(Math.random() * operators.length)],
        gradeGPT: +(2.5 + Math.random() * 2.0).toFixed(3),
        recoveryPct: rec,
        elutionGrams: +(180 + Math.random() * 60).toFixed(1),
        smeltingGrams: +(160 + Math.random() * 50).toFixed(1),
        tonnesProcessed: +(480 + Math.random() * 80).toFixed(0),
        reasonCode: "normal",
        is_flagged: 0,
        deviationPct: null,
        notes: null,
      }).run();
    }
  }
}

// ── SEED SHIFT LOGS ───────────────────────────────────────────────
const existingLogs = db.select().from(shiftLogs).limit(1).all();
if (existingLogs.length === 0) {
  const shifts = ["day", "afternoon", "night"] as const;
  const ops = ["Carlos M.", "Diego R.", "Ana P."];
  for (let daysAgo = 6; daysAgo >= 0; daysAgo--) {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    const dateStr = d.toISOString().split("T")[0];
    shifts.forEach((shift, si) => {
      db.insert(shiftLogs).values({
        logDate: dateStr,
        shift,
        supervisorName: ops[si],
        operatorNames: JSON.stringify([ops[si], "Luis G."]),
        equipmentStatus: Math.random() > 0.1 ? "normal" : "warning",
        incidentsOccurred: 0,
        incidentDescription: null,
        reagentUsageCyanide: +(85 + Math.random() * 20).toFixed(1),
        reagentUsageLime: +(120 + Math.random() * 30).toFixed(1),
        powerConsumption: +(4200 + Math.random() * 600).toFixed(0),
        generalNotes: "Shift completed without incident.",
        createdAt: new Date(d).toISOString(),
      }).run();
    });
  }
}

// ── STORAGE INTERFACE ─────────────────────────────────────────────
export interface IStorage {
  getTankReadings(limit?: number): TankReading[];
  getLatestReadingsPerTank(): TankReading[];
  insertTankReading(data: InsertTankReading): TankReading;
  getGoldRecovery(limit?: number): GoldRecovery[];
  insertGoldRecovery(data: InsertGoldRecovery): GoldRecovery;
  getRollingAverages(days: 7 | 30): {
    recovery: { avg: number; min: number; max: number; recordCount: number };
    grade: { avg: number };
    perTank: Array<{ tankNumber: number; tankType: string; avgPh: number; avgCyanide: number; avgCarbonLoading: number }>;
  };
  getVarianceFlags(limit?: number): GoldRecovery[];
  getShiftLogs(limit?: number): ShiftLog[];
  insertShiftLog(data: InsertShiftLog): ShiftLog;
  getAlertThresholds(): AlertThreshold[];
  upsertAlertThreshold(data: InsertAlertThreshold): AlertThreshold;
  getUserByPin(pin: string): User | undefined;
  getUsers(): User[];
  insertUser(data: InsertUser): User;
  updateUser(id: number, data: Partial<InsertUser>): User;
  deleteUser(id: number): void;
  getProductionTargets(): ProductionTarget[];
  upsertProductionTarget(data: InsertProductionTarget): ProductionTarget;
}

export const storage: IStorage = {

  getTankReadings(limit = 300) {
    return db.select().from(tankReadings).orderBy(desc(tankReadings.recordedAt)).limit(limit).all();
  },

  getLatestReadingsPerTank() {
    const all = db.select().from(tankReadings).orderBy(desc(tankReadings.recordedAt)).limit(500).all();
    // Key by type+number to track latest per tank
    const seen = new Map<string, boolean>();
    const latest: TankReading[] = [];
    for (const r of all) {
      const key = `${r.tankType}-${r.tankNumber}`;
      if (!seen.has(key)) {
        seen.set(key, true);
        latest.push(r);
      }
    }
    return latest.sort((a, b) => {
      if (a.tankType !== b.tankType) return a.tankType.localeCompare(b.tankType);
      return a.tankNumber - b.tankNumber;
    });
  },

  insertTankReading(data) {
    return db.insert(tankReadings).values(data).returning().get();
  },

  getGoldRecovery(limit = 90) {
    return db.select().from(goldRecovery).orderBy(desc(goldRecovery.date), desc(goldRecovery.id)).limit(limit).all();
  },

  insertGoldRecovery(data: InsertGoldRecovery): GoldRecovery {
    // Calculate 7-day rolling average
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const cutoff = sevenDaysAgo.toISOString().split("T")[0];

    const recentRecords = db.select().from(goldRecovery).where(gte(goldRecovery.date, cutoff)).all();

    let isFlagged = 0;
    let deviationPct: number | null = null;

    // Always flag if below 90% target
    if (data.recoveryPct < 90) {
      isFlagged = 1;
    }

    // Also flag if >3% below 7-day rolling average
    if (recentRecords.length >= 3) {
      const rollingAvg = recentRecords.reduce((sum, r) => sum + r.recoveryPct, 0) / recentRecords.length;
      deviationPct = +((data.recoveryPct - rollingAvg) / rollingAvg * 100).toFixed(2);
      if (deviationPct < -3) {
        isFlagged = 1;
      }
    }

    return db.insert(goldRecovery).values({ ...data, is_flagged: isFlagged, deviationPct }).returning().get();
  },

  getRollingAverages(days: 7 | 30 = 7) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffDateStr = cutoff.toISOString().split("T")[0];
    const cutoffIsoStr = cutoff.toISOString();

    const recoveryRecords = db.select().from(goldRecovery).where(gte(goldRecovery.date, cutoffDateStr)).all();
    const tankRecords = db.select().from(tankReadings).where(gte(tankReadings.recordedAt, cutoffIsoStr)).all();

    const recoveryAvg = recoveryRecords.length > 0
      ? recoveryRecords.reduce((s, r) => s + r.recoveryPct, 0) / recoveryRecords.length : 0;
    const recoveryMin = recoveryRecords.length > 0 ? Math.min(...recoveryRecords.map(r => r.recoveryPct)) : 0;
    const recoveryMax = recoveryRecords.length > 0 ? Math.max(...recoveryRecords.map(r => r.recoveryPct)) : 0;
    const gradeAvg = recoveryRecords.length > 0
      ? recoveryRecords.reduce((s, r) => s + r.gradeGPT, 0) / recoveryRecords.length : 0;

    const tankMap: Record<string, { ph: number[]; cyanide: number[]; carbon: number[]; type: string }> = {};
    for (const t of tankRecords) {
      const key = `${t.tankType}-${t.tankNumber}`;
      if (!tankMap[key]) tankMap[key] = { ph: [], cyanide: [], carbon: [], type: t.tankType };
      tankMap[key].ph.push(t.phLevel);
      tankMap[key].cyanide.push(t.cyanideLevel);
      tankMap[key].carbon.push(t.carbonLoading);
    }

    const avg = (arr: number[]) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
    const perTank = Object.entries(tankMap).map(([key, vals]) => {
      const [type, num] = key.split("-");
      return {
        tankNumber: parseInt(num),
        tankType: vals.type,
        avgPh: +avg(vals.ph).toFixed(2),
        avgCyanide: +avg(vals.cyanide).toFixed(1),
        avgCarbonLoading: +avg(vals.carbon).toFixed(0),
      };
    }).sort((a, b) => a.tankType.localeCompare(b.tankType) || a.tankNumber - b.tankNumber);

    return {
      recovery: { avg: +recoveryAvg.toFixed(2), min: +recoveryMin.toFixed(2), max: +recoveryMax.toFixed(2), recordCount: recoveryRecords.length },
      grade: { avg: +gradeAvg.toFixed(3) },
      perTank,
    };
  },

  getVarianceFlags(limit = 50) {
    return db.select().from(goldRecovery).where(eq(goldRecovery.is_flagged, 1)).orderBy(desc(goldRecovery.date)).limit(limit).all()
      .sort((a, b) => Math.abs(b.deviationPct ?? 0) - Math.abs(a.deviationPct ?? 0));
  },

  getShiftLogs(limit = 50) {
    return db.select().from(shiftLogs).orderBy(desc(shiftLogs.logDate), desc(shiftLogs.id)).limit(limit).all();
  },

  insertShiftLog(data) { return db.insert(shiftLogs).values(data).returning().get(); },

  getAlertThresholds() { return db.select().from(alertThresholds).all(); },

  upsertAlertThreshold(data) {
    const existing = db.select().from(alertThresholds).where(eq(alertThresholds.parameter, data.parameter)).get();
    if (existing) return db.update(alertThresholds).set({ value: data.value, updatedAt: data.updatedAt }).where(eq(alertThresholds.parameter, data.parameter)).returning().get();
    return db.insert(alertThresholds).values(data).returning().get();
  },

  getUserByPin(pin: string) {
    return db.select().from(users).where(and(eq(users.pin, pin), eq(users.active, 1))).get();
  },

  getUsers() { return db.select().from(users).orderBy(users.role, users.name).all(); },

  insertUser(data) { return db.insert(users).values(data).returning().get(); },

  updateUser(id: number, data: Partial<InsertUser>) {
    return db.update(users).set(data).where(eq(users.id, id)).returning().get();
  },

  deleteUser(id: number) { db.update(users).set({ active: 0 }).where(eq(users.id, id)).run(); },

  getProductionTargets() {
    return db.select().from(productionTargets).orderBy(desc(productionTargets.weekStart)).limit(12).all();
  },

  upsertProductionTarget(data) {
    const existing = db.select().from(productionTargets).where(eq(productionTargets.weekStart, data.weekStart)).get();
    if (existing) return db.update(productionTargets).set(data).where(eq(productionTargets.weekStart, data.weekStart)).returning().get();
    return db.insert(productionTargets).values(data).returning().get();
  },
};
