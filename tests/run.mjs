import assert from "node:assert/strict";
import game from "../game.js";
const { showingBC, handHTML, make, evaluate, deal, play, choices, robot } =
  game;
const cards = (ranks, suits = [0, 1, 2, 3, 0]) =>
  ranks.map((r, i) => make(r, suits[i]));
const deck = (...hands) => hands[0].flatMap((_, i) => hands.map((h) => h[i]));
const start = (a, b, cash = 200) => deal(cash, 1, deck(a, b));
const move = (g, m) =>
  assert.equal(play(g, m), true, `expected ${m}, got ${choices(g)}`);
const through = (g) => {
  while (!g.done) {
    const c = choices(g);
    move(g, c.includes("next") ? "next" : c.includes("keep") ? "keep" : "call");
  }
};
const weak = cards([2, 3, 6, 8, 12]),
  pair = cards([7, 7, 2, 9, 13]),
  hidden = cards([10, 4, 8, 9, 11]),
  showing = cards([2, 10, 4, 11, 12]);
const hole5 = cards([5, 14, 14, 14, 14], [1, 0, 1, 2, 3]);
assert.ok(showingBC(showing));
assert.ok(!showingBC(hidden));
assert.ok(!showingBC(cards([4, 10, 3, 9, 7])));
assert.ok(showingBC(cards([10, 4, 10, 3, 8])));
assert.deepEqual(evaluate(hole5).score, [7, 14]);
assert.deepEqual(
  evaluate(cards([2, 5, 9, 13, 12], [0, 3, 0, 0, 0])).score,
  [4, 14, 13, 12, 9, 2],
);
assert.deepEqual(evaluate(cards([2, 14, 13], [0, 0, 0])).score, [0, 14, 13, 2]); // Not a flush until five cards.

// One hole card, no early bets; then four distinct opportunities to bet, including the fifth card.
let g = start(
  cards([14, 13, 12, 8, 2]),
  cards([13, 12, 11, 8, 2], [1, 2, 3, 0, 1]),
);
assert.equal(g.pot, 10);
assert.equal(g.cursor, 2);
assert.equal(g.players[0].cards.length, 1);
assert.deepEqual(choices(g), ["next"]);
assert.equal(play(g, "bet"), false);
for (let n = 2; n <= 5; n++) {
  move(g, "next");
  assert.equal(g.street, n);
  assert.equal(g.cursor, 2 * n);
  assert.ok(g.players.every((p) => p.cards.length === n && !p.revealed));
  assert.ok(choices(g).includes("bet"));
  assert.equal(play(g, "next"), false);
  move(g, "keep");
  if (n < 5) {
    assert.ok(!g.done);
    assert.deepEqual(choices(g), ["next"]);
    assert.equal(play(g, "keep"), false);
  }
}
assert.match(g.result, /You win/);
assert.equal(g.cash, 205);
assert.ok(g.players.every((p) => p.revealed)); // Ace beats king.

// Bet on every street; settled bets never carry over into the next round.
g = start(weak, cards([14, 13, 9, 7, 2]));
for (let n = 2; n <= 5; n++) {
  move(g, "next");
  assert.equal(g.bet, false);
  move(g, "bet");
  assert.equal(g.pot, 10 * n);
}
assert.equal(g.cash, 175);

// Fees arrive with the showing five, never for a hole card or a future pass.
g = start(cards([5, 9, 5, 5, 8], [0, 1, 1, 2, 3]), weak);
assert.equal(g.cash, 195);
move(g, "next");
assert.equal(g.cash, 195);
move(g, "keep");
move(g, "next");
assert.equal(g.cash, 190);
move(g, "keep");
move(g, "next");
assert.equal(g.cash, 185);
move(g, "fold");
assert.equal(g.pot, 20);
assert.equal(g.cursor, 8);
g = start(hole5, weak, 5);
through(g);
assert.equal(g.pot, 10);
assert.equal(g.cash, 10);
g = start(cards([3, 5, 7, 8, 9]), weak, 8);
move(g, "next");
assert.ok(g.done);
assert.equal(g.cash, 0);
assert.equal(g.pot, 13);

