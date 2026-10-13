# Blackjack Coach

Serve the repository with `npm start` and open `http://localhost:8080`. There are no runtime dependencies.

For the full regression suite (Node 20+), run `npm ci`, then `npx playwright install --with-deps chromium`, then `npm test`. Tests automatically use `/usr/bin/chromium` when available; set `BROWSER_EXECUTABLE_PATH` to use another installed Chromium executable. Playwright is a development dependency. `npm run test:browser` runs just the real-browser suite.

The ES-module engine owns dealing, legal actions, seat bankrolls, computer turns, dealer play, settlement and history. Card evaluation and public-information-only computer decisions live in separate modules. The browser owns rendering and starts the next hand when Deal is clicked. A pure rule-aware basic-strategy module powers public-information-only computer play, live hints, and outcome-independent decision reviews.

## Gameplay conventions

- Seat 1 is the human. All other configured seats are computer players with independent starting bankrolls. They bet the minimum and sit out below it; there are no automatic rebuys.
- Initial bets are whole currency units within the configured table limits. Split and double wagers require sufficient remaining funds. The table maximum limits the initial bet, not the doubled or aggregate split stake.
- Matching ranks can split up to the configured hand cap. Split aces receive one card each and cannot resplit. Split 21 is an ordinary 21, never a natural blackjack. Double after split follows the configured toggle.
- Surrender applies only to an untouched original two-card hand. With dealer peek enabled, dealer blackjack is resolved before player actions. Without peek, dealer blackjack defeats every non-natural hand, including surrender and all extra split/double stakes (all-bets-lose convention).
- Dealer play follows S17/H17 and is skipped when only busts, surrenders or natural blackjacks remain. Natural blackjack pays the selected 3:2 or 6:5 profit; pushes return the wager, surrender returns half, and normal wins return twice the wager.
- Live shoes refresh between hands below the cut threshold. Exhaustion during a hand throws and rolls the entire transition back; deterministic injected shoes never refresh silently.
- Completed hands retain independent history snapshots. Unfinished rounds reject new deals and premature settlement.

Regression coverage includes one through seven seats, computer splits/doubles/surrender, both blackjack payouts, peek/no-peek, split limits and aces, bankroll limits, dealer soft 17, illegal transitions, exhausted shoes, next hands, browser rendering and a 700-hand simulation.

## Strategy and coaching

Live hints update after every hit and split and respect bankroll, DAS, split caps, and surrender eligibility. Each successful human action records the exposed cards, legal actions, recommendation and choice before any draw. Completed rounds preserve independent review snapshots. Hints and post-hand reviews have independent display toggles; disabling either does not change decisions or play.

Strategy uses deterministic total-dependent tables for single deck, double deck, and 4–8 decks, with S17/H17 and DAS variations. No-peek recommendations follow the engine's all-bets-lose settlement: avoid doubling against 10/A, and avoid splitting against 10/A except aces vs 10. Blackjack payout changes natural settlement but not these playing decisions. This is basic strategy, not card counting or a composition-dependent exact solver.

See [strategy validation](docs/strategy-validation.md) for independent chart provenance, mathematical checks, conventions and limitations. Run `npm test` for the complete automated suite.

## Browser polish and animation

The table and coach panel adapt to desktop and narrow mobile layouts. An inline recommendation sits beside the action controls; gold outlines mark the recommended action when hints are enabled. Settings and action controls lock while dealing, revealing the hole card, and playing dealer draws. Invalid bets and exhausted shoes show inline errors without losing game state. The betting controls appear only between rounds.

Game Settings controls Slow, Normal, and Fast animation speeds for card dealing and chips. The browser's reduced-motion preference removes animations and delays. Completed reviews appear only after the visible dealer sequence finishes, and starting another round clears the previous review.

The Chromium suite verifies desktop (1440px) and mobile (390px) gameplay, plus 320px layouts with seven seats and four split hands. See [browser validation](docs/browser-validation.md) for coverage and known limits.
