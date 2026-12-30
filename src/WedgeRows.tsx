import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { signed, whole } from './lib/format'
import { sward } from './lib/sward'
import type { WedgeProps } from './WedgeChart'
import { Tag } from './parts'

const ROW = 48
const GAP = 2
const SOIL = 146
const AXIS = 24

/** The wedge on its side for a phone held upright: a row to tap for each paddock, its grass growing to the right. */
export function WedgeRows({ wedge, numbers, growth, residual, moving, onClose, onReopen }: WedgeProps) {
  const clip = useId()
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(() => document.documentElement.clientWidth)
  const [picked, setPicked] = useState<string | null>(null)
  const [takenOut, setTakenOut] = useState<{ id: string; name: string } | null>(null)
  const dismiss = () => { setPicked(null); setTakenOut(null) }

  useLayoutEffect(() => {
    const el = box.current!
    const observer = new ResizeObserver(() => setWidth(el.clientWidth))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) dismiss() }
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') dismiss() }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', escape)
    }
  }, [])

  const { paddocks, preGrazing } = wedge
  const max = Math.max(1400, preGrazing, ...paddocks.map((p) => p.cover)) * 1.06
  const x = (kg: number) => SOIL + (kg / max) * (width - SOIL)
  const height = AXIS + paddocks.length * ROW
  const middle = (i: number) => AXIS + (i + 0.5) * ROW
  const last = paddocks.length - 1
  const fence = `M${x(paddocks[0].target)} ${AXIS}${paddocks.map((p, i) => `L${x(p.target)} ${middle(i)}`).join('')}`
  /** Where the line crosses the edge between row i - 1 and row i. */
  const edge = (i: number) => x((paddocks[Math.max(0, i - 1)].target + paddocks[Math.min(last, i)].target) / 2)
  const step = max > 2600 ? 1000 : 500
  const ticks = Array.from({ length: Math.floor(max / step) }, (_, i) => (i + 1) * step)
  const shown = paddocks.find((p) => p.id === picked)

  return (
    <div className={moving ? 'wedge-rows moving' : 'wedge-rows'} ref={box} style={{ height }}>
      <svg width={width} height={height} aria-hidden="true">
        <defs>
          {paddocks.map((p, i) => (
            <clipPath key={p.id} id={`${clip}${i}`}>
              <path d={`M${width} 0H${edge(i)}L${x(p.target)} ${ROW / 2}L${edge(i + 1)} ${ROW}H${width}Z`} />
            </clipPath>
          ))}
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={AXIS - 4} y2={height} className="grid" />
            <text x={Math.min(x(t), width - 20)} y={AXIS - 8} textAnchor="middle" className="tick">{whole(t)}</text>
          </g>
        ))}
        <rect y={AXIS} width={SOIL} height={height - AXIS} className="soil" />
        {paddocks.map((p, i) => {
          // Drawn upright, then laid on its side so that up becomes right.
          const grass = <path d={sward(ROW - GAP, -(x(p.cover) - SOIL), 1, numbers[p.id])} transform={`matrix(0 1 -1 0 ${SOIL} ${GAP / 2})`} />
          return (
            <g key={p.id} className={picked === p.id ? 'bar bar-lit' : 'bar'} style={{ transform: `translateY(${AXIS + i * ROW}px)` }}>
              <g className="grass">{grass}</g>
              {p.gap > 0 && <g className="grass-over" clipPath={`url(#${clip}${i})`}>{grass}</g>}
            </g>
          )
        })}
        <path d={fence} className="fence-edge" />
        <path d={fence} className="fence-tape" />
        <path d={fence} className="fence-strand" />
      </svg>
      {paddocks.map((p, i) => (
        <button
          key={p.id} type="button" className="bar wedge-row" aria-expanded={picked === p.id}
          style={{ transform: `translateY(${AXIS + i * ROW}px)`, height: ROW }}
          onClick={(e) => {
            setTakenOut(null)
            setPicked(picked === p.id ? null : p.id)
            e.currentTarget.scrollIntoView({ block: 'nearest' })
          }}
        >
          <Tag number={numbers[p.id]} />
          <span className="wedge-row-name">
            <strong>{p.name}</strong>
            <small>{whole(p.cover)}<span className="unseen"> kilos a hectare, {whole(Math.abs(p.gap))} {p.gap >= 0 ? 'over' : 'under'} the line</span></small>
          </span>
        </button>
      ))}

      {shown && (
        <div className="sheet" role="dialog" aria-label={shown.name}>
          <div className="sheet-top">
            <Tag number={numbers[shown.id]} />
            <strong>{shown.name}</strong>
            <button type="button" className="button" onClick={dismiss}>Close</button>
          </div>
          <dl>
            <div><dt>Grass</dt><dd>{whole(shown.cover)}</dd></div>
            <div><dt>Line</dt><dd>{whole(shown.target)}</dd></div>
            <div><dt>Difference</dt><dd>{signed(shown.gap)}</dd></div>
          </dl>
          <p>
            In kg DM/ha. {shown.area} ha
            {growth[shown.id] !== undefined && `, growing ${whole(growth[shown.id])} kg DM/ha a day`}.
          </p>
          {paddocks.length > 1 && (
            <button
              type="button" className="button button-main"
              onClick={() => { onClose(shown.id); setPicked(null); setTakenOut({ id: shown.id, name: shown.name }) }}
            >
              Take out for bales
              {shown.cover > residual && <small>about {whole((shown.cover - residual) * shown.area)} kg DM</small>}
            </button>
          )}
        </div>
      )}
      {takenOut && !shown && (
        <div className="sheet sheet-done" role="status">
          <p><strong>{takenOut.name}</strong> is out for bales.</p>
          <button type="button" className="button" onClick={() => { onReopen(takenOut.id); setTakenOut(null) }}>Put back in</button>
          <button type="button" className="button" onClick={dismiss}>Close</button>
        </div>
      )}
    </div>
  )
}
