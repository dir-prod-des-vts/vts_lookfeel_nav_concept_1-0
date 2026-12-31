import * as React from "react"

// Description, listing details and tours that a user records for a space. Nothing is pre-filled.
export interface SpaceListing { description: string; availableOn: string; askingMin: string; askingMax: string; zoning: string }
export interface SpaceTour { id: string; date: string; contact: string; notes: string }
interface Extras { listing: SpaceListing | null; tours: SpaceTour[] }

const EMPTY: Extras = { listing: null, tours: [] }
let store: Record<string, Extras> = {}
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
const update = (key: string, fn: (e: Extras) => Extras) => { store = { ...store, [key]: fn(store[key] ?? EMPTY) }; listeners.forEach(l => l()) }

export const setSpaceListing = (key: string, listing: SpaceListing) => update(key, e => ({ ...e, listing }))
export const addSpaceTour = (key: string, tour: SpaceTour) => update(key, e => ({ ...e, tours: [tour, ...e.tours] }))
export const removeSpaceTour = (key: string, id: string) => update(key, e => ({ ...e, tours: e.tours.filter(t => t.id !== id) }))
export const useSpaceExtras = (key: string) => React.useSyncExternalStore(subscribe, () => store[key] ?? EMPTY)
