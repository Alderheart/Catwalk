// A stand-in look for each cat until the backend stores pelt colours and
// patterns. Hashing the id keeps a cat's look the same between visits. Visual
// only: delete this once cats carry real pelt data.

import type { CatArt, CatColours } from './types.ts'

// Natural coats: fur, then the darker shades for its other slots and stripes
export const COAT_PRESETS: { name: string; colours: CatColours }[] = [
	{ name: 'Ginger', colours: { primary: 0xe8964a, secondary: 0x8a4a1e, tertiary: 0x3a1f10, stripe: 0xb4622a, stripeShade: 0x6e3514 } },
	{ name: 'Brown', colours: { primary: 0x9a7356, secondary: 0x4f3626, tertiary: 0x231711, stripe: 0x5e412c, stripeShade: 0x3a281b } },
	{ name: 'Grey', colours: { primary: 0x9a9ea6, secondary: 0x4b4e55, tertiary: 0x222428, stripe: 0x5d6069, stripeShade: 0x3c3e44 } },
	{ name: 'Cream', colours: { primary: 0xf0e0c4, secondary: 0xa88d6c, tertiary: 0x4a3a2a, stripe: 0xd4b48c, stripeShade: 0xa0825e } },
	{ name: 'Black', colours: { primary: 0x3a3636, secondary: 0x1c1a1a, tertiary: 0x0c0b0b, stripe: 0x262323, stripeShade: 0x161414 } },
	{ name: 'White', colours: { primary: 0xf6f4f0, secondary: 0xa9a49c, tertiary: 0x4a4744, stripe: 0xcfcac2, stripeShade: 0x9c968d } },
	{ name: 'Fawn', colours: { primary: 0xc9a27a, secondary: 0x7a5a3c, tertiary: 0x33261a, stripe: 0x9a7650, stripeShade: 0x6a4e32 } },
]

export function placeholderArt(id: string): CatArt {
	// Ids share long prefixes, so every character is mixed hard before rolling
	let hash = 0x811c9dc5
	for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 0x01000193)
	const roll = (sides: number) => {
		hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d)
		hash = Math.imul(hash ^ (hash >>> 12), 0x297a2d39)
		hash ^= hash >>> 15
		return (hash >>> 0) % sides
	}
	return {
		pose: 'sit',
		legs: 0,
		tail: roll(4),
		stripes: roll(2) === 0,
		flipped: roll(2) === 0,
		colours: COAT_PRESETS[roll(COAT_PRESETS.length)].colours,
	}
}
