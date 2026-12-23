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
// Each kind of prey has its own profile: how fast each gait is, which gait
// follows which, and whether it runs or hops. A sparrow flits in little hops
// and flies short bursts, a rabbit lopes, sits a long time, then bolts.

// Ground coordinates: x runs -1 (left edge) to 1 (right edge), y runs the same
// units down the screen, from -Y_LIMIT to Y_LIMIT. The landing circle is at 0, 0
export type Gait = 'freeze' | 'nibble' | 'walk' | 'scurry' | 'sprint'

export type TreeJumpRound = {
	// How this round's prey moves, fixed for the round
	profile: TreeJumpProfile
	x: number
	y: number
	vx: number
	vy: number
	// Which way the prey last faced, so it doesn't flip while standing still
	facing: 1 | -1
	gait: Gait
	gaitLeftMs: number
	// Time since the gait began, which sets where a hopping prey is in its hop
	gaitMs: number
	// How high the prey is off the ground, 0 to 1, for hops and flight
	lift: number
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
	// Top speed in ground units per second. For a hopping gait, the average
	speed: number
	durationMs: Range
	// How far the gait carries the prey from where it is, before it settles
	reach: Range
	// Moves in hops of this length instead of running: only in the air, at a
	// fixed speed, standing still between hops
	hopMs?: number
	// Flies: off the ground the whole way
	flies?: boolean
}

export type TreeJumpProfile = {
	// Every gait the prey uses. Speeds are in ground units a second; the field
	// is 2 units wide, and the circle 0.4 across
	gaits: Record<Gait, GaitRule>
	// What comes after each gait, as weights
	next: Record<Gait, Partial<Record<Gait, number>>>
	// Speeding up and braking, in ground units a second, each second
	accel: number
	decel: number
	// Chance a run heads back across the middle rather than away from it
	crossChance: number
	// How much a run wanders up and down, as a share of its length
	drift: number
	// Longer for prey that stays out of the circle longer, so a round is
	// rarely lost only to the clock
	timeLimitMs: number
}

