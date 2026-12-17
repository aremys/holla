// Connects the fan wallet node to the creator node and opens a payment channel between them.
import crypto from "node:crypto";
import { FiberRpc, big, ckb, SHANNONS } from "../lib/rpc.js";
import { NODES, ok, info, fail, sleep } from "./common.js";

const AMOUNT = BigInt(process.argv[2] || 1000) * SHANNONS;
const creator = new FiberRpc(`http://127.0.0.1:${NODES.creator.rpc}`, "creator");
const fan = new FiberRpc(`http://127.0.0.1:${NODES.fan.rpc}`, "fan");

// Fiber's p2p peer id = base58(multihash sha2-256 of the node's compressed public key)
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function base58(buf) {
  let n = BigInt("0x" + Buffer.from(buf).toString("hex")), s = "";
  while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
  for (const b of buf) { if (b === 0) s = "1" + s; else break; }
  return s;
}
const peerIdOf = (pubkeyHex) => base58(Buffer.concat([Buffer.from([0x12, 0x20]), crypto.createHash("sha256").update(Buffer.from(pubkeyHex.replace(/^0x/, ""), "hex")).digest()]));

let ci;
try { ci = await creator.nodeInfo(); } catch { fail("The creator node isn't running. Start it with start-creator-node.bat."); }
try { await fan.nodeInfo(); } catch { fail("The fan wallet node isn't running. Start it with start-fan-node.bat."); }
const pk = ci.pubkey;
const channels = async () => (await fan.listChannels(pk)).channels || [];
const isReady = (c) => /READY/i.test(c?.state?.state_name || "");

if ((await channels()).some(isReady)) { ok("A channel between the two nodes is already open. You're set: start-holla.bat"); process.exit(0); }

console.log("\nOpening a Fiber channel: fan wallet -> creator\n");
const fromInfo = (ci.addresses || []).map((a) => a.match(/\/p2p\/(\w+)/)?.[1]).find(Boolean);
const address = `/ip4/127.0.0.1/tcp/${NODES.creator.p2p}/p2p/${fromInfo || peerIdOf(pk)}`;
info("Creator address: " + address);

const connected = async () => {
  try { const p = await fan.listPeers(); return (p.peers || []).some((x) => (x.pubkey || "").replace(/^0x/, "") === pk.replace(/^0x/, "")); }
  catch { return false; }
};
let linked = await connected();
for (let i = 0; i < 6 && !linked; i++) {
  try { await fan.connectPeer(address); await sleep(4000); if (!(await connected())) { linked = true; break; } } catch (e) { info("connect_peer: " + e.message); }
  for (let j = 0; j < 5 && !linked; j++) { await sleep(2000); linked = await connected(); }
}
if (!linked) fail("The fan wallet couldn't connect to the creator node. Close both node windows, start them again, wait 30 seconds and run this step again.");
ok("Fan wallet connected to the creator node");

if (!(await channels()).some((c) => !/CLOSED/i.test(c.state?.state_name || ""))) {
  let opened = false, lastErr = "";
  for (let i = 0; i < 12 && !opened; i++) {
    try { const r = await fan.openChannel(pk, AMOUNT); opened = true; ok(`Channel requested with ${ckb(AMOUNT)} CKB (${r.temporary_channel_id || "pending"})`); }
    catch (e) { lastErr = e.message; if (/Init|feature/i.test(e.message)) { info("Waiting for the nodes to finish saying hello..."); await sleep(5000); } else break; }
  }
  if (!opened) fail("open_channel failed: " + lastErr + "\n    If it mentions balance or capacity, run step3-fund-nodes.bat again.");
} else info("A channel is already being opened, waiting for it");

info("Waiting for the funding transaction to confirm on CKB testnet. This usually takes 1 to 5 minutes...");
const t0 = Date.now();
for (;;) {
  const ch = (await channels())[0];
  const st = ch?.state?.state_name || "none";
  if (isReady(ch)) {
    ok(`Channel ready. Fan side ${ckb(big(ch.local_balance))} CKB, creator side ${ckb(big(ch.remote_balance))} CKB`);
    console.log("\n  Next: double-click start-holla.bat\n");
    break;
  }
  info(`${Math.round((Date.now() - t0) / 1000)}s  state: ${st}`);
  if (Date.now() - t0 > 15 * 60e3) fail("The channel isn't ready after 15 minutes. Leave both nodes running and run this step again.");
  await sleep(10000);
}
