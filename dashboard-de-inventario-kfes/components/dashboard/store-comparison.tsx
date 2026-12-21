'use client'

import { useInventory } from '@/lib/inventory/store'
import { STORES } from '@/lib/inventory/types'
import { summarize } from '@/lib/inventory/logic'
import { formatEuro } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Panel } from '../shared'

export function StoreComparison() {
  const { state, store, setStore } = useInventory()
  const stats = STORES.map((s) => ({ ...s, ...summarize(state.products.filter((p) => p.store === s.id)) }))
  const attention = (x: (typeof stats)[number]) => x.pedir * 2 + x.sinStock * 3 + x.caducidades + x.exceso
  const scores = stats.map(attention)
  const worst = scores[0] === scores[1] ? null : scores[0] > scores[1] ? 0 : 1
  const maxBar = Math.max(1, ...stats.flatMap((s) => [s.pedir, s.exceso, s.caducidades]))

  const metrics = [
    { key: 'pedir', label: 'Reposición', color: 'bg-destructive' },
    { key: 'exceso', label: 'Exceso', color: 'bg-warning' },
    { key: 'caducidades', label: 'Caducan pronto', color: 'bg-terracotta' },
  ] as const

  return (
    <Panel title="Comparativa de tiendas" description="Qué sede necesita más atención hoy">
      <div className="grid grid-cols-1 md:grid-cols-2">
        {stats.map((s, i) => (
          <article
            key={s.id}
            className={cn('flex flex-col gap-4 px-5 py-5', i === 0 && 'border-b md:border-r md:border-b-0', store === s.id && 'bg-muted/50')}
          >
            <header className="flex items-start justify-between gap-2">
              <div className="flex flex-col">
                <h3 className="font-semibold">{s.fullName}</h3>
                <p className="text-xs text-muted-foreground">
                  {s.total} productos · {formatEuro(s.valor)}
                </p>
              </div>
              {worst === i && <span className="rounded bg-destructive-soft px-2 py-0.5 text-xs font-semibold text-destructive">Requiere atención</span>}
            </header>
            <ul className="flex flex-col gap-2.5">
              {metrics.map((m) => {
                const v = s[m.key]
                return (
                  <li key={m.key} className="grid grid-cols-[7.5rem_1fr_2rem] items-center gap-3 text-sm">
                    <span className="text-muted-foreground">{m.label}</span>
                    <span className="h-2 rounded-full bg-muted" aria-hidden="true">
                      <span className={cn('block h-full rounded-full', m.color)} style={{ width: `${(v / maxBar) * 100}%` }} />
                    </span>
                    <span className="text-right font-mono font-semibold">{v}</span>
                  </li>
                )
              })}
            </ul>
            <button
              type="button"
              onClick={() => setStore(store === s.id ? 'all' : s.id)}
              className="self-start text-xs font-medium text-terracotta underline-offset-4 hover:underline"
            >
              {store === s.id ? 'Ver todas las tiendas' : `Ver solo ${s.name}`}
            </button>
          </article>
        ))}
      </div>
    </Panel>
  )
}
