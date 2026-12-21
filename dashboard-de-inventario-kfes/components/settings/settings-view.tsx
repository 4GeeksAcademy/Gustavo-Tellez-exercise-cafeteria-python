'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useInventory } from '@/lib/inventory/store'
import { EXPIRY_WINDOW_DAYS } from '@/lib/inventory/logic'
import { Panel } from '../shared'

export function SettingsView() {
  const { user, setUser, source, resetDemo } = useInventory()
  const [name, setName] = useState(user)
  const [confirmReset, setConfirmReset] = useState(false)

  return (
    <div className="flex flex-col gap-6">
      <Panel title="Usuario" description="Nombre que se registra en cada movimiento">
        <form
          className="flex flex-wrap items-end gap-3 px-5 py-5"
          onSubmit={(e) => {
            e.preventDefault()
            const clean = name.trim().slice(0, 40)
            if (!clean) return toast.error('El nombre no puede estar vacío.')
            setUser(clean)
            toast.success('Usuario actualizado')
          }}
        >
          <div className="flex min-w-56 flex-1 flex-col gap-1.5">
            <label htmlFor="cfg-user" className="text-sm font-medium">Nombre del empleado</label>
            <Input id="cfg-user" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} className="h-9" />
          </div>
          <Button type="submit" size="lg" className="px-4">Guardar</Button>
        </form>
      </Panel>

      <Panel title="Fuente de datos">
        <div className="flex flex-col gap-3 px-5 py-5 text-sm leading-relaxed">
          <p>
            Estado: <span className="font-semibold">{source === 'demo' ? 'Datos de demostración' : 'Inventario conectado'}</span>
          </p>
          <p className="text-muted-foreground">
            Todas las operaciones pasan por un repositorio de inventario intercambiable. Para conectar el sistema real basta con implementar
            sus cuatro operaciones (entrada, salida, transferencia y alta de producto) contra la API existente; la interfaz no necesita cambios.
          </p>
          <p className="text-muted-foreground">Las alertas de caducidad del resumen usan una ventana de {EXPIRY_WINDOW_DAYS} días.</p>
          {source === 'demo' && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {confirmReset ? (
                <>
                  <span className="text-sm">¿Restaurar los datos de ejemplo? Se perderán los cambios.</span>
                  <Button
                    variant="destructive"
                    onClick={() => {
                      resetDemo()
                      setConfirmReset(false)
                      toast.success('Datos de demostración restaurados')
                    }}
                  >
                    Sí, restaurar
                  </Button>
                  <Button variant="outline" onClick={() => setConfirmReset(false)}>Cancelar</Button>
                </>
              ) : (
                <Button variant="outline" onClick={() => setConfirmReset(true)}>
                  <RotateCcw className="size-4" aria-hidden="true" /> Restaurar datos de demostración
                </Button>
              )}
            </div>
          )}
        </div>
      </Panel>
    </div>
  )
}
