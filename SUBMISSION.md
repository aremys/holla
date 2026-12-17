# Holla: submission text

Copy these into the CKBoost submission form. Fill in the three links marked _add_ first.

## Project name
Holla

## One-liner
Pay to slide into a creator's DMs. They collect only by replying; if they don't, your payment comes back on its own.

## Links
- Repository: _add GitHub link_
- Always-on demo: https://claude.ai/artifact/WpB6xx4bkmd37P8MZoUzwG
- Video walkthrough: _add YouTube or X link_
- Live testnet build (only while my PC is on): _add trycloudflare link from share-online.bat_
- Testnet proof: `evidence/testnet-runs.md` in the repo

## Who it's for
Creators with a following (web3 creators, traders, founders, artists) whose DMs are flooded, and the brands, founders and fans who have one real question and need it to be seen.

## The problem
The DMs that matter get buried under spam. Paid inboxes exist, but the sender pays up front whether or not anyone answers, and the platform holds the money in between. So senders don't trust them, and creators don't use them.

## How it works
1. The sender writes a DM and attaches an amount (the creator sets the minimum).
2. The payment locks in a Fiber channel. It has left the sender's balance but isn't the creator's yet.
3. The creator replies, and the payment goes to them.
4. The creator passes or the reply window ends, and the payment goes back to the sender automatically.

The creator's inbox is sorted by amount attached, so serious messages come first.

## How it uses Fiber
Every DM is a Fiber hold invoice. Holla generates a random preimage, keeps it on the server, and creates the invoice on the creator's node with only the payment hash (`new_invoice` with `payment_hash`). When the fan pays (`send_payment`), the creator's node holds the HTLC and the invoice turns `Received`. A reply makes Holla call `settle_invoice` with the preimage (invoice `Paid`). A pass or a timeout makes it call `cancel_invoice` (invoice `Cancelled`), and the amount returns to the fan's side of the channel.

Holla never holds funds. If the Holla server vanished, the fan would still be safe: without the preimage the creator can't claim the HTLC, so it expires back to the fan.

This only makes sense on a payment channel. A 20 CKB message isn't worth an on-chain transaction, and the payment needs to wait in a "held" state until a human decides. Hold invoices give exactly that, with fees close to zero and about one second to settle.

## What's working
- Two real Fiber nodes (fnn v0.10.x) on CKB testnet, a 1,000 CKB channel between them, and the full flow: create, hold, settle on reply, cancel on pass or timeout.
- Recorded testnet runs: two DMs paid on reply and one returned on timeout, with payment hashes and timings (`evidence/testnet-runs.md`).
- Creator inbox with PIN, pricing and reply-window settings, and an "Under the hood" page showing both nodes, the live channel balance and every Fiber call.
- One-click Windows setup scripts (prepare nodes, fund from the faucet, open the channel, start, share a public link).
- An always-on browser demo with simulated nodes, so judges can try both endings at any time.

## What's simplified
- The "demo wallet" is a second Fiber node next to the creator's. The invoice is a standard Fiber invoice that any Fiber wallet with a route can pay.
- One creator per deployment.
- The reply window is shortened to minutes in demo mode (24 hours by default).

## What's next
Multi-creator links, stablecoin pricing over Fiber, browser wallet payments with fiber-js, and a reply proof signed by the creator so the preimage release no longer depends on Holla.

## Team
Solo: Heem (@heem). AI tools were used for development and documentation.

---

## X posts (in my voice, all lowercase)

**Launch post**

slide into their dms. pay only if they reply.

built holla for the @NervosNetwork fiber hackathon. you attach ckb to a dm, it locks in a fiber channel, the creator collects only by answering. no reply = it comes back to you. nobody holds your money in between.

try it 👇

**Thread follow-up 1**

how it works: every dm is a fiber hold invoice.

reply → settle_invoice → creator gets paid
silence → cancel_invoice → money flows back to you

ran it on ckb testnet. 2 dms paid on reply, 1 came back on timeout. receipts in the repo.

**Thread follow-up 2**

why fiber? a 20 ckb dm isn't worth an onchain tx, and the money has to wait while a human decides. payment channels make that instant and almost free.

creators: your inbox gets sorted by what people attached, and "gm pls follow back" dies because nobody pays to send it.

**Short version (under 280 characters)**

your dms are flooded. holla fixes it: people attach ckb to a message, it locks in a fiber channel, you collect only by replying. ignore it and it goes back to them automatically. built on @NervosNetwork fiber 🔒
