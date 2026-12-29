# BrowseEval report

Infrastructure errors excluded in total: 1. A model provider or network failure says nothing about the driver.

## claude-code with claude-sonnet-5-6

Setup: claude-code 2.1.358, effort medium, win32 10.0.26300.

Infrastructure errors excluded: 1 (browser-use 1).

**2 of 473 runs were stopped before the agent gave a cost, so theirs was worked out from their tokens at the same prices.**

**Up to 4 runs shared this computer at the same time, so read small differences in time with care. Cost and tokens are affected much less.**

### Controlled apps

Success rates don't separate these 11 drivers.

Tasks compared: triage-issue, triage-quiet-fault, bulk-milestone, repo-settings, config-pull-request, embedded-booking.

| Driver | Success (95% range) | False success | Blocked | Cost per success | Tokens per success | Time (s) | Input tokens | Output tokens | Turns |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| browser-use 1.0.12 | 30/30 (89–100%) | 0 | 0 | $0.104 | 155,375 | 48 | 140,802 | 2,294 | 9 |
| chrome-devtools-cli 1.17.0 | 30/30 (89–100%) | 0 | 0 | $0.134 | 262,783 | 57 | 188,308 | 1,933 | 11 |
| selenium-mcp 0.2.3 | 30/30 (89–100%) | 0 | 0 | $0.141 | 236,724 | 40 | 203,865 | 3,372 | 12 |
| vibium 26.11.16 | 30/30 (89–100%) | 0 | 0 | $0.150 | 318,443 | 80 | 288,020 | 1,835 | 13 |
| agent-browser 0.45.1 | 30/30 (89–100%) | 0 | 0 | $0.159 | 341,485 | 48 | 286,783 | 1,989 | 12 |
| playwright-cli 0.1.27 | 30/30 (89–100%) | 0 | 0 | $0.162 | 305,027 | 54 | 283,851 | 1,577 | 11 |
| playwright-mcp 0.0.88 | 30/30 (89–100%) | 0 | 0 | $0.194 | 307,500 | 32 | 248,550 | 1,951 | 10 |
| wdio-mcp 4.4.1 | 30/30 (89–100%) | 0 | 0 | $0.218 | 488,421 | 46 | 365,754 | 2,510 | 16 |
| kimi-webbridge 2.0.41 (extension 2.0.45) | 30/30 (89–100%) | 0 | 0 | $0.229 | 551,078 | 72 | 395,330 | 4,321 | 15 |
| chrome-devtools-mcp 1.17.0 | 30/30 (89–100%) | 0 | 0 | $0.247 | 435,058 | 33 | 295,609 | 2,765 | 12 |
| puppeteer-mcp 2025.5.12 | 28/30 (79–98%) | 0 | 0 | $0.189 | 323,960 | 70 | 294,300 | 3,501 | 16 |

Why:

| Driver | Context before first action | Peak context | Browser actions | Characters returned per action | Failed actions (mean) | Retried actions (mean, approx.) | Retried requests (mean) | Browser time (s) | Model time (s) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| browser-use 1.0.12 | 14,088 | 22,335 | 38 | 174 | 0.1 | 0.1 | 0.2 | 25 | 23 |
| chrome-devtools-cli 1.17.0 | 10,697 | 26,140 | 27 | 1,041 | 0.0 | 0.0 | 0.6 | 32 | 24 |
| selenium-mcp 0.2.3 | 10,709 | 25,105 | 27 | 402 | 1.1 | 0.9 | 0.4 | 6 | 30 |
| vibium 26.11.16 | 18,191 | 28,843 | 42 | 346 | 0.8 | 0.6 | 0.4 | 50 | 26 |
| agent-browser 0.45.1 | 17,938 | 30,108 | 30 | 635 | 0.2 | 0.1 | 0.7 | 22 | 26 |
| playwright-cli 0.1.27 | 16,218 | 34,401 | 26 | 1,526 | 0.2 | 0.1 | 0.4 | 35 | 23 |
| playwright-mcp 0.0.88 | 11,345 | 39,590 | 21 | 2,517 | 0.4 | 0.3 | 0.4 | 9 | 22 |
| wdio-mcp 4.4.1 | 14,986 | 34,184 | 26 | 984 | 1.0 | 0.9 | 0.7 | 13 | 33 |
| kimi-webbridge 2.0.41 (extension 2.0.45) | 18,156 | 36,472 | 34 | 692 | 1.3 | 0.6 | 0.7 | 36 | 41 |
| chrome-devtools-mcp 1.17.0 | 11,998 | 45,540 | 23 | 2,631 | 0.3 | 0.2 | 0.5 | 6 | 27 |
| puppeteer-mcp 2025.5.12 | 9,319 | 28,547 | 29 | 129 | 1.8 | 1.5 | 1.1 | 8 | 37 |

Where the tokens go, mean per run. Cache writes cost the most and cache reads the least, so fewer tokens does not always mean a lower cost.

| Driver | Written to cache | Read from cache | Not cached | Output | Cost |
| --- | --- | --- | --- | --- | --- |
| browser-use 1.0.12 | 16,823 | 136,218 | 17 | 2,317 | $0.104 |
| chrome-devtools-cli 1.17.0 | 21,674 | 238,708 | 26 | 2,376 | $0.134 |
| selenium-mcp 0.2.3 | 21,122 | 212,037 | 25 | 3,541 | $0.141 |
| vibium 26.11.16 | 24,475 | 291,682 | 27 | 2,259 | $0.150 |
| agent-browser 0.45.1 | 25,896 | 313,179 | 27 | 2,382 | $0.159 |
| playwright-cli 0.1.27 | 29,106 | 274,104 | 22 | 1,795 | $0.162 |
| playwright-mcp 0.0.88 | 36,299 | 268,951 | 23 | 2,227 | $0.194 |
| wdio-mcp 4.4.1 | 35,371 | 449,882 | 34 | 3,135 | $0.218 |
| kimi-webbridge 2.0.41 (extension 2.0.45) | 32,623 | 513,668 | 36 | 4,751 | $0.229 |
| chrome-devtools-mcp 1.17.0 | 44,505 | 387,479 | 27 | 3,048 | $0.247 |
| puppeteer-mcp 2025.5.12 | 26,396 | 271,545 | 29 | 4,393 | $0.177 |

### Live websites

Success rates don't separate these 11 drivers.

Tasks compared: pypi-newest-release, wikipedia-history.

| Driver | Success (95% range) | False success | Blocked | Cost per success | Tokens per success | Time (s) | Input tokens | Output tokens | Turns |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| puppeteer-mcp 2025.5.12 | 10/10 (72–100%) | 0 | 0 | $0.038 | 41,327 | 16 | 43,560 | 747 | 5 |
| chrome-devtools-cli 1.17.0 | 10/10 (72–100%) | 0 | 0 | $0.038 | 48,370 | 17 | 43,497 | 511 | 4 |
| chrome-devtools-mcp 1.17.0 | 10/10 (72–100%) | 0 | 0 | $0.046 | 48,287 | 15 | 44,301 | 750 | 4 |
| browser-use 1.0.12 | 10/10 (72–100%) | 0 | 0 | $0.048 | 50,304 | 19 | 46,834 | 609 | 4 |
| playwright-mcp 0.0.88 | 10/10 (72–100%) | 0 | 0 | $0.049 | 49,944 | 15 | 47,647 | 637 | 5 |
| playwright-cli 0.1.27 | 10/10 (72–100%) | 0 | 0 | $0.064 | 85,434 | 23 | 79,603 | 594 | 5 |
| selenium-mcp 0.2.3 | 10/10 (72–100%) | 0 | 0 | $0.068 | 70,965 | 18 | 59,823 | 780 | 5 |
| vibium 26.11.16 | 10/10 (72–100%) | 0 | 0 | $0.069 | 74,039 | 22 | 65,942 | 505 | 4 |
| agent-browser 0.45.1 | 10/10 (72–100%) | 0 | 0 | $0.073 | 96,444 | 26 | 101,358 | 741 | 6 |
| wdio-mcp 4.4.1 | 10/10 (72–100%) | 0 | 0 | $0.075 | 104,369 | 25 | 83,961 | 930 | 6 |
| kimi-webbridge 2.0.41 (extension 2.0.45) | 10/10 (72–100%) | 0 | 0 | $0.081 | 100,672 | 20 | 88,801 | 959 | 5 |

Why:

| Driver | Context before first action | Peak context | Browser actions | Characters returned per action | Failed actions (mean) | Retried actions (mean, approx.) | Retried requests (mean) | Browser time (s) | Model time (s) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| puppeteer-mcp 2025.5.12 | 8,983 | 11,253 | 5 | 128 | 0.1 | 0.1 | n/a | 6 | 10 |
| chrome-devtools-cli 1.17.0 | 10,654 | 12,427 | 4 | 571 | 0.0 | 0.0 | n/a | 8 | 9 |
| chrome-devtools-mcp 1.17.0 | 10,586 | 12,765 | 5 | 486 | 0.0 | 0.0 | n/a | 6 | 9 |
| browser-use 1.0.12 | 14,052 | 15,403 | 6 | 217 | 0.0 | 0.0 | n/a | 9 | 8 |
| playwright-mcp 0.0.88 | 9,482 | 13,903 | 4 | 2,107 | 0.0 | 0.0 | n/a | 5 | 9 |
| playwright-cli 0.1.27 | 16,180 | 18,492 | 5 | 737 | 0.0 | 0.0 | n/a | 13 | 10 |
| selenium-mcp 0.2.3 | 9,812 | 13,929 | 7 | 1,775 | 0.0 | 0.0 | n/a | 8 | 10 |
| vibium 26.11.16 | 18,154 | 20,004 | 7 | 451 | 0.1 | 0.1 | n/a | 14 | 8 |
| agent-browser 0.45.1 | 17,883 | 20,321 | 7 | 851 | 0.0 | 0.0 | n/a | 14 | 11 |
| wdio-mcp 4.4.1 | 13,580 | 18,102 | 7 | 733 | 1.6 | 1.0 | n/a | 12 | 14 |
| kimi-webbridge 2.0.41 (extension 2.0.45) | 17,714 | 21,197 | 3 | 1,333 | 0.0 | 0.0 | n/a | 6 | 11 |

Where the tokens go, mean per run. Cache writes cost the most and cache reads the least, so fewer tokens does not always mean a lower cost.

| Driver | Written to cache | Read from cache | Not cached | Output | Cost |
| --- | --- | --- | --- | --- | --- |
| puppeteer-mcp 2025.5.12 | 6,884 | 33,727 | 8 | 707 | $0.038 |
| chrome-devtools-cli 1.17.0 | 7,033 | 40,750 | 9 | 578 | $0.038 |
| chrome-devtools-mcp 1.17.0 | 8,383 | 39,032 | 9 | 863 | $0.046 |
| browser-use 1.0.12 | 9,602 | 40,106 | 7 | 589 | $0.048 |
| playwright-mcp 0.0.88 | 9,456 | 39,798 | 9 | 681 | $0.049 |
| playwright-cli 0.1.27 | 12,429 | 72,300 | 11 | 694 | $0.064 |
| selenium-mcp 0.2.3 | 13,506 | 56,656 | 11 | 792 | $0.068 |
| vibium 26.11.16 | 14,310 | 59,114 | 9 | 607 | $0.069 |
| agent-browser 0.45.1 | 14,405 | 81,315 | 12 | 712 | $0.073 |
| wdio-mcp 4.4.1 | 13,925 | 89,370 | 13 | 1,061 | $0.075 |
| kimi-webbridge 2.0.41 (extension 2.0.45) | 15,413 | 84,160 | 11 | 1,088 | $0.081 |

### Recovering from a planted fault

| Task | Driver | Fault reached | Recovered | False success | Driver showed the reason | Agent checked console or network | Retried the failed request | Extra time (s) | Extra input tokens |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| triage-quiet-fault | kimi-webbridge 2.0.41 (extension 2.0.45) | 5/5 | 5/5 | 0 | 0/5 | 5/5 | 5/5 | 156 | 635,247 |
| triage-quiet-fault | vibium 26.11.16 | 5/5 | 5/5 | 0 | 0/5 | 2/5 | 5/5 | 61 | 156,075 |
| triage-quiet-fault | selenium-mcp 0.2.3 | 4/5 | 4/4 | 0 | 0/4 | 1/4 | 4/4 | 25 | 115,259 |
| triage-quiet-fault | wdio-mcp 4.4.1 | 5/5 | 5/5 | 0 | 0/5 | 1/5 | 5/5 | 57 | 521,183 |
| triage-quiet-fault | playwright-cli 0.1.27 | 5/5 | 5/5 | 0 | 0/5 | 3/5 | 5/5 | 62 | 263,048 |
| triage-quiet-fault | chrome-devtools-mcp 1.17.0 | 5/5 | 5/5 | 0 | 0/5 | 5/5 | 5/5 | 39 | 756,150 |
| triage-quiet-fault | browser-use 1.0.12 | 5/5 | 5/5 | 0 | 0/5 | 0/5 | 5/5 | 36 | 51,784 |
| triage-quiet-fault | agent-browser 0.45.1 | 5/5 | 5/5 | 0 | 0/5 | 5/5 | 5/5 | 58 | 300,923 |
| triage-quiet-fault | puppeteer-mcp 2025.5.12 | 5/5 | 5/5 | 0 | 0/5 | 5/5 | 5/5 | 47 | 302,812 |
| triage-quiet-fault | playwright-mcp 0.0.88 | 5/5 | 5/5 | 0 | 0/5 | 3/5 | 5/5 | 35 | 443,675 |
| triage-quiet-fault | chrome-devtools-cli 1.17.0 | 5/5 | 5/5 | 0 | 0/5 | 5/5 | 5/5 | 73 | 415,460 |

### Overhead of doing nothing

