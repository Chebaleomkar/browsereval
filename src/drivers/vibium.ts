import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { CACHE } from "../paths.ts";
import type { Driver } from "../types.ts";
import { cliActions, expandHelpers, inPackage, packageVersion, VIEWPORT } from "./shared.ts";

const BINARY = inPackage(`@vibium/${process.platform}-${process.arch}/bin/vibium${process.platform === "win32" ? ".exe" : ""}`);
/** Subcommands that print help or manage the tool and never reach a page. */
const NOT_BROWSER = new Set(["ready", "paths", "add-skill", "is-installed", "install", "version", "help", "daemon"]);

export const vibium: Driver = {
  id: "vibium", package: "vibium", version: packageVersion("vibium"),
  interface: "cli", homepage: "https://github.com/VibiumDev/vibium",
  note: "Can only use its own pinned Chrome for Testing, not installed Chrome. Has no console or network command. Its `check` skill is left out because it needs a separate model.",
  async prepare({ stateDir, runId }) {
    const env = {
      VIBIUM_SESSION: runId,
      // Holds the browser and, on Windows, the daemon's PID file. The default is in the home folder.
      VIBIUM_CACHE_DIR: path.join(CACHE, "vibium"),
      VIBIUM_CONFIG_DIR: path.join(stateDir, "vibium"),
      VIBIUM_LOAD_AI_ENV: "0", VIBIUM_AI_PROVIDER: "",
      // --headless has no variable of its own, and a daemon the agent restarts would open a window.
      // Full screen on a screen of this size gives the exact viewport; --window-size would include the window frame.
      VIBIUM_CHROME_ARGS: `--headless=new --screen-info={${VIEWPORT.width}x${VIEWPORT.height}} --start-fullscreen`,
    };
    const run = (...args: string[]) => {
      const { status, stdout, stderr } = spawnSync(BINARY, args, { encoding: "utf8", env: { ...process.env, ...env } });
      if (status !== 0) throw new Error(`vibium ${args.join(" ")}: ${stderr}`);
      return stdout;
    };
    run("install"); // Downloads its Chrome once; afterwards it only checks.
    // The package ships its skill inside the binary. The folder name is the one `add-skill` uses.
    const skill = path.join(stateDir, "skills", "browser");
    fs.mkdirSync(skill, { recursive: true });
    fs.writeFileSync(path.join(skill, "SKILL.md"), run("add-skill", "browser", "--stdout"));
    return { skills: [skill], mcpServers: {}, shellCommand: "vibium", env };
  },
  async cleanup({ workspace }, setup) {
    // Every session, because agents name their own. The cache is shared, so two vibium runs can't overlap.
    const named = fs.readdirSync(setup.env["VIBIUM_CACHE_DIR"]!).flatMap((f) => /^vibium-(.+)\.pid$/.exec(f)?.[1] ?? []);
    for (const session of new Set([setup.env["VIBIUM_SESSION"]!, ...named])) {
      spawnSync(BINARY, ["daemon", "stop", "--session", session], { cwd: workspace, env: { ...process.env, ...setup.env }, timeout: 20_000 });
    }
  },
  actions(use) {
    if (use.kind !== "shell") return [];
    // `--session <name>` would otherwise be read as the subcommand.
    const command = expandHelpers(use.command).replace(/\s--(?:session|engine|channel|user-data-dir)(?:=|\s+)(?:"[^"]*"|'[^']*'|\S+)/g, "");
    return cliActions({ kind: "shell", command }, "vibium").filter((a) => !NOT_BROWSER.has(a));
  },
  reportsFailure: (text) => /^Error: /m.test(text),
  diagnostic: new Set(),
  smoke: [{ shell: "vibium go {url}" }, { shell: "vibium text" }],
};
