import { z } from "zod";
import { workloadsSchema } from "@/features/workloads/schema";
import { leadIntents, spendBands } from "./types";

export const MAX_REPORT_REQUEST_BYTES = 32_768; // 32 KB max HTTP body

export const publicIdSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{20,40}$/, "Invalid report identifier.");

export const optimizationControlOverrideSchema = z.strictObject({
  cacheHitRatePercent: z.number().finite().min(0).max(100),
  easyRequestPercent: z.number().finite().min(0).max(100),
});

export const emailSchema = z
  .string()
  .trim()
  .min(3, "Enter a valid email address.")
  .max(254, "Email address is too long.")
  .email("Enter a valid email address.")
  .transform((value) => value.toLowerCase());

/**
 * Strict request schema for POST /api/reports.
 * Notice: client-supplied savings, totals, recommendations, or pricing are rejected
 * because `z.strictObject` forbids unknown keys and the server recalculates everything.
 */
export const createReportRequestSchema = z.strictObject({
  idempotencyKey: z
    .string()
    .trim()
    .min(16, "Invalid submission key.")
    .max(128, "Invalid submission key.")
    .regex(/^[A-Za-z0-9_-]+$/, "Invalid submission key."),
  email: emailSchema,
  company: z
    .string()
    .trim()
    .max(120, "Company name must be 120 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  role: z
    .string()
    .trim()
    .max(120, "Role must be 120 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  monthlySpendBand: z
    .enum(spendBands)
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  intent: z.enum(leadIntents),
  consentReportDelivery: z.boolean(),
  consentConsultationContact: z.boolean().default(false),
  consentPriceDropUpdates: z.boolean().default(false),
  workloads: workloadsSchema,
  controls: z
    .record(z.string().min(1).max(100), optimizationControlOverrideSchema)
    .optional()
    .default({}),
});

export type CreateReportRequest = z.infer<typeof createReportRequestSchema>;
