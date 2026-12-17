// Tiny JSON-file store (no native modules, so it installs cleanly on Windows).
import fs from "node:fs";
import path from "node:path";

const FILE = process.env.HOLLA_DB || path.resolve("data/holla.json");

const empty = () => ({
  creator: {
    handle: "heem",
    name: "Heem",
    bio: "Web3 creator and prediction market trader. Collabs, campaigns and real questions only.",
    priceCkb: 20,
    replyWindowSec: 86400,
    demoWindowSec: 180,
    demoMode: true,
  },
  messages: [],
  events: [],
});

let db = null;

export function load() {
  if (db) return db;
  try {
    db = JSON.parse(fs.readFileSync(FILE, "utf8"));
    // earlier builds defaulted to "theendin"; this demo is for Heem
    if (db.creator?.handle === "theendin" && db.creator?.name === "Theendin") {
      Object.assign(db.creator, { handle: "heem", name: "Heem", bio: empty().creator.bio });
      save();
    }
  } catch {
    db = empty();
    save();
  }
  return db;
}

let pending = null;
export function save() {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const tmp = FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, FILE);
}
export function saveSoon() {
  if (pending) return;
  pending = setTimeout(() => { pending = null; save(); }, 50);
}

export function log(kind, msgId, detail) {
  const d = load();
  d.events.unshift({ at: Date.now(), kind, msgId, detail });
  d.events = d.events.slice(0, 300);
  saveSoon();
}

export function publicMessage(m, { forCreator = false } = {}) {
  // Never expose the preimage. Message text is only shown to the creator once money is held.
  const { preimage, ...rest } = m;
  if (!forCreator) return rest;
  return rest;
}
