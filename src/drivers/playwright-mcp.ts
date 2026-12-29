import path from "node:path";
import type { Driver } from "../types.ts";
import { inPackage, mcpActions, packageVersion, VIEWPORT } from "./shared.ts";

export const playwrightMcp: Driver = {
  id: "playwright-mcp", package: "@playwright/mcp", version: packageVersion("@playwright/mcp"),
  interface: "mcp", homepage: "https://github.com/microsoft/playwright-mcp",
  prepare: async ({ workspace }) => ({
    skills: [],
    mcpServers: {
      playwright: {
        command: process.execPath,
        args: [
          inPackage("@playwright/mcp/cli.js"),
          "--browser=chrome", "--headless", "--isolated", `--viewport-size=${VIEWPORT.width}x${VIEWPORT.height}`,
          // The default folder, pinned: the server falls back to the shared temp folder if it dislikes the workspace.
          `--output-dir=${path.join(workspace, ".playwright-mcp")}`,
        ],
      },
    },
    shellCommand: null, env: {},
  }),
  async cleanup() {}, // The harness owns the server process, and its browser closes with it.
  actions: (use) => mcpActions(use, "playwright"),
  reportsFailure: () => false,
  diagnostic: new Set(["browser_console_messages", "browser_network_requests", "browser_network_request"]),
  smoke: [{ tool: "browser_navigate", input: { url: "{url}" } }, { tool: "browser_snapshot", input: {} }],
};
