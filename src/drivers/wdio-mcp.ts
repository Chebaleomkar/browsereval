import type { Driver } from "../types.ts";
import { inPackage, mcpActions, packageVersion } from "./shared.ts";
import { chromedriverPath, headlessServer, stopWebDriver } from "./selenium-mcp.ts";

const NOT_BROWSER = new Set(["enable_tools", "query_docs", "save_code", "list_apps", "upload_app"]);

export const wdioMcp: Driver = {
  id: "wdio-mcp", package: "@wdio/mcp", version: packageVersion("@wdio/mcp"),
  interface: "mcp", homepage: "https://github.com/webdriverio/mcp",
  note: "Installed Chrome, with ChromeDriver from Selenium Manager. The agent starts the browser; a pass-through forces headless and a 1280x720 page on that call, and blocks attaching to a running Chrome or using an existing profile. The hidden-by-default launch_chrome tool still opens a visible window. The server hides headless in the User-Agent and turns off web security and certificate checks.",
  prepare: async ({ stateDir }) => ({
    skills: [],
    mcpServers: {
      "wdio-mcp": headlessServer(stateDir, inPackage("@wdio/mcp/lib/server.js"), {
        // Without the path, WebdriverIO looks for a ChromeDriver online whenever Chrome's exact build has none.
        CHROMEDRIVER_PATH: chromedriverPath(), WEBDRIVER_CACHE_DIR: stateDir, WDIO_MCP_CACHE_DIR: stateDir,
      }),
    },
    shellCommand: null, env: {},
  }),
  cleanup: stopWebDriver,
  actions: (use) => mcpActions(use, "wdio-mcp").filter((tool) => !NOT_BROWSER.has(tool)),
  reportsFailure: () => false,
  diagnostic: new Set(["resource wdio://session/current/logs"]),
  smoke: [
    { tool: "start_session", input: { platform: "browser", browser: "chrome" } }, { tool: "navigate", input: { url: "{url}" } },
    { tool: "snapshot", input: { full: true } },
  ],
};
