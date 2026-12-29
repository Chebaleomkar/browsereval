import os from "node:os";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "..");
export const CACHE = path.join(ROOT, ".cache");
export const RESULTS = path.join(ROOT, "results");
export const NODE_MODULES = path.join(ROOT, "node_modules");
export const BIN = path.join(NODE_MODULES, ".bin");

/**
 * Where run workspaces are created. Agents look for skills and instructions in every parent folder,
 * so this must not be inside the home folder, which is where Windows keeps its temp folder.
 */
export const RUNS = path.relative(os.homedir(), os.tmpdir()).startsWith("..")
  ? path.join(os.tmpdir(), "browsereval-runs") : path.join(path.parse(ROOT).root, "browsereval-runs");
