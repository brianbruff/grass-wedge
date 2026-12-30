import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { signed, whole } from './lib/format'
import type { Wedge } from './lib/wedge'

const GAP = 2
const SOIL = 58

/** The same ragged edge every time for the same paddock. */
function random(seed: number) {
  let s = (seed + 1) * 2654435761
  return () => {
    s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9
    return ((s ^ (s >>> 13)) >>> 0) / 4294967296
  }
}

/** Grass from the ground up, its tallest blade exactly at `top`. */
function sward(width: number, top: number, ground: number, seed: number) {
  const next = random(seed)
  const height = ground - top
  if (height <= 0) return ''
  const blades = Math.max(3, Math.round(width / 6))
  const step = width / blades
  const tallest = Math.floor(blades / 2)
  const ragged = Math.min(13, height * 0.5)
  let d = `M0 ${ground}V${top + ragged}`
  for (let i = 0; i < blades; i++) {
    const tip = i === tallest ? top : top + next() * ragged * 0.55
    const lean = (next() - 0.5) * step * 0.9
    const x = i * step
    d += `Q${x + step * 0.3} ${tip + ragged * 0.45} ${x + step / 2 + lean} ${tip}`
    d += `Q${x + step * 0.75} ${tip + ragged * 0.5} ${x + step} ${top + ragged}`
  }
  return `${d}V${ground}Z`
}

interface Props {
  wedge: Wedge
  /** The number on each paddock's tag. */
  numbers: Record<string, number>
  growth: Record<string, number>
  residual: number
  /** Slide paddocks to their new places as the order changes. */
  moving: boolean
  onClose: (id: string) => void
}

export function WedgeChart({ wedge, numbers, growth, residual, moving, onClose }: Props) {
  const clip = useId()
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(() => document.documentElement.clientWidth)
  const [hovered, setHovered] = useState<string | null>(null)
  const [pinned, setPinned] = useState<string | null>(null)

  useLayoutEffect(() => {
    const el = box.current!
    const observer = new ResizeObserver(() => setWidth(el.clientWidth))
    observer.observe(el)
    setWidth(el.clientWidth)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setPinned(null)
    }
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setPinned(null)
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', escape)
    }
  }, [])

  const narrow = width < 760
  const plot = narrow ? 250 : 430
  const left = narrow ? 14 : 64
  const right = narrow ? 14 : 48
  const { paddocks, preGrazing } = wedge
  const highest = Math.max(1400, preGrazing, ...paddocks.map((p) => p.cover))
  const max = highest * (narrow ? 1.16 : 1.1)
  const y = (kg: number) => plot - (kg / max) * plot
  const perHa = (width - left - right) / wedge.area
  let at = left
  const bars = paddocks.map((p) => {
    const x = at
    at += p.area * perHa
    return { ...p, x: x + GAP / 2, w: Math.max(1, p.area * perHa - GAP) }
  })
  const start = bars[0]
  const end = bars[bars.length - 1]
  const x1 = start.x + start.w / 2
  const x2 = bars.length > 1 ? end.x + end.w / 2 : start.x + start.w
  const fence = `M${left - (narrow ? 0 : 10)} ${y(paddocks[0].target)}L${x1} ${y(paddocks[0].target)}L${x2} ${y(paddocks[paddocks.length - 1].target)}`
  const slope = x2 > x1 ? (y(end.target) - y(start.target)) / (x2 - x1) : 0
  const lineAt = (x: number) => y(start.target) + slope * Math.max(0, x - x1)
  const ticks = [500, 1000, 1500, 2000, 2500, 3000].filter((t) => t < max * 0.97)

  const shownId = pinned ?? hovered
  const shown = bars.find((b) => b.id === shownId)
  const cardWidth = 224

  return (
    <div className={moving ? 'wedge-chart moving' : 'wedge-chart'} ref={box}>
      <svg width={width} height={plot + SOIL} role="group" aria-label="Paddocks from most grass to least, against the target line">
        <defs>
          {bars.map((b, i) => (
            <clipPath key={b.id} id={`${clip}${i}`}>
              <path d={`M0 -20V${lineAt(b.x)}L${b.w} ${lineAt(b.x + b.w)}V-20Z`} />
            </clipPath>
          ))}
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={0} x2={width} y1={y(t)} y2={y(t)} className="grid" />
            <text x={narrow ? width - 6 : 14} y={y(t) - 5} textAnchor={narrow ? 'end' : 'start'} className="tick">{whole(t)}</text>
          </g>
        ))}
        <rect x={0} y={plot} width={width} height={SOIL} className="soil" />
        {bars.map((b, i) => {
          const grass = sward(b.w, y(b.cover), plot + 1, numbers[b.id])
          const isLit = shownId === b.id
          return (
            <g
              key={b.id}
              className={isLit ? 'bar bar-lit' : 'bar'}
              style={{ transform: `translateX(${b.x}px)` }}
              role="button"
              tabIndex={0}
              aria-expanded={pinned === b.id}
              aria-label={`${b.name}: ${whole(b.cover)} kilos a hectare, ${whole(Math.abs(b.gap))} ${b.gap >= 0 ? 'over' : 'under'} the line`}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(b.id)}
              onPointerLeave={() => setHovered(null)}
              onClick={() => setPinned(pinned === b.id ? null : b.id)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return
                e.preventDefault()
                setPinned(pinned === b.id ? null : b.id)
              }}
            >
              <rect width={b.w + GAP} height={plot + SOIL} fill="transparent" />
              <path d={grass} className="grass" />
              {b.gap > 0 && <path d={grass} className="grass-over" clipPath={`url(#${clip}${i})`} />}
              <rect
                className="tag-shape" rx={4} y={plot + 9} height={22}
                x={Math.max(0, b.w / 2 - 15)} width={Math.min(30, b.w)}
              />
              <text className="tag-number" x={b.w / 2} y={plot + 25}>{numbers[b.id]}</text>
              {!narrow && b.w > 26 && (
                <text className="bar-value" x={b.w / 2} y={plot + 48}>{whole(b.cover)}</text>
              )}
            </g>
          )
        })}
        <g className="fence" aria-hidden="true">
          <path d={fence} className="fence-edge" />
          <path d={fence} className="fence-tape" />
          <path d={fence} className="fence-strand" />
        </g>
      </svg>
      {shown && (
        <div
          className={pinned ? 'card card-pinned' : 'card'}
          style={{
            width: cardWidth,
            left: Math.min(width - cardWidth - 8, Math.max(8, shown.x + shown.w / 2 - cardWidth / 2)),
            bottom: Math.min(plot + SOIL - 236, plot + SOIL - y(shown.cover) + 12),
          }}
        >
          <strong>{shown.name}</strong>
          <dl>
            <dt>Grass</dt><dd>{whole(shown.cover)} kg/ha</dd>
            <dt>Line</dt><dd>{whole(shown.target)} kg/ha</dd>
            <dt>Difference</dt><dd>{signed(shown.gap)} kg/ha</dd>
            {growth[shown.id] !== undefined && <><dt>Growth</dt><dd>{whole(growth[shown.id])} kg/ha a day</dd></>}
            <dt>Size</dt><dd>{shown.area} ha</dd>
          </dl>
          {pinned && bars.length > 1 && (
            <button type="button" className="button" onClick={() => { onClose(shown.id); setPinned(null) }}>
              Take out for bales
              {shown.cover > residual && <small>about {whole((shown.cover - residual) * shown.area)} kg DM</small>}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
