import { useEffect, useState } from 'react'
import type { Update, View } from '../App'
import { longDate, plural, today, whole } from '../lib/format'
import { MAX_COVER } from '../lib/store'
import type { Farm, Reading, Walk } from '../lib/types'
import { coverFromCut, coverFromHeight, sortedWalks } from '../lib/wedge'
import { ConfirmButton, Tag } from '../parts'

const METHODS = {
  plate: { label: 'Plate meter', unit: 'cm', help: 'Average height in cm. The 4 cm left after grazing comes off, and each cm above it counts as 250 kg DM/ha.' },
  cut: { label: 'Cut and weigh', unit: 'g', help: 'Cut a 0.5 m square to 4 cm and weigh the grass in grams, without the bag. Shake off the water first.' },
  eye: { label: 'By eye', unit: 'kg', help: 'Your own estimate in kg DM/ha above 4 cm.' },
} as const
type Method = keyof typeof METHODS

/** Teagasc's guide to dry matter by weather, taking the middle of each range. */
const WEATHER: [string, number][] = [
  ['3 to 4 days of rain', 12.5], ['1 to 2 days of rain', 14.5], ['Sun and showers', 16.5],
  ['Dry, or first rotation', 18.5], ['Over a week of hot sun', 20.5], ['Drought', 22.5],
]

interface Entry { value: string; grazed: boolean; closed: boolean }
interface Draft { date: string; method: Method; dryMatter: number; entries: Record<string, Entry> }

const DRAFT = 'grass-wedge/draft'
const BLANK: Entry = { value: '', grazed: false, closed: false }

function newDraft(farm: Farm): Draft {
  const last = sortedWalks(farm).at(-1)
  return {
    date: today(), method: 'plate', dryMatter: 16.5,
    entries: Object.fromEntries(farm.paddocks.map((p) => [p.id, { ...BLANK, closed: last?.readings[p.id]?.closed ?? false }])),
  }
}

function openDraft(farm: Farm): Draft {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT) ?? 'null') as Draft | null
    if (d && d.method in METHODS && typeof d.date === 'string' && farm.paddocks.some((p) => d.entries?.[p.id]?.value)) return d
  } catch { /* An unreadable draft is no draft. */ }
  return newDraft(farm)
}

/** Cover in kg DM/ha. Null if blank, NaN if it can't be right. */
function coverOf(entry: Entry, draft: Draft): number | null {
  if (!entry.value.trim()) return null
  const n = Number(entry.value.replace(',', '.'))
  if (!Number.isFinite(n) || n < 0) return NaN
  const cover = draft.method === 'plate' ? coverFromHeight(n) : draft.method === 'cut' ? coverFromCut(n, draft.dryMatter) : n
  return cover > MAX_COVER ? NaN : Math.round(cover)
}

