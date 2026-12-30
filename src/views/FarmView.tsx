import { useRef, useState } from 'react'
import type { Update, View } from '../App'
import { exampleFarm } from '../lib/example'
import { oneDecimal, plural, today } from '../lib/format'
import { emptyFarm, parseFarm } from '../lib/store'
import type { Farm, Paddock } from '../lib/types'
import { sum } from '../lib/wedge'
import { ConfirmButton, Tag } from '../parts'

/** Holds what is typed until it is a size, so a half-typed number isn't lost. */
function AreaInput({ paddock, onChange }: { paddock: Paddock; onChange: (area: number) => void }) {
  const [text, setText] = useState(String(paddock.area || ''))
  const n = Number(text.replace(',', '.'))
  const ok = Number.isFinite(n) && n > 0 && n <= 500
  return (
    <label className="reading-value">
      <input
        inputMode="decimal" value={text} aria-label={`Size of ${paddock.name || 'this paddock'} in hectares`} aria-invalid={!ok}
        onChange={(e) => {
          setText(e.target.value)
          const next = Number(e.target.value.replace(',', '.'))
          if (Number.isFinite(next) && next > 0 && next <= 500) onChange(next)
        }}
      />
      <span>ha</span>
    </label>
  )
}

export function FarmView({ farm, update, go }: { farm: Farm; update: Update; go: (v: View) => void }) {
  const file = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState('')
  const setPaddock = (id: string, change: Partial<Paddock>) =>
    update((f) => ({ ...f, paddocks: f.paddocks.map((p) => (p.id === id ? { ...p, ...change } : p)) }))
  const add = () =>
    update((f) => ({ ...f, paddocks: [...f.paddocks, { id: crypto.randomUUID?.() ?? `p${Date.now()}`, name: `Paddock ${f.paddocks.length + 1}`, area: 2 }] }))
  const remove = (id: string) =>
    update((f) => ({
      ...f,
      paddocks: f.paddocks.filter((p) => p.id !== id),
      walks: f.walks.map((w) => ({ ...w, readings: Object.fromEntries(Object.entries(w.readings).filter(([k]) => k !== id)) })),
    }))
  const replace = (next: Farm) => {
    try { localStorage.removeItem('grass-wedge/draft') } catch { /* Nothing was stored. */ }
    update(() => next)
  }
  const backUp = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(farm, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `grass-wedge-${today()}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const restore = async (chosen: File | undefined) => {
    if (!chosen) return
    const next = parseFarm(await chosen.text())
    setProblem(next ? '' : `${chosen.name} is not a Grass Wedge backup. Choose a file you downloaded from this page.`)
    if (next) { replace(next); go('wedge') }
  }

  return (
    <div className="page">
      <h1>Paddocks</h1>
      {farm.example && (
        <div className="advice">
          <p>This is a made-up farm to try things on. Clear it when you are ready to enter your own.</p>
          <ConfirmButton className="button button-main" label="Start my own farm" confirm="Clear the example?" onConfirm={() => replace(emptyFarm())} />
        </div>
      )}
      <label className="field-label">Farm name
        <input value={farm.name} maxLength={40} onChange={(e) => update((f) => ({ ...f, name: e.target.value }))} />
      </label>
      <label className="field-label">Cows grazing
        <input
          type="number" min={1} max={5000} defaultValue={farm.plan.cows} key={String(farm.example)}
          onChange={(e) => {
            const cows = Math.round(Number(e.target.value))
            if (cows >= 1 && cows <= 5000) update((f) => ({ ...f, plan: { ...f.plan, cows } }))
          }}
        />
      </label>
      <p className="lead">
        {farm.paddocks.length ? `${plural(farm.paddocks.length, 'paddock')}, ${oneDecimal(sum(farm.paddocks.map((p) => p.area)))} hectares in all.` : 'No paddocks yet. Add the first one.'}
      </p>
      <ul className="readings paddocks">
        {farm.paddocks.map((p, i) => (
          <li key={p.id}>
            <Tag number={i + 1} />
            <input className="reading-name" aria-label={`Name of paddock ${i + 1}`} value={p.name} maxLength={30} onChange={(e) => setPaddock(p.id, { name: e.target.value })} />
            <AreaInput paddock={p} onChange={(area) => setPaddock(p.id, { area })} />
            <ConfirmButton label="Remove" confirm="Remove its readings too?" onConfirm={() => remove(p.id)} />
          </li>
        ))}
      </ul>
      <button type="button" className="button button-main" onClick={add}>Add a paddock</button>

      <section>
        <h2>Backup</h2>
        <p>Your farm is stored only in this browser. Download a copy to keep it safe or move it to another device.</p>
        <div className="row">
          <button type="button" className="button" onClick={backUp}>Download a backup</button>
          <button type="button" className="button" onClick={() => file.current?.click()}>Restore a backup</button>
          {!farm.example && <ConfirmButton label="Load the example farm" confirm="Replace your farm?" onConfirm={() => replace(exampleFarm())} />}
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = '' }} />
        </div>
        {problem && <p className="wrong" role="alert">{problem}</p>}
      </section>
    </div>
  )
}