// The exposed 10 and 4 matter only when the second half actually appears.
g = start(showing, weak);
move(g, "next");
assert.ok(g.players[0].in);
move(g, "keep");
move(g, "next");
assert.ok(g.done);
assert.ok(!g.players[0].in);
assert.equal(g.street, 3);
g = start(showing, cards([7, 4, 10, 8, 5]));
move(g, "next");
move(g, "keep");
move(g, "next");
assert.ok(g.done);
assert.equal(g.cash, 200);
// Winning a bluff stops the deal with no reveal. A called bluff is tested only at showdown.
g = start(hidden, weak);
move(g, "next");
move(g, "bet");
assert.equal(g.cash, 205);
assert.equal(g.cursor, 4);
assert.ok(g.players.every((p) => !p.revealed));
g = start(hidden, pair);
move(g, "next");
move(g, "bet");
assert.ok(!g.done);
through(g);
assert.ok(g.players[0].revealed);
assert.ok(!g.players[0].in);
assert.equal(g.cash, 190);
assert.match(g.result, /Ethel wins/);
g = start(weak, hidden);
move(g, "next");
assert.deepEqual(choices(g), ["call", "fold"]);
move(g, "fold");
assert.match(g.result, /Ethel wins/);
assert.ok(!g.players[1].revealed);
g = start(weak, hidden);
through(g);
assert.match(g.result, /You win/);
g = start(weak, cards([2, 3, 6, 8, 12], [1, 2, 3, 0, 1]));
through(g);
assert.match(g.result, /split/);
assert.equal(g.cash, 200);

// An opening nickel on a four-seat table: two unpaired opponents match, the weak one folds.
const opening = cards([6, 3, 2, 6, 14, 8, 7, 12], [0, 0, 0, 1, 3, 1, 2, 2]);
g = deal(200, 3, opening);
move(g, "next");
move(g, "bet");
assert.deepEqual(
  g.players.map((p) => p.in),
  [true, true, false, true],
);
assert.equal(g.pot, 35);
assert.deepEqual(choices(g), ["next"]);
// The very same saved deal must not acquire extra callers on reload.
const old = deal(200, 3, opening, 3);
move(old, "next");
move(old, "bet");
assert.ok(old.done);
assert.equal(old.cash, 215);
for (const [name, ranks, suits, opens, responds] of [
  ["Ethel", [2, 8], [0, 1], "keep", "call"],
  ["Ethel", [2, 3], [0, 1], "keep", "fold"],
  ["Walt", [8, 13], [0, 0], "keep", "call"],
  ["Walt", [10, 11], [0, 1], "keep", "call"],
  ["Walt", [12, 12], [0, 1], "bet", "call"],
  ["Dottie", [2, 12], [0, 1], "bet", "call"],
  ["Dottie", [10, 4], [0, 1], "bet", "fold"],
]) {
  const hand = cards(ranks, suits);
  assert.equal(robot(name, hand, false), opens);
  assert.equal(robot(name, hand, true), responds);
}
// Walt opens with the highest exposed card, then must respond after previously checking.
const stack = cards(
  [2, 14, 8, 9, 12, 13, 5, 7, 11, 6, 3, 2],
  [0, 2, 2, 1, 1, 3, 0, 0, 1, 0, 1, 2],
);
g = deal(200, 2, stack);
move(g, "next");
assert.match(g.log.at(-1), /Walt keeps/);
move(g, "bet");
assert.match(g.log.at(-1), /Walt folds/);
move(g, "next");
assert.equal(g.players[2].cards.length, 2);
assert.equal(g.players[0].cards[2], stack[6]);
assert.equal(g.players[1].cards[2], stack[7]);
assert.equal(g.cursor, 8);

// An unfinished deal, replayed from saved inputs, resumes between streets without extra charges.
const resumed = deal(200, 2, stack);
for (const m of ["next", "bet", "next"]) move(resumed, m);
assert.deepEqual(resumed, g);
const p = { cards: hole5, in: true, revealed: false, value: null };
const unseen = handHTML(p, false, false);
assert.match(unseen, /Face-down card/);
assert.doesNotMatch(unseen, /5 of diamonds|Five of a kind/);
assert.equal(
  unseen,
  handHTML({ ...p, cards: [make(12, 3), ...hole5.slice(1)] }, false, false),
);
assert.equal(unseen, handHTML(p, false, true));
assert.match(
  handHTML({ ...p, revealed: true, value: evaluate(hole5) }, false, true),
  /5 of diamonds/,
);
assert.match(handHTML(p, true, false), /only you can see/);
for (const [name, holding, expected] of [
  ["Ethel", weak, "fold"],
  ["Ethel", pair, "call"],
  ["Walt", pair, "fold"],
  ["Dottie", pair, "call"],
])
  for (let i = 0; i < 3; i++)
    assert.equal(robot(name, holding, true), expected);
console.log(
  "Passed: private opening deal, four betting rounds, ace high, opener order, folds and deck consumption, wild fees, B.C. bluffs and reveal, refunds, ties, privacy, resume and robot decisions.",
);
