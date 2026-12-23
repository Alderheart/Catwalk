// Plays one hand of minigame cards, always in the same flow: shuffle the deck
// it is given, draw a hand, then play the cards one at a time, each as its own
// minigame against the prey dealt for it. Every feature that uses minigames
// goes through this, so the flow only lives here. It only reports results; the
// caller asks the backend what they are worth.
//
// Placeholder UI leans on emoji (✅ caught, ❌ got away) instead of text.

import { useCallback, useState, type ReactNode } from 'react'
import { PreyIcon } from '../ui/PreyIcon.tsx'
import { drawHand } from './deck.ts'
import type { CardResult, DeckEntry, Prey } from './types.ts'

type Props = {
	// Shown in the header, like "Hunting patrol"
	title: string
	deck: readonly DeckEntry[]
	// One prey per card to play, in order, usually dealt by the backend. The hand
	// is as big as this list (or the deck, if that is smaller)
	prey: readonly Prey[]
	// Called once, when the player is done or leaves early, with the cards played so far
	onEnd: (results: CardResult[]) => void
}

// ready: card face up, waiting for Play. playing: the minigame is on screen.
// result: that card's outcome. summary: every card has been played
type Phase = 'ready' | 'playing' | 'result' | 'summary'

export function MinigameSession({ title, deck, prey, onEnd }: Props) {
	// Drawn once per session, so re-renders don't reshuffle
	const [hand] = useState(() => drawHand(deck, prey.length))
	const [index, setIndex] = useState(0)
	const [phase, setPhase] = useState<Phase>(hand.length > 0 ? 'ready' : 'summary')
	const [results, setResults] = useState<CardResult[]>([])
	const card = hand[index]
	const target = prey[index]
	const last = results[results.length - 1]

	const finish = useCallback(
		(won: boolean) => {
			setResults((prev) => [...prev, { card, prey: target, won }])
			setPhase('result')
		},
		[card, target],
	)

	const next = () => {
		if (index + 1 >= hand.length) {
			setPhase('summary')
			return
		}
		setIndex(index + 1)
		setPhase('ready')
	}

	return (
		<div className="absolute inset-0 z-30 flex flex-col bg-emerald-950">
			<header className="flex items-center justify-between p-4">
				<div>
					<h2 className="text-xl font-bold">{phase === 'summary' ? title : card.name}</h2>
					<p className="text-sm text-stone-300">
						{phase === 'summary' ? 'Every card played' : `${title} · card ${index + 1} of ${hand.length}`}
					</p>
				</div>
				{phase !== 'summary' && (
					<button
						type="button"
						onClick={() => onEnd(results)}
						className="min-h-11 rounded-lg bg-stone-700 px-4 font-semibold"
					>
						Leave
					</button>
				)}
			</header>

			{/* One row of cards, so the player can see how far through the hand they are and what's left to hunt */}
			<ol className="flex gap-2 px-4 pb-3">
				{hand.map((_, i) => {
					const result = results[i]
					const tone = result
						? result.won
							? 'bg-emerald-600'
							: 'bg-stone-700 opacity-60'
						: i === index && phase !== 'summary'
							? 'bg-emerald-700 ring-2 ring-amber-400'
							: 'bg-emerald-900'
					return (
						<li key={i} className={`relative flex h-14 flex-1 items-center justify-center rounded-md ${tone}`}>
							<PreyIcon itemKey={prey[i].itemKey} name={prey[i].name} className="h-7" />
							{result && <span className="absolute top-0.5 right-1 text-sm">{result.won ? '✅' : '❌'}</span>}
						</li>
					)
				})}
			</ol>

			<div className="relative flex flex-1 flex-col">
				{phase === 'ready' && (
					<Centered>
						<PreyIcon itemKey={target.itemKey} name={target.name} className="h-20" />
						<p className="text-2xl font-bold">{target.name}</p>
						<p className="text-stone-300">{card.howToPlay}</p>
						<PrimaryButton onClick={() => setPhase('playing')}>Play</PrimaryButton>
					</Centered>
				)}
				{/* Keyed by position, so two copies of the same card in a row still start fresh */}
				{phase === 'playing' && <card.Game key={index} prey={target} onFinish={finish} />}
				{phase === 'result' && last && (
					<Centered>
						<PreyIcon itemKey={last.prey.itemKey} name={last.prey.name} className="h-20" />
						<p className="text-6xl" role="img" aria-label={last.won ? 'Caught' : 'Got away'}>
							{last.won ? '✅' : '❌'}
						</p>
						<PrimaryButton onClick={next}>{index + 1 >= hand.length ? 'See results' : 'Next card'}</PrimaryButton>
					</Centered>
				)}
				{phase === 'summary' && (
					<Centered>
						<ul className="flex flex-wrap justify-center gap-4">
							{results.map((r, i) => (
								<li key={i} className="flex flex-col items-center gap-1">
									<PreyIcon itemKey={r.prey.itemKey} name={r.prey.name} className="h-12" />
									<span className="text-3xl" role="img" aria-label={r.won ? 'Caught' : 'Got away'}>
										{r.won ? '✅' : '❌'}
									</span>
								</li>
							))}
						</ul>
						<PrimaryButton onClick={() => onEnd(results)}>Done</PrimaryButton>
					</Centered>
				)}
			</div>
		</div>
	)
}

function Centered({ children }: { children: ReactNode }) {
	return <div className="flex flex-1 flex-col items-center justify-center gap-4 p-4 text-center">{children}</div>
}

function PrimaryButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
	return (
		<button
			type="button"
			onClick={onClick}
			className="min-h-11 rounded-lg bg-amber-600 px-6 font-semibold active:bg-amber-700"
		>
			{children}
		</button>
	)
}
