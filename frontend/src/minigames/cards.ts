// Every minigame card in the game. Features don't play these directly; they
// list the ones that are valid for them in a deck (see patrols/patrolDeck.ts).

import { PounceGame } from './pounce/PounceGame.tsx'
import { TreeJumpGame } from './treeJump/TreeJumpGame.tsx'
import type { MinigameCard } from './types.ts'

export const pounceCard: MinigameCard = {
	key: 'pounce',
	name: 'Pounce!',
	howToPlay: 'Hold Creep while the mouse is calm, freeze when it gets suspicious, and Pounce once you are close and it is calm again.',
	Game: PounceGame,
}

export const treeJumpCard: MinigameCard = {
	key: 'treeJump',
	name: 'Tree jump',
	howToPlay: 'You are on a branch above the prey. Tap Jump so it is inside the circle when you land. It darts and stops, so watch where it is heading.',
	Game: TreeJumpGame,
}

// Every card, in the order the admin panel lists them. Add new cards here too,
// so they can be launched on their own for testing
export const ALL_CARDS: readonly MinigameCard[] = [pounceCard, treeJumpCard]
