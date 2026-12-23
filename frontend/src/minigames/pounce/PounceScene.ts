// The pounce minigame's game world: a field with the prey far off in the
// middle, growing closer as the cat creeps up, and a bubble above it showing
// its mood. It only draws the round it is given; the rules are in
// pounceRules.ts and the input and timer are PounceGame.tsx's.

import { Assets, Container, Graphics, Sprite, Text, Texture, type Application } from 'pixi.js'
import { PREY_BASE_WIDTH, preyArtUrl } from '../../sprites/prey/preyArt.ts'
import type { PreyMood, PounceRound } from './pounceRules.ts'

// The prey art has no moods yet, so an emoji in a bubble above it carries them
const MOOD_LOOK: Record<PreyMood, { mark: string; color: number }> = {
	calm: { mark: '😌', color: 0x4d7c0f },
	suspicious: { mark: '🤨', color: 0xd97706 },
	alert: { mark: '😱', color: 0xdc2626 },
}

// Where the horizon sits, as a share of the height
const HORIZON = 0.3
// Width of a mouse-sized prey as a share of the screen width, far off and
// right in front. Bigger prey scale by the same amount per pixel, so a rabbit
// looms larger than a mouse
const FAR_WIDTH = 0.08
const NEAR_WIDTH = 0.55
const BUBBLE_RADIUS = 22

// What a calm prey does while it isn't watching, so each kind looks like
// itself: a sparrow hops about, a squirrel twitches, a rabbit shuffles. Only
// looks; its timing is in pounceRules.ts. Prey not listed sits and feeds
type Idle = { hopHz: number; hopHeight: number; twitchHz: number; twitch: number }
const IDLE: Record<string, Idle> = {
	sparrow: { hopHz: 3, hopHeight: 0.12, twitchHz: 0, twitch: 0 },
	squirrel: { hopHz: 0, hopHeight: 0, twitchHz: 7, twitch: 0.05 },
	rabbit: { hopHz: 0.6, hopHeight: 0.06, twitchHz: 0, twitch: 0 },
}

export class PounceScene {
	private readonly app: Application
	private readonly idle: Idle | undefined
	private readonly field = new Graphics()
	private readonly prey = new Sprite()
	private readonly bubble = new Container()
	private readonly bubbleBack = new Graphics()
	private readonly bubbleMark = new Text({
		text: '',
		style: { fontSize: 24, fontFamily: 'sans-serif' },
	})
	private round: PounceRound | null = null
	private shownMood: PreyMood | null = null
	private destroyed = false

	constructor(app: Application, preyKey: string) {
		this.app = app
		this.idle = IDLE[preyKey]
		this.prey.anchor.set(0.5, 1)
		this.bubbleMark.anchor.set(0.5)
		this.bubble.addChild(this.bubbleBack, this.bubbleMark)
		app.stage.addChild(this.field, this.prey, this.bubble)
		app.renderer.on('resize', this.redraw)
		this.drawField()

		Assets.load<Texture>(preyArtUrl(preyKey))
			.then((texture) => {
				if (this.destroyed) return
				// Nearest keeps the pixel art crisp when scaled up
				texture.source.scaleMode = 'nearest'
				this.prey.texture = texture
				this.redraw()
			})
			.catch((err) => console.error('Prey art failed to load', err))
	}

	show(round: PounceRound) {
		this.round = round
		this.placePrey()
	}

	destroy() {
		this.destroyed = true
		this.app.renderer.off('resize', this.redraw)
	}

	private readonly redraw = () => {
		this.drawField()
		this.placePrey()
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

	private placePrey() {
		const round = this.round
		if (!round) return
		const { width, height } = this.app.screen
		// Ease the approach so the last stretch feels close, like the cat is right there
		const near = round.progress ** 2
		const pixelSize = (width * (FAR_WIDTH + (NEAR_WIDTH - FAR_WIDTH) * near)) / PREY_BASE_WIDTH
		const horizon = height * HORIZON
		// Stops short of the bottom, where the round buttons float over the field
		const groundY = horizon + (height * 0.7 - horizon) * (0.08 + 0.92 * near)

		const texture = this.prey.texture
		if (texture.width > 1) this.prey.scale.set(pixelSize)
		// The alert prey rears up a little so it reads at a glance without the bubble
		const rear = round.mood === 'alert' ? -0.08 : 0
		// It only fidgets while calm; a suspicious prey goes still to listen
		const idle = round.mood === 'calm' && round.outcome === 'playing' ? this.idle : undefined
		const t = round.elapsedMs / 1000
		const hop = idle ? Math.abs(Math.sin(t * Math.PI * idle.hopHz)) * idle.hopHeight : 0
		const twitch = idle ? Math.sin(t * Math.PI * 2 * idle.twitchHz) * idle.twitch : 0
		this.prey.rotation = rear + twitch
		const preyHeightNow = texture.width > 1 ? this.prey.height : 0
		this.prey.position.set(width / 2, groundY - hop * preyHeightNow)

		const preyHeight = texture.width > 1 ? this.prey.height : pixelSize * 7
		this.bubble.position.set(width / 2, groundY - preyHeight - BUBBLE_RADIUS - 10)
		if (this.shownMood !== round.mood) {
			this.shownMood = round.mood
			const look = MOOD_LOOK[round.mood]
			this.bubbleBack.clear().circle(0, 0, BUBBLE_RADIUS).fill(look.color).stroke({ width: 3, color: 0xffffff })
			this.bubbleMark.text = look.mark
		}
	}
}