// Keyed by backend item key, easiest first. Tuned with simulated players
// reacting in 250ms: one who only jumps on a prey stopped near the middle, and
// one who leads a moving prey. The better of the two wins about 60% against a
// vole, 48% a mouse, 50% a sparrow (waiting works, leading its hops doesn't),
// 32% a squirrel and 30% a rabbit (it often grazes too long, or bolts past).
// Retune if a profile, the fall or the circle changes
export const TREE_JUMP_PREY: Record<string, TreeJumpProfile> = {
	// Plump and unhurried: walks and nibbles a lot, rarely sprints, and its
	// sprint is a mouse's scurry and a bit
	vole: {
		gaits: {
			freeze: { speed: 0, durationMs: [300, 1000], reach: [0, 0] },
			nibble: { speed: 0, durationMs: [900, 2000], reach: [0, 0] },
			walk: { speed: 0.26, durationMs: [700, 1800], reach: [0.15, 0.45] },
			scurry: { speed: 0.65, durationMs: [300, 800], reach: [0.25, 0.5] },
			sprint: { speed: 1.1, durationMs: [300, 700], reach: [0.5, 1] },
		},
		next: {
			freeze: { walk: 4, scurry: 3, sprint: 1, nibble: 2 },
			nibble: { walk: 4, scurry: 2, sprint: 1, freeze: 1 },
			walk: { freeze: 2, nibble: 4, scurry: 2, sprint: 1 },
			scurry: { freeze: 4, walk: 2, nibble: 2, sprint: 1 },
			sprint: { freeze: 5, nibble: 2, walk: 1 },
		},
		accel: 5,
		decel: 9,
		crossChance: 0.8,
		drift: 0.25,
		timeLimitMs: 11000,
	},
	// The baseline the others are tuned around: darts, freezes to check for
	// danger, then bolts or creeps on
	mouse: {
		gaits: {
			freeze: { speed: 0, durationMs: [250, 1100], reach: [0, 0] },
			nibble: { speed: 0, durationMs: [700, 1600], reach: [0, 0] },
			walk: { speed: 0.28, durationMs: [500, 1400], reach: [0.1, 0.35] },
			scurry: { speed: 0.9, durationMs: [250, 650], reach: [0.2, 0.5] },
			sprint: { speed: 1.7, durationMs: [300, 700], reach: [0.6, 1.3] },
		},
		next: {
			freeze: { walk: 3, scurry: 4, sprint: 3, nibble: 1 },
			nibble: { walk: 3, scurry: 3, sprint: 2, freeze: 1 },
			walk: { freeze: 3, nibble: 2, scurry: 3, sprint: 1 },
			scurry: { freeze: 5, walk: 2, sprint: 2, scurry: 1 },
			sprint: { freeze: 6, scurry: 2, walk: 1 },
		},
		accel: 7,
		decel: 11,
		crossChance: 0.7,
		drift: 0.25,
		timeLimitMs: 10000,
	},
	// Flits: never still for long, hops instead of walking, pecks in short
	// bursts, and its sprint is a low flight across the clearing
	sparrow: {
		gaits: {
			freeze: { speed: 0, durationMs: [150, 450], reach: [0, 0] },
			nibble: { speed: 0, durationMs: [300, 800], reach: [0, 0] },
			walk: { speed: 0.5, durationMs: [400, 1000], reach: [0.15, 0.4], hopMs: 240 },
			scurry: { speed: 1, durationMs: [300, 600], reach: [0.25, 0.5], hopMs: 180 },
			sprint: { speed: 1.6, durationMs: [300, 700], reach: [0.6, 1.1], flies: true },
		},
		next: {
			freeze: { walk: 3, scurry: 4, sprint: 3, nibble: 2 },
			nibble: { walk: 4, scurry: 3, sprint: 2, freeze: 1 },
			walk: { freeze: 2, nibble: 4, scurry: 2, walk: 1, sprint: 1 },
			scurry: { freeze: 3, nibble: 3, walk: 2, sprint: 1 },
			sprint: { freeze: 3, nibble: 3, walk: 2 },
		},
		accel: 9,
		decel: 12,
		crossChance: 0.7,
		drift: 0.4,
		timeLimitMs: 10000,
	},
	// Jumpy and quick: freezes, then dashes in zigzags that often double back,
	// and chains dash after dash
	squirrel: {
		gaits: {
			freeze: { speed: 0, durationMs: [500, 1500], reach: [0, 0] },
			nibble: { speed: 0, durationMs: [500, 1200], reach: [0, 0] },
			walk: { speed: 0.4, durationMs: [400, 1000], reach: [0.1, 0.3] },
			scurry: { speed: 1.1, durationMs: [200, 500], reach: [0.2, 0.45] },
			sprint: { speed: 2, durationMs: [250, 600], reach: [0.45, 1] },
		},
		next: {
			freeze: { walk: 1, scurry: 4, sprint: 4, nibble: 1 },
			nibble: { walk: 2, scurry: 3, sprint: 3, freeze: 2 },
			walk: { freeze: 3, nibble: 1, scurry: 3, sprint: 2 },
			scurry: { freeze: 4, scurry: 2, sprint: 3 },
			sprint: { freeze: 5, sprint: 3, scurry: 2 },
		},
		accel: 10,
		decel: 13,
		crossChance: 0.55,
		drift: 0.45,
		timeLimitMs: 10000,
	},
	// Lopes slowly in big soft hops and sits to graze a long while, then bolts
	// in long fast bounds right across the clearing
	rabbit: {
		gaits: {
			freeze: { speed: 0, durationMs: [500, 1500], reach: [0, 0] },
			nibble: { speed: 0, durationMs: [1000, 2200], reach: [0, 0] },
			walk: { speed: 0.25, durationMs: [700, 1600], reach: [0.12, 0.35], hopMs: 480 },
			scurry: { speed: 0.9, durationMs: [300, 700], reach: [0.25, 0.5], hopMs: 300 },
			sprint: { speed: 2.3, durationMs: [400, 800], reach: [0.9, 1.5], hopMs: 240 },
		},
		next: {
			freeze: { walk: 3, scurry: 2, sprint: 4, nibble: 1 },
			nibble: { walk: 3, scurry: 2, sprint: 3, freeze: 2 },
			walk: { freeze: 2, nibble: 4, scurry: 2, sprint: 2 },
			scurry: { freeze: 3, nibble: 2, walk: 2, sprint: 2 },
			sprint: { freeze: 5, nibble: 2, scurry: 1 },
		},
		accel: 8,
		decel: 11,
		crossChance: 0.75,
		drift: 0.2,
		timeLimitMs: 11000,
	},
}

// An item the backend added without its own profile yet moves like a mouse
export function treeJumpProfile(preyKey: string): TreeJumpProfile {
	return TREE_JUMP_PREY[preyKey] ?? TREE_JUMP_PREY.mouse
}

export const X_LIMIT = 0.88
export const Y_LIMIT = 0.45
// The prey counts as under the cat when its middle is this close to the
// circle's middle. The scene draws the circle with this radius
export const CATCH_RADIUS = 0.2
// How long the fall takes, from tapping Jump to landing
export const FALL_MS = 380

// Keeps the prey's sub-steps short, so a slow frame can't skip it past a stop
const SUB_STEP_MS = 16
// The share of each hop spent in the air
const HOP_AIR = 0.6

