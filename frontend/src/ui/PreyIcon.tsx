// A prey's pixel art as a small inline image, for lists and cards.

import { preyArtUrl } from '../sprites/prey/preyArt.ts'

type Props = { itemKey: string; name: string; className?: string }

export function PreyIcon({ itemKey, name, className = 'h-6' }: Props) {
	return (
		<img
			src={preyArtUrl(itemKey)}
			alt={name}
			title={name}
			className={`inline-block w-auto ${className}`}
			style={{ imageRendering: 'pixelated' }}
		/>
	)
}
