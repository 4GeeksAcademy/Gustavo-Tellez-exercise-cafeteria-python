'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { NAV_ITEMS } from './nav-items'
import { useInventory } from '@/lib/inventory/store'
import { filterByStore, stockStatus } from '@/lib/inventory/logic'

export function KfesLogo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex size-9 items-center justify-center rounded-lg bg-sidebar-primary font-mono text-sm font-bold tracking-tight text-sidebar-primary-foreground">
        K
      </div>
      <div className="flex flex-col leading-tight">
        <span className="text-base font-semibold tracking-[0.18em] text-sidebar-accent-foreground">KFES</span>
        <span className="text-xs text-sidebar-foreground/70">Inventario</span>
      </div>
    </div>
  )
}

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  const { state, store, source } = useInventory()
  const pedir = filterByStore(state.products, store).filter((p) => stockStatus(p) === 'PEDIR').length

  return (
    <div className="flex h-full flex-col gap-8 bg-sidebar px-4 py-6 text-sidebar-foreground">
      <div className="px-2">
        <KfesLogo />
      </div>
      <nav aria-label="Navegación principal" className="flex flex-1 flex-col gap-1">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                active && 'bg-sidebar-accent font-medium text-sidebar-accent-foreground',
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              <span className="flex-1">{label}</span>
              {href === '/alertas' && pedir > 0 && (
                <span className="rounded-full bg-sidebar-primary px-2 py-0.5 font-mono text-xs text-sidebar-primary-foreground">
                  {pedir}
                </span>
              )}
            </Link>
          )
        })}
      </nav>
      {source === 'demo' && (
        <p className="rounded-md border border-sidebar-border px-3 py-2.5 text-xs leading-relaxed text-sidebar-foreground/80">
          Modo demostración: datos de ejemplo, no conectados al inventario real.
        </p>
      )}
    </div>
  )
}
