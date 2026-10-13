# Milestone 4 browser validation

## Regression workflow

Run `npm ci`, provision Chromium with `npx playwright install --with-deps chromium` (or provide a system Chromium), then run `npm test`. The complete suite includes engine, strategy, coaching, lifecycle, DOM-entry, animation timing, and real-browser tests. Browser tests start their own local HTTP server and close it and Chromium on completion. No production debug interface or test-only shoe injection is shipped: Playwright substitutes only the shoe factory at the module-response boundary while exercising the real engine, UI, settings and controls.

Desktop gameplay runs at 1440×1000 and mobile gameplay at 390×844. Additional 320px checks exercise seven seats, settings and four split hands. Chromium captures at desktop/mobile sizes were visually inspected for table boundaries, cards, coach text and action spacing.

## Confirmed behavior

- Betting, dealing, hit, stand, double, split, split aces, surrender, dealer draws and automatic naturals.
- Normal wins, losses, pushes, dealer bust, both natural payout ratios, S17/H17 dealer turns, and no-peek all-bets-lose wagers.
- Recommendations after hits and splits, incorrect-decision reviews, natural hands with no decisions, and clearing reviews on the next round.
- All existing setting controls retained, save/reset/close, animation-speed persistence, hints/reviews disabled independently, and invalid settings leaving the dialog open with an error.
- Bankroll constraints, illegal additional wagers, invalid bets, and shoe exhaustion preserve state and leave working controls.
- No horizontal page overflow at tested widths; table/coach panels and player-action buttons do not overlap. Four split hands wrap instead of crowding the table edge.
- Slow/Normal/Fast card and chip animations, dealer hole-card reveal before additional draws, controls locked during transitions, and duplicate-input protection. Reduced motion removes all animation delays.

## Fixed browser bugs

The original `#betControls { display:flex }` overrode the HTML `hidden` attribute. The betting input and Deal button remained visible during player turns. A global `[hidden] { display:none!important }` rule now enforces visibility, and Chromium tests check the actual rendered state.

The old mobile layout pushed coaching below the table. A concise recommendation now appears adjacent to the action controls. Betting-bankroll errors remain visible even with coaching hints disabled. Inline action/settings errors replace disruptive alerts, and completed-hand review text clears when starting a new session or round.

## Presentation architecture

Game transitions remain synchronous and atomic in the engine. The browser animates a successful transition's resulting cards, locks further input, reveals the dealer hole card, displays dealer draws in sequence, then exposes final outcomes/reviews and unlocks controls. Card identities prevent unchanged cards from replaying animations; a newly revealed hole card flips once. Chips animate wagers and returned payouts.

`src/ui/animations.mjs` defines timings in milliseconds:

| Speed | Card | Card stagger | Chips |
| --- | ---: | ---: | ---: |
| Slow | 420 | 110 | 520 |
| Normal | 260 | 60 | 320 |
| Fast | 120 | 25 | 160 |

Reduced motion sets all timings to zero. Browser tests use reduced motion for deterministic gameplay checks, and enable motion for timing/input-lock/dealer-sequence coverage.

## Remaining limits

Validation uses real headless Chromium at desktop/mobile viewport sizes, not physical phones. Firefox and Safari are not tested in this milestone. Presentation follows completed atomic engine transitions; it does not change shoe order, decisions, bankroll settlement or other gameplay rules.
