# BotArena — Replayable Sealed-Bid Duels

![make.fun](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)
![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/Diamondpeter/botarena-v2-entry/rank.svg)
![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/Diamondpeter/botarena-v2-entry/reward.svg)

Entry for the [make.fun BotArena bounty](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b).

Open `game/index.html` in desktop Chrome — no build step, no network.

## The duel
30 sealed-bid delivery orders (size 1–5, ceiling 8–28), each bot starts with
24 capacity, cost is 3 points per unit. A bid is valid only above cost, at or
below the ceiling, with enough capacity left. Lowest valid bid wins, Seat 1
wins ties (shown on screen), winner spends capacity and earns bid − cost.
The same 30 orders are played twice with seats swapped; higher total wins.

## Screens
Arena (live duel, play/pause/step), Replay (from seed, why won/lost, log hash),
Leaderboard (round-robin, both seat orders, 3/1 points), Version comparison
(X vs Y vs the same 3 opponents/seeds, changed orders listed), Developer
(bot interface + JSON duel-log export/import with hash check).

## Bot interface
A bot is a JavaScript function `bid(visibleState)` returning an integer bid
or `null` to pass. Visible state: order index/size/ceiling, your remaining
capacity, orders left, scores so far, seat, and the duel seed. To add a bot,
add an entry to `BOTS` in `game/src/bots.js` with a name and a `bid` function;
it joins the arena pickers and the leaderboard automatically. Bots must be
deterministic: same seed + same bots = identical duel log.
