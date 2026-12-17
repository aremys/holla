# Running Holla on your Windows PC

Holla runs two real Fiber nodes on CKB testnet on your computer. One is the creator node (you) and the other is a fan wallet that pays. Do the steps in order, once. After that you only need steps 2, 5 and 6 each time you restart.

## Before you start

1. Install **Node.js LTS** from https://nodejs.org (click the big green LTS button, then next, next, finish).
2. Right-click the `holla.zip` file you downloaded, then **Properties**. If you see an **Unblock** box at the bottom, tick it and press OK. This stops Windows from blocking the Fiber program.
3. Right-click the zip, choose **Extract All**, and extract it to `C:\holla`.

## Step 1: Prepare the two nodes

Open `C:\holla` and double-click **step1-prepare-nodes.bat**.

This creates a `nodes` folder with a fresh testnet key for each node, plus two new files: `start-creator-node.bat` and `start-fan-node.bat`.

## Step 2: Start both nodes

Double-click **start-creator-node.bat**, then **start-fan-node.bat**. Each one opens a black window full of log lines. Leave both windows open.

If Windows Firewall asks about `fnn.exe`, tick **Private networks** and press **Allow**.

## Step 3: Fund both nodes from the faucet

Double-click **step3-fund-nodes.bat**. It prints two addresses that start with `ckt1`.

1. Open https://faucet.nervos.org
2. Paste the **creator** address and claim the testnet CKB.
3. Paste the **fan wallet** address and claim again.

The faucet gives 10,000 testnet CKB per address once every 24 hours, which is plenty for both nodes. The window checks the balances every 15 seconds and tells you when both nodes have enough. This usually takes a minute or two.

## Step 4: Open the payment channel

Double-click **step4-open-channel.bat**. It connects the fan wallet to the creator node and opens a 1,000 CKB channel between them. It waits until the channel is ready on chain, which usually takes 1 to 5 minutes. When it prints **Channel ready**, you're set up.

## Step 5: Start Holla

Double-click **start-holla.bat**. It asks you to choose an inbox PIN; pick any number you'll remember. Your browser then opens http://localhost:3000.

- Home page: the pitch and a demo you can click.
- `/@heem`: the page fans use to send you a paid DM.
- **Creator inbox**: your inbox. Enter your PIN, then reply to collect or pass to return the payment.
- **How it works**: the two live nodes, the channel balance and a live log of every Fiber call.

## Step 6 (optional): Share a public link

Double-click **share-online.bat** while Holla is running. After a few seconds it shows a line like `https://some-words.trycloudflare.com`. Anyone can open that link while your PC, both nodes and Holla stay on. Use it for the "hosted product" link in the submission.

## Try the full flow

1. Open `/@heem`, write a message, attach 20 CKB and press **Send with payment held**.
2. On the next page, press **Pay 20 CKB with the demo wallet**. The seal turns mango: the payment is held in the channel.
3. Open the **Creator inbox** in another tab and reply. The payment settles to the creator and the seal turns green.
4. Send a second DM and press **Pass and return it**, or wait for the reply window to end. The payment is cancelled and returns to the fan, and the seal turns coral.

Demo mode is on by default, so the reply window is 3 minutes rather than 24 hours. You can change it in the inbox settings.

## If something goes wrong

| What you see | What to do |
|---|---|
| "node isn't running" | Start the matching `start-...-node.bat` and keep its window open. |
| Node window closes straight away | Open it again and read the last red line. If it mentions `contracts context` or a connection error, your internet couldn't reach the CKB testnet. Try again in a minute. |
| Balance stays at 0 | Check that you pasted the full `ckt1...` address into the faucet. Faucet payments can take a minute to arrive. |
| Channel not ready after 15 minutes | Keep both nodes running and double-click step 4 again. It picks up where it stopped. |
| Inbox says PIN required | Type the PIN you chose in step 5. |

Keep the `nodes` folder private: it holds the keys for both testnet wallets.
