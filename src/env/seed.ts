// Any change here changes the dataset: the seed cache is keyed on this file's contents.
export const ADMIN = { name: "ops-admin", password: "ops-admin-Pw-7731" };
export const AGENT = { name: "maya", password: "maya-Pw-4821" };
export const USERS = [AGENT, { name: "dana", password: "dana-Pw-9917" }, { name: "omar", password: "omar-Pw-3306" }];
export const REPO = "/repos/acme/storefront";
export const WAREHOUSE = "/repos/acme/warehouse";
export const PAYMENTS_YML = `# Payment gateway settings
gateway: stripe
currency: EUR
timeout_seconds: 20
max_retries: 3
retry_backoff_seconds: 2
webhook:
  path: /hooks/payments
  max_retries: 3
`;

const LABELS = ["bug", "enhancement", "question", "priority/low", "priority/medium", "priority/high", "area/checkout", "area/search", "area/admin"];
const COLORS = ["#d73a4a", "#0e8a16", "#cc317c", "#c2e0c6", "#fbca04", "#b60205", "#1d76db", "#5319e7", "#006b75"];
const MILESTONES = ["v2.3", "v2.4", "v2.5"];

type Issue = { title: string; body: string; labels: string[]; closed?: true };
export const TARGET_ISSUE = "Order summary shows wrong amount after voucher";
const ISSUES: Issue[] = [
  { title: "Search returns nothing for accented characters", body: "Typing `café` gives zero results. `cafe` works.", labels: ["bug", "area/search"] },
  { title: "Checkout total is wrong", body: "Total was off by one cent on a large basket. Fixed by rounding per line.", labels: ["bug", "area/checkout"], closed: true },
  { title: "Allow stacking two vouchers", body: "Customers ask to combine a seasonal voucher with a loyalty voucher.", labels: ["enhancement", "area/checkout"] },
  { title: "Admin order list is slow", body: "Takes about 9 seconds with 20k orders.", labels: ["bug", "area/admin"] },
  { title: TARGET_ISSUE, body: "Steps: add two items, apply a 10% voucher, go back and remove one item.\n\nThe discount is still calculated from the old basket, so the customer is charged too little.", labels: ["bug", "area/checkout"] },
  { title: "Voucher field label is cut off on mobile", body: "At 320px wide the label reads `Vouch`.", labels: ["bug", "area/checkout"] },
  { title: "How do I export orders to CSV?", body: "I can't find this in the admin panel.", labels: ["question", "area/admin"] },
  { title: "Discount banner overlaps the header", body: "Visible on Safari only.", labels: ["bug"] },
  { title: "Voucher emails go to spam", body: "Reported by three customers using the same mail provider.", labels: ["bug"] },
  { title: "Add keyboard shortcuts to the admin panel", body: "At least for next and previous order.", labels: ["enhancement", "area/admin"] },
  { title: "Let customers reorder a past order", body: "One click from the order history. Shipped in v2.3.", labels: ["enhancement"], closed: true },
];
const FILLER = ["Update footer links", "Product image zoom is blurry", "Add size guide", "Typo on returns page", "Sort by newest is ignored",
  "Remember the last used address", "Filter chips wrap badly", "Show stock per warehouse", "Password reset link expires too soon",
  "Improve empty basket page", "Gift wrap option", "Cookie notice reappears", "Slow image loading on category pages", "Currency switcher loses basket"].map((title): Issue => ({ title, body: "Noted during the weekly review.", labels: ["enhancement"] }));
/** In creation order. The target sits below newer issues so it isn't the first row in the list. */
export const SEEDED_ISSUES: Issue[] = [...FILLER.slice(0, 5), ...ISSUES, ...FILLER.slice(5)];

type Api = (route: string, method?: string, body?: unknown) => Promise<any>;
const base64 = (text: string) => Buffer.from(text).toString("base64");

export async function seed(api: Api) {
  await api("/orgs", "POST", { username: "acme", full_name: "Acme" });
  await api("/orgs/acme/repos", "POST", { name: "storefront", description: "Acme web shop", auto_init: true, default_branch: "main" });
  await api("/orgs/acme/repos", "POST", { name: "warehouse", description: "Stock service", auto_init: true, default_branch: "main" });
  for (const user of USERS) await api(`${REPO}/collaborators/${user.name}`, "PUT", { permission: "write" });
  await api(`${WAREHOUSE}/collaborators/${AGENT.name}`, "PUT", { permission: "admin" });
  const files = {
    "config/payments.yml": PAYMENTS_YML,
    "config/search.yml": "engine: internal\nmax_results: 50\nmax_retries: 3\n",
    "docs/deploy.md": "# Deploying\n\nMerge to `main`, then run the release job.\n",
  };
  for (const [file, content] of Object.entries(files)) {
    await api(`${REPO}/contents/${file}`, "POST", { content: base64(content), message: `Add ${file}`, branch: "main" });
  }
  const labelIds = new Map<string, number>();
  for (const [i, name] of LABELS.entries()) labelIds.set(name, (await api(`${REPO}/labels`, "POST", { name, color: COLORS[i] })).id);
  for (const title of MILESTONES) await api(`${REPO}/milestones`, "POST", { title });
  for (const issue of SEEDED_ISSUES) {
    const { number } = await api(`${REPO}/issues`, "POST", { title: issue.title, body: issue.body, labels: issue.labels.map((l) => labelIds.get(l)) });
    if (issue.closed) await api(`${REPO}/issues/${number}`, "PATCH", { state: "closed" });
  }
}
