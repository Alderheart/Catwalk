// The pounce card's rules, as a plain state machine with no React or Pixi, so
// the timing can be tuned and checked without a screen. PounceGame.tsx feeds it
// time and input; PounceScene.ts only draws what it returns.
//
// Red light, green light: the mouse cycles calm -> suspicious -> (alert or
// calm). Creeping while it is alert, or pouncing while it isn't calm, loses.
// Alert never comes without a suspicious warning first.

export type MouseMood = 'calm' | 'suspicious' | 'alert'

export type PounceRound = {
	mood: MouseMood
	// How long until the mood changes
	moodLeftMs: number
	// 0 is where the cat starts, 1 is on top of the mouse
	progress: number
	elapsedMs: number
	outcome: 'playing' | 'won' | 'lost'
	// Why the round was lost, for the result line
	lostReason: 'spotted' | 'pouncedEarly' | 'tooSlow' | null
}

type Range = readonly [min: number, max: number]

// Calm is long enough to cover real ground, suspicious long enough to react
// to (well above a ~250ms human reaction time), alert long enough to hurt
export const CALM_MS: Range = [1400, 3000]
export const SUSPICIOUS_MS: Range = [700, 1300]
export const ALERT_MS: Range = [1000, 1800]
// Chance a suspicious mouse turns alert instead of settling back to calm
export const ALERT_CHANCE = 0.55

// Seconds of creeping it takes to cross the whole distance
export const CREEP_TIME_MS = 4500
// The pounce only reaches from this close
export const POUNCE_RANGE = 0.85
// Tuned with a simulated careful player who only creeps while they've seen
// the mouse calm, reacting in 250ms: they reach the pounce in about 6.3s at
// the median and 7.8s at the 90th percentile, so this leaves the 2-3 seconds
// of slack the card is meant to have. Retune it if any timing above changes
export const TIME_LIMIT_MS = 9000

export function startRound(rng: () => number = Math.random): PounceRound {
	return {
		mood: 'calm',
		moodLeftMs: pick(CALM_MS, rng),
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
		const mood = nextMood(next.mood, rng)
		next.mood = mood
		next.moodLeftMs += pick(mood === 'calm' ? CALM_MS : mood === 'suspicious' ? SUSPICIOUS_MS : ALERT_MS, rng)
	}

	if (creeping) {
		if (next.mood === 'alert') return lose(next, 'spotted')
		next.progress = Math.min(1, next.progress + dtMs / CREEP_TIME_MS)
	}
	if (next.elapsedMs >= TIME_LIMIT_MS) return lose(next, 'tooSlow')
	return next
}

// The pounce only counts from in range, so the button is off until then
export function pounce(round: PounceRound): PounceRound {
	if (round.outcome !== 'playing' || !inPounceRange(round)) return round
	if (round.mood !== 'calm') return lose(round, 'pouncedEarly')
	return { ...round, outcome: 'won', progress: 1 }
}

function nextMood(mood: MouseMood, rng: () => number): MouseMood {
	if (mood === 'calm') return 'suspicious'
	if (mood === 'suspicious') return rng() < ALERT_CHANCE ? 'alert' : 'calm'
	return 'calm'
}

function lose(round: PounceRound, lostReason: NonNullable<PounceRound['lostReason']>): PounceRound {
	return { ...round, outcome: 'lost', lostReason }
}

function pick([min, max]: Range, rng: () => number) {
	return min + rng() * (max - min)
}
