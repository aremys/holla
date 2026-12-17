const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const initial = (n) => (n === "You" ? `<svg viewBox="0 0 24 24" width="55%" height="55%" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" fill="currentColor"/></svg>` : esc((n || "?").trim()[0]?.toUpperCase() || "?"));

export function page(kind, data = {}) {
  const c = data.creator || { name: "Heem", handle: "heem", priceCkb: 20 };
  const titles = {
    home: "Holla: slide in, pay only if they reply",
    profile: `Message ${c.name} on Holla`,
    message: "Your Holla DM",
    inbox: "Holla inbox",
    hood: "How Holla uses Fiber",
  };
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titles[kind])}</title>
<meta name="description" content="Pay to slide into a creator's DMs. They collect only by replying; otherwise your payment unlocks back to you. Built on Nervos Fiber.">
<link rel="preload" href="/static/fonts/familjen-grotesk-latin-700-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/static/holla.css">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='18' fill='%233324F5'/><circle cx='44' cy='44' r='12' fill='%23FFB000'/></svg>">
</head>
<body data-page="${kind}" data-id="${esc(data.id || "")}" class="pg-${kind}">
<header class="top">
  <a class="logo" href="/" aria-label="Holla home"><span class="logo-mark" aria-hidden="true"><i></i></span>holla</a>
  <nav>
    <a href="/@${esc(c.handle)}" class="${kind === "profile" ? "on" : ""}">Send a DM</a>
    <a href="/inbox" class="${kind === "inbox" ? "on" : ""}">Inbox</a>
    <a href="/under-the-hood" class="${kind === "hood" ? "on" : ""}">Under the hood</a>
    <span class="net" id="net" title="Fiber node status"><i></i><span>Checking Fiber…</span></span>
  </nav>
