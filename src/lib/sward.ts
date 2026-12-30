/** The same ragged edge every time for the same paddock. */
function random(seed: number) {
  let s = (seed + 1) * 2654435761
  return () => {
    s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9
    return ((s ^ (s >>> 13)) >>> 0) / 4294967296
  }
}

/** An SVG path of grass from the ground up, its tallest blade exactly at `top`. */
export function sward(width: number, top: number, ground: number, seed: number) {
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
