export const PAGE_CSS = `
header{padding-bottom:2rem}h1{font-size:clamp(2rem,5vw,3.2rem);max-width:26ch;letter-spacing:-.015em;margin-bottom:1.2rem}
h2{font-size:1.75rem}h3{font-size:1.35rem;margin-bottom:.4rem}section{margin-top:3.5rem}
.filters{display:flex;flex-wrap:wrap;gap:1rem 2rem;align-items:end;padding:1rem 0;border-block:1px solid var(--line);margin-bottom:2.5rem}
.filters label,.filters legend{color:var(--muted)}.filters>label{display:grid;gap:.25rem;max-width:100%}
fieldset{border:0;margin:0;padding:0;display:flex;flex-wrap:wrap}legend{padding:0 0 .25rem}
select{font:inherit;color:var(--ink);background:var(--soft);border:1px solid var(--axis);border-radius:4px;padding:.45rem .6rem;min-height:2.75rem;max-width:100%}
fieldset label{position:relative}fieldset input{position:absolute;inset:0;opacity:0;width:100%;height:100%;margin:0;cursor:pointer}
fieldset span{display:flex;align-items:center;min-height:2.75rem;padding:0 1rem;border:1px solid var(--axis);color:var(--ink)}
fieldset label:first-of-type span{border-radius:4px 0 0 4px}fieldset label:last-of-type span{border-radius:0 4px 4px 0;border-left:0}
fieldset input:checked+span{background:var(--ink);color:var(--bg);border-color:var(--ink)}fieldset input:focus-visible+span{outline:3px solid var(--link);outline-offset:2px}
.view:not([hidden])~.view{margin-top:6rem}.answer{display:grid;gap:.8rem;margin-top:.9rem}.answer p:empty{display:none}.verdict{font-size:1.5rem;line-height:1.35}
.legend{display:flex;flex-wrap:wrap;gap:.3rem 1.4rem;margin:.8rem 0}.legend span{display:inline-flex;align-items:center;gap:.45rem}
.key{width:.85rem;height:.85rem;display:inline-block}.key.cli{background:var(--cli);border-radius:50%}.key.mcp{background:var(--mcp);border-radius:2px}
.chart{display:block;width:100%;height:auto;overflow:visible}.narrow{display:none}
.chart text{fill:var(--ink)}.chart .tick{fill:var(--muted);font-variant-numeric:tabular-nums}.grid line,.chart .grid{stroke:var(--line)}.chart .axis{stroke:var(--axis)}
.chart .range{stroke:var(--axis);stroke-width:1.5}.chart .leader{stroke:var(--muted);stroke-width:1}.chart .label{paint-order:stroke;stroke:var(--bg);stroke-width:4px;stroke-linejoin:round;pointer-events:none}.chart .label.top{font-weight:600}
.chart .hit{fill:transparent}.chart .cli,.chart .mcp{stroke:var(--bg);stroke-width:2}.chart .cli{fill:var(--cli)}.chart .mcp{fill:var(--mcp)}
.chart .dot:focus-visible{outline:none}.dot:hover .range,.dot:focus .range{stroke:var(--ink);stroke-width:2.5}.dot:focus-visible .hit{stroke:var(--link);stroke-width:3}
#tip{position:fixed;z-index:3;pointer-events:none;background:var(--ink);color:var(--bg);padding:.5rem .75rem;border-radius:4px;max-width:18rem;white-space:pre-line;line-height:1.35}#tip b{display:block}
.scroll{overflow-x:auto;margin-top:1rem;position:relative}
table{border-collapse:separate;border-spacing:0;width:100%;font-variant-numeric:tabular-nums;font-size:1rem}
th,td{padding:.6rem .7rem;text-align:right;vertical-align:top;border-bottom:1px solid var(--line);font-weight:400}
thead th{vertical-align:bottom;border-bottom:1px solid var(--axis);color:var(--muted);line-height:1.25}
th:first-child{text-align:left;position:sticky;left:0;background:var(--bg);z-index:1;padding-left:0;color:var(--ink);white-space:nowrap}tbody th{font-weight:600}
small{display:block;color:var(--muted);font-weight:400;font-size:.875rem}small.tie{color:var(--ink)}
td b{font-weight:600}thead button{font:inherit;color:inherit;background:none;border:0;padding:.35rem 0;min-height:2.25rem;text-align:inherit;cursor:pointer;line-height:1.25}thead button:hover{color:var(--ink);text-decoration:underline}
[aria-sort] button{color:var(--ink);font-weight:600}[aria-sort=ascending] button::after{content:" ↑"}[aria-sort=descending] button::after{content:" ↓"}
.bar{display:block;width:6rem;height:.6rem;margin:.35rem 0 .1rem auto}.bar .track{fill:var(--line)}.bar .span{fill:var(--muted)}.bar circle{fill:var(--ink)}
.results td:nth-child(2) span{white-space:nowrap}
table.grid th,table.grid td,.faults :is(th,td):nth-child(2){text-align:left}.faults :is(th,td):nth-child(2){min-width:10rem}table.grid thead th{min-width:7.5rem}
.marks{display:flex;flex-wrap:wrap;gap:4px;margin-top:.35rem;max-width:10rem}
.mark{display:inline-grid;place-items:center;width:1.75rem;height:1.75rem;border-radius:4px;text-decoration:none;font-style:normal;font-weight:700;line-height:1;font-size:.95rem}
.mark.ok{background:var(--ok-bg);color:var(--ok)}.mark.no{background:var(--bad-bg);color:var(--bad)}a.mark:hover{box-shadow:inset 0 0 0 2px currentColor}
.drivers{margin:1rem 0 0}.drivers div{display:grid;grid-template-columns:14rem minmax(0,1fr);gap:0 1.5rem;padding:.7rem 0;border-top:1px solid var(--line)}.drivers dt{font-weight:600}.drivers dd{margin:0;max-width:46rem}
article>p.muted{margin-top:1rem}.method{border-top:2px solid var(--ink);padding-top:2rem}.method dl{margin:1rem 0 1.5rem}.method dt{font-weight:600}.method dd{margin:0 0 .9rem;max-width:44rem}
@media(max-width:760px){.wide{display:none}.narrow{display:block;max-width:34rem}}
@media(max-width:600px){main{padding:1.75rem 1rem 3rem}.verdict{font-size:1.25rem}section{margin-top:2.75rem}.drivers div{grid-template-columns:minmax(0,1fr)}.filters>label,select{width:100%}th:first-child{min-width:7.5rem;max-width:9rem;white-space:normal;overflow-wrap:anywhere}}
`;

