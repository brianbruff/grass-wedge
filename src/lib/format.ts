export const whole = (n: number) => Math.round(n).toLocaleString('en-IE')
export const oneDecimal = (n: number) => n.toLocaleString('en-IE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
export const signed = (n: number) => (Math.round(n) > 0 ? '+' : Math.round(n) < 0 ? '−' : '') + whole(Math.abs(n))

export const longDate = (iso: string) =>
  new Date(`${iso}T00:00Z`).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
export const shortDate = (iso: string) =>
  new Date(`${iso}T00:00Z`).toLocaleDateString('en-IE', { day: 'numeric', month: 'short', timeZone: 'UTC' })
export const addDays = (iso: string, days: number) =>
  new Date(Date.parse(`${iso}T00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
export const today = () => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}
export const list = (items: string[]) => new Intl.ListFormat('en-IE').format(items)
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
