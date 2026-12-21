// The sitting cat sprite, drawn as a pixel map so it can be edited here and
// reviewed in a diff. It follows the planned art approach: the pelt is drawn in
// grayscale and tinted per cat, while eyes, nose and inner ears sit on a second
// layer that keeps its own colours. It must not decide anything about a cat:
// coat colour is a visual placeholder until the backend owns pelt genes.

import { CanvasSource, Texture } from 'pixi.js'
import type { Cat } from '../../api/cats.ts'

// One character per pixel, 32 by 32, with the cat's paws on the bottom rows.
// Pelt (tinted): o outline, d shadow, m base, l light. Details (kept as is):
// e eye, p pupil, n nose, k inner ear. Anything else is transparent
const SITTING_CAT = [
	'................................',
	'................................',
	'........o............o..........',
	'.......olo..........omo.........',
	'.......olko........okmo.........',
	'......olkkmoooooooomkkmo........',
	'......olkmmlllmmmmmmmkmo........',
	'......olmllmmmmmmmmmmmmo........',
	'.....olmmmmmmmmmmmmmmmmdo.......',
	'.....olmmmmmmmmmmmmmmmmdo.......',
	'.....olmmmepemmmmepemmmdo.......',
	'....olmmmmepemmmmepemmmmdo......',
	'....olmmmmmmmmnnmmmmmmmmdo......',
	'.....olmmmmmmlnnlmmmmmmdo.......',
	'......ollmmmllllllmmmddo........',
	'.......ooollllllllllddoo........',
	'.......olmmlllllllllmmdo...ooo..',
	'......olmmmmllllllllmmmdo.olmdo.',
	'......olmmmmmllllllmmmmdo.olmdo.',
	'.....olmmmmmmllllllmmmmmdo.omdo.',
	'.....olmmmmmdmllllmdmmmmdo.omdo.',
	'....olmmmmmdmmllllmmdmmmmdoomdo.',
	'....olmmmmdmmmlmmlmmmdmmmdoomdo.',
	'....olmmmmdmmmmmmmmmmdmmmdoomdo.',
	'....olmmmdmmmmmddmmmmmdmmdoomdo.',
	'....olmmmdmmmmmddmmmmmdmmdomddo.',
	'....olmmmdmmmmmddmmmmmdmmdomddo.',
	'....olmmdmmllllddllllmdmddmddo..',
	'....olmmdmlllllddlllllmddmddo...',
	'.....olddlldldooldldlldddddo....',
	'......ooooooooooooooooooooo.....',
	'................................',
]

export const CAT_SPRITE_SIZE = 32

// Grayscale so a tint multiplies cleanly: white takes the coat colour exactly
const PELT_SHADES: Record<string, string> = {
	o: '#2a2420',
	d: '#999999',
	m: '#cccccc',
	l: '#ffffff',
}

const DETAIL_COLOURS: Record<string, string> = {
	e: '#a3c93a',
	p: '#141414',
	n: '#dc8c96',
	k: '#ebaab0',
}

export type CatTextures = { pelt: Texture; details: Texture }

function paint(colours: Record<string, string>): Texture {
	const canvas = document.createElement('canvas')
	canvas.width = CAT_SPRITE_SIZE
	canvas.height = CAT_SPRITE_SIZE
	const ctx = canvas.getContext('2d')
	if (!ctx) throw new Error('2D canvas unavailable')
	SITTING_CAT.forEach((row, y) => {
		for (let x = 0; x < row.length; x++) {
			const colour = colours[row[x]]
			if (!colour) continue
			ctx.fillStyle = colour
			ctx.fillRect(x, y, 1, 1)
		}
	})
	// Nearest keeps the pixels crisp when the sprite is scaled up
	return new Texture({ source: new CanvasSource({ resource: canvas, scaleMode: 'nearest' }) })
}

// Callers own the textures and must destroy them with their scene
export function createCatTextures(): CatTextures {
	return { pelt: paint(PELT_SHADES), details: paint(DETAIL_COLOURS) }
}

// Natural coat colours to pick from until cats have real pelt data
const PLACEHOLDER_COATS = [
	0xe6964a, // ginger
	0x9a7356, // brown tabby
	0x8c8f96, // grey
	0xf2e6d0, // cream
	0xffffff, // white
	0x5a5550, // dark smoke
	0xc9a27a, // fawn
]

// Hashes the id so a cat keeps the same coat between visits
export function placeholderCoat(cat: Cat): number {
	let hash = 0
	for (let i = 0; i < cat.id.length; i++) hash = (hash * 31 + cat.id.charCodeAt(i)) | 0
	return PLACEHOLDER_COATS[Math.abs(hash) % PLACEHOLDER_COATS.length]
}
