'use client'

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useInventory, type ActionKind } from '@/lib/inventory/store'
import { StockMovementForm } from './stock-movement-form'
import { TransferForm } from './transfer-form'
import { NewProductForm } from './new-product-form'

const COPY: Record<ActionKind, { title: string; description: string }> = {
  entrada: { title: 'Registrar entrada', description: 'Añade la mercancía recibida al stock de la tienda.' },
  salida: { title: 'Registrar salida', description: 'Descuenta ventas, consumo o mermas del stock.' },
  transferencia: { title: 'Transferir stock', description: 'Traslada mercancía entre Plaza España y Plaza Ramón y Cajal.' },
  producto: { title: 'Añadir producto', description: 'Da de alta un producto nuevo en una de las tiendas.' },
}

export function ActionDialogs() {
  const { action, openAction } = useInventory()
  const close = () => openAction(null)
  const copy = action ? COPY[action.kind] : null

  return (
    <Dialog open={!!action} onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        {action && copy && (
          <>
            <DialogHeader>
              <DialogTitle>{copy.title}</DialogTitle>
              <DialogDescription>{copy.description}</DialogDescription>
            </DialogHeader>
            {(action.kind === 'entrada' || action.kind === 'salida') && (
              <StockMovementForm key={`${action.kind}-${action.productId}`} mode={action.kind} initialProductId={action.productId} onDone={close} />
            )}
            {action.kind === 'transferencia' && <TransferForm initialProductId={action.productId} onDone={close} />}
            {action.kind === 'producto' && <NewProductForm onDone={close} />}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
