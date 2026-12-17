# Holla: submission text

Copy these into the CKBoost quests. The fields follow the official list: summary, target audience and go-to-market, team, hosted interface, video, technical breakdown, roadmap, AI allowance.

## Project name
Holla

## One-liner
Pay to slide into a creator's DMs. They collect only by replying; if they don't, your payment comes back on its own.

## Links
- Repository: https://github.com/aremys/holla
- Always-on demo: https://claude.ai/artifact/WpB6xx4bkmd37P8MZoUzwG
- Video walkthrough (real testnet recording): https://x.com/RM_Shinigami/status/2133386182935404755
- Live testnet build (only while my PC is on): _add trycloudflare link from share-online.bat_
- Testnet proof: `evidence/testnet-runs.md` in the repo

## Team
Team name: Holla. Members: Heem (solo).

## Who it's for
Creators with a following (web3 creators, traders, founders, artists) whose DMs are flooded, and the brands, founders and fans who have one real question and need it to be seen.

## The problem
The DMs that matter get buried under spam. Paid inboxes exist, but the sender pays up front whether or not anyone answers, and the platform holds the money in between. So senders don't trust them, and creators don't use them.

## Early user validation (X poll, 17 Dec 2026)
- Public poll: https://x.com/RM_Shinigami/status/2133409963083206984 asking creators if they'd use paid DMs where they only get paid if they reply.
- At about 21:00 WAT on 17 Dec, with hours left to run: 6 votes, 100% yes, 103 views, 3 replies, all positive.
- Follow-up question: "would you put a holla link in your bio and what price would you set?"
  - @Tonyyofficial24 (web3 and tech UGC creator): would, at about $5, if it filters unnecessary DMs.
  - @StunnerJr: $50.
- Learnings: filtering is the main draw; creator prices vary 10x, so creators must set their own price (already supported); both asked for early access, which is the first onboarding list.
- Small sample: treated as an early signal, to be followed by onboarding these creators and interviewing 10 to 20 more.

## Market and product-market fit
- Every creator with a following has the same inbox problem: the messages that pay (brand deals, collabs, founders with a real question) arrive mixed with hundreds that don't, and there's no cheap signal to tell them apart.
- Paid-inbox products already exist (paid DMs, paid Q&A, "book a call" links), which shows senders will pay to be heard. Their weak point is trust: the sender pays up front whether or not they get an answer, and the platform holds the money.
- Holla fixes exactly that: the sender only pays if they get a reply, and nobody holds the money in between. That makes the "should I pay?" decision easy for the sender, and it makes creators look fair for putting a price on their time.
- First market: web3 creators, traders and founders on X. They already hold crypto, already get spammed, and already put links in their bios.

## User acquisition
1. Creators first: each creator who adds a Holla link to their bio brings their whole audience to the product. Start with 20 to 50 web3 creators I can reach directly, then crypto Telegram and X spaces hosts.
2. Every reply is a public proof point: creators can screenshot "replied and collected" as social proof, which brings in more senders.
3. Brands and agencies doing creator campaigns are natural repeat senders, because one Holla DM costs less than chasing a manager.
4. Later: a "DM me on Holla" button for creator link-in-bio pages.

## Business model
A small fee on collected payments only (for example 5%). Silence and refunds cost the sender nothing, so the fee only exists when value was delivered.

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

## What's real and what's simulated
- Real: two Fiber nodes (fnn v0.10.x) on CKB testnet, a real 1,000 CKB channel, real hold invoices, settle and cancel. The walkthrough video is a screen recording of that real setup.
- Simulated: the always-on hosted demo simulates both nodes in the browser, so judges can try every step at any time without my PC being on. The real build needs the nodes running (no shared public LSP is provided), so the live testnet link only works while my PC is on.

## What's simplified
- The "demo wallet" is a second Fiber node next to the creator's. The invoice is a standard Fiber invoice that any Fiber wallet with a route can pay.
- One creator per deployment.
- The reply window is shortened to minutes in demo mode (24 hours by default).

## Roadmap and go-to-market
1. **Now (hackathon):** one creator per deployment, demo fan wallet, CKB on testnet.
2. **Next 1 to 2 months:** multi-creator: anyone can sign up, connect their own Fiber node or a hosted one, and get a holla link. Fans pay from a browser wallet (fiber-js) instead of a second node.
3. **Then:** stablecoin pricing over Fiber (UDT channels) so prices read in dollars; reply proof signed by the creator's key so releasing the payment no longer depends on Holla's server.
4. **Go-to-market:** launch on mainnet with a first batch of web3 creators on X, then open to all creators with the 5% fee on collected payments only.

## AI allowance claim
AI tools were used for development, documentation and the video edit, as allowed by the hackathon rules.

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
