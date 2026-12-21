// The sitting cat sprite, drawn as pixel maps so it can be edited here and
// reviewed in a diff. It is original art in the style of ClanGen-like colony
// games, split into layers that are each tinted per cat: pelt, tabby stripes,
// white patches, lineart and eyes. It must not decide anything about a cat:
// the look picked here is a visual placeholder until the backend owns pelt genes.

import { CanvasSource, Texture } from 'pixi.js'
import type { Cat } from '../../api/cats.ts'

export const CAT_SPRITE_SIZE = 48

// One character per pixel, with the paws on the bottom rows.
// o lineart, d shadow, m base, l light: fur, tinted with the coat or a pattern colour
// e iris, tinted with the eye colour. p pupil, s eye shine, n nose, k inner ear: fixed colours
const SHAPE = [
	'................................................',
	'..............................o.................',
	'.........o...................oo.................',
	'.........oo.................olo.................',
	'.........oloo..............ollo.................',
	'.........olmlo..ooooooooo.olkldo................',
	'.........okmmmoolllllllllolkkmdo................',
	'.........okkmmmlllmmmmmmmmlkkkdo................',
	'.........okkkmmmmmmmmmmmmmkkkkdo................',
	'........olkkkkmmmmmmmmmmmmkkkmmo................',
	'........ollmmmmmmmmmmmmmmmmmmmmo................',
	'........olmmmmmmmmmmmmmmmmmmmmmmo...............',
	'........olmmmmmmmmmmmmmmmmmmmmmmo...............',
	'.......ollmmmmmmmmmmmmmmmmmmmmmmmo..............',
	'.......ollmmmoommmmmmmmmmoommmmmmo..............',
	'......ollmmmospommmmmmmmospommmmmmo.............',
	'......ollmmmeepemmmmmmmmeepemmmmmmo.............',
	'.....ollmmmmeepemmmmmmmmeepemmmmmmdo............',
	'.....ollmmmmmmmmmmmmmmmmmmmmmmmmmddo............',
	'.....olmmmmmmmmmmmmnnnmmmmmmmmmmmddo............',
	'......ommmmmmmmmmmmmnmmmmmmmmmmdddo.............',
	'......oommmmmmmmmmmmommmmmmmmmdddoo.............',
	'........ommmmmmmmmdomodmmmmmddddo.....ooo.......',
	'.........ooddmmmmmmmmmmmddddddoo.....olllo......',
	'...........oooodddddddddddoooo.......ollmmo.....',
	'............oddoooooooooooddddo......olmmmo.....',
	'............olldddddddddddllllo.......ommmmo....',
	'............olmmllllllllllllddo.......ommmmo....',
	'...........ollmmmmmmmmmmmmdddddo.......ommmmo...',
	'...........ollmmmmmmmmmmmdddddooooo....ommmmo...',
	'...........odddmmmmmmmddddddoollllloo...ommmdo..',
	'...........ododdddmddddddddollllmmmmlo..ommmdo..',
	'...........odoooodmdddddoooollmmmmmmmmo..ommdo..',
	'...........odolllooodooolldollmmmmmmmmmo.ommdo..',
	'...........odolmmmdodolllldollmmmmmmmmmo.olmdo..',
	'...........odolmmmdodolmmmdollmmmmmmmmmdollmdo..',
	'............oolmmmdodolmmmdollmmmmmmmmmdollmdo..',
	'............oolmmmdodolmmmdollmmmmmmmmmdollmdo..',
	'............oolmmmdodolmmmdollmmmmmmmmmdollddo..',
	'.............olmmmdodolmmmdollmmmmmmmmmdollddo..',
	'.............olmmmmodolmmmmollmmmmmmmmddolddo...',
	'.............olmmmmodolmmmmollmmmmmmmmddolddo...',
	'............ollmmmmdollmmmmdolmmmmmmmddolddo....',
	'............ollmmmddollmmmddolmmmmmmdddodddo....',
	'............olmmmdddollmmdddollmmmmdddoddoo.....',
	'.............odddddooodddddolllmmddddodoo.......',
	'..............ooooo...ooooo.oodddddoooo.........',
	'..............................ooooo.............',
]

// Which fur pixels each pattern covers: t tabby stripe, w white patch
const PATTERN = [
	'................................................',
	'................................................',
	'................................................',
	'................................................',
	'................................................',
	'................................................',
	'.................t..t..t........................',
	'.................t..t..t........................',
	'.................t..t..t........................',
	'.................t..t..t........................',
	'.................t..t..t........................',
	'.................t..t..t........................',
	'................................................',
	'........t.......................t...............',
	'...............................t................',
	'................................................',
	'................................................',
	'................................................',
	'................................................',
	'.................ww...ww........................',
	'................wwww.wwww.......................',
	'...............wwwww.wwwww......................',
	'...............wwww.w.wwww......................',
	'................wwwwwwwww.............t.........',
	'.................wwwwwww.................t......',
	'........................................tt......',
	'...................wwww................tt.......',
	'...................wwww................t........',
	'..................wwwwww..................tt....',
	'...............tt.wwwwww..tt.............tt.....',
	'..............tttwwwwwwww.tt......t......t......',
	'..............tt.wwwwwwww...tt.....tt.......t...',
	'............t....wwwwwww.....tt.....tt.....tt...',
	'............t.................tt.....tt...tt....',
	'...............tttt...tttt.....tt.....t...t.....',
	'...............tttt...tttt......tt.....t.t......',
	'.................................tt.........t...',
	'............................t.....tt.......tt...',
	'...............tttt...tttt..tt.....tt.....tt....',
	'............................ttt....ttt...tt.....',
	'.............................tt.....tt...t......',
	'..............wwwww...wwwww...tt.....tt.........',
	'.............wwwwwww.wwwwwww....................',
	'.............wwwwwww.wwwwwww..............t.....',
	'.............wwwwwww.wwwwwww....................',
	'..............wwwww...wwwww.....................',
	'................................................',
	'................................................',
]

