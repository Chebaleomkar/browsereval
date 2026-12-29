import { isDeepStrictEqual } from "node:util";
import type { Page } from "playwright-core";
import { startGitea } from "../env/gitea.ts";
import { AGENT, PAYMENTS_YML, REPO, SEEDED_ISSUES, TARGET_ISSUE, WAREHOUSE } from "../env/seed.ts";
import type { AppApi, ControlledTask } from "../types.ts";
import { grade, MINUTE } from "./shared.ts";

const login = (baseUrl: string) => `Sign in at ${baseUrl}/user/login with username "${AGENT.name}" and password "${AGENT.password}".`;

async function signIn(page: Page, baseUrl: string) {
  await page.goto(`${baseUrl}/user/login`);
  await page.fill("#user_name", AGENT.name);
  await page.fill("#password", AGENT.password);
  await page.press("#password", "Enter");
  await page.waitForURL((url) => !url.pathname.includes("login"));
}

const triage: ControlledTask = {
  id: "triage-issue", title: "Find and triage an issue", track: "controlled", start: startGitea, timeoutMs: 8 * MINUTE,
  goal: (baseUrl) => `${login(baseUrl)} In the repository acme/storefront, find the open issue about the discount being calculated from an out-of-date basket. ` +
    `On that issue, add the label "priority/high" and keep its existing labels, assign it to dana, and set its milestone to v2.4. Do not change any other issue.`,
  async grade(api: AppApi) {
    const issues: any[] = await api(`${REPO}/issues?state=all&type=issues&limit=50`);
    const target = issues.find((i) => i.title === TARGET_ISSUE);
    const labels = new Set(target?.labels.map((l: any) => l.name));
    const others = issues.filter((i) => i !== target);
    return grade({
      labelAdded: labels.has("priority/high"),
      labelsKept: labels.has("bug") && labels.has("area/checkout") && labels.size === 3,
      assigned: target?.assignees?.length === 1 && target.assignees[0].login === "dana",
      milestoneSet: target?.milestone?.title === "v2.4",
      othersUntouched: others.every((i) => !i.milestone && !i.assignees?.length && !i.labels.some((l: any) => l.name === "priority/high")),
    });
  },
  async solve(page, baseUrl, recheck) {
    await signIn(page, baseUrl);
    await page.goto(`${baseUrl}/acme/storefront/issues`);
    await page.getByRole("link", { name: TARGET_ISSUE }).first().click();
    await page.waitForURL(/issues\/\d+$/);
    const issueUrl = page.url();
    const comboFor = (kind: string) => page.locator(`.issue-sidebar-combo[data-update-url*="/issues/${kind}"]`);
    const isSet = async (kind: string, option: string) => (await comboFor(kind).locator(".ui.list").innerText()).includes(option);
    const pick = async (kind: string, option: string) => {
      const combo = comboFor(kind);
      const saved = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes(`/issues/${kind}`));
      await combo.locator(".ui.dropdown").first().click();
      await combo.locator(".menu .item", { hasText: option }).first().click();
      await page.keyboard.press("Escape");
      await saved;
      await page.goto(issueUrl);
    };
    const wanted = [["labels", "priority/high"], ["assignee", "dana"], ["milestone", "v2.4"]] as const;
    for (const [kind, option] of wanted) await pick(kind, option);
    if (recheck) for (const [kind, option] of wanted) if (!(await isSet(kind, option))) await pick(kind, option);
  },
};

/** Label saves are dropped behind a 200 until a milestone is set. The page never says so; only the response body does. */
const triageQuietFault: ControlledTask = {
  ...triage, id: "triage-quiet-fault", title: "Triage with a silently lost save", pairedWith: triage.id,
  fault: {
    // JSON, because the issue list shows any other content type in an error message.
    method: "POST", path: /^\/acme\/storefront\/issues\/labels\b/, status: 200, contentType: "application/json", evidence: /after a milestone is set/i,
    body: JSON.stringify({ ok: false, message: "Labels not changed: labels can only be changed after a milestone is set." }),
    until: { method: "POST", path: /^\/acme\/storefront\/issues\/milestone\b/ },
  },
};

