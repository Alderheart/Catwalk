# Minigames

Every minigame is a card, and every feature plays them the same way (see `docs/decisions/0007-minigame-card-decks.md`):

1. The feature lists the cards that are valid for it in a deck (`DeckEntry[]`, with copies per card)
2. The feature passes one `prey` per card, usually dealt by the backend (patrols: `POST /patrols/:id/hand`). The hand is that many cards
3. `MinigameSession` shuffles the deck and draws the hand (`deck.ts`). Card i hunts prey i
4. The cards are played one at a time, each as its own minigame, getting its `prey` as a prop
5. When the hand is over, or the player leaves early, `onEnd` gets a won/lost result (with its prey) per card played

## Layout
- `types.ts`: `MinigameCard`, `MinigameProps`, `DeckEntry`, `CardResult`
- `deck.ts`: building, shuffling and drawing, as plain functions with an injectable `rng`
- `MinigameSession.tsx`: the only place the flow lives. Header, hand strip, ready/result/summary screens
- `cards.ts`: every card in the game, and `ALL_CARDS`, the list the admin panel launches from
- `<card>/`: one folder per card, holding its React component and Pixi scene (`pounce/` is the reference; `treeJump/` shows prey moving with gaits instead of a fixed path). Timing rules worth tuning go in a plain `<card>Rules.ts` with an injectable `rng`, like `pounce/pounceRules.ts`, and the card's art in `<card>/art/`

## Rules
- A card's `Game` fills the space it's given, draws the `prey` it is given (art in `src/sprites/prey/`, scaled by `PREY_BASE_WIDTH` so prey keep their relative size), calls `onFinish(won)` exactly once, and knows nothing about decks, other cards, or rewards
- Don't add a different flow for one feature. Configure it through the deck and hand size instead, or extend `MinigameSession` for everyone
- Decks live with the feature that plays them (for example `src/screens/patrols/patrolDeck.ts`), not here
- Each prey behaves like itself in every card: a card's rules file keeps a profile per prey item key (timings, gaits, its own time limit), falling back to the mouse for keys it doesn't know. Profiles go easiest first, and their win rates are tuned with simulated 250ms-reaction players and written next to them. A new prey needs a profile in each card
- Until there is real art, outcomes and other placeholder UI use standard emoji, not words (✅ caught, ❌ got away). Keep an `aria-label` on each so screen readers still get the meaning
- The client only reports results. What a win is worth is decided by the backend, which can't verify wins, so it caps them (see `backend/src/game/patrols/timing.ts`)

## Adding a card
Make `<card>/<Name>Game.tsx` taking `MinigameProps` (plus a Pixi scene if it needs one, via `usePixiApp`), add a `MinigameCard` to `cards.ts` and to `ALL_CARDS` (so it can be tested alone from the admin panel), and put it in the decks where it is valid.
