import { cn } from '@/lib/utils'
import { formatEuro } from '@/lib/format'
import type { summarize } from '@/lib/inventory/logic'

type Summary = ReturnType<typeof summarize>

export function KpiGrid({ s }: { s: Summary }) {
  const items = [
    { label: 'Productos totales', value: String(s.total), tone: '' },
    { label: 'Productos OK', value: String(s.ok), tone: 'text-success', dot: 'bg-success' },
    { label: 'Stock bajo', value: String(s.pedir), tone: s.pedir > 0 ? 'text-destructive' : '', dot: 'bg-destructive', note: s.sinStock > 0 ? `${s.sinStock} sin existencias` : undefined },
    { label: 'Exceso de stock', value: String(s.exceso), tone: s.exceso > 0 ? 'text-warning' : '', dot: 'bg-warning' },
    { label: 'Valor del inventario', value: formatEuro(s.valor), tone: '' },
    { label: 'Próximas caducidades', value: String(s.caducidades), tone: s.caducidades > 0 ? 'text-terracotta' : '', note: 'en los próximos 30 días' },
  ]
  return (
    <dl className="grid grid-cols-2 overflow-hidden rounded-xl border bg-card md:grid-cols-3 xl:grid-cols-6">
      {items.map((it) => (
        <div key={it.label} className="flex flex-col gap-2 border-b border-r px-5 py-4 last:border-r-0">
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {it.dot && <span className={cn('size-1.5 rounded-full', it.dot)} aria-hidden="true" />}
            {it.label}
          </dt>
          <dd className={cn('font-mono text-2xl font-semibold tracking-tight', it.tone)}>{it.value}</dd>
          {it.note && <p className="text-xs text-muted-foreground">{it.note}</p>}
        </div>
      ))}
    </dl>
  )
}
