'use client'

import { PackagePlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useInventory } from '@/lib/inventory/store'
import { STORES } from '@/lib/inventory/types'
import { currentStock, stockStatus } from '@/lib/inventory/logic'
import { formatEuro, formatNumber } from '@/lib/format'
import { Panel, StatusBadge } from '../shared'

export function CatalogView() {
  const { state, openProduct, openAction } = useInventory()
  const bySku = new Map<string, typeof state.products>()
  for (const p of state.products) bySku.set(p.sku, [...(bySku.get(p.sku) ?? []), p])
  const rows = [...bySku.entries()].sort((a, b) => a[1][0].name.localeCompare(b[1][0].name, 'es'))

  return (
    <Panel
      title="Catálogo de productos"
      description={`${rows.length} referencias · ${state.products.length} fichas entre ambas tiendas`}
      actions={
        <Button size="lg" className="px-4" onClick={() => openAction({ kind: 'producto' })}>
          <PackagePlus className="size-4" aria-hidden="true" /> Añadir producto
        </Button>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2.5 pl-5 font-medium">SKU</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Producto</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Coste ud.</th>
              {STORES.map((s) => (
                <th key={s.id} scope="col" className="px-3 py-2.5 font-medium">{s.name}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map(([sku, items]) => (
              <tr key={sku}>
                <td className="px-3 py-2.5 pl-5 font-mono text-xs text-muted-foreground">{sku}</td>
                <td className="px-3 py-2.5 font-medium">{items[0].name}</td>
                <td className="px-3 py-2.5 font-mono">{formatEuro(items[0].cost)}</td>
                {STORES.map((s) => {
                  const p = items.find((i) => i.store === s.id)
                  return (
                    <td key={s.id} className="px-3 py-2.5">
                      {p ? (
                        <button type="button" onClick={() => openProduct(p.id)} className="flex items-center gap-2 rounded px-1 py-0.5 hover:bg-muted">
                          <span className="font-mono">{formatNumber(currentStock(p))} {p.unit}</span>
                          <StatusBadge status={stockStatus(p)} />
                        </button>
                      ) : (
                        <span className="text-xs text-muted-foreground">No disponible</span>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}
