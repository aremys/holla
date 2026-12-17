// DEV ONLY: a simulated pair of Fiber nodes (creator :8227, fan :8237) that mimic
// fnn v0.10 hold-invoice behaviour, so Holla's logic can be tested without CKB testnet.
// Never used in the real demo.
import http from "node:http";
import crypto from "node:crypto";

const hex = (n) => "0x" + BigInt(n).toString(16);
const S = 100000000n;
const creatorPub = "02" + crypto.randomBytes(32).toString("hex");
const fanPub = "03" + crypto.randomBytes(32).toString("hex");
const channel = { id: "0x" + crypto.randomBytes(32).toString("hex"), fan: 1000n * S, creator: 0n, held: 0n };
const invoices = new Map(); // hash -> {amount,status,preimage}
const payments = new Map(); // hash -> {status}

const sha = (h) => "0x" + crypto.createHash("sha256").update(Buffer.from(h.slice(2), "hex")).digest("hex");

function handle(role, method, p) {
  switch (method) {
    case "node_info":
      return { version: "0.10.1-mock", commit_hash: "mock", pubkey: role === "creator" ? creatorPub : fanPub,
        addresses: [`/ip4/127.0.0.1/tcp/${role === "creator" ? 8228 : 8238}/p2p/Qm${role}`], chain_hash: "0x0",
        peers_count: "0x1", channel_count: "0x1", pending_channel_count: "0x0",
        default_funding_lock_script: { code_hash: "0x9bd7e06f3ecf4be0f2fcd2188b23f1b9fcc88e5d4b65a8637b17723bbda3cce8", hash_type: "type", args: "0x" + crypto.createHash("sha256").update(role).digest("hex").slice(0, 40) } };
    case "list_channels": {
      const mine = role === "fan";
      return { channels: [{ channel_id: channel.id, pubkey: mine ? creatorPub : fanPub, state: { state_name: "CHANNEL_READY", state_flags: "" }, enabled: true,
        local_balance: hex(mine ? channel.fan : channel.creator), remote_balance: hex(mine ? channel.creator : channel.fan),
        offered_tlc_balance: hex(mine ? channel.held : 0n), received_tlc_balance: hex(mine ? 0n : channel.held) }] };
    }
    case "list_peers": return { peers: [] };
    case "connect_peer": case "open_channel": return {};
    case "new_invoice": {
      if (role !== "creator") throw new Error("only creator issues invoices in mock");
      const hash = p.payment_hash;
      invoices.set(hash, { amount: BigInt(p.amount), status: "Open", expiresAt: Date.now() + Number(BigInt(p.expiry)) * 1000 });
      return { invoice_address: "fibt1mock" + hash.slice(2) + "x" + crypto.randomBytes(40).toString("hex"), invoice: { data: { payment_hash: hash } } };
    }
    case "get_invoice": {
      const inv = invoices.get(p.payment_hash);
      if (!inv) throw new Error("invoice not found");
      if (inv.status === "Open" && Date.now() > inv.expiresAt) inv.status = "Expired";
      return { status: inv.status, invoice_address: "", invoice: {} };
    }
    case "send_payment": {
      const hash = "0x" + p.invoice.slice(9, 9 + 64);
      const inv = invoices.get(hash);
      if (!inv || inv.status !== "Open") throw new Error("invoice not payable");
      if (channel.fan < inv.amount) throw new Error("insufficient balance");
      channel.fan -= inv.amount; channel.held += inv.amount;
      payments.set(hash, { status: "Inflight" });
      setTimeout(() => { inv.status = "Received"; }, 1200);
      return { payment_hash: hash, status: "Inflight" };
    }
    case "get_payment": {
      const pay = payments.get(p.payment_hash);
      if (!pay) throw new Error("payment not found");
      return { payment_hash: p.payment_hash, status: pay.status, failed_error: pay.status === "Failed" ? "IncorrectOrUnknownPaymentDetails" : undefined };
    }
    case "settle_invoice": {
      const inv = invoices.get(p.payment_hash);
      if (!inv) throw new Error("invoice not found");
      if (sha(p.payment_preimage) !== p.payment_hash) throw new Error("preimage does not match hash");
      setTimeout(() => { inv.status = "Paid"; channel.held -= inv.amount; channel.creator += inv.amount; payments.get(p.payment_hash).status = "Success"; }, 800);
      return null;
    }
    case "cancel_invoice": {
      const inv = invoices.get(p.payment_hash);
      if (!inv) throw new Error("invoice not found");
      const wasHeld = inv.status === "Received";
      inv.status = "Cancelled";
      if (wasHeld) setTimeout(() => { channel.held -= inv.amount; channel.fan += inv.amount; payments.get(p.payment_hash).status = "Failed"; }, 800);
      return { status: "Cancelled" };
    }
  }
  throw new Error("method not mocked: " + method);
}

for (const [role, port] of [["creator", 8227], ["fan", 8237]]) {
  http.createServer((req, res) => {
    let b = ""; req.on("data", (c) => (b += c));
    req.on("end", () => {
      const j = JSON.parse(b);
      let out;
      try { out = { jsonrpc: "2.0", id: j.id, result: handle(role, j.method, j.params?.[0] || {}) }; }
      catch (e) { out = { jsonrpc: "2.0", id: j.id, error: { code: -1, message: e.message } }; }
      res.setHeader("content-type", "application/json"); res.end(JSON.stringify(out));
    });
  }).listen(port, () => console.log(`mock ${role} fnn on :${port}`));
}
