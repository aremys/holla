# Holla on CKB testnet: recorded runs

Exported from a real Holla server talking to two Fiber nodes (fnn v0.10.x) on CKB testnet.
Message text, replies and payment preimages are left out on purpose.

| # | Amount | Outcome | Invoice status | Fan payment | Held for | Payment hash |
|---|---|---|---|---|---|---|
| 1 | 30 CKB | Creator replied → `settle_invoice` → invoice **Paid** | Paid | Success | 82 s | `0xd2e0e0bfd8eac2a33994993ad36965089b85654157478601572562cb7de6eb58` |
| 2 | 20 CKB | Creator replied → `settle_invoice` → invoice **Paid** | Paid | Success | 56 s | `0xa6d6e15250a74822b8263ce2c829dc206c5d1edeb68f7a60c15accd42f0ab730` |
| 3 | 30 CKB | Reply window ended → `cancel_invoice` → invoice **Cancelled**, fan payment returned | Cancelled | Failed | 60 s | `0xdd860e6d1cc7942c2c6a03c76d39d41e4f8cf08f11fc950a3a1c37454e3cea70` |

On a refund, the fan node reports its payment as `Failed` (`InvoiceCancelled`). That is how Fiber shows that the held HTLC was removed and the amount went back to the fan's side of the channel.

## Timeline of every Fiber call

- 2026-12-17 00:52:47 UTC · DM 1 · Hold invoice for 30 CKB created on the creator's node (payment hash 0xd2e0e0bfd8…)
- 2026-12-17 00:53:32 UTC · DM 1 · Fan wallet sent 30 CKB over Fiber (status Created). The creator's node holds it.
- 2026-12-17 00:53:34 UTC · DM 1 · Payment of 30 CKB is locked in the channel (invoice Received). Reply window: 3 minutes.
- 2026-12-17 00:54:56 UTC · DM 1 · Creator replied. Preimage revealed to the creator's node: settle_invoice → payment collected.
- 2026-12-17 00:54:56 UTC · DM 1 · Invoice Paid: 30 CKB moved to the creator's side of the channel.
- 2026-12-17 01:03:53 UTC · DM 2 · Hold invoice for 20 CKB created on the creator's node (payment hash 0xa6d6e15250…)
- 2026-12-17 01:03:59 UTC · DM 2 · Fan wallet sent 20 CKB over Fiber (status Created). The creator's node holds it.
- 2026-12-17 01:04:00 UTC · DM 2 · Payment of 20 CKB is locked in the channel (invoice Received). Reply window: 60 seconds.
- 2026-12-17 01:04:55 UTC · DM 2 · Creator replied. Preimage revealed to the creator's node: settle_invoice → payment collected.
- 2026-12-17 01:04:56 UTC · DM 2 · Invoice Paid: 20 CKB moved to the creator's side of the channel.
- 2026-12-17 01:06:36 UTC · DM 3 · Hold invoice for 30 CKB created on the creator's node (payment hash 0xdd860e6d1c…)
- 2026-12-17 01:06:41 UTC · DM 3 · Fan wallet sent 30 CKB over Fiber (status Created). The creator's node holds it.
- 2026-12-17 01:06:43 UTC · DM 3 · Payment of 30 CKB is locked in the channel (invoice Received). Reply window: 60 seconds.
- 2026-12-17 01:07:43 UTC · DM 3 · Reply window ended: cancel_invoice → held payment released back to the fan.
- 2026-12-17 01:07:45 UTC · DM 3 · Refund complete: the fan's payment came back (fan payment status Failed).

## Invoices

The full Fiber invoice strings (`fibt…`) for each DM:

1. `fibt30000000001pccuuvw33c7gfw0pmm6vklazre7p5u789heqgd3cf7f4ww6gtehfxawk3vpt96gg369df2lgenn9l2azq0mzq5mt5cpyr2yrpcycqqd2ypxzv6e85j6tms3u8nj8z385dyvkulhfwzvxrsy8ufkl64lpx4mzenctagm37xuw6n0s0spzjmklhvgd30qu0empem3cqcgsv8yaqce7z7z72tznfrw6fvhglj75eepghutc6k4zqyws5qd94nfwhp42rfqkk9fksmuv54x05prt6cfcsg9hc4z7nzklqsn3qqgq664x89ctz993efx2nm25fv0fmma2q05jdrap3uhge9xtj92qqqg2zmwe`
2. `fibt20000000001pccuuvw33c7gfw0pmm6vk05sh5yd6a5dlrdty0pd6wqka7m6vtfg2u5vmje7jrj0umede7gw6evxzkffuxnh0mf64zlset7w9cvmreraz6efz8fhjpf0kvaagm8494jvmwdqg0292dnh32y989wt3kmzplj3kflsfenmc6na2wvzhylq3lkyzafm3hcw6ka9jcrwyk5hvucs6c858krdawwsznj9wfep8s7mplyyn0g85vt0ay25gwcqc46djedkssvjck54s77ze753tpfz84k6qmrj628c4t2tsmr0z5lyjgga67z734sd0v7sejt2x5ruwf386jd74jdrtsrg8yk03haxgxcqk8h6al`
3. `fibt30000000001pccuuvw33c7gfw0pmm6vk8gplnd6sca0c0zgu09mqaq93cnqv8pznnrl86wdywkr2q5knrzs3jet00m79g2cs8ykv4wy3ul6zttq3j2nmg99tm585e2eqp4v3a57kavvr200u3prj42m3xzdse2k7vwnsn8v29x0lm8a7x97gtmupvlt7q8ws9ge4h7deqtkkf8swdlxqgkv5e6ytkl2xq9vf3r4wk0tcv7p4d2zh5005guagxnqqnuzp3e8clzf4j9ha7ny4g04p6ec7dehnxj47wv9wq7r3pttm3h3sflv8hdjkn2ky86azndvz2h2y6yau99vapxjry9lrdkwr5uxnsmsqu9f5w6`
