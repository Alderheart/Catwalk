// The pounce card's rules, as a plain state machine with no React or Pixi, so
// the timing can be tuned and checked without a screen. PounceGame.tsx feeds it
// time and input; PounceScene.ts only draws what it returns.
//
// Red light, green light: the prey cycles calm -> suspicious -> (alert or
// calm). Creeping while it is alert, or pouncing while it isn't calm, loses.
// Alert never comes without a suspicious warning first. Each kind of prey has
// its own profile: how long each mood lasts, how jumpy it is, how far to creep.

export type PreyMood = 'calm' | 'suspicious' | 'alert'

export type PounceRound = {
	// How this round's prey behaves, fixed for the round
	profile: PounceProfile
	mood: PreyMood
	// How long until the mood changes
	moodLeftMs: number
	// 0 is where the cat starts, 1 is on top of the prey
	progress: number
	elapsedMs: number
	outcome: 'playing' | 'won' | 'lost'
	// Why the round was lost, for the result line
	lostReason: 'spotted' | 'pouncedEarly' | 'tooSlow' | null
}

type Range = readonly [min: number, max: number]

// How one kind of prey behaves in this card. Calm is long enough to cover real
// ground, suspicious long enough to react to (above a ~250ms human reaction
// time, even for the jumpiest prey), alert long enough to hurt
export type PounceProfile = {
	calmMs: Range
	suspiciousMs: Range
	alertMs: Range
	// Chance a suspicious prey turns alert instead of settling back to calm
	alertChance: number
	// Time spent creeping to cross the whole distance
	creepTimeMs: number
	// Tuned with a simulated careful player who only creeps and pounces while
	// they've seen the prey calm, reacting in 250ms. Each limit leaves 2 to 3
	// seconds over that player's median time to the pounce: about 3s for the
	// easiest prey, 2s for the hardest. Retune it if any timing here changes
	timeLimitMs: number
}

// Keyed by backend item key, easiest first. The careful player above wins
// about 99% against a vole, 90% a mouse, 81% a sparrow, 75% a squirrel and 70%
// a rabbit (mostly lost by pouncing as a calm ends, or running out of time)
export const POUNCE_PREY: Record<string, PounceProfile> = {
	// Busy feeding, slow to notice and quick to settle down
	vole: {
		calmMs: [1800, 3400],
		suspiciousMs: [800, 1400],
		alertMs: [900, 1500],
		alertChance: 0.4,
		creepTimeMs: 4500,
		timeLimitMs: 8000,
	},
	// The baseline the others are tuned around
	mouse: {
		calmMs: [1400, 3000],
		suspiciousMs: [700, 1300],
		alertMs: [1000, 1800],
		alertChance: 0.55,
		creepTimeMs: 4500,
		timeLimitMs: 9000,
	},
	// Flighty: short calms and the quickest warnings, but it is small and lets
	// you get closer before it matters, so the stalk is shorter
	sparrow: {
		calmMs: [1000, 2200],
		suspiciousMs: [550, 900],
		alertMs: [700, 1200],
		alertChance: 0.65,
		creepTimeMs: 3800,
		timeLimitMs: 7500,
	},
	// Twitchy: looks up constantly, but most of it is false alarms
	squirrel: {
		calmMs: [800, 1700],
		suspiciousMs: [600, 1100],
		alertMs: [900, 1500],
		alertChance: 0.3,
		creepTimeMs: 4500,
		timeLimitMs: 9000,
	},
	// Long ears: hears you from far off, usually goes fully alert once it
	// looks up, and stays alert a long time
	rabbit: {
		calmMs: [1500, 2800],
		suspiciousMs: [700, 1200],
		alertMs: [1400, 2400],
		alertChance: 0.75,
		creepTimeMs: 5500,
		timeLimitMs: 10500,
	},
}

// An item the backend added without its own profile yet plays like a mouse
export function pounceProfile(preyKey: string): PounceProfile {
	return POUNCE_PREY[preyKey] ?? POUNCE_PREY.mouse
}

// The pounce only reaches from this close
export const POUNCE_RANGE = 0.85

export function startRound(preyKey: string, rng: () => number = Math.random): PounceRound {
	const profile = pounceProfile(preyKey)
	return {
		profile,
		mood: 'calm',
		moodLeftMs: pick(profile.calmMs, rng),
		progress: 0,
		elapsedMs: 0,
		outcome: 'playing',
		lostReason: null,
	}
}

export function inPounceRange(round: PounceRound) {
	return round.progress >= POUNCE_RANGE
}

// Advances the round by dtMs. creeping is whether the creep button is held.
// Moods change before movement is checked, so holding creep into the first
// frame of alert loses, even if that frame is short
export function step(round: PounceRound, dtMs: number, creeping: boolean, rng: () => number = Math.random): PounceRound {
	if (round.outcome !== 'playing') return round
	const next = { ...round, elapsedMs: round.elapsedMs + dtMs, moodLeftMs: round.moodLeftMs - dtMs }

	while (next.moodLeftMs <= 0) {
		const mood = nextMood(next.mood, next.profile.alertChance, rng)
		next.mood = mood
		const { calmMs, suspiciousMs, alertMs } = next.profile
		next.moodLeftMs += pick(mood === 'calm' ? calmMs : mood === 'suspicious' ? suspiciousMs : alertMs, rng)
	}

	if (creeping) {
		if (next.mood === 'alert') return lose(next, 'spotted')
		next.progress = Math.min(1, next.progress + dtMs / next.profile.creepTimeMs)
	}
	if (next.elapsedMs >= next.profile.timeLimitMs) return lose(next, 'tooSlow')
	return next
}

// The pounce only counts from in range, so the button is off until then
export function pounce(round: PounceRound): PounceRound {
	if (round.outcome !== 'playing' || !inPounceRange(round)) return round
	if (round.mood !== 'calm') return lose(round, 'pouncedEarly')
	return { ...round, outcome: 'won', progress: 1 }
}

function nextMood(mood: PreyMood, alertChance: number, rng: () => number): PreyMood {
	if (mood === 'calm') return 'suspicious'
	if (mood === 'suspicious') return rng() < alertChance ? 'alert' : 'calm'
	return 'calm'
}

function lose(round: PounceRound, lostReason: NonNullable<PounceRound['lostReason']>): PounceRound {
	return { ...round, outcome: 'lost', lostReason }
}

function pick([min, max]: Range, rng: () => number) {
	return min + rng() * (max - min)
}
