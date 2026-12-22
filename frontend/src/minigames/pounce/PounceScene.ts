// The pounce minigame's game world: a field with the mouse far off in the
// middle, growing closer as the cat creeps up, and a bubble above it showing
// its mood. It only draws the round it is given; the rules are in
// pounceRules.ts and the input and timer are PounceGame.tsx's.

import { Assets, Container, Graphics, Sprite, Text, Texture, type Application } from 'pixi.js'
import mouseUrl from './art/mouse.png'
import type { MouseMood, PounceRound } from './pounceRules.ts'

// The mouse art has no moods yet, so a bubble above it carries them
const MOOD_LOOK: Record<MouseMood, { mark: string; color: number }> = {
	calm: { mark: '♪', color: 0x4d7c0f },
	suspicious: { mark: '?', color: 0xd97706 },
	alert: { mark: '!', color: 0xdc2626 },
}

// Where the horizon sits, as a share of the height
const HORIZON = 0.3
// Mouse width as a share of the screen width, far off and right in front
const FAR_WIDTH = 0.08
const NEAR_WIDTH = 0.55
const BUBBLE_RADIUS = 22

export class PounceScene {
	private readonly app: Application
	private readonly field = new Graphics()
	private readonly mouse = new Sprite()
	private readonly bubble = new Container()
	private readonly bubbleBack = new Graphics()
	private readonly bubbleMark = new Text({
		text: '',
		style: { fill: 0xffffff, fontSize: 26, fontWeight: 'bold', fontFamily: 'sans-serif' },
	})
	private round: PounceRound | null = null
	private shownMood: MouseMood | null = null
	private destroyed = false

	constructor(app: Application) {
		this.app = app
		this.mouse.anchor.set(0.5, 1)
		this.bubbleMark.anchor.set(0.5)
		this.bubble.addChild(this.bubbleBack, this.bubbleMark)
		app.stage.addChild(this.field, this.mouse, this.bubble)
		app.renderer.on('resize', this.redraw)
		this.drawField()

		Assets.load<Texture>(mouseUrl)
			.then((texture) => {
				if (this.destroyed) return
				// Nearest keeps the pixel art crisp when scaled up
				texture.source.scaleMode = 'nearest'
				this.mouse.texture = texture
				this.redraw()
			})
			.catch((err) => console.error('Mouse art failed to load', err))
	}

	show(round: PounceRound) {
		this.round = round
		this.placeMouse()
	}

	destroy() {
		this.destroyed = true
		this.app.renderer.off('resize', this.redraw)
	}

	private readonly redraw = () => {
		this.drawField()
		this.placeMouse()
	}

	private drawField() {
		const { width, height } = this.app.screen
		const horizon = height * HORIZON
		this.field
			.clear()
			.rect(0, 0, width, horizon)
			.fill(0x1c3d2e)
			.rect(0, horizon, width, height - horizon)
			.fill(0x4a6b56)
			// A darker band near the horizon, so the field reads as having depth
			.rect(0, horizon, width, (height - horizon) * 0.15)
			.fill(0x3d5c48)
	}

	private placeMouse() {
		const round = this.round
		if (!round) return
		const { width, height } = this.app.screen
		// Ease the approach so the last stretch feels close, like the cat is right there
		const near = round.progress ** 2
		const mouseWidth = width * (FAR_WIDTH + (NEAR_WIDTH - FAR_WIDTH) * near)
		const horizon = height * HORIZON
		// Stops short of the bottom, where the round buttons float over the field
		const groundY = horizon + (height * 0.7 - horizon) * (0.08 + 0.92 * near)

		const texture = this.mouse.texture
		if (texture.width > 1) this.mouse.scale.set(mouseWidth / texture.width)
		// The alert mouse rears up a little so it reads at a glance without the bubble
		const rear = round.mood === 'alert' ? -0.08 : 0
		this.mouse.rotation = rear
		this.mouse.position.set(width / 2, groundY)

		const mouseHeight = texture.width > 1 ? this.mouse.height : mouseWidth * 0.4
		this.bubble.position.set(width / 2, groundY - mouseHeight - BUBBLE_RADIUS - 10)
		if (this.shownMood !== round.mood) {
			this.shownMood = round.mood
			const look = MOOD_LOOK[round.mood]
			this.bubbleBack.clear().circle(0, 0, BUBBLE_RADIUS).fill(look.color).stroke({ width: 3, color: 0xffffff })
			this.bubbleMark.text = look.mark
		}
	}
}
