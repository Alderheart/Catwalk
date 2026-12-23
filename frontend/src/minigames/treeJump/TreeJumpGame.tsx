// The tree jump card: the cat crouches on a branch above the prey and has to
// drop onto it, timing the jump so the prey is inside the landing circle when
// the cat hits the ground. It only reports won or lost; the session around it
// decides what comes next, and the backend decides what a win is worth.

import { useEffect, useRef, useState } from 'react'
import { usePixiApp } from '../../pixi/usePixiApp.ts'
import type { MinigameProps } from '../types.ts'
import { jump, startRound, step, type TreeJumpRound } from './treeJumpRules.ts'
import { TreeJumpScene } from './TreeJumpScene.ts'

// How long the end of the round stays on screen before the session's result
const END_PAUSE_MS = 900
// A dropped frame (tab hidden, slow phone) shouldn't teleport the prey
const MAX_STEP_MS = 50

// Placeholder emoji until there's real art for these moments
const END_MARK: Record<NonNullable<TreeJumpRound['lostReason']> | 'won', { mark: string; label: string }> = {
	won: { mark: '✅', label: 'Caught it' },
	missed: { mark: '💨', label: 'Missed' },
	tooSlow: { mark: '⏰', label: 'Too slow' },
}

export function TreeJumpGame({ onFinish, prey }: MinigameProps) {
	const hostRef = useRef<HTMLDivElement>(null)
	const sceneRef = useRef<TreeJumpScene | null>(null)
	const [round, setRound] = useState(() => startRound(prey.itemKey))
	const playing = round.outcome === 'playing'
	const falling = round.fallLeftMs !== null

	usePixiApp(hostRef, (app) => {
		const scene = new TreeJumpScene(app, prey.itemKey)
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
			setRound((r) => step(r, dt))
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

	const timeLimitMs = round.profile.timeLimitMs
	const timeLeft = Math.max(0, timeLimitMs - round.elapsedMs)
	const end = playing ? null : END_MARK[round.outcome === 'won' ? 'won' : (round.lostReason ?? 'missed')]

	return (
		<div className="flex flex-1 flex-col select-none">
			<div className="flex items-center gap-2 px-4 pb-2">
				<span aria-hidden className="text-sm">
					⏱️
				</span>
				<div className="h-2 flex-1 overflow-hidden rounded-full bg-stone-700">
					<div
						className={`h-full ${timeLeft < 3000 ? 'bg-red-500' : 'bg-amber-500'}`}
						style={{ width: `${(timeLeft / timeLimitMs) * 100}%` }}
					/>
				</div>
			</div>
			<div className="relative flex-1 overflow-hidden">
				<div ref={hostRef} className="pointer-events-none absolute inset-0" />
				{end && (
					<p
						role="status"
						aria-label={end.label}
						className="absolute inset-x-0 top-1/4 text-center text-7xl drop-shadow-lg"
					>
						{end.mark}
					</p>
				)}
				{/* Bottom right, under the thumb of a phone held in portrait */}
				<div
					className="absolute inset-x-0 bottom-0 flex justify-end px-6"
					style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))', touchAction: 'none' }}
				>
					<button
						type="button"
						aria-label="Jump"
						disabled={!playing || falling}
						onPointerDown={() => setRound((r) => jump(r))}
						onContextMenu={(e) => e.preventDefault()}
						className="flex size-24 shrink-0 items-center justify-center rounded-full border-4 border-amber-50 bg-amber-600 text-5xl shadow-lg transition active:scale-95 disabled:border-stone-500 disabled:bg-stone-700 disabled:opacity-60"
					>
						<span aria-hidden>🐾</span>
					</button>
				</div>
			</div>
		</div>
	)
}
