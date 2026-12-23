// The tree jump minigame's game world, seen from a branch straight above: the
// forest floor, the landing circle in the middle, the prey moving about, and
// the cat's shadow closing in on the circle while it falls. It only draws the
// round it is given; the rules are in treeJumpRules.ts and the input and
// timer are TreeJumpGame.tsx's.

import { Assets, Container, Graphics, Sprite, Texture, type Application } from 'pixi.js'
import { PREY_BASE_WIDTH, preyArtUrl } from '../../sprites/prey/preyArt.ts'
import { CATCH_RADIUS, FALL_MS, X_LIMIT, Y_LIMIT, type TreeJumpRound } from './treeJumpRules.ts'

// A mouse's length in ground units (the field is 2 wide). Other prey scale by
// the same amount per pixel, so a rabbit is bigger than a mouse
const MOUSE_LENGTH = 0.24
// Where the circle's middle sits, as a share of the height
const CENTER_Y = 0.42
// How much the view zooms in as the cat drops, so the fall reads as a fall
const FALL_ZOOM = 0.18
// How far a prey rises at the top of a hop, and in flight, as a share of its
// size: it grows by that much and lifts off its shadow by that many lengths
const HOP_HEIGHT = 0.25
const FLY_HEIGHT = 0.6

export class TreeJumpScene {
	private readonly app: Application
	// Everything on the ground, zoomed together while the cat falls
	private readonly world = new Container()
	private readonly floor = new Graphics()
	private readonly ring = new Graphics()
	private readonly preyShadow = new Graphics()
	private readonly prey = new Sprite()
	private readonly catShadow = new Graphics()
	// The branch the cat is crouched on, in front of everything and not zoomed
	private readonly branch = new Graphics()
	private round: TreeJumpRound | null = null
	private destroyed = false

