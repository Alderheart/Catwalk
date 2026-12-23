# 0009 The backend deals the prey for each minigame card

Status: Accepted

## Context
Hunting minigames show a specific prey, and the player expects what they catch to be what the patrol brings home. Once a card is worth a mouse or a rabbit, letting the client pick the prey (or redraw until it likes the hand) would let it choose its rewards.

## Decision
`POST /patrols/:id/hand` rolls one prey per card on the server and stores it on the patrol (`handPrey`). Asking again returns the same hand until the client reports it with `POST /:id/boost` and a won/lost per card. Each win adds that card's prey to `caughtPrey`, paid out at collect on top of the cats' own rolled catch, and still takes time off the patrol.

Which minigame card plays each prey is still shuffled on the client (0007), since that isn't an outcome.

## Consequences
- Wins are still unverifiable, so a cheating client gets at most every prey it was dealt, within `MAX_BOOSTS` and the cooldown
- A hand left open (app closed mid-hand) is returned again next time rather than rerolled
- New hunting minigames take the `prey` prop and need no backend change
