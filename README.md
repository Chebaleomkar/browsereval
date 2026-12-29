# BrowseEval

Which browser driver should your CLI coding agent use, and why?

BrowseEval gives the same tasks to the same agent and model, and changes only the browser driver. It measures success, tokens, time, retries, and how the agent recovers when something breaks.

It covers eleven drivers and two agent harnesses, Claude Code and OpenCode. [How it measures](docs/method.md) explains the rules, what was left out and the known limits.

## Results

**[Explore the results at browsereval.vercel.app](https://browsereval.vercel.app)**: compare the drivers on eight measures and replay any run step by step.

![Cost per finished job for each of the eleven drivers. browser-use is lowest at $0.104 and Chrome DevTools MCP is highest at $0.247.](site/public/charts/cost.png)

**[Read the blog post](https://browsereval.vercel.app/blog/which-browser-driver/)** for what I found and how far to trust it.

The same results are here as [tables](leaderboard/leaderboard.md), [data](leaderboard/results.json) and [traces](leaderboard/traces). More charts are in [`site/public/charts`](site/public/charts).

These are 440 runs from 29 December 2026: 11 drivers, 8 tasks, 5 trials each, with Claude Code and `claude-sonnet-5-6` at medium effort.

**Almost every driver can do the work, so choose on cost and speed.** 438 of 440 runs passed. The table covers the six controlled tasks, 30 runs per driver.

| Driver | Passed | Cost per success | Median time |
|---|---|---|---|
| `browser-use` | 30/30 | $0.104 | 48 s |
| `chrome-devtools-cli` | 30/30 | $0.134 | 57 s |
| `selenium-mcp` | 30/30 | $0.141 | 40 s |
| `vibium` | 30/30 | $0.150 | 80 s |
| `agent-browser` | 30/30 | $0.159 | 48 s |
| `playwright-cli` | 30/30 | $0.162 | 54 s |
| `playwright-mcp` | 30/30 | $0.194 | 32 s |
| `wdio-mcp` | 30/30 | $0.218 | 46 s |
| `kimi-webbridge` | 30/30 | $0.229 | 72 s |
| `chrome-devtools-mcp` | 30/30 | $0.247 | 33 s |
| `puppeteer-mcp` | 28/30 | $0.189 | 70 s |

- **Lowest cost:** `browser-use`. It was the cheapest on 4 of the 8 tasks. It put many steps in one script and returned little text to the model.
- **Shortest time:** `playwright-mcp` and `chrome-devtools-mcp`. They also cost more, because they return the most page text per action.
- **The only failures:** `puppeteer-mcp` ran out of time twice on the same task. The browser stopped responding after the agent left a page with unsaved edits.
- **When the server silently dropped a save**, every driver's agent noticed and saved again.

Up to four runs shared one computer, so treat time as weaker evidence than cost. Results for other models, sites or computers may differ.

## Drivers

| Driver | Used as | Package |
|---|---|---|
| `playwright-cli` | Command line | `@playwright/cli` |
| `agent-browser` | Command line | `agent-browser` |
| `chrome-devtools-cli` | Command line | `chrome-devtools-mcp` |
| `browser-use` | Command line | `browser-use` (Python) |
| `vibium` | Command line | `vibium` |
| `playwright-mcp` | MCP server | `@playwright/mcp` |
| `chrome-devtools-mcp` | MCP server | `chrome-devtools-mcp` |
| `selenium-mcp` | MCP server | `@angiejones/mcp-selenium` |
| `wdio-mcp` | MCP server | `@wdio/mcp` |
| `puppeteer-mcp` | MCP server | `@modelcontextprotocol/server-puppeteer` |
| `kimi-webbridge` | Command line, through its local daemon | Kimi WebBridge, not on npm |

Kimi WebBridge is made to control your own signed-in browser. BrowseEval never does that: it runs a separate copy with an empty profile. `setup` can't install that copy yet, so this driver works only where `.cache/kimi-webbridge` was prepared by hand. Leave it out with `--drivers`.

There is also an untested adapter for `dev-browser`, which doesn't support Windows yet.

## Run it

You need Node.js 24, Google Chrome, Git, [uv](https://docs.astral.sh/uv/) and a signed-in [Claude Code](https://claude.com/claude-code). You don't need Docker.

```sh
npm ci
npm run setup                  # installs Gitea (about 125 MB) and browser-use, and builds the test data
npm run validate               # checks every task and grader without using a model
node src/cli.ts doctor --drivers playwright-cli,agent-browser    # checks that drivers work here
node src/cli.ts run --drivers playwright-cli,agent-browser --trials 3 --name my-batch
node src/cli.ts publish my-leaderboard results/my-batch
```

If a batch stops, run the same command with the same `--name`. Finished runs are kept. Run `node src/cli.ts` to see all options.

The benchmark uses your Claude account. Each run stops at $2 by default; change that with `--budget`. To use OpenCode and its free models, add `--harness opencode --model opencode/<model>`. Its free tier may allow only one or two of these tasks per model.

`results/` holds the raw transcripts, which contain local paths and session details. Git ignores it. `publish` writes a cleaned copy with the leaderboard page and a readable trace of every run. Check that copy before you share it.

## Tasks

| Task | Track | What it tests |
|---|---|---|
| `triage-issue` | Controlled | Finding the right issue among similar ones, then using custom dropdowns |
| `triage-quiet-fault` | Controlled | The same task, but the server silently drops a save. The agent has to notice |
| `bulk-milestone` | Controlled | Repeating a change across several items |
| `repo-settings` | Controlled | Long settings forms |
| `config-pull-request` | Controlled | Editing a file in a code editor, then opening a pull request |
| `embedded-booking` | Controlled | An iframe, shadow DOM, autocomplete and a time slot that gets taken |
| `pypi-newest-release` | Live | Comparing information across pages |
| `wikipedia-history` | Live | Finding a value that changes over time |
| `noop` | Baseline | Tokens used before any work happens. Run it with `--tasks noop` |

**Controlled** tasks run on your computer, most of them on a real [Gitea](https://about.gitea.com) server. Every run starts from the same data, and the grader checks the server's final state.

**Live** tasks use public websites and only read from them. The expected answer is fetched from the site's API before and after each run. The report keeps the two tracks apart because live sites change.

## What stays the same

- Task text, model, effort, time limit, and harness version.
- The browser: your installed Chrome, headless, at 1280×720, with an empty profile. Vibium and Kimi WebBridge are the exceptions. They use Chrome for Testing 157.
- Isolation: your own Claude Code settings, plugins, hooks, and memory are not loaded.

Each driver gets its own official setup: its skill, plus its command or MCP server. The tokens this setup uses count toward the driver, because you would pay for them too.

## Reading the numbers

- **False success** means the agent said it finished, but the grader found that it hadn't.
- **Input tokens** add up every model request, including tokens read from cache. Compare them only between runs of the same model.
- **Cost** is what the harness reports at list price. Caching affects it, so the first runs of a batch can cost more.
- **Retried requests** are counted at the server: the same request sent again after a 5xx error. **Retried actions** is an estimate from the transcript.
- **Characters returned per action** shows how much page content the driver sends to the model. It includes files the agent reads after its first browser action.
- **Failed actions** counts tool calls the driver reported as errors. A chain of shell commands that fails counts once.
- **Possible bypasses** are tool calls that look like they fetched data directly instead of using the page. They are flagged for review and don't fail the run.

## Adding to it

- **Driver:** add a file in `src/drivers/` that says how to set it up, which tool calls are browser actions and how to clean up. Then run `doctor`.
- **Harness:** implement `Harness` from `src/types.ts`: start the agent and turn its output into events.
- **Task:** add it in `src/tasks/`. Controlled tasks need a reference solution so that `validate` can prove the grader works.

## The website

`site/` is a React app that reads `leaderboard/`. After publishing new results there, run `npm ci`, `npm run build`, `npm run images` and `npm run build` again inside `site/`. The second build picks up the new chart pictures.