	constructor(app: Application, preyKey: string) {
		this.app = app
		this.prey.anchor.set(0.5)
		this.world.addChild(this.floor, this.ring, this.preyShadow, this.prey, this.catShadow)
		app.stage.addChild(this.world, this.branch)
		app.renderer.on('resize', this.redraw)
		this.drawStatic()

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

	show(round: TreeJumpRound) {
		this.round = round
		this.place()
	}

	destroy() {
		this.destroyed = true
		this.app.renderer.off('resize', this.redraw)
	}

	private readonly redraw = () => {
		this.drawStatic()
		this.place()
	}

	// Screen pixels per ground unit, and where ground 0, 0 lands on screen
	private frame() {
		const { width, height } = this.app.screen
		const unit = Math.min(width / 2 / (X_LIMIT + 0.08), (height * CENTER_Y) / (Y_LIMIT + 0.12))
		return { unit, cx: width / 2, cy: height * CENTER_Y }
	}

	private drawStatic() {
		const { width, height } = this.app.screen
		const { unit } = this.frame()
		// The floor is drawn around 0, 0 and the world container is moved to the
		// circle's middle, so zooming in keeps the circle in place
		const g = this.floor.clear()
		g.rect(-width, -height, width * 2, height * 2).fill(0x4c5a34)
		// Leaf litter and moss, scattered the same way every time
		const rng = seeded(7)
		for (let i = 0; i < 140; i++) {
			const x = (rng() * 2 - 1) * width
			const y = (rng() * 2 - 1) * height
			const r = (0.015 + rng() * 0.03) * unit
			const tone = [0x5e6b3c, 0x6b5a34, 0x3e5230, 0x7a6a40, 0x445c34][Math.floor(rng() * 5)]
			g.ellipse(x, y, r * 1.6, r).fill({ color: tone, alpha: 0.9 })
		}
		for (let i = 0; i < 40; i++) {
			const x = (rng() * 2 - 1) * width
			const y = (rng() * 2 - 1) * height
			g.circle(x, y, (0.008 + rng() * 0.01) * unit).fill(0x8a7a60)
		}

		// The landing spot: a soft patch with a dashed ring at the catch radius
		const radius = CATCH_RADIUS * unit
		const ring = this.ring.clear()
		ring.circle(0, 0, radius).fill({ color: 0xfff7e0, alpha: 0.12 })
		const dashes = 20
		for (let i = 0; i < dashes; i++) {
			const a = (i / dashes) * Math.PI * 2
			ring
				.moveTo(Math.cos(a) * radius, Math.sin(a) * radius)
				.arc(0, 0, radius, a, a + (Math.PI * 2) / dashes / 2)
				.stroke({ width: Math.max(2, unit * 0.012), color: 0xfff7e0, alpha: 0.85 })
		}

		// A thick bough coming in from the left at the bottom, with a few leaves,
		// clear of the jump button on the right
		const b = this.branch.clear()
		const y0 = height * 0.86
		b.moveTo(-10, y0 - 30)
			.bezierCurveTo(width * 0.3, y0 - 50, width * 0.45, y0 - 10, width * 0.62, y0 + 40)
			.lineTo(width * 0.5, height + 20)
			.lineTo(-10, height + 20)
			.closePath()
			.fill(0x4b3621)
		b.moveTo(-10, y0 - 22)
			.bezierCurveTo(width * 0.28, y0 - 40, width * 0.42, y0 - 6, width * 0.56, y0 + 40)
			.stroke({ width: 3, color: 0x6b4e2e, alpha: 0.8 })
		b.poly(leafPoints(width * 0.12, y0 - 52, unit * 0.08, -0.6)).fill(0x2f5a2a)
		b.poly(leafPoints(width * 0.33, y0 - 50, unit * 0.07, 0.4)).fill(0x3d6b33)
		b.poly(leafPoints(width * 0.05, y0 - 20, unit * 0.06, 0.9)).fill(0x3d6b33)
		b.poly(leafPoints(width * 0.48, y0 - 20, unit * 0.06, -0.3)).fill(0x2f5a2a)
	}

	private place() {
		const round = this.round
		if (!round) return
		const { unit, cx, cy } = this.frame()

		// How far through the fall the cat is: 0 on the branch, 1 on the ground
		const fall = round.fallLeftMs === null ? 0 : 1 - round.fallLeftMs / FALL_MS
		const eased = fall * fall
		this.world.position.set(cx, cy)
		this.world.scale.set(1 + FALL_ZOOM * eased)

		// The cat's shadow starts wide and faint and tightens onto the circle
		const shadow = this.catShadow.clear()
		if (round.fallLeftMs !== null) {
			const r = CATCH_RADIUS * unit * (2.4 - 1.3 * eased)
			shadow.ellipse(0, 0, r, r * 0.8).fill({ color: 0x000000, alpha: 0.15 + 0.4 * eased })
		}

		const texture = this.prey.texture
		const px = round.x * unit
		const py = round.y * unit
		const speed = Math.hypot(round.vx, round.vy)
		const t = round.elapsedMs / 1000
		const len = texture.width > 1 ? (texture.width / PREY_BASE_WIDTH) * MOUSE_LENGTH * unit : MOUSE_LENGTH * unit
		// Seen from above, a hopping or flying prey rises towards the cat: it
		// grows a little and lifts off its shadow, which stays on the ground
		const lift = round.lift * (round.profile.gaits[round.gait].flies ? FLY_HEIGHT : HOP_HEIGHT)
		if (texture.width > 1) {
			const s = ((MOUSE_LENGTH * unit) / PREY_BASE_WIDTH) * (1 + lift)
			// The art faces left, so mirror it when heading right. A running prey
			// bobs in time with its feet, faster the faster it goes; a nibbling one
			// dips its head. Hops and flight carry their own motion, so no bob
			const running = speed > 0.05 && round.lift === 0
			const bob = running ? Math.sin(t * (14 + speed * 18)) * 0.06 * Math.min(1, speed) : 0
			this.prey.scale.set(s * -round.facing, s * (1 + bob))
			const nibble = round.gait === 'nibble' && round.outcome === 'playing' ? Math.sin(t * 9) * 0.06 : 0
			this.prey.rotation = Math.atan2(round.vy, Math.abs(round.vx) + 0.001) * 0.4 * round.facing + nibble * -round.facing
		}
		this.prey.position.set(px, py - lift * len)
		this.preyShadow
			.clear()
			.ellipse(px, py + len * 0.18, len * 0.5 * (1 - lift * 0.4), len * 0.16 * (1 - lift * 0.4))
			.fill({ color: 0x000000, alpha: 0.3 * (1 - lift) })
	}
}

// A leaf as a pointed oval, rotated, for Graphics.poly
function leafPoints(x: number, y: number, size: number, rot: number) {
	const points: number[] = []
	const steps = 12
	for (let i = 0; i < steps; i++) {
		const a = (i / steps) * Math.PI * 2
		// Pinched at both tips
		const lx = Math.cos(a) * size
		const ly = Math.sin(a) * size * 0.4 * Math.abs(Math.cos(a / 2) * Math.sin(a / 2) * 2) ** 0.3
		points.push(x + lx * Math.cos(rot) - ly * Math.sin(rot), y + lx * Math.sin(rot) + ly * Math.cos(rot))
	}
	return points
}

// A small repeatable random, so the floor looks the same on every resize
function seeded(seed: number) {
	let s = seed
	return () => {
		s = (s * 1664525 + 1013904223) % 4294967296
		return s / 4294967296
	}
}
