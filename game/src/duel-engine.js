// BotArena duel engine: deterministic sealed-bid delivery orders.
// Rules: 30 orders, size 1-5, ceiling 8-28, 24 capacity each, cost 3/unit.
// Valid bid: integer, above cost, at/below ceiling, enough capacity.
// Lowest valid bid wins; Seat 1 wins ties; winner earns bid - cost.
// The same 30 orders play twice, seats swapped; higher total wins.
const ORDERS_PER_DUEL = 30;
const START_CAPACITY = 24;
const COST_PER_UNIT = 3;

function seededRandom(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
function ordersForSeed(seed) {
  const rnd = seededRandom(seed * 2654435761);
  return Array.from({ length: ORDERS_PER_DUEL }, (_, i) => ({
    index: i + 1, size: 1 + Math.floor(rnd() * 5), ceiling: 8 + Math.floor(rnd() * 21),
  }));
}
function isValidBid(bid, order, capacityLeft) {
  return Number.isInteger(bid) && bid > COST_PER_UNIT * order.size &&
    bid <= order.ceiling && capacityLeft >= order.size;
}
function whyBidWonOrLost(row, seat) {
  const me = seat === 1 ? row.bid1 : row.bid2, other = seat === 1 ? row.bid2 : row.bid1;
  const myValid = seat === 1 ? row.valid1 : row.valid2, otherValid = seat === 1 ? row.valid2 : row.valid1;
  if (row.winnerSeat === 0) return 'No valid bid — order went to nobody.';
  if (row.winnerSeat === seat) {
    if (!otherValid) return `Won: your ${me} was the only valid bid.`;
    if (me === other) return `Won on Seat 1 tie priority at ${me}.`;
    return `Won: ${me} undercut ${other}; profit ${me - COST_PER_UNIT * row.size}.`;
  }
  if (!myValid) return me == null ? 'Lost: you passed.' : `Lost: ${me} was invalid (cost ${COST_PER_UNIT * row.size}, ceiling ${row.ceiling}).`;
  if (me === other) return `Lost on Seat 1 tie priority at ${me}.`;
  return `Lost: ${other} undercut your ${me}.`;
}
function playLeg(orders, botSeat1, botSeat2, seed, leg) {
  const cap = [START_CAPACITY, START_CAPACITY], score = [0, 0], rows = [];
  for (const order of orders) {
    const state = (seat) => ({
      seed, leg, seat, orderIndex: order.index, ordersLeft: ORDERS_PER_DUEL - order.index + 1,
      size: order.size, ceiling: order.ceiling, cost: COST_PER_UNIT * order.size,
      capacityLeft: cap[seat - 1], opponentCapacityLeft: cap[2 - seat],
      score: score[seat - 1], opponentScore: score[2 - seat],
    });
    const bid1 = botSeat1.bid(state(1)), bid2 = botSeat2.bid(state(2));
    const valid1 = isValidBid(bid1, order, cap[0]), valid2 = isValidBid(bid2, order, cap[1]);
    let winnerSeat = 0;
    if (valid1 && valid2) winnerSeat = bid1 <= bid2 ? 1 : 2;
    else if (valid1) winnerSeat = 1; else if (valid2) winnerSeat = 2;
    let profit = 0;
    if (winnerSeat) {
      const bid = winnerSeat === 1 ? bid1 : bid2;
      profit = bid - COST_PER_UNIT * order.size;
      cap[winnerSeat - 1] -= order.size; score[winnerSeat - 1] += profit;
    }
    rows.push({ leg, index: order.index, size: order.size, ceiling: order.ceiling,
      bid1: bid1 ?? null, bid2: bid2 ?? null, valid1, valid2, winnerSeat, profit,
      capacity1: cap[0], capacity2: cap[1], score1: score[0], score2: score[1] });
  }
  return { rows, score, capacity: cap };
}
function runDuel(botA, botB, seed) {
  const orders = ordersForSeed(seed);
  const leg1 = playLeg(orders, botA, botB, seed, 1);
  const leg2 = playLeg(orders, botB, botA, seed, 2); // seats swapped
  const totalA = leg1.score[0] + leg2.score[1], totalB = leg1.score[1] + leg2.score[0];
  const log = { format: 'botarena-duel-log/v1', seed, botA: botA.name, botB: botB.name,
    orders, leg1: leg1.rows, leg2: leg2.rows, totalA, totalB,
    winner: totalA > totalB ? botA.name : totalB > totalA ? botB.name : 'Draw' };
  log.hash = duelLogHash(log);
  return log;
}
function duelLogHash(log) {
  const text = JSON.stringify([log.seed, log.botA, log.botB, log.leg1, log.leg2, log.totalA, log.totalB]);
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    h1 = Math.imul(h1 ^ text.charCodeAt(i), 0x01000193) >>> 0;
    h2 = Math.imul(h2 + text.charCodeAt(i), 31) >>> 0;
  }
  return (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).slice(0, 12);
}
function exportDuelLogJson(log) { return JSON.stringify(log, null, 1); }
function importDuelLogJson(text) {
  const log = JSON.parse(text);
  if (log.format !== 'botarena-duel-log/v1') throw new Error('Not a BotArena duel log.');
  if (duelLogHash(log) !== log.hash) throw new Error('Hash mismatch — log was altered.');
  return log;
}
function roundRobinLeaderboard(bots, seeds = [42, 7, 99]) {
  const table = new Map(bots.map(b => [b.name, { name: b.name, w: 0, d: 0, l: 0, pts: 0, score: 0, duels: 0 }]));
  for (let i = 0; i < bots.length; i++) for (let j = i + 1; j < bots.length; j++)
    for (const seed of seeds) {
      const log = runDuel(bots[i], bots[j], seed);
      const a = table.get(bots[i].name), b = table.get(bots[j].name);
      a.score += log.totalA; b.score += log.totalB; a.duels++; b.duels++;
      if (log.totalA > log.totalB) { a.w++; b.l++; a.pts += 3; }
      else if (log.totalB > log.totalA) { b.w++; a.l++; b.pts += 3; }
      else { a.d++; b.d++; a.pts++; b.pts++; }
    }
  return [...table.values()].map(r => ({ ...r, avg: (r.score / r.duels).toFixed(1) }))
    .sort((x, y) => y.pts - x.pts || y.score - x.score);
}
function compareBotVersions(botX, botY, opponents, seeds = [42, 7, 99]) {
  let totalX = 0, totalY = 0; const changed = [];
  for (const opp of opponents) for (const seed of seeds) {
    const lx = runDuel(botX, opp, seed), ly = runDuel(botY, opp, seed);
    totalX += lx.totalA; totalY += ly.totalA;
    for (const leg of ['leg1', 'leg2']) for (let k = 0; k < ORDERS_PER_DUEL; k++) {
      const rx = lx[leg][k], ry = ly[leg][k];
      const wx = leg === 'leg1' ? rx.winnerSeat === 1 : rx.winnerSeat === 2;
      const wy = leg === 'leg1' ? ry.winnerSeat === 1 : ry.winnerSeat === 2;
      if (wx !== wy) changed.push({ opponent: opp.name, seed, leg: leg === 'leg1' ? 1 : 2,
        order: rx.index, size: rx.size, ceiling: rx.ceiling,
        xBid: leg === 'leg1' ? rx.bid1 : rx.bid2, yBid: leg === 'leg1' ? ry.bid1 : ry.bid2,
        xWon: wx, yWon: wy });
    }
  }
  return { totalX, totalY, diff: totalY - totalX, changed };
}
