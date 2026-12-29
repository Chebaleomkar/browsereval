import type { Driver } from "../types.ts";
import { agentBrowser } from "./agent-browser.ts";
import { browserUse } from "./browser-use.ts";
import { chromeDevtoolsCli } from "./chrome-devtools-cli.ts";
import { chromeDevtoolsMcp } from "./chrome-devtools-mcp.ts";
import { devBrowser } from "./dev-browser.ts";
import { kimiWebbridge } from "./kimi-webbridge.ts";
import { playwrightCli } from "./playwright-cli.ts";
import { playwrightMcp } from "./playwright-mcp.ts";
import { puppeteerMcp } from "./puppeteer-mcp.ts";
import { seleniumMcp } from "./selenium-mcp.ts";
import { vibium } from "./vibium.ts";
import { wdioMcp } from "./wdio-mcp.ts";

export const drivers: Record<string, Driver> = Object.fromEntries([
  playwrightCli, playwrightMcp, agentBrowser, chromeDevtoolsMcp, chromeDevtoolsCli, devBrowser, browserUse, seleniumMcp, wdioMcp, puppeteerMcp, vibium, kimiWebbridge,
].map((d) => [d.id, d]));
