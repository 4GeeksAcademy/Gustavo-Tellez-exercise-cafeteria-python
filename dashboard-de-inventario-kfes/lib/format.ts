const euro = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' })
const num = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 })
const date = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
const dateTime = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
const time = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' })

export const formatEuro = (v: number) => euro.format(v)
export const formatNumber = (v: number) => num.format(v)
export const formatTime = (iso: string) => time.format(new Date(iso))
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso))

export function formatDateKey(key: string | null) {
  if (!key) return '—'
  const [y, m, d] = key.split('-').map(Number)
  return date.format(new Date(y, m - 1, d))
}
