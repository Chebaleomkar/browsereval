import type { LiveTask } from "../types.ts";
import { MINUTE } from "./shared.ts";

const getJson = async (url: string): Promise<any> => {
  const response = await fetch(url, { headers: { "user-agent": "BrowseEval/0.1 (benchmark answer check)" } });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
};

const PACKAGES = ["boto3", "ruff", "polars"];
const newestRelease: LiveTask = {
  id: "pypi-newest-release", title: "Compare releases on PyPI", track: "live", timeoutMs: 6 * MINUTE,
  goal: () => `On https://pypi.org, look at the project pages for ${PACKAGES.join(", ")}. Find which of the three published its latest stable version most recently. ` +
    `Give the answer on its own line in the form "ANSWER: <package> <version>".`,
  async truth() {
    const latest = await Promise.all(PACKAGES.map(async (name) => {
      const { info, urls } = await getJson(`https://pypi.org/pypi/${name}/json`);
      return { answer: `${name} ${info.version}`, at: Math.min(...urls.map((u: any) => Date.parse(u.upload_time_iso_8601))) };
    }));
    return [latest.sort((a, b) => b.at - a.at)[0]!.answer];
  },
  matches: (answer, truth) => truth.includes(answer.toLowerCase().replace(/\s+v?/g, " ").replace(/\.$/, "")),
};

const latestRevision: LiveTask = {
  id: "wikipedia-history", title: "Read a Wikipedia page history", track: "live", timeoutMs: 6 * MINUTE,
  goal: () => `On English Wikipedia (https://en.wikipedia.org), open the page history of the article "Web browser". Find the size in bytes of the article after its most recent edit. ` +
    `Give the answer on its own line in the form "ANSWER: <number>", with digits only.`,
  async truth() {
    const data = await getJson("https://en.wikipedia.org/w/api.php?action=query&prop=revisions&titles=Web_browser&rvprop=size&rvlimit=1&format=json&formatversion=2");
    return [String(data.query.pages[0].revisions[0].size)];
  },
  matches: (answer, truth) => truth.includes(answer.replace(/\D/g, "")),
};

export const liveTasks: LiveTask[] = [newestRelease, latestRevision];
