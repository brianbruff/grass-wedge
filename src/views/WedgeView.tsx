import { useEffect, useMemo, useState } from 'react'
import type { Update, View } from '../App'
import { GrowthChart } from '../GrowthChart'
import { addDays, list, longDate, oneDecimal, plural, shortDate, signed, whole } from '../lib/format'
import type { Farm, Plan } from '../lib/types'
import {
  buildWedge, grazingOrder, growthBetween, rollForward, sortedWalks, standingOn, suggestCuts, sum, type Wedge,
} from '../lib/wedge'
import { Slider, Tag, useNarrow } from '../parts'
import { WedgeChart } from '../WedgeChart'
import { WedgeRows } from '../WedgeRows'

const HORIZON = 21

function verdict(wedge: Wedge) {
  const over = wedge.averageCover - wedge.targetCover
  const detail = `Average cover is ${whole(wedge.averageCover)} kg DM/ha`
  if (wedge.status === 'surplus') return ['You have too much grass', `${detail}, ${whole(over)} above the line.`]
  if (wedge.status === 'short') return ['You are short of grass', `${detail}, ${whole(-over)} below the line.`]
  return ['Your grass is on target', `${detail}, within a tenth of what the line asks for.`]
}

export function WedgeView({ farm, update, go }: { farm: Farm; update: Update; go: (v: View) => void }) {
  const walks = useMemo(() => sortedWalks(farm), [farm])
  const [date, setDate] = useState<string | null>(null)
  const [day, setDay] = useState(0)
  const [playing, setPlaying] = useState(false)
  const Drawing = useNarrow() ? WedgeRows : WedgeChart
  const [guess, setGuess] = useState<number | null>(null)

  const index = Math.max(0, date ? walks.findIndex((w) => w.date === date) : walks.length - 1)
  const walk = walks[index]
  const { plan } = farm
  const standing = useMemo(() => (walk ? standingOn(farm, walk) : []), [farm, walk])
  const now = useMemo(() => buildWedge(standing, plan), [standing, plan])
  const growth = useMemo(() => (walk ? growthBetween(walks[index - 1], walk) : null), [walks, walk, index])
  const expected = guess ?? Math.round(growth?.rate ?? Math.min(60, now?.demand ?? 0))
  const ahead = useMemo(() => rollForward(standing, plan, expected, day), [standing, plan, expected, day])
  const wedge = useMemo(() => buildWedge(ahead.paddocks, plan), [ahead, plan])

  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => setDay((d) => Math.min(HORIZON, d + 1)), 320)
    return () => clearInterval(timer)
  }, [playing])
  useEffect(() => { if (day >= HORIZON) setPlaying(false) }, [day])

  if (!farm.paddocks.length)
    return (
      <section className="empty">
        <h1>Add your paddocks to start</h1>
        <p>You need each paddock's name and its size in hectares.</p>
        <button type="button" className="button button-main" onClick={() => go('farm')}>Add paddocks</button>
      </section>
    )
  if (!walk || !standing.length)
    return (
      <section className="empty">
        <h1>Walk the farm to see your wedge</h1>
        <p>Measure the grass in each paddock and enter it here. Two walks a week apart will give you a growth rate too.</p>
        <button type="button" className="button button-main" onClick={() => go('walk')}>Start a farm walk</button>
      </section>
    )

  const numbers = Object.fromEntries(farm.paddocks.map((p, i) => [p.id, i + 1]))
  const names = Object.fromEntries(farm.paddocks.map((p) => [p.id, p.name]))
  const setPlan = (change: Partial<Plan>) => update((f) => ({ ...f, plan: { ...f.plan, ...change } }))
  const setClosed = (ids: string[], closed: boolean) =>
    update((f) => ({
      ...f,
      walks: f.walks.map((w) =>
        w.date !== walk.date ? w : {
          ...w,
          readings: Object.fromEntries(
            Object.entries(w.readings).map(([id, r]) => [id, ids.includes(id) ? { ...r, closed } : r]),
          ),
        },
      ),
    }))
  const closed = standing.filter((p) => p.closed)
  const missing = farm.paddocks.length - standing.length

  if (!wedge || !now)
    return (
      <section className="empty">
        <h1>Every paddock is out for bales</h1>
        <p>Put at least one back in to draw the wedge.</p>
        <button type="button" className="button button-main" onClick={() => setClosed(closed.map((p) => p.id), false)}>
          Put them all back in
        </button>
      </section>
    )

  const [headline, support] = verdict(wedge)
  const cuts = suggestCuts(standing, plan)
  const baling = cuts.map((c) => c.id)
  const order = grazingOrder({ ...now, paddocks: now.paddocks.filter((p) => !baling.includes(p.id)) }, plan, 4)
  const shortfall = growth && now.demand > growth.rate ? (now.demand - growth.rate) / now.stockingRate : 0
  const targets = Object.fromEntries(now.paddocks.map((p) => [p.id, p]))
  const weeks = walks.slice(Math.max(1, index - 9), index + 1).map((w) => ({
    date: w.date, rate: growthBetween(walks[walks.indexOf(w) - 1], w)?.rate ?? null,
  }))

  return (
    <>
      <section className="field" aria-label="Grass wedge">
        <div className="verdict" aria-live={playing ? 'off' : 'polite'}>
          <h1>{headline}</h1>
          <p>{support}</p>
          <p className="walk-pick">
            {day === 0 ? 'Farm walk' : `Forecast for ${shortDate(addDays(walk.date, day))}, from the walk of`}{' '}
            <select aria-label="Farm walk" value={walk.date} onChange={(e) => { setDate(e.target.value); setDay(0); setGuess(null) }}>
              {[...walks].reverse().map((w) => <option key={w.date} value={w.date}>{longDate(w.date)}</option>)}
            </select>
          </p>
          <ul className="key">
            <li><i className="key-grass" />Grass up to the line</li>
            <li><i className="key-over" />Grass over the line</li>
            <li><i className="key-fence" />Target line</li>
          </ul>
        </div>
        <Drawing
          wedge={wedge} numbers={numbers} growth={growth?.byPaddock ?? {}} residual={plan.residual} moving={playing}
          onClose={(id) => setClosed([id], true)} onReopen={(id) => setClosed([id], false)}
        />
        <div className="ahead">
          <div className="ahead-play">
          <button
            type="button" className="button button-main"
            onClick={() => { if (day >= HORIZON) setDay(0); setPlaying(!playing) }}
          >
            {playing ? 'Pause' : <>Play<span className="wide-only"> the next 3 weeks</span></>}
          </button>
          <Slider
            label="Look ahead" value={day} min={0} max={HORIZON}
            shown={day === 0 ? 'Day of the walk' : `${plural(day, 'day')} on, ${shortDate(addDays(walk.date, day))}`}
            onChange={(d) => { setPlaying(false); setDay(d) }}
          />
          </div>
          <Slider
            label="Expected growth" value={expected} min={0} max={120} shown={`${expected} kg DM/ha a day`}
            onChange={setGuess}
          />
        </div>
      </section>

      {ahead.unfed > 0 && (
        <p className="notice" role="status">
          At this growth the herd runs out of grass before {shortDate(addDays(walk.date, day))}. It would need {whole(ahead.unfed)} kg DM of other feed.
        </p>
      )}
      {missing > 0 && (
        <p className="notice">
          {plural(missing, 'paddock was', 'paddocks were')} not measured on this walk, so the wedge leaves {missing === 1 ? 'it' : 'them'} out and the line sits higher.
        </p>
      )}

      <dl className="figures">
        <div><dt>Days ahead</dt><dd>{oneDecimal(wedge.daysAhead)}</dd><dd>if growth stopped {day ? 'then' : 'today'}</dd></div>
        <div><dt>Cover per cow</dt><dd>{whole(wedge.coverPerCow)}</dd><dd>kg DM. Teagasc aims for 160 to 200 from April to August</dd></div>
        <div><dt>Growth</dt><dd>{growth ? whole(growth.rate) : 'Not known'}</dd><dd>{growth ? 'kg DM/ha a day, from ungrazed paddocks' : 'needs two walks within three weeks'}</dd></div>
        <div><dt>Demand</dt><dd>{whole(wedge.demand)}</dd><dd>kg DM/ha a day at {oneDecimal(wedge.stockingRate)} cows/ha</dd></div>
      </dl>

      <div className="columns">
        <section>
          <h2>What to do</h2>
          {now.status === 'surplus' && (cuts.length > 0 ? (
            <div className="advice">
              <p>
                Take out {list(cuts.map((c) => names[c.id]))} for bales. That brings you back on target and gives about{' '}
                {oneDecimal(sum(cuts.map((c) => c.yield)) / 1000)} tonnes of dry matter.
                {growth && growth.rate > now.demand * 1.15 && ' Grass is still growing faster than the herd eats it, so walk again within a week.'}
              </p>
              <button type="button" className="button button-main" onClick={() => setClosed(cuts.map((c) => c.id), true)}>
                Take {cuts.length === 1 ? 'it' : 'them'} out
              </button>
            </div>
          ) : (
            <p className="advice">No single paddock will clear this. Cut meal, or bring more stock onto the grazing ground.</p>
          ))}
          {now.status === 'short' && (
            <p className="advice">
              {closed.length > 0 && `Put ${list(closed.map((p) => p.name))} back in for grazing. `}
              {shortfall > 0
                ? `The herd eats more than is growing. Feed ${oneDecimal(shortfall)} kg DM of meal or silage a cow each day to bring the two level, and more than that to build cover.`
                : growth
                  ? `Growth is ahead of demand, so cover is building by about ${whole(growth.rate - now.demand)} kg DM/ha a day. Feed some meal or silage until it reaches the line.`
                  : 'Feed some meal or silage, or graze more ground, until cover reaches the line.'}
            </p>
          )}
          {now.status === 'on target' && (
            <p className="advice">
              Keep to the order below and walk again within a week.
              {growth && growth.rate > now.demand * 1.15 && ' Grass is growing faster than the herd eats it, so expect a surplus.'}
              {growth && growth.rate < now.demand * 0.85 && ' Grass is growing slower than the herd eats it, so expect cover to fall.'}
            </p>
          )}

          <h3>Graze next</h3>
          <ol className="order">
            {order.map((g) => (
              <li key={g.id}>
                <Tag number={numbers[g.id]} />
                <span>{names[g.id]}</span>
                <span>{g.start < 1 ? 'Now' : `From ${shortDate(addDays(walk.date, Math.floor(g.start)))}`}</span>
                <span>{oneDecimal(g.days)} days' grass</span>
              </li>
            ))}
          </ol>

          {closed.length > 0 && (
            <>
              <h3>Out for bales</h3>
              <ul className="order">
                {closed.map((p) => (
                  <li key={p.id}>
                    <Tag number={numbers[p.id]} off />
                    <span>{p.name}</span>
                    <span>{whole(p.cover)} kg DM/ha</span>
                    <button type="button" className="button" onClick={() => setClosed([p.id], false)}>Put back in</button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="plan">
          <h2>Your grazing plan</h2>
          <p>These four set the target line. It starts at {whole(now.preGrazing)} kg DM/ha.</p>
          <Slider label="Cows grazing" value={plan.cows} shown={`${plan.cows}`} min={1} max={300} onChange={(cows) => setPlan({ cows })} />
          <Slider label="Grass for each cow" value={plan.intake} shown={`${plan.intake} kg DM a day`} min={4} max={22} step={0.5} onChange={(intake) => setPlan({ intake })} />
          <Slider label="Days between grazings" value={plan.rotation} shown={`${plan.rotation} days`} min={10} max={50} onChange={(rotation) => setPlan({ rotation })} />
          <Slider label="Grass left behind" value={plan.residual} shown={`${plan.residual} kg DM/ha`} min={0} max={300} step={10} onChange={(residual) => setPlan({ residual })} />
          {now.stockingRate > 6 && <p className="hint">That is {oneDecimal(now.stockingRate)} cows on each hectare, more than grass can feed. Check the number of cows and the paddock sizes.</p>}
          {now.stockingRate <= 6 && now.preGrazing > 1500 && plan.rotation <= 25 && <p className="hint">That is heavy grass to graze. Teagasc's wedge sheet puts the ideal between 1,100 and 1,500.</p>}
          {now.preGrazing < 1100 && <p className="hint">That is light grass to graze. Teagasc's wedge sheet puts the ideal between 1,100 and 1,500, and suggests more stock if you are under it.</p>}
        </section>
      </div>

      <div className="columns columns-wide-left">
        <section>
          <h2>Every paddock</h2>
          <div className="scroll" tabIndex={0} role="region" aria-label="Every paddock">
            <table>
              <thead><tr><th>Paddock</th><th>Size, ha</th><th>Grass, kg DM/ha</th><th>Line</th><th>Over or under</th><th>Growth a day</th></tr></thead>
              <tbody>
                {[...now.paddocks, ...closed].map((p) => (
                  <tr key={p.id}>
                    <th scope="row"><Tag number={numbers[p.id]} off={p.closed} />{p.name}</th>
                    <td>{oneDecimal(p.area)}</td>
                    <td>{whole(p.cover)}</td>
                    {targets[p.id]
                      ? <><td>{whole(targets[p.id].target)}</td><td>{signed(targets[p.id].gap)}</td></>
                      : <td colSpan={2}>Out for bales</td>}
                    <td>{!growth ? 'Not known' : growth.byPaddock[p.id] === undefined ? 'Grazed' : whole(growth.byPaddock[p.id])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        {weeks.some((w) => w.rate !== null) && (
          <section>
            <h2>Growth</h2>
            <GrowthChart weeks={weeks} demand={now.demand} />
          </section>
        )}
      </div>
    </>
  )
}
