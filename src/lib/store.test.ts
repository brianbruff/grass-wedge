import { expect, it } from 'vitest'
import { exampleFarm } from './example'
import { parseFarm } from './store'

it('reads back what it saved', () => {
  const farm = exampleFarm()
  expect(parseFarm(JSON.stringify(farm))).toEqual(farm)
})

it('turns away anything that is not a farm', () => {
  const farm = exampleFarm()
  expect(parseFarm('not json')).toBeNull()
  expect(parseFarm('{}')).toBeNull()
  expect(parseFarm(JSON.stringify({ ...farm, paddocks: [{ id: 'a', name: 'A', area: -1 }] }))).toBeNull()
  expect(parseFarm(JSON.stringify({ ...farm, walks: [{ date: 'soon', readings: {} }] }))).toBeNull()
})
