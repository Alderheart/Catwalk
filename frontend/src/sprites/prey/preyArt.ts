// Pixel art for each kind of prey, keyed by the backend item key
// (backend/src/game/inventory/items.ts). All drawn at the same pixel scale,
// facing left, so a rabbit is bigger than a mouse when both are scaled alike.
// Only art here: which prey a hunt holds is the backend's call.

import mouseUrl from './mouse.png'
import rabbitUrl from './rabbit.png'
import sparrowUrl from './sparrow.png'
import squirrelUrl from './squirrel.png'
import voleUrl from './vole.png'

export const PREY_ART: Record<string, string> = {
	mouse: mouseUrl,
	vole: voleUrl,
	sparrow: sparrowUrl,
	squirrel: squirrelUrl,
	rabbit: rabbitUrl,
}

export const PREY_KEYS = Object.keys(PREY_ART)

// Width of the mouse art in pixels. Scale prey by this, not by their own
// width, to keep every prey at the same pixel size
export const PREY_BASE_WIDTH = 18

// An item the backend added without art yet still shows as something
export function preyArtUrl(itemKey: string): string {
	return PREY_ART[itemKey] ?? mouseUrl
}
