// Shows each node's testnet address and checks its CKB balance until both are funded.
import { FiberRpc, big, ckb } from "../lib/rpc.js";
import { scriptToAddress } from "../lib/address.js";
import { NODES, CKB_RPC, ok, info, fail, sleep } from "./common.js";

const NEED = { creator: 500n * 100000000n, fan: 1500n * 100000000n };
async function capacity(script) {
  const r = await fetch(CKB_RPC, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ id: 1, jsonrpc: "2.0", method: "get_cells_capacity", params: [{ script, script_type: "lock" }] }) });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message);
  return big(j.result?.capacity);
}
const nodes = {};
for (const [name, n] of Object.entries(NODES)) {
  const rpc = new FiberRpc(`http://127.0.0.1:${n.rpc}`, name);
  let infoRes;
  try { infoRes = await rpc.nodeInfo(); } catch { fail(`The ${name} node isn't running. Start it with start-${name}-node.bat and try again.`); }
  const lock = infoRes.default_funding_lock_script;
  nodes[name] = { lock, address: scriptToAddress(lock, true) };
}
console.log("\nFund both nodes from the CKB testnet faucet: https://faucet.nervos.org/\n");
for (const [name, x] of Object.entries(nodes)) {
  console.log(`  ${name === "creator" ? "Creator node" : "Fan wallet  "}  needs ${ckb(NEED[name])} CKB or more`);
  console.log(`  \x1b[1m${x.address}\x1b[0m\n`);
}
console.log("Paste each address into the faucet and claim. Checking balances every 15 seconds (Ctrl+C to stop)...\n");
for (;;) {
  const line = [];
  let all = true;
  for (const [name, x] of Object.entries(nodes)) {
    try {
      const c = await capacity(x.lock);
      line.push(`${name}: ${ckb(c)} CKB`);
      if (c < NEED[name]) all = false;
    } catch (e) { line.push(`${name}: can't check (${e.message})`); all = false; }
  }
  info(new Date().toLocaleTimeString("en-GB") + "  " + line.join("   "));
  if (all) { ok("Both nodes are funded. Next: npm run setup:channel"); break; }
  await sleep(15000);
}
