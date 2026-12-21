// Admin tool for the cat art: picks the pose, leg and tail frames, stripes,
// facing and the colour for every gray slot, and plays the walk cycle. Nothing here is saved;
// it only shows how catArt.ts puts the parts together.

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CAT_ART_SIZE, LEG_FRAMES, TAIL_FRAMES, drawCat, loadCatParts, type CatParts } from '../../sprites/cat/catArt.ts'
import { COAT_PRESETS } from '../../sprites/cat/placeholderArt.ts'
import type { CatArt, CatColours, CatPose } from '../../sprites/cat/types.ts'

const PREVIEW_SCALE = 5
const WALK_FRAME_MS = 150

const SLOTS: { key: keyof CatColours; label: string; hint: string }[] = [
	{ key: 'primary', label: 'Primary', hint: 'gray 147: the fur' },
	{ key: 'secondary', label: 'Secondary', hint: 'gray 67: far legs, ears, face lines' },
	{ key: 'tertiary', label: 'Tertiary', hint: 'gray 39: eyes, paw pads' },
	{ key: 'stripe', label: 'Stripes', hint: 'stripe gray 67' },
	{ key: 'stripeShade', label: 'Stripe shade', hint: 'stripe gray 48: stripes on the far legs' },
]

const toHex = (colour: number) => `#${colour.toString(16).padStart(6, '0')}`
const fromHex = (hex: string) => parseInt(hex.slice(1), 16)

export function SpriteLab({ onBack }: { onBack: () => void }) {
	const canvasRef = useRef<HTMLCanvasElement>(null)
	const [parts, setParts] = useState<CatParts | null>(null)
	const [error, setError] = useState<string | null>(null)
	const [art, setArt] = useState<CatArt>({
		pose: 'sit',
		legs: 0,
		tail: 0,
		stripes: true,
		flipped: false,
		colours: COAT_PRESETS[0].colours,
	})
	const [walking, setWalking] = useState(false)

	useEffect(() => {
		loadCatParts()
			.then(setParts)
			.catch(() => setError('Could not load the cat parts'))
	}, [])

	const setPose = (pose: CatPose) => {
		if (pose === 'sit') setWalking(false)
		setArt((a) => ({ ...a, pose }))
	}

	// The walk cycle switches to the walk pose
	const toggleWalk = () => {
		setArt((a) => ({ ...a, pose: 'walk' }))
		setWalking((w) => !w)
	}

	// Steps the legs and tail together, one frame at a time
	useEffect(() => {
		if (!walking) return
		const timer = setInterval(() => {
			setArt((a) => ({ ...a, legs: (a.legs + 1) % LEG_FRAMES, tail: (a.tail + 1) % TAIL_FRAMES }))
		}, WALK_FRAME_MS)
		return () => clearInterval(timer)
	}, [walking])

	useEffect(() => {
		const ctx = canvasRef.current?.getContext('2d')
		if (!ctx || !parts) return
		ctx.clearRect(0, 0, CAT_ART_SIZE, CAT_ART_SIZE)
		ctx.drawImage(drawCat(parts, art), 0, 0)
	}, [parts, art])

	const setColour = (key: keyof CatColours, hex: string) =>
		setArt((a) => ({ ...a, colours: { ...a.colours, [key]: fromHex(hex) } }))

	return (
		<section className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-bold">Sprite lab</h1>
				<button type="button" onClick={onBack} className="min-h-11 rounded-lg bg-stone-700 px-4 font-semibold">
					Back
				</button>
			</div>
			{error && <p className="text-sm text-red-400">{error}</p>}

			<div className="flex justify-center rounded-lg bg-[#4a6b56] p-4">
				<canvas
					ref={canvasRef}
					width={CAT_ART_SIZE}
					height={CAT_ART_SIZE}
					style={{ width: CAT_ART_SIZE * PREVIEW_SCALE, height: CAT_ART_SIZE * PREVIEW_SCALE, imageRendering: 'pixelated' }}
				/>
			</div>

			<div className="flex flex-col gap-2">
				<h2 className="text-lg font-semibold">Pose</h2>
				<div className="grid grid-cols-2 gap-2">
					{(['sit', 'walk'] as const).map((pose) => (
						<Toggle key={pose} on={art.pose === pose} onClick={() => setPose(pose)}>
							<span className="capitalize">{pose}</span>
						</Toggle>
					))}
				</div>
				{art.pose === 'walk' && (
					<>
						<FrameRow label="Legs" count={LEG_FRAMES} value={art.legs} onPick={(legs) => setArt((a) => ({ ...a, legs }))} />
						<FrameRow label="Tail" count={TAIL_FRAMES} value={art.tail} onPick={(tail) => setArt((a) => ({ ...a, tail }))} />
					</>
				)}
				<div className="grid grid-cols-3 gap-2">
					<Toggle on={walking} onClick={toggleWalk}>
						{walking ? 'Stop walk' : 'Play walk'}
					</Toggle>
					<Toggle on={art.stripes} onClick={() => setArt((a) => ({ ...a, stripes: !a.stripes }))}>
						Stripes
					</Toggle>
					<Toggle on={art.flipped} onClick={() => setArt((a) => ({ ...a, flipped: !a.flipped }))}>
						Flip
					</Toggle>
				</div>
			</div>

			<div className="flex flex-col gap-2">
				<h2 className="text-lg font-semibold">Colours</h2>
				<div className="flex flex-wrap gap-2">
					{COAT_PRESETS.map((preset) => (
						<button
							key={preset.name}
							type="button"
							onClick={() => setArt((a) => ({ ...a, colours: preset.colours }))}
							className="min-h-11 rounded-lg bg-stone-800 px-3 text-sm font-semibold"
						>
							<span
								className="mr-2 inline-block size-3 rounded-full align-middle"
								style={{ background: toHex(preset.colours.primary) }}
							/>
							{preset.name}
						</button>
					))}
				</div>
				<ul className="flex flex-col gap-2">
					{SLOTS.map((slot) => (
						<li key={slot.key} className="flex items-center justify-between gap-3 rounded-lg bg-stone-800 p-2 pl-3">
							<label htmlFor={`slot-${slot.key}`}>
								<span className="font-semibold">{slot.label}</span>
								<span className="block text-xs text-stone-400">{slot.hint}</span>
							</label>
							<input
								id={`slot-${slot.key}`}
								type="color"
								value={toHex(art.colours[slot.key])}
								onChange={(e) => setColour(slot.key, e.target.value)}
								className="h-11 w-14 shrink-0 rounded bg-transparent"
							/>
						</li>
					))}
				</ul>
			</div>
		</section>
	)
}

function FrameRow({
	label,
	count,
	value,
	onPick,
}: {
	label: string
	count: number
	value: number
	onPick: (frame: number) => void
}) {
	return (
		<div className="flex items-center gap-2">
			<span className="w-12 text-sm text-stone-400">{label}</span>
			<div className="grid flex-1 grid-cols-4 gap-2">
				{Array.from({ length: count }, (_, i) => (
					<Toggle key={i} on={value === i} onClick={() => onPick(i)}>
						{i + 1}
					</Toggle>
				))}
			</div>
		</div>
	)
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
	return (
		<button
			type="button"
			onClick={onClick}
			aria-pressed={on}
			className={`min-h-11 rounded-lg text-sm font-semibold ${on ? 'bg-amber-600' : 'bg-stone-700'}`}
		>
			{children}
		</button>
	)
}
