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
const hasBC = (cards) =>
  cards.some((c) => rank(c) === 10) && cards.some((c) => rank(c) === 4);
const showingBC = (cards) => hasBC(cards.slice(1));
const wildFee = (cards) =>
  NICKEL * cards.slice(1).filter((c) => rank(c) === 5).length;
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
// Fees depend on the deal, not substitutions. Try each subset of fives. For rank groups, adding them all to
// one rank maximizes the largest group. Flushes instead want high distinct cards.
function evaluate(cards) {
  let best = { score: score(cards), cards: cards.slice() };
  const wild = cards
    .map((c, i) => (rank(c) === 5 ? i : -1))
    .filter((i) => i >= 0);
  for (let mask = 1; mask < 2 ** wild.length; mask++) {
    const ix = wild.filter((_, i) => mask & (1 << i));
    const fixed = cards.filter((_, i) => !ix.includes(i));
    function tryCards(replacements) {
      const next = cards.slice();
      ix.forEach((i, j) => {
        next[i] = replacements[j];
      });
      const value = score(next),
        diff = compare(value, best.score);
      if (diff > 0) best = { score: value, cards: next };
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
  if (hasBC(cards)) return facingBet ? "fold" : "bet"; // Bluff; never call with a losing B.C.
  if (name === "Ethel")
    return !facingBet
      ? "keep"
      : level >= 1 || cards.some((c) => rank(c) === 14)
        ? "call"
        : "fold";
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
    cash: cash - NICKEL,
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
    const due = wildFee(cards),
      fee = i === 0 ? Math.min(due, g.cash) : due;
    const p = {
      name: NAMES[i],
      cards,
      in: !showingBC(cards) && fee === due,
      paid: NICKEL + fee,
      revealed: false,
      value: null,
      reason: "",
    };
    if (i === 0) g.cash -= fee;
    g.players.push(p);
    g.pot += p.paid;
    if (due)
      g.log.push(
        `${p.name} ${i ? "pays" : "pay"} ${money(fee)} for ${due === NICKEL ? "one face-up 5" : due / NICKEL + " face-up 5s"}.`,
      );
    if (p.in) g.queue.push(i);
    else {
      p.reason = showingBC(cards)
        ? "A 10 and a 4 are both showing."
        : "Not enough chips for the face-up 5s.";
      g.log.push(`${p.name} ${i ? "folds" : "fold"}. ${p.reason}`);
    }
  }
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
  const contenders = g.players.filter((p) => p.in);
  if (contenders.length > 1) {
    for (const p of contenders) {
      p.revealed = true;
      if (hasBC(p.cards)) {
        p.in = false;
        p.reason = "The hole card reveals a Broderick Crawford: a 10 and a 4.";
        g.log.push(
          `${p.name} ${p === g.players[0] ? "show" : "shows"} a 10 and a 4 and ${p === g.players[0] ? "lose" : "loses"}.`,
        );
      } else p.value = evaluate(p.cards);
    }
  }
  const live = contenders.filter((p) => p.in);
  if (!live.length) {
    g.cash += g.players[0].paid;
    g.result = "Everyone is out. Each nickel goes back to its owner.";
    return;
  }
  let winners = live;
  if (live.length > 1) {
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
    showingBC,
    wildFee,
    handHTML,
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

// Never put an opponent’s private card, hand rank or substitutions in the DOM.
function handHTML(p, own, done) {
  const visible = own || p.revealed;
  const cardName = (c) => `${word(rank(c))} of ${SUITS[suit(c)]}`;
  const faces = p.cards
    .map((c, i) => {
      if (i === 0 && !visible)
        return '<span role="listitem" class="card back" aria-label="Face-down card"></span>';
      const desc = `${i === 0 ? "Hole card: " : ""}${cardName(c)}${rank(c) === 5 ? ", wild" : ""}`;
      return `<span role="listitem" aria-label="${desc}" class="card ${i === 0 ? "hole" : ""} ${rank(c) === 5 ? "wild" : [1, 2].includes(suit(c)) ? "red" : ""}"><span aria-hidden="true">${label(rank(c))}</span><span aria-hidden="true" class="suited">${PIPS[suit(c)]}</span></span>`;
    })
    .join("");
  const val =
    visible &&
    (p.value ||
      (own && !done && p.in && !hasBC(p.cards) ? evaluate(p.cards) : null));
  const wilds = !val
    ? ""
    : p.cards
        .map((c, i) =>
          rank(c) !== 5
            ? ""
            : `<p>The ${cardName(c)} ${c === val.cards[i] ? "stays a 5" : (done ? "became the " : "can be the ") + cardName(val.cards[i])}.</p>`,
        )
        .join("");
  const note = p.revealed
    ? "First card turned up."
    : own
      ? "First card: only you can see it."
      : "";
  return `<div class="cards" role="list" aria-label="Five cards">${faces}</div>${note ? `<p>${note}</p>` : ""}${val ? `<p><strong>${HANDS[val.score[0]]}</strong></p>` : ""}${wilds}`;
}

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
        r?.rules === 2 &&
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
  const hand = (p) => handHTML(p, p === g.players[0], g.done);
  const actions = {
    keep: "Keep",
    call: "Match the nickel",
    bet: "Bet a nickel",
    fold: "Fold",
  };
  const chips =
    '<span class="chips" aria-hidden="true"><i></i><i></i><i></i></span>';
  const emblem = (name) =>
    `<span aria-hidden="true" class="emblem seat-${name}">${{ Ethel: "♥", Walt: "♠", Dottie: "♦" }[name]}</span>`;
  const rivals = (players) =>
    `<div class="opponents" aria-label="Opponent seats">${players
      .slice(1)
      .map(
        (p) =>
          `<div class="rival"><h3>${emblem(p.name)} ${p.name} <span class="badge">${p.in ? "In" : "Out"}</span></h3>${hand(p)}</div>`,
      )
      .join("")}</div>`;
  function draw(focus = true) {
    document.body.classList.toggle("playing", page === "table");
    if (page === "home")
      root.innerHTML = `<section class="home"><div class="scene rail" aria-hidden="true"><div class="seat-preview">${NAMES.slice(
        1,
      )
        .map((name) => `<span>${emblem(name)}${name}</span>`)
        .join(
          "",
        )}</div><div class="table-stamp">B<span>♦</span>C</div><div class="fan"><i></i><i></i><i>A<br>♥</i></div>${chips}</div><div class="home-body">${title("Pull up a chair")}<p class="wallet">${coin} Your chips: <b class="money">${money(cash)}</b></p><fieldset><legend>How many opponents?</legend><div class="seats">${[1, 2, 3].map((i) => `<label><input type="radio" name="count" value="${i}" ${i === count ? "checked" : ""}><span>${i}</span></label>`).join("")}</div></fieldset>${cash >= 5 ? button("deal", "Deal", "primary") : "<p>You need a nickel to play.</p>" + button("reset", "Reset chips", "primary")}<div class="secondary">${button("help", "How to Play", "plain")}${cash >= 5 ? button("reset", "Reset chips", "plain") : ""}</div></div></section>`;
    if (page === "help")
      root.innerHTML = `<section>${title("How to Play")}<ol><li>Put in a nickel. Your first card is just for you. The next four are face up.</li><li>A 10 and a 4 both showing? That’s a Broderick Crawford. You must fold. If one is underneath, you can bluff.</li><li>Keep to stay in for free, or bet a nickel. If someone bets, match it or fold.</li><li>All 5s are wild. Pay a nickel for each face-up 5 when dealt. A 5 underneath is free.</li><li>If everyone else folds, you win without showing. Otherwise turn over the hidden cards: a 10 and a 4 loses. Best remaining hand wins; ties share.</li></ol><h3>Strongest first</h3><p>Five alike, four alike, full house (three and a pair), flush (one suit), three alike, two pairs, one pair, then high card. Aces are high.</p>${button("home", "Back to start", "primary")}</section>`;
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
      root.innerHTML = `<section class="live-table rail"><div class="pot">${chips}<span>${g.done ? "Final pot" : "Pot"} <b>${money(g.pot)}</b></span></div><div class="my-seat"><div class="nameplate"><h3>Your cards</h3><span>${coin} Your chips <b>${money(g.cash)}</b></span></div>${hand(me)}</div><div class="controls">${title(me.reason ? "You are out" : g.done ? "Hand finished" : "Your turn")}${me.reason ? `<p>${me.reason}</p>` : !g.done && hasBC(me.cards) ? "<p>Only you know you have a 10 and a 4. You can bluff, but you lose if you have to show.</p>" : ""}<p>${prompt}</p>${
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
      }</div>${rivals(g.players)}</section><section class="table-talk"><h2>Table talk</h2><ul>${g.log.map((t) => `<li>${t}</li>`).join("")}</ul></section>`;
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
      record = { rules: 2, deck: shuffle(), moves: [] };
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
