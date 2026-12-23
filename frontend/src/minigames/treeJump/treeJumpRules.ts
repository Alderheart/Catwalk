// The tree jump card's rules, as a plain state machine with no React or Pixi,
// so the prey's movement and the timing can be tuned and checked without a
// screen. TreeJumpGame.tsx feeds it time and input; TreeJumpScene.ts only
// draws what it returns.
//
// The cat is on a branch looking straight down. The prey moves around the
// ground below, and a circle in the middle marks where the cat lands. The
// jump takes a moment to fall, and only where the prey is on landing counts,
// so the player has to read where it is going, not just where it is.
//
// The prey moves like a small animal rather than a pendulum: it picks a gait
// (freeze, nibble, walk, scurry or sprint), heads for a spot, speeds up and
// slows down with limited acceleration, and darts usually end in a freeze.

// Ground coordinates: x runs -1 (left edge) to 1 (right edge), y runs the same
// units down the screen, from -Y_LIMIT to Y_LIMIT. The landing circle is at 0, 0
export type Gait = 'freeze' | 'nibble' | 'walk' | 'scurry' | 'sprint'

export type TreeJumpRound = {
	x: number
	y: number
	vx: number
	vy: number
	// Which way the prey last faced, so it doesn't flip while standing still
	facing: 1 | -1
	gait: Gait
	gaitLeftMs: number
	targetX: number
	targetY: number
	elapsedMs: number
	// Counts down while the cat is in the air; null before the jump
	fallLeftMs: number | null
	outcome: 'playing' | 'won' | 'lost'
	lostReason: 'missed' | 'tooSlow' | null
}

type Range = readonly [min: number, max: number]

type GaitRule = {
	// Top speed in ground units per second
	speed: number
	durationMs: Range
	// How far the gait carries the prey from where it is, before it settles
	reach: Range
}

// Speeds are in ground units a second; the field is 2 units wide. A sprint
// crosses the circle in about 0.2s, which is too fast to react to but easy to
// lead once you've seen which way it's heading
export const GAITS: Record<Gait, GaitRule> = {
	freeze: { speed: 0, durationMs: [250, 1100], reach: [0, 0] },
	nibble: { speed: 0, durationMs: [700, 1600], reach: [0, 0] },
	walk: { speed: 0.28, durationMs: [500, 1400], reach: [0.1, 0.35] },
	scurry: { speed: 0.9, durationMs: [250, 650], reach: [0.2, 0.5] },
	sprint: { speed: 1.7, durationMs: [300, 700], reach: [0.6, 1.3] },
}

// What comes after each gait, as weights. Darts mostly end in a freeze, and a
// frozen prey mostly bolts or creeps on, the way a mouse checks for danger
const NEXT_GAIT: Record<Gait, Partial<Record<Gait, number>>> = {
	freeze: { walk: 3, scurry: 4, sprint: 3, nibble: 1 },
	nibble: { walk: 3, scurry: 3, sprint: 2, freeze: 1 },
	walk: { freeze: 3, nibble: 2, scurry: 3, sprint: 1 },
	scurry: { freeze: 5, walk: 2, sprint: 2, scurry: 1 },
	sprint: { freeze: 6, scurry: 2, walk: 1 },
}

// Starting is quick and stopping quicker, like a real mouse
export const ACCEL = 7
export const DECEL = 11

export const X_LIMIT = 0.88
export const Y_LIMIT = 0.45
// The prey counts as under the cat when its middle is this close to the
// circle's middle. The scene draws the circle with this radius
export const CATCH_RADIUS = 0.2
// How long the fall takes, from tapping Jump to landing
export const FALL_MS = 380
// Tuned with simulated players reacting in 250ms. Left alone, the prey
// crosses the circle about 2.5 times a round, first at about 2.9s (6s at the
// 90th percentile), and stops in it in 4 rounds of 5. A player who leads a
// moving prey wins about 40%; one who only jumps on a prey stopped near the
// middle wins about 56% (it often bolts mid-fall, or never stops in time).
// A player mixing both does best. Retune if the gaits or the fall change
export const TIME_LIMIT_MS = 10000

// Keeps the prey's sub-steps short, so a slow frame can't skip it past a stop
const SUB_STEP_MS = 16

export function startRound(rng: () => number = Math.random): TreeJumpRound {
	// Starts off to one side, never already in the circle
	const side = rng() < 0.5 ? -1 : 1
	const round: TreeJumpRound = {
		x: side * (0.45 + rng() * 0.25),
		y: (rng() * 2 - 1) * Y_LIMIT * 0.6,
		vx: 0,
		vy: 0,
		facing: side === 1 ? -1 : 1,
		gait: 'nibble',
		gaitLeftMs: 0,
		targetX: 0,
		targetY: 0,
		elapsedMs: 0,
		fallLeftMs: null,
		outcome: 'playing',
		lostReason: null,
	}
	return beginGait(round, 'nibble', rng)
}

