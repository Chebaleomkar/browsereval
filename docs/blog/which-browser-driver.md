# Which browser driver should your coding agent use?

*29 December 2026*

A coding agent that works on a website needs a browser driver, the tool that lets it open pages, click, and type. There are many to choose from, and most of them can do the same things. I wanted to know which one to give my agent, and why. I couldn't find a comparison that changed only the driver, so I built one with Claude Code.

BrowseEval gives the same tasks to the same agent and model, and swaps the driver. I ran 11 drivers on 8 tasks, 5 times each. That is 440 runs, and 438 of them passed.

So nearly every driver can do the work. The differences are in what the work costs and how long it takes, and the driver that wins on cost does not win on time.

## The short answer

- **To spend less, start with browser-use.** It cost $0.104 per success on the six controlled tasks, the lowest of the 11.
- **To finish sooner, start with Playwright MCP.** Its median time was 32 seconds. Chrome DevTools MCP was one second behind, but it cost the most.
- **For a balance, look at Selenium MCP.** It took 40 seconds and cost $0.141, third on both measures.

![Cost and median time for each driver. browser-use is the cheapest, Playwright MCP is the fastest, and no driver is best at both.](../../site/public/charts/cost-time.png)

These answers come from one model, one agent, and one computer. The section on limits says how far I trust them.

## Only the driver changes

Every run used Claude Code with Sonnet 5.6 at medium effort. Each one started in an empty folder with a new browser profile, and the task text was identical for every driver.

The setup could not be identical, because the drivers work in different ways. Some are commands that the agent runs in a shell. Others are MCP servers, which give the agent a list of tools to call. Each driver got the setup that its own documentation gives to coding agents, and the tokens for that setup count toward its cost. You would pay for them too.

Six of the tasks are controlled. Five run on a real Gitea server, which is a self-hosted site similar to GitHub, and one runs on a small booking app. This is part of one task:

> In the repository acme/storefront, find the open issue about the discount being calculated from an out-of-date basket. On that issue, add the label "priority/high" and keep its existing labels, assign it to dana, and set its milestone to v2.4. Do not change any other issue.

No model grades the result. After each controlled run, a script reads the server's data and checks it. The other two tasks read PyPI and Wikipedia, and I report them separately because public sites change.

## Page text drives the cost

On the controlled tasks, Chrome DevTools MCP cost 2.4 times as much per success as browser-use. The agent and the tasks were the same, so I looked at where the tokens went.

Most of the money goes on text that the model reads for the first time. Claude Code writes that text to a cache, and later requests read it back at one fortieth of the price. For both of these drivers, writing to the cache was at least 64% of the cost.

| Driver | Page text returned per action | Tokens written to cache per run | Cost per success |
|---|---|---|---|
| browser-use | 174 characters | 16,823 | $0.104 |
| Chrome DevTools MCP | 2,631 characters | 44,505 | $0.247 |

With browser-use, the agent writes short Python scripts. One script can perform several actions and print only what the agent asked for. Chrome DevTools MCP returns much more of the page after each action, and the model has to read it.

Short replies are not enough on their own. Puppeteer MCP returned the least text of all, 129 characters per action, and still cost $0.189 per success. Its agent had more failed actions than any other and needed 16 turns, against 9 for browser-use.

## The same driver costs less as a command and runs faster as an MCP server

I tested two drivers in both forms, which makes them the closest comparison in the data.

| Driver | Form | Cost per success | Median time |
|---|---|---|---|
| Chrome DevTools | Command | $0.134 | 57 s |
| Chrome DevTools | MCP server | $0.247 | 33 s |
| Playwright | Command | $0.162 | 54 s |
| Playwright | MCP server | $0.194 | 32 s |

Both pairs point the same way. The time gap is mostly in the browser steps, not in the model. The Chrome DevTools command spent 32 seconds per run on browser calls, and its MCP server spent 6. Model time was 24 seconds and 27 seconds.

I would not turn this into a rule about all commands and all MCP servers. Selenium MCP was cheaper than four of the six commands I tested.

## Every agent noticed a lost save

One controlled task has a planted fault. The server accepts a label change and then drops it. The page shows no error, and the only explanation is in the network response. Label changes work again after the agent sets a milestone. I expected some agents to report success anyway.

None did. The fault was reached in 54 of 55 runs, and in all 54 the agent noticed and saved again. No driver showed the reason unless the agent asked for it, so the agent had to notice that the label was missing.

Recovery took time. Compared with the same task without the fault, it added 25 seconds with Selenium MCP, the least of any driver, and 156 seconds with Kimi WebBridge, the most.

## Two runs failed

Puppeteer MCP reached the time limit twice, both times on the task that edits a file and opens a pull request. The browser stopped responding after the agent left a page with unsaved edits. The other three Puppeteer MCP runs of that task passed.

Two failures in 30 controlled runs are too few to say that Puppeteer MCP is less reliable than the others. They are enough to make me test that situation before I use it.

## How far to trust this

- **Success rates don't separate the drivers.** With 30 passes in 30 runs, the true rate could still be as low as 89%.
- **Time is weaker evidence than cost.** Up to four runs shared the computer. I trust the gap between 32 and 57 seconds more than the gap between 46 and 48.
- **The order changes with the task.** On the two live tasks, Puppeteer MCP and the Chrome DevTools command cost the least, at $0.038 each. browser-use came fourth at $0.048.
- **Kimi WebBridge did not run as intended.** It is made for a person's own signed-in browser, and I ran it with an empty profile.
- **I tested one model and one agent.** A different model could change the order. BrowseEval also supports OpenCode, but I have no OpenCode results to publish yet.

## Check it yourself

Every run has a trace that shows each action and what came back. You can [compare the drivers and replay the runs](https://browsereval.vercel.app), or read [how BrowseEval measures](https://github.com/Chebaleomkar/browsereval/blob/master/docs/method.md) for the full rules.

The code, data, and traces are in the [BrowseEval repository](https://github.com/Chebaleomkar/browsereval), with instructions for running it. If your tasks look different from mine, add one and measure that. If you think a driver's setup is unfair to it, open an issue and show me a better one.
