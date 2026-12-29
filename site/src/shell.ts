// Reads the browser actions out of the scripts agents wrote. It unrolls variables, helper functions and simple loops, and never runs anything.

export type Kind = "navigate" | "click" | "type" | "press" | "read" | "wait" | "screenshot" | "script" | "setup" | "refused";
export type Act = { kind: Kind; target: string | null; value: string | null };
/** Helper files an agent wrote in one call and loaded in a later one. */
export type Files = Map<string, string>;

const KINDS: [RegExp, Kind][] = [
  [/^(skill|read|toolsearch)$|^(start_|close|session|skills|help|status|resize|configure)/, "setup"], [/^(read_|list_|get_)/, "read"],
  [/wait|sleep/, "wait"], [/screenshot/, "screenshot"], [/navigat|goto|^go$|^open|new_page|reload|^back|^new_tab/, "navigate"],
  [/press|key/, "press"], [/fill|type|set_value|upload/, "type"], [/click|check|select|hover|interact|drag|unset/, "click"],
  [/eval|script|^js$|perform|run_code|cdp/, "script"],
];
export const kindOf = (name: string): Kind => KINDS.find(([test]) => test.test(name.toLowerCase()))?.[1] ?? "read";
const words = (args: string) => [...args.matchAll(/(?:"(?:[^"\\]|\\.)*"|'[^']*'|[^\s"'])+/g)].map(([w]) => w.replace(/"((?:[^"\\]|\\.)*)"|'([^']*)'/g, (_, a?: string, b?: string) => a?.replace(/\\(["\\$`])/g, "$1") ?? b ?? ""));

function unroll(script: string, files: Files): string {
  let text = script.replace(/\\\n/g, " ").replace(/^cat\s*>\s*(\S+)\s*<<\s*['"]?(\w+)['"]?\n([\s\S]*?)\n\2$/gm, (_, name: string, _end, body: string) => { files.set(name.replace(/^\.\//, ""), body); return ""; });
  text = text.replace(/(^|[;&\n]\s*)(?:\.|source|(?:ba)?sh)\s+(?:\.\/)?([\w.-]+\.sh)\b/g, (all, before: string, name: string) => (files.has(name) ? `${before}${files.get(name)}\n` : all));
  const helpers = new Map<string, string>();
  text = text.replace(/(?:^|(?<=[;&\n]))\s*(?:function\s+)?(\w+)\s*\(\)\s*\{\s([\s\S]*?)[;\n]\s*\}/g, (_, name: string, body: string) => { let n = 0; helpers.set(name, body.replace(/printf '([^']*)'(?: "\$\d")+/, (_all, format: string) => format.replace(/%s/g, () => `$${++n}`))); return "\n"; });
  const set = (from: string, name: string, value: string) => from.replace(new RegExp(`\\$(?:${name}\\b|\\{${name}\\})`, "g"), () => value);
  const variables = (from: string) => [...from.matchAll(/(?:^|[;&\n]\s*)(\w+)=("(?:[^"\\]|\\.)*"|'[^']*'|[^\s;&]+)/g)].reduce((t, [, name, value]) => (value!.includes("$(") ? t : set(t, name!, words(value!)[0] ?? "")), from);
  for (let i = 0; i < 4; i++) {
    const before = text;
    text = variables(text).replace(/\bfor (\w+) in ([^;\n$`]*)[;\n]\s*do\b((?:(?!\bfor \w+ in)[\s\S])*?)\bdone\b/g, (_, name: string, items: string, body: string) => words(items).slice(0, 40).map((item) => set(body, name, item)).join("\n"));
    for (const [name, body] of helpers) text = text.replace(new RegExp(`(^|[;&|\\n(]\\s*)${name}((?:[ \\t]+(?:"(?:[^"\\\\]|\\\\.)*"|'[^']*'|[^\\s;&|"'])+)+)`, "g"), (_, lead: string, args: string) => {
      const given = words(args), all = args.trim();
      const filled = body.replace(/"?\$[@*]"?/g, () => all).replace(/\$\{(\d):-([^}]*)\}|\$\{?(\d)\}?/g, (_all, a?: string, other?: string, b?: string) => given[Number(a ?? b) - 1] ?? other ?? "");
      return `${lead}${filled}\n`;
    });
    if (text === before) break;
  }
  return text.replace(/(^|[;&\n]\s*)\w+=(?:"(?:[^"\\]|\\.)*"|'[^']*')(?=\s*(?:[;&\n]|$))/g, "$1");
}

/** Unrolls `for` loops over literal lists, so an address built from the loop variable reads as the real one. */
function unrollPython(script: string) {
  return script.replace(/^([ \t]*)for (\w+) in [[(]([^\])\n]*)[\])]:(.*(?:\n(?:\1[ \t]+.*|[ \t]*(?=\n)))*)/gm, (all, _indent, name: string, list: string, body: string) => {
    const items = [...list.matchAll(/"([^"]*)"|'([^']*)'|([\w.]+)/g)].map((m) => m[1] ?? m[2] ?? m[3]!);
    return items.length ? items.map((item) => body.replace(new RegExp(`\\{${name}\\}`, "g"), () => item).replace(new RegExp(`(["'])\\s*\\+\\s*${name}\\b`, "g"), (_, q: string) => item + q)).join("\n") : all;
  });
}
function fromPython(script: string, files: Files): Act[] {
  const helpers = new Map<string, Kind>();
  const loaded = script.replace(/exec\(open\(["']([^"']+)["']\)\.read\(\)\)/g, (all, name: string) => files.get(name) ?? all);
  const code = loaded.replace(/^([ \t]*)def (\w+)\(.*(?:\n(?:\1[ \t]+.*|[ \t]*(?=\n)))*/gm, (body: string, _indent, name: string) => { helpers.set(name, /click/.test(body) ? "click" : /fill_input|type_text/.test(body) ? "type" : "read"); return ""; });
  const typed = code.replace(/cdp\(\s*["']Input\.insertText["']\s*,\s*text\s*=\s*/g, "type_text(");
  const names = ["goto_url", "new_tab", "click_at_xy", "click_element", "js", "type_text", "fill_input", "press_key", "capture_screenshot", "wait_for_\\w+", "wait", "page_info", ...[...helpers].filter(([, kind]) => kind !== "read").map(([name]) => name)];
  const text = `(?:[frb]?"""([\\s\\S]*?)"""|[frb]?"((?:[^"\\\\]|\\\\.)*)"|[frb]?'((?:[^'\\\\]|\\\\.)*)')`;
  return [...unrollPython(typed).matchAll(new RegExp(`(?<![.\\w])(${names.join("|")})\\(\\s*${text}?(?:\\s*,\\s*${text})?`, "g"))].map((m): Act => {
    const name = m[1]!, kind = helpers.get(name) ?? kindOf(name), one = m[2] ?? m[3] ?? m[4] ?? null, two = m[5] ?? m[6] ?? m[7] ?? null;
    if (kind === "click") return { kind, target: one, value: null };
    if (kind === "type" && name !== "type_text") return { kind, target: one, value: two };
    return { kind, target: null, value: kind === "script" ? null : one };
  });
}

function fromKimi(script: string): Act[] {
  const text = script.replace(/\\"/g, '"'), found = [...text.matchAll(/"action":\s*"(\w+)"/g)];
  return found.map((m, i): Act => {
    const body = text.slice(m.index, found[i + 1]?.index), pick = (key: string) => body.match(new RegExp(`"${key}":\\s*"([^"]*)"`))?.[1]?.replaceAll("'", "") ?? null, kind = kindOf(m[1]!);
    if (body.includes('"Input.insertText"')) return { kind: "type", target: null, value: pick("text") };
    if (kind === "navigate") return { kind, target: null, value: pick("url") };
    if (kind === "click" || kind === "type") return { kind, target: pick("selector") ?? pick("ref"), value: pick("value") ?? pick("text") };
    return { kind, target: null, value: kind === "press" ? pick("key") ?? pick("keys") : null };
  });
}

const COMMAND = /(?<![\w./-])(?:agent-browser|playwright-cli|vibium|chrome-devtools)((?:\s+(?:--session|--tab|-s)[= ][^\s;"']+|\s+--?[\w-]+(?:=\S+)?)*)\s+([a-z][\w-]*)((?:"(?:[^"\\]|\\.)*"|'[^']*'|[^&;|\n"'])*)/g;
export function fromShell(script: string, files: Files = new Map()): Act[] {
  if (/browser-use\s*<</.test(script)) { unroll(script, files); return fromPython(script.replace(/^cat\s*>[\s\S]*?<<\s*['"]?(\w+)['"]?\n[\s\S]*?\n\1$/gm, ""), files); }
  const text = unroll(script, files);
  if (/\\?"action\\?":/.test(text)) return fromKimi(text);
  return [...text.matchAll(COMMAND)].map(([whole, , name, args]): Act => {
    let rest = words(args!.replace(/\d?>+\s*\S+/g, "")), kind = kindOf(name!);
    const named = rest[rest.indexOf("--name") + 1], flagged = rest.includes("--name");
    rest = rest.filter((w) => !w.startsWith("-"));
    if (whole.startsWith("chrome-devtools") && /^\d$/.test(rest[0] ?? "")) rest = rest.slice(1);
    if (name === "mouse") return { kind: rest[0] === "click" ? "click" : "read", target: null, value: rest.slice(1).join(", ") || null };
    if (name === "keyboard") return { kind: kindOf(rest[0] ?? ""), target: null, value: rest[1] ?? null };
    if (name === "find") {
      const at = rest.findIndex((w) => /^(click|fill|type|check|uncheck|hover|select)$/.test(w));
      return at < 1 ? { kind: "read", target: null, value: rest[1] ?? null } : { kind: kindOf(rest[at]!), target: flagged ? named! : rest[1]!, value: kindOf(rest[at]!) === "type" ? rest[at + 1] ?? null : null };
    }
    if (kind === "click" || kind === "type") {
      const bare = rest.length === 1 && kind === "type" && !/^(@?e\d|f\d|\d+_\d)/.test(rest[0]!);
      return { kind, target: bare ? null : rest[0] ?? null, value: bare ? rest[0]! : rest[1] ?? null };
    }
    if (kind === "navigate") return { kind, target: null, value: rest.find((w) => /^https?:/.test(w)) ?? args!.match(/https?:[^\s"']+/)?.[0] ?? null };
    return { kind, target: null, value: kind === "press" || kind === "wait" ? rest[0] ?? null : null };
  });
}
