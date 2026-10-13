# Blackjack Coach

Serve the repository with a static HTTP server and open `index.html`. Run `npm test` (Node 20+) for engine, lifecycle, and browser-entry regression tests. There are no runtime dependencies.

The ES-module engine owns dealing, legal actions, seat bankrolls, computer turns, dealer play, settlement and history. Card evaluation and public-information-only computer decisions live in separate modules. The browser owns rendering and starts the next hand when Deal is clicked. AI coaching remains deferred.

## Gameplay conventions

- Seat 1 is the human. All other configured seats are computer players with independent starting bankrolls. They bet the minimum and sit out below it; there are no automatic rebuys.
- Initial bets are whole currency units within the configured table limits. Split and double wagers require sufficient remaining funds. The table maximum limits the initial bet, not the doubled or aggregate split stake.
- Matching ranks can split up to the configured hand cap. Split aces receive one card each and cannot resplit. Split 21 is an ordinary 21, never a natural blackjack. Double after split follows the configured toggle.
- Surrender applies only to an untouched original two-card hand. With dealer peek enabled, dealer blackjack is resolved before player actions. Without peek, dealer blackjack defeats every non-natural hand, including surrender and all extra split/double stakes (all-bets-lose convention).
- Dealer play follows S17/H17 and is skipped when only busts, surrenders or natural blackjacks remain. Natural blackjack pays the selected 3:2 or 6:5 profit; pushes return the wager, surrender returns half, and normal wins return twice the wager.
- Live shoes refresh between hands below the cut threshold. Exhaustion during a hand throws and rolls the entire transition back; deterministic injected shoes never refresh silently.
- Completed hands retain independent history snapshots. Unfinished rounds reject new deals and premature settlement.

Regression coverage includes one through seven seats, computer splits/doubles/surrender, both blackjack payouts, peek/no-peek, split limits and aces, bankroll limits, dealer soft 17, illegal transitions, exhausted shoes, next hands, browser rendering and a 700-hand simulation.

Hold'em Coach was used only as a read-only architectural reference for separating pure engine decisions and browser presentation.
