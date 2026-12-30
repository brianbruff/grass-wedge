import { useEffect, useState } from 'react'

/** A paddock's number on a cattle ear tag. */
export const Tag = ({ number, off = false }: { number: number; off?: boolean }) => (
  <span className={off ? 'tag tag-off' : 'tag'} aria-hidden="true">
    {number}
  </span>
)

const NARROW = '(max-width: 760px)'

/** True on a screen too narrow for the wedge to stand upright. Matches the narrow layout in styles.css. */
export function useNarrow() {
  const [narrow, setNarrow] = useState(() => matchMedia(NARROW).matches)
  useEffect(() => {
    const query = matchMedia(NARROW)
    const change = () => setNarrow(query.matches)
    query.addEventListener('change', change)
    return () => query.removeEventListener('change', change)
  }, [])
  return narrow
}

/** Asks once more before doing something that can't be undone. */
export function ConfirmButton({ label, confirm, onConfirm, className = 'button' }: {
  label: string; confirm: string; onConfirm: () => void; className?: string
}) {
  const [asking, setAsking] = useState(false)
  useEffect(() => {
    if (!asking) return
    const timer = setTimeout(() => setAsking(false), 5000)
    return () => clearTimeout(timer)
  }, [asking])
  return (
    <button
      type="button"
      className={asking ? `${className} button-danger` : className}
      onClick={() => {
        if (asking) onConfirm()
        setAsking(!asking)
      }}
    >
      {asking ? confirm : label}
    </button>
  )
}

export function Slider({ label, value, shown, min, max, step = 1, onChange }: {
  label: string; value: number; shown: string; min: number; max: number; step?: number; onChange: (v: number) => void
}) {
  return (
    <label className="slider">
      <span>{label}</span>
      <output>{shown}</output>
      <input
        type="range" min={min} max={Math.max(max, value)} step={step} value={value} aria-valuetext={shown}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  )
}
