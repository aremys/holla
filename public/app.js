const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const PAGE = document.body.dataset.page;
let PIN = new URLSearchParams(location.search).get("pin") || localStorage.getItem("hollaPin") || "";
if (PIN) localStorage.setItem("hollaPin", PIN);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(path, opts = {}) {
  const res = await fetch(path, {
    method: opts.body ? "POST" : "GET",
    headers: { "content-type": "application/json", "x-holla-pin": PIN },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || res.statusText);
  return j;
}
function toast(t) {
  $$(".toast").forEach((x) => x.remove());
  const d = document.createElement("div"); d.className = "toast"; d.setAttribute("role", "status"); d.textContent = t;
  document.body.appendChild(d); setTimeout(() => d.remove(), 3200);
}
const left = (ms) => {
  if (ms <= 0) return "0s";
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : m ? `${m}m ${String(x).padStart(2, "0")}s` : `${x}s`;
};
const ago = (t) => { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? "just now" : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`; };
const initial = (n) => (n === "You" ? `<svg viewBox="0 0 24 24" width="55%" height="55%" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" fill="currentColor"/></svg>` : esc((n || "?").trim()[0]?.toUpperCase() || "?"));
const words = (sec) => (sec >= 7200 ? `${Math.round(sec / 3600)} hours` : sec >= 120 ? `${Math.round(sec / 60)} minutes` : `${sec} seconds`);

// ---- the coin and the rail (same markup the server renders) ----
const coinInner = (amount) => `<svg viewBox="0 0 40 40" aria-hidden="true"><circle class="trk" cx="20" cy="20" r="17"/><circle class="arc" cx="20" cy="20" r="17" pathLength="100"/></svg><b>${amount}</b><em>CKB</em>`;
const coin = (state, amount, ring = "") => `<span class="coin solo st-${state}" ${ring}>${coinInner(amount)}</span>`;
const rail = ({ state = "wait", amount, from = "You", to = "", tag = "", size = "" }) => `
  <div class="rail st-${state} ${size}" data-rail>
    <div class="rail-end"><span class="ava">${initial(from)}</span><small>${esc(from)}</small></div>
    <div class="rail-line" aria-hidden="true"><i class="rail-track"></i><span class="coin">${coinInner(amount)}</span></div>
    <div class="rail-end"><span class="ava cr">${initial(to)}</span><small>${esc(to)}</small></div>
    <p class="rail-tag">${esc(tag)}</p>
  </div>`;
function setRail(el, state, { amount, tag, html } = {}) {
  if (!el) return;
  const was = [...el.classList].find((c) => c.startsWith("st-"));
  if (was !== "st-" + state) {
    el.classList.remove(was); el.classList.add("st-" + state);
    const c = $(".coin", el); c.classList.remove("bump"); void c.offsetWidth;
    setTimeout(() => c.classList.add("bump"), 900);
  }
  if (amount !== undefined) $(".coin b", el).textContent = amount;
  if (tag !== undefined) { const t = $(".rail-tag", el); if (html) t.innerHTML = tag; else t.textContent = tag; }
}
const stateOf = (m) => (["collected", "settling"].includes(m.status) ? "paid" : ["refunded", "refunding"].includes(m.status) ? "back" : m.status === "held" ? "held" : "wait");
const pctLeft = (m) => (m.status === "held" ? Math.max(0, ((m.deadline - Date.now()) / (m.windowSec * 1000)) * 100) : 100);

// live countdowns, draining rings and bars
setInterval(() => {
  $$("[data-deadline]").forEach((e) => {
    const ms = +e.dataset.deadline - Date.now(); e.textContent = left(ms);
    if (e.dataset.win) e.classList.toggle("urgent", ms < +e.dataset.win * 0.2);
  });
  $$("[data-ring]").forEach((e) => { const [d, w] = e.dataset.ring.split(":").map(Number); e.style.setProperty("--p", Math.max(0, ((d - Date.now()) / w) * 100).toFixed(1)); });
  $$("[data-drain]").forEach((e) => { const [d, w] = e.dataset.drain.split(":").map(Number); e.style.width = Math.max(0, ((d - Date.now()) / w) * 100) + "%"; });
}, 500);

// network badge
(async function net() {
  const el = $("#net"); if (!el) return;
  try {
    const n = await api("/api/nodes");
    const up = n.creator.ok && n.fan.ok;
    const ready = up && n.fan.channels.some((c) => /READY/i.test(c.state));
    el.className = "net " + (ready ? "ok" : "bad");
    el.lastElementChild.textContent = ready ? "Fiber channel live on testnet" : up ? "Nodes up, channel not ready" : "Fiber node offline";
  } catch { el.className = "net bad"; el.lastElementChild.textContent = "Fiber node offline"; }
  setTimeout(net, 8000);
})();

// ---------------- home: the stage ----------------
if (PAGE === "home") {
  const demo = $("#demo"), r = $("[data-rail]", demo), rep = $("#demo-reply");
  const amount = $(".coin b", r).textContent, name = $$(".rail-end small", r)[1].textContent;
  const btns = () => $$("[data-demo]", demo);
  const show = (which) => btns().forEach((b) => (b.hidden = which === "reset" ? b.dataset.demo !== "reset" : b.dataset.demo === "reset"));
  let timer;
  const hold = async () => {
    await wait(650);
    setRail(r, "held", { tag: `${amount} CKB locked in the channel. ${name} collects it only by replying.` });
    r.style.setProperty("--p", 100);
  };
  hold();
  demo.addEventListener("click", async (e) => {
    const act = e.target.dataset?.demo; if (!act) return;
    clearInterval(timer);
    if (act === "reset") {
      rep.hidden = true; r.style.setProperty("--p", 100);
      setRail(r, "wait", { tag: `Ada attaches ${amount} CKB` }); show("play"); hold(); return;
    }
    show("reset");
    if (act === "reply") {
      rep.hidden = false;
      await wait(350);
      setRail(r, "paid", { tag: `Replied, so the ${amount} CKB went to ${name}.` });
    } else {
      let p = 100; setRail(r, "held", { tag: "No reply yet. The window is running out…" });
      timer = setInterval(() => {
        p -= 3; r.style.setProperty("--p", Math.max(0, p));
        if (p <= 0) { clearInterval(timer); setRail(r, "back", { tag: `No reply in time. ${amount} CKB went back to Ada, and she paid nothing.` }); }
      }, 40);
    }
  });
}

// ---------------- profile: compose a paid DM ----------------
if (PAGE === "profile") {
  let creator, amount;
  const r = $("#compose [data-rail]");
  const rankOf = (a) => 1 + (creator?.queue || []).filter((q) => q >= a).length;
  function chips() {
    const p = creator.priceCkb, opts = [...new Set([p, Math.round(p * 1.5), Math.round(p * 2.5)])];
    $("#amt-row").innerHTML = opts.map((a) => `<button type="button" class="amt" data-amt="${a}"><b>${a}</b><small>${a === p ? "Their price" : "Lands #" + rankOf(a)}</small></button>`).join("") +
      `<button type="button" class="amt" data-amt="custom"><b>Other</b><small>Any amount</small></button>`;
    $$(".amt").forEach((b) => (b.onclick = () => pick(b.dataset.amt)));
  }
  function pick(v) {
    const custom = v === "custom";
    $("#amt-custom-wrap").hidden = !custom;
    if (custom) $("#f-amount").focus(); else $("#f-amount").value = v;
    $$(".amt").forEach((b) => b.classList.toggle("on", b.dataset.amt === String(v)));
    update();
  }
  function update() {
    if (!creator) return;
    amount = Math.max(creator.priceCkb, Math.round(+$("#f-amount").value || creator.priceCkb));
    const q = creator.queue || [], rank = rankOf(amount);
    $("#f-rank").innerHTML = q.length
      ? `Your DM lands <b>#${rank}</b> of ${q.length + 1} in ${esc(creator.name)}'s inbox right now.`
      : `${esc(creator.name)}'s inbox is empty, so your DM goes straight to the top.`;
    setRail(r, "wait", { amount });
    $("#f-send").textContent = `Send with ${amount} CKB held`;
    $("#f-terms").textContent = `You pay only if ${creator.name} replies within ${creator.windowLabel}. Otherwise the ${amount} CKB unlocks back to you on its own.`;
  }
  (async () => {
    creator = await api("/api/creator");
    const s = creator.stats;
    $("#facts").innerHTML = `
      <div><dt>Price</dt><dd>${creator.priceCkb} CKB</dd></div>
      <div><dt>Reply rate</dt><dd>${s.replyRate === null ? "New" : s.replyRate + "%"}</dd></div>
      <div><dt>Replies in</dt><dd>${s.medianReplyMin === null ? creator.windowLabel : s.medianReplyMin < 1 ? "<1 min" : "~" + Math.round(s.medianReplyMin) + " min"}</dd></div>`;
    chips(); pick(creator.priceCkb);
  })();
  $("#f-amount").oninput = update;
  $("#f-text").oninput = () => ($("#f-count").textContent = `${$("#f-text").value.length} / 1200`);
  $("#compose").onsubmit = async (e) => {
    e.preventDefault();
    const b = $("#f-send"); b.disabled = true; b.textContent = "Creating the hold invoice…"; $("#f-err").textContent = "";
    try {
      const m = await api("/api/messages", { body: { fromName: $("#f-name").value, fromHandle: $("#f-handle").value, text: $("#f-text").value, amountCkb: amount } });
      location.href = `/m/${m.id}`;
    } catch (err) { $("#f-err").textContent = err.message; b.disabled = false; update(); }
  };
}

// ---------------- message thread (sender's view) ----------------
if (PAGE === "message") {
  const id = document.body.dataset.id;
  let busy = false, creator, lastKey = "", built = false;
  async function render() {
    if (busy) return;
    let m;
    try { m = await api(`/api/messages/${id}`); creator = creator || (await api("/api/creator")); }
    catch { $("#msg").innerHTML = `<div class="empty"><b>We couldn't find that DM</b>Check the link, or <a href="/">start from the home page</a>.</div>`; return; }
    const st = m.status, ss = stateOf(m), win = m.windowSec * 1000, cn = esc(creator.name);
    if (!built) {
      $("#msg").innerHTML = `
        <article class="card thread">
          <header class="thread-head"><span class="ava cr">${initial(creator.name)}</span><div><h2>${cn}</h2><small>@${esc(creator.handle)}</small></div><ol class="steps" id="steps"></ol></header>
          <div class="thread-body">
            <div class="bubble from"><span class="who">${esc(m.fromName)}${m.fromHandle ? " · @" + esc(m.fromHandle) : ""}</span>${esc(m.text)}</div>
            ${rail({ state: "wait", amount: m.amountCkb, from: m.fromName || "You", to: creator.name, size: "lg" })}
            <div id="st"></div>
            <div id="rep"></div>
          </div>
          <details class="proof"><summary>Proof on Fiber</summary><dl id="proof"></dl></details>
        </article>`;
      built = true;
    }
    const key = st + (m.fanPayment?.status || "") + m.creatorInvoiceStatus;
    if (key === lastKey) return; lastKey = key;
    const r = $("#msg [data-rail]");
    const stepsList = [["Written", true], ["Held", !!m.heldAt], [ss === "back" ? (m.refundReason === "declined" ? "Passed" : "No reply") : "Replied", !!m.repliedAt || !!m.refundedAt], [ss === "back" ? "Returned" : "Paid", st === "collected" || st === "refunded"]];
    const now = stepsList.findIndex((s) => !s[1]);
    $("#steps").classList.toggle("back", ss === "back");
    $("#steps").innerHTML = stepsList.map((s, i) => `<li class="${s[1] ? "done" : i === now ? "now" : ""}"><i></i>${s[0]}</li>`).join("");
    let html = "";
    if (st === "awaiting_payment") html = `
      <div class="status"><h3>Pay to deliver your DM</h3><p>The ${m.amountCkb} CKB will be held in the channel, not sent. It unlocks back to you if ${cn} doesn't reply within ${words(m.windowSec)}.</p></div>
      <div class="paybox">
        <div class="inv">${esc(m.invoice)}</div>
        <div class="pay-row"><button class="btn btn-cobalt" id="paydemo">Pay ${m.amountCkb} CKB with the demo wallet</button><button class="btn btn-quiet" id="copy">Copy invoice</button></div>
        <p class="fine">Any Fiber wallet can pay this invoice. The demo wallet is a second Fiber node on CKB testnet with a channel to ${cn}. Valid for <span data-deadline="${m.invoiceExpiresAt}">${left(m.invoiceExpiresAt - Date.now())}</span>.</p>
      </div>`;
    else if (st === "held") html = `
      <div class="status"><h3>Delivered. ${m.amountCkb} CKB is held, not paid.</h3><p>${cn} collects it only by replying. If not, it unlocks back to you in</p>
      <div class="clock" data-deadline="${m.deadline}" data-win="${win}">${left(m.deadline - Date.now())}</div></div>`;
    else if (ss === "paid") html = `<div class="status"><h3>${st === "settling" ? "Replied. Releasing the payment…" : `${cn} replied and collected ${m.amountCkb} CKB`}</h3><p>You paid for an answer, and you got one.</p></div>`;
    else if (ss === "back") html = `<div class="status"><h3>${st === "refunding" ? "Sending your payment back…" : `Your ${m.amountCkb} CKB came back`}</h3><p>${m.refundReason === "declined" ? `${cn} passed on this one.` : "No reply arrived in time."} You paid nothing.</p></div>`;
    else html = `<div class="status"><h3>${st === "expired" ? "The invoice expired. Nothing was charged." : "The payment didn't go through"}</h3><p>${esc(m.error || "You can send the DM again.")}</p><a class="btn btn-quiet sm" href="/@${esc(creator.handle)}">Write again</a></div>`;
    $("#st").innerHTML = html;
    $("#rep").innerHTML = m.reply ? `<div class="bubble to"><span class="who">${cn}</span>${esc(m.reply)}</div>` : "";
    $("#proof").innerHTML = `
      <dt>Payment hash</dt><dd class="hash">${esc(m.paymentHash)}</dd>
      <dt>Creator's invoice</dt><dd>${esc(m.creatorInvoiceStatus)}</dd>
      <dt>Your payment</dt><dd>${esc(m.fanPayment?.status || "Not sent yet")}</dd>
      <dt>Network</dt><dd>CKB testnet, Fiber hold invoice (SHA-256)</dd>`;
    if (ss === "held") { r.dataset.ring = `${m.deadline}:${win}`; r.style.setProperty("--p", pctLeft(m)); } else { delete r.dataset.ring; r.style.setProperty("--p", 100); }
    requestAnimationFrame(() => setRail(r, ss));
    const pd = $("#paydemo");
    if (pd) pd.onclick = async () => {
      busy = true; pd.disabled = true; pd.textContent = "Paying over Fiber…";
      try { await api(`/api/messages/${id}/pay-demo`, { body: {} }); toast("Paid. Waiting for the creator's node to hold it…"); }
      catch (e) { toast(e.message); pd.disabled = false; pd.textContent = "Try again"; }
      busy = false; lastKey = ""; render();
    };
    const cp = $("#copy"); if (cp) cp.onclick = () => { navigator.clipboard.writeText(m.invoice); toast("Invoice copied"); };
  }
  render(); setInterval(render, 1500);
}

// ---------------- creator inbox ----------------
if (PAGE === "inbox") {
  let tab = "held", data, drafts = {}, lastKey = "";
  $("#tabs").onclick = (e) => { const t = e.target.closest("button")?.dataset.tab; if (!t) return; tab = t; $$("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === t)); lastKey = ""; draw(); };
  async function load() {
    try { data = await api("/api/inbox"); } catch (e) {
      if (/PIN/.test(e.message)) {
        if ($("#pin-form")) return;
        $$("aside").forEach((a) => (a.hidden = true)); $("#stats").hidden = true; $("#tabs").hidden = true;
        $("#list").innerHTML = `<form class="empty" id="pin-form"><b>Enter your inbox PIN</b><span>This inbox is private to the creator.</span>
          <div style="display:flex;gap:10px;margin-top:14px;justify-content:center"><input id="pin-in" type="password" inputmode="numeric" aria-label="Inbox PIN" autocomplete="current-password" style="width:170px"><button class="btn btn-cobalt">Open inbox</button></div></form>`;
        $("#pin-in").focus();
        $("#pin-form").onsubmit = (ev) => { ev.preventDefault(); PIN = $("#pin-in").value.trim(); localStorage.setItem("hollaPin", PIN); lastKey = ""; load(); };
      } else $("#list").innerHTML = `<div class="empty"><b>Can't open the inbox</b>${esc(e.message)}</div>`;
      return;
    }
    $$("aside").forEach((a) => (a.hidden = false)); $("#stats").hidden = false; $("#tabs").hidden = false;
    const s = data.stats, c = data.creator;
    $("#stats").innerHTML = `
      <div class="held"><dt>Held for you</dt><dd>${s.heldCkb} CKB</dd></div>
      <div class="paid"><dt>Collected</dt><dd>${s.collectedCkb} CKB</dd></div>
      <div><dt>Reply rate</dt><dd>${s.replyRate === null ? "–" : s.replyRate + "%"}</dd></div>`;
    $("#t-held").textContent = s.waiting || "";
    $("#ib-title").textContent = `${c.name}'s inbox`;
    $("#ib-sub").textContent = `Paid DMs, highest first. Reply within ${data.windowLabel} to collect; after that the payment goes back.`;
    if (!$("#s-name").dataset.loaded) {
      $("#s-name").value = c.name; $("#s-handle").value = c.handle; $("#s-bio").value = c.bio; $("#s-price").value = c.priceCkb;
      $("#s-hours").value = Math.round(c.replyWindowSec / 3600); $("#s-demo").checked = c.demoMode; $("#s-demosec").value = c.demoWindowSec;
      $("#s-name").dataset.loaded = 1;
    }
    const link = `${location.origin}/@${c.handle}`; $("#my-link").href = link; $("#my-link").textContent = link.replace(/^https?:\/\//, "");
    draw();
  }
  function draw() {
    if (!data) return;
    const groups = { held: ["held", "settling"], collected: ["collected"], refunded: ["refunded", "refunding"] };
    let list = data.messages.filter((m) => groups[tab].includes(m.status));
    list.sort(tab === "held" ? (a, b) => b.amountCkb - a.amountCkb || a.deadline - b.deadline : (a, b) => (b.repliedAt || b.refundedAt || 0) - (a.repliedAt || a.refundedAt || 0));
    const key = tab + list.map((m) => m.id + m.status).join();
    if (key === lastKey) return; lastKey = key;
    $$(".dm textarea").forEach((t) => (drafts[t.dataset.id] = t.value));
    if (!list.length) {
      $("#list").innerHTML = tab === "held"
        ? `<div class="empty"><b>No paid DMs waiting</b>Put your Holla link in your bio. DMs show up here once the payment is held.</div>`
        : `<div class="empty"><b>Nothing here yet</b>${tab === "collected" ? "DMs you reply to show up here." : "DMs that time out, or that you pass on, show up here."}</div>`;
      return;
    }
    $("#list").innerHTML = list.map((m) => {
      const win = m.windowSec * 1000, held = m.status === "held", urgent = held && m.deadline - Date.now() < win * 0.2;
      return `
      <article class="dm ${urgent ? "urgent" : ""}">
        ${held ? `<i class="drain" data-drain="${m.deadline}:${win}" style="width:${pctLeft(m)}%"></i>` : ""}
        <div class="dm-top">
          ${coin(stateOf(m), m.amountCkb, held ? `data-ring="${m.deadline}:${win}" style="--p:${pctLeft(m)}"` : "")}
          <div class="dm-who"><b>${esc(m.fromName)}</b>${m.fromHandle ? `<span>@${esc(m.fromHandle)}</span>` : ""}<span class="when">${ago(m.heldAt || m.createdAt)}</span></div>
          <div class="dm-time">${held ? `<b data-deadline="${m.deadline}">${left(m.deadline - Date.now())}</b>left to reply` : m.status === "collected" ? `<b>+${m.amountCkb}</b>collected` : m.status === "settling" ? "<b>…</b>collecting" : `<b>${m.amountCkb}</b>${m.refundReason === "declined" ? "you passed" : "timed out"}`}</div>
        </div>
        <p class="text">${esc(m.text)}</p>
        ${held ? `
          <textarea data-id="${m.id}" rows="3" aria-label="Reply to ${esc(m.fromName)}" placeholder="Write your reply. Sending it collects ${m.amountCkb} CKB.">${esc(drafts[m.id] || "")}</textarea>
          <div class="acts"><button class="btn btn-leaf" data-reply="${m.id}">Reply and collect ${m.amountCkb} CKB</button><button class="btn btn-text" data-decline="${m.id}">Pass and send it back</button></div>` : ""}
        ${m.reply ? `<p class="your-reply">${esc(m.reply)}</p>` : ""}
      </article>`;
    }).join("");
    $$("[data-reply]").forEach((b) => (b.onclick = async () => {
      const id = b.dataset.reply, text = $(`textarea[data-id="${id}"]`).value;
      if (!text.trim()) { toast("Write a reply first"); return; }
      b.disabled = true; b.textContent = "Releasing payment…";
      try { await api(`/api/messages/${id}/reply`, { body: { text } }); delete drafts[id]; toast("Replied. The payment is on its way to you"); }
      catch (e) { toast(e.message); b.disabled = false; b.textContent = "Reply and collect"; }
      lastKey = ""; load();
    }));
    $$("[data-decline]").forEach((b) => (b.onclick = async () => {
      if (!confirm("Pass on this DM? The payment goes back to the sender.")) return;
      b.disabled = true;
      try { await api(`/api/messages/${b.dataset.decline}/decline`, { body: {} }); toast("Passed. The payment is going back to the sender"); }
      catch (e) { toast(e.message); }
      lastKey = ""; load();
    }));
  }
  $("#copy-link").onclick = () => { navigator.clipboard.writeText($("#my-link").href); toast("Link copied"); };
  $("#s-save").onclick = async () => {
    try {
      await api("/api/settings", { body: { name: $("#s-name").value, handle: $("#s-handle").value, bio: $("#s-bio").value, priceCkb: $("#s-price").value, replyWindowHours: $("#s-hours").value, demoMode: $("#s-demo").checked, demoWindowSec: $("#s-demosec").value } });
      $("#s-msg").textContent = "Changes saved"; $("#s-name").dataset.loaded = ""; lastKey = ""; load();
    } catch (e) { $("#s-msg").textContent = e.message; }
  };
  load(); setInterval(() => { if (!["TEXTAREA", "INPUT"].includes(document.activeElement?.tagName)) load(); }, 2000);
}

// ---------------- under the hood ----------------
if (PAGE === "hood") {
  async function nodes() {
    const n = await api("/api/nodes");
    const node = (x, title, role) => !x.ok
      ? `<div class="card node"><h3>${title}<span class="st off">Offline</span></h3><p class="fine" style="margin-top:12px">${esc(x.error)}</p></div>`
      : `<div class="card node"><h3>${title}<span class="st">Online</span></h3><dl>
          <dt>Role</dt><dd>${role}</dd><dt>Fiber</dt><dd>${esc(x.version)}</dd><dt>RPC</dt><dd>${esc(x.url)}</dd>
          <dt>Pubkey</dt><dd class="hash">${esc(x.pubkey)}</dd><dt>Peers</dt><dd>${x.peers}</dd></dl></div>`;
    const ch = n.fan.ok && n.fan.channels[0];
    let pipe = `<div class="pipe"><h3>No channel yet</h3><p>Run step 4 of the setup to open one.</p></div>`;
    if (ch) {
      const f = +ch.local, h = +ch.offeredHeld, c = +ch.remote, t = f + h + c || 1;
      pipe = `<div class="pipe">
        <h3>The channel between them</h3>
        <div class="bar" role="img" aria-label="Channel: ${f} CKB fan, ${h} CKB held, ${c} CKB creator"><i class="f" style="width:${(f / t) * 100}%"></i><i class="h" style="width:${(h / t) * 100}%"></i><i class="c" style="width:${(c / t) * 100}%"></i></div>
        <div class="legend"><span class="lf"><span><b>${f}</b>fan side</span></span><span class="lh"><span><b>${h}</b>held</span></span><span class="lc"><span><b>${c}</b>creator side</span></span></div>
        <p>${esc(ch.state)} · amounts in CKB</p></div>`;
    }
    $("#nodes").innerHTML = node(n.fan, "Fan wallet", "Pays DMs") + pipe + node(n.creator, "Creator node", "Holds, collects");
  }
  async function events() {
    const ev = await api("/api/events");
    $("#events").innerHTML = ev.map((e) => `<li class="k-${esc(e.kind)}"><time>${new Date(e.at).toLocaleTimeString("en-GB")}</time><span class="dot"></span><span>${esc(e.detail)} <a href="/m/${esc(e.msgId)}">View DM</a></span></li>`).join("") || `<li><span></span><span></span><span>No activity yet. Send a DM to watch each Fiber call appear here.</span></li>`;
  }
  nodes().catch(() => {}); events().catch(() => {}); setInterval(() => nodes().catch(() => {}), 3000); setInterval(() => events().catch(() => {}), 2000);
}
