// What a cat drawing needs. Colours are 0xrrggbb numbers, as Pixi uses them

// One colour per gray slot in the art (see catArt.ts)
export type CatColours = {
	primary: number
	secondary: number
	tertiary: number
	stripe: number
	stripeShade: number
}

export type CatArt = {
	// Walk cycle frame and tail frame, from 0
	legs: number
	tail: number
	stripes: boolean
	colours: CatColours
}