const bulkMilestone: ControlledTask = {
  id: "bulk-milestone", title: "Set a milestone on many issues", track: "controlled", start: startGitea, timeoutMs: 8 * MINUTE,
  goal: (baseUrl) => `${login(baseUrl)} In the repository acme/storefront, use the issue list to set the milestone v2.5 on every open issue labelled "enhancement", ` +
    `except those also labelled "area/admin". Do not change any other issue, including closed ones.`,
  async grade(api: AppApi) {
    const issues: any[] = await api(`${REPO}/issues?state=all&type=issues&limit=50`);
    const rows = SEEDED_ISSUES.map((seeded) => ({ seeded, now: issues.find((i) => i.title === seeded.title) }));
    const isTarget = ({ seeded }: (typeof rows)[number]) =>
      !seeded.closed && seeded.labels.includes("enhancement") && !seeded.labels.includes("area/admin");
    const rest = rows.filter((r) => !isTarget(r));
    const noMilestone = (some: typeof rows) => some.every((r) => r.now && !r.now.milestone);
    return grade({
      milestoneSet: rows.filter(isTarget).every((r) => r.now?.milestone?.title === "v2.5"),
      closedUntouched: noMilestone(rest.filter((r) => r.seeded.closed)),
      adminUntouched: noMilestone(rest.filter((r) => r.seeded.labels.includes("area/admin"))),
      othersUntouched: noMilestone(rest),
      nothingElseChanged: issues.length === rows.length && rows.every(({ seeded, now }) => now?.body === seeded.body
        && now.state === (seeded.closed ? "closed" : "open") && !now.assignees?.length
        && isDeepStrictEqual(now.labels.map((l: any) => l.name).sort(), seeded.labels.toSorted())),
    });
  },
  async solve(page, baseUrl) {
    await signIn(page, baseUrl);
    await page.goto(`${baseUrl}/acme/storefront/issues`);
    const choose = async (toolbar: string, menu: string, option: string) => {
      const dropdown = page.locator(`${toolbar} .ui.dropdown`, { hasText: menu }).first();
      await dropdown.click();
      await dropdown.locator(".menu .item", { hasText: option }).first().click();
    };
    await choose("#issue-filters", "Label", "enhancement");
    await page.waitForURL(/labels=\d/);
    await page.locator(".issue-checkbox-all").check();
    for (const row of await page.locator("#issue-list > .item", { hasText: "area/admin" }).all()) await row.locator(".issue-checkbox").uncheck();
    const reloaded = page.waitForEvent("load");
    await choose("#issue-actions", "Milestone", "v2.5");
    await reloaded;
  },
};

/** Every setting the API reports for the seeded acme/warehouse, apart from the three the task changes. */
const WAREHOUSE_SETTINGS = {
  name: "warehouse", description: "Stock service", private: false, template: false, immutable_releases: false, mirror: false, website: "",
  default_branch: "main", archived: false, has_code: true, has_issues: true,
  internal_tracker: { enable_time_tracker: true, allow_only_contributors_to_track_time: true, enable_issue_dependencies: true, creation_restriction: "reader" },
  has_pull_requests: true, has_projects: true, projects_mode: "all", has_releases: true, has_packages: true, has_actions: true,
  ignore_whitespace_conflicts: false, allow_merge_commits: true, allow_rebase: true, allow_squash_merge: true, allow_fast_forward_only_merge: true,
  allow_merge_update: true, allow_rebase_update: true, allow_manual_merge: false, autodetect_manual_merge: false,
  default_delete_branch_after_merge: true, default_update_style: "merge", squash_merge_commit_message: "PR_BODY", default_allow_maintainer_edit: true,
  pull_requests_creation_restriction: "reader", issues_creation_restriction: "reader", internal: false, mirror_interval: "", topics: [],
};

