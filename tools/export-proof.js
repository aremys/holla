// Writes evidence/testnet-runs.md from data/holla.json: every DM's Fiber payment hash,
// final invoice status and timings. Leaves out preimages, message text and replies.
// Usage: node tools/export-proof.js
import fs from "node:fs";
import path from "node:path";

const FILE = process.env.HOLLA_DB || path.resolve("data/holla.json");
const d = JSON.parse(fs.readFileSync(FILE, "utf8"));
const t = (ms) => (ms ? new Date(ms).toISOString().replace("T", " ").slice(0, 19) + " UTC" : "–");
const secs = (a, b) => (a && b ? `${Math.round((b - a) / 1000)} s` : "–");

const done = d.messages.filter((m) => ["collected", "refunded"].includes(m.status)).reverse();
const outcome = (m) =>
  m.status === "collected" ? "Creator replied → `settle_invoice` → invoice **Paid**"
  : m.refundReason === "declined" ? "Creator passed → `cancel_invoice` → invoice **Cancelled**, fan payment returned"
  : "Reply window ended → `cancel_invoice` → invoice **Cancelled**, fan payment returned";

let md = `# Holla on CKB testnet: recorded runs

Exported from a real Holla server talking to two Fiber nodes (fnn v0.10.x) on CKB testnet.
Message text, replies and payment preimages are left out on purpose.

| # | Amount | Outcome | Invoice status | Fan payment | Held for | Payment hash |
|---|---|---|---|---|---|---|
`;
done.forEach((m, i) => {
  const end = m.settledAt || m.refundedAt;
  md += `| ${i + 1} | ${m.amountCkb} CKB | ${outcome(m)} | ${m.creatorInvoiceStatus} | ${m.fanPayment?.status || "–"} | ${secs(m.heldAt, end)} | \`${m.paymentHash}\` |\n`;
});

md += `\nOn a refund, the fan node reports its payment as \`Failed\` (\`InvoiceCancelled\`). That is how Fiber shows that the held HTLC was removed and the amount went back to the fan's side of the channel.\n`;
md += `\n## Timeline of every Fiber call\n\n`;
const ids = new Set(done.map((m) => m.id));
for (const e of [...d.events].reverse().filter((e) => ids.has(e.msgId))) {
  md += `- ${t(e.at)} · DM ${done.findIndex((m) => m.id === e.msgId) + 1} · ${e.detail}\n`;
}
md += `\n## Invoices\n\nThe full Fiber invoice strings (\`fibt…\`) for each DM:\n\n`;
done.forEach((m, i) => { md += `${i + 1}. \`${m.invoice}\`\n`; });

fs.mkdirSync("evidence", { recursive: true });
fs.writeFileSync("evidence/testnet-runs.md", md);
console.log(`Wrote evidence/testnet-runs.md (${done.length} runs)`);
