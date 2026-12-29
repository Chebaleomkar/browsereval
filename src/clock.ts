import { performance } from "node:perf_hooks";

/** Epoch milliseconds that never jump, so a system clock change mid-run cannot corrupt a duration. */
export const now = () => Math.round(performance.timeOrigin + performance.now());
