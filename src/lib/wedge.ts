import type { Farm, Plan, Standing, Walk } from './types'

/** How far average cover may sit from the line's average and still be on target. */
export const TOLERANCE = 0.1
/** Growth measured over a longer gap than this says nothing about grass today. */
export const MAX_GROWTH_GAP = 21

export const KG_PER_CM = 250
export const GRAZING_HEIGHT = 4
const QUADRATS_PER_HA = 40_000

/** Plate meter: 250 kg DM/ha for each cm above the grazing height. */
export const coverFromHeight = (cm: number) => Math.max(0, (cm - GRAZING_HEIGHT) * KG_PER_CM)

/** Cut and weigh: grams from one 0.5 m x 0.5 m quadrat, cut to 4 cm. */
export const coverFromCut = (grams: number, dryMatterPercent: number) =>
  (grams / 1000) * (dryMatterPercent / 100) * QUADRATS_PER_HA

export const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)

export const ranked = (paddocks: Standing[]) =>
  paddocks.filter((p) => !p.closed).sort((a, b) => b.cover - a.cover || a.name.localeCompare(b.name))

export interface WedgePaddock extends Standing {
  /** Where the line sits over this paddock, in kg DM/ha. */
  target: number
  /** Cover less target: above zero is surplus. */
  gap: number
}

export type Status = 'surplus' | 'on target' | 'short'

export interface Wedge {
  paddocks: WedgePaddock[]
  area: number
  stockingRate: number
  /** kg DM/ha a day. */
  demand: number
  preGrazing: number
  averageCover: number
  targetCover: number
  coverPerCow: number
  daysAhead: number
  status: Status
}

/**
 * The line runs straight from the pre-grazing target over the first paddock to the residual over the last.
 * Paddocks are placed along it by area, since a big paddock feeds the herd for longer than a small one.
 */
export function buildWedge(standing: Standing[], plan: Plan): Wedge | null {
  const grazing = ranked(standing)
  const area = sum(grazing.map((p) => p.area))
  if (!grazing.length || area <= 0) return null

  const stockingRate = plan.cows / area
  const demand = stockingRate * plan.intake
  const preGrazing = demand * plan.rotation + plan.residual

  let passed = 0
  const middles = grazing.map((p) => (passed += p.area) - p.area / 2)
  const first = middles[0]
  const span = middles[middles.length - 1] - first
  const paddocks = grazing.map((p, i) => {
    const along = span > 0 ? (middles[i] - first) / span : 0.5
    const target = preGrazing + (plan.residual - preGrazing) * along
    return { ...p, target, gap: p.cover - target }
  })

  const average = (value: (p: WedgePaddock) => number) => sum(paddocks.map((p) => value(p) * p.area)) / area
  const averageCover = average((p) => p.cover)
  const targetCover = average((p) => p.target)
  const off = targetCover > 0 ? averageCover / targetCover - 1 : 0

  return {
    paddocks,
    area,
    stockingRate,
    demand,
    preGrazing,
    averageCover,
    targetCover,
    coverPerCow: stockingRate > 0 ? averageCover / stockingRate : 0,
    daysAhead: demand > 0 ? averageCover / demand : 0,
    status: off > TOLERANCE ? 'surplus' : off < -TOLERANCE ? 'short' : 'on target',
  }
}

export const sortedWalks = (farm: Farm) => [...farm.walks].sort((a, b) => a.date.localeCompare(b.date))

export const standingOn = (farm: Farm, walk: Walk): Standing[] =>
  farm.paddocks.flatMap((p) => {
    const reading = walk.readings[p.id]
    return reading ? [{ ...p, cover: reading.cover, closed: reading.closed }] : []
  })

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00Z`) - Date.parse(`${from}T00:00Z`)) / 86_400_000)

export interface Growth {
  /** kg DM/ha a day, averaged over the paddocks that could be measured. */
  rate: number
  byPaddock: Record<string, number>
}

/**
 * Growth since the walk before: the rise in cover over the days between, averaged over ungrazed paddocks.
 * A paddock whose cover fell must have been grazed or cut, so it is left out even if nobody ticked it.
 */
export function growthBetween(before: Walk | undefined, after: Walk): Growth | null {
  if (!before) return null
  const days = daysBetween(before.date, after.date)
  if (days < 1 || days > MAX_GROWTH_GAP) return null
  const byPaddock: Record<string, number> = {}
  for (const [id, now] of Object.entries(after.readings)) {
    const then = before.readings[id]
    if (then && !now.grazed && now.cover >= then.cover) byPaddock[id] = (now.cover - then.cover) / days
  }
  const rates = Object.values(byPaddock)
  return rates.length ? { rate: sum(rates) / rates.length, byPaddock } : null
}

/**
 * Rolls the farm forward. Each day the herd eats its fill, taking the tallest paddock down to the residual and then
 * moving to the next, and everything else grows. The paddock being grazed stays the same until it is finished.
 */
export function rollForward(standing: Standing[], plan: Plan, growth: number, days: number) {
  const paddocks = standing.map((p) => ({ ...p }))
  const grazed: { id: string; day: number }[] = []
  let current: Standing | undefined
  let unfed = 0

  for (let day = 1; day <= days; day++) {
    let hunger = plan.cows * plan.intake
    const visited = new Set<Standing>()
    while (hunger > 1e-6) {
      if (!current || current.cover <= plan.residual + 1e-6) {
        current = ranked(paddocks).find((p) => p.cover > plan.residual + 1e-6 && !visited.has(p))
        if (!current) break
        grazed.push({ id: current.id, day })
      }
      visited.add(current)
      const eaten = Math.min(hunger, (current.cover - plan.residual) * current.area)
      current.cover -= eaten / current.area
      hunger -= eaten
    }
    unfed += hunger > 1e-6 ? hunger : 0
    for (const p of paddocks) if (!visited.has(p)) p.cover += growth
  }
  return { paddocks, grazed, unfed }
}

export interface Cut {
  id: string
  /** kg DM taken off if it is cut down to the residual. */
  yield: number
}

/** Takes the heaviest paddocks out one at a time until the wedge is no longer in surplus. */
export function suggestCuts(standing: Standing[], plan: Plan): Cut[] {
  const cuts: Cut[] = []
  let left = standing
  for (;;) {
    const wedge = buildWedge(left, plan)
    if (!wedge || wedge.status !== 'surplus' || wedge.paddocks.length < 3) return cuts
    const heaviest = wedge.paddocks[0]
    const after = left.map((p) => (p.id === heaviest.id ? { ...p, closed: true } : p))
    if (buildWedge(after, plan)?.status === 'short') return cuts
    left = after
    cuts.push({ id: heaviest.id, yield: (heaviest.cover - plan.residual) * heaviest.area })
  }
}

export interface Grazing {
  id: string
  /** Days from now that the herd goes in. */
  start: number
  days: number
}

/** The next paddocks in order, and how long the grass in each one feeds the herd as it stands today. */
export function grazingOrder(wedge: Wedge, plan: Plan, count: number): Grazing[] {
  const daily = plan.cows * plan.intake
  if (daily <= 0) return []
  let start = 0
  return wedge.paddocks
    .filter((p) => p.cover > plan.residual)
    .slice(0, count)
    .map((p) => {
      const days = ((p.cover - plan.residual) * p.area) / daily
      const grazing = { id: p.id, start, days }
      start += days
      return grazing
    })
}