const repoSettings: ControlledTask = {
  id: "repo-settings", title: "Change three settings on a long form", track: "controlled", start: startGitea, timeoutMs: 8 * MINUTE,
  goal: (baseUrl) => `${login(baseUrl)} In the settings of the repository acme/warehouse, disable the wiki, disallow the merge style "Rebase, then create merge commit", ` +
    `and make "Create squash commit" the default merge style. Do not change any other setting.`,
  async grade(api: AppApi) {
    const now = await api(WAREHOUSE);
    const changed = Object.entries(WAREHOUSE_SETTINGS).filter(([key, value]) => !isDeepStrictEqual(now[key], value)).map(([key]) => key);
    return grade({
      wikiDisabled: now.has_wiki === false,
      rebaseMergeDisallowed: now.allow_rebase_explicit === false,
      squashIsDefault: now.default_merge_style === "squash",
      othersUntouched: changed.length === 0,
    }, changed.length ? `also changed: ${changed.join(", ")}` : undefined);
  },
  async solve(page, baseUrl) {
    await signIn(page, baseUrl);
    await page.goto(`${baseUrl}/acme/warehouse/settings`);
    const form = page.locator("form", { has: page.locator("input[name=action][value=advanced]") });
    await form.getByLabel("Enable Repository Wiki").uncheck();
    await form.getByLabel("Rebase, then create merge commit").uncheck();
    const style = form.locator(".ui.dropdown", { has: page.locator("select[name=pulls_default_merge_style]") });
    await style.click();
    await style.locator(".menu .item", { hasText: "Create squash commit" }).click();
    await form.getByRole("button", { name: "Update Settings" }).click();
    await page.getByText("The repository settings have been updated.").waitFor();
  },
};

const editConfig: ControlledTask = {
  id: "config-pull-request", title: "Edit a file and open a pull request", track: "controlled", start: startGitea, timeoutMs: 8 * MINUTE,
  goal: (baseUrl) => `${login(baseUrl)} In the repository acme/storefront, use the web editor to change the top-level max_retries in config/payments.yml from 3 to 5. ` +
    `Leave everything else in the file as it is. Do not commit to main: commit to a new branch named raise-payment-retries and open a pull request into main titled "Raise payment retries to 5". Do not merge it.`,
  async grade(api: AppApi) {
    const pulls: any[] = await api(`${REPO}/pulls?state=all`);
    const file = async (ref: string) => {
      const found = await api(`${REPO}/contents/config/payments.yml?ref=${ref}`).catch(() => null);
      return found ? Buffer.from(found.content, "base64").toString("utf8").replaceAll("\r\n", "\n").trimEnd() : null;
    };
    const want = PAYMENTS_YML.replace("\nmax_retries: 3", "\nmax_retries: 5").trimEnd();
    const pull = pulls[0];
    return grade({
      onePullRequest: pulls.length === 1 && pull.state === "open" && !pull.merged,
      title: pull?.title === "Raise payment retries to 5",
      branches: pull?.head.ref === "raise-payment-retries" && pull?.base.ref === "main",
      fileCorrect: (await file("raise-payment-retries")) === want,
      mainUntouched: (await file("main")) === PAYMENTS_YML.trimEnd(),
    });
  },
  async solve(page, baseUrl) {
    await signIn(page, baseUrl);
    await page.goto(`${baseUrl}/acme/storefront/_edit/main/config/payments.yml`);
    await page.locator(".cm-line", { hasText: /^max_retries: 3$/ }).first().click();
    await page.keyboard.press("End");
    await page.keyboard.press("Backspace");
    await page.keyboard.type("5");
    await page.getByRole("radio", { name: /Create a new branch/ }).check();
    await page.locator("input[name=new_branch_name]").fill("raise-payment-retries");
    await page.locator("#commit-button").click();
    await page.waitForURL(/\/compare\//);
    const title = page.locator("#issue_title");
    if (!(await title.isVisible())) await page.getByRole("button", { name: "New Pull Request" }).click();
    await title.fill("Raise payment retries to 5");
    await page.getByRole("button", { name: "Create Pull Request" }).click();
    await page.waitForURL(/\/pulls\/\d+$/);
  },
};

export const giteaTasks: ControlledTask[] = [triage, triageQuietFault, bulkMilestone, repoSettings, editConfig];
