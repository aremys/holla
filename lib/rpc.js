// Minimal JSON-RPC client for a Fiber node (fnn v0.10.x).
let nextId = 1;

export class FiberRpc {
  constructor(url, label) {
    this.url = url;
    this.label = label;
  }

  async call(method, params = {}) {
    const body = { id: nextId++, jsonrpc: "2.0", method, params: [params] };
    let res;
    try {
      res = await fetch(this.url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20000),
      });
    } catch (e) {
      throw new Error(`${this.label} node is not reachable at ${this.url} (${e.cause?.code || e.message}). Is it running?`);
    }
    const json = await res.json();
    if (json.error) {
      const err = new Error(`${this.label} ${method}: ${json.error.message || JSON.stringify(json.error)}`);
      err.rpc = json.error;
      throw err;
    }
    return json.result;
  }

  nodeInfo() { return this.call("node_info", {}); }
  listChannels(pubkey) { return this.call("list_channels", pubkey ? { pubkey } : {}); }
  listPeers() { return this.call("list_peers", {}); }
  connectPeer(address) { return this.call("connect_peer", { address }); }
  openChannel(pubkey, fundingShannons) {
    return this.call("open_channel", { pubkey, funding_amount: hex(fundingShannons), public: false });
  }
  newHoldInvoice({ amountShannons, paymentHash, description, expirySec, finalExpiryDeltaMs }) {
    return this.call("new_invoice", {
      amount: hex(amountShannons),
      currency: "Fibt",
      description,
      payment_hash: paymentHash,
      hash_algorithm: "sha256",
      expiry: hex(expirySec),
      final_expiry_delta: hex(finalExpiryDeltaMs),
    });
  }
  getInvoice(paymentHash) { return this.call("get_invoice", { payment_hash: paymentHash }); }
  settleInvoice(paymentHash, preimage) {
    return this.call("settle_invoice", { payment_hash: paymentHash, payment_preimage: preimage });
  }
  cancelInvoice(paymentHash) { return this.call("cancel_invoice", { payment_hash: paymentHash }); }
  sendPayment(invoice) { return this.call("send_payment", { invoice }); }
  getPayment(paymentHash) { return this.call("get_payment", { payment_hash: paymentHash }); }
}

export const hex = (n) => "0x" + BigInt(n).toString(16);
export const big = (h) => (h === undefined || h === null ? 0n : BigInt(h));
export const SHANNONS = 100000000n;
export const ckb = (shannons) => {
  const s = BigInt(shannons);
  const whole = s / SHANNONS;
  const frac = (s % SHANNONS).toString().padStart(8, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac.slice(0, 4)}` : `${whole}`;
};
export const toShannons = (ckbAmount) => BigInt(Math.round(Number(ckbAmount) * 1e8));
