import type { Farm, Plan, Reading, Standing, Walk } from './types'
import { rollForward } from './wedge'

const PADDOCKS: [string, number][] = [
  ['Road field', 2.1], ['Haggard', 1.4], ['Well field', 1.9], ['Long acre', 2.4], ['Parlour 1', 1.6],
  ['Parlour 2', 1.7], ['The rushes', 2.2], ['Kiln field', 1.8], ['Bog meadow', 2.5], ['Hill top', 2.3],
  ['Hill bottom', 2.0], ['Quarry', 1.5], ['Whitethorn', 2.1], ['Church field', 2.6], ['Calf paddock', 1.1],
  ['River bank', 2.4], ['Lane end', 1.7], ['New ley', 2.7],
]
/** kg DM/ha a day in each week before the last walk. */
const WEEKLY_GROWTH = [62, 66, 67, 62, 62, 72, 80]

/** A made-up 36 ha dairy farm walked every week from April to June, ending in a flush of growth. */
export function exampleFarm(): Farm {
  const plan: Plan = { cows: 126, intake: 17, rotation: 21, residual: 100 }
  const paddocks = PADDOCKS.map(([name, area], i) => ({ id: `p${i + 1}`, name, area }))
  // Spread the paddocks over the rotation in an order that doesn't follow their names.
  let standing: Standing[] = paddocks.map((p, i) => ({
    ...p, closed: false, cover: 130 + (((i * 7) % 18) / 17) * 1190,
  }))
  const walk = (week: number, grazed: Set<string>): Walk => {
    const date = new Date(Date.UTC(2026, 3, 20 + week * 7)).toISOString().slice(0, 10)
    const readings: Record<string, Reading> = {}
    for (const p of standing)
      readings[p.id] = { cover: Math.round(p.cover / 10) * 10, grazed: grazed.has(p.id), closed: false }
    return { date, readings }
  }
  const walks = [walk(0, new Set())]
  WEEKLY_GROWTH.forEach((growth, week) => {
    const before = standing
    const next = rollForward(before, plan, growth, 7)
    const grazed = new Set(next.grazed.map((g) => g.id))
    // The herd is never half way through a paddock on the day of a walk: it has finished it, or not yet gone in.
    const lastIn = next.grazed[next.grazed.length - 1]?.id
    const lastBefore = before.find((p) => p.id === lastIn)
    const lastAfter = next.paddocks.find((p) => p.id === lastIn)
    if (lastIn && lastBefore && lastAfter) {
      const finished = lastAfter.cover < lastBefore.cover / 2
      lastAfter.cover = finished ? plan.residual : lastBefore.cover + growth * 7
      if (!finished) grazed.delete(lastIn)
    }
    // Some ground always grows better than the rest.
    standing = next.paddocks.map((p, i) => ({
      ...p, cover: grazed.has(p.id) ? p.cover : p.cover + (((i * 5) % 9) - 4) * 0.02 * growth * 7,
    }))
    walks.push(walk(week + 1, grazed))
  })
  return { name: 'Example farm', example: true, paddocks, plan, walks }
}