/** Without this script every view is shown one after another, and nothing is lost. */
export const CLIENT_JS = `
const form=document.querySelector(".filters"),views=[...document.querySelectorAll(".view")],empty=document.querySelector(".empty"),tip=document.getElementById("tip");
function show(){const setup=form.elements.setup?form.elements.setup.value:"0",track=form.elements.track?form.elements.track.value:null;let any=false;
for(const v of views){const on=v.dataset.setup===setup&&(!track||v.dataset.track===track);v.hidden=!on;any=any||on}empty.hidden=any}
form.hidden=!form.children.length;form.addEventListener("change",show);form.addEventListener("submit",e=>e.preventDefault());show();
for(const button of document.querySelectorAll(".results thead button"))button.addEventListener("click",()=>{
const th=button.parentElement,row=th.parentElement,body=row.closest("table").tBodies[0],i=[...row.children].indexOf(th),now=th.getAttribute("aria-sort");
const next=now?(now==="ascending"?"descending":"ascending"):button.dataset.first;for(const c of row.children)c.removeAttribute("aria-sort");th.setAttribute("aria-sort",next);
const value=r=>r.children[i].dataset.value;
body.append(...[...body.rows].sort((a,b)=>{const x=value(a),y=value(b);if(x===""||y==="")return (x==="")-(y==="");return next==="ascending"?x-y:y-x}))});
function open(dot){const [lead,...rest]=dot.dataset.tip.split("\\n"),strong=document.createElement("b");strong.textContent=lead;tip.replaceChildren(strong,rest.join("\\n"));tip.hidden=false;
const r=dot.querySelector(".hit").getBoundingClientRect(),t=tip.getBoundingClientRect();
tip.style.left=Math.max(8,Math.min(innerWidth-t.width-8,r.left+r.width/2-t.width/2))+"px";tip.style.top=(r.top-t.height-8<8?r.bottom+8:r.top-t.height-8)+"px"}
for(const dot of document.querySelectorAll(".dot")){for(const e of ["pointerenter","focus"])dot.addEventListener(e,()=>open(dot));for(const e of ["pointerleave","blur"])dot.addEventListener(e,()=>tip.hidden=true)}
addEventListener("keydown",e=>{if(e.key==="Escape")tip.hidden=true});addEventListener("scroll",()=>tip.hidden=true,{passive:true});
`;
