// Builds one cat image from the grayscale sprite parts in parts/ (the old
// Kibbygen art). Each shade of gray in a part is a colour slot, not a shade:
// the parts are recoloured by swapping each gray for that slot's colour, then
// stacked tail, legs, body, head. The sit pose has its own tail, body (front
// legs included) and a head turned toward the viewer, all drawn in place.
// Plain 2D canvas with no Pixi, so the camp and the admin sprite lab draw
// cats the same way. It must not decide what a
// cat looks like: that comes from the caller (and later from the backend).
//
// New parts must be 58x58, aligned with the others, fully opaque or fully
// clear, and use only the grays below (a stripes file per part, using the
// stripe grays). Other grays are left blank.

import type { CatArt, CatColours } from './types.ts'

export const CAT_ART_SIZE = 58
// Legs are a walk cycle; tails are the matching sway
export const LEG_FRAMES = 4
export const TAIL_FRAMES = 4

// The grays the art uses, and the slot each one paints
const BASE_SLOTS: Record<number, keyof CatColours> = { 147: 'primary', 67: 'secondary', 39: 'tertiary' }
const STRIPE_SLOTS: Record<number, keyof CatColours> = { 67: 'stripe', 48: 'stripeShade' }

const partUrls = import.meta.glob<string>('./parts/*.png', { eager: true, query: '?url', import: 'default' })

type Part = { base: ImageData; stripes: ImageData }
export type CatParts = {
	head: Part
	body: Part
	legs: Part[]
	tails: Part[]
	sitTail: Part
	sitBody: Part
	sitHead: Part
}

function loadImageData(name: string): Promise<ImageData> {
	const url = partUrls[`./parts/${name}.png`]
	if (!url) return Promise.reject(new Error(`Missing cat part ${name}`))
	const image = new Image()
	image.src = url
	return image.decode().then(() => {
		const canvas = document.createElement('canvas')
		canvas.width = CAT_ART_SIZE
		canvas.height = CAT_ART_SIZE
		const ctx = canvas.getContext('2d', { willReadFrequently: true })
		if (!ctx) throw new Error('2D canvas unavailable')
		ctx.drawImage(image, 0, 0)
		return ctx.getImageData(0, 0, CAT_ART_SIZE, CAT_ART_SIZE)
	})
}

async function loadPart(name: string): Promise<Part> {
	const [base, stripes] = await Promise.all([loadImageData(name), loadImageData(`${name}-stripes`)])
	return { base, stripes }
}

let partsPromise: Promise<CatParts> | null = null

// Loads every part once per page; later calls share the same promise
export function loadCatParts(): Promise<CatParts> {
	partsPromise ??= Promise.all([
		loadPart('head'),
		loadPart('body'),
		Promise.all(Array.from({ length: LEG_FRAMES }, (_, i) => loadPart(`legs-${i + 1}`))),
		Promise.all(Array.from({ length: TAIL_FRAMES }, (_, i) => loadPart(`tail-${i + 1}`))),
		loadPart('sit-tail'),
		loadPart('sit-body'),
		loadPart('sit-head'),
	]).then(([head, body, legs, tails, sitTail, sitBody, sitHead]) => ({
		head,
		body,
		legs,
		tails,
		sitTail,
		sitBody,
		sitHead,
	}))
	return partsPromise
}

// Paints one layer's slots onto out, mirrored when flipped. Unknown grays are
// skipped so a stray pixel in new art shows up as a gap instead of a wrong colour
function paint(out: ImageData, layer: ImageData, slots: Record<number, keyof CatColours>, art: CatArt) {
	const src = layer.data
	const dst = out.data
	for (let y = 0; y < CAT_ART_SIZE; y++) {
		for (let x = 0; x < CAT_ART_SIZE; x++) {
			const i = (y * CAT_ART_SIZE + x) * 4
			if (src[i + 3] < 128) continue
			const slot = slots[src[i]]
			if (!slot) continue
			const outX = art.flipped ? CAT_ART_SIZE - 1 - x : x
			const o = (y * CAT_ART_SIZE + outX) * 4
			const colour = art.colours[slot]
			dst[o] = (colour >> 16) & 0xff
			dst[o + 1] = (colour >> 8) & 0xff
			dst[o + 2] = colour & 0xff
			dst[o + 3] = 255
		}
	}
}

// Back to front
function layersFor(parts: CatParts, art: CatArt): Part[] {
	if (art.pose === 'sit') return [parts.sitTail, parts.sitBody, parts.sitHead]
	return [parts.tails[art.tail % TAIL_FRAMES], parts.legs[art.legs % LEG_FRAMES], parts.body, parts.head]
}

// Draws the cat into a new canvas the size of the art
export function drawCat(parts: CatParts, art: CatArt): HTMLCanvasElement {
	const out = new ImageData(CAT_ART_SIZE, CAT_ART_SIZE)
	for (const part of layersFor(parts, art)) {
		paint(out, part.base, BASE_SLOTS, art)
		if (art.stripes) paint(out, part.stripes, STRIPE_SLOTS, art)
	}
	const canvas = document.createElement('canvas')
	canvas.width = CAT_ART_SIZE
	canvas.height = CAT_ART_SIZE
	canvas.getContext('2d')?.putImageData(out, 0, 0)
	return canvas
}

// Identifies a drawing, so callers can cache one image per distinct look
export function catArtKey(art: CatArt): string {
	const c = art.colours
	return [art.pose, art.legs, art.tail, art.stripes ? 1 : 0, art.flipped ? 1 : 0, c.primary, c.secondary, c.tertiary, c.stripe, c.stripeShade].join(':')
}
