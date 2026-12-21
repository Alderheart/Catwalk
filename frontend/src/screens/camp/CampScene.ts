// Draws the camp and a sitting cat sprite per cat, and reports which cat is
// being looked at. It does not render the cat info itself: that is React UI
// (see CatTooltip.tsx), so this only hands back the cat and its spot.

import { Container, Graphics, Rectangle, Sprite, type Application, type FederatedPointerEvent } from 'pixi.js'
import type { Cat, LifeStage } from '../../api/cats.ts'
import { campRect, catRects, type Rect } from './campLayout.ts'
import { CAT_LAYERS, CAT_SPRITE_SIZE, createCatTextures, placeholderLook, type CatTextures } from './catSprite.ts'

// rect is in the stage's CSS pixels, so the DOM can line up with it
export type CatFocus = { cat: Cat; rect: Rect; stageWidth: number } | null

// Younger cats sit smaller inside their spot; the tap area stays the full spot
const STAGE_SCALE: Record<LifeStage, number> = {
	kit: 0.6,
	adolescent: 0.8,
	adult: 1,
	elder: 1,
}

type CatView = { cat: Cat; rect: Rect; shadow: Graphics; footprint: { x: number; y: number; width: number } }

export class CampScene {
	private readonly app: Application
	private readonly onFocus: (focus: CatFocus) => void
	private readonly ground = new Graphics()
	private readonly catLayer = new Container()
	private cats: Cat[] = []
	private readonly textures: CatTextures = createCatTextures()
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

		app.stage.addChild(this.ground, this.catLayer)
		app.renderer.on('resize', this.redraw)
		this.redraw()
	}

	setCats(cats: Cat[]) {
		this.cats = cats
		if (!cats.some((c) => c.id === this.pinnedId)) this.pinnedId = null
		if (!cats.some((c) => c.id === this.hoveredId)) this.hoveredId = null
		this.redraw()
	}

	destroy() {
		this.app.renderer.off('resize', this.redraw)
		for (const child of this.catLayer.removeChildren()) child.destroy({ children: true })
		for (const texture of Object.values(this.textures)) texture.destroy(true)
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
		this.ground
			.clear()
			.roundRect(camp.x, camp.y, camp.width, camp.height, 12)
			.fill(0x3f6212)
			.stroke({ width: 2, color: 0x65a30d })

		// Textures are shared, so only the containers and their sprites go
		for (const child of this.catLayer.removeChildren()) child.destroy({ children: true })
		this.views = []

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

			// Paws sit on the bottom of the spot, centred. Sizes snap to half-pixel
			// steps so the art stays crisp at 2x, where lineart would otherwise drop out
			const step = CAT_SPRITE_SIZE / 2
			const wanted = rect.width * STAGE_SCALE[cat.lifeStage]
			const size = wanted >= step ? Math.floor(wanted / step) * step : wanted
			const x = rect.x + (rect.width - size) / 2
			const y = rect.y + rect.height - size
			const shadow = new Graphics()
			view.addChild(shadow)
			const look = placeholderLook(cat)
			for (const layer of CAT_LAYERS) {
				const tint = look[layer]
				if (tint === null) continue
				const sprite = new Sprite(this.textures[layer])
				sprite.tint = tint
				sprite.position.set(x, y)
				sprite.setSize(size)
				view.addChild(sprite)
			}
			this.catLayer.addChild(view)
			this.views.push({ cat, rect, shadow, footprint: { x: x + size / 2, y: rect.y + rect.height - size * 0.06, width: size * 0.8 } })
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
