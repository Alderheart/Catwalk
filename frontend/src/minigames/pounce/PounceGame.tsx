// The pounce card: red light, green light with a mouse. Hold Creep to sneak up
// while it's calm, stop when it gets suspicious, and Pounce once close and
// it's calm again. It only reports won or lost; the session around it decides
// what comes next, and the backend decides what a win is worth.

import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { usePixiApp } from '../../pixi/usePixiApp.ts'
import type { MinigameProps } from '../types.ts'
import { inPounceRange, pounce, startRound, step, TIME_LIMIT_MS, type PounceRound } from './pounceRules.ts'
import { PounceScene } from './PounceScene.ts'

// How long the end of the round stays on screen before the session's result
const END_PAUSE_MS = 900
// A dropped frame (tab hidden, slow phone) shouldn't jump the mouse through a mood
const MAX_STEP_MS = 50

const END_TEXT: Record<NonNullable<PounceRound['lostReason']> | 'won', string> = {
	won: 'Got it!',
	spotted: 'Spotted!',
	pouncedEarly: 'It saw you coming!',
	tooSlow: 'Too slow!',
}

export function PounceGame({ onFinish }: MinigameProps) {
	const hostRef = useRef<HTMLDivElement>(null)
	const sceneRef = useRef<PounceScene | null>(null)
	const creepingRef = useRef(false)
	const [round, setRound] = useState(() => startRound())
	const [creeping, setCreeping] = useState(false)
	const playing = round.outcome === 'playing'

	usePixiApp(hostRef, (app) => {
		const scene = new PounceScene(app)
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
	const timeLeft = Math.max(0, TIME_LIMIT_MS - round.elapsedMs)
	const endText = playing ? null : END_TEXT[round.outcome === 'won' ? 'won' : (round.lostReason ?? 'tooSlow')]

	return (
		<div className="flex flex-1 flex-col select-none">
			<div className="px-4 pb-2">
				<div className="h-2 overflow-hidden rounded-full bg-stone-700">
					<div
						className={`h-full ${timeLeft < 3000 ? 'bg-red-500' : 'bg-amber-500'}`}
						style={{ width: `${(timeLeft / TIME_LIMIT_MS) * 100}%` }}
					/>
				</div>
			</div>
			<div className="relative flex-1">
				<div ref={hostRef} className="pointer-events-none absolute inset-0" />
				{endText && (
					<p className="absolute inset-x-0 top-1/3 text-center text-3xl font-bold drop-shadow">{endText}</p>
				)}
			</div>
			<div
				className="flex gap-3 p-4"
				style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))', touchAction: 'none' }}
			>
				<button
					type="button"
					disabled={!playing}
					onPointerDown={startCreep}
					onPointerUp={() => setHeld(false)}
					onPointerCancel={() => setHeld(false)}
					onContextMenu={(e) => e.preventDefault()}
					className={`min-h-16 flex-1 rounded-xl text-lg font-bold transition-colors ${creeping ? 'bg-emerald-500' : 'bg-emerald-700'} disabled:opacity-50`}
				>
					{creeping ? 'Creeping…' : 'Hold to creep'}
				</button>
				<button
					type="button"
					disabled={!playing || !inRange}
					onPointerDown={() => setRound((r) => pounce(r))}
					className="min-h-16 flex-1 rounded-xl bg-amber-600 text-lg font-bold disabled:bg-stone-700 disabled:text-stone-400"
				>
					{inRange ? 'Pounce!' : 'Too far'}
				</button>
			</div>
		</div>
	)
}
