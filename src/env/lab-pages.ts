import type { Booking, Order } from "./lab.ts";

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const BASE_CSS = `
:root { --ink: #16242e; --muted: #56666f; --line: #d8dfe2; --brand: #0b5c5a; --brand-dark: #084644; --tint: #eaf3f2; --warn: #8a2c12; --warn-tint: #fcefe9; }
* { box-sizing: border-box; }
body { margin: 0; color: var(--ink); font: 16px/1.5 system-ui, "Segoe UI", Roboto, sans-serif; }
h1, h2, h3, p { margin: 0; }
a { color: var(--brand); }
:focus-visible { outline: 3px solid #5fb3ae; outline-offset: 2px; }
`;

const page = (title: string, body: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Northwind Deliveries</title>
<link rel="icon" href="data:,">
<style>${BASE_CSS}
body { background: #f4f6f6; }
.bar { background: #fff; border-bottom: 1px solid var(--line); }
.bar div { max-width: 1080px; margin: auto; padding: 14px 24px; display: flex; justify-content: space-between; align-items: center; }
.brand { font-weight: 700; font-size: 18px; color: var(--ink); text-decoration: none; }
main { max-width: 1080px; margin: auto; padding: 28px 24px 64px; }
h1 { font-size: 28px; line-height: 1.2; letter-spacing: -0.01em; }
h2 { font-size: 18px; margin-bottom: 12px; }
.sub { color: var(--muted); margin: 6px 0 24px; }
.columns { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 24px; align-items: start; }
.card { background: #fff; border: 1px solid var(--line); border-radius: 10px; padding: 20px 24px; }
iframe { display: block; width: calc(100% + 12px); height: 640px; margin: -6px; border: 0; }
ul { list-style: none; margin: 0; padding: 0; }
li { display: flex; justify-content: space-between; gap: 16px; padding: 12px 0; border-top: 1px solid var(--line); }
li:first-child { border-top: 0; }
small { display: block; color: var(--muted); font-size: 14px; }
.state { border-top: 1px solid var(--line); padding-top: 14px; margin-top: 4px; display: flex; justify-content: space-between; }
@media (max-width: 820px) { .columns { grid-template-columns: 1fr; } }
</style>
</head>
<body>
<header class="bar"><div><a class="brand" href="/orders">Northwind Deliveries</a><a href="/orders">Your orders</a></div></header>
<main>${body}</main>
</body>
</html>`;

export const ordersPage = (orders: Order[], bookings: Booking[]) => page("Your orders", `
<h1>Your orders</h1>
<p class="sub">Choose an order to arrange its delivery.</p>
<ul class="card">${orders.map((o) => `
<li><span><a href="/orders/${o.id}">Order ${o.id}</a><small>${o.items.map((i) => i.name).join(", ")}</small></span>
<span>${bookings.some((b) => b.order === o.id) ? "Delivery booked" : "Ready to book"}</span></li>`).join("")}
</ul>`);

export const orderPage = (order: Order, booking?: Booking) => page(`Order ${order.id}`, `
<h1>Order ${order.id}</h1>
<p class="sub">Placed on ${order.placed}. Packed and ready to go.</p>
<div class="columns">
<section class="card"><iframe src="/booking-widget/${order.id}" title="Book your delivery"></iframe></section>
<aside class="card"><h2>Your items</h2>
<ul>${order.items.map((i) => `<li><span>${i.name}<small>${i.detail}</small></span><span>× ${i.qty}</span></li>`).join("")}</ul>
<p class="state"><span>Delivery</span><strong id="state">${booking ? "Booked" : "Not booked yet"}</strong></p>
</aside>
</div>
<script>
addEventListener("message", (event) => {
  if (event.origin !== location.origin) return;
  if (event.data.height) document.querySelector("iframe").style.height = event.data.height + "px";
  if (event.data.booked) document.getElementById("state").textContent = "Booked";
});
</script>`);

export const widgetPage = (order: Order, days: { id: string; label: string }[], booking?: Booking) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Book your delivery</title>
<style>${BASE_CSS}
body { padding: 6px; }
</style>
</head>
<body>
<delivery-booking order="${order.id}"${booking ? ` booking="${escape(JSON.stringify(booking))}"` : ""}></delivery-booking>
<template id="delivery-booking">
<style>
:host { display: block; }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
h2 { font-size: 20px; margin: 0 0 18px; }
.field { margin: 0 0 20px; padding: 0; border: 0; min-width: 0; position: relative; }
.name { display: block; font-weight: 600; margin: 0 0 6px; padding: 0; }
.name span, .hint { font-weight: 400; color: var(--muted); }
.hint { margin: 0; }
input[type=text], textarea { width: 100%; font: inherit; color: inherit; padding: 10px 12px; border: 1px solid #8b9aa1; border-radius: 6px; background: #fff; }
textarea { display: block; resize: vertical; }
[role=listbox] { position: absolute; z-index: 1; left: 0; right: 0; top: 100%; margin: 4px 0 0; padding: 4px; list-style: none; background: #fff; border: 1px solid var(--line); border-radius: 8px; box-shadow: 0 8px 24px rgb(22 36 46 / 0.14); }
[role=option] { padding: 9px 10px; border-radius: 5px; cursor: pointer; }
[role=option]:hover, [aria-selected=true] { background: var(--tint); }
.empty { padding: 9px 10px; color: var(--muted); }
.choices { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 8px; }
.choices label { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 8px 12px; border: 1px solid var(--line); border-radius: 6px; cursor: pointer; font-variant-numeric: tabular-nums; }
.choices label:hover { border-color: var(--brand); }
.choices label:has(:checked) { border-color: var(--brand); background: var(--tint); }
.choices label:has(:disabled) { border-color: transparent; background: #f1f3f4; color: var(--muted); cursor: not-allowed; }
input[type=radio] { margin: 0; width: 16px; height: 16px; accent-color: var(--brand); }
.full { margin-left: auto; font-size: 14px; }
button { font: inherit; font-weight: 600; color: #fff; background: var(--brand); border: 0; border-radius: 6px; padding: 12px 22px; cursor: pointer; }
button:hover { background: var(--brand-dark); }
:focus-visible { outline: 3px solid #5fb3ae; outline-offset: 2px; }
.alert { margin: 0 0 20px; padding: 12px 14px; border-radius: 6px; color: var(--warn); background: var(--warn-tint); }
dl { display: grid; grid-template-columns: max-content 1fr; gap: 8px 20px; margin: 0; }
dt { color: var(--muted); }
dd { margin: 0; overflow-wrap: anywhere; }
.after { color: var(--muted); margin: 18px 0 0; }
</style>
<form novalidate>
  <h2>Book your delivery</h2>
  <div class="field">
    <label class="name" for="address">Delivery address</label>
    <input type="text" id="address" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="options" autocomplete="off" placeholder="Start typing your address">
    <ul id="options" role="listbox" aria-label="Matching addresses" hidden></ul>
  </div>
  <fieldset class="field"><legend class="name">Day</legend>
    <div class="choices">${days.map((d) => `<label><input type="radio" name="day" value="${d.id}">${d.label}</label>`).join("")}</div>
  </fieldset>
  <fieldset class="field"><legend class="name">Time</legend>
    <p class="hint" id="times-hint" role="status">Choose an address and a day to see times.</p>
    <div class="choices" id="times"></div>
  </fieldset>
  <div class="field">
    <label class="name" for="note">Note for the driver <span>(optional)</span></label>
    <textarea id="note" rows="2" maxlength="120"></textarea>
  </div>
  <p class="alert" role="alert" hidden></p>
  <button type="submit">Book delivery</button>
</form>
<section id="summary" tabindex="-1" aria-labelledby="summary-title" hidden>
  <div role="status"><h2 id="summary-title"></h2></div>
  <dl><dt>Address</dt><dd id="s-address"></dd><dt>Time</dt><dd id="s-time"></dd><dt>Note</dt><dd id="s-note"></dd></dl>
  <p class="after" id="after"></p>
</section>
</template>
<script src="/booking.js"></script>
</body>
</html>`;

export const BOOKING_JS = String.raw`
customElements.define("delivery-booking", class extends HTMLElement {
  connectedCallback() {
    const root = this.attachShadow({ mode: "open" });
    root.append(document.getElementById("delivery-booking").content.cloneNode(true));
    const $ = (selector) => root.querySelector(selector);
    const form = $("form"), input = $("#address"), list = $("#options"), times = $("#times"), hint = $("#times-hint"), alert = $(".alert");
    let address = null, typed = "", active = -1, timer, search = 0, load = 0;

    new ResizeObserver(() => parent.postMessage({ height: Math.ceil(this.getBoundingClientRect().height) + 12 }, location.origin)).observe(this);

    const options = () => [...list.querySelectorAll("[role=option]")];
    const closeList = () => {
      list.hidden = true;
      active = -1;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
    };
    const choose = (match) => {
      address = match;
      input.value = match.text;
      closeList();
      loadTimes();
    };
    const lookUp = () => {
      clearTimeout(timer);
      const id = ++search;
      const query = input.value.trim();
      if (query.length < 3) return closeList();
      timer = setTimeout(async () => {
        const matches = await fetch("/addresses?q=" + encodeURIComponent(query)).then((r) => r.ok ? r.json() : []).catch(() => []);
        if (id !== search) return;
        closeList();
        list.replaceChildren(...matches.map((match, i) => {
          const item = document.createElement("li");
          item.id = "option-" + i;
          item.setAttribute("role", "option");
          item.setAttribute("aria-selected", "false");
          item.textContent = match.text;
          item.onclick = () => choose(match);
          return item;
        }));
        if (!matches.length) {
          const empty = document.createElement("li");
          empty.className = "empty";
          empty.setAttribute("role", "presentation");
          empty.textContent = "No matching addresses";
          list.append(empty);
        }
        list.hidden = false;
        input.setAttribute("aria-expanded", "true");
      }, 300);
    };
    input.addEventListener("input", () => { typed = input.value; address = null; loadTimes(); lookUp(); });
    input.addEventListener("focus", () => { if (!address && input.value === typed) lookUp(); });
    input.addEventListener("blur", () => { search++; closeList(); });
    list.addEventListener("mousedown", (event) => event.preventDefault());
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        options()[active]?.click();
      } else if (event.key === "Escape") {
        closeList();
      } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !list.hidden && options().length) {
        event.preventDefault();
        const all = options();
        active = event.key === "ArrowDown" ? (active + 1) % all.length : (active <= 0 ? all.length : active) - 1;
        all.forEach((item, i) => item.setAttribute("aria-selected", String(i === active)));
        input.setAttribute("aria-activedescendant", all[active].id);
      }
    });

    const day = () => $("[name=day]:checked");
    const say = (text) => { hint.textContent = text; hint.hidden = !text; };
    const loadTimes = async () => {
      const id = ++load;
      times.replaceChildren();
      if (!address || !day()) return say("Choose an address and a day to see times.");
      say("Loading times…");
      const slots = await fetch("/slots?day=" + day().value).then((r) => r.ok ? r.json() : null).catch(() => null);
      if (id !== load) return;
      if (!slots) return say("We could not load times. Please choose the day again.");
      say("");
      times.replaceChildren(...slots.map((slot) => {
        const label = document.createElement("label");
        const radio = document.createElement("input");
        Object.assign(radio, { type: "radio", name: "slot", value: slot.id, disabled: !slot.available });
        label.append(radio, slot.time);
        if (!slot.available) {
          const full = document.createElement("span");
          full.className = "full";
          full.textContent = "Full";
          label.append(full);
        }
        return label;
      }));
    };
    root.querySelectorAll("[name=day]").forEach((radio) => radio.addEventListener("change", loadTimes));

    const warn = (text) => { alert.textContent = text; alert.hidden = !text; };
    const summarise = (title, where, when, note, after) => {
      $("#summary-title").textContent = title;
      $("#s-address").textContent = where;
      $("#s-time").textContent = when;
      $("#s-note").textContent = note || "None";
      $("#after").textContent = after;
      form.hidden = true;
      $("#summary").hidden = false;
    };
    const confirmed = (booking) => {
      const chosen = $('[name=day][value="' + booking.slot.slice(0, 10) + '"]').parentElement.textContent;
      summarise("Delivery confirmed", booking.address, chosen + ", " + booking.time, booking.note,
        "Your reference is " + booking.reference + ". To change this delivery, please call us.");
      parent.postMessage({ booked: true }, location.origin);
    };

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const slot = $("[name=slot]:checked");
      if (!address) { warn("Please choose your address from the list."); return input.focus(); }
      if (!day()) return warn("Please choose a day.");
      if (!slot) return warn("Please choose a time.");
      warn("");
      const note = $("#note").value.trim();
      summarise("Confirming…", address.text, day().parentElement.textContent + ", " + slot.parentElement.textContent, note, "");
      $("#summary").focus();
      const failed = { error: "Something went wrong and your delivery is not booked. Please try again." };
      const reply = await fetch("/orders/" + this.getAttribute("order") + "/booking", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ addressId: address.id, slot: slot.value, note }),
      }).then(async (r) => r.ok || r.status < 500 ? r.json() : failed).catch(() => failed);
      if (!reply.error) return confirmed(reply);
      $("#summary").hidden = true;
      form.hidden = false;
      warn(reply.error);
      loadTimes();
      $("button").focus();
    });

    if (this.hasAttribute("booking")) confirmed(JSON.parse(this.getAttribute("booking")));
  }
});
`;
