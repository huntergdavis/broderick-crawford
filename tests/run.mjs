import assert from "node:assert/strict";
import game from "../game.js";
const {
  showingBC,
  wildFee,
  handHTML,
  make,
  evaluate,
  deal,
  play,
  choices,
  robot,
} = game;
const cards = (ranks, suits = [0, 1, 2, 3, 0]) =>
  ranks.map((r, i) => make(r, suits[i]));
const deck = (...hands) => hands[0].flatMap((_, i) => hands.map((h) => h[i]));
const weak = cards([2, 3, 6, 8, 12]),
  pair = cards([7, 7, 2, 9, 13]),
  hidden = cards([10, 4, 8, 9, 11]),
  showing = cards([2, 10, 4, 11, 12]);
assert.ok(showingBC(showing));
assert.ok(!showingBC(hidden));
assert.ok(!showingBC(cards([4, 10, 3, 9, 7])));
assert.ok(showingBC(cards([10, 4, 10, 3, 8])));
const hole5 = cards([5, 14, 14, 14, 14], [1, 0, 1, 2, 3]);
assert.equal(wildFee(hole5), 0);
assert.deepEqual(evaluate(hole5).score, [7, 14]);
const lots5 = cards([5, 5, 5, 8, 9], [0, 1, 2, 0, 1]);
assert.equal(wildFee(lots5), 10);
assert.deepEqual(
  evaluate(cards([2, 5, 9, 13, 12], [0, 3, 0, 0, 0])).score,
  [4, 14, 13, 12, 9, 2],
);
// All five passes, exposed fees before action, even if folded or knocked out.
let g = deal(200, 1, deck(lots5, weak));
assert.deepEqual(g.players[0].cards, lots5);
assert.equal(g.cash, 185);
assert.equal(g.pot, 20);
play(g, "fold");
assert.equal(g.cash, 185);
assert.equal(g.pot, 20);
g = deal(5, 1, deck(hole5, weak));
assert.equal(g.cash, 0);
play(g, "keep");
assert.equal(g.pot, 10);
assert.equal(g.cash, 10);
g = deal(8, 1, deck(lots5, weak));
assert.ok(g.done);
assert.equal(g.cash, 0);
assert.equal(g.pot, 13);
g = deal(200, 1, deck(cards([5, 10, 4, 5, 11]), weak));
assert.ok(g.done);
assert.ok(!g.players[0].in);
assert.equal(g.cash, 190);
// A hidden B.C. can take an uncontested pot, but never beats a live hand at reveal.
g = deal(200, 1, deck(hidden, weak));
assert.ok(choices(g).includes("bet"));
play(g, "bet");
assert.equal(g.cash, 205);
assert.ok(g.players.every((p) => !p.revealed));
g = deal(200, 1, deck(hidden, pair));
play(g, "bet");
assert.ok(g.players[0].revealed);
assert.ok(!g.players[0].in);
assert.equal(g.cash, 190);
assert.match(g.result, /Ethel wins/);
g = deal(200, 1, deck(weak, hidden));
play(g, "keep");
assert.deepEqual(choices(g), ["call", "fold"]);
play(g, "fold");
assert.match(g.result, /Ethel wins/);
assert.ok(!g.players[1].revealed);
g = deal(200, 1, deck(weak, hidden));
play(g, "keep");
play(g, "call");
assert.match(g.result, /You win/);
assert.ok(g.players[1].revealed);
g = deal(200, 1, deck(showing, cards([7, 4, 10, 8, 5])));
assert.equal(g.cash, 200);
assert.ok(g.done);
g = deal(200, 1, deck(weak, cards([2, 3, 6, 8, 12], [1, 2, 3, 0, 1])));
play(g, "keep");
assert.equal(g.cash, 200);
assert.match(g.result, /split/);
// Same public cards produce identical opponent HTML before reveal (including labels and hints).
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
  "Passed: private deal, exposed fees, free hole wilds, shown B.C., bluffs, reveal, private markup, refunds, ties and robot decisions.",
);
