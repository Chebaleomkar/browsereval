import os from "node:os";
import { ROOT } from "./paths.ts";

/** The home folder and this repository, with its graders. Agents have no reason to name either, and what they read goes to the model provider. */
export const PRIVATE_PLACES = [os.homedir(), ROOT].map((p) => p.split(/[\\/]+/).filter((part) => part && !part.endsWith(":")));
const PRIVATE = new RegExp([
  // Without the drive, so that relative paths and Git Bash's /c/ form match too.
  ...PRIVATE_PLACES.map((parts) => String.raw`(?<!\w)` + parts.map((part) => part.replace(/[.*+^${}()|[\]]/g, "\\$&")).join(String.raw`[\\/]+`) + String.raw`(?![\w-])`),
  // A lone ~ inside quotes is a CSS selector, not the home folder.
  String.raw`(?:^|[\s"'=:])~[\\/]`, String.raw`\s~(?=\s*(?:$|[;&|\n]))`,
  String.raw`\.\.[\\/]+\.\.`, String.raw`\$\{?(?:HOME|USERPROFILE|HOMEPATH|LOCALAPPDATA|APPDATA)\b`,
].join("|"), "i");

export const TEXT_TOOLS = new Set(["grep", "egrep", "head", "tail", "cat", "sort", "uniq", "wc", "cut", "tr", "sed", "echo", "printf",
  "sleep", "jq", "true", "test", "[", "ls", "seq", "cd", "mkdir", "export", "pwd", "wait"]);
const KEYWORDS = new Set(["do", "then", "else", "elif", "if", "while", "until", "!", "time", "{"]);
const CLOSERS = new Set(["done", "fi", "}", "]", "esac", "break", "continue"]);

const heredoc = (quoted: boolean) =>
  new RegExp(String.raw`<<-?\s*(${quoted ? "['\"]" : "['\"]?"})(\w+)\1([^\n]*)\n[\s\S]*?(?:\n\s*\2(?=\s|$)|$)`, "g");

/** Quoted text in a form that holds nothing the shell would act on. */
const hidden = (c: string) => (/[\w.:/@-]/.test(c) ? c : `%${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
const shown = (word: string) => word.replace(/%([0-9a-f]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))).replaceAll("\0", "");

/** For a driver whose command is `curl <address>`: one request, to that address only. Returns the argument that is not allowed. */
function curlViolation(args: string[], address: string): string | null {
  let urls = 0;
  for (let i = 0; i < args.length; i++) {
    const arg = shown(args[i]!), value = shown(args[i + 1] ?? "");
    if (/^-[sSfi]+$|^--(silent|show-error|fail|include)$/.test(arg)) continue;
    if (arg === `${address}/command` || arg === `${address}/status`) { if (++urls > 1) return arg; continue; }
    const allowed = /^-[sSfi]*X$|^--request$/.test(arg) ? /^(GET|POST)$/ : /^(-H|--header)$/.test(arg) ? /^content-type:\s*application\/json/i
      : /^(-m|--max-time|--connect-timeout)$/.test(arg) ? /^\d+$/ : /^(-d|--data(-raw|-binary)?)$/.test(arg) ? /^(?!@([a-z]:|[\\/~])|@.*\.\.)/i : null;
    if (!allowed?.test(value)) return arg;
    i++;
  }
  return urls ? null : "curl without this run's address";
}

/** Removes heredoc bodies and hides quoted text, leaving only what the shell would execute. */
function skeleton(command: string): string {
  const noHeredocs = command.replace(heredoc(false), " $3\n");
  let out = "", quote = "";
  for (let i = 0; i < noHeredocs.length; i++) {
    const c = noHeredocs[i]!;
    if (quote === "'") { if (c === "'") quote = ""; else out += hidden(c); continue; }
    if (c === "\\") { i++; if (!quote && noHeredocs[i] !== "\n") out += "_"; continue; }
    if (quote === '"') {
      if (c === '"') quote = "";
      else if (c === "`" || (c === "$" && noHeredocs[i + 1] === "(")) out += "\n";
      else out += hidden(c);
      continue;
    }
    if (c === "#" && /(^|[\s;&|(])$/.test(out)) { while (i < noHeredocs.length && noHeredocs[i] !== "\n") i++; out += "\n"; continue; }
    if (c === "'" || c === '"') { quote = c; out += "%0000"; continue; }
    out += c;
  }
  return out;
}

/**
 * The one shell rule for every command-line driver: the driver itself, plus tools that only shape text.
 * Loops, pipes and heredocs are fine. Returns the first word or path that is not allowed, or null.
 */
export function shellViolation(command: string, driverCommand: string): string | null {
  const address = /^curl (\S+)$/.exec(driverCommand)?.[1];
  // These would send curl through another address without naming it in the request.
  const rerouted = address && /\w*_proxy|curl_home|curlrc|\bexport\b|\bprintf\s+-v|\b(HOME|PATH|XDG_CONFIG_HOME)=/i.exec(command);
  if (rerouted) return rerouted[0];
  const secret = PRIVATE.exec(command);
  if (secret) return secret[0].trim();
  const text = skeleton(command).replace(/\d?>&\d?|&>/g, " > ").replace(/\d>/g, ">");
  // The shell expands $(...) and backticks everywhere except in single quotes and quoted heredocs.
  const expanded = command.replace(heredoc(true), " $3\n").replace(/'[^']*'/g, "");
  if (/\$\(|`/.test(expanded)) {
    const inner = [...expanded.matchAll(/\$\(([^()]*)\)|`([^`]*)`/g)].map((m) => m[1] ?? m[2] ?? "");
    for (const part of inner) { const bad = shellViolation(part, driverCommand); if (bad) return bad; }
  }
  for (const target of text.matchAll(/>>?\s*([^\s;|&]+)/g)) {
    if (target[1] !== "/dev/null" && (/^([a-z]:|[/~])/i.test(target[1]!) || target[1]!.includes(".."))) return `> ${target[1]}`;
  }
  // Commands inside a helper function are checked where it is defined.
  const functions = new Set([...text.matchAll(/(?:^|[\s;&|])([\w-]+)\s*\(\)\s*\{/g)].map((m) => m[1]!));
  for (const segment of text.replace(/>>?\s*[^\s;|&]+/g, " ").split(/\$\(|[;|&\n()`]+/)) {
    const words = segment.trim().split(/\s+/).filter(Boolean);
    while (words[0] && (KEYWORDS.has(words[0]) || /^\w+=/.test(words[0]))) words.shift();
    if (words[0] === "timeout") words.splice(0, 2);
    const word = words[0];
    if (!word || word === "for" || CLOSERS.has(word) || functions.has(word)) continue;
    // Agents tidy up files they made. Only plain names, so nothing outside the current folder.
    if (word === "rm" && words.slice(1).every((arg) => arg === "-f" || /^[\w-][\w.-]*\.\w+$/.test(shown(arg)))) continue;
    if (address && /^curl(\.exe)?$/.test(word)) {
      const bad = curlViolation(words.slice(1), address);
      if (bad) return bad;
      continue;
    }
    if (word !== driverCommand && !TEXT_TOOLS.has(word)) return word;
  }
  return null;
}
