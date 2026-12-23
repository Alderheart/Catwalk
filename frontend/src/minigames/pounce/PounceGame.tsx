// The pounce card: red light, green light with the prey it was dealt. Hold Creep to sneak up
// while it's calm, stop when it gets suspicious, and Pounce once close and
// it's calm again. It only reports won or lost; the session around it decides
// what comes next, and the backend decides what a win is worth.

import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { usePixiApp } from '../../pixi/usePixiApp.ts'
import type { MinigameProps } from '../types.ts'
import { inPounceRange, pounce, startRound, step, type PounceRound } from './pounceRules.ts'
import { CreepIcon, PounceIcon } from './PounceIcons.tsx'
import { PounceScene } from './PounceScene.ts'

// How long the end of the round stays on screen before the session's result
const END_PAUSE_MS = 900
// A dropped frame (tab hidden, slow phone) shouldn't jump the prey through a mood
const MAX_STEP_MS = 50

// Placeholder emoji for how the round ended, with words for screen readers
const END_MARK: Record<NonNullable<PounceRound['lostReason']> | 'won', { mark: string; label: string }> = {
	won: { mark: '✅', label: 'Caught it' },
	spotted: { mark: '👀', label: 'Spotted' },
	pouncedEarly: { mark: '💨', label: 'It saw you coming' },
	tooSlow: { mark: '⏰', label: 'Too slow' },
}

export function PounceGame({ prey, onFinish }: MinigameProps) {
	const hostRef = useRef<HTMLDivElement>(null)
	const sceneRef = useRef<PounceScene | null>(null)
	const creepingRef = useRef(false)
	const [round, setRound] = useState(() => startRound(prey.itemKey))
	const [creeping, setCreeping] = useState(false)
	const playing = round.outcome === 'playing'

	usePixiApp(hostRef, (app) => {
		const scene = new PounceScene(app, prey.itemKey)
		sceneRef.current = scene
		return () => {
			scene.destroy()
			sceneRef.current = null
		}
	})

	useEffect(() => {
		sceneRef.current?.show(round)
	}, [round])

	useEffect(() => {
		if (!playing) return
		let frame = 0
		let last = performance.now()
		const tick = (now: number) => {
			const dt = Math.min(now - last, MAX_STEP_MS)
			last = now
			setRound((r) => step(r, dt, creepingRef.current))
			frame = requestAnimationFrame(tick)
		}
		frame = requestAnimationFrame(tick)
		return () => cancelAnimationFrame(frame)
	}, [playing])

	// Report the result once, after a beat so the player sees what happened
	const reported = useRef(false)
	useEffect(() => {
		if (playing || reported.current) return
		const won = round.outcome === 'won'
		const timer = setTimeout(() => {
			reported.current = true
			onFinish(won)
		}, END_PAUSE_MS)
		return () => clearTimeout(timer)
	}, [playing, round.outcome, onFinish])

	const setHeld = (held: boolean) => {
		creepingRef.current = held
		setCreeping(held)
	}
	const startCreep = (e: PointerEvent<HTMLButtonElement>) => {
		// Keep getting the release even if the finger slides off the button
		e.currentTarget.setPointerCapture(e.pointerId)
		setHeld(true)
	}

	const inRange = inPounceRange(round)
	const timeLimitMs = round.profile.timeLimitMs
	const timeLeft = Math.max(0, timeLimitMs - round.elapsedMs)
	const end = playing ? null : END_MARK[round.outcome === 'won' ? 'won' : (round.lostReason ?? 'tooSlow')]

	return (
		<div className="flex flex-1 flex-col select-none">
			<div className="px-4 pb-2">
				<div className="h-2 overflow-hidden rounded-full bg-stone-700">
					<div
						className={`h-full ${timeLeft < 3000 ? 'bg-red-500' : 'bg-amber-500'}`}
						style={{ width: `${(timeLeft / timeLimitMs) * 100}%` }}
					/>
				</div>
			</div>
			<div className="relative flex-1">
				<div ref={hostRef} className="pointer-events-none absolute inset-0" />
				{end && (
					<p role="img" aria-label={end.label} className="absolute inset-x-0 top-1/3 text-center text-6xl drop-shadow">
						{end.mark}
					</p>
				)}
				{/* Round buttons float over the field, in thumb reach on a phone held in portrait */}
				<div
					className="absolute inset-x-0 bottom-0 flex justify-between px-6"
					style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))', touchAction: 'none' }}
				>
					<button
						type="button"
						aria-label="Hold to creep forward"
						disabled={!playing}
						onPointerDown={startCreep}
						onPointerUp={() => setHeld(false)}
						onPointerCancel={() => setHeld(false)}
						onContextMenu={(e) => e.preventDefault()}
						className={`flex size-20 shrink-0 items-center justify-center rounded-full border-4 border-emerald-50 shadow-lg transition ${creeping ? 'scale-95 bg-emerald-500' : 'bg-emerald-700'} disabled:opacity-50`}
					>
						<CreepIcon className="size-10" />
					</button>
					<button
						type="button"
						aria-label={inRange ? 'Pounce' : 'Too far to pounce'}
						disabled={!playing || !inRange}
						onPointerDown={() => setRound((r) => pounce(r))}
						className="flex size-20 shrink-0 items-center justify-center rounded-full border-4 border-amber-50 bg-amber-600 shadow-lg transition active:scale-95 disabled:border-stone-500 disabled:bg-stone-700 disabled:text-stone-400"
					>
						<PounceIcon className="size-12" />
					</button>
				</div>
			</div>
		</div>
	)
}