export function inCircle(round: Pick<TreeJumpRound, 'x' | 'y'>) {
	return Math.hypot(round.x, round.y) <= CATCH_RADIUS
}

export function jump(round: TreeJumpRound): TreeJumpRound {
	if (round.outcome !== 'playing' || round.fallLeftMs !== null) return round
	return { ...round, fallLeftMs: FALL_MS }
}

// Advances the round by dtMs. The prey keeps moving while the cat falls, and
// the catch is judged on the frame the cat lands
export function step(round: TreeJumpRound, dtMs: number, rng: () => number = Math.random): TreeJumpRound {
	if (round.outcome !== 'playing') return round
	let next = { ...round }
	let left = dtMs
	while (left > 0) {
		const dt = Math.min(left, SUB_STEP_MS)
		left -= dt
		next = move(next, dt, rng)
		next.elapsedMs += dt
		if (next.fallLeftMs !== null) {
			next.fallLeftMs -= dt
			if (next.fallLeftMs <= 0) {
				next.fallLeftMs = 0
				// Pinned under the cat: it stops where it was caught
				if (inCircle(next)) return { ...next, outcome: 'won', vx: 0, vy: 0 }
				return { ...next, outcome: 'lost', lostReason: 'missed' }
			}
		} else if (next.elapsedMs >= TIME_LIMIT_MS) {
			return { ...next, outcome: 'lost', lostReason: 'tooSlow' }
		}
	}
	return next
}

function move(round: TreeJumpRound, dtMs: number, rng: () => number): TreeJumpRound {
	const r = { ...round, gaitLeftMs: round.gaitLeftMs - dtMs }
	const dt = dtMs / 1000
	const rule = GAITS[r.gait]

	// Steer towards the target, slowing in time to stop on it
	const dx = r.targetX - r.x
	const dy = r.targetY - r.y
	const dist = Math.hypot(dx, dy)
	const arriveSpeed = Math.sqrt(2 * DECEL * dist)
	const speed = dist < 0.005 ? 0 : Math.min(rule.speed, arriveSpeed)
	const wantVx = dist > 0 ? (dx / dist) * speed : 0
	const wantVy = dist > 0 ? (dy / dist) * speed : 0

	const dvx = wantVx - r.vx
	const dvy = wantVy - r.vy
	const dv = Math.hypot(dvx, dvy)
	if (dv > 0) {
		// Braking is stronger than speeding up
		const slowing = Math.hypot(wantVx, wantVy) < Math.hypot(r.vx, r.vy)
		const maxDv = (slowing ? DECEL : ACCEL) * dt
		const k = Math.min(1, maxDv / dv)
		r.vx += dvx * k
		r.vy += dvy * k
	}
	r.x = clamp(r.x + r.vx * dt, X_LIMIT)
	r.y = clamp(r.y + r.vy * dt, Y_LIMIT)
	if (Math.abs(r.vx) > 0.05) r.facing = r.vx > 0 ? 1 : -1

	// A gait ends when its time is up, or once a moving gait has arrived and stopped
	const arrived = rule.speed > 0 && dist < 0.01 && Math.hypot(r.vx, r.vy) < 0.05
	if (r.gaitLeftMs <= 0 || arrived) return beginGait(r, pickNext(r.gait, rng), rng)
	return r
}

function beginGait(round: TreeJumpRound, gait: Gait, rng: () => number): TreeJumpRound {
	const rule = GAITS[gait]
	const r = { ...round, gait, gaitLeftMs: pick(rule.durationMs, rng) }
	if (rule.speed === 0) {
		r.targetX = r.x
		r.targetY = r.y
		return r
	}
	// Mostly head back across the middle, so the prey goes back and forth past
	// the circle instead of hiding in a corner. Near an edge it always turns back
	const towardsMiddle = -Math.sign(r.x) || (rng() < 0.5 ? -1 : 1)
	const nearEdge = Math.abs(r.x) > X_LIMIT * 0.75
	const dir = nearEdge || rng() < 0.7 ? towardsMiddle : -towardsMiddle
	const reach = pick(rule.reach, rng)
	r.targetX = clamp(r.x + dir * reach, X_LIMIT)
	// Some drift up and down, pulled back towards the middle row so most runs
	// across still pass over the circle
	r.targetY = clamp(r.y * 0.4 + (rng() * 2 - 1) * reach * 0.25, Y_LIMIT)
	return r
}

function pickNext(gait: Gait, rng: () => number): Gait {
	const options = Object.entries(NEXT_GAIT[gait]) as [Gait, number][]
	const total = options.reduce((sum, [, w]) => sum + w, 0)
	let roll = rng() * total
	for (const [next, weight] of options) {
		roll -= weight
		if (roll < 0) return next
	}
	return options[0][0]
}

function clamp(value: number, limit: number) {
	return Math.max(-limit, Math.min(limit, value))
}

function pick([min, max]: Range, rng: () => number) {
	return min + rng() * (max - min)
}
