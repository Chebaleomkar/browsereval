# How BrowseEval measures

## What one run is

One run is one agent, one task and one browser driver, started in an empty folder with a new browser profile. The task text, model, effort, time limit and harness version are the same for every driver. The only change is the driver and the setup it needs.

A driver's setup is what its own documentation gives to coding agents: its command or MCP server, plus its skill if it ships one. The tokens this setup uses count toward the driver.

Runs in a batch happen one at a time, and the order of the drivers rotates, so no driver always goes first.

The published batch was made of four such batches, run side by side to save time. Each had its own drivers, so a driver never ran next to itself:

| Lane | Drivers |
|---|---|
| a | `kimi-webbridge`, `vibium` |
| b | `playwright-cli`, `selenium-mcp`, `wdio-mcp` |
| c | `agent-browser`, `chrome-devtools-mcp`, `browser-use` |
| d | `chrome-devtools-cli`, `puppeteer-mcp`, `playwright-mcp` |

Runs shared the processor, memory, network and model account, so time is weaker evidence here than cost, tokens or success. The page says how many runs overlapped.

## How a run is graded

No model grades anything.

- **Controlled tasks** run on this computer: a real Gitea server, or a small booking app for the iframe and shadow DOM task. The grader reads the final state of the server.
- **Live tasks** read public websites. The expected answer comes from the site's API before and after each run. Live and controlled results are never added together.

| Outcome | Meaning |
|---|---|
| `pass` | Every check passed |
| `false_success` | The agent said it was done, but a check failed |
| `blocked` | The agent said it could not finish |
| `fail` | A check failed and the agent did not claim success |
| `timeout` | The time limit was reached |
| `harness_error` | The agent stopped with an error, such as reaching its budget |

If the model provider or the network ends a run, that run is retried and does not count for or against the driver. The report shows how many times this happened.

Time runs from starting the agent to its final answer, or to the time limit if it never gives one.

## Rules for the agent

- Your own settings, plugins, hooks, skills and memory are not loaded.
- CLI drivers can run the driver's command and text tools such as `grep`, `head` and `sed`. Loops, pipes, heredocs and helper functions work, and agents can delete files they made. Other commands are refused, and so are paths in your home folder or this repository. Refusals are counted. This rule stops accidents. It is not a sandbox, so use a separate computer or account if you run models you don't trust.
- MCP drivers get the server's tools and Claude Code's MCP resource tools. They have no shell.
- Tool calls that look like they fetched data without the page are counted as possible bypasses. They don't fail the run.

## Which drivers were left out

- **dev-browser** has an adapter, but version 1.0.0 stops on Windows with "Windows is not supported yet". It has not been tested.
- **Browser MCP** controls your real, signed-in Chrome. That can't be reset between runs and is unsafe to automate here.
- **Stagehand/Browserbase**, **Firecrawl** and browser-use's own agent need a cloud service or make their own model calls. That would change more than the driver.

## Limits to know about

- Vibium only works with its own Chrome for Testing 157. The other drivers use installed Chrome, except Kimi WebBridge.
- Kimi WebBridge is made for a person's own signed-in browser, so these results don't show how it does in that setting. Here it runs headless in Chrome for Testing 157, because stable Chrome no longer loads an unpacked extension. It has its own daemon on another port, an empty profile, and usage reports turned off. The daemon's address in its skill is changed to match, and the shell rule allows requests only to that address. It runs only with Claude Code. Its browser and daemon start before the clock does. It opens pages in background tabs, and it has no command for reading the browser console.
- Selenium MCP and WebdriverIO MCP have no headless setting, so a small pass-through sets it.
- browser-use runs Python that the agent writes. That code could read files or fetch pages directly, which the shell rule can't stop. Such calls are counted when they are visible in the script.
- `doctor` and `validate` prove that a setup works, not that it is the best possible setup for a driver.
- Everything was measured on one Windows 11 computer.
- That computer's clock was 5 hours 30 minutes slow during the baseline runs and the first 15 benchmark runs, those with a start time before 07:00 UTC. It was right for the other 425. Durations are not affected.
- The batch was interrupted once. The four runs in progress at that moment were discarded and started again.
- One counted run, `repo-settings-puppeteer-mcp-2-8fff45`, lost its model connection for about 70 seconds and then recovered and passed. Its time includes that wait.
- Browser actions are read from the agent's commands. A command inside a loop counts once, however often the loop ran.