export function WalkView({ farm, update, go }: { farm: Farm; update: Update; go: (v: View) => void }) {
  const [draft, setDraft] = useState(() => openDraft(farm))
  const walks = sortedWalks(farm)

  useEffect(() => {
    // Kept as you type: a phone in a field may drop the page at any time.
    try { localStorage.setItem(DRAFT, JSON.stringify(draft)) } catch { /* The header already warns about storage. */ }
  }, [draft])

  if (!farm.paddocks.length)
    return (
      <section className="empty">
        <h1>Add your paddocks first</h1>
        <p>A farm walk needs somewhere to walk. Enter each paddock's name and size.</p>
        <button type="button" className="button button-main" onClick={() => go('farm')}>Add paddocks</button>
      </section>
    )

  const entry = (id: string) => draft.entries[id] ?? BLANK
  const setEntry = (id: string, change: Partial<Entry>) =>
    setDraft((d) => ({ ...d, entries: { ...d.entries, [id]: { ...(d.entries[id] ?? BLANK), ...change } } }))
  const covers = farm.paddocks.map((p) => coverOf(entry(p.id), draft))
  const measured = covers.filter((c) => c !== null && !Number.isNaN(c)).length
  const wrong = covers.filter((c) => Number.isNaN(c)).length
  const before = walks.filter((w) => w.date < draft.date).at(-1)
  const replaces = walks.some((w) => w.date === draft.date)
  const method = METHODS[draft.method]

  const save = () => {
    const readings: Record<string, Reading> = {}
    farm.paddocks.forEach((p, i) => {
      const cover = covers[i]
      if (cover !== null) readings[p.id] = { cover, grazed: entry(p.id).grazed, closed: entry(p.id).closed }
    })
    const walk: Walk = { date: draft.date, readings }
    update((f) => ({ ...f, walks: [...f.walks.filter((w) => w.date !== walk.date), walk] }))
    try { localStorage.removeItem(DRAFT) } catch { /* Nothing was stored. */ }
    go('wedge')
  }
  const edit = (walk: Walk) => {
    setDraft({
      date: walk.date, method: 'eye', dryMatter: 16.5,
      entries: Object.fromEntries(Object.entries(walk.readings).map(([id, r]) => [id, { value: String(r.cover), grazed: r.grazed, closed: r.closed }])),
    })
    window.scrollTo(0, 0)
  }

  return (
    <div className="page">
      <h1>Farm walk</h1>
      <p className="lead">Walk every paddock once a week and enter what you find. What you type is kept if you leave the page.</p>

      <div className="walk-setup">
        <label className="field-label">Date
          <input type="date" value={draft.date} max={today()} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
        </label>
        <fieldset className="choice">
          <legend>How are you measuring?</legend>
          {(Object.keys(METHODS) as Method[]).map((m) => (
            <label key={m}>
              <input type="radio" name="method" checked={draft.method === m} onChange={() => setDraft({ ...draft, method: m })} />
              <span>{METHODS[m].label}</span>
            </label>
          ))}
        </fieldset>
        {draft.method === 'cut' && (
          <label className="field-label">Weather
            <select value={draft.dryMatter} onChange={(e) => setDraft({ ...draft, dryMatter: Number(e.target.value) })}>
              {WEATHER.map(([label, dm]) => <option key={dm} value={dm}>{label}: {dm}% dry matter</option>)}
            </select>
          </label>
        )}
      </div>
      <p className="hint">{method.help}</p>

      <ul className="readings">
        {farm.paddocks.map((p, i) => {
          const last = before?.readings[p.id]
          const cover = covers[i]
          return (
            <li key={p.id}>
              <Tag number={i + 1} />
              <div className="reading-name">
                <strong>{p.name || `Paddock ${i + 1}`}</strong>
                <small>{last ? `${whole(last.cover)} last walk` : `${p.area} ha`}</small>
              </div>
              <label className="reading-value">
                <input
                  inputMode="decimal" aria-label={`${p.name}, ${method.unit}`} aria-invalid={Number.isNaN(cover)}
                  value={entry(p.id).value} onChange={(e) => setEntry(p.id, { value: e.target.value })}
                />
                <span>{method.unit}</span>
              </label>
              <output className={Number.isNaN(cover) ? 'wrong' : ''}>
                {cover === null ? '' : Number.isNaN(cover) ? `Use a number up to ${whole(MAX_COVER)} kg` : `${whole(cover)} kg DM/ha`}
              </output>
              <label className="tick-box">
                <input type="checkbox" checked={entry(p.id).grazed} onChange={(e) => setEntry(p.id, { grazed: e.target.checked })} />
                Grazed or cut since last walk
              </label>
              <label className="tick-box">
                <input type="checkbox" checked={entry(p.id).closed} onChange={(e) => setEntry(p.id, { closed: e.target.checked })} />
                Out for bales
              </label>
            </li>
          )
        })}
      </ul>

      <div className="save-bar">
        <span role="status">
          {measured} of {farm.paddocks.length} measured
          {wrong > 0 && `, ${plural(wrong, 'reading')} to fix`}
          {replaces && `. Saving replaces the walk of ${longDate(draft.date)}`}
        </span>
        <button type="button" className="button button-main" disabled={!measured || wrong > 0 || !draft.date} onClick={save}>Save walk</button>
      </div>

      {walks.length > 0 && (
        <section>
          <h2>Past walks</h2>
          <ul className="order">
            {[...walks].reverse().map((w) => (
              <li key={w.date}>
                <span>{longDate(w.date)}</span>
                <span>{plural(Object.keys(w.readings).length, 'paddock')}</span>
                <button type="button" className="button" onClick={() => edit(w)}>Edit</button>
                <ConfirmButton label="Delete" confirm="Delete for good?" onConfirm={() => update((f) => ({ ...f, walks: f.walks.filter((x) => x.date !== w.date) }))} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
