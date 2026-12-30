import { describe, expect, it } from 'vitest'
import { exampleFarm } from './example'
import type { Plan, Standing, Walk } from './types'
import {
  buildWedge, coverFromCut, coverFromHeight, growthBetween, rollForward, sortedWalks, standingOn, suggestCuts, sum,
} from './wedge'

const plan: Plan = { cows: 10, intake: 16, rotation: 20, residual: 100 }
const field = (id: string, cover: number, area = 1, closed = false): Standing => ({ id, name: id, area, cover, closed })
const walk = (date: string, readings: Record<string, [number, boolean?]>): Walk => ({
  date,
  readings: Object.fromEntries(
    Object.entries(readings).map(([id, [cover, grazed = false]]) => [id, { cover, grazed, closed: false }]),
  ),
})

describe('measuring', () => {
  it("matches Teagasc's worked examples", () => {
    expect(coverFromHeight(8.8)).toBeCloseTo(1200)
    expect(coverFromCut(200, 16)).toBeCloseTo(1280)
  })
  it('never goes below bare', () => expect(coverFromHeight(3)).toBe(0))
})

describe('the wedge', () => {
  it('ranks paddocks and runs the line from the target to the residual', () => {
    const w = buildWedge([field('a', 200), field('b', 900), field('c', 500), field('d', 50), field('e', 700)], plan)!
    expect(w.paddocks.map((p) => p.id)).toEqual(['b', 'e', 'c', 'a', 'd'])
    // 2 cows/ha x 16 kg x 20 days + 100
    expect(w.preGrazing).toBe(740)
    expect(w.paddocks[0].target).toBe(740)
    expect(w.paddocks[2].target).toBeCloseTo(420)
    expect(w.paddocks[4].target).toBe(100)
  })
  it('weights averages by area', () => {
    const w = buildWedge([field('a', 1000, 3), field('b', 200, 1)], plan)!
    expect(w.averageCover).toBe(800)
    expect(w.stockingRate).toBe(2.5)
    expect(w.coverPerCow).toBe(320)
    expect(w.daysAhead).toBe(20)
  })
  it('raises the line when a paddock is closed, as the herd has less ground', () => {
    const open = [field('a', 900), field('b', 500), field('c', 100)]
    const closed = [field('a', 900, 1, true), open[1], open[2]]
    expect(buildWedge(closed, plan)!.preGrazing).toBeGreaterThan(buildWedge(open, plan)!.preGrazing)
  })
  it('has nothing to draw with no open paddocks', () => {
    expect(buildWedge([], plan)).toBeNull()
    expect(buildWedge([field('a', 900, 1, true)], plan)).toBeNull()
  })
})

describe('growth', () => {
  it('averages ungrazed paddocks only', () => {
    const g = growthBetween(
      walk('2026-05-04', { a: [500], b: [700], c: [1300], d: [900] }),
      walk('2026-05-11', { a: [920], b: [1260], c: [200], d: [1000, true] }),
    )!
    expect(g.byPaddock).toEqual({ a: 60, b: 80 })
    expect(g.rate).toBe(70)
  })
  it('says nothing when the walks are too far apart, or there was no walk before', () => {
    expect(growthBetween(walk('2026-05-04', { a: [1] }), walk('2026-07-04', { a: [2] }))).toBeNull()
    expect(growthBetween(undefined, walk('2026-07-04', { a: [2] }))).toBeNull()
  })
})

describe('rolling forward', () => {
  it('takes off exactly what the herd eats', () => {
    const before = [field('a', 1500, 2), field('b', 800), field('c', 300)]
    const { paddocks, unfed } = rollForward(before, plan, 0, 5)
    const total = (f: Standing[]) => sum(f.map((p) => p.cover * p.area))
    expect(total(before) - total(paddocks)).toBeCloseTo(5 * 160)
    expect(unfed).toBe(0)
  })
  it('leaves closed paddocks to grow and stops at the residual', () => {
    const { paddocks, unfed } = rollForward([field('a', 200), field('b', 900, 1, true)], plan, 10, 3)
    expect(paddocks[1].cover).toBe(930)
    expect(paddocks[0].cover).toBeGreaterThanOrEqual(100)
    expect(unfed).toBeGreaterThan(0)
  })
  it('does not change what it was given', () => {
    const before = [field('a', 1500)]
    rollForward(before, plan, 50, 3)
    expect(before[0].cover).toBe(1500)
  })
})

describe('the example farm', () => {
  const farm = exampleFarm()
  const walks = sortedWalks(farm)
  const standing = standingOn(farm, walks[walks.length - 1])
  it('ends in a surplus that the suggested cuts clear', () => {
    expect(buildWedge(standing, farm.plan)!.status).toBe('surplus')
    const cuts = suggestCuts(standing, farm.plan)
    expect(cuts.length).toBeGreaterThan(0)
    const after = standing.map((p) => ({ ...p, closed: cuts.some((c) => c.id === p.id) }))
    expect(buildWedge(after, farm.plan)!.status).toBe('on target')
  })
  it('measures growth close to what was simulated', () => {
    const { rate } = growthBetween(walks[walks.length - 2], walks[walks.length - 1])!
    expect(rate).toBeGreaterThan(76)
    expect(rate).toBeLessThan(92)
  })
})
