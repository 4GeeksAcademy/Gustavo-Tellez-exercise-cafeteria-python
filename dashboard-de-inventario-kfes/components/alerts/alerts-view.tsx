'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useInventory } from '@/lib/inventory/store'
import { currentStock, daysUntil, excess, filterByStore, priority, recommendedOrder, stockStatus, storeName } from '@/lib/inventory/logic'
import type { Priority } from '@/lib/inventory/types'
import { formatDateKey, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import { EmptyState, Panel, PriorityBadge } from '../shared'

const PRIORITY_ORDER: Record<Priority, number> = { critica: 0, alta: 1, atencion: 2 }
const WINDOWS = [7, 15, 30] as const

export function AlertsView() {
  const { state, store, openProduct, openAction } = useInventory()
  const [windowDays, setWindowDays] = useState<(typeof WINDOWS)[number]>(30)
  const scoped = filterByStore(state.products, store)

  const pedir = scoped
    .filter((p) => stockStatus(p) === 'PEDIR')
    .map((p) => ({ p, prio: priority(p)! }))
    .sort((a, b) => PRIORITY_ORDER[a.prio] - PRIORITY_ORDER[b.prio] || currentStock(a.p) - currentStock(b.p))

  const counts = { critica: 0, alta: 0, atencion: 0 }
  pedir.forEach((x) => counts[x.prio]++)

  const expiring = scoped
    .filter((p) => p.expiry && currentStock(p) > 0 && daysUntil(p.expiry) <= windowDays)
    .sort((a, b) => a.expiry!.localeCompare(b.expiry!))

  const exceso = scoped.filter((p) => stockStatus(p) === 'EXCESO').sort((a, b) => excess(b) - excess(a))

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-3 overflow-hidden rounded-xl border bg-card">
        {(
          [
            ['critica', 'Crítica', 'Stock a cero', 'text-destructive'],
            ['alta', 'Alta', 'Por debajo del mínimo', 'text-destructive'],
            ['atencion', 'Atención', 'Igual al mínimo', 'text-warning'],
          ] as const
        ).map(([k, label, hint, tone]) => (
          <div key={k} className="flex flex-col gap-1 border-r px-4 py-4 last:border-r-0 md:px-5">
            <span className="text-xs text-muted-foreground">{label}</span>
            <span className={cn('font-mono text-2xl font-semibold', counts[k] > 0 && tone)}>{counts[k]}</span>
            <span className="hidden text-xs text-muted-foreground sm:block">{hint}</span>
          </div>
        ))}
      </div>

      <Panel title="Productos a pedir" description="stock actual ≤ stock mínimo · ordenados por urgencia">
        {pedir.length === 0 ? (
          <EmptyState>No hay productos por debajo del mínimo.</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2.5 pl-5 font-medium">Prioridad</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Producto</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Tienda</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Stock</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Mínimo</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Pedir</th>
                  <th scope="col" className="px-3 py-2.5 pr-5"><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {pedir.map(({ p, prio }) => (
                  <tr key={p.id} className="hover:bg-muted/50">
                    <td className="px-3 py-2.5 pl-5"><PriorityBadge priority={prio} /></td>
                    <td className="px-3 py-2.5">
                      <button type="button" onClick={() => openProduct(p.id)} className="flex flex-col text-left hover:underline">
                        <span className="font-medium">{p.name}</span>
                        <span className="font-mono text-xs text-muted-foreground">{p.sku}</span>
                      </button>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground">{storeName(p.store)}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-destructive">{formatNumber(currentStock(p))} {p.unit}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-muted-foreground">{formatNumber(p.min)}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold">{formatNumber(recommendedOrder(p))} {p.unit}</td>
                    <td className="px-3 py-2.5 pr-5 text-right">
                      <Button size="sm" variant="outline" onClick={() => openAction({ kind: 'entrada', productId: p.id })}>
                        <Plus className="size-3.5" aria-hidden="true" /> Entrada
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel
          title="Caducidades"
          description={`Productos con existencias que caducan en ${windowDays} días o menos`}
          actions={
            <div className="flex rounded-md border p-0.5" role="group" aria-label="Ventana de caducidad">
              {WINDOWS.map((w) => (
                <button
                  key={w}
                  type="button"
                  aria-pressed={windowDays === w}
                  onClick={() => setWindowDays(w)}
                  className={cn('rounded px-2.5 py-1 text-xs font-medium', windowDays === w ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
                >
                  {w} días
                </button>
              ))}
            </div>
          }
        >
          {expiring.length === 0 ? (
            <EmptyState>Nada caduca en los próximos {windowDays} días.</EmptyState>
          ) : (
            <ul className="flex flex-col divide-y">
              {expiring.map((p) => {
                const d = daysUntil(p.expiry!)
                return (
                  <li key={p.id}>
                    <button type="button" onClick={() => openProduct(p.id)} className="flex w-full items-center gap-3 px-5 py-2.5 text-left text-sm hover:bg-muted">
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-medium">{p.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {storeName(p.store)} · {formatNumber(currentStock(p))} {p.unit}
                        </span>
                      </span>
                      <span className="flex flex-col items-end">
                        <span className="text-xs">{formatDateKey(p.expiry)}</span>
                        <span className={cn('text-xs font-semibold', d <= 7 ? 'text-destructive' : d <= 15 ? 'text-warning' : 'text-muted-foreground')}>
                          {d < 0 ? 'Caducado' : d === 0 ? 'Hoy' : `${d} días`}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>

        <Panel title="Exceso de stock" description="Productos por encima del stock máximo">
          {exceso.length === 0 ? (
            <EmptyState>Ningún producto supera su máximo.</EmptyState>
          ) : (
            <ul className="flex flex-col divide-y">
              {exceso.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => openProduct(p.id)} className="flex w-full items-center gap-3 px-5 py-2.5 text-left text-sm hover:bg-muted">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-medium">{p.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {storeName(p.store)} · {formatNumber(currentStock(p))} / máx {formatNumber(p.max)} {p.unit}
                      </span>
                    </span>
                    <span className="font-mono text-sm font-semibold text-warning">
                      +{formatNumber(excess(p))} {p.unit}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  )
}
