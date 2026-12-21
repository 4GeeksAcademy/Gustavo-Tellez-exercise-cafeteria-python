'use client'

import Link from 'next/link'
import { useInventory } from '@/lib/inventory/store'
import { storeName } from '@/lib/inventory/logic'
import { formatDateTime, formatNumber } from '@/lib/format'
import { EmptyState, Panel } from '../shared'
import { MovementIcon, MOVEMENT_LABELS } from '../movement-icon'

export function RecentMovements() {
  const { state, store } = useInventory()
  const rows = state.movements.filter((m) => store === 'all' || m.store === store || m.toStore === store).slice(0, 5)

  return (
    <Panel
      title="Últimos movimientos"
      actions={
        <Link href="/movimientos" className="text-xs font-medium text-terracotta underline-offset-4 hover:underline">
          Historial
        </Link>
      }
    >
      {rows.length === 0 ? (
        <EmptyState>Aún no hay movimientos.</EmptyState>
      ) : (
        <ul className="flex flex-col divide-y">
          {rows.map((m) => (
            <li key={m.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
              <MovementIcon type={m.type} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{m.productName}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {MOVEMENT_LABELS[m.type]} · {m.toStore ? `${storeName(m.store)} → ${storeName(m.toStore)}` : storeName(m.store)} · {formatDateTime(m.date)}
                </span>
              </span>
              <span className="shrink-0 font-mono text-xs">
                {formatNumber(m.quantity)} {m.unit}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
