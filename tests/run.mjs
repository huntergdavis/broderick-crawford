import assert from "node:assert/strict";
import game from "../game.js";
const { out, make, evaluate, deal, play, choices, robot, compare } = game;
const cards = (ranks, suits = [0, 1, 2, 3, 0]) =>
  ranks.map((r, i) => make(r, suits[i]));
const deck = (...hands) => hands[0].flatMap((_, i) => hands.map((h) => h[i]));
const wild = cards([5, 14, 14, 14, 14], [1, 0, 1, 2, 3]),
  weak = cards([2, 3, 6, 8, 12]);
assert.ok(out(cards([5, 10, 4, 14, 3])));
assert.ok(!out(cards([5, 10, 3, 14, 3])));
const best = evaluate(wild);
assert.deepEqual(best.score, [7, 14]);
assert.equal(best.cost, 5);
assert.deepEqual(evaluate(wild, 4).score, [6, 14, 5]);
assert.equal(evaluate(wild, 0).cost, 0);
const flush = evaluate(cards([2, 5, 9, 13, 12], [0, 3, 0, 0, 0]));
assert.deepEqual(flush.score, [4, 14, 13, 12, 9, 2]);
assert.equal(flush.cards[1], make(14, 0));
assert.ok(
  compare(
    evaluate(cards([5, 5, 2, 2, 2], [0, 1, 0, 1, 2]), 5).score,
    [6, 2, 4],
  ) > 0,
);
for (const [name, moves] of [
  ["Ethel", ["keep", "call"]],
  ["Walt", ["keep", "fold"]],
  ["Dottie", ["keep", "fold"]],
]) {
  for (let n = 0; n < 3; n++)
    assert.deepEqual(
      [robot(name, weak, false), robot(name, weak, true)],
      moves,
    );
}
const pair = cards([2, 2, 6, 8, 12]);
assert.equal(robot("Walt", pair, true), "fold");
assert.equal(robot("Dottie", pair, false), "bet");
let g = deal(200, 1, deck(wild, weak));
assert.equal(g.pot, 10);
play(g, "keep");
assert.ok(g.done);
assert.equal(g.pot, 15);
assert.equal(g.cash, 205);
g = deal(200, 1, deck(wild, weak));
play(g, "fold");
assert.equal(g.pot, 10);
assert.equal(g.cash, 195);
const out1 = cards([10, 4, 8, 9, 11]),
  out2 = cards([4, 10, 9, 8, 12]);
g = deal(5, 1, deck(out1, out2));
assert.ok(g.done);
assert.equal(g.cash, 5);
g = deal(200, 1, deck(weak, cards([2, 3, 6, 8, 12], [1, 2, 3, 0, 1])));
play(g, "keep");
assert.equal(g.cash, 200);
assert.match(g.result, /split/);
g = deal(10, 2, deck(weak, cards([2, 3, 6, 8, 12], [1, 2, 3, 0, 1]), wild));
play(g, "keep");
assert.deepEqual(choices(g), ["call", "fold"]);
play(g, "call");
assert.ok(g.done);
assert.equal(g.pot, 35);
assert.equal(g.cash, 0);
console.log(
  "Passed: 10–4, wild substitutions and fees, hand order, robot decisions, betting, folds, refunds and split pots.",
);
