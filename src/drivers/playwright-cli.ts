import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { Driver } from "../types.ts";
import { cliActions, inPackage, packageVersion, VIEWPORT } from "./shared.ts";

export const playwrightCli: Driver = {
  id: "playwright-cli", package: "@playwright/cli", version: packageVersion("@playwright/cli"),
  interface: "cli", homepage: "https://github.com/microsoft/playwright-cli",
  async prepare({ workspace, runId }) {
    fs.mkdirSync(path.join(workspace, ".playwright"), { recursive: true });
    fs.writeFileSync(path.join(workspace, ".playwright", "cli.config.json"), JSON.stringify({
      browser: {
        browserName: "chromium", isolated: true,
        launchOptions: { channel: "chrome", headless: true }, contextOptions: { viewport: VIEWPORT },
      },
    }));
    return {
      skills: [inPackage("@playwright/cli/skills/playwright-cli")], mcpServers: {}, shellCommand: "playwright-cli",
      // The CLI's browser outlives each command. A session per run stops logins leaking into the next run.
      env: { PLAYWRIGHT_CLI_SESSION: runId },
    };
  },
  async cleanup({ workspace }, setup) {
    spawnSync(process.execPath, [inPackage("@playwright/cli/playwright-cli.js"), "close"], {
      cwd: workspace, env: { ...process.env, ...setup.env }, timeout: 20_000,
    });
  },
  actions: (use) => cliActions(use, "playwright-cli"),
  reportsFailure: (text) => /^### Error/m.test(text),
  diagnostic: new Set(["console", "requests", "request", "request-headers", "request-body", "response-headers", "response-body"]),
  smoke: [{ shell: "playwright-cli open {url}" }, { shell: "playwright-cli --raw snapshot" }],
};
