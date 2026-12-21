'use client'

import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, PackagePlus, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useInventory } from '@/lib/inventory/store'
import { currentStock, daysUntil, filterByStore, stockStatus, stockValue, storeName } from '@/lib/inventory/logic'
import type { Product, StockStatus } from '@/lib/inventory/types'
import { formatDateKey, formatEuro, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import { EmptyState, Panel, StatusBadge } from '../shared'
import { NativeSelect } from '../native-select'

type SortKey = 'name' | 'stock' | 'cost' | 'expiry'

const SORTERS: Record<SortKey, (a: Product, b: Product) => number> = {
  name: (a, b) => a.name.localeCompare(b.name, 'es'),
  stock: (a, b) => currentStock(a) - currentStock(b),
  cost: (a, b) => a.cost - b.cost,
  expiry: (a, b) => (a.expiry ?? '9999').localeCompare(b.expiry ?? '9999'),
}

export function InventoryTable() {
  const { state, store, openProduct, openAction } = useInventory()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StockStatus | 'all'>('all')
  const [sort, setSort] = useState<SortKey>('name')
  const [dir, setDir] = useState<1 | -1>(1)

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return filterByStore(state.products, store)
      .filter((p) => status === 'all' || stockStatus(p) === status)
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
      .sort((a, b) => SORTERS[sort](a, b) * dir)
  }, [state.products, store, status, query, sort, dir])

  function toggleSort(key: SortKey) {
    if (sort === key) setDir((d) => (d === 1 ? -1 : 1))
    else {
      setSort(key)
      setDir(1)
    }
  }

  const SortHeader = ({ k, children, className }: { k: SortKey; children: React.ReactNode; className?: string }) => (
    <th scope="col" aria-sort={sort === k ? (dir === 1 ? 'ascending' : 'descending') : 'none'} className={cn('px-3 py-2.5 font-medium', className)}>
      <button type="button" onClick={() => toggleSort(k)} className="inline-flex items-center gap-1 hover:text-foreground">
        {children}
        {sort === k && (dir === 1 ? <ArrowUp className="size-3" aria-hidden="true" /> : <ArrowDown className="size-3" aria-hidden="true" />)}
      </button>
    </th>
  )

  return (
    <Panel>
      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
        <div className="relative min-w-52 flex-1">
          <label htmlFor="inv-search" className="sr-only">
            Buscar por nombre o SKU
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input id="inv-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nombre o SKU" className="h-9 pl-8" />
        </div>
        <label htmlFor="inv-status" className="sr-only">
          Estado
        </label>
        <NativeSelect id="inv-status" value={status} onChange={(e) => setStatus(e.target.value as StockStatus | 'all')} className="w-44">
          <option value="all">Todos los estados</option>
          <option value="OK">OK</option>
          <option value="PEDIR">PEDIR</option>
          <option value="EXCESO">EXCESO</option>
        </NativeSelect>
        <label htmlFor="inv-sort" className="sr-only">
          Ordenar por
        </label>
        <NativeSelect id="inv-sort" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="w-40 md:hidden">
          <option value="name">Ordenar: nombre</option>
          <option value="stock">Ordenar: stock</option>
          <option value="cost">Ordenar: coste</option>
          <option value="expiry">Ordenar: caducidad</option>
        </NativeSelect>
        <Button size="lg" className="px-4" onClick={() => openAction({ kind: 'producto' })}>
          <PackagePlus className="size-4" aria-hidden="true" /> Añadir producto
        </Button>
      </div>

      {rows.length === 0 ? (
        <EmptyState>No hay productos que coincidan con los filtros.</EmptyState>
      ) : (
        <>
          <ul className="flex flex-col divide-y md:hidden">
            {rows.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => openProduct(p.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted">
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate font-medium">{p.name}</span>
                    <span className="text-xs text-muted-foreground">
                      <span className="font-mono">{p.sku}</span> · {storeName(p.store)}
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    <span className="font-mono text-sm">
                      {formatNumber(currentStock(p))} {p.unit}
                    </span>
                    <StatusBadge status={stockStatus(p)} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2.5 pl-5 font-medium">SKU</th>
                  <SortHeader k="name">Producto</SortHeader>
                  <th scope="col" className="px-3 py-2.5 font-medium">Tienda</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Ud.</th>
                  <SortHeader k="stock" className="text-right">Stock</SortHeader>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Mín</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Máx</th>
                  <SortHeader k="cost" className="text-right">Coste ud.</SortHeader>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Valor</th>
                  <SortHeader k="expiry">Caducidad</SortHeader>
                  <th scope="col" className="px-3 py-2.5 pr-5 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((p) => {
                  const st = stockStatus(p)
                  const d = p.expiry ? daysUntil(p.expiry) : null
                  return (
                    <tr key={p.id} className="cursor-pointer hover:bg-muted/60" onClick={() => openProduct(p.id)}>
                      <td className="px-3 py-2.5 pl-5 font-mono text-xs text-muted-foreground">{p.sku}</td>
                      <td className="px-3 py-2.5 font-medium">
                        <button
                          type="button"
                          className="text-left hover:underline"
                          onClick={(e) => {
                            e.stopPropagation()
                            openProduct(p.id)
                          }}
                        >
                          {p.name}
                        </button>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground">{storeName(p.store)}</td>
                      <td className="px-3 py-2.5 text-muted-foreground">{p.unit}</td>
                      <td className={cn('px-3 py-2.5 text-right font-mono font-semibold', st === 'PEDIR' && 'text-destructive', st === 'EXCESO' && 'text-warning')}>
                        {formatNumber(currentStock(p))}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-muted-foreground">{formatNumber(p.min)}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-muted-foreground">{formatNumber(p.max)}</td>
                      <td className="px-3 py-2.5 text-right font-mono">{formatEuro(p.cost)}</td>
                      <td className="px-3 py-2.5 text-right font-mono">{formatEuro(stockValue(p))}</td>
                      <td className={cn('px-3 py-2.5 whitespace-nowrap', d !== null && d <= 7 ? 'font-medium text-terracotta' : 'text-muted-foreground')}>
                        {formatDateKey(p.expiry)}
                      </td>
                      <td className="px-3 py-2.5 pr-5">
                        <StatusBadge status={st} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="border-t px-5 py-2.5 text-xs text-muted-foreground">
            {rows.length} productos · Valor {formatEuro(rows.reduce((a, p) => a + stockValue(p), 0))}
          </p>
        </>
      )}
    </Panel>
  )
}
