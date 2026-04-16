import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// --- Tank Readings (pH, cyanide, carbon loading per tank) ---
export const tankReadings = sqliteTable("tank_readings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  recordedAt: text("recorded_at").notNull(),           // ISO string
  shift: text("shift").notNull(),                       // "day" | "afternoon" | "night"
  operatorName: text("operator_name").notNull(),
  tankNumber: integer("tank_number").notNull(),         // cyanide: 1-4 | carbon: 1-14
  tankType: text("tank_type").notNull(),                // "cyanide" | "carbon"
  phLevel: real("ph_level").notNull(),
  cyanideLevel: real("cyanide_level").notNull(),        // ppm
  carbonLoading: real("carbon_loading").notNull(),      // g/t
  dissolved_o2: real("dissolved_o2"),                   // mg/L optional
  is_flagged: integer("is_flagged").notNull().default(0), // 1 = threshold breach
  notes: text("notes"),
});

export const insertTankReadingSchema = createInsertSchema(tankReadings).omit({ id: true });
export type InsertTankReading = z.infer<typeof insertTankReadingSchema>;
export type TankReading = typeof tankReadings.$inferSelect;

// --- Daily Gold Recovery ---
export const goldRecovery = sqliteTable("gold_recovery", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  date: text("date").notNull(),                         // YYYY-MM-DD
  shift: text("shift").notNull(),
  operatorName: text("operator_name").notNull(),
  gradeGPT: real("grade_gpt").notNull(),                // head grade g/t
  recoveryPct: real("recovery_pct").notNull(),          // % gold recovered
  elutionGrams: real("elution_grams"),                  // grams eluted
  smeltingGrams: real("smelting_grams"),                // grams smelted
  tonnesProcessed: real("tonnes_processed"),            // tonnes ore
  reasonCode: text("reason_code"),                      // "process" | "equipment" | "reagent" | "feed_grade" | "startup" | "normal"
  is_flagged: integer("is_flagged").notNull().default(0), // 1 = variance detected
  deviationPct: real("deviation_pct"),                  // % diff from 7-day rolling avg (negative = below avg)
  notes: text("notes"),
});

export const insertGoldRecoverySchema = createInsertSchema(goldRecovery).omit({ id: true });
export type InsertGoldRecovery = z.infer<typeof insertGoldRecoverySchema>;
export type GoldRecovery = typeof goldRecovery.$inferSelect;

// --- Shift Logs ---
export const shiftLogs = sqliteTable("shift_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  logDate: text("log_date").notNull(),                  // YYYY-MM-DD
  shift: text("shift").notNull(),                       // "day" | "afternoon" | "night"
  supervisorName: text("supervisor_name").notNull(),
  operatorNames: text("operator_names").notNull(),      // JSON array string
  equipmentStatus: text("equipment_status").notNull(),  // "normal" | "warning" | "shutdown"
  incidentsOccurred: integer("incidents_occurred").notNull().default(0),
  incidentDescription: text("incident_description"),
  reagentUsageCyanide: real("reagent_usage_cyanide"),   // kg
  reagentUsageLime: real("reagent_usage_lime"),         // kg
  powerConsumption: real("power_consumption"),          // kWh
  generalNotes: text("general_notes"),
  createdAt: text("created_at").notNull(),
});

export const insertShiftLogSchema = createInsertSchema(shiftLogs).omit({ id: true });
export type InsertShiftLog = z.infer<typeof insertShiftLogSchema>;
export type ShiftLog = typeof shiftLogs.$inferSelect;

// --- Alert Thresholds config ---
export const alertThresholds = sqliteTable("alert_thresholds", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  parameter: text("parameter").notNull().unique(),
  value: real("value").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const insertAlertThresholdSchema = createInsertSchema(alertThresholds).omit({ id: true });
export type InsertAlertThreshold = z.infer<typeof insertAlertThresholdSchema>;
export type AlertThreshold = typeof alertThresholds.$inferSelect;

// --- PIN-based Users ---
export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  pin: text("pin").notNull(),
  role: text("role").notNull(),                         // "supervisor" | "operator" | "admin"
  shift: text("shift"),
  active: integer("active").notNull().default(1),
});

export const insertUserSchema = createInsertSchema(users).omit({ id: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// --- Weekly Production Targets ---
export const productionTargets = sqliteTable("production_targets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  weekStart: text("week_start").notNull().unique(),     // YYYY-MM-DD (Monday)
  targetOzWeek: real("target_oz_week").notNull(),
  goldPriceUsd: real("gold_price_usd"),
  notes: text("notes"),
});

export const insertProductionTargetSchema = createInsertSchema(productionTargets).omit({ id: true });
export type InsertProductionTarget = z.infer<typeof insertProductionTargetSchema>;
export type ProductionTarget = typeof productionTargets.$inferSelect;