</header>
<main id="app">${body(kind, c)}</main>
<footer class="foot"><span>Holla runs on Nervos Fiber, CKB testnet.</span><a href="/under-the-hood">See the live channel</a></footer>
<script src="/static/app.js"></script>
</body></html>`;
}

// The signature element: the channel between sender and creator, with the payment as a coin on it.
export const railHtml = ({ state = "held", amount = 20, from = "You", to = "Heem", tag = "", size = "" }) => `
  <div class="rail st-${state} ${size}" data-rail>
    <div class="rail-end">${`<span class="ava">${initial(from)}</span>`}<small>${esc(from)}</small></div>
    <div class="rail-line" aria-hidden="true">
      <i class="rail-track"></i>
      <span class="coin"><svg viewBox="0 0 40 40"><circle class="trk" cx="20" cy="20" r="17"/><circle class="arc" cx="20" cy="20" r="17" pathLength="100"/></svg><b>${amount}</b><em>CKB</em></span>
    </div>
    <div class="rail-end">${`<span class="ava cr">${initial(to)}</span>`}<small>${esc(to)}</small></div>
    <p class="rail-tag">${esc(tag)}</p>
  </div>`;

function body(kind, c) {
  const name = esc(c.name), handle = esc(c.handle), price = Number(c.priceCkb) || 20;

  if (kind === "home") return `
  <section class="hero">
    <div class="hero-in">
      <div class="hero-copy">
        <h1>Slide into<br>their DMs.<br><span>Pay only if<br>they reply.</span></h1>
        <p class="lede">Attach a payment to your message. The creator collects it only by answering. Silence sends it straight back to you, and nobody ever holds your money in between.</p>
        <div class="cta-row">
          <a class="btn btn-mango" href="/@${handle}">Message ${name}</a>
          <a class="btn btn-line" href="/inbox">I'm the creator</a>
        </div>
      </div>
      <div class="stage" id="demo" aria-live="polite">
        <div class="stage-card">
          <div class="bubble from" id="demo-msg"><span class="who">Ada · @ada_builds</span>Loved your thread on prediction markets. Can you review our campaign brief before Friday?</div>
          ${railHtml({ state: "wait", amount: price, from: "Ada", to: c.name, tag: "Ada attaches " + price + " CKB", size: "lg" })}
          <div class="bubble to" id="demo-reply" hidden><span class="who">${name}</span>Yes, send it over. Notes tonight.</div>
          <div class="stage-ctrl" role="group" aria-label="Try both endings">
            <button class="pill-btn" data-demo="reply">${name} replies</button>
            <button class="pill-btn" data-demo="ignore">${name} ignores it</button>
            <button class="pill-btn ghost" data-demo="reset" hidden>Play again</button>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="band">
    <h2>One payment, three places it can be.</h2>
    <p class="band-lede">Every Holla DM is a Fiber hold invoice. The money moves along the payment channel you see here, and only the creator's reply decides which way.</p>
    <div class="states">
      <article>${railHtml({ state: "held", amount: price, from: "You", to: c.name, size: "sm" })}<h3>Sent: held in the channel</h3><p>Your payment leaves your balance and locks in the channel. It isn't the creator's yet.</p></article>
      <article>${railHtml({ state: "paid", amount: price, from: "You", to: c.name, size: "sm" })}<h3>Reply: it goes to them</h3><p>Answering releases the lock to the creator. They're paid for the reply, nothing else.</p></article>
      <article>${railHtml({ state: "back", amount: price, from: "You", to: c.name, size: "sm" })}<h3>Silence: it comes back</h3><p>If the window ends or they pass, the lock opens back to you. No refund to ask for.</p></article>
    </div>
  </section>

  <section class="duo">
    <div><h3>For people reaching out</h3><p>Brands, founders, fans with one real question. Your DM lands in a short, serious inbox, sorted by what you attached. Ignored means refunded.</p></div>
    <div><h3>For creators</h3><p>Put your Holla link in your bio. Get paid for the time you spend answering, and watch "gm pls follow back" disappear, because nobody pays to send it.</p></div>
  </section>`;

  if (kind === "profile") return `
  <section class="profile">
    <aside class="card who-card" id="profile">
      <span class="ava xl">${initial(c.name)}</span>
      <h1>${name}</h1>
      <p class="handle">@${handle}</p>
      <p class="bio">${esc(c.bio || "")}</p>
      <dl class="facts" id="facts">
        <div><dt>Price</dt><dd>${price} CKB</dd></div>
        <div><dt>Reply rate</dt><dd>–</dd></div>
        <div><dt>Replies within</dt><dd>–</dd></div>
      </dl>
    </aside>
    <form class="card composer" id="compose" autocomplete="off">
      <h2>Write to ${name}</h2>
      <label class="msg">Your message<textarea id="f-text" maxlength="1200" rows="5" placeholder="Say exactly what you want. Clear messages get replies." required></textarea><span class="count" id="f-count">0 / 1200</span></label>
      <div class="who-row">
        <label>Your name<input id="f-name" maxlength="60" placeholder="Ada Obi" required></label>
        <label><span>X handle <small>(optional)</small></span><input id="f-handle" maxlength="40" placeholder="@ada_builds"></label>
      </div>
      <fieldset class="amounts">
        <legend>Attach</legend>
        <div class="amt-row" id="amt-row"></div>
        <label class="amt-custom" hidden id="amt-custom-wrap">Amount in CKB<input id="f-amount" type="number" min="${price}" step="1" inputmode="numeric" value="${price}"></label>
        <p class="rank" id="f-rank"></p>
      </fieldset>
      ${railHtml({ state: "wait", amount: price, from: "You", to: c.name, size: "sm", tag: "" })}
      <button class="btn btn-cobalt wide" id="f-send" type="submit">Send with ${price} CKB held</button>
      <p class="fine" id="f-terms"></p>
      <p class="err" id="f-err" role="alert"></p>
    </form>
  </section>`;

  if (kind === "message") return `<section class="thread-page" id="msg"><div class="card skel-card"></div></section>`;

  if (kind === "inbox") return `
  <section class="inbox">
    <header class="inbox-head">
      <div>
        <h1 id="ib-title">${name}'s inbox</h1>
        <p class="sub" id="ib-sub">Paid DMs, highest first. Reply to collect.</p>
      </div>
      <dl class="ledger" id="stats"></dl>
    </header>
    <div class="inbox-grid">
      <div>
        <div class="tabs" id="tabs" role="tablist">
          <button role="tab" data-tab="held" class="on">Waiting <span id="t-held"></span></button>
          <button role="tab" data-tab="collected">Replied</button>
          <button role="tab" data-tab="refunded">Returned</button>
        </div>
        <div id="list" class="queue"></div>
      </div>
      <aside class="card settings" id="settings">
        <h3>Your Holla link</h3>
        <p class="fine">Put it in your bio. People who use it pay only if you reply.</p>
        <div class="linkbox"><a id="my-link" href="#"></a><button class="btn btn-quiet sm" id="copy-link" type="button">Copy</button></div>
        <details class="prefs">
          <summary>Profile and pricing</summary>
          <label>Name<input id="s-name"></label>
          <label>Handle<input id="s-handle"></label>
          <label>Bio<textarea id="s-bio" rows="3"></textarea></label>
          <div class="pair"><label>Price (CKB)<input id="s-price" type="number" min="1"></label><label>Reply window (hours)<input id="s-hours" type="number" min="1" max="72"></label></div>
          <label class="check"><input type="checkbox" id="s-demo"> Demo mode, with a reply window of <input id="s-demosec" type="number" min="30" max="3600" class="tiny"> seconds</label>
          <button class="btn btn-ink sm" id="s-save" type="button">Save changes</button>
          <p class="fine" id="s-msg" role="status"></p>
        </details>
      </aside>
    </div>
  </section>`;

  if (kind === "hood") return `
  <section class="hood">
    <h1>Two Fiber nodes.<br>One channel. No middleman.</h1>
    <p class="lede">This demo runs two real Fiber nodes on CKB testnet. The fan wallet pays, the creator node receives, and one payment channel joins them. Each DM is a <b>hold invoice</b>: the payment waits in the channel as a pending HTLC. A reply makes Holla give the payment secret to the creator's node (<code>settle_invoice</code>). A pass or silence makes it call <code>cancel_invoice</code>, and the amount flows back.</p>
    <div class="wire" id="nodes"><div class="card skel-card"></div></div>
    <h2>Every Fiber call, live</h2>
    <ol class="log" id="events"></ol>
  </section>`;
  return "";
}
