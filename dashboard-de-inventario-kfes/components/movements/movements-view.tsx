'use client'

import { useMemo, useState } from 'react'
import { Input } from '@/components/ui/input'
import { useInventory } from '@/lib/inventory/store'
import { storeName, toDateKey } from '@/lib/inventory/logic'
import type { MovementType } from '@/lib/inventory/types'
import { formatDateTime, formatNumber } from '@/lib/format'
import { EmptyState, Panel } from '../shared'
import { MovementIcon, MOVEMENT_LABELS } from '../movement-icon'
import { NativeSelect } from '../native-select'

export function MovementsView({ onlyType }: { onlyType?: MovementType }) {
  const { state, store } = useInventory()
  const [type, setType] = useState<MovementType | 'all'>(onlyType ?? 'all')
  const [query, setQuery] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.movements.filter((m) => {
      if (store !== 'all' && m.store !== store && m.toStore !== store) return false
      if (type !== 'all' && m.type !== type) return false
      if (q && !m.productName.toLowerCase().includes(q) && !m.sku.toLowerCase().includes(q)) return false
      const day = toDateKey(new Date(m.date))
      if (from && day < from) return false
      if (to && day > to) return false
      return true
    })
  }, [state.movements, store, type, query, from, to])

  return (
    <Panel>
      {!onlyType && (
        <div className="grid grid-cols-2 gap-2 border-b px-4 py-3 md:grid-cols-[1fr_11rem_10rem_10rem]">
          <div className="col-span-2 flex flex-col gap-1 md:col-span-1">
            <label htmlFor="mv-q" className="text-xs text-muted-foreground">Producto</label>
            <Input id="mv-q" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nombre o SKU" className="h-9" />
          </div>
          <div className="col-span-2 flex flex-col gap-1 md:col-span-1">
            <label htmlFor="mv-type" className="text-xs text-muted-foreground">Tipo</label>
            <NativeSelect id="mv-type" value={type} onChange={(e) => setType(e.target.value as MovementType | 'all')}>
              <option value="all">Todos los tipos</option>
              {(Object.keys(MOVEMENT_LABELS) as MovementType[]).map((t) => (
                <option key={t} value={t}>{MOVEMENT_LABELS[t]}</option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="mv-from" className="text-xs text-muted-foreground">Desde</label>
            <Input id="mv-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9" />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="mv-to" className="text-xs text-muted-foreground">Hasta</label>
            <Input id="mv-to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="h-9" />
          </div>
        </div>
      )}
      {rows.length === 0 ? (
        <EmptyState>No hay movimientos con estos filtros.</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2.5 pl-5 font-medium">Fecha</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Tipo</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Producto</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Tienda</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Cantidad</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Usuario</th>
                <th scope="col" className="px-3 py-2.5 pr-5 font-medium">Observaciones</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((m) => (
                <tr key={m.id}>
                  <td className="px-3 py-2.5 pl-5 whitespace-nowrap text-muted-foreground">{formatDateTime(m.date)}</td>
                  <td className="px-3 py-2.5">
                    <span className="flex items-center gap-2 whitespace-nowrap">
                      <MovementIcon type={m.type} />
                      {MOVEMENT_LABELS[m.type]}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="flex flex-col">
                      <span className="font-medium">{m.productName}</span>
                      <span className="font-mono text-xs text-muted-foreground">{m.sku}</span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground">
                    {m.toStore ? `${storeName(m.store)} → ${storeName(m.toStore)}` : storeName(m.store)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono whitespace-nowrap">
                    {m.type === 'salida' || m.type === 'merma' ? '−' : m.type === 'entrada' ? '+' : ''}
                    {formatNumber(m.quantity)} {m.unit}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{m.user}</td>
                  <td className="max-w-56 truncate px-3 py-2.5 pr-5 text-muted-foreground" title={m.notes || undefined}>{m.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  )
}
