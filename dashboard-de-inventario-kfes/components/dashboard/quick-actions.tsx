'use client'

import Link from 'next/link'
import { ArrowLeftRight, Bell, Minus, PackagePlus, Plus } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useInventory } from '@/lib/inventory/store'

export function QuickActions() {
  const { openAction } = useInventory()
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Acciones rápidas">
      <Button size="lg" className="px-4" onClick={() => openAction({ kind: 'entrada' })}>
        <Plus className="size-4" aria-hidden="true" /> Registrar entrada
      </Button>
      <Button size="lg" variant="outline" className="px-4" onClick={() => openAction({ kind: 'salida' })}>
        <Minus className="size-4" aria-hidden="true" /> Registrar salida
      </Button>
      <Button size="lg" variant="outline" className="px-4" onClick={() => openAction({ kind: 'transferencia' })}>
        <ArrowLeftRight className="size-4" aria-hidden="true" /> Transferir stock
      </Button>
      <Button size="lg" variant="outline" className="px-4" onClick={() => openAction({ kind: 'producto' })}>
        <PackagePlus className="size-4" aria-hidden="true" /> Nuevo producto
      </Button>
      <Link href="/alertas" className={cn(buttonVariants({ size: 'lg', variant: 'ghost' }), 'px-4 text-terracotta hover:text-terracotta')}>
        <Bell className="size-4" aria-hidden="true" /> Ver alertas
      </Link>
    </div>
  )
}