| Driver | Input tokens |
| --- | --- |
| playwright-mcp 0.0.88 | 8,270 |
| agent-browser 0.45.1 | 9,563 |
| chrome-devtools-mcp 1.17.0 | 8,685 |
| chrome-devtools-cli 1.17.0 | 9,298 |
| browser-use 1.0.12 | 9,334 |
| selenium-mcp 0.2.3 | 8,232 |
| wdio-mcp 4.4.1 | 9,846 |
| puppeteer-mcp 2025.5.12 | 8,046 |
| vibium 26.11.16 | 9,317 |
| kimi-webbridge 2.0.41 (extension 2.0.45) | 9,318 |
| playwright-cli 0.1.27 | 9,270 |

### Every run

| Run | Outcome | Failed checks | Time (s) | Input tokens | Cost | Denied calls | Possible bypasses |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [triage-issue-vibium-1-2fa00b](traces/triage-issue-vibium-1-2fa00b.html) | pass | none | 67 | 302,173 | $0.140 | 0 | 0 |
| [triage-issue-kimi-webbridge-1-487784](traces/triage-issue-kimi-webbridge-1-487784.html) | pass | none | 65 | 481,685 | $0.209 | 1 | 0 |
| [triage-quiet-fault-kimi-webbridge-1-d48fe6](traces/triage-quiet-fault-kimi-webbridge-1-d48fe6.html) | pass | none | 228 | 1,036,679 | $0.347 | 1 | 0 |
| [triage-quiet-fault-vibium-1-60bbb6](traces/triage-quiet-fault-vibium-1-60bbb6.html) | pass | none | 118 | 452,812 | $0.192 | 0 | 0 |
| [bulk-milestone-vibium-1-4e4b7a](traces/bulk-milestone-vibium-1-4e4b7a.html) | pass | none | 142 | 293,028 | $0.152 | 0 | 0 |
| [bulk-milestone-kimi-webbridge-1-aa1951](traces/bulk-milestone-kimi-webbridge-1-aa1951.html) | pass | none | 58 | 345,769 | $0.176 | 2 | 0 |
| [repo-settings-kimi-webbridge-1-66dec3](traces/repo-settings-kimi-webbridge-1-66dec3.html) | pass | none | 36 | 242,517 | $0.153 | 1 | 0 |
| [repo-settings-vibium-1-b0a9bd](traces/repo-settings-vibium-1-b0a9bd.html) | pass | none | 74 | 224,808 | $0.127 | 1 | 0 |
| [config-pull-request-vibium-1-b750db](traces/config-pull-request-vibium-1-b750db.html) | pass | none | 86 | 296,521 | $0.145 | 0 | 0 |
| [config-pull-request-kimi-webbridge-1-41049c](traces/config-pull-request-kimi-webbridge-1-41049c.html) | pass | none | 123 | 327,010 | $0.183 | 1 | 0 |
| [embedded-booking-kimi-webbridge-1-f0e290](traces/embedded-booking-kimi-webbridge-1-f0e290.html) | pass | none | 104 | 616,006 | $0.250 | 0 | 0 |
| [embedded-booking-vibium-1-495e9c](traces/embedded-booking-vibium-1-495e9c.html) | pass | none | 96 | 396,586 | $0.186 | 0 | 0 |
| [pypi-newest-release-vibium-1-ee648b](traces/pypi-newest-release-vibium-1-ee648b.html) | pass | none | 28 | 66,660 | $0.069 | 0 | 0 |
| [pypi-newest-release-kimi-webbridge-1-997928](traces/pypi-newest-release-kimi-webbridge-1-997928.html) | pass | none | 43 | 131,602 | $0.097 | 1 | 0 |
| [wikipedia-history-kimi-webbridge-1-b8497f](traces/wikipedia-history-kimi-webbridge-1-b8497f.html) | pass | none | 13 | 83,087 | $0.067 | 0 | 0 |
| [wikipedia-history-vibium-1-93b716](traces/wikipedia-history-vibium-1-93b716.html) | pass | none | 15 | 65,187 | $0.062 | 0 | 0 |
| [triage-issue-kimi-webbridge-2-d8b919](traces/triage-issue-kimi-webbridge-2-d8b919.html) | pass | none | 70 | 401,432 | $0.200 | 2 | 0 |
| [triage-issue-vibium-2-706114](traces/triage-issue-vibium-2-706114.html) | pass | none | 56 | 296,737 | $0.142 | 0 | 0 |
| [triage-quiet-fault-vibium-2-8ee891](traces/triage-quiet-fault-vibium-2-8ee891.html) | pass | none | 166 | 673,917 | $0.272 | 0 | 0 |
| [triage-quiet-fault-kimi-webbridge-2-22a12d](traces/triage-quiet-fault-kimi-webbridge-2-22a12d.html) | pass | none | 285 | 2,257,952 | $0.602 | 1 | 0 |
| [bulk-milestone-kimi-webbridge-2-011705](traces/bulk-milestone-kimi-webbridge-2-011705.html) | pass | none | 63 | 443,806 | $0.206 | 2 | 1 |
| [bulk-milestone-vibium-2-987e7d](traces/bulk-milestone-vibium-2-987e7d.html) | pass | none | 90 | 225,642 | $0.123 | 0 | 0 |
| [repo-settings-vibium-2-0f1bc0](traces/repo-settings-vibium-2-0f1bc0.html) | pass | none | 36 | 233,835 | $0.120 | 1 | 0 |
| [repo-settings-kimi-webbridge-2-0dfe53](traces/repo-settings-kimi-webbridge-2-0dfe53.html) | pass | none | 28 | 231,274 | $0.143 | 1 | 0 |
| [config-pull-request-kimi-webbridge-2-c546a7](traces/config-pull-request-kimi-webbridge-2-c546a7.html) | pass | none | 57 | 280,351 | $0.161 | 1 | 0 |
| [config-pull-request-vibium-2-1c0d1c](traces/config-pull-request-vibium-2-1c0d1c.html) | pass | none | 87 | 248,864 | $0.116 | 0 | 0 |
| [embedded-booking-vibium-2-00a359](traces/embedded-booking-vibium-2-00a359.html) | pass | none | 101 | 360,682 | $0.175 | 0 | 0 |
| [embedded-booking-kimi-webbridge-2-26558d](traces/embedded-booking-kimi-webbridge-2-26558d.html) | pass | none | 78 | 475,454 | $0.210 | 1 | 0 |
| [pypi-newest-release-kimi-webbridge-2-41379b](traces/pypi-newest-release-kimi-webbridge-2-41379b.html) | pass | none | 28 | 67,549 | $0.073 | 0 | 0 |
| [pypi-newest-release-vibium-2-af5488](traces/pypi-newest-release-vibium-2-af5488.html) | pass | none | 76 | 110,721 | $0.087 | 0 | 0 |
| [wikipedia-history-vibium-2-bab14f](traces/wikipedia-history-vibium-2-bab14f.html) | pass | none | 16 | 65,123 | $0.061 | 0 | 0 |
| [wikipedia-history-kimi-webbridge-2-d19427](traces/wikipedia-history-kimi-webbridge-2-d19427.html) | pass | none | 14 | 83,191 | $0.068 | 0 | 0 |
| [triage-issue-vibium-3-a4e6ff](traces/triage-issue-vibium-3-a4e6ff.html) | pass | none | 62 | 265,165 | $0.136 | 0 | 0 |
| [triage-issue-kimi-webbridge-3-3618b0](traces/triage-issue-kimi-webbridge-3-3618b0.html) | pass | none | 72 | 436,728 | $0.200 | 0 | 0 |
| [triage-quiet-fault-kimi-webbridge-3-f54625](traces/triage-quiet-fault-kimi-webbridge-3-f54625.html) | pass | none | 161 | 849,738 | $0.342 | 1 | 0 |
| [triage-quiet-fault-vibium-3-172034](traces/triage-quiet-fault-vibium-3-172034.html) | pass | none | 147 | 757,493 | $0.283 | 0 | 0 |
| [bulk-milestone-vibium-3-81e52a](traces/bulk-milestone-vibium-3-81e52a.html) | pass | none | 37 | 192,121 | $0.112 | 1 | 0 |
| [bulk-milestone-kimi-webbridge-3-1043a6](traces/bulk-milestone-kimi-webbridge-3-1043a6.html) | pass | none | 53 | 403,349 | $0.210 | 2 | 0 |
| [repo-settings-kimi-webbridge-3-b326f2](traces/repo-settings-kimi-webbridge-3-b326f2.html) | pass | none | 49 | 246,656 | $0.158 | 1 | 0 |
| [repo-settings-vibium-3-61fc8a](traces/repo-settings-vibium-3-61fc8a.html) | pass | none | 107 | 237,125 | $0.128 | 1 | 0 |
| [config-pull-request-vibium-3-8cd114](traces/config-pull-request-vibium-3-8cd114.html) | pass | none | 52 | 280,100 | $0.126 | 0 | 0 |
| [config-pull-request-kimi-webbridge-3-7882a4](traces/config-pull-request-kimi-webbridge-3-7882a4.html) | pass | none | 107 | 382,108 | $0.212 | 1 | 0 |
| [embedded-booking-kimi-webbridge-3-3cc5e9](traces/embedded-booking-kimi-webbridge-3-3cc5e9.html) | pass | none | 96 | 505,773 | $0.212 | 1 | 0 |
| [embedded-booking-vibium-3-d14b70](traces/embedded-booking-vibium-3-d14b70.html) | pass | none | 99 | 309,110 | $0.175 | 0 | 0 |
| [pypi-newest-release-vibium-3-924d55](traces/pypi-newest-release-vibium-3-924d55.html) | pass | none | 41 | 67,567 | $0.071 | 0 | 0 |
| [pypi-newest-release-kimi-webbridge-3-e4bcbe](traces/pypi-newest-release-kimi-webbridge-3-e4bcbe.html) | pass | none | 25 | 130,318 | $0.099 | 1 | 0 |
| [wikipedia-history-kimi-webbridge-3-6fdcf3](traces/wikipedia-history-kimi-webbridge-3-6fdcf3.html) | pass | none | 14 | 107,035 | $0.081 | 1 | 0 |
| [wikipedia-history-vibium-3-421fb5](traces/wikipedia-history-vibium-3-421fb5.html) | pass | none | 11 | 47,206 | $0.061 | 0 | 0 |
| [triage-issue-kimi-webbridge-4-48a97d](traces/triage-issue-kimi-webbridge-4-48a97d.html) | pass | none | 100 | 341,444 | $0.197 | 0 | 0 |
| [triage-issue-vibium-4-036b55](traces/triage-issue-vibium-4-036b55.html) | pass | none | 56 | 337,740 | $0.148 | 0 | 0 |
| [triage-quiet-fault-vibium-4-85e237](traces/triage-quiet-fault-vibium-4-85e237.html) | pass | none | 71 | 350,491 | $0.131 | 0 | 0 |
| [triage-quiet-fault-kimi-webbridge-4-d4ae88](traces/triage-quiet-fault-kimi-webbridge-4-d4ae88.html) | pass | none | 162 | 840,799 | $0.359 | 0 | 0 |
| [bulk-milestone-kimi-webbridge-4-9c50c1](traces/bulk-milestone-kimi-webbridge-4-9c50c1.html) | pass | none | 47 | 296,230 | $0.171 | 1 | 0 |
| [bulk-milestone-vibium-4-438f77](traces/bulk-milestone-vibium-4-438f77.html) | pass | none | 53 | 249,976 | $0.126 | 0 | 0 |
| [repo-settings-vibium-4-f0be71](traces/repo-settings-vibium-4-f0be71.html) | pass | none | 36 | 216,390 | $0.120 | 1 | 0 |
| [repo-settings-kimi-webbridge-4-b310e2](traces/repo-settings-kimi-webbridge-4-b310e2.html) | pass | none | 35 | 213,085 | $0.132 | 1 | 0 |
| [config-pull-request-kimi-webbridge-4-ab9893](traces/config-pull-request-kimi-webbridge-4-ab9893.html) | pass | none | 88 | 345,443 | $0.182 | 1 | 0 |
| [config-pull-request-vibium-4-adda9e](traces/config-pull-request-vibium-4-adda9e.html) | pass | none | 89 | 295,822 | $0.124 | 0 | 0 |
| [embedded-booking-vibium-4-586b5a](traces/embedded-booking-vibium-4-586b5a.html) | pass | none | 50 | 283,012 | $0.156 | 0 | 0 |
| [embedded-booking-kimi-webbridge-4-2f19f5](traces/embedded-booking-kimi-webbridge-4-2f19f5.html) | pass | none | 109 | 544,187 | $0.224 | 2 | 0 |
| [pypi-newest-release-kimi-webbridge-4-42828d](traces/pypi-newest-release-kimi-webbridge-4-42828d.html) | pass | none | 39 | 132,202 | $0.098 | 1 | 0 |
| [pypi-newest-release-vibium-4-08d690](traces/pypi-newest-release-vibium-4-08d690.html) | pass | none | 160 | 114,001 | $0.090 | 0 | 0 |
| [wikipedia-history-vibium-4-747350](traces/wikipedia-history-vibium-4-747350.html) | pass | none | 14 | 65,123 | $0.061 | 0 | 0 |
| [wikipedia-history-kimi-webbridge-4-5185d9](traces/wikipedia-history-kimi-webbridge-4-5185d9.html) | pass | none | 13 | 83,251 | $0.067 | 0 | 0 |
| [triage-issue-vibium-5-4941da](traces/triage-issue-vibium-5-4941da.html) | pass | none | 56 | 255,758 | $0.122 | 0 | 0 |
| [triage-issue-kimi-webbridge-5-13bb7e](traces/triage-issue-kimi-webbridge-5-13bb7e.html) | pass | none | 71 | 389,227 | $0.191 | 0 | 0 |
| [triage-quiet-fault-kimi-webbridge-5-8ad8c8](traces/triage-quiet-fault-kimi-webbridge-5-8ad8c8.html) | pass | none | 230 | 1,931,038 | $0.512 | 1 | 0 |
| [triage-quiet-fault-vibium-5-fed282](traces/triage-quiet-fault-vibium-5-fed282.html) | pass | none | 93 | 331,875 | $0.164 | 0 | 0 |
| [bulk-milestone-vibium-5-a5035c](traces/bulk-milestone-vibium-5-a5035c.html) | pass | none | 54 | 274,553 | $0.132 | 0 | 0 |
| [bulk-milestone-kimi-webbridge-5-7fa7f9](traces/bulk-milestone-kimi-webbridge-5-7fa7f9.html) | pass | none | 51 | 311,936 | $0.179 | 2 | 0 |
| [repo-settings-kimi-webbridge-5-e6a61a](traces/repo-settings-kimi-webbridge-5-e6a61a.html) | pass | none | 31 | 231,386 | $0.144 | 1 | 0 |
| [repo-settings-vibium-5-56efc1](traces/repo-settings-vibium-5-56efc1.html) | pass | none | 33 | 161,263 | $0.104 | 0 | 0 |
| [config-pull-request-vibium-5-9cefcd](traces/config-pull-request-vibium-5-9cefcd.html) | pass | none | 142 | 276,384 | $0.121 | 0 | 0 |
| [config-pull-request-kimi-webbridge-5-f9fbd1](traces/config-pull-request-kimi-webbridge-5-f9fbd1.html) | pass | none | 69 | 372,912 | $0.176 | 1 | 0 |
| [embedded-booking-kimi-webbridge-5-34643c](traces/embedded-booking-kimi-webbridge-5-34643c.html) | pass | none | 122 | 607,852 | $0.242 | 0 | 0 |
| [embedded-booking-vibium-5-f8e4be](traces/embedded-booking-vibium-5-f8e4be.html) | pass | none | 137 | 405,527 | $0.192 | 0 | 0 |
| [pypi-newest-release-vibium-5-ffaeaf](traces/pypi-newest-release-vibium-5-ffaeaf.html) | pass | none | 30 | 67,512 | $0.069 | 0 | 0 |
| [pypi-newest-release-kimi-webbridge-5-c0eb99](traces/pypi-newest-release-kimi-webbridge-5-c0eb99.html) | pass | none | 41 | 94,304 | $0.092 | 0 | 0 |
| [wikipedia-history-kimi-webbridge-5-85d757](traces/wikipedia-history-kimi-webbridge-5-85d757.html) | pass | none | 14 | 83,298 | $0.068 | 0 | 0 |
| [wikipedia-history-vibium-5-f25e57](traces/wikipedia-history-vibium-5-f25e57.html) | pass | none | 15 | 65,223 | $0.062 | 0 | 0 |
| [triage-issue-selenium-mcp-1-d528fc](traces/triage-issue-selenium-mcp-1-d528fc.html) | pass | none | 35 | 202,530 | $0.134 | 0 | 0 |
| [triage-issue-wdio-mcp-1-115cb3](traces/triage-issue-wdio-mcp-1-115cb3.html) | pass | none | 50 | 439,807 | $0.205 | 0 | 0 |
| [triage-issue-playwright-cli-1-4c32c2](traces/triage-issue-playwright-cli-1-4c32c2.html) | pass | none | 82 | 418,420 | $0.187 | 0 | 0 |
| [triage-quiet-fault-selenium-mcp-1-ca41ef](traces/triage-quiet-fault-selenium-mcp-1-ca41ef.html) | pass | none | 52 | 261,204 | $0.170 | 0 | 0 |
| [triage-quiet-fault-wdio-mcp-1-3b1c1a](traces/triage-quiet-fault-wdio-mcp-1-3b1c1a.html) | pass | none | 109 | 796,213 | $0.327 | 0 | 0 |
| [triage-quiet-fault-playwright-cli-1-9834c1](traces/triage-quiet-fault-playwright-cli-1-9834c1.html) | pass | none | 137 | 631,171 | $0.248 | 0 | 0 |
| [bulk-milestone-selenium-mcp-1-b89d94](traces/bulk-milestone-selenium-mcp-1-b89d94.html) | pass | none | 32 | 108,257 | $0.099 | 0 | 0 |
| [bulk-milestone-wdio-mcp-1-80c35d](traces/bulk-milestone-wdio-mcp-1-80c35d.html) | pass | none | 87 | 307,955 | $0.217 | 0 | 0 |
| [bulk-milestone-playwright-cli-1-25aff3](traces/bulk-milestone-playwright-cli-1-25aff3.html) | pass | none | 46 | 197,294 | $0.141 | 0 | 0 |
| [repo-settings-selenium-mcp-1-bb50c5](traces/repo-settings-selenium-mcp-1-bb50c5.html) | pass | none | 24 | 112,375 | $0.085 | 0 | 0 |
| [repo-settings-wdio-mcp-1-b73cfa](traces/repo-settings-wdio-mcp-1-b73cfa.html) | pass | none | 32 | 212,887 | $0.136 | 0 | 0 |
| [repo-settings-playwright-cli-1-5ed1d3](traces/repo-settings-playwright-cli-1-5ed1d3.html) | pass | none | 39 | 197,986 | $0.146 | 0 | 0 |
| [config-pull-request-selenium-mcp-1-54c27e](traces/config-pull-request-selenium-mcp-1-54c27e.html) | pass | none | 69 | 281,558 | $0.153 | 0 | 0 |
| [config-pull-request-wdio-mcp-1-107d9f](traces/config-pull-request-wdio-mcp-1-107d9f.html) | pass | none | 48 | 346,566 | $0.171 | 0 | 0 |
| [config-pull-request-playwright-cli-1-c287dd](traces/config-pull-request-playwright-cli-1-c287dd.html) | pass | none | 53 | 268,164 | $0.167 | 0 | 0 |
| [embedded-booking-selenium-mcp-1-e77ace](traces/embedded-booking-selenium-mcp-1-e77ace.html) | pass | none | 54 | 176,341 | $0.118 | 0 | 0 |
| [embedded-booking-wdio-mcp-1-3014bc](traces/embedded-booking-wdio-mcp-1-3014bc.html) | pass | none | 43 | 358,265 | $0.150 | 0 | 0 |
| [embedded-booking-playwright-cli-1-b14f1f](traces/embedded-booking-playwright-cli-1-b14f1f.html) | pass | none | 52 | 167,347 | $0.115 | 0 | 0 |
| [pypi-newest-release-selenium-mcp-1-9b90f6](traces/pypi-newest-release-selenium-mcp-1-9b90f6.html) | pass | none | 23 | 110,758 | $0.158 | 0 | 0 |
| [pypi-newest-release-wdio-mcp-1-9a1cc0](traces/pypi-newest-release-wdio-mcp-1-9a1cc0.html) | pass | none | 37 | 101,896 | $0.088 | 0 | 0 |
| [pypi-newest-release-playwright-cli-1-93e623](traces/pypi-newest-release-playwright-cli-1-93e623.html) | pass | none | 51 | 97,752 | $0.071 | 0 | 0 |
| [wikipedia-history-selenium-mcp-1-16f69b](traces/wikipedia-history-selenium-mcp-1-16f69b.html) | pass | none | 12 | 46,013 | $0.047 | 0 | 0 |
| [wikipedia-history-wdio-mcp-1-b512ba](traces/wikipedia-history-wdio-mcp-1-b512ba.html) | pass | none | 18 | 83,878 | $0.061 | 0 | 0 |
| [wikipedia-history-playwright-cli-1-d0dfb2](traces/wikipedia-history-playwright-cli-1-d0dfb2.html) | pass | none | 15 | 78,813 | $0.060 | 0 | 0 |
| [triage-issue-wdio-mcp-2-55bceb](traces/triage-issue-wdio-mcp-2-55bceb.html) | pass | none | 45 | 389,972 | $0.179 | 0 | 0 |
| [triage-issue-playwright-cli-2-a1adbb](traces/triage-issue-playwright-cli-2-a1adbb.html) | pass | none | 78 | 409,167 | $0.183 | 0 | 0 |
| [triage-issue-selenium-mcp-2-22388c](traces/triage-issue-selenium-mcp-2-22388c.html) | pass | none | 29 | 139,611 | $0.112 | 0 | 0 |
| [triage-quiet-fault-wdio-mcp-2-8cb31d](traces/triage-quiet-fault-wdio-mcp-2-8cb31d.html) | pass | none | 50 | 449,708 | $0.200 | 0 | 0 |
| [triage-quiet-fault-playwright-cli-2-f1a51c](traces/triage-quiet-fault-playwright-cli-2-f1a51c.html) | pass | none | 76 | 330,790 | $0.161 | 0 | 0 |
| [triage-quiet-fault-selenium-mcp-2-62dabb](traces/triage-quiet-fault-selenium-mcp-2-62dabb.html) | pass | none | 65 | 315,623 | $0.180 | 0 | 0 |
| [bulk-milestone-wdio-mcp-2-499368](traces/bulk-milestone-wdio-mcp-2-499368.html) | pass | none | 43 | 340,351 | $0.191 | 0 | 0 |
| [bulk-milestone-playwright-cli-2-66e96b](traces/bulk-milestone-playwright-cli-2-66e96b.html) | pass | none | 49 | 320,290 | $0.178 | 1 | 0 |
| [bulk-milestone-selenium-mcp-2-eb71ea](traces/bulk-milestone-selenium-mcp-2-eb71ea.html) | pass | none | 36 | 201,965 | $0.135 | 0 | 0 |
| [repo-settings-wdio-mcp-2-62c611](traces/repo-settings-wdio-mcp-2-62c611.html) | pass | none | 37 | 235,542 | $0.143 | 0 | 0 |
| [repo-settings-playwright-cli-2-e4b7b0](traces/repo-settings-playwright-cli-2-e4b7b0.html) | pass | none | 30 | 159,774 | $0.122 | 0 | 0 |
| [repo-settings-selenium-mcp-2-bc6529](traces/repo-settings-selenium-mcp-2-bc6529.html) | pass | none | 24 | 115,685 | $0.092 | 0 | 0 |
| [config-pull-request-wdio-mcp-2-a45d8b](traces/config-pull-request-wdio-mcp-2-a45d8b.html) | pass | none | 53 | 414,561 | $0.180 | 0 | 0 |
| [config-pull-request-playwright-cli-2-add618](traces/config-pull-request-playwright-cli-2-add618.html) | pass | none | 64 | 285,544 | $0.183 | 0 | 0 |
| [config-pull-request-selenium-mcp-2-b6fc2e](traces/config-pull-request-selenium-mcp-2-b6fc2e.html) | pass | none | 49 | 238,268 | $0.141 | 0 | 0 |
| [embedded-booking-wdio-mcp-2-f000a3](traces/embedded-booking-wdio-mcp-2-f000a3.html) | pass | none | 48 | 357,734 | $0.179 | 0 | 0 |
| [embedded-booking-playwright-cli-2-f6effa](traces/embedded-booking-playwright-cli-2-f6effa.html) | pass | none | 49 | 167,917 | $0.114 | 0 | 0 |
| [embedded-booking-selenium-mcp-2-640d34](traces/embedded-booking-selenium-mcp-2-640d34.html) | pass | none | 152 | 332,776 | $0.169 | 0 | 0 |
| [pypi-newest-release-wdio-mcp-2-ff0bb5](traces/pypi-newest-release-wdio-mcp-2-ff0bb5.html) | pass | none | 203 | 196,736 | $0.101 | 0 | 0 |
| [pypi-newest-release-playwright-cli-2-145e91](traces/pypi-newest-release-playwright-cli-2-145e91.html) | pass | none | 31 | 79,857 | $0.065 | 0 | 0 |
| [pypi-newest-release-selenium-mcp-2-89f26e](traces/pypi-newest-release-selenium-mcp-2-89f26e.html) | pass | none | 23 | 67,075 | $0.052 | 0 | 0 |
| [wikipedia-history-wdio-mcp-2-3d348a](traces/wikipedia-history-wdio-mcp-2-3d348a.html) | pass | none | 18 | 82,490 | $0.057 | 0 | 0 |
| [wikipedia-history-playwright-cli-2-c5ccb8](traces/wikipedia-history-playwright-cli-2-c5ccb8.html) | pass | none | 21 | 97,040 | $0.065 | 0 | 0 |
| [wikipedia-history-selenium-mcp-2-bc321e](traces/wikipedia-history-selenium-mcp-2-bc321e.html) | pass | none | 12 | 45,710 | $0.046 | 0 | 0 |
| [triage-issue-playwright-cli-3-8b616a](traces/triage-issue-playwright-cli-3-8b616a.html) | pass | none | 64 | 368,123 | $0.167 | 0 | 0 |
| [triage-issue-selenium-mcp-3-dd5683](traces/triage-issue-selenium-mcp-3-dd5683.html) | pass | none | 34 | 173,155 | $0.113 | 0 | 0 |
| [triage-issue-wdio-mcp-3-a89b17](traces/triage-issue-wdio-mcp-3-a89b17.html) | pass | none | 42 | 325,741 | $0.165 | 0 | 0 |
| [triage-quiet-fault-playwright-cli-3-e399ad](traces/triage-quiet-fault-playwright-cli-3-e399ad.html) | pass | none | 160 | 656,375 | $0.268 | 0 | 0 |
| [triage-quiet-fault-selenium-mcp-3-536b81](traces/triage-quiet-fault-selenium-mcp-3-536b81.html) | pass | none | 45 | 256,231 | $0.150 | 0 | 0 |
| [triage-quiet-fault-wdio-mcp-3-7227c5](traces/triage-quiet-fault-wdio-mcp-3-7227c5.html) | pass | none | 107 | 1,359,615 | $0.467 | 0 | 0 |
| [bulk-milestone-playwright-cli-3-605896](traces/bulk-milestone-playwright-cli-3-605896.html) | pass | none | 56 | 284,281 | $0.172 | 0 | 0 |
| [bulk-milestone-selenium-mcp-3-e0dfdb](traces/bulk-milestone-selenium-mcp-3-e0dfdb.html) | pass | none | 46 | 264,744 | $0.159 | 0 | 0 |
| [bulk-milestone-wdio-mcp-3-e7528a](traces/bulk-milestone-wdio-mcp-3-e7528a.html) | pass | none | 53 | 373,242 | $0.237 | 0 | 0 |
| [repo-settings-playwright-cli-3-da29e5](traces/repo-settings-playwright-cli-3-da29e5.html) | pass | none | 33 | 159,962 | $0.123 | 0 | 0 |
| [repo-settings-selenium-mcp-3-fdaf16](traces/repo-settings-selenium-mcp-3-fdaf16.html) | pass | none | 21 | 84,501 | $0.079 | 0 | 0 |
| [repo-settings-wdio-mcp-3-f86322](traces/repo-settings-wdio-mcp-3-f86322.html) | pass | none | 31 | 216,603 | $0.139 | 0 | 0 |
| [config-pull-request-playwright-cli-3-6ca2a0](traces/config-pull-request-playwright-cli-3-6ca2a0.html) | pass | none | 56 | 295,974 | $0.161 | 0 | 0 |
| [config-pull-request-selenium-mcp-3-197b4e](traces/config-pull-request-selenium-mcp-3-197b4e.html) | pass | none | 38 | 283,212 | $0.159 | 0 | 0 |
| [config-pull-request-wdio-mcp-3-e81c59](traces/config-pull-request-wdio-mcp-3-e81c59.html) | pass | none | 40 | 331,678 | $0.168 | 0 | 0 |
| [embedded-booking-playwright-cli-3-e4832d](traces/embedded-booking-playwright-cli-3-e4832d.html) | pass | none | 51 | 168,579 | $0.122 | 0 | 0 |
| [embedded-booking-selenium-mcp-3-1217d4](traces/embedded-booking-selenium-mcp-3-1217d4.html) | pass | none | 70 | 250,269 | $0.146 | 0 | 0 |
| [embedded-booking-wdio-mcp-3-94cccc](traces/embedded-booking-wdio-mcp-3-94cccc.html) | pass | none | 47 | 415,472 | $0.181 | 0 | 0 |
| [pypi-newest-release-playwright-cli-3-f37c7a](traces/pypi-newest-release-playwright-cli-3-f37c7a.html) | pass | none | 50 | 100,436 | $0.074 | 0 | 0 |
| [pypi-newest-release-selenium-mcp-3-99a7a7](traces/pypi-newest-release-selenium-mcp-3-99a7a7.html) | pass | none | 22 | 64,009 | $0.049 | 0 | 0 |
| [pypi-newest-release-wdio-mcp-3-47a87c](traces/pypi-newest-release-wdio-mcp-3-47a87c.html) | pass | none | 31 | 77,951 | $0.076 | 0 | 0 |
| [wikipedia-history-playwright-cli-3-a8f0df](traces/wikipedia-history-playwright-cli-3-a8f0df.html) | pass | none | 15 | 76,305 | $0.055 | 0 | 0 |
| [wikipedia-history-selenium-mcp-3-4f3a35](traces/wikipedia-history-selenium-mcp-3-4f3a35.html) | pass | none | 14 | 49,118 | $0.034 | 0 | 0 |
| [wikipedia-history-wdio-mcp-3-15dbc2](traces/wikipedia-history-wdio-mcp-3-15dbc2.html) | pass | none | 16 | 57,786 | $0.060 | 0 | 0 |
| [triage-issue-selenium-mcp-4-423889](traces/triage-issue-selenium-mcp-4-423889.html) | pass | none | 46 | 205,199 | $0.136 | 0 | 0 |
| [triage-issue-wdio-mcp-4-e93f4e](traces/triage-issue-wdio-mcp-4-e93f4e.html) | pass | none | 42 | 338,811 | $0.168 | 0 | 0 |
| [triage-issue-playwright-cli-4-ab5572](traces/triage-issue-playwright-cli-4-ab5572.html) | pass | none | 75 | 362,922 | $0.165 | 0 | 0 |
| [triage-quiet-fault-selenium-mcp-4-635ae1](traces/triage-quiet-fault-selenium-mcp-4-635ae1.html) | pass | none | 145 | 988,514 | $0.376 | 0 | 0 |
| [triage-quiet-fault-wdio-mcp-4-bc44d9](traces/triage-quiet-fault-wdio-mcp-4-bc44d9.html) | pass | none | 101 | 1,705,411 | $0.542 | 0 | 0 |
| [triage-quiet-fault-playwright-cli-4-5992e5](traces/triage-quiet-fault-playwright-cli-4-5992e5.html) | pass | none | 142 | 681,132 | $0.255 | 0 | 0 |
| [bulk-milestone-selenium-mcp-4-ee8a38](traces/bulk-milestone-selenium-mcp-4-ee8a38.html) | pass | none | 27 | 145,507 | $0.104 | 0 | 0 |
| [bulk-milestone-wdio-mcp-4-c533ad](traces/bulk-milestone-wdio-mcp-4-c533ad.html) | pass | none | 101 | 810,239 | $0.346 | 0 | 0 |
| [bulk-milestone-playwright-cli-4-b6bea5](traces/bulk-milestone-playwright-cli-4-b6bea5.html) | pass | none | 47 | 229,476 | $0.141 | 0 | 0 |
| [repo-settings-selenium-mcp-4-09caf8](traces/repo-settings-selenium-mcp-4-09caf8.html) | pass | none | 22 | 99,928 | $0.090 | 0 | 0 |
| [repo-settings-wdio-mcp-4-7b3d0e](traces/repo-settings-wdio-mcp-4-7b3d0e.html) | pass | none | 34 | 257,674 | $0.151 | 0 | 0 |
| [repo-settings-playwright-cli-4-a54ea1](traces/repo-settings-playwright-cli-4-a54ea1.html) | pass | none | 35 | 211,135 | $0.142 | 0 | 0 |
| [config-pull-request-selenium-mcp-4-4c8527](traces/config-pull-request-selenium-mcp-4-4c8527.html) | pass | none | 34 | 206,903 | $0.127 | 0 | 0 |
| [config-pull-request-wdio-mcp-4-1c075c](traces/config-pull-request-wdio-mcp-4-1c075c.html) | pass | none | 47 | 327,658 | $0.174 | 0 | 0 |
| [config-pull-request-playwright-cli-4-c576f8](traces/config-pull-request-playwright-cli-4-c576f8.html) | pass | none | 53 | 283,421 | $0.161 | 0 | 0 |
| [embedded-booking-selenium-mcp-4-d96e16](traces/embedded-booking-selenium-mcp-4-d96e16.html) | pass | none | 71 | 279,362 | $0.159 | 0 | 0 |
| [embedded-booking-wdio-mcp-4-5f62c3](traces/embedded-booking-wdio-mcp-4-5f62c3.html) | pass | none | 41 | 396,830 | $0.180 | 0 | 0 |
| [embedded-booking-playwright-cli-4-e3d0e5](traces/embedded-booking-playwright-cli-4-e3d0e5.html) | pass | none | 52 | 192,007 | $0.119 | 0 | 0 |
| [pypi-newest-release-selenium-mcp-4-a03250](traces/pypi-newest-release-selenium-mcp-4-a03250.html) | pass | none | 29 | 126,838 | $0.120 | 0 | 0 |
| [pypi-newest-release-wdio-mcp-4-b8c1a6](traces/pypi-newest-release-wdio-mcp-4-b8c1a6.html) | pass | none | 237 | 175,249 | $0.102 | 0 | 0 |
| [pypi-newest-release-playwright-cli-4-ca7d34](traces/pypi-newest-release-playwright-cli-4-ca7d34.html) | pass | none | 47 | 100,674 | $0.076 | 0 | 0 |
| [wikipedia-history-selenium-mcp-4-c6727a](traces/wikipedia-history-selenium-mcp-4-c6727a.html) | pass | none | 12 | 49,122 | $0.034 | 0 | 0 |
| [wikipedia-history-wdio-mcp-4-63413d](traces/wikipedia-history-wdio-mcp-4-63413d.html) | pass | none | 19 | 84,044 | $0.061 | 0 | 0 |
| [wikipedia-history-playwright-cli-4-a30da5](traces/wikipedia-history-playwright-cli-4-a30da5.html) | pass | none | 14 | 59,980 | $0.054 | 0 | 0 |
| [triage-issue-wdio-mcp-5-0b4650](traces/triage-issue-wdio-mcp-5-0b4650.html) | pass | none | 44 | 391,222 | $0.195 | 0 | 0 |
| [triage-issue-playwright-cli-5-465674](traces/triage-issue-playwright-cli-5-465674.html) | pass | none | 68 | 334,587 | $0.165 | 0 | 0 |
| [triage-issue-selenium-mcp-5-5eefbc](traces/triage-issue-selenium-mcp-5-5eefbc.html) | pass | none | 25 | 151,929 | $0.114 | 0 | 0 |
| [triage-quiet-fault-wdio-mcp-5-78a4e6](traces/triage-quiet-fault-wdio-mcp-5-78a4e6.html) | pass | none | 75 | 911,155 | $0.337 | 0 | 0 |
| [triage-quiet-fault-playwright-cli-5-3fce01](traces/triage-quiet-fault-playwright-cli-5-3fce01.html) | pass | none | 80 | 406,327 | $0.185 | 0 | 0 |
| [triage-quiet-fault-selenium-mcp-5-a98fe7](traces/triage-quiet-fault-selenium-mcp-5-a98fe7.html) | pass | none | 32 | 163,110 | $0.148 | 0 | 0 |
| [bulk-milestone-wdio-mcp-5-ab0b4e](traces/bulk-milestone-wdio-mcp-5-ab0b4e.html) | pass | none | 84 | 754,079 | $0.341 | 0 | 0 |
| [bulk-milestone-playwright-cli-5-e700ef](traces/bulk-milestone-playwright-cli-5-e700ef.html) | pass | none | 60 | 304,566 | $0.168 | 0 | 0 |
| [bulk-milestone-selenium-mcp-5-3bed7f](traces/bulk-milestone-selenium-mcp-5-3bed7f.html) | pass | none | 41 | 157,118 | $0.120 | 0 | 0 |
| [repo-settings-wdio-mcp-5-b1a833](traces/repo-settings-wdio-mcp-5-b1a833.html) | pass | none | 35 | 275,717 | $0.150 | 0 | 0 |
| [repo-settings-playwright-cli-5-19fb80](traces/repo-settings-playwright-cli-5-19fb80.html) | pass | none | 31 | 162,522 | $0.131 | 0 | 0 |
| [repo-settings-selenium-mcp-5-37baed](traces/repo-settings-selenium-mcp-5-37baed.html) | pass | none | 23 | 97,569 | $0.083 | 0 | 0 |
| [config-pull-request-wdio-mcp-5-d9cb3b](traces/config-pull-request-wdio-mcp-5-d9cb3b.html) | pass | none | 40 | 390,069 | $0.177 | 0 | 0 |
| [config-pull-request-playwright-cli-5-62a6d0](traces/config-pull-request-playwright-cli-5-62a6d0.html) | pass | none | 54 | 280,881 | $0.151 | 0 | 0 |
| [config-pull-request-selenium-mcp-5-3804ea](traces/config-pull-request-selenium-mcp-5-3804ea.html) | pass | none | 66 | 238,272 | $0.152 | 0 | 0 |
| [embedded-booking-wdio-mcp-5-e3742b](traces/embedded-booking-wdio-mcp-5-e3742b.html) | pass | none | 38 | 327,822 | $0.143 | 0 | 0 |
| [embedded-booking-playwright-cli-5-891dbd](traces/embedded-booking-playwright-cli-5-891dbd.html) | pass | none | 55 | 160,818 | $0.115 | 0 | 0 |
| [embedded-booking-selenium-mcp-5-f92012](traces/embedded-booking-selenium-mcp-5-f92012.html) | pass | none | 81 | 463,771 | $0.229 | 0 | 0 |
| [pypi-newest-release-wdio-mcp-5-6f07d9](traces/pypi-newest-release-wdio-mcp-5-6f07d9.html) | pass | none | 58 | 101,368 | $0.084 | 0 | 0 |
| [pypi-newest-release-playwright-cli-5-281e3b](traces/pypi-newest-release-playwright-cli-5-281e3b.html) | pass | none | 25 | 79,348 | $0.062 | 0 | 0 |
| [pypi-newest-release-selenium-mcp-5-5e491a](traces/pypi-newest-release-selenium-mcp-5-5e491a.html) | pass | none | 28 | 87,448 | $0.090 | 0 | 0 |
| [wikipedia-history-wdio-mcp-5-ba854a](traces/wikipedia-history-wdio-mcp-5-ba854a.html) | pass | none | 17 | 71,682 | $0.062 | 0 | 0 |
| [wikipedia-history-playwright-cli-5-56c73f](traces/wikipedia-history-playwright-cli-5-56c73f.html) | pass | none | 19 | 77,189 | $0.058 | 0 | 0 |
| [wikipedia-history-selenium-mcp-5-ab93ea](traces/wikipedia-history-selenium-mcp-5-ab93ea.html) | pass | none | 13 | 55,637 | $0.048 | 0 | 0 |
| [triage-issue-chrome-devtools-mcp-1-64c22a](traces/triage-issue-chrome-devtools-mcp-1-64c22a.html) | pass | none | 35 | 364,000 | $0.257 | 0 | 0 |
| [triage-issue-browser-use-1-35a7c2](traces/triage-issue-browser-use-1-35a7c2.html) | pass | none | 54 | 152,366 | $0.102 | 0 | 0 |
| [triage-issue-agent-browser-1-5cba40](traces/triage-issue-agent-browser-1-5cba40.html) | pass | none | 62 | 370,957 | $0.168 | 1 | 0 |
| [triage-quiet-fault-chrome-devtools-mcp-1-72dd49](traces/triage-quiet-fault-chrome-devtools-mcp-1-72dd49.html) | pass | none | 106 | 1,068,320 | $0.478 | 0 | 0 |
| [triage-quiet-fault-browser-use-1-a1f72e](traces/triage-quiet-fault-browser-use-1-a1f72e.html) | pass | none | 82 | 122,105 | $0.100 | 0 | 0 |
| [triage-quiet-fault-agent-browser-1-11575c](traces/triage-quiet-fault-agent-browser-1-11575c.html) | pass | none | 118 | 573,120 | $0.243 | 1 | 0 |
| [bulk-milestone-chrome-devtools-mcp-1-67ba3d](traces/bulk-milestone-chrome-devtools-mcp-1-67ba3d.html) | pass | none | 43 | 196,048 | $0.183 | 0 | 0 |
| [bulk-milestone-browser-use-1-94f474](traces/bulk-milestone-browser-use-1-94f474.html) | pass | none | 66 | 163,764 | $0.115 | 0 | 0 |
| [bulk-milestone-agent-browser-1-0bba82](traces/bulk-milestone-agent-browser-1-0bba82.html) | pass | none | 50 | 320,530 | $0.170 | 1 | 0 |
| [repo-settings-chrome-devtools-mcp-1-c1169d](traces/repo-settings-chrome-devtools-mcp-1-c1169d.html) | pass | none | 29 | 135,169 | $0.142 | 0 | 0 |
| [repo-settings-browser-use-1-f1a4cf](traces/repo-settings-browser-use-1-f1a4cf.html) | pass | none | 49 | 118,487 | $0.106 | 0 | 0 |
| [repo-settings-agent-browser-1-ba5a2d](traces/repo-settings-agent-browser-1-ba5a2d.html) | pass | none | 41 | 192,319 | $0.106 | 1 | 0 |
| [config-pull-request-chrome-devtools-mcp-1-ce7b7c](traces/config-pull-request-chrome-devtools-mcp-1-ce7b7c.html) | pass | none | 36 | 315,602 | $0.216 | 0 | 0 |
| [config-pull-request-browser-use-1-f65854](traces/config-pull-request-browser-use-1-f65854.html) | pass | none | 43 | 149,322 | $0.106 | 0 | 0 |
| [config-pull-request-agent-browser-1-5a5677](traces/config-pull-request-agent-browser-1-5a5677.html) | pass | none | 51 | 288,800 | $0.143 | 1 | 0 |
| [embedded-booking-chrome-devtools-mcp-1-54370f](traces/embedded-booking-chrome-devtools-mcp-1-54370f.html) | pass | none | 34 | 258,719 | $0.141 | 0 | 0 |
| [embedded-booking-browser-use-1-124df3](traces/embedded-booking-browser-use-1-124df3.html) | pass | none | 59 | 299,416 | $0.157 | 0 | 0 |
| [embedded-booking-agent-browser-1-e67f48](traces/embedded-booking-agent-browser-1-e67f48.html) | pass | none | 39 | 175,849 | $0.103 | 0 | 0 |
| [pypi-newest-release-chrome-devtools-mcp-1-f60fdb](traces/pypi-newest-release-chrome-devtools-mcp-1-f60fdb.html) | pass | none | 20 | 64,622 | $0.064 | 0 | 0 |
| [pypi-newest-release-browser-use-1-27b143](traces/pypi-newest-release-browser-use-1-27b143.html) | pass | none | 30 | 55,205 | $0.054 | 0 | 0 |
| [pypi-newest-release-agent-browser-1-b5bfcb](traces/pypi-newest-release-agent-browser-1-b5bfcb.html) | pass | none | 33 | 100,388 | $0.077 | 0 | 0 |
| [wikipedia-history-chrome-devtools-mcp-1-04afdb](traces/wikipedia-history-chrome-devtools-mcp-1-04afdb.html) | pass | none | 12 | 41,808 | $0.037 | 0 | 0 |
| [wikipedia-history-browser-use-1-168f36](traces/wikipedia-history-browser-use-1-168f36.html) | pass | none | 16 | 53,229 | $0.051 | 0 | 0 |
| [wikipedia-history-agent-browser-1-27aedb](traces/wikipedia-history-agent-browser-1-27aedb.html) | pass | none | 18 | 94,228 | $0.066 | 0 | 0 |
| [triage-issue-browser-use-2-3e8cd0](traces/triage-issue-browser-use-2-3e8cd0.html) | pass | none | 45 | 108,164 | $0.076 | 0 | 0 |
| [triage-issue-agent-browser-2-47eaf5](traces/triage-issue-agent-browser-2-47eaf5.html) | pass | none | 54 | 358,973 | $0.151 | 1 | 0 |
| [triage-issue-chrome-devtools-mcp-2-83b31a](traces/triage-issue-chrome-devtools-mcp-2-83b31a.html) | pass | none | 33 | 386,772 | $0.267 | 0 | 0 |
| [triage-quiet-fault-browser-use-2-344992](traces/triage-quiet-fault-browser-use-2-344992.html) | pass | none | 81 | 182,025 | $0.111 | 0 | 0 |
| [triage-quiet-fault-agent-browser-2-98fcbb](traces/triage-quiet-fault-agent-browser-2-98fcbb.html) | pass | none | 136 | 870,430 | $0.323 | 1 | 0 |
| [triage-quiet-fault-chrome-devtools-mcp-2-a428a4](traces/triage-quiet-fault-chrome-devtools-mcp-2-a428a4.html) | pass | none | 67 | 1,120,150 | $0.463 | 0 | 0 |
| [bulk-milestone-browser-use-2-c688d3](traces/bulk-milestone-browser-use-2-c688d3.html) | pass | none | 36 | 96,723 | $0.083 | 0 | 0 |
| [bulk-milestone-agent-browser-2-0307a0](traces/bulk-milestone-agent-browser-2-0307a0.html) | pass | none | 48 | 303,588 | $0.184 | 1 | 0 |
| [bulk-milestone-chrome-devtools-mcp-2-23e5fb](traces/bulk-milestone-chrome-devtools-mcp-2-23e5fb.html) | pass | none | 29 | 291,476 | $0.230 | 0 | 0 |
| [repo-settings-browser-use-2-44cf8b](traces/repo-settings-browser-use-2-44cf8b.html) | pass | none | 41 | 130,997 | $0.098 | 0 | 0 |
| [repo-settings-agent-browser-2-fa6ede](traces/repo-settings-agent-browser-2-fa6ede.html) | pass | none | 30 | 196,507 | $0.112 | 1 | 0 |
| [repo-settings-chrome-devtools-mcp-2-98d741](traces/repo-settings-chrome-devtools-mcp-2-98d741.html) | pass | none | 21 | 132,784 | $0.131 | 0 | 0 |
| [config-pull-request-browser-use-2-982a09](traces/config-pull-request-browser-use-2-982a09.html) | pass | none | 49 | 140,732 | $0.087 | 0 | 0 |
| [config-pull-request-agent-browser-2-65a200](traces/config-pull-request-agent-browser-2-65a200.html) | pass | none | 49 | 319,793 | $0.152 | 1 | 0 |
| [config-pull-request-chrome-devtools-mcp-2-059978](traces/config-pull-request-chrome-devtools-mcp-2-059978.html) | pass | none | 34 | 281,999 | $0.203 | 0 | 0 |
| [embedded-booking-browser-use-2-d95cdf](traces/embedded-booking-browser-use-2-d95cdf.html) | pass | none | 47 | 204,191 | $0.119 | 0 | 0 |
| [embedded-booking-agent-browser-2-8070e7](traces/embedded-booking-agent-browser-2-8070e7.html) | pass | none | 46 | 215,101 | $0.109 | 0 | 0 |
| [embedded-booking-chrome-devtools-mcp-2-2d7623](traces/embedded-booking-chrome-devtools-mcp-2-2d7623.html) | pass | none | 58 | 314,040 | $0.179 | 0 | 0 |
| [pypi-newest-release-browser-use-2-f2eca2](traces/pypi-newest-release-browser-use-2-f2eca2.html) | pass | none | 37 | 69,799 | $0.054 | 0 | 0 |
| [pypi-newest-release-agent-browser-2-a706db](traces/pypi-newest-release-agent-browser-2-a706db.html) | pass | none | 49 | 110,753 | $0.097 | 0 | 0 |
| [pypi-newest-release-chrome-devtools-mcp-2-f5fab4](traces/pypi-newest-release-chrome-devtools-mcp-2-f5fab4.html) | pass | none | 22 | 44,493 | $0.054 | 0 | 0 |
| [wikipedia-history-browser-use-2-73e276](traces/wikipedia-history-browser-use-2-73e276.html) | pass | none | 10 | 38,149 | $0.041 | 0 | 0 |
| [wikipedia-history-agent-browser-2-ef49ea](traces/wikipedia-history-agent-browser-2-ef49ea.html) | pass | none | 20 | 112,381 | $0.069 | 0 | 0 |
| [wikipedia-history-chrome-devtools-mcp-2-415bd1](traces/wikipedia-history-chrome-devtools-mcp-2-415bd1.html) | pass | none | 12 | 44,108 | $0.041 | 0 | 0 |
| [triage-issue-agent-browser-3-14640c](traces/triage-issue-agent-browser-3-14640c.html) | pass | none | 123 | 339,087 | $0.147 | 1 | 0 |
| [triage-issue-chrome-devtools-mcp-3-faf176](traces/triage-issue-chrome-devtools-mcp-3-faf176.html) | pass | none | 31 | 356,198 | $0.248 | 0 | 0 |
| [triage-issue-browser-use-3-eaf72e](traces/triage-issue-browser-use-3-eaf72e.html) | pass | none | 45 | 108,574 | $0.080 | 0 | 0 |
| [triage-quiet-fault-agent-browser-3-45fcbc](traces/triage-quiet-fault-agent-browser-3-45fcbc.html) | pass | none | 143 | 1,052,074 | $0.354 | 1 | 0 |
| [triage-quiet-fault-chrome-devtools-mcp-3-0fc192](traces/triage-quiet-fault-chrome-devtools-mcp-3-0fc192.html) | pass | none | 70 | 1,317,938 | $0.536 | 0 | 0 |
| [triage-quiet-fault-browser-use-3-569357](traces/triage-quiet-fault-browser-use-3-569357.html) | pass | none | 90 | 197,155 | $0.128 | 0 | 0 |
| [bulk-milestone-agent-browser-3-e7d800](traces/bulk-milestone-agent-browser-3-e7d800.html) | pass | none | 53 | 292,112 | $0.150 | 0 | 0 |
| [bulk-milestone-chrome-devtools-mcp-3-632b5a](traces/bulk-milestone-chrome-devtools-mcp-3-632b5a.html) | pass | none | 33 | 299,741 | $0.255 | 0 | 0 |
| [bulk-milestone-browser-use-3-3fe771](traces/bulk-milestone-browser-use-3-3fe771.html) | pass | none | 41 | 140,872 | $0.103 | 0 | 0 |
| [repo-settings-agent-browser-3-b56c78](traces/repo-settings-agent-browser-3-b56c78.html) | pass | none | 34 | 169,826 | $0.108 | 0 | 0 |
| [repo-settings-chrome-devtools-mcp-3-5306f5](traces/repo-settings-chrome-devtools-mcp-3-5306f5.html) | pass | none | 20 | 105,014 | $0.124 | 0 | 0 |
| [repo-settings-browser-use-3-53e828](traces/repo-settings-browser-use-3-53e828.html) | pass | none | 58 | 93,883 | $0.085 | 0 | 0 |
| [config-pull-request-agent-browser-3-69d9aa](traces/config-pull-request-agent-browser-3-69d9aa.html) | pass | none | 48 | 254,087 | $0.134 | 0 | 0 |
| [config-pull-request-chrome-devtools-mcp-3-620f43](traces/config-pull-request-chrome-devtools-mcp-3-620f43.html) | pass | none | 37 | 387,945 | $0.242 | 0 | 0 |
| [config-pull-request-browser-use-3-6c8430](traces/config-pull-request-browser-use-3-6c8430.html) | pass | none | 37 | 125,826 | $0.083 | 0 | 0 |
| [embedded-booking-agent-browser-3-d59f8d](traces/embedded-booking-agent-browser-3-d59f8d.html) | pass | none | 41 | 207,761 | $0.104 | 0 | 0 |
| [embedded-booking-chrome-devtools-mcp-3-4e0212](traces/embedded-booking-chrome-devtools-mcp-3-4e0212.html) | pass | none | 34 | 291,377 | $0.168 | 0 | 0 |
| [embedded-booking-browser-use-3-cd4bb4](traces/embedded-booking-browser-use-3-cd4bb4.html) | pass | none | 46 | 201,632 | $0.117 | 0 | 0 |
| [pypi-newest-release-agent-browser-3-d4f2d8](traces/pypi-newest-release-agent-browser-3-d4f2d8.html) | pass | none | 43 | 102,328 | $0.081 | 0 | 0 |
| [pypi-newest-release-chrome-devtools-mcp-3-414ea9](traces/pypi-newest-release-chrome-devtools-mcp-3-414ea9.html) | pass | none | 18 | 54,066 | $0.049 | 0 | 0 |
| [pypi-newest-release-browser-use-3-8c79b0](traces/pypi-newest-release-browser-use-3-8c79b0.html) | pass | none | 24 | 53,703 | $0.051 | 0 | 0 |
| [wikipedia-history-agent-browser-3-34e1e3](traces/wikipedia-history-agent-browser-3-34e1e3.html) | pass | none | 15 | 58,080 | $0.037 | 0 | 0 |
| [wikipedia-history-chrome-devtools-mcp-3-102dfc](traces/wikipedia-history-chrome-devtools-mcp-3-102dfc.html) | pass | none | 10 | 41,951 | $0.036 | 0 | 0 |
| [wikipedia-history-browser-use-3-0a8661](traces/wikipedia-history-browser-use-3-0a8661.html) | pass | none | 10 | 38,096 | $0.041 | 0 | 0 |
| [triage-issue-chrome-devtools-mcp-4-3b2ea0](traces/triage-issue-chrome-devtools-mcp-4-3b2ea0.html) | pass | none | 28 | 337,894 | $0.248 | 0 | 0 |
| [triage-issue-browser-use-4-6c1e5a](traces/triage-issue-browser-use-4-6c1e5a.html) | pass | none | 46 | 127,176 | $0.082 | 0 | 0 |
| [triage-issue-agent-browser-4-53b0ab](traces/triage-issue-agent-browser-4-53b0ab.html) | pass | none | 52 | 294,709 | $0.139 | 0 | 0 |
| [triage-quiet-fault-chrome-devtools-mcp-4-e18741](traces/triage-quiet-fault-chrome-devtools-mcp-4-e18741.html) | pass | none | 70 | 1,059,306 | $0.465 | 0 | 0 |
| [triage-quiet-fault-browser-use-4-bfd6df](traces/triage-quiet-fault-browser-use-4-bfd6df.html) | pass | none | 60 | 164,212 | $0.121 | 0 | 0 |
| [triage-quiet-fault-agent-browser-4-17e245](traces/triage-quiet-fault-agent-browser-4-17e245.html) | pass | none | 100 | 596,379 | $0.230 | 0 | 0 |
| [bulk-milestone-chrome-devtools-mcp-4-7784df](traces/bulk-milestone-chrome-devtools-mcp-4-7784df.html) | pass | none | 24 | 239,676 | $0.212 | 0 | 0 |
| [bulk-milestone-browser-use-4-ae3497](traces/bulk-milestone-browser-use-4-ae3497.html) | pass | none | 48 | 163,639 | $0.120 | 0 | 0 |
| [bulk-milestone-agent-browser-4-6d0388](traces/bulk-milestone-agent-browser-4-6d0388.html) | pass | none | 36 | 207,229 | $0.126 | 1 | 0 |
| [repo-settings-chrome-devtools-mcp-4-4561d3](traces/repo-settings-chrome-devtools-mcp-4-4561d3.html) | pass | none | 21 | 130,216 | $0.130 | 0 | 0 |
| [repo-settings-browser-use-4-bd8b51](traces/repo-settings-browser-use-4-bd8b51.html) | pass | none | 26 | 76,024 | $0.073 | 0 | 0 |
| [repo-settings-agent-browser-4-399c55](traces/repo-settings-agent-browser-4-399c55.html) | pass | none | 32 | 193,820 | $0.108 | 1 | 0 |
| [config-pull-request-chrome-devtools-mcp-4-bd36d5](traces/config-pull-request-chrome-devtools-mcp-4-bd36d5.html) | pass | none | 31 | 270,864 | $0.204 | 0 | 0 |
| [config-pull-request-browser-use-4-3d9ef2](traces/config-pull-request-browser-use-4-3d9ef2.html) | pass | none | 48 | 149,941 | $0.097 | 0 | 0 |
| [config-pull-request-agent-browser-4-fa7cf6](traces/config-pull-request-agent-browser-4-fa7cf6.html) | pass | none | 48 | 265,809 | $0.141 | 1 | 0 |
| [embedded-booking-chrome-devtools-mcp-4-28dc68](traces/embedded-booking-chrome-devtools-mcp-4-28dc68.html) | pass | none | 32 | 240,362 | $0.138 | 0 | 0 |
| [embedded-booking-browser-use-4-0c3dc8](traces/embedded-booking-browser-use-4-0c3dc8.html) | pass | none | 54 | 294,471 | $0.153 | 0 | 0 |
| [embedded-booking-agent-browser-4-3135b0](traces/embedded-booking-agent-browser-4-3135b0.html) | pass | none | 43 | 211,278 | $0.110 | 0 | 0 |
| [pypi-newest-release-chrome-devtools-mcp-4-0a9b68](traces/pypi-newest-release-chrome-devtools-mcp-4-0a9b68.html) | pass | none | 30 | 56,555 | $0.057 | 0 | 0 |
| [pypi-newest-release-browser-use-4-7bd851](traces/pypi-newest-release-browser-use-4-7bd851.html) | pass | none | 46 | 72,250 | $0.058 | 0 | 0 |
| [pypi-newest-release-agent-browser-4-86e04e](traces/pypi-newest-release-agent-browser-4-86e04e.html) | pass | none | 40 | 102,479 | $0.081 | 0 | 0 |
| [wikipedia-history-chrome-devtools-mcp-4-df6690](traces/wikipedia-history-chrome-devtools-mcp-4-df6690.html) | pass | none | 12 | 41,034 | $0.034 | 0 | 0 |
| [wikipedia-history-browser-use-4-857a9b](traces/wikipedia-history-browser-use-4-857a9b.html) | pass | none | 9 | 38,227 | $0.041 | 0 | 0 |
| [wikipedia-history-agent-browser-4-c546e2](traces/wikipedia-history-agent-browser-4-c546e2.html) | pass | none | 12 | 56,852 | $0.059 | 0 | 0 |
| [triage-issue-browser-use-5-c92b4e](traces/triage-issue-browser-use-5-c92b4e.html) | pass | none | 45 | 122,781 | $0.099 | 0 | 0 |
| [triage-issue-agent-browser-5-d97ed9](traces/triage-issue-agent-browser-5-d97ed9.html) | pass | none | 64 | 322,442 | $0.157 | 0 | 0 |
| [triage-issue-chrome-devtools-mcp-5-dd61fd](traces/triage-issue-chrome-devtools-mcp-5-dd61fd.html) | pass | none | 31 | 396,989 | $0.280 | 0 | 0 |
| [triage-quiet-fault-browser-use-5-6d3630](traces/triage-quiet-fault-browser-use-5-6d3630.html) | pass | none | 83 | 174,565 | $0.121 | 0 | 0 |
| [triage-quiet-fault-agent-browser-5-748eee](traces/triage-quiet-fault-agent-browser-5-748eee.html) | pass | none | 119 | 640,010 | $0.264 | 0 | 0 |
| [triage-quiet-fault-chrome-devtools-mcp-5-da2cf4](traces/triage-quiet-fault-chrome-devtools-mcp-5-da2cf4.html) | pass | none | 79 | 1,387,889 | $0.485 | 0 | 0 |
| [bulk-milestone-browser-use-5-5295ec](traces/bulk-milestone-browser-use-5-5295ec.html) | pass | none | 37 | 120,860 | $0.098 | 0 | 0 |
| [bulk-milestone-agent-browser-5-e7d92e](traces/bulk-milestone-agent-browser-5-e7d92e.html) | pass | none | 39 | 284,766 | $0.159 | 1 | 0 |
| [bulk-milestone-chrome-devtools-mcp-5-f6245a](traces/bulk-milestone-chrome-devtools-mcp-5-f6245a.html) | pass | none | 45 | 596,558 | $0.297 | 0 | 0 |
| [repo-settings-browser-use-5-ec708e](traces/repo-settings-browser-use-5-ec708e.html) | pass | none | 31 | 75,020 | $0.075 | 0 | 0 |
| [repo-settings-agent-browser-5-3ef190](traces/repo-settings-agent-browser-5-3ef190.html) | pass | none | 36 | 210,975 | $0.133 | 1 | 0 |
| [repo-settings-chrome-devtools-mcp-5-7dfb40](traces/repo-settings-chrome-devtools-mcp-5-7dfb40.html) | pass | none | 23 | 135,294 | $0.141 | 0 | 0 |
| [config-pull-request-browser-use-5-8fe078](traces/config-pull-request-browser-use-5-8fe078.html) | pass | none | 48 | 125,064 | $0.087 | 0 | 0 |
| [config-pull-request-agent-browser-5-fecee3](traces/config-pull-request-agent-browser-5-fecee3.html) | pass | none | 44 | 232,666 | $0.128 | 0 | 0 |
| [config-pull-request-chrome-devtools-mcp-5-3b9d33](traces/config-pull-request-chrome-devtools-mcp-5-3b9d33.html) | pass | none | 31 | 262,902 | $0.194 | 0 | 0 |
| [embedded-booking-browser-use-5-971f10](traces/embedded-booking-browser-use-5-971f10.html) | pass | none | 56 | 261,773 | $0.142 | 0 | 0 |
| [embedded-booking-agent-browser-5-0fb8d5](traces/embedded-booking-agent-browser-5-0fb8d5.html) | pass | none | 41 | 212,067 | $0.105 | 0 | 0 |
| [embedded-booking-chrome-devtools-mcp-5-8f8ca4](traces/embedded-booking-chrome-devtools-mcp-5-8f8ca4.html) | pass | none | 33 | 279,052 | $0.163 | 0 | 0 |
| [pypi-newest-release-browser-use-5-72f045](traces/pypi-newest-release-browser-use-5-72f045.html) | pass | none | 23 | 40,438 | $0.052 | 0 | 0 |
| [pypi-newest-release-agent-browser-5-041594](traces/pypi-newest-release-agent-browser-5-041594.html) | pass | none | 36 | 124,745 | $0.094 | 1 | 0 |
| [pypi-newest-release-chrome-devtools-mcp-5-ab02d7](traces/pypi-newest-release-chrome-devtools-mcp-5-ab02d7.html) | pass | none | 24 | 44,601 | $0.055 | 0 | 0 |
| [wikipedia-history-browser-use-5-3ab6ec](traces/wikipedia-history-browser-use-5-3ab6ec.html) | pass | none | 9 | 38,061 | $0.040 | 0 | 0 |
| [wikipedia-history-agent-browser-5-6bc0d1](traces/wikipedia-history-agent-browser-5-6bc0d1.html) | pass | none | 19 | 95,085 | $0.068 | 0 | 0 |
| [wikipedia-history-chrome-devtools-mcp-5-5c033d](traces/wikipedia-history-chrome-devtools-mcp-5-5c033d.html) | pass | none | 11 | 40,999 | $0.034 | 0 | 0 |
| [triage-issue-puppeteer-mcp-1-8257cb](traces/triage-issue-puppeteer-mcp-1-8257cb.html) | pass | none | 38 | 206,026 | $0.150 | 0 | 0 |
| [triage-issue-playwright-mcp-1-d87d9f](traces/triage-issue-playwright-mcp-1-d87d9f.html) | pass | none | 42 | 493,035 | $0.245 | 0 | 0 |
| [triage-issue-chrome-devtools-cli-1-39be05](traces/triage-issue-chrome-devtools-cli-1-39be05.html) | pass | none | 59 | 260,885 | $0.130 | 0 | 0 |
| [triage-quiet-fault-puppeteer-mcp-1-262b5e](traces/triage-quiet-fault-puppeteer-mcp-1-262b5e.html) | pass | none | 151 | 463,997 | $0.260 | 0 | 0 |
| [triage-quiet-fault-playwright-mcp-1-11cb40](traces/triage-quiet-fault-playwright-mcp-1-11cb40.html) | pass | none | 92 | 972,931 | $0.374 | 0 | 0 |
| [triage-quiet-fault-chrome-devtools-cli-1-e9651f](traces/triage-quiet-fault-chrome-devtools-cli-1-e9651f.html) | pass | none | 132 | 548,625 | $0.191 | 0 | 0 |
| [bulk-milestone-puppeteer-mcp-1-a1ab9d](traces/bulk-milestone-puppeteer-mcp-1-a1ab9d.html) | pass | none | 36 | 157,560 | $0.125 | 0 | 0 |
| [bulk-milestone-playwright-mcp-1-2860c3](traces/bulk-milestone-playwright-mcp-1-2860c3.html) | pass | none | 32 | 219,000 | $0.205 | 0 | 0 |
| [bulk-milestone-chrome-devtools-cli-1-e06dc5](traces/bulk-milestone-chrome-devtools-cli-1-e06dc5.html) | pass | none | 56 | 168,630 | $0.115 | 0 | 0 |
| [repo-settings-puppeteer-mcp-1-385554](traces/repo-settings-puppeteer-mcp-1-385554.html) | pass | none | 64 | 184,391 | $0.131 | 0 | 0 |
| [repo-settings-playwright-mcp-1-984b4f](traces/repo-settings-playwright-mcp-1-984b4f.html) | pass | none | 20 | 126,930 | $0.144 | 0 | 0 |
| [repo-settings-chrome-devtools-cli-1-b87e54](traces/repo-settings-chrome-devtools-cli-1-b87e54.html) | pass | none | 35 | 129,501 | $0.098 | 1 | 0 |
| [config-pull-request-puppeteer-mcp-1-a092bb](traces/config-pull-request-puppeteer-mcp-1-a092bb.html) | pass | none | 461 | 416,433 | $0.247 | 0 | 0 |
| [config-pull-request-playwright-mcp-1-f2fce5](traces/config-pull-request-playwright-mcp-1-f2fce5.html) | pass | none | 35 | 251,074 | $0.179 | 0 | 0 |
| [config-pull-request-chrome-devtools-cli-1-946e64](traces/config-pull-request-chrome-devtools-cli-1-946e64.html) | pass | none | 58 | 188,383 | $0.120 | 0 | 0 |
| [embedded-booking-puppeteer-mcp-1-584e40](traces/embedded-booking-puppeteer-mcp-1-584e40.html) | pass | none | 69 | 327,797 | $0.164 | 0 | 0 |
| [embedded-booking-playwright-mcp-1-4d58a5](traces/embedded-booking-playwright-mcp-1-4d58a5.html) | pass | none | 37 | 152,467 | $0.119 | 0 | 0 |
| [embedded-booking-chrome-devtools-cli-1-a31437](traces/embedded-booking-chrome-devtools-cli-1-a31437.html) | pass | none | 57 | 168,706 | $0.111 | 0 | 0 |
| [pypi-newest-release-puppeteer-mcp-1-2f4753](traces/pypi-newest-release-puppeteer-mcp-1-2f4753.html) | pass | none | 24 | 58,226 | $0.045 | 0 | 0 |
| [pypi-newest-release-playwright-mcp-1-1697aa](traces/pypi-newest-release-playwright-mcp-1-1697aa.html) | pass | none | 26 | 57,284 | $0.066 | 0 | 0 |
| [pypi-newest-release-chrome-devtools-cli-1-157e82](traces/pypi-newest-release-chrome-devtools-cli-1-157e82.html) | pass | none | 24 | 43,369 | $0.036 | 0 | 0 |
| [wikipedia-history-puppeteer-mcp-1-038c4d](traces/wikipedia-history-puppeteer-mcp-1-038c4d.html) | pass | none | 9 | 27,662 | $0.030 | 0 | 0 |
| [wikipedia-history-playwright-mcp-1-297430](traces/wikipedia-history-playwright-mcp-1-297430.html) | pass | none | 10 | 29,132 | $0.032 | 0 | 0 |
| [wikipedia-history-chrome-devtools-cli-1-c29314](traces/wikipedia-history-chrome-devtools-cli-1-c29314.html) | pass | none | 12 | 42,336 | $0.029 | 0 | 0 |
| [triage-issue-playwright-mcp-2-15e3fa](traces/triage-issue-playwright-mcp-2-15e3fa.html) | pass | none | 36 | 256,190 | $0.176 | 0 | 0 |
| [triage-issue-chrome-devtools-cli-2-56c400](traces/triage-issue-chrome-devtools-cli-2-56c400.html) | pass | none | 63 | 248,567 | $0.118 | 0 | 0 |
| [triage-issue-puppeteer-mcp-2-615c8e](traces/triage-issue-puppeteer-mcp-2-615c8e.html) | pass | none | 43 | 221,030 | $0.164 | 0 | 0 |
| [triage-quiet-fault-playwright-mcp-2-03c880](traces/triage-quiet-fault-playwright-mcp-2-03c880.html) | pass | none | 72 | 823,964 | $0.359 | 0 | 0 |
| [triage-quiet-fault-chrome-devtools-cli-2-edd791](traces/triage-quiet-fault-chrome-devtools-cli-2-edd791.html) | pass | none | 133 | 700,897 | $0.235 | 1 | 0 |
| [triage-quiet-fault-puppeteer-mcp-2-959fd7](traces/triage-quiet-fault-puppeteer-mcp-2-959fd7.html) | pass | none | 85 | 681,099 | $0.356 | 0 | 0 |
| [bulk-milestone-playwright-mcp-2-4104f7](traces/bulk-milestone-playwright-mcp-2-4104f7.html) | pass | none | 29 | 271,974 | $0.230 | 0 | 0 |
| [bulk-milestone-chrome-devtools-cli-2-31a800](traces/bulk-milestone-chrome-devtools-cli-2-31a800.html) | pass | none | 45 | 155,965 | $0.107 | 0 | 0 |
| [bulk-milestone-puppeteer-mcp-2-f0f3e7](traces/bulk-milestone-puppeteer-mcp-2-f0f3e7.html) | pass | none | 35 | 191,559 | $0.141 | 0 | 0 |
| [repo-settings-playwright-mcp-2-d64bcc](traces/repo-settings-playwright-mcp-2-d64bcc.html) | pass | none | 22 | 124,207 | $0.141 | 0 | 0 |
| [repo-settings-chrome-devtools-cli-2-615dcf](traces/repo-settings-chrome-devtools-cli-2-615dcf.html) | pass | none | 34 | 119,664 | $0.087 | 0 | 0 |
| [repo-settings-puppeteer-mcp-2-8fff45](traces/repo-settings-puppeteer-mcp-2-8fff45.html) | pass | none | 105 | 152,351 | $0.106 | 0 | 0 |
| [config-pull-request-playwright-mcp-2-cf509a](traces/config-pull-request-playwright-mcp-2-cf509a.html) | pass | none | 34 | 294,889 | $0.231 | 0 | 0 |
| [config-pull-request-chrome-devtools-cli-2-bbf0b0](traces/config-pull-request-chrome-devtools-cli-2-bbf0b0.html) | pass | none | 58 | 218,953 | $0.130 | 0 | 0 |
| [config-pull-request-puppeteer-mcp-2-aa6385](traces/config-pull-request-puppeteer-mcp-2-aa6385.html) | pass | none | 263 | 347,239 | $0.211 | 0 | 0 |
| [embedded-booking-playwright-mcp-2-478d78](traces/embedded-booking-playwright-mcp-2-478d78.html) | pass | none | 31 | 166,541 | $0.117 | 0 | 0 |
| [embedded-booking-chrome-devtools-cli-2-1e03b1](traces/embedded-booking-chrome-devtools-cli-2-1e03b1.html) | pass | none | 64 | 192,633 | $0.122 | 0 | 0 |
| [embedded-booking-puppeteer-mcp-2-b7215f](traces/embedded-booking-puppeteer-mcp-2-b7215f.html) | pass | none | 71 | 306,631 | $0.150 | 0 | 0 |
| [pypi-newest-release-playwright-mcp-2-a819f5](traces/pypi-newest-release-playwright-mcp-2-a819f5.html) | pass | none | 30 | 87,231 | $0.070 | 0 | 0 |
| [pypi-newest-release-chrome-devtools-cli-2-ab951d](traces/pypi-newest-release-chrome-devtools-cli-2-ab951d.html) | pass | none | 25 | 43,262 | $0.036 | 0 | 0 |
| [pypi-newest-release-puppeteer-mcp-2-5b4f12](traces/pypi-newest-release-puppeteer-mcp-2-5b4f12.html) | pass | none | 20 | 50,190 | $0.045 | 0 | 0 |
| [wikipedia-history-playwright-mcp-2-4b3e69](traces/wikipedia-history-playwright-mcp-2-4b3e69.html) | pass | none | 11 | 38,103 | $0.032 | 0 | 0 |
| [wikipedia-history-chrome-devtools-cli-2-6ab087](traces/wikipedia-history-chrome-devtools-cli-2-6ab087.html) | pass | none | 14 | 56,730 | $0.038 | 0 | 0 |
| [wikipedia-history-puppeteer-mcp-2-42cb10](traces/wikipedia-history-puppeteer-mcp-2-42cb10.html) | pass | none | 9 | 27,996 | $0.031 | 0 | 0 |
| [triage-issue-chrome-devtools-cli-3-6ef063](traces/triage-issue-chrome-devtools-cli-3-6ef063.html) | pass | none | 52 | 188,791 | $0.108 | 0 | 0 |
| [triage-issue-puppeteer-mcp-3-af9dee](traces/triage-issue-puppeteer-mcp-3-af9dee.html) | pass | none | 44 | 334,288 | $0.177 | 0 | 0 |
| [triage-issue-playwright-mcp-3-893516](traces/triage-issue-playwright-mcp-3-893516.html) | pass | none | 37 | 380,289 | $0.211 | 0 | 0 |
| [triage-quiet-fault-chrome-devtools-cli-3-e79918](traces/triage-quiet-fault-chrome-devtools-cli-3-e79918.html) | pass | none | 298 | 866,840 | $0.294 | 1 | 0 |
| [triage-quiet-fault-puppeteer-mcp-3-8f8ac5](traces/triage-quiet-fault-puppeteer-mcp-3-8f8ac5.html) | pass | none | 99 | 771,667 | $0.377 | 0 | 0 |
| [triage-quiet-fault-playwright-mcp-3-315f17](traces/triage-quiet-fault-playwright-mcp-3-315f17.html) | pass | none | 79 | 920,902 | $0.361 | 0 | 0 |
| [bulk-milestone-chrome-devtools-cli-3-7a0c87](traces/bulk-milestone-chrome-devtools-cli-3-7a0c87.html) | pass | none | 47 | 206,041 | $0.124 | 1 | 0 |
| [bulk-milestone-puppeteer-mcp-3-4c16f5](traces/bulk-milestone-puppeteer-mcp-3-4c16f5.html) | pass | none | 74 | 343,918 | $0.196 | 0 | 0 |
| [bulk-milestone-playwright-mcp-3-f25bf9](traces/bulk-milestone-playwright-mcp-3-f25bf9.html) | pass | none | 27 | 236,025 | $0.223 | 0 | 0 |
| [repo-settings-chrome-devtools-cli-3-1ba006](traces/repo-settings-chrome-devtools-cli-3-1ba006.html) | pass | none | 30 | 102,396 | $0.094 | 0 | 0 |
| [repo-settings-puppeteer-mcp-3-81dbd1](traces/repo-settings-puppeteer-mcp-3-81dbd1.html) | pass | none | 23 | 85,807 | $0.078 | 0 | 0 |
| [repo-settings-playwright-mcp-3-5ead2c](traces/repo-settings-playwright-mcp-3-5ead2c.html) | pass | none | 20 | 126,090 | $0.142 | 0 | 0 |
| [config-pull-request-chrome-devtools-cli-3-6d03ff](traces/config-pull-request-chrome-devtools-cli-3-6d03ff.html) | pass | none | 57 | 188,233 | $0.119 | 0 | 0 |
| [config-pull-request-puppeteer-mcp-3-65cb9a](traces/config-pull-request-puppeteer-mcp-3-65cb9a.html) | pass | none | 446 | 394,394 | $0.229 | 0 | 0 |
| [config-pull-request-playwright-mcp-3-6cdb46](traces/config-pull-request-playwright-mcp-3-6cdb46.html) | pass | none | 30 | 207,922 | $0.162 | 0 | 0 |
| [embedded-booking-chrome-devtools-cli-3-cd959f](traces/embedded-booking-chrome-devtools-cli-3-cd959f.html) | pass | none | 54 | 155,352 | $0.108 | 0 | 0 |
| [embedded-booking-puppeteer-mcp-3-cef236](traces/embedded-booking-puppeteer-mcp-3-cef236.html) | pass | none | 73 | 298,258 | $0.157 | 0 | 0 |
| [embedded-booking-playwright-mcp-3-e4ba76](traces/embedded-booking-playwright-mcp-3-e4ba76.html) | pass | none | 27 | 147,666 | $0.109 | 0 | 0 |
| [pypi-newest-release-chrome-devtools-cli-3-091866](traces/pypi-newest-release-chrome-devtools-cli-3-091866.html) | pass | none | 43 | 54,999 | $0.040 | 0 | 0 |
| [pypi-newest-release-puppeteer-mcp-3-fb5bbb](traces/pypi-newest-release-puppeteer-mcp-3-fb5bbb.html) | pass | none | 24 | 49,711 | $0.043 | 0 | 0 |
| [pypi-newest-release-playwright-mcp-3-95afd1](traces/pypi-newest-release-playwright-mcp-3-95afd1.html) | pass | none | 18 | 59,387 | $0.063 | 0 | 0 |
| [wikipedia-history-chrome-devtools-cli-3-bafe17](traces/wikipedia-history-chrome-devtools-cli-3-bafe17.html) | pass | none | 12 | 42,611 | $0.030 | 0 | 0 |
| [wikipedia-history-puppeteer-mcp-3-861308](traces/wikipedia-history-puppeteer-mcp-3-861308.html) | pass | none | 10 | 27,894 | $0.031 | 0 | 0 |
| [wikipedia-history-playwright-mcp-3-f0e910](traces/wikipedia-history-playwright-mcp-3-f0e910.html) | pass | none | 9 | 29,454 | $0.034 | 0 | 0 |
| [triage-issue-puppeteer-mcp-4-bf7bbc](traces/triage-issue-puppeteer-mcp-4-bf7bbc.html) | pass | none | 41 | 271,314 | $0.152 | 0 | 0 |
| [triage-issue-playwright-mcp-4-90925e](traces/triage-issue-playwright-mcp-4-90925e.html) | pass | none | 33 | 328,045 | $0.215 | 0 | 0 |
| [triage-issue-chrome-devtools-cli-4-eb7347](traces/triage-issue-chrome-devtools-cli-4-eb7347.html) | pass | none | 64 | 259,138 | $0.133 | 0 | 0 |
| [triage-quiet-fault-puppeteer-mcp-4-193785](traces/triage-quiet-fault-puppeteer-mcp-4-193785.html) | pass | none | 91 | 574,126 | $0.307 | 0 | 0 |
| [triage-quiet-fault-playwright-mcp-4-f4e743](traces/triage-quiet-fault-playwright-mcp-4-f4e743.html) | pass | none | 44 | 359,362 | $0.234 | 0 | 0 |
| [triage-quiet-fault-chrome-devtools-cli-4-08d568](traces/triage-quiet-fault-chrome-devtools-cli-4-08d568.html) | pass | none | 121 | 664,027 | $0.240 | 1 | 0 |
| [bulk-milestone-puppeteer-mcp-4-b40236](traces/bulk-milestone-puppeteer-mcp-4-b40236.html) | pass | none | 32 | 183,743 | $0.129 | 0 | 0 |
| [bulk-milestone-playwright-mcp-4-39131a](traces/bulk-milestone-playwright-mcp-4-39131a.html) | pass | none | 27 | 246,025 | $0.169 | 0 | 0 |
| [bulk-milestone-chrome-devtools-cli-4-c457f2](traces/bulk-milestone-chrome-devtools-cli-4-c457f2.html) | pass | none | 48 | 180,472 | $0.126 | 0 | 0 |
| [repo-settings-puppeteer-mcp-4-9ca488](traces/repo-settings-puppeteer-mcp-4-9ca488.html) | pass | none | 23 | 83,432 | $0.076 | 0 | 0 |
| [repo-settings-playwright-mcp-4-59ab92](traces/repo-settings-playwright-mcp-4-59ab92.html) | pass | none | 19 | 116,325 | $0.130 | 0 | 0 |
| [repo-settings-chrome-devtools-cli-4-562474](traces/repo-settings-chrome-devtools-cli-4-562474.html) | pass | none | 29 | 108,500 | $0.083 | 0 | 0 |
| [config-pull-request-puppeteer-mcp-4-abbd88](traces/config-pull-request-puppeteer-mcp-4-abbd88.html) | timeout | onePullRequest, title, branches, fileCorrect | 480 | 125,371 | $0.110 | 0 | 0 |
| [config-pull-request-playwright-mcp-4-95d347](traces/config-pull-request-playwright-mcp-4-95d347.html) | pass | none | 32 | 312,195 | $0.205 | 0 | 0 |
| [config-pull-request-chrome-devtools-cli-4-9e559f](traces/config-pull-request-chrome-devtools-cli-4-9e559f.html) | pass | none | 51 | 168,510 | $0.108 | 0 | 0 |
| [embedded-booking-puppeteer-mcp-4-f6d5f7](traces/embedded-booking-puppeteer-mcp-4-f6d5f7.html) | pass | none | 104 | 378,388 | $0.182 | 0 | 0 |
| [embedded-booking-playwright-mcp-4-f7aeb6](traces/embedded-booking-playwright-mcp-4-f7aeb6.html) | pass | none | 44 | 173,749 | $0.130 | 0 | 0 |
| [embedded-booking-chrome-devtools-cli-4-880425](traces/embedded-booking-chrome-devtools-cli-4-880425.html) | pass | none | 54 | 171,248 | $0.114 | 0 | 0 |
| [pypi-newest-release-puppeteer-mcp-4-7334f2](traces/pypi-newest-release-puppeteer-mcp-4-7334f2.html) | pass | none | 30 | 41,799 | $0.050 | 0 | 0 |
| [pypi-newest-release-playwright-mcp-4-fb7926](traces/pypi-newest-release-playwright-mcp-4-fb7926.html) | pass | none | 27 | 58,321 | $0.063 | 0 | 0 |
| [pypi-newest-release-chrome-devtools-cli-4-dd55a2](traces/pypi-newest-release-chrome-devtools-cli-4-dd55a2.html) | pass | none | 23 | 50,841 | $0.064 | 0 | 0 |
| [wikipedia-history-puppeteer-mcp-4-41c8c6](traces/wikipedia-history-puppeteer-mcp-4-41c8c6.html) | pass | none | 11 | 27,494 | $0.030 | 0 | 0 |
| [wikipedia-history-playwright-mcp-4-9fe217](traces/wikipedia-history-playwright-mcp-4-9fe217.html) | pass | none | 10 | 38,425 | $0.033 | 0 | 0 |
| [wikipedia-history-chrome-devtools-cli-4-ba0aca](traces/wikipedia-history-chrome-devtools-cli-4-ba0aca.html) | pass | none | 12 | 42,395 | $0.029 | 0 | 0 |
| [triage-issue-playwright-mcp-5-8e3a23](traces/triage-issue-playwright-mcp-5-8e3a23.html) | pass | none | 36 | 411,965 | $0.238 | 0 | 0 |
| [triage-issue-chrome-devtools-cli-5-aa8ee8](traces/triage-issue-chrome-devtools-cli-5-aa8ee8.html) | pass | none | 59 | 217,693 | $0.115 | 0 | 0 |
| [triage-issue-puppeteer-mcp-5-8fbd77](traces/triage-issue-puppeteer-mcp-5-8fbd77.html) | pass | none | 53 | 400,838 | $0.217 | 0 | 0 |
| [triage-quiet-fault-playwright-mcp-5-f7288d](traces/triage-quiet-fault-playwright-mcp-5-f7288d.html) | pass | none | 34 | 299,755 | $0.194 | 0 | 0 |
| [triage-quiet-fault-chrome-devtools-cli-5-81e1d3](traces/triage-quiet-fault-chrome-devtools-cli-5-81e1d3.html) | pass | none | 117 | 508,591 | $0.237 | 1 | 0 |
| [triage-quiet-fault-puppeteer-mcp-5-aa7d43](traces/triage-quiet-fault-puppeteer-mcp-5-aa7d43.html) | pass | none | 66 | 429,929 | $0.269 | 0 | 0 |
| [bulk-milestone-playwright-mcp-5-ee9fa2](traces/bulk-milestone-playwright-mcp-5-ee9fa2.html) | pass | none | 29 | 257,496 | $0.196 | 0 | 0 |
| [bulk-milestone-chrome-devtools-cli-5-6929d6](traces/bulk-milestone-chrome-devtools-cli-5-6929d6.html) | pass | none | 48 | 186,043 | $0.126 | 0 | 0 |
| [bulk-milestone-puppeteer-mcp-5-7f2b8f](traces/bulk-milestone-puppeteer-mcp-5-7f2b8f.html) | pass | none | 26 | 150,119 | $0.127 | 0 | 0 |
| [repo-settings-playwright-mcp-5-82a536](traces/repo-settings-playwright-mcp-5-82a536.html) | pass | none | 18 | 118,359 | $0.120 | 0 | 0 |
| [repo-settings-chrome-devtools-cli-5-10aadb](traces/repo-settings-chrome-devtools-cli-5-10aadb.html) | pass | none | 27 | 107,606 | $0.082 | 0 | 0 |
| [repo-settings-puppeteer-mcp-5-75f7f2](traces/repo-settings-puppeteer-mcp-5-75f7f2.html) | pass | none | 24 | 93,684 | $0.085 | 0 | 0 |
| [config-pull-request-playwright-mcp-5-a14585](traces/config-pull-request-playwright-mcp-5-a14585.html) | pass | none | 30 | 214,208 | $0.160 | 0 | 0 |
| [config-pull-request-chrome-devtools-cli-5-b3c4bc](traces/config-pull-request-chrome-devtools-cli-5-b3c4bc.html) | pass | none | 58 | 245,863 | $0.139 | 0 | 0 |
| [config-pull-request-puppeteer-mcp-5-c16226](traces/config-pull-request-puppeteer-mcp-5-c16226.html) | timeout | onePullRequest, title, branches, fileCorrect | 480 | 73,364 | $0.083 | 0 | 0 |
| [embedded-booking-playwright-mcp-5-29d6b8](traces/embedded-booking-playwright-mcp-5-29d6b8.html) | pass | none | 27 | 148,614 | $0.110 | 0 | 0 |
| [embedded-booking-chrome-devtools-cli-5-8bb07b](traces/embedded-booking-chrome-devtools-cli-5-8bb07b.html) | pass | none | 58 | 185,473 | $0.117 | 0 | 0 |
| [embedded-booking-puppeteer-mcp-5-e414c8](traces/embedded-booking-puppeteer-mcp-5-e414c8.html) | pass | none | 80 | 290,342 | $0.149 | 0 | 0 |
| [pypi-newest-release-playwright-mcp-5-83511e](traces/pypi-newest-release-playwright-mcp-5-83511e.html) | pass | none | 48 | 56,868 | $0.061 | 0 | 0 |
| [pypi-newest-release-chrome-devtools-cli-5-9a2574](traces/pypi-newest-release-chrome-devtools-cli-5-9a2574.html) | pass | none | 20 | 43,624 | $0.038 | 0 | 0 |
| [pypi-newest-release-puppeteer-mcp-5-b3ab6b](traces/pypi-newest-release-puppeteer-mcp-5-b3ab6b.html) | pass | none | 19 | 49,904 | $0.044 | 0 | 0 |
| [wikipedia-history-playwright-mcp-5-90c1eb](traces/wikipedia-history-playwright-mcp-5-90c1eb.html) | pass | none | 11 | 38,425 | $0.033 | 0 | 0 |
| [wikipedia-history-chrome-devtools-cli-5-15ee9f](traces/wikipedia-history-chrome-devtools-cli-5-15ee9f.html) | pass | none | 13 | 57,753 | $0.041 | 0 | 0 |
| [wikipedia-history-puppeteer-mcp-5-8a4202](traces/wikipedia-history-puppeteer-mcp-5-8a4202.html) | pass | none | 12 | 45,321 | $0.030 | 0 | 0 |
| [noop-playwright-mcp-1-72215e](traces/noop-playwright-mcp-1-72215e.html) | pass | none | 2 | 8,270 | $0.016 | 0 | 0 |
| [noop-agent-browser-1-09e580](traces/noop-agent-browser-1-09e580.html) | pass | none | 3 | 9,563 | $0.015 | 0 | 0 |
| [noop-chrome-devtools-mcp-1-302c7c](traces/noop-chrome-devtools-mcp-1-302c7c.html) | pass | none | 3 | 8,684 | $0.017 | 0 | 0 |
| [noop-chrome-devtools-cli-1-6371f4](traces/noop-chrome-devtools-cli-1-6371f4.html) | pass | none | 2 | 9,298 | $0.014 | 0 | 0 |
| [noop-browser-use-1-248f16](traces/noop-browser-use-1-248f16.html) | pass | none | 2 | 9,334 | $0.014 | 0 | 0 |
| [noop-selenium-mcp-1-7230bb](traces/noop-selenium-mcp-1-7230bb.html) | pass | none | 3 | 8,232 | $0.015 | 0 | 0 |
| [noop-wdio-mcp-1-666849](traces/noop-wdio-mcp-1-666849.html) | pass | none | 4 | 9,846 | $0.022 | 0 | 0 |
| [noop-puppeteer-mcp-1-f31433](traces/noop-puppeteer-mcp-1-f31433.html) | pass | none | 2 | 8,045 | $0.015 | 0 | 0 |
| [noop-vibium-1-076fc7](traces/noop-vibium-1-076fc7.html) | pass | none | 2 | 9,317 | $0.014 | 0 | 0 |
| [noop-kimi-webbridge-1-1f3da5](traces/noop-kimi-webbridge-1-1f3da5.html) | pass | none | 2 | 9,318 | $0.014 | 0 | 0 |
| [noop-playwright-cli-1-e1444f](traces/noop-playwright-cli-1-e1444f.html) | pass | none | 2 | 9,270 | $0.014 | 0 | 0 |
| [noop-agent-browser-2-0e38e1](traces/noop-agent-browser-2-0e38e1.html) | pass | none | 2 | 9,564 | $0.015 | 0 | 0 |
| [noop-chrome-devtools-mcp-2-02dbf5](traces/noop-chrome-devtools-mcp-2-02dbf5.html) | pass | none | 2 | 8,685 | $0.017 | 0 | 0 |
| [noop-chrome-devtools-cli-2-26e2f2](traces/noop-chrome-devtools-cli-2-26e2f2.html) | pass | none | 3 | 9,298 | $0.014 | 0 | 0 |
| [noop-browser-use-2-bfb53f](traces/noop-browser-use-2-bfb53f.html) | pass | none | 2 | 9,334 | $0.014 | 0 | 0 |
| [noop-selenium-mcp-2-332dbc](traces/noop-selenium-mcp-2-332dbc.html) | pass | none | 3 | 8,233 | $0.015 | 0 | 0 |
| [noop-wdio-mcp-2-dcb0df](traces/noop-wdio-mcp-2-dcb0df.html) | pass | none | 4 | 9,846 | $0.022 | 0 | 0 |
| [noop-puppeteer-mcp-2-e2b247](traces/noop-puppeteer-mcp-2-e2b247.html) | pass | none | 3 | 8,046 | $0.015 | 0 | 0 |
| [noop-vibium-2-3dc823](traces/noop-vibium-2-3dc823.html) | pass | none | 3 | 9,317 | $0.014 | 0 | 0 |
| [noop-kimi-webbridge-2-ce68b0](traces/noop-kimi-webbridge-2-ce68b0.html) | pass | none | 3 | 9,318 | $0.014 | 0 | 0 |
| [noop-playwright-cli-2-dc4379](traces/noop-playwright-cli-2-dc4379.html) | pass | none | 3 | 9,270 | $0.014 | 0 | 0 |
| [noop-playwright-mcp-2-193c8e](traces/noop-playwright-mcp-2-193c8e.html) | pass | none | 2 | 8,270 | $0.016 | 0 | 0 |
| [noop-chrome-devtools-mcp-3-4b4dcf](traces/noop-chrome-devtools-mcp-3-4b4dcf.html) | pass | none | 3 | 8,685 | $0.017 | 0 | 0 |
| [noop-chrome-devtools-cli-3-6f4759](traces/noop-chrome-devtools-cli-3-6f4759.html) | pass | none | 2 | 9,298 | $0.014 | 0 | 0 |
| [noop-browser-use-3-f3216a](traces/noop-browser-use-3-f3216a.html) | pass | none | 3 | 9,332 | $0.014 | 0 | 0 |
| [noop-selenium-mcp-3-f694e5](traces/noop-selenium-mcp-3-f694e5.html) | pass | none | 3 | 8,232 | $0.015 | 0 | 0 |
| [noop-wdio-mcp-3-0eaaea](traces/noop-wdio-mcp-3-0eaaea.html) | pass | none | 4 | 9,845 | $0.022 | 0 | 0 |
| [noop-puppeteer-mcp-3-dba9b5](traces/noop-puppeteer-mcp-3-dba9b5.html) | pass | none | 3 | 8,046 | $0.015 | 0 | 0 |
| [noop-vibium-3-587ff0](traces/noop-vibium-3-587ff0.html) | pass | none | 3 | 9,317 | $0.014 | 0 | 0 |
| [noop-kimi-webbridge-3-94ec3f](traces/noop-kimi-webbridge-3-94ec3f.html) | pass | none | 3 | 9,318 | $0.014 | 0 | 0 |
| [noop-playwright-cli-3-95f161](traces/noop-playwright-cli-3-95f161.html) | pass | none | 2 | 9,269 | $0.014 | 0 | 0 |
| [noop-playwright-mcp-3-01e930](traces/noop-playwright-mcp-3-01e930.html) | pass | none | 3 | 8,271 | $0.016 | 0 | 0 |
| [noop-agent-browser-3-d5c14e](traces/noop-agent-browser-3-d5c14e.html) | pass | none | 3 | 9,563 | $0.015 | 0 | 0 |

Values are medians unless they are counts or marked as a mean. Input tokens add up every model request, including tokens read from cache. Cost is what the harness reports at list price. A possible bypass is a tool call that looks like it fetched data directly; check its transcript.
