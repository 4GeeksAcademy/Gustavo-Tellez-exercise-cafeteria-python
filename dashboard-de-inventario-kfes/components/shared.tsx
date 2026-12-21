import { cn } from '@/lib/utils'
import type { Priority, StockStatus } from '@/lib/inventory/types'

const STATUS_STYLES: Record<StockStatus, { dot: string; chip: string; label: string }> = {
  OK: { dot: 'bg-success', chip: 'bg-success-soft text-success', label: 'OK' },
  PEDIR: { dot: 'bg-destructive', chip: 'bg-destructive-soft text-destructive', label: 'PEDIR' },
  EXCESO: { dot: 'bg-warning', chip: 'bg-warning-soft text-warning', label: 'EXCESO' },
}

export function StatusBadge({ status }: { status: StockStatus }) {
  const s = STATUS_STYLES[status]
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold tracking-wide', s.chip)}>
      <span className={cn('size-1.5 rounded-full', s.dot)} aria-hidden="true" />
      {s.label}
    </span>
  )
}

const PRIORITY_STYLES: Record<Priority, { chip: string; label: string }> = {
  critica: { chip: 'bg-destructive text-primary-foreground', label: 'Crítica' },
  alta: { chip: 'bg-destructive-soft text-destructive', label: 'Alta' },
  atencion: { chip: 'bg-warning-soft text-warning', label: 'Atención' },
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const p = PRIORITY_STYLES[priority]
  return <span className={cn('inline-flex rounded px-2 py-0.5 text-xs font-semibold', p.chip)}>{p.label}</span>
}

export function Panel({
  title,
  description,
  actions,
  children,
  className,
}: {
  title?: string
  description?: string
  actions?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn('flex flex-col rounded-xl border bg-card', className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div className="flex flex-col gap-0.5">
            {title && <h2 className="text-sm font-semibold">{title}</h2>}
            {description && <p className="text-xs text-muted-foreground">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  )
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="px-5 py-10 text-center text-sm text-muted-foreground">{children}</p>
}

export function DemoNotice() {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-dashed border-terracotta/50 bg-accent/60 px-4 py-2.5 text-xs leading-relaxed text-accent-foreground">
      <span className="font-semibold">Datos de demostración.</span>
      <span>Las cifras son de ejemplo y los cambios se pierden al recargar la página. No reflejan el inventario real.</span>
    </div>
  )
}
