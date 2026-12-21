import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, PackagePlus, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MovementType } from '@/lib/inventory/types'

export const MOVEMENT_LABELS: Record<MovementType, string> = {
  entrada: 'Entrada',
  salida: 'Venta / consumo',
  merma: 'Merma',
  transferencia: 'Transferencia',
  alta: 'Alta de producto',
}

const CONFIG = {
  entrada: { Icon: ArrowDownToLine, cls: 'bg-success-soft text-success' },
  salida: { Icon: ArrowUpFromLine, cls: 'bg-secondary text-primary' },
  merma: { Icon: Trash2, cls: 'bg-destructive-soft text-destructive' },
  transferencia: { Icon: ArrowLeftRight, cls: 'bg-accent text-accent-foreground' },
  alta: { Icon: PackagePlus, cls: 'bg-muted text-muted-foreground' },
} satisfies Record<MovementType, { Icon: typeof ArrowDownToLine; cls: string }>

export function MovementIcon({ type }: { type: MovementType }) {
  const { Icon, cls } = CONFIG[type]
  return (
    <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-md', cls)} aria-hidden="true">
      <Icon className="size-3.5" />
    </span>
  )
}
