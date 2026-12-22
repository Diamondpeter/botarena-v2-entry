// BotArena screens: Arena live duel, Replay from seed, Leaderboard,
// Version comparison, Developer bot interface + duel-log export/import.

const app = document.getElementById('app');
const tabs = document.getElementById('tabs');
const SCREENS = ['Arena', 'Replay', 'Leaderboard', 'Compare', 'Developer'];
let screen = new URLSearchParams(location.search).get('screen') || 'Arena';
let duel = runDuel(botByName('Taktik'), botByName('Sprint'), 42);
let step = 17, playing = null; // step = orders revealed in leg 1 view (0..60 across legs)

const allRows = () => [...duel.leg1, ...duel.leg2];
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function botOptions(sel) { return BOTS.map(b => `<option ${b.name === sel ? 'selected' : ''}>${b.name}</option>`).join(''); }
function seedHashBanner() {
  return `<div class="big">Seed <b>${duel.seed}</b> · Log hash <b>${duel.hash}</b></div>`;
}
function scoreCards(upto) {
  const rows = allRows().slice(0, upto);
  const last = rows[rows.length - 1];
  const aScore = rows.reduce((n, r) => n + (r.leg === 1 ? (r.winnerSeat === 1 ? r.profit : 0) : (r.winnerSeat === 2 ? r.profit : 0)), 0);
  const bScore = rows.reduce((n, r) => n + (r.leg === 1 ? (r.winnerSeat === 2 ? r.profit : 0) : (r.winnerSeat === 1 ? r.profit : 0)), 0);
  const capA = last ? (last.leg === 1 ? last.capacity1 : last.capacity2) : 24;
  const capB = last ? (last.leg === 1 ? last.capacity2 : last.capacity1) : 24;
  const card = (name, score, cap, seatNote) => `<div class="card"><h2>${esc(name)} <span class="mut">${seatNote}</span></h2>
    <div class="score">${score} pts</div><div>Capacity left ${cap}/24</div>
    <div class="bar"><i style="width:${cap / 24 * 100}%"></i></div></div>`;
  return `<div class="cards">${card(duel.botA, aScore, capA, '(Seat 1 leg 1)')}${card(duel.botB, bScore, capB, '(Seat 1 leg 2)')}</div>`;
}
function orderTable(upto, focus) {
  const rows = allRows().slice(0, upto).slice(-9);
  return `<table><tr><th>Leg</th><th>#</th><th>Size</th><th>Ceiling</th><th>Seat 1 bid</th><th>Seat 2 bid</th><th>Winner</th><th>Profit</th><th>Cap 1/2</th><th>Score 1–2</th></tr>` +
    rows.map((r, i) => `<tr class="${upto - rows.length + i === focus ? 'now' : ''}">
      <td>${r.leg}</td><td>${r.index}</td><td>${r.size}</td><td>${r.ceiling}</td>
      <td>${r.bid1 ?? 'pass'}${r.valid1 ? '' : ' ✗'}</td><td>${r.bid2 ?? 'pass'}${r.valid2 ? '' : ' ✗'}</td>
      <td>${r.winnerSeat ? 'Seat ' + r.winnerSeat : 'nobody'}</td><td>${r.profit}</td>
      <td>${r.capacity1}/${r.capacity2}</td><td>${r.score1}–${r.score2}</td></tr>`).join('') + '</table>';
}
function controls() {
  return `<div class="row">
    <label>Bot A <select id="botA">${botOptions(duel.botA)}</select></label>
    <label>Bot B <select id="botB">${botOptions(duel.botB)}</select></label>
    <label>Seed <input id="seed" type="number" value="${duel.seed}" style="width:90px"></label>
    <button class="btn" id="run">Run duel</button>
    <button class="btn" id="back">◀ Step back</button>
    <button class="btn" id="play">${playing ? 'Pause' : 'Play'}</button>
    <button class="btn" id="fwd">Step forward ▶</button>
    <span>Order ${Math.min(step, 60)}/60 ${step > 30 ? '(leg 2, seats swapped)' : '(leg 1)'}</span></div>`;
}
function renderArena() {
  app.innerHTML = seedHashBanner() + controls() + scoreCards(step) + orderTable(step, step - 1) +
    `<p class="mut">Final if played out: ${esc(duel.botA)} ${duel.totalA} — ${duel.totalB} ${esc(duel.botB)} · Winner: <b>${esc(duel.winner)}</b>. Same seed + same bots = identical log, every time.</p>`;
  wireControls();
}
function renderReplay() {
  const focus = Math.max(0, Math.min(59, step - 1)), row = allRows()[focus];
  const seatOfA = row.leg === 1 ? 1 : 2;
  app.innerHTML = seedHashBanner() + controls() + scoreCards(focus + 1) +
    `<div class="why">Leg ${row.leg}, order ${row.index} (size ${row.size}, ceiling ${row.ceiling}, cost ${3 * row.size}):
     Seat 1 bid ${row.bid1 ?? 'pass'}, Seat 2 bid ${row.bid2 ?? 'pass'} → ${row.winnerSeat ? 'Seat ' + row.winnerSeat + ' wins' : 'nobody'}.
     <br>${esc(duel.botA)}: ${esc(whyBidWonOrLost(row, seatOfA))} ${esc(duel.botB)}: ${esc(whyBidWonOrLost(row, 3 - seatOfA))}</div>` +
    orderTable(focus + 1, focus);
  wireControls();
}
function renderLeaderboard() {
  const rows = roundRobinLeaderboard(BOTS);
  app.innerHTML = `<div class="big">Leaderboard <b>round-robin</b></div>
   <p class="mut">Every pair, seeds 42/7/99, each duel played twice with seats swapped. 3 pts a win, 1 a draw.</p>
   <table><tr><th>#</th><th>Bot</th><th>Style</th><th>W</th><th>D</th><th>L</th><th>League pts</th><th>Avg score</th></tr>` +
    rows.map((r, i) => `<tr class="${i === 0 ? 'win' : ''}"><td>${i + 1}</td><td><b>${esc(r.name)}</b></td>
      <td>${esc(botByName(r.name).blurb)}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td><b>${r.pts}</b></td><td>${r.avg}</td></tr>`).join('') +
    `</table><p>Champion: <b>${esc(rows[0].name)}</b> with ${rows[0].pts} league points.</p>`;
}
function renderCompare() {
  const x = botByName('Taktik'), y = botByName('Taktik v2');
  const opps = ['Sprint', 'Marge', 'Zufall-fix'].map(botByName);
  const c = compareBotVersions(x, y, opps);
  app.innerHTML = `<div class="big">Taktik <b>vs Taktik v2</b></div>
   <p class="mut">Same 3 opponents (Sprint, Marge, Zufall-fix), same seeds 42/7/99, seats swapped each duel.</p>
   <div class="cards"><div class="card"><h2>Taktik (X)</h2><div class="score">${c.totalX} pts</div></div>
   <div class="card"><h2>Taktik v2 (Y)</h2><div class="score">${c.totalY} pts</div></div>
   <div class="card"><h2>Difference</h2><div class="score">${c.diff >= 0 ? '+' : ''}${c.diff}</div><div>${c.changed.length} orders changed hands</div></div></div>
   <table><tr><th>Opponent</th><th>Seed</th><th>Leg</th><th>Order</th><th>Size/Ceil</th><th>X bid</th><th>Y bid</th><th>Change</th></tr>` +
    c.changed.slice(0, 8).map(r => `<tr><td>${esc(r.opponent)}</td><td>${r.seed}</td><td>${r.leg}</td><td>${r.order}</td>
      <td>${r.size}/${r.ceiling}</td><td>${r.xBid ?? 'pass'}</td><td>${r.yBid ?? 'pass'}</td>
      <td>${r.yWon ? 'v2 now wins it' : 'v2 now loses it'}</td></tr>`).join('') + '</table>';
}
function renderDeveloper() {
  app.innerHTML = `<div class="big">Developer <b>bot interface</b></div>
   <p>A bot is a JavaScript function receiving the visible state and returning an integer bid, or <code>null</code> to pass:</p>
   <pre>export function myBotBid(visibleState) {
  // {seed, leg, seat, orderIndex, ordersLeft, size, ceiling, cost,
  //  capacityLeft, opponentCapacityLeft, score, opponentScore}
  const bid = visibleState.cost + 2;
  return bid &lt;= visibleState.ceiling ? bid : null;
}</pre>
   <p>Add it to <code>BOTS</code> in <code>game/src/bots.js</code> — it joins the arena and leaderboard. Deterministic only: no clock, no Math.random.</p>
   <div class="row"><button class="btn" id="exportLog">Export duel log JSON</button>
   <button class="btn" id="importLog">Import + verify hash</button><span id="logMsg"></span></div>
   <textarea id="logText">${esc(exportDuelLogJson(duel))}</textarea>`;
  document.getElementById('exportLog').onclick = () => {
    document.getElementById('logText').value = exportDuelLogJson(duel);
    document.getElementById('logMsg').textContent = `Exported seed ${duel.seed}, hash ${duel.hash}.`;
  };
  document.getElementById('importLog').onclick = () => {
    try {
      duel = importDuelLogJson(document.getElementById('logText').value); step = 60;
      document.getElementById('logMsg').textContent = `Imported and hash-verified: ${duel.botA} ${duel.totalA}–${duel.totalB} ${duel.botB}.`;
    } catch (e) { document.getElementById('logMsg').textContent = 'Import refused: ' + e.message; }
  };
}
function wireControls() {
  const rerun = () => {
    duel = runDuel(botByName(document.getElementById('botA').value),
      botByName(document.getElementById('botB').value),
      parseInt(document.getElementById('seed').value, 10) || 42);
    step = 17; render();
  };
  document.getElementById('run').onclick = rerun;
  document.getElementById('fwd').onclick = () => { step = Math.min(60, step + 1); render(); };
  document.getElementById('back').onclick = () => { step = Math.max(0, step - 1); render(); };
  document.getElementById('play').onclick = () => {
    if (playing) { clearInterval(playing); playing = null; render(); return; }
    playing = setInterval(() => { step++; if (step >= 60) { clearInterval(playing); playing = null; } render(); }, 450);
    render();
  };
}
function render() {
  tabs.innerHTML = SCREENS.map(s => `<button data-s="${s}" class="${s === screen ? 'on' : ''}">${s}</button>`).join('');
  tabs.querySelectorAll('button').forEach(b => b.onclick = () => { screen = b.dataset.s; render(); });
  ({ Arena: renderArena, Replay: renderReplay, Leaderboard: renderLeaderboard,
     Compare: renderCompare, Developer: renderDeveloper })[screen]();
}
render();
