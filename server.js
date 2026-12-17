import express from "express";
import { fileURLToPath } from "node:url";
const PUBLIC = fileURLToPath(new URL("./public", import.meta.url));
import { load, save } from "./lib/store.js";
import {
  createMessage, getMessage, payFromDemoWallet, reply, refund, tick, startPoller,
  stats, nodesSnapshot, windowSec, fmtDur,
} from "./lib/engine.js";
import { page } from "./lib/views.js";

const app = express();
app.use(express.json({ limit: "32kb" }));
app.use("/static", express.static(PUBLIC, { maxAge: 0 }));

const PIN = process.env.INBOX_PIN || ""; // optional: protect the creator inbox when sharing a public link
const guard = (req, res, next) => {
  if (!PIN) return next();
  if (req.get("x-holla-pin") === PIN || req.query.pin === PIN) return next();
  res.status(401).json({ error: "Inbox PIN required" });
};
const wrap = (fn) => async (req, res) => {
  try { res.json(await fn(req, res)); }
  catch (e) { res.status(400).json({ error: e.message }); }
};

const fanView = (m) => {
  if (!m) return null;
  const { preimage, ...rest } = m;
  return rest;
};

// ---------- pages ----------
const cr = () => load().creator;
app.get("/", (req, res) => res.send(page("home", { creator: cr() })));
app.get("/@:handle", (req, res) => {
  if (req.params.handle.toLowerCase() !== cr().handle.toLowerCase()) return res.redirect(`/@${cr().handle}`);
  res.send(page("profile", { handle: cr().handle, creator: cr() }));
});
app.get("/m/:id", (req, res) => res.send(page("message", { id: req.params.id, creator: cr() })));
app.get("/inbox", (req, res) => res.send(page("inbox", { creator: cr() })));
app.get("/under-the-hood", (req, res) => res.send(page("hood", { creator: cr() })));

// ---------- API ----------
app.get("/api/creator", wrap(() => {
  const c = load().creator;
  const queue = load().messages.filter((m) => m.status === "held").map((m) => m.amountCkb).sort((a, b) => b - a);
  return { ...c, windowSec: windowSec(), windowLabel: fmtDur(windowSec()), stats: stats(), queue };
}));

app.post("/api/messages", wrap(async (req) => {
  const { fromName, fromHandle, text, amountCkb } = req.body || {};
  if (!text || String(text).trim().length < 5) throw new Error("Write a message first (at least a few words).");
  const m = await createMessage({ fromName, fromHandle, text, amountCkb });
  return fanView(m);
}));

app.get("/api/messages/:id", wrap((req) => {
  const m = getMessage(req.params.id);
  if (!m) throw new Error("Message not found");
  return fanView(m);
}));

app.post("/api/messages/:id/pay-demo", wrap(async (req) => fanView(await payFromDemoWallet(req.params.id))));

app.get("/api/inbox", guard, wrap(() => {
  const msgs = load().messages.filter((m) => m.status !== "awaiting_payment" && m.status !== "expired" && m.status !== "failed");
  return { messages: msgs.map(fanView), stats: stats(), creator: load().creator, windowLabel: fmtDur(windowSec()) };
}));
app.post("/api/messages/:id/reply", guard, wrap(async (req) => fanView(await reply(req.params.id, req.body?.text))));
app.post("/api/messages/:id/decline", guard, wrap(async (req) => fanView(await refund(req.params.id, "declined"))));

app.post("/api/settings", guard, wrap((req) => {
  const c = load().creator;
  const b = req.body || {};
  if (b.name) c.name = String(b.name).slice(0, 40);
  if (b.handle) c.handle = String(b.handle).replace(/[^a-zA-Z0-9_]/g, "").slice(0, 20) || c.handle;
  if (b.bio !== undefined) c.bio = String(b.bio).slice(0, 200);
  if (b.priceCkb) c.priceCkb = Math.max(1, Math.min(10000, Number(b.priceCkb)));
  if (b.replyWindowHours) c.replyWindowSec = Math.round(Math.max(1, Math.min(72, Number(b.replyWindowHours))) * 3600);
  if (b.demoWindowSec) c.demoWindowSec = Math.max(30, Math.min(3600, Number(b.demoWindowSec)));
  if (b.demoMode !== undefined) c.demoMode = !!b.demoMode;
  save();
  return { ...c, windowSec: windowSec(), windowLabel: fmtDur(windowSec()) };
}));

app.get("/api/nodes", wrap(() => nodesSnapshot()));
app.get("/api/events", wrap(() => load().events.slice(0, 80)));

const PORT = Number(process.env.PORT || 3000);
app.listen(PORT, () => {
  console.log(`\n  Holla is running → http://localhost:${PORT}`);
  console.log(`  Creator inbox     → http://localhost:${PORT}/inbox`);
  console.log(`  Public DM page    → http://localhost:${PORT}/@${load().creator.handle}`);
  console.log(`  Under the hood    → http://localhost:${PORT}/under-the-hood\n`);
  tick().catch(() => {});
  startPoller(2000);
});
