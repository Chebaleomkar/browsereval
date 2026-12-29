export const escapeHtml = (value: unknown) =>
  String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");

/** Series colours are blue for command-line drivers and orange for MCP, checked for colour-blind separation on both surfaces. */
export const BASE_CSS = `
:root{color-scheme:light dark;--bg:#fff;--soft:#f1f4f8;--ink:#17202c;--muted:#546173;--line:#dbe1e9;--axis:#b4bfcc;--link:#1a57b0;
--cli:#257de0;--mcp:#f47230;--ok-bg:#dcf2e1;--ok:#0b5320;--bad-bg:#fbdfdd;--bad:#8f1b1d;--note-bg:#fff2d1;--note:#5b4100}
@media(prefers-color-scheme:dark){:root{--bg:#151b24;--soft:#1e2733;--ink:#e7ecf3;--muted:#a0adbd;--line:#2d3847;--axis:#526075;--link:#8ec0f7;
--cli:#338ced;--mcp:#e76624;--ok-bg:#17402a;--ok:#a5e6b6;--bad-bg:#4d2024;--bad:#ffbdb8;--note-bg:#3d3212;--note:#ffe19a}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:1.0625rem/1.5 Seravek,"Gill Sans Nova",Ubuntu,Calibri,"DejaVu Sans",source-sans-pro,sans-serif}
main{max-width:70rem;margin:0 auto;padding:3rem 1.5rem 5rem}
h1,h2,h3{line-height:1.15;text-wrap:balance;margin:0;font-weight:600}
p{margin:0;max-width:44rem;text-wrap:pretty}
a{color:var(--link);text-underline-offset:.15em}
a:focus-visible,button:focus-visible,select:focus-visible,input:focus-visible,summary:focus-visible,[tabindex]:focus-visible{outline:3px solid var(--link);outline-offset:2px;border-radius:3px}
.muted{color:var(--muted)}
.note{background:var(--note-bg);color:var(--note);padding:.6rem .9rem;border-radius:4px}
[hidden]{display:none!important}
`;
