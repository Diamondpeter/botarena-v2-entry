// Built-in deterministic bots. Bot interface: bid(visibleState) -> integer bid | null (pass).
// visibleState: {seed, leg, seat, orderIndex, ordersLeft, size, ceiling, cost,
//   capacityLeft, opponentCapacityLeft, score, opponentScore}

const clampBid = (bid, s) => (bid > s.cost && bid <= s.ceiling && s.capacityLeft >= s.size ? bid : null);

function sprintBotBid(s) { return clampBid(s.cost + 1, s); } // volume: cheapest valid
function margeBotBid(s) { // margin: only fat orders
  const bid = Math.min(s.ceiling, s.cost + 4 + s.size);
  return s.ceiling - s.cost >= 5 ? clampBid(bid, s) : null;
}
function taktikBotBid(s) { // adapts to capacity vs orders left
  const pressure = s.capacityLeft / Math.max(1, s.ordersLeft);
  const margin = pressure > 1.2 ? 1 : pressure > 0.7 ? 3 : 6;
  return clampBid(Math.min(s.ceiling, s.cost + margin), s);
}
function taktikV2BotBid(s) { // v2: also reads opponent capacity + ceiling headroom
  const pressure = s.capacityLeft / Math.max(1, s.ordersLeft);
  let margin = pressure > 1.2 ? 1 : pressure > 0.7 ? 2 : 5;
  if (s.opponentCapacityLeft < s.size) margin += 4; // unopposed: charge more
  if (s.ceiling - s.cost <= 2) margin = 1; // thin order: take it cheap or lose it
  return clampBid(Math.min(s.ceiling, s.cost + margin), s);
}
function zufallFixBotBid(s) { // seeded pseudo-random, fully deterministic
  const rnd = seededRandom(s.seed * 1000 + s.leg * 100 + s.orderIndex * 7 + s.seat);
  if (rnd() < 0.15) return null;
  return clampBid(s.cost + 1 + Math.floor(rnd() * Math.max(1, s.ceiling - s.cost)), s);
}
function sparsamBotBid(s) { // hoards capacity for late big orders
  if (s.ordersLeft > 10 && s.size < 4) return null;
  return clampBid(Math.min(s.ceiling, s.cost + 2), s);
}
const BOTS = [
  { name: 'Sprint', blurb: 'cost+1 volume', bid: sprintBotBid },
  { name: 'Marge', blurb: 'fat margins only', bid: margeBotBid },
  { name: 'Taktik', blurb: 'capacity-aware', bid: taktikBotBid },
  { name: 'Taktik v2', blurb: 'reads opponent too', bid: taktikV2BotBid },
  { name: 'Zufall-fix', blurb: 'seeded random', bid: zufallFixBotBid },
  { name: 'Sparsam', blurb: 'late hoarder', bid: sparsamBotBid },
];
const botByName = (name) => BOTS.find(b => b.name === name) || BOTS[0];
