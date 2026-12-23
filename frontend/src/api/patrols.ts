import { api } from './client.ts'
import type { Camp } from './camp.ts'

// Mirrors the backend patrol responses (backend/src/game/patrols). Frontend and
// backend share no code, so keep these in sync by hand.
export type PatrolType = 'hunting'
export type PatrolRole = 'leader' | 'member'

// One prey animal, by its backend item key
export type Prey = { itemKey: string; name: string }

export type Patrol = {
	id: string
	type: PatrolType
	status: 'active' | 'completed'
	// Leader first
	members: { catId: string; name: string; role: PatrolRole }[]
	startedAt: string
	endsAt: string
	// Whether it was back when the server answered
	ready: boolean
	boostsLeft: number
	// Caught in minigames so far, paid out on collect
	caughtPrey: Prey[]
}

export type PatrolRewards = {
	items: { itemKey: string; name: string; quantity: number }[]
	cats: { catId: string; name: string; caught: number; xp: number; level: number; leveledUp: boolean }[]
	camp: Camp & { xpGained: number; leveledUp: boolean }
}

export const listPatrols = () => api<Patrol[]>('/patrols')

export const startPatrol = (body: { type: PatrolType; leaderId: string; memberIds: string[] }) =>
	api<Patrol>('/patrols', { method: 'POST', body: JSON.stringify(body) })

// Call before playing minigames. One prey per card; the same hand comes back
// until it is reported, so it can't be rerolled
export const dealHand = (id: string) => api<{ prey: Prey[] }>(`/patrols/${id}/hand`, { method: 'POST' })

// Call once a hand is over, even with nothing won, with a result per card played in order.
// Each win catches that card's prey and speeds the patrol up
export const boostPatrol = (id: string, results: boolean[]) =>
	api<Patrol>(`/patrols/${id}/boost`, { method: 'POST', body: JSON.stringify({ results }) })

export const collectPatrol = (id: string) => api<PatrolRewards>(`/patrols/${id}/collect`, { method: 'POST' })
