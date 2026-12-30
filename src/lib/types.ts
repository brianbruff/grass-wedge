export interface Paddock {
  id: string
  name: string
  /** Hectares. */
  area: number
}

export interface Reading {
  /** Grass above the grazing height, in kg DM/ha. */
  cover: number
  /** Grazed or cut since the walk before, so it can't be used to measure growth. */
  grazed: boolean
  /** Shut off from grazing, to be cut for bales. */
  closed: boolean
}

export interface Walk {
  /** ISO date, YYYY-MM-DD. */
  date: string
  readings: Record<string, Reading>
}

export interface Plan {
  /** Livestock units grazing. One dairy cow is one LU. */
  cows: number
  /** Grass each one eats, in kg DM a day, after any meal or silage. */
  intake: number
  /** Days between one grazing of a paddock and the next. */
  rotation: number
  /** Grass left behind after grazing, in kg DM/ha. */
  residual: number
}

export interface Farm {
  name: string
  example: boolean
  paddocks: Paddock[]
  plan: Plan
  walks: Walk[]
}

/** One paddock on one day: what the wedge is drawn from. */
export interface Standing extends Paddock {
  cover: number
  closed: boolean
}
