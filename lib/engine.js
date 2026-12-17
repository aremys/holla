// Holla's message lifecycle on top of Fiber hold invoices.
//
//   awaiting_payment --(fan pays, TLC held by creator node)--> held
//   held --(creator replies, Holla reveals preimage: settle_invoice)--> collected
//   held --(reply window ends / creator declines: cancel_invoice)--> refunded
//   awaiting_payment --(invoice not paid in time)--> expired
//
// The money never sits with Holla. It stays locked inside the Fiber channel as a
// pending payment (TLC). Only the payment *secret* (preimage) is kept here, and it
// is released to the creator's node only when a reply is posted.
import crypto from "node:crypto";
import { FiberRpc, ckb, toShannons, big } from "./rpc.js";
import { load, save, saveSoon, log } from "./store.js";

export const creatorNode = new FiberRpc(process.env.CREATOR_RPC || "http://127.0.0.1:8227", "Creator");
export const fanNode = new FiberRpc(process.env.FAN_RPC || "http://127.0.0.1:8237", "Fan wallet");

const INVOICE_EXPIRY_SEC = 15 * 60;          // time the fan has to pay
const MIN_FINAL_DELTA_MS = 16 * 3600 * 1000; // Fiber minimum for final_expiry_delta
const SAFETY_MS = 6 * 3600 * 1000;           // keep the hold well inside the TLC expiry

export function windowSec() {
  const c = load().creator;
  return c.demoMode ? c.demoWindowSec : c.replyWindowSec;
}

export async function createMessage({ fromName, fromHandle, text, amountCkb }) {
  const d = load();
  const c = d.creator;
  const amount = Math.max(Number(amountCkb) || c.priceCkb, c.priceCkb);
  const preimage = "0x" + crypto.randomBytes(32).toString("hex");
  const paymentHash = "0x" + crypto.createHash("sha256").update(Buffer.from(preimage.slice(2), "hex")).digest("hex");
  const win = windowSec();
  const finalDelta = Math.max(MIN_FINAL_DELTA_MS, win * 1000 + SAFETY_MS);
  const inv = await creatorNode.newHoldInvoice({
    amountShannons: toShannons(amount),
    paymentHash,
    description: `Holla DM to @${c.handle}`,
    expirySec: INVOICE_EXPIRY_SEC,
    finalExpiryDeltaMs: finalDelta,
  });
  const m = {
    id: crypto.randomBytes(5).toString("hex"),
    createdAt: Date.now(),
    fromName: String(fromName || "Anonymous").slice(0, 60),
    fromHandle: String(fromHandle || "").replace(/^@/, "").slice(0, 40),
    text: String(text || "").slice(0, 1200),
    amountCkb: amount,
    paymentHash,
    preimage,
    invoice: inv.invoice_address,
    invoiceExpiresAt: Date.now() + INVOICE_EXPIRY_SEC * 1000,
    windowSec: win,
    status: "awaiting_payment",
    heldAt: null,
    deadline: null,
    reply: null,
    repliedAt: null,
    settledAt: null,
    refundedAt: null,
    refundReason: null,
    fanPayment: null,
    creatorInvoiceStatus: "Open",
    error: null,
  };
  d.messages.unshift(m);
  save();
  log("created", m.id, `Hold invoice for ${amount} CKB created on the creator's node (payment hash ${paymentHash.slice(0, 12)}…)`);
  return m;
}

export function getMessage(id) {
  return load().messages.find((m) => m.id === id);
}

// Demo fan wallet: a second local Fiber node pays the invoice over the channel.
export async function payFromDemoWallet(id) {
  const m = getMessage(id);
  if (!m) throw new Error("Message not found");
  if (m.status !== "awaiting_payment") throw new Error("This message is not waiting for payment");
  const r = await fanNode.sendPayment(m.invoice);
  m.fanPayment = { paymentHash: r.payment_hash, status: r.status, at: Date.now() };
  saveSoon();
  log("fan_paid", m.id, `Fan wallet sent ${m.amountCkb} CKB over Fiber (status ${r.status}). The creator's node holds it.`);
  return m;
}

export async function reply(id, text) {
  const m = getMessage(id);
  if (!m) throw new Error("Message not found");
  if (m.status !== "held") throw new Error(`Can't reply: message is ${m.status}`);
  if (Date.now() > m.deadline) throw new Error("The reply window has ended. This payment is being returned.");
  const t = String(text || "").trim();
  if (t.length < 2) throw new Error("Write a real reply to collect");
  m.reply = t.slice(0, 2000);
  m.repliedAt = Date.now();
  m.status = "settling";
  save();
  try {
    await creatorNode.settleInvoice(m.paymentHash, m.preimage);
    log("reply", m.id, `Creator replied. Preimage revealed to the creator's node: settle_invoice → payment collected.`);
  } catch (e) {
    m.status = "held";
    m.error = e.message;
    save();
    throw e;
  }
  return m;
}

export async function refund(id, reason) {
  const m = getMessage(id);
  if (!m) throw new Error("Message not found");
  if (m.status !== "held" && m.status !== "awaiting_payment") throw new Error(`Can't refund: message is ${m.status}`);
  const was = m.status;
  await creatorNode.cancelInvoice(m.paymentHash);
  m.status = was === "held" ? "refunding" : "expired";
  m.refundReason = reason;
  m.refundedAt = Date.now();
  save();
  log("refund", m.id, was === "held"
    ? `${reason === "declined" ? "Creator declined" : "Reply window ended"}: cancel_invoice → held payment released back to the fan.`
    : `Invoice cancelled before payment.`);
  return m;
}

