# Broderick Crawford

[Take a seat at Mom’s card table](https://huntergdavis.github.io/broderick-crawford/). Play chips only, with one to three computer opponents.

1. Ante a nickel. Take one private card. Tap **Deal next card** for your first face-up card.
2. Every 5 is wild. Pay a nickel for each face-up 5 when dealt; a 5 underneath is free.
3. A 10 and a 4 showing is a Broderick Crawford: fold. If half is underneath, you can bluff.
4. After each face-up card, keep, bet a nickel, match, or fold. Finish betting before dealing the next card. The last player in wins without showing.
5. If two or more stay after betting on the fifth card, turn up their hole cards. A 10 and a 4 loses; the best remaining hand wins. Ties share.

**House ranking:** Five alike > four alike > full house > flush > three alike > two pairs > pair > high card. Compare groups first, then high cards; aces high, suits equal, no runs. [Full rules](RULES.md).

On the first bet, Ethel usually pays a nickel to see another card. Walt likes pairs, two high cards, or two of one suit. Dottie will even open with a lone queen or better. They tighten up as more cards arrive, and they can still bluff or fold. None sees your private card before the reveal.

Open `index.html` or serve this folder with `python3 -m http.server`. No build, network services or dependencies. Chips and unfinished deals are saved in this browser. Test with `node tests/run.mjs`.
