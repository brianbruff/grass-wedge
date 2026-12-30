import { exampleFarm } from './example'
import type { Farm, Plan, Reading } from './types'

const KEY = 'grass-wedge/farm'

export const MAX_COVER = 6000

export const emptyFarm = (): Farm => ({
  name: 'My farm',
  example: false,
  paddocks: [],
  plan: { cows: 80, intake: 17, rotation: 21, residual: 100 },
  walks: [],
})

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isAmount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0

const isPlan = (v: unknown): v is Plan =>
  isObject(v) && isAmount(v.cows) && isAmount(v.intake) && isAmount(v.rotation) && isAmount(v.residual)

const isReading = (v: unknown): v is Reading =>
  isObject(v) && isAmount(v.cover) && typeof v.grazed === 'boolean' && typeof v.closed === 'boolean'

/** Reads a saved farm or a backup file. Null if it isn't one. */
export function parseFarm(text: string): Farm | null {
  let v: unknown
  try {
    v = JSON.parse(text)
  } catch {
    return null
  }
  const ok =
    isObject(v) &&
    typeof v.name === 'string' &&
    typeof v.example === 'boolean' &&
    isPlan(v.plan) &&
    Array.isArray(v.paddocks) &&
    v.paddocks.every((p) => isObject(p) && typeof p.id === 'string' && typeof p.name === 'string' && isAmount(p.area)) &&
    Array.isArray(v.walks) &&
    v.walks.every(
      (w) =>
        isObject(w) &&
        typeof w.date === 'string' &&
        !Number.isNaN(Date.parse(`${w.date}T00:00Z`)) &&
        isObject(w.readings) &&
        Object.values(w.readings).every(isReading),
    )
  return ok ? (v as unknown as Farm) : null
}

export function loadFarm(): Farm {
  try {
    const text = localStorage.getItem(KEY)
    return (text && parseFarm(text)) || exampleFarm()
  } catch {
    return exampleFarm()
  }
}

/** False if the browser refused, as it does when storage is full or turned off. */
export function saveFarm(farm: Farm): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(farm))
    return true
  } catch {
    return false
  }
}
