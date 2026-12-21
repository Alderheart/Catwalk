// Draws the camp ground, trees and one cat sprite per cat, and reports which
// cat is being looked at. It does not render the cat info itself: that is
// React UI (see CatTooltip.tsx), so this only hands back the cat and its spot.

import {
	Assets,
	CanvasSource,
	Container,
	Graphics,
	Rectangle,
	Sprite,
	Texture,
	TilingSprite,
	type Application,
	type FederatedPointerEvent,
} from 'pixi.js'
import type { Cat, LifeStage } from '../../api/cats.ts'
import { CAT_ART_SIZE, catArtKey, drawCat, loadCatParts, type CatParts } from '../../sprites/cat/catArt.ts'
import { placeholderArt } from '../../sprites/cat/placeholderArt.ts'
import { campRect, catRects, type Rect } from './campLayout.ts'
import groundUrl from './art/ground.png'
import tree1Url from './art/tree-1.png'
import tree2Url from './art/tree-2.png'

type CampArt = { ground: Texture; trees: Texture[] }

// rect is in the stage's CSS pixels, so the DOM can line up with it
export type CatFocus = { cat: Cat; rect: Rect; stageWidth: number } | null

// Younger cats are drawn smaller inside their spot; the tap area stays the full spot
const STAGE_SCALE: Record<LifeStage, number> = {
	kit: 2 / 3,
	adolescent: 5 / 6,
	adult: 1,
	elder: 1,
}

type CatView = { cat: Cat; rect: Rect; shadow: Graphics; footprint: { x: number; y: number; width: number } }

export class CampScene {
	private readonly app: Application
	private readonly onFocus: (focus: CatFocus) => void
	private readonly ground = new Container()
	private readonly treeLayer = new Container()
	private readonly catLayer = new Container()
	private cats: Cat[] = []
	// Both load async; the camp draws without them until they arrive
	private parts: CatParts | null = null
	private art: CampArt | null = null
	private destroyed = false
	// One texture per distinct look, owned by this scene
	private readonly catTextures = new Map<string, Texture>()
	private views: CatView[] = []
	// Hover only comes from a mouse; a tap pins a cat until something else is tapped
	private hoveredId: string | null = null
	private pinnedId: string | null = null

	constructor(app: Application, onFocus: (focus: CatFocus) => void) {
		this.app = app
		this.onFocus = onFocus

		// Tapping empty space clears the pinned cat
		app.stage.eventMode = 'static'
		app.stage.hitArea = app.screen
		app.stage.on('pointertap', () => this.setPinned(null))

		app.stage.addChild(this.ground, this.treeLayer, this.catLayer)
		app.renderer.on('resize', this.redraw)
		this.redraw()

		Promise.all([loadCatParts(), Assets.load<Texture>([groundUrl, tree1Url, tree2Url])])
			.then(([parts, loaded]) => {
				if (this.destroyed) return
				this.parts = parts
				this.art = { ground: loaded[groundUrl], trees: [loaded[tree1Url], loaded[tree2Url]] }
				this.redraw()
			})
			.catch((err) => console.error('Camp art failed to load', err))
	}

	setCats(cats: Cat[]) {
		this.cats = cats
		if (!cats.some((c) => c.id === this.pinnedId)) this.pinnedId = null
		if (!cats.some((c) => c.id === this.hoveredId)) this.hoveredId = null
		this.redraw()
	}

	destroy() {
		this.destroyed = true
		this.app.renderer.off('resize', this.redraw)
		for (const layer of [this.ground, this.treeLayer, this.catLayer]) {
			for (const child of layer.removeChildren()) child.destroy({ children: true })
		}
		// Camp art stays in the Assets cache for the next mount; cat textures are ours
		for (const texture of this.catTextures.values()) texture.destroy(true)
		this.catTextures.clear()
	}

	private catTexture(cat: Cat, parts: CatParts): Texture {
		const art = placeholderArt(cat.id)
		const key = catArtKey(art)
		let texture = this.catTextures.get(key)
		if (!texture) {
			// Nearest keeps the pixel art crisp when scaled up
			texture = new Texture({ source: new CanvasSource({ resource: drawCat(parts, art), scaleMode: 'nearest' }) })
			this.catTextures.set(key, texture)
		}
		return texture
	}

