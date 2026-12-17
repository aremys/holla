// Creates two Fiber node folders (creator + fan wallet), their keys, configs and start files.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ROOT, NODES, ok, info, fail, exists } from "./common.js";

const win = process.platform === "win32";
const bin = path.join(ROOT, "fnn", win ? "fnn.exe" : "fnn");
const template = path.join(ROOT, "fnn", "config", "testnet", "config.yml");
if (!exists(bin)) fail(`Fiber node program not found at ${bin}`);
if (!exists(template)) fail(`Testnet config not found at ${template}`);
const base = fs.readFileSync(template, "utf8");

console.log("\nPreparing two Fiber nodes on CKB testnet\n");
for (const [name, n] of Object.entries(NODES)) {
  const dir = path.join(ROOT, "nodes", name);
  fs.mkdirSync(path.join(dir, "ckb"), { recursive: true });
  const cfg = base
    .replace('listening_addr: "/ip4/0.0.0.0/tcp/8228"', `listening_addr: "/ip4/0.0.0.0/tcp/${n.p2p}"`)
    .replace('listening_addr: "127.0.0.1:8227"', `listening_addr: "127.0.0.1:${n.rpc}"`)
    .replace("announce_listening_addr: true", "announce_listening_addr: true\n  announced_node_name: \"holla-" + name + "\"");
  fs.writeFileSync(path.join(dir, "config.yml"), cfg);
  const key = path.join(dir, "ckb", "key");
  if (!exists(key)) { fs.writeFileSync(key, crypto.randomBytes(32).toString("hex")); ok(`${name}: new key created`); }
  else ok(`${name}: key already exists, kept it`);

  const title = name === "creator" ? "Holla creator node" : "Holla fan wallet node";
  if (win) {
    fs.writeFileSync(path.join(ROOT, `start-${name}-node.bat`), [
      "@echo off", `title ${title} (port ${n.rpc})`, `cd /d "%~dp0"`,
      `set FIBER_SECRET_KEY_PASSWORD=${n.password}`,
      "set RUST_LOG=info",
      "set FIBER_AUTO_ACCEPT_CHANNEL_CKB_FUNDING_AMOUNT=10000000000",
      `"fnn\\fnn.exe" -c "nodes\\${name}\\config.yml" -d "nodes\\${name}"`,
      "echo.", "echo The node stopped. Read the lines above for the reason.", "pause", "",
    ].join("\r\n"));
  } else {
    const sh = path.join(ROOT, `start-${name}-node.sh`);
    fs.writeFileSync(sh, `#!/bin/sh\ncd "$(dirname "$0")"\nexport FIBER_SECRET_KEY_PASSWORD=${n.password} RUST_LOG=info FIBER_AUTO_ACCEPT_CHANNEL_CKB_FUNDING_AMOUNT=10000000000\n./fnn/fnn -c nodes/${name}/config.yml -d nodes/${name}\n`);
    fs.chmodSync(sh, 0o755);
  }
  info(`config: nodes/${name}/config.yml  (RPC ${n.rpc}, P2P ${n.p2p})`);
}
console.log(`\nDone. Next: start both nodes (${win ? "double-click start-creator-node.bat and start-fan-node.bat" : "./start-creator-node.sh and ./start-fan-node.sh"}), then run: npm run setup:fund\n`);
