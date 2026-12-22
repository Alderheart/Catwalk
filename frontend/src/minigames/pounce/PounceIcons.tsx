// The pounce card's button icons, drawn as inline SVG so they stay sharp at
// any size and take the button's text colour.

export function CreepIcon({ className }: { className?: string }) {
	return (
		<svg
			viewBox="0 0 48 48"
			className={className}
			aria-hidden
			fill="none"
			stroke="currentColor"
			strokeWidth={6}
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			<path d="M24 40V10M11 22L24 9l13 13" />
		</svg>
	)
}

// A cat mid-leap: forepaws reaching, hind legs pushing off, tail up
export function PounceIcon({ className }: { className?: string }) {
	return (
		<svg
			viewBox="3 5 42 38"
			className={className}
			aria-hidden
			fill="currentColor"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			<ellipse cx="23" cy="25" rx="12" ry="6" transform="rotate(-18 23 25)" stroke="none" />
			<circle cx="36" cy="17" r="5.5" stroke="none" />
			<path d="M33 13l0.5-5.5 3.5 4zM38 12.5l3-4.5 0.8 5.5z" strokeWidth={1} />
			<g fill="none" strokeWidth={3.2}>
				<path d="M31 24l11 3M28 26l10 6" />
				<path d="M15 29l-8 7M18 29l-9 10" />
				<path d="M12 26C7 25 5 20 6 14" strokeWidth={3} />
			</g>
		</svg>
	)
}
