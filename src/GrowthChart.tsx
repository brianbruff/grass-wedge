import { useState } from 'react'
import { shortDate, whole } from './lib/format'

export function GrowthChart({ weeks, demand }: { weeks: { date: string; rate: number | null }[]; demand: number }) {
  const [active, setActive] = useState<number | null>(null)
  const W = 420, H = 190, L = 30, B = 26
  const max = Math.max(80, demand, ...weeks.map((w) => w.rate ?? 0)) * 1.15
  const y = (v: number) => (H - B) * (1 - v / max) + 4
  const slot = (W - L) / weeks.length
  const bar = Math.min(24, slot * 0.6)
  const base = y(0)
  const last = weeks.length - 1
  const step = max > 150 ? 50 : 25
  const ticks = Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step)
  const labelEvery = Math.ceil(weeks.length / 7)
  const focus = active ?? last
  return (
    <figure className="growth">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Daily growth at each walk: ${weeks.map((w) => `${shortDate(w.date)} ${w.rate === null ? 'not known' : whole(w.rate)}`).join(', ')}. Demand is ${whole(demand)}.`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W} y1={y(t)} y2={y(t)} className="grid" />
            <text x={L - 6} y={y(t) + 4} textAnchor="end" className="tick">{t}</text>
          </g>
        ))}
        {weeks.map((w, i) => {
          const x = L + slot * i + (slot - bar) / 2
          const h = w.rate === null ? 0 : base - y(w.rate)
          const r = Math.min(4, h)
          return (
            <g key={w.date} onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)}>
              <rect x={L + slot * i} y={0} width={slot} height={H} fill="transparent" />
              {h > 0 && (
                <path className={active === null || active === i ? 'grass' : 'grass faded'}
                  d={`M${x} ${base}V${base - h + r}q0 ${-r} ${r} ${-r}H${x + bar - r}q${r} 0 ${r} ${r}V${base}Z`} />
              )}
              {i === focus && w.rate !== null && (
                <text x={x + bar / 2} y={base - h - 6} textAnchor="middle" className="growth-value">{whole(w.rate)}</text>
              )}
              {(last - i) % labelEvery === 0 && (
                <text x={x + bar / 2} y={H - 4} textAnchor="middle" className="tick">{shortDate(w.date)}</text>
              )}
            </g>
          )
        })}
        <line x1={L} x2={W} y1={y(demand)} y2={y(demand)} className="demand" />
      </svg>
      <figcaption>
        Growth at each walk, in kg DM/ha a day. The dashed line is what the herd eats: {whole(demand)}.
      </figcaption>
    </figure>
  )
}
