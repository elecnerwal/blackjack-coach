# Basic strategy validation

The production strategy is a deterministic total-dependent policy. It uses only the player's current hand, the exposed dealer upcard, configured rules, and legal actions. It never reads the dealer hole card, other seats, or the remaining shoe. No runtime network access, randomness, simulation, or third-party library is needed.

## Independent references

Checked October 12, 2026:

- Michael Shackleford, Wizard of Odds: [single deck](https://wizardofodds.com/games/blackjack/strategy/1-deck/), [double deck](https://wizardofodds.com/games/blackjack/strategy/2-decks/), [4–8 decks](https://wizardofodds.com/games/blackjack/strategy/4-decks/), and [surrender](https://wizardofodds.com/games/blackjack/surrender/). The multi-deck page includes hard, soft, pair, DAS and H17 rules in text.
- Ken Smith, BlackjackInfo [rule-selectable chart generator](https://www.blackjackinfo.com/blackjack-basic-strategy-engine/). The frozen fixture has source URLs specifying single-deck S17, double-deck S17, and six-deck H17, all with DAS, late surrender, dealer peek and doubling on any two cards. Every hard, soft and pair cell (960 total) is checked, including fallback codes. Fixtures are independent of the production predicates.

The reference charts use H (hit), S (stand), D (double or hit), DS (double or stand), P (split), RH/RS/RP (surrender or the named fallback). When split is unavailable, use the total table instead. The single-deck 7+7 vs 10 row retains its special surrender/stand fallback. Four, six and eight decks share the shoe-game table. The single- and double-deck deviations include hard 9 vs 2, hard 11 vs ace, soft doubles and extra pair splits.

A further 1,430 frozen cells cover all four single-deck S17/H17 × DAS/no-DAS matrix charts in [888casino’s chart guide](https://www.888casino.com/blog/blackjack-strategy-guide/blackjack-charts). The matrices are used in preference to contradictory prose on that page. The single-deck S17/no-DAS pair-of-fours row is excluded because its double-or-stand code conflicts with the hard-eight row: the fallback is hit. All 2,390 reference cells also run with double and surrender unavailable to verify fallback codes. Conflicts in that guide’s double-deck sections (including hard 8 vs 2 and surrender rows) are excluded; the independent BlackjackInfo and Wizard of Odds references govern those cases.

## Mathematical regression oracle

`tests/strategy-math.test.mjs` independently enumerates card values with probabilities 1/13 (ace through nine) and 4/13 (tens). Dealer recursion integrates terminal totals and busts, with S17/H17 and peek conditioning. Player recursion computes hit continuation, stand, one-card double and surrender expectations. Net returns are measured per initial wager. It checks 960 hard/soft situations across S17/H17 and peek/no-peek.

The infinite-deck model differs from finite-deck charts on soft 13 vs 5 and S17 soft 15 vs 4. These six explicitly identified cases retain the finite-deck chart's double and have an oracle EV discrepancy below 0.008 wagers; every other checked recommendation must maximize calculated EV within 1e-10. This oracle is a separate sanity check, not a claim that an infinite-deck calculation exactly models a finite shoe. Pair validation comes from independent chart fixtures rather than this oracle.

Without peek, dealer blackjack defeats all additional split/double bets. Double EV therefore includes twice the blackjack loss. Surrender EV is -0.5 when blackjack is excluded and `-(1 + P(dealer blackjack))/2` without peek. Surrender remains late in the engine: dealer blackjack takes the whole wager. The conditional surrender ordering otherwise remains the same. Eights vs 10/A fall back to the hard-total/surrender table; aces vs 10 still split, aces vs ace hit. This is the all-bets-lose convention, not original-bets-only protection.

## Configured rules and scope

- Deck counts: 1, 2, 4, 6, 8; S17/H17; DAS on/off; surrender on/off; peek on/off.
- Matching ranks only split, up to the configured cap, with bankroll checks. Split aces get one card and cannot resplit or double. Split 21 pays an ordinary win. Recommendations apply legal fallbacks when wagering or split limits prevent the chart move.
- Both payout ratios are supported by settlement. Natural payout cannot affect a non-natural playing decision, and split naturals are excluded.
- Player count, animation and display settings do not change the strategy table. Computer players use the same policy and their own legal actions.
- This is total-dependent basic strategy. It deliberately does not compute exact composition-dependent finite-shoe EV, count exposed cards, predict future draws, optimize joint split-hand bankroll allocation, or report fabricated EV loss figures. Limited resplits follow the reference chart with legal-action fallbacks.

Regression coverage also checks all 160 rule/payout combinations for legal recommendations, bankroll/DAS/multi-card fallbacks, hidden-information independence, failed-action rollback, split-hand decision snapshots, naturals, independent history, and browser hint/review toggles. Reviews grade the pre-action choice, never whether it won.