	private drawGround(camp: Rect) {
		for (const child of this.ground.removeChildren()) child.destroy({ children: true })
		for (const child of this.treeLayer.removeChildren()) child.destroy({ children: true })
		const shape = () => new Graphics().roundRect(camp.x, camp.y, camp.width, camp.height, 12)
		if (this.art) {
			const tiles = new TilingSprite({ texture: this.art.ground, width: camp.width, height: camp.height })
			tiles.position.set(camp.x, camp.y)
			const mask = shape().fill(0xffffff)
			tiles.mask = mask
			this.ground.addChild(tiles, mask)

			// Two trees at the back corners, behind every cat
			const [left, right] = this.art.trees
			const height = camp.height * 0.28
			for (const [texture, x] of [
				[left, camp.x + camp.width * 0.02],
				[right, camp.x + camp.width * 0.98],
			] as const) {
				const tree = new Sprite(texture)
				tree.anchor.set(x > camp.x + camp.width / 2 ? 1 : 0, 1)
				tree.scale.set(height / texture.height)
				tree.position.set(x, camp.y + height * 0.7)
				this.treeLayer.addChild(tree)
			}
		} else {
			this.ground.addChild(shape().fill(0x4a6b56))
		}
		this.ground.addChild(shape().stroke({ width: 2, color: 0x2f4a3a }))
	}

	private setPinned(id: string | null) {
		this.pinnedId = id
		this.refreshFocus()
	}

	private setHovered(id: string | null) {
		if (this.hoveredId === id) return
		this.hoveredId = id
		this.refreshFocus()
	}

	// Rebuilds every cat. Only runs when the cats or the screen size change,
	// so hover doesn't recreate the object under the pointer
	private readonly redraw = () => {
		const camp = campRect(this.app.screen.width, this.app.screen.height)
		this.drawGround(camp)

		// Textures are cached, so only the containers and their sprites go
		for (const child of this.catLayer.removeChildren()) child.destroy({ children: true })
		this.views = []
		const parts = this.parts

		const rects = catRects(this.cats.length, camp)
		this.cats.forEach((cat, i) => {
			const rect = rects[i]
			const view = new Container()
			view.eventMode = 'static'
			view.cursor = 'pointer'
			view.hitArea = new Rectangle(rect.x, rect.y, rect.width, rect.height)
			view.on('pointerover', (e: FederatedPointerEvent) => {
				if (e.pointerType === 'mouse') this.setHovered(cat.id)
			})
			view.on('pointerout', (e: FederatedPointerEvent) => {
				if (e.pointerType === 'mouse' && this.hoveredId === cat.id) this.setHovered(null)
			})
			view.on('pointertap', (e: FederatedPointerEvent) => {
				e.stopPropagation()
				this.setPinned(this.pinnedId === cat.id ? null : cat.id)
			})

			// Paws sit on the bottom of the spot, centred. Adults snap to half-pixel
			// steps so the art stays crisp at 2x, where single pixels would otherwise
			// drop out; at three steps, kits land on two steps too
			const step = CAT_ART_SIZE / 2
			const adult = rect.width >= step ? Math.floor(rect.width / step) * step : rect.width
			const size = adult * STAGE_SCALE[cat.lifeStage]
			const x = rect.x + (rect.width - size) / 2
			const y = rect.y + rect.height - size
			const shadow = new Graphics()
			view.addChild(shadow)
			if (parts) {
				const sprite = new Sprite(this.catTexture(cat, parts))
				sprite.position.set(x, y)
				sprite.setSize(size)
				view.addChild(sprite)
			}
			this.catLayer.addChild(view)
			this.views.push({ cat, rect, shadow, footprint: { x: x + size / 2, y: rect.y + rect.height - size * 0.04, width: size * 0.55 } })
		})

		this.refreshFocus()
	}

	// Rings the focused cat's ground shadow and tells React which one it is
	private refreshFocus() {
		const focusedId = this.hoveredId ?? this.pinnedId
		let focus: CatFocus = null
		for (const { cat, rect, shadow, footprint } of this.views) {
			const focused = cat.id === focusedId
			shadow.clear().ellipse(footprint.x, footprint.y, footprint.width / 2, footprint.width / 8)
			if (focused) {
				shadow.fill({ color: 0xfafaf9, alpha: 0.35 }).stroke({ width: 2, color: 0xfafaf9 })
				focus = { cat, rect, stageWidth: this.app.screen.width }
			} else {
				shadow.fill({ color: 0x000000, alpha: 0.25 })
			}
		}
		this.onFocus(focus)
	}
}