// Poll both nodes and move messages through the lifecycle.
let ticking = false;
export async function tick() {
  if (ticking) return;
  ticking = true;
  const d = load();
  try {
    for (const m of d.messages) {
      if (["collected", "refunded", "expired", "failed"].includes(m.status)) continue;
      try {
        const inv = await creatorNode.getInvoice(m.paymentHash);
        m.creatorInvoiceStatus = inv.status;
        if (m.fanPayment) {
          try {
            const p = await fanNode.getPayment(m.fanPayment.paymentHash || m.paymentHash);
            m.fanPayment.status = p.status;
            if (p.failed_error) m.fanPayment.error = p.failed_error;
          } catch { /* fan node may be another wallet */ }
        }
        if (m.status === "awaiting_payment") {
          if (inv.status === "Received") {
            m.status = "held";
            m.heldAt = Date.now();
            m.deadline = m.heldAt + m.windowSec * 1000;
            log("held", m.id, `Payment of ${m.amountCkb} CKB is locked in the channel (invoice Received). Reply window: ${fmtDur(m.windowSec)}.`);
          } else if (inv.status === "Expired" || Date.now() > m.invoiceExpiresAt + 60000) {
            m.status = "expired";
            log("expired", m.id, "Nobody paid the invoice in time. Nothing was charged.");
          } else if (m.fanPayment?.status === "Failed") {
            m.status = "failed";
            m.error = m.fanPayment.error || "Payment failed";
            log("failed", m.id, `Fan payment failed: ${m.error}`);
          }
        } else if (m.status === "held") {
          if (Date.now() > m.deadline) await refund(m.id, "timeout");
        } else if (m.status === "settling") {
          if (inv.status === "Paid") {
            m.status = "collected";
            m.settledAt = Date.now();
            log("collected", m.id, `Invoice Paid: ${m.amountCkb} CKB moved to the creator's side of the channel.`);
          }
        } else if (m.status === "refunding") {
          const fanDone = !m.fanPayment || m.fanPayment.status === "Failed";
          if (inv.status === "Cancelled" && fanDone) {
            m.status = "refunded";
            log("refunded", m.id, `Refund complete: the fan's payment came back (fan payment status ${m.fanPayment?.status || "n/a"}).`);
          } else if (inv.status === "Cancelled" && Date.now() - m.refundedAt > 20000) {
            m.status = "refunded";
          }
        }
      } catch (e) {
        m.error = e.message;
      }
    }
  } finally {
    saveSoon();
    ticking = false;
  }
}

export function startPoller(ms = 2000) {
  setInterval(() => tick().catch(() => {}), ms);
}

export function stats() {
  const msgs = load().messages;
  const paid = msgs.filter((m) => ["held", "settling", "collected", "refunding", "refunded"].includes(m.status) || m.heldAt);
  const collected = msgs.filter((m) => m.status === "collected");
  const refunded = msgs.filter((m) => m.status === "refunded" || m.status === "refunding");
  const decided = collected.length + refunded.length;
  return {
    received: paid.length,
    waiting: msgs.filter((m) => m.status === "held").length,
    collectedCkb: collected.reduce((s, m) => s + m.amountCkb, 0),
    heldCkb: msgs.filter((m) => m.status === "held").reduce((s, m) => s + m.amountCkb, 0),
    refundedCkb: refunded.reduce((s, m) => s + m.amountCkb, 0),
    replyRate: decided ? Math.round((collected.length / decided) * 100) : null,
    medianReplyMin: (() => {
      const t = collected.filter((m) => m.repliedAt && m.heldAt).map((m) => (m.repliedAt - m.heldAt) / 60000).sort((a, b) => a - b);
      return t.length ? Math.round(t[Math.floor(t.length / 2)] * 10) / 10 : null;
    })(),
  };
}

export async function nodesSnapshot() {
  const out = {};
  for (const [k, n] of [["creator", creatorNode], ["fan", fanNode]]) {
    try {
      const info = await n.nodeInfo();
      const ch = await n.listChannels();
      out[k] = {
        ok: true,
        url: n.url,
        pubkey: info.pubkey,
        version: info.version,
        addresses: info.addresses,
        peers: Number(big(info.peers_count)),
        channels: (ch.channels || []).map((c) => ({
          id: c.channel_id,
          state: c.state?.state_name,
          peer: c.pubkey,
          local: ckb(big(c.local_balance)),
          remote: ckb(big(c.remote_balance)),
          offeredHeld: ckb(big(c.offered_tlc_balance)),
          receivedHeld: ckb(big(c.received_tlc_balance)),
          enabled: c.enabled,
        })),
      };
    } catch (e) {
      out[k] = { ok: false, url: n.url, error: e.message };
    }
  }
  return out;
}

export function fmtDur(sec) {
  if (sec < 120) return `${sec} seconds`;
  if (sec < 7200) return `${Math.round(sec / 60)} minutes`;
  return `${Math.round(sec / 3600)} hours`;
}
