'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Bell, Menu } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useInventory } from '@/lib/inventory/store'
import { STORES, type StoreFilter } from '@/lib/inventory/types'
import { filterByStore, isExpiringSoon, stockStatus } from '@/lib/inventory/logic'
import { formatTime } from '@/lib/format'
import { titleFor } from './nav-items'
import { NativeSelect } from './native-select'

export function TopHeader({ onMenu }: { onMenu: () => void }) {
  const pathname = usePathname()
  const { state, store, setStore, source } = useInventory()
  const scoped = filterByStore(state.products, store)
  const alerts = scoped.filter((p) => stockStatus(p) !== 'OK' || isExpiringSoon(p, 7)).length

  return (
    <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3 md:px-8">
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenu} aria-label="Abrir menú">
          <Menu className="size-5" />
        </Button>
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="truncate text-lg font-semibold tracking-tight md:text-xl">{titleFor(pathname)}</h1>
          <p className="text-xs text-muted-foreground">
            Última actualización · {formatTime(state.updatedAt)}
            {source === 'demo' && <span className="ml-2 rounded bg-accent px-1.5 py-0.5 font-medium text-accent-foreground">Demo</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="store-filter" className="sr-only">
            Tienda
          </label>
          <NativeSelect
            id="store-filter"
            value={store}
            onChange={(e) => setStore(e.target.value as StoreFilter)}
            className="w-44 bg-card md:w-56"
          >
            <option value="all">Todas las tiendas</option>
            {STORES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </NativeSelect>
          <Link
            href="/alertas"
            className="relative flex size-9 items-center justify-center rounded-md border bg-card transition-colors hover:bg-muted"
            aria-label={`Notificaciones: ${alerts} alertas activas`}
          >
            <Bell className="size-4" aria-hidden="true" />
            {alerts > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 font-mono text-[11px] font-semibold text-primary-foreground">
                {alerts}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  )
}
