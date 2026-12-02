import { defaultSettings, toAuditRules } from "@/lib/settings";

/** Audit rules as configured on the Settings page (defaults until a backend stores them). */
export const auditRules = toAuditRules(defaultSettings);

/** When the current audit (AUD-2026-031) was run. */
export const currentAuditRunAt = "2026-12-03T15:20";
