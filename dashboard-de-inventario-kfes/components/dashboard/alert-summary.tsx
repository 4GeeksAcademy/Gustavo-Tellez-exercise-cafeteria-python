'use client'

import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { useInventory } from '@/lib/inventory/store'
import { currentStock, daysUntil, excess, filterByStore, isExpiringSoon, stockStatus, storeName } from '@/lib/inventory/logic'
import { formatNumber } from '@/lib/format'
import type { Product } from '@/lib/inventory/types'
import { EmptyState, Panel } from '../shared'
import { cn } from '@/lib/utils'

interface Row {
  product: Product
  tone: 'destructive' | 'warning' | 'terracotta'
  detail: string
}

export function AlertSummary() {
  const { state, store, openProduct } = useInventory()
  const scoped = filterByStore(state.products, store)

  const groups: { title: string; rows: Row[] }[] = [
    {
      title: 'Sin existencias',
      rows: scoped.filter((p) => currentStock(p) <= 0).map((p) => ({ product: p, tone: 'destructive', detail: `0 ${p.unit} · mín ${formatNumber(p.min)}` })),
    },
    {
      title: 'Stock bajo',
      rows: scoped
        .filter((p) => stockStatus(p) === 'PEDIR' && currentStock(p) > 0)
        .map((p) => ({ product: p, tone: 'destructive', detail: `${formatNumber(currentStock(p))} / mín ${formatNumber(p.min)} ${p.unit}` })),
    },
    {
      title: 'Próximos a caducar',
      rows: scoped
        .filter((p) => isExpiringSoon(p))
        .sort((a, b) => a.expiry!.localeCompare(b.expiry!))
        .map((p) => {
          const d = daysUntil(p.expiry!)
          return { product: p, tone: 'terracotta', detail: d < 0 ? 'Caducado' : d === 0 ? 'Caduca hoy' : `En ${d} días` }
        }),
    },
    {
      title: 'Exceso de stock',
      rows: scoped.filter((p) => stockStatus(p) === 'EXCESO').map((p) => ({ product: p, tone: 'warning', detail: `+${formatNumber(excess(p))} ${p.unit} sobre máx` })),
    },
  ]

  const total = groups.reduce((a, g) => a + g.rows.length, 0)

  return (
    <Panel
      title="Alertas importantes"
      description={total ? `${total} avisos activos` : undefined}
      actions={
        <Link href="/alertas" className="text-xs font-medium text-terracotta underline-offset-4 hover:underline">
          Ver todas
        </Link>
      }
    >
      {total === 0 ? (
        <EmptyState>Todo en orden. No hay alertas activas.</EmptyState>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2">
          {groups.map((g, gi) => (
            <div key={g.title} className={cn('flex flex-col border-b', gi % 2 === 0 && 'md:border-r', gi >= 2 && 'md:border-b-0', gi === 3 && 'border-b-0')}>
              <h3 className="flex items-center justify-between px-5 pt-4 pb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {g.title}
                <span className="font-mono">{g.rows.length}</span>
              </h3>
              {g.rows.length === 0 ? (
                <p className="px-5 pb-4 text-sm text-muted-foreground">Sin avisos</p>
              ) : (
                <ul className="flex flex-col pb-2">
                  {g.rows.slice(0, 4).map((r) => (
                    <li key={r.product.id}>
                      <button
                        type="button"
                        onClick={() => openProduct(r.product.id)}
                        className="group flex w-full items-center gap-3 px-5 py-2 text-left text-sm hover:bg-muted"
                      >
                        <span
                          className={cn(
                            'size-2 shrink-0 rounded-full',
                            r.tone === 'destructive' && 'bg-destructive',
                            r.tone === 'warning' && 'bg-warning',
                            r.tone === 'terracotta' && 'bg-terracotta',
                          )}
                          aria-hidden="true"
                        />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate font-medium">{r.product.name}</span>
                          <span className="text-xs text-muted-foreground">{storeName(r.product.store)}</span>
                        </span>
                        <span className="shrink-0 font-mono text-xs">{r.detail}</span>
                        <ChevronRight className="size-4 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                  {g.rows.length > 4 && (
                    <li className="px-5 py-1.5 text-xs text-muted-foreground">
                      y {g.rows.length - 4} más
                    </li>
                  )}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </Panel>
  )
}
