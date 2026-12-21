// What a cat drawing needs. Colours are 0xrrggbb numbers, as Pixi uses them

// One colour per gray slot in the art (see catArt.ts)
export type CatColours = {
	primary: number
	secondary: number
	tertiary: number
	stripe: number
	stripeShade: number
}

export type CatPose = 'walk' | 'sit'

export type CatArt = {
	pose: CatPose
	// Walk cycle frame and tail frame, from 0. Only the walk pose uses them
	legs: number
	tail: number
	stripes: boolean
	// The art faces left; flipped cats face right
	flipped: boolean
	colours: CatColours
}
