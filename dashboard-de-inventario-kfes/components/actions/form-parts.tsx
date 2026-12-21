'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { AlertCircle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useInventory } from '@/lib/inventory/store'
import type { InventoryRepository } from '@/lib/inventory/store'

type Op = 'registerEntry' | 'registerExit' | 'transfer' | 'createProduct'

export function useOperation() {
  const { run } = useInventory()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function execute<K extends Op>(op: K, input: Parameters<InventoryRepository[K]>[1], successMessage: string) {
    setPending(true)
    setError(null)
    try {
      await run(op, input)
      toast.success(successMessage)
      return true
    } catch (e) {
      const message = e instanceof Error ? e.message : 'No se pudo completar la operación.'
      setError(message)
      toast.error('Operación no realizada', { description: message })
      return false
    } finally {
      setPending(false)
    }
  }

  return { execute, pending, error, setError }
}

export function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="flex items-start gap-2 rounded-md bg-destructive-soft px-3 py-2 text-sm text-destructive">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {message}
    </p>
  )
}

export function SummaryList({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="flex flex-col divide-y rounded-lg border">
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-center justify-between gap-4 px-3 py-2 text-sm">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="text-right font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export function StepFooter({
  step,
  pending,
  onBack,
  onCancel,
  confirmLabel,
  reviewLabel = 'Revisar',
}: {
  step: 'form' | 'confirm'
  pending: boolean
  onBack: () => void
  onCancel: () => void
  confirmLabel: string
  reviewLabel?: string
}) {
  return (
    <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
      {step === 'form' ? (
        <>
          <Button type="button" variant="outline" size="lg" onClick={onCancel}>
            Cancelar
          </Button>
          <Button type="submit" size="lg" className="px-4">
            {reviewLabel}
          </Button>
        </>
      ) : (
        <>
          <Button type="button" variant="outline" size="lg" onClick={onBack} disabled={pending}>
            Volver
          </Button>
          <Button type="submit" size="lg" className="px-4" disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {pending ? 'Procesando…' : confirmLabel}
          </Button>
        </>
      )}
    </div>
  )
}

export function parseQuantity(raw: string) {
  const n = Number(raw.replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}
