import { useCallback, useEffect, useState } from 'react'
import { loadFarm, saveFarm } from './lib/store'
import type { Farm } from './lib/types'
import { FarmView } from './views/FarmView'
import { GuideView } from './views/GuideView'
import { WalkView } from './views/WalkView'
import { WedgeView } from './views/WedgeView'

const VIEWS = { wedge: 'Wedge', walk: 'Farm walk', farm: 'Paddocks', guide: 'How it works' } as const
export type View = keyof typeof VIEWS
export type Update = (change: (farm: Farm) => Farm) => void

const fromHash = (): View => {
  const name = location.hash.slice(1)
  return name in VIEWS ? (name as View) : 'wedge'
}

export function App() {
  const [farm, setFarm] = useState(loadFarm)
  const [view, setView] = useState<View>(fromHash)
  const [saved, setSaved] = useState(true)
  const update = useCallback<Update>((change) => setFarm(change), [])

  useEffect(() => setSaved(saveFarm(farm)), [farm])
  useEffect(() => {
    const move = () => {
      setView(fromHash())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', move)
    return () => window.removeEventListener('hashchange', move)
  }, [])
  const go = (to: View) => { location.hash = to }

  return (
    <>
      <header className="top">
        <a className="farm-name" href="#wedge">{farm.name || 'My farm'}</a>
        <nav aria-label="Main">
          {Object.entries(VIEWS).map(([key, label]) => (
            <a key={key} href={`#${key}`} aria-current={view === key ? 'page' : undefined}>{label}</a>
          ))}
        </nav>
      </header>
      {!saved && (
        <p className="notice" role="alert">
          This browser won't store your farm, so changes go when you close the page. Download a backup under Paddocks.
        </p>
      )}
      <main>
        {view === 'wedge' && <WedgeView farm={farm} update={update} go={go} />}
        {view === 'walk' && <WalkView farm={farm} update={update} go={go} />}
        {view === 'farm' && <FarmView farm={farm} update={update} go={go} />}
        {view === 'guide' && <GuideView />}
      </main>
    </>
  )
}
