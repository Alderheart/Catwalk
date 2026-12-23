// Which minigame cards a patrol can draw, and how many. The flow itself lives
// in minigames/MinigameSession.tsx; this only configures it for patrols. How
// many cards a hand holds, and the prey each one hunts, come from the backend
// (POST /patrols/:id/hand).

import { pounceCard, treeJumpCard } from '../../minigames/cards.ts'
import type { DeckEntry } from '../../minigames/types.ts'

export const huntingDeck: DeckEntry[] = [
	{ card: pounceCard, copies: 3 },
	{ card: treeJumpCard, copies: 3 },
]
