/* A card is a number from 0 to 51. All money is counted in whole cents. */
"use strict";
const NICKEL = 5,
  START = 200,
  NAMES = ["You", "Ethel", "Walt", "Dottie"];
const SUITS = ["clubs", "diamonds", "hearts", "spades"],
  PIPS = ["♣", "♦", "♥", "♠"];
const HANDS = [
  "High card",
  "One pair",
  "Two pairs",
  "Three of a kind",
  "Flush",
  "Full house",
  "Four of a kind",
  "Five of a kind",
];
const rank = (c) => 2 + (c % 13),
  suit = (c) => Math.floor(c / 13);
const label = (r) => ({ 11: "J", 12: "Q", 13: "K", 14: "A" })[r] || String(r);
const word = (r) =>
  ({ 11: "jack", 12: "queen", 13: "king", 14: "ace" })[r] || String(r);
const make = (r, s) => s * 13 + r - 2;
const out = (cards) =>
  cards.some((c) => rank(c) === 10) && cards.some((c) => rank(c) === 4);
const money = (n) => "$" + (n / 100).toFixed(2);
function compare(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++)
    if (a[i] !== b[i]) return (a[i] || 0) - (b[i] || 0);
  return 0;
}
function score(cards) {
  const counts = new Map();
  for (const c of cards) counts.set(rank(c), (counts.get(rank(c)) || 0) + 1);
  const groups = [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const [n, m] = groups.map((g) => g[1]);
  const flush = cards.every((c) => suit(c) === suit(cards[0]));
  const category =
    n === 5
      ? 7
      : n === 4
        ? 6
        : n === 3 && m === 2
          ? 5
          : flush
            ? 4
            : n === 3
              ? 3
              : n === 2 && m === 2
                ? 2
                : n === 2
                  ? 1
                  : 0;
  return [category, ...groups.map((g) => g[0])];
}
// Try each affordable subset of fives. For rank groups, adding them all to
// one rank maximizes the largest group. Flushes instead want high distinct cards.
function evaluate(cards, budget = Infinity) {
  let best = { score: score(cards), cards: cards.slice(), cost: 0 };
  const wild = cards
    .map((c, i) => (rank(c) === 5 ? i : -1))
    .filter((i) => i >= 0);
  for (let mask = 1; mask < 2 ** wild.length; mask++) {
    const ix = wild.filter((_, i) => mask & (1 << i)),
      cost = ix.length * NICKEL;
    if (cost > budget) continue;
    const fixed = cards.filter((_, i) => !ix.includes(i));
    function tryCards(replacements) {
      const next = cards.slice();
      ix.forEach((i, j) => {
        next[i] = replacements[j];
      });
      const value = score(next),
        diff = compare(value, best.score);
      if (diff > 0 || (diff === 0 && cost < best.cost))
        best = { score: value, cards: next, cost };
    }
    for (let r = 2; r <= 14; r++) {
      const free = SUITS.map((_, s) => make(r, s)).filter(
        (c) => !fixed.includes(c),
      );
      tryCards(ix.map((_, j) => free[j] ?? make(r, 0))); // Fifth of a kind repeats one suit.
    }
    for (let s = 0; s < 4; s++)
      if (fixed.every((c) => suit(c) === s)) {
        const free = Array.from({ length: 13 }, (_, i) =>
          make(14 - i, s),
        ).filter((c) => !fixed.includes(c));
        tryCards(free.slice(0, ix.length));
      }
  }
  return best;
}
function robot(name, cards, facingBet) {
  const level = evaluate(cards).score[0];
  if (name === "Ethel") return facingBet ? "call" : "keep";
  const threshold = name === "Walt" ? 3 : 1;
  return facingBet
    ? level >= threshold
      ? "call"
      : "fold"
    : level >= threshold
      ? "bet"
      : "keep";
}
function shuffle() {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
function deal(cash, count, deck) {
  const g = {
    cash,
    pot: 0,
    bet: false,
    done: false,
    queue: [],
    log: [],
    result: "",
    players: [],
  };
  for (let i = 0; i <= count; i++) {
    const cards = Array.from(
      { length: 5 },
      (_, j) => deck[j * (count + 1) + i],
    );
    const p = { name: NAMES[i], cards, in: !out(cards), paid: 5, value: null };
    g.players.push(p);
    g.pot += NICKEL;
    if (p.in) g.queue.push(i);
    else
      g.log.push(
        i
          ? `${p.name} is out with a 10 and a 4.`
          : "You are out with a 10 and a 4.",
      );
  }
  g.cash -= NICKEL;
  g.log.unshift("Everyone puts a nickel in the pot.");
  advance(g);
  return g;
}
function choices(g) {
  if (g.done || g.queue[0] !== 0) return [];
  return g.bet
    ? g.cash >= 5
      ? ["call", "fold"]
      : ["fold"]
    : g.cash >= 5
      ? ["keep", "bet", "fold"]
      : ["keep", "fold"];
}
function act(g, move) {
  const seat = g.queue.shift(),
    p = g.players[seat];
  const verbs = seat
    ? {
        keep: "keeps without betting",
        call: "matches the nickel",
        bet: "bets a nickel",
        fold: "folds",
      }
    : {
        keep: "keep without betting",
        call: "match the nickel",
        bet: "bet a nickel",
        fold: "fold",
      };
  g.log.push(`${p.name} ${verbs[move]}.`);
  if (move === "fold") p.in = false;
  if (move === "bet" || move === "call") {
    g.pot += NICKEL;
    p.paid += NICKEL;
    if (seat === 0) g.cash -= NICKEL;
    if (move === "bet") {
      g.bet = true;
      // Everyone who already kept gets a chance to match, in seat order.
      for (let i = 0; i < seat; i++) if (g.players[i].in) g.queue.push(i);
    }
  }
}
function advance(g) {
  while (g.players.filter((p) => p.in).length > 1 && g.queue.length) {
    const i = g.queue[0];
    if (i === 0) return;
    act(g, robot(NAMES[i], g.players[i].cards, g.bet));
  }
  settle(g);
}
function play(g, move) {
  if (!choices(g).includes(move)) return false;
  act(g, move);
  advance(g);
  return true;
}
function settle(g) {
  g.done = true;
  const live = g.players.filter((p) => p.in);
  if (!live.length) {
    g.cash += g.players[0].paid;
    g.result = "Everyone is out. Each nickel goes back to its owner.";
    return;
  }
  let winners = live;
  if (live.length > 1) {
    for (const p of live) {
      p.value = evaluate(p.cards, p === g.players[0] ? g.cash : Infinity);
      const fee = p.value.cost;
      g.pot += fee;
      if (p === g.players[0]) g.cash -= fee;
      if (fee)
        g.log.push(
          `${p.name} ${p === g.players[0] ? "pay" : "pays"} ${money(fee)} to use ${fee === 5 ? "one wild 5" : fee / 5 + " wild 5s"}.`,
        );
    }
    const top = live.reduce((a, b) =>
      compare(a.value.score, b.value.score) >= 0 ? a : b,
    );
    winners = live.filter((p) => compare(p.value.score, top.value.score) === 0);
  }
  const share = Math.floor(g.pot / winners.length),
    extra = g.pot % winners.length;
  const wi = winners.indexOf(g.players[0]);
  if (wi >= 0) g.cash += share + (wi < extra ? 1 : 0);
  g.result =
    winners.length === 1
      ? `${winners[0].name} ${wi === 0 ? "win" : "wins"} ${money(g.pot)}${live.length > 1 ? " with " + HANDS[winners[0].value.score[0]].toLowerCase() : ""}.`
      : `${winners.map((p) => p.name).join(" & ")} split ${money(g.pot)}.${wi >= 0 ? " Your share is " + money(share + (wi < extra ? 1 : 0)) + "." : ""}`;
}
if (typeof module !== "undefined")
  module.exports = {
    out,
    evaluate,
    compare,
    robot,
    deal,
    play,
    choices,
    make,
    score,
  };
if (typeof document !== "undefined") startApp();

function startApp() {
  const root = document.querySelector("#game"),
    KEY = "broderick-table-v1";
  let cash = START,
    count = 1,
    g = null,
    page = "home",
    record = null,
    storageOK = true;
  // Save the original deal and player's choices, not generated HTML or robot decisions.
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (
      saved &&
      Number.isSafeInteger(saved.cash) &&
      saved.cash >= 0 &&
      [1, 2, 3].includes(saved.count)
    ) {
      cash = saved.cash;
      count = saved.count;
      const r = saved.record;
      if (
        cash >= 5 &&
        r &&
        Array.isArray(r.deck) &&
        r.deck.length === 52 &&
        new Set(r.deck).size === 52 &&
        r.deck.every((c) => Number.isInteger(c) && c >= 0 && c < 52) &&
        Array.isArray(r.moves)
      ) {
        g = deal(cash, count, r.deck);
        for (const m of r.moves) play(g, m);
        record = r;
        page = "table";
      }
    }
  } catch {
    storageOK = false;
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ cash, count, record }));
      storageOK = true;
    } catch {
      storageOK = false;
    }
  }
  function checkpoint() {
    if (g.done) {
      cash = g.cash;
      record = null;
    }
    save();
  }
  const coin = '<span class="coin" aria-hidden="true">5¢</span>';
  const button = (id, text, cls = "") =>
    `<button type="button" data-act="${id}" class="${cls}">${text}</button>`;
  const title = (t) => `<h2 id="title" tabindex="-1">${t}</h2>`;
  const cardName = (c) => `${word(rank(c))} of ${SUITS[suit(c)]}`;
  function cardRow(cards) {
    return `<div class="cards" role="list" aria-label="Five cards">${cards.map((c) => `<span role="listitem" class="card ${rank(c) === 5 ? "wild" : [1, 2].includes(suit(c)) ? "red" : ""}" aria-label="${cardName(c)}${rank(c) === 5 ? ", wild" : ""}"><span aria-hidden="true">${label(rank(c))}</span><span aria-hidden="true" class="suited">${PIPS[suit(c)]}</span></span>`).join("")}</div>`;
  }
  function hand(p) {
    const val =
      p.value ||
      (p.in && !g.done
        ? evaluate(p.cards, p === g.players[0] ? g.cash : Infinity)
        : null);
    const wilds = p.cards.flatMap((c, i) =>
      rank(c) !== 5
        ? []
        : [
            !val || val.cards[i] === c
              ? `The ${cardName(c)} stays a 5.`
              : `The ${cardName(c)} ${g.done ? "became" : "can be"} the ${cardName(val.cards[i])}.`,
          ],
    );
    return (
      cardRow(p.cards) +
      (val ? `<p><strong>${HANDS[val.score[0]]}</strong></p>` : "") +
      wilds.map((t) => `<p>${t}</p>`).join("")
    );
  }
  const actions = {
    keep: "Keep",
    call: "Match the nickel",
    bet: "Bet a nickel",
    fold: "Fold",
  };
  function draw(focus = true) {
    document.body.classList.toggle("playing", page === "table");
    if (page === "home")
      root.innerHTML = `<section class="home"><div class="felt" aria-hidden="true"><div class="fan"><i></i><i></i><i></i><i></i><i>A<br>♥</i></div></div><div class="home-body">${title("Pull up a chair")}<p class="wallet">${coin} Your chips: <b class="money">${money(cash)}</b></p><fieldset><legend>How many opponents?</legend><div class="seats">${[1, 2, 3].map((i) => `<label><input type="radio" name="count" value="${i}" ${i === count ? "checked" : ""}><span>${i}</span></label>`).join("")}</div></fieldset>${cash >= 5 ? button("deal", "Deal", "primary") : "<p>You need a nickel to play.</p>" + button("reset", "Reset chips", "primary")}${button("help", "How to Play", "plain")}</div></section>${cash >= 5 ? button("reset", "Reset chips", "plain") : ""}`;
    if (page === "help")
      root.innerHTML = `<section>${title("How to Play")}<ol><li>Everyone puts in a nickel and gets five cards, face up.</li><li>A 10 and a 4 together? You are out for this hand.</li><li>Keep to stay in for free, or bet a nickel. If someone bets, match it or fold.</li><li>A 5 can become another card. At the end, each changed 5 costs a nickel from your chips.</li><li>The best hand still in wins the pot. Tied hands share it.</li></ol><h3>Strongest first</h3><p>Five alike, four alike, full house (three and a pair), flush (one suit), three alike, two pairs, one pair, then high card. Aces are high.</p>${button("home", "Back to start", "primary")}</section>`;
    if (page === "table") {
      const me = g.players[0],
        moves = choices(g);
      const prompt = g.done
        ? g.result
        : g.bet
          ? g.cash < 5
            ? "You don’t have a nickel to match. Fold to finish the hand."
            : "Someone bet. Match the nickel to stay in, or fold."
          : "Keep to stay in for free, bet a nickel, or fold.";
      root.innerHTML = `<section><div class="totals"><span>${coin} ${g.done ? "Final pot" : "Pot"} <b>${money(g.pot)}</b></span><span>Your chips <b>${money(g.cash)}</b></span></div>${title(out(me.cards) ? "You are out" : g.done ? "Hand finished" : "Your turn")}${out(me.cards) ? "<p>A 10 and a 4 together put you out of this hand.</p>" : ""}<h3>Your cards</h3>${hand(me)}<p>${prompt}</p>${
        g.done
          ? (g.cash >= 5
              ? button("deal", "Next hand", "primary")
              : button("reset", "Reset chips", "primary")) +
            button("home", "Back to start", "plain")
          : button(moves[0], actions[moves[0]], "primary") +
            '<div class="secondary">' +
            moves
              .slice(1)
              .map((m) => button(m, actions[m]))
              .join("") +
            "</div>"
      }</section><section><h2>Across the table</h2>${g.players
        .slice(1)
        .map(
          (p) =>
            `<div class="rival"><h3>${p.name} <span class="badge ${p.in ? "" : "out"}">${p.in ? "In" : "Out"}</span></h3>${hand(p)}</div>`,
        )
        .join(
          "",
        )}</section><section><h2>Table talk</h2><ul>${g.log.map((t) => `<li>${t}</li>`).join("")}</ul></section>`;
    }
    if (!storageOK)
      root.insertAdjacentHTML(
        "beforeend",
        "<p>This browser cannot save your chips.</p>",
      );
    if (focus) {
      document.querySelector("#title").focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }
  root.addEventListener("change", (e) => {
    if (e.target.name === "count") {
      count = Number(e.target.value);
      save();
    }
  });
  root.addEventListener("click", (e) => {
    const action = e.target.closest("button")?.dataset.act;
    if (!action) return;
    if (action === "reset") {
      if (!window.confirm("Reset your play chips to $2.00?")) return;
      cash = START;
      record = null;
      g = null;
      page = "home";
      save();
    } else if (action === "deal" && cash >= 5) {
      record = { deck: shuffle(), moves: [] };
      g = deal(cash, count, record.deck);
      page = "table";
      checkpoint();
    } else if (action === "home" || action === "help") page = action;
    else if (record && play(g, action)) {
      record.moves.push(action);
      checkpoint();
    }
    draw();
  });
  draw(false);
}
