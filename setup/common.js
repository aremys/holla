import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const NODES = {
  creator: { rpc: 8227, p2p: 8228, password: "holla-creator-node" },
  fan: { rpc: 8237, p2p: 8238, password: "holla-fan-wallet" },
};
export const CKB_RPC = "https://testnet.ckbapp.dev/";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const ok = (t) => console.log("  \x1b[32m✔\x1b[0m " + t);
export const info = (t) => console.log("    " + t);
export const fail = (t) => { console.log("\n  \x1b[31m✖ " + t + "\x1b[0m\n"); process.exit(1); };
export const exists = (p) => fs.existsSync(p);
