import type { Grade } from "../types.ts";

export const MINUTE = 60_000;
export const grade = (checks: Record<string, boolean>, detail?: string): Grade =>
  ({ pass: Object.values(checks).every(Boolean), checks, ...(detail ? { detail } : {}) });