export function startRound(preyKey: string, rng: () => number = Math.random): TreeJumpRound {
	// Starts off to one side, never already in the circle
	const side = rng() < 0.5 ? -1 : 1
	const round: TreeJumpRound = {
		profile: treeJumpProfile(preyKey),
		x: side * (0.45 + rng() * 0.25),
		y: (rng() * 2 - 1) * Y_LIMIT * 0.6,
		vx: 0,
		vy: 0,
		facing: side === 1 ? -1 : 1,
		gait: 'nibble',
		gaitLeftMs: 0,
		gaitMs: 0,
		lift: 0,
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
				if (inCircle(next)) return { ...next, outcome: 'won', vx: 0, vy: 0, lift: 0 }
				return { ...next, outcome: 'lost', lostReason: 'missed' }
			}
		} else if (next.elapsedMs >= next.profile.timeLimitMs) {
			return { ...next, outcome: 'lost', lostReason: 'tooSlow' }
		}
	}
	return next
}

function move(round: TreeJumpRound, dtMs: number, rng: () => number): TreeJumpRound {
	const r = { ...round, gaitLeftMs: round.gaitLeftMs - dtMs, gaitMs: round.gaitMs + dtMs }
	const dt = dtMs / 1000
	const { accel, decel } = r.profile
	const rule = r.profile.gaits[r.gait]

	const dx = r.targetX - r.x
	const dy = r.targetY - r.y
	const dist = Math.hypot(dx, dy)
	if (rule.hopMs) {
		// Hops have no run-up: in the air it moves at the hop's speed, never past
		// the target, and between hops it sits still
		const phase = (r.gaitMs % rule.hopMs) / rule.hopMs
		const airborne = phase < HOP_AIR && dist > 0.005
		const speed = airborne ? Math.min(rule.speed / HOP_AIR, dist / dt) : 0
		r.vx = dist > 0 ? (dx / dist) * speed : 0
		r.vy = dist > 0 ? (dy / dist) * speed : 0
		r.lift = airborne ? Math.sin((phase / HOP_AIR) * Math.PI) : 0
	} else {
		// Steer towards the target, slowing in time to stop on it
		const arriveSpeed = Math.sqrt(2 * decel * dist)
		const speed = dist < 0.005 ? 0 : Math.min(rule.speed, arriveSpeed)
		const wantVx = dist > 0 ? (dx / dist) * speed : 0
		const wantVy = dist > 0 ? (dy / dist) * speed : 0

		const dvx = wantVx - r.vx
		const dvy = wantVy - r.vy
		const dv = Math.hypot(dvx, dvy)
		if (dv > 0) {
			// Braking is stronger than speeding up
			const slowing = Math.hypot(wantVx, wantVy) < Math.hypot(r.vx, r.vy)
			const maxDv = (slowing ? decel : accel) * dt
			const k = Math.min(1, maxDv / dv)
			r.vx += dvx * k
			r.vy += dvy * k
		}
		// A flier is up while it's going, and comes down as it lands
		r.lift = rule.flies ? Math.min(1, Math.hypot(r.vx, r.vy) / (rule.speed * 0.5)) : 0
	}
	r.x = clamp(r.x + r.vx * dt, X_LIMIT)
	r.y = clamp(r.y + r.vy * dt, Y_LIMIT)
	if (Math.abs(r.vx) > 0.05) r.facing = r.vx > 0 ? 1 : -1

	// A gait ends when its time is up, or once a moving gait has arrived and
	// stopped. A hop is finished before the next gait starts
	const landed = r.lift === 0
	const arrived = rule.speed > 0 && dist < 0.01 && Math.hypot(r.vx, r.vy) < 0.05
	if ((r.gaitLeftMs <= 0 && landed) || arrived) return beginGait({ ...r, lift: 0 }, pickNext(r.profile, r.gait, rng), rng)
	return r
}

function beginGait(round: TreeJumpRound, gait: Gait, rng: () => number): TreeJumpRound {
	const { gaits, crossChance, drift } = round.profile
	const rule = gaits[gait]
	const r = { ...round, gait, gaitLeftMs: pick(rule.durationMs, rng), gaitMs: 0 }
	if (rule.speed === 0) {
		r.targetX = r.x
		r.targetY = r.y
		return r
	}
	// Mostly head back across the middle, so the prey goes back and forth past
	// the circle instead of hiding in a corner. Near an edge it always turns back
	const towardsMiddle = -Math.sign(r.x) || (rng() < 0.5 ? -1 : 1)
	const nearEdge = Math.abs(r.x) > X_LIMIT * 0.75
	const dir = nearEdge || rng() < crossChance ? towardsMiddle : -towardsMiddle
	const reach = pick(rule.reach, rng)
	r.targetX = clamp(r.x + dir * reach, X_LIMIT)
	// Some drift up and down, pulled back towards the middle row so most runs
	// across still pass over the circle
	r.targetY = clamp(r.y * 0.4 + (rng() * 2 - 1) * reach * drift, Y_LIMIT)
	return r
}

function pickNext(profile: TreeJumpProfile, gait: Gait, rng: () => number): Gait {
	const options = Object.entries(profile.next[gait]) as [Gait, number][]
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
