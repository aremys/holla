# Holla

**Pay to slide into a creator's DMs. They collect only by replying. If they don't reply in time, the payment goes back to you on its own.**

Built for the Nervos Community Catalyst **"Show Me the Use Case: Fiber Network Product Hackathon"** (4–18 Dec 2026). Every Holla DM is a [Fiber](https://github.com/nervosnetwork/fiber) hold invoice on CKB testnet.

| | |
|---|---|
| Always-on demo | https://claude.ai/artifact/WpB6xx4bkmd37P8MZoUzwG (both nodes simulated in the browser, so judges can click through every step at any time) |
| Video walkthrough | https://x.com/RM_Shinigami/status/2133386182935404755 (real screen recording of the testnet run) |
| Testnet proof | [evidence/testnet-runs.md](evidence/testnet-runs.md): three real DMs, two paid on reply, one returned on timeout |

## The problem

Creators with a following get buried in DMs. The messages that matter (a brand deal, a founder with a real question) sit under hundreds of "gm pls follow back". Paid inboxes exist, but they charge the sender up front, so the sender pays even when nobody answers, and the platform holds the money in between.

## What Holla does

1. **You write a DM and attach an amount**, say 20 CKB. The creator sets the minimum.
2. **Your payment locks in a Fiber channel.** It has left your balance, but it isn't the creator's yet.
3. **The creator replies → they collect it.** They are paid for the answer, nothing else.
4. **The creator passes or stays silent → it comes back to you.** There's no refund to request and no support ticket.

The creator's inbox is sorted by what people attached, so the serious messages rise to the top. Spam disappears because nobody pays to send it.

## Why Fiber, and why it only works here

A paid DM is a small payment that has to stay in limbo until a person decides. Fiber hold invoices are built for exactly that:

- **Hold invoice:** Holla creates the invoice with only a payment hash (`new_invoice` with `payment_hash`, no preimage). When the fan pays, the creator's node holds the HTLC and the invoice turns `Received`. The money sits in the channel, owned by neither side yet.
- **Reply = `settle_invoice`.** When the creator replies, Holla hands the preimage to the creator's node and the invoice turns `Paid`.
- **Silence or pass = `cancel_invoice`.** The HTLC is removed and the amount flows back to the fan's side of the channel.
- **Fees are close to zero and it settles in about a second.** On-chain, a 20 CKB message would not be worth sending. On a channel it is.

```
fan wallet ──(Fiber channel)──▶ creator node
   send_payment                 new_invoice(payment_hash)   → invoice Open
                                HTLC arrives                → invoice Received  (held)
                                creator replies → settle_invoice(preimage) → Paid
                                no reply / pass → cancel_invoice           → Cancelled, fan refunded
```

## Trust model (honest)

- **Holla never holds funds.** The money only ever sits in the Fiber channel between the fan and the creator.
- **Holla holds the payment secret (preimage)** and releases it only when a reply is posted. It is never sent to the browser.
- **If Holla disappears, the fan still gets their money back.** The held HTLC has an expiry (`final_expiry_delta`, at least 16 hours plus the reply window). Without the preimage the creator can't claim it, so it times out back to the fan.
- **What a fan has to trust:** that Holla won't release the preimage without a reply. A later version can move that check into the creator's client, or prove the reply with a signature.

## Run it

Windows, step by step, no coding needed: see [SETUP.md](SETUP.md).

Two programs are too big for the repo. Put them in place before step 1:
- `fnn/fnn.exe` and `fnn/fnn-cli.exe`: the Fiber node, v0.10.x, from https://github.com/nervosnetwork/fiber/releases
- `tools/cloudflared.exe` (only for the public link): from https://github.com/cloudflare/cloudflared/releases

Any OS, with two `fnn` nodes running (creator RPC on 8227, fan on 8237) and a channel between them:

```
npm install
INBOX_PIN=1234 npm start      # http://localhost:3000
```

Without nodes, for UI work: `npm run dev:mock` in one terminal and `npm start` in another.

After a few real DMs, `npm run proof` writes `evidence/testnet-runs.md` (payment hashes, statuses and timings, no message text or preimages).

| Env var | Default | Meaning |
| --- | --- | --- |
| `CREATOR_RPC` | `http://127.0.0.1:8227` | Creator node RPC |
| `FAN_RPC` | `http://127.0.0.1:8237` | Demo fan wallet node RPC |
| `INBOX_PIN` | none | PIN for the creator inbox and settings |
| `PORT` | `3000` | Web port |
| `HOLLA_DB` | `data/holla.json` | Where messages are stored |

## Pages

- `/`: the pitch, with a clickable demo of both endings
- `/@heem`: the public page fans use to write a paid DM
- `/m/:id`: the sender's view of one DM, with the invoice and a live status seal
- `/inbox`: the creator's inbox (PIN), sorted by amount, with reply-to-collect and pass-to-return
- `/under-the-hood`: both live nodes, the channel balance (fan side, held, creator side) and a log of every Fiber call

## Code layout

- `lib/rpc.js`: Fiber JSON-RPC client (`new_invoice`, `send_payment`, `get_invoice`, `settle_invoice`, `cancel_invoice`, `list_channels`, …)
- `lib/engine.js`: the DM lifecycle (awaiting payment → held → collected or refunded), polled every 2 s, with a guard so a late reply and a timeout can't both win
- `lib/store.js`: small JSON file store, so it installs cleanly on Windows
- `lib/views.js`, `public/`: pages, styles and client script
- `setup/`: prepare two nodes, fund them from the faucet, open the channel
- `dev/mock-fnn.js`: simulated nodes for development only
- `tools/export-proof.js`: writes the testnet evidence file

## What's simplified for the hackathon

- "Pay with the demo wallet" uses a second Fiber node run next to the creator's. The invoice is a normal Fiber invoice that any Fiber wallet with a route can pay.
- One creator per deployment, protected by a PIN.
- Demo mode shortens the reply window from 24 hours to 1 to 3 minutes so the whole flow fits in a demo.

## What's next

- Multi-creator: every creator runs or connects their own node and gets a `holla.to/@name` link.
- Pay in stablecoins over Fiber (UDT channels) so prices read in dollars.
- Reply proof signed by the creator's key, so the preimage release no longer depends on Holla.
- Browser wallet payments (fiber-js) so fans don't need a node.

## License

MIT
