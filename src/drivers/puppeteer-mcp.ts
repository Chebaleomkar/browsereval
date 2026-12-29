import fs from "node:fs";
import path from "node:path";
import type { Driver } from "../types.ts";
import { chromePath, inPackage, mcpActions, packageVersion, VIEWPORT } from "./shared.ts";

export const puppeteerMcp: Driver = {
  id: "puppeteer-mcp", package: "@modelcontextprotocol/server-puppeteer", version: packageVersion("@modelcontextprotocol/server-puppeteer"),
  interface: "mcp", homepage: "https://github.com/modelcontextprotocol/servers-archived/tree/main/src/puppeteer",
  note: "Archived upstream and no longer maintained. Fill adds to the text already in a field, and a native dialog blocks every later call. Taking a screenshot resizes the page to 800x600 unless the agent passes a size. Console messages are only available as an MCP resource; none of the server's tools return them.",
  prepare: async ({ stateDir }) => ({
    skills: [],
    mcpServers: {
      puppeteer: {
        command: process.execPath,
        args: [inPackage("@modelcontextprotocol/server-puppeteer/dist/index.js")],
        env: {
          PUPPETEER_LAUNCH_OPTIONS: JSON.stringify({
            headless: true, executablePath: chromePath(), defaultViewport: VIEWPORT, userDataDir: path.join(stateDir, "profile"),
          }),
        },
      },
    },
    shellCommand: null, env: {},
  }),
  // The server ignores its input closing. Without a browser it exits by itself.
  async cleanup({ stateDir }) {
    const portFile = path.join(stateDir, "profile", "DevToolsActivePort");
    if (!fs.existsSync(portFile)) return;
    const [port, wsPath] = fs.readFileSync(portFile, "utf8").split("\n");
    await new Promise<void>((resolve) => {
      const socket = new WebSocket(`ws://127.0.0.1:${port}${wsPath}`);
      socket.onopen = () => socket.send(JSON.stringify({ id: 1, method: "Browser.close" }));
      socket.onclose = () => resolve(); // Also fires when the browser is already gone.
    });
  },
  actions: (use) => mcpActions(use, "puppeteer"),
  reportsFailure: () => false,
  diagnostic: new Set(["resource console://logs"]),
  smoke: [{ tool: "puppeteer_navigate", input: { url: "{url}" } }, { tool: "puppeteer_evaluate", input: { script: "document.body.innerText" } }],
};
