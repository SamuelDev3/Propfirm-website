---
title: "Prop Firm Daily Drawdown Rules Explained: A Complete Guide for Traders in 2026"
slug: "blogsprop-firm-daily-drawdown-rules"
date: "2022-07-21"
updated: "2026-12-28"
category: "Risk Management"
description: "Technical breakdown of balance-based, equity-based, and trailing daily drawdown rules in 2026, with worked $100K dollar examples and midnight server resets."
keywords: "prop firm daily drawdown rules, balance vs equity drawdown, trailing daily drawdown explained, midnight server reset prop firm, 100k drawdown math"
image: "/assets/images/blog-risk-management.jpg"
imageAlt: "Technical diagram showing balance-based versus equity-based daily drawdown calculations on a $100,000 account"
readTime: "8 min read"
---

More prop firm evaluations end due to **daily drawdown breaches** than total loss violations—and an astonishing share of those breaches happen to traders who were actually *up* in profit earlier that very same morning. The culprit is misunderstanding how a specific firm computes its daily loss limit across closed balance, floating equity, and midnight server resets. Mastering the exact dollar math below will protect your account from one of trading's most avoidable traps.

## The Three Daily Drawdown Formulas Used in 2026

Every proprietary trading firm relies on one of three calculation engines to enforce its daily loss ceiling (commonly 4% or 5%):

### 1. Balance-Based Daily Drawdown (Most Forgiving)
The daily breach level is calculated strictly from your **starting balance at server midnight** (e.g., 00:00 CE(S)T or 00:00 UTC+2/3). Intraday floating profits do *not* raise your daily breach floor—though floating losses *do* count against it in real time.

### 2. Equity-Based Daily Drawdown (Higher of Balance or Equity at Midnight)
At the daily rollover, the server compares your closed **Balance** and your live **Equity** (if holding overnight positions) and calculates the 5% daily limit from whichever figure is *higher*. Furthermore, some strict equity-based firms monitor **intraday peak equity** rather than just midnight snapshots.

### 3. Intraday Trailing Daily Drawdown (Strictest)
Your daily floor trails upward tick-by-tick behind your highest unrealized intraday equity peak. Letting a big open winner retrace sharply without taking partials can breach the daily limit while your account is still solidly green for the day.

> "Never assume a +$3,000 morning profit gives you $8,000 of downside room—unless you have verified in writing whether your firm uses balance-based or peak-equity daily drawdown."

## Worked Dollar Examples on a $100,000 Account (5% Daily Limit = $5,000)

Suppose your $100,000 account starts the trading day flat at **$100,000 Balance / $100,000 Equity**. During London session, a Gold trade surges to **+$3,500 unrealized profit** (Equity peaks at **$103,500**), then violently reverses before you close it. Look at where your breach floor sits under each rule model:

| Daily Drawdown Model | Starting Midnight Reference | Peak Intraday Equity | Exact Daily Breach Floor | Remaining Drop Allowed From $103,500 Peak |
| :--- | :--- | :--- | :--- | :--- |
| **Balance-Based (Midnight Balance)** | $100,000 | $103,500 | **$95,000** (fixed all day) | $8,500 drop before breach |
| **Higher-of Midnight (Overnight Hold)** | $102,000 Equity @ 00:00 | $103,500 | **$97,000** ($102K − $5K) | $6,500 drop before breach |
| **Intraday Trailing Equity (5% Peak)** | $100,000 | $103,500 | **$98,500** ($103.5K − $5K) | **$5,000 drop (breached at -$1.5K net!)** |

Look closely at the third row: under an intraday trailing daily model, your account gets **terminated at $98,500**—only -$1,500 below starting balance—purely because floating equity touched $103,500 earlier in the session.

## The Midnight Rollover Trap Explained

Even on standard **Higher-of Midnight Equity/Balance** firms (like FTMO and The5ers), holding profitable swing trades across server midnight introduces a hidden hazard:

1. You buy EUR/USD at 14:00 and finish the day holding **+$4,000 unrealized profit** at 23:59 server time (Balance = $100,000, Equity = $104,000).
2. At 00:00 server rollover, the system locks **$104,000** as your new daily reference point. Your 5% daily breach floor jumps instantly to **$99,000** ($104,000 − $5,000).
3. At 01:30 Asian session, a thin-liquidity spread spike drops your open trade back to breakeven ($100,000) and dips -$1,100 (Equity = $98,900). **Account breached**—even though your total closed loss was barely 1.1%!

**Practical Fix:** Either take partial profits / flatten intraday winners before server rollover (typically 5:00 PM EST / 00:00 MT5 server time), or keep stop-losses tucked cleanly inside your newly reset daily floor before midnight strikes.

## Protecting Against Spread Spikes, Swaps, and Commissions

Daily drawdown monitors include **commissions, overnight swaps, and live bid/ask spreads**—not just chart mid-prices. At 5:00 PM New York rollover, broker spreads on GBP crosses and Gold routinely widen 5x to 15x for several minutes. If your equity sits at -4.4% heading into rollover, normal spread widening alone can print -5.1% for three seconds and trigger an irreversible automated breach.

Always enforce an **internal daily hard stop at 40% to 50% of the firm's official limit** (e.g., stopping at -2.0% on a 5% daily rule). For deeper risk-management blueprints, explore [a smarter approach to funded trading challenges](/policy/prop-firm-passing-service-a-smarter-approach-to-funded-trading-challenges) and [our professional prop firm passing service guide](/policy/professional-prop-firm-passing-service-your-guide-to-funded-trading-challenges).

## Daily Drawdown Safety Checklist

- [ ] Verified exact daily drawdown type (Balance-based, Higher-of Midnight, or Intraday Trailing).
- [ ] Converted the firm's server midnight reset time into your local clock and set a daily alert 15 minutes prior.
- [ ] Configured a personal daily stop-out at ≤2.0% on a 5% limit (or ≤1.2% on a 3% limit).
- [ ] Accounted for round-turn commissions and rollover spread expansion before leaving positions open overnight.
- [ ] Matched your drawdown tolerance to the right structured plan on our [packages page](/packages).

## Have a Tricky Drawdown Rule You Want Verified?

Unsure how your prop firm calculates daily equity resets? Contact us via the [contact page](/contact) or send your firm's rule link directly—no account or sign-up required—on [Telegram](https://t.me/mypropfirmpassingservice) or [WhatsApp](https://wa.me/447308310816).

---

**Risk Disclaimer:** Leveraged trading involves rapid price fluctuations, spread widening, and slippage that can trigger automated daily drawdown closures without warning. Worked dollar examples are educational illustrations; always confirm the exact live calculation formula inside your prop firm's official dashboard and FAQ before trading.