// Grayscale so a tint multiplies cleanly: white takes the tint colour exactly
const FUR_SHADES: Record<string, string> = { d: '#bebebe', m: '#e8e8e8', l: '#ffffff' }
const FIXED_COLOURS: Record<string, string> = { p: '#141414', s: '#ffffff', n: '#dc8c96', k: '#ebaab0' }

type Layer = 'pelt' | 'tabby' | 'white' | 'line' | 'iris' | 'fixed'
export type CatTextures = Record<Layer, Texture>

// The colour of one pixel on one layer, or undefined to leave it clear
function pixelColour(layer: Layer, shape: string, pattern: string): string | undefined {
	switch (layer) {
		case 'pelt':
			return FUR_SHADES[shape]
		case 'tabby':
			return pattern === 't' ? FUR_SHADES[shape] : undefined
		case 'white':
			return pattern === 'w' ? FUR_SHADES[shape] : undefined
		case 'line':
			return shape === 'o' ? '#ffffff' : undefined
		case 'iris':
			return shape === 'e' ? '#ffffff' : undefined
		case 'fixed':
			return FIXED_COLOURS[shape]
	}
}

function paint(layer: Layer): Texture {
	const canvas = document.createElement('canvas')
	canvas.width = CAT_SPRITE_SIZE
	canvas.height = CAT_SPRITE_SIZE
	const ctx = canvas.getContext('2d')
	if (!ctx) throw new Error('2D canvas unavailable')
	SHAPE.forEach((row, y) => {
		for (let x = 0; x < row.length; x++) {
			const colour = pixelColour(layer, row[x], PATTERN[y][x])
			if (!colour) continue
			ctx.fillStyle = colour
			ctx.fillRect(x, y, 1, 1)
		}
	})
	// Nearest keeps the pixels crisp when the sprite is scaled up
	return new Texture({ source: new CanvasSource({ resource: canvas, scaleMode: 'nearest' }) })
}

// Back to front, the order the layers are stacked in
export const CAT_LAYERS: Layer[] = ['pelt', 'tabby', 'white', 'line', 'iris', 'fixed']

// Callers own the textures and must destroy them with their scene
export function createCatTextures(): CatTextures {
	return Object.fromEntries(CAT_LAYERS.map((layer) => [layer, paint(layer)])) as CatTextures
}

// The tint for each layer, or null to hide it
export type CatLook = Record<Layer, number | null>

// Natural coats, each with the darker shade its tabby stripes use
const COATS = [
	{ coat: 0xe8964a, stripes: 0x9a4f1c }, // ginger
	{ coat: 0x9a7356, stripes: 0x4a3122 }, // brown
	{ coat: 0x8f939c, stripes: 0x484a52 }, // grey
	{ coat: 0xf2e4cc, stripes: 0xc8a57e }, // cream
	{ coat: 0x3d3838, stripes: 0x262222 }, // black
	{ coat: 0xffffff, stripes: 0xb8b8b8 }, // white
	{ coat: 0xc9a27a, stripes: 0x8a6440 }, // fawn
]
const EYES = [0xa3c93a, 0x4fa3dc, 0xe6b83c, 0xd98a2b, 0x6fb06a]

// Multiplies a colour towards black, for lineart that matches the coat
function darken(colour: number, by: number): number {
	const r = Math.round(((colour >> 16) & 0xff) * by)
	const g = Math.round(((colour >> 8) & 0xff) * by)
	const b = Math.round((colour & 0xff) * by)
	return (r << 16) | (g << 8) | b
}

// Hashes the id so a cat keeps the same look between visits
export function placeholderLook(cat: Cat): CatLook {
	let hash = 0
	for (let i = 0; i < cat.id.length; i++) hash = (hash * 31 + cat.id.charCodeAt(i)) | 0
	const roll = (sides: number) => {
		const value = Math.abs(hash) % sides
		hash = (hash * 1103515245 + 12345) | 0
		return value
	}
	const { coat, stripes } = COATS[roll(COATS.length)]
	return {
		pelt: coat,
		tabby: roll(2) === 0 ? stripes : null,
		white: roll(3) === 0 ? 0xffffff : null,
		line: darken(coat, 0.3),
		iris: EYES[roll(EYES.length)],
		fixed: 0xffffff,
	}
}
