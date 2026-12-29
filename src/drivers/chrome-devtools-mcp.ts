import type { Driver } from "../types.ts";
import { inPackage, mcpActions, packageVersion, VIEWPORT } from "./shared.ts";

export const chromeDevtoolsMcp: Driver = {
  id: "chrome-devtools-mcp", package: "chrome-devtools-mcp", version: packageVersion("chrome-devtools-mcp"),
  interface: "mcp", homepage: "https://github.com/ChromeDevTools/chrome-devtools-mcp",
  prepare: async () => ({
    skills: [inPackage("chrome-devtools-mcp/skills/chrome-devtools")],
    mcpServers: {
      "chrome-devtools": {
        command: process.execPath,
        args: [
          inPackage("chrome-devtools-mcp/out/Default/gen/src/bin/chrome-devtools-mcp.js"),
          "--headless", "--isolated", `--viewport=${VIEWPORT.width}x${VIEWPORT.height}`,
          "--no-usage-statistics", "--no-performance-crux",
        ],
      },
    },
    shellCommand: null, env: {},
  }),
  async cleanup() {}, // The harness owns the server process, and its browser closes with it.
  actions: (use) => mcpActions(use, "chrome-devtools"),
  reportsFailure: () => false,
  diagnostic: new Set(["list_console_messages", "get_console_message", "list_network_requests", "get_network_request"]),
  smoke: [{ tool: "navigate_page", input: { pageId: 1, url: "{url}" } }, { tool: "take_snapshot", input: { pageId: 1 } }],
};
