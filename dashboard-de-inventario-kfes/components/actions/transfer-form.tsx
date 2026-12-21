'use client'

import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useInventory } from '@/lib/inventory/store'
import { currentStock, round, storeName } from '@/lib/inventory/logic'
import { STORES, type StoreId } from '@/lib/inventory/types'
import { formatNumber } from '@/lib/format'
import { NativeSelect } from '../native-select'
import { ProductPicker } from './product-picker'
import { Field, FormError, StepFooter, SummaryList, parseQuantity, useOperation } from './form-parts'

const other = (s: StoreId): StoreId => (s === 'espana' ? 'ramon' : 'espana')

export function TransferForm({ initialProductId, onDone }: { initialProductId?: string; onDone: () => void }) {
  const { state, store: storeFilter } = useInventory()
  const initial = state.products.find((p) => p.id === initialProductId)
  const [from, setFrom] = useState<StoreId>(initial?.store ?? (storeFilter === 'all' ? 'espana' : storeFilter))
  const [productId, setProductId] = useState<string | null>(initial?.id ?? null)
  const [qty, setQty] = useState('')
  const [notes, setNotes] = useState('')
  const [step, setStep] = useState<'form' | 'confirm'>('form')
  const { execute, pending, error, setError } = useOperation()
  const to = other(from)

  const originProducts = state.products.filter((p) => p.store === from)
  const product = originProducts.find((p) => p.id === productId) ?? null
  const destination = product ? state.products.find((p) => p.sku === product.sku && p.store === to) : undefined
  const quantity = parseQuantity(qty)
  const originStock = product ? currentStock(product) : 0
  const destStock = destination ? currentStock(destination) : 0

  function reset() {
    setQty('')
    setNotes('')
    setProductId(null)
    setStep('form')
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!product) return setError('Selecciona un producto.')
    if (!Number.isFinite(quantity) || quantity <= 0) return setError('Introduce una cantidad mayor que cero.')
    if (quantity > originStock) return setError(`Stock insuficiente en origen (${formatNumber(originStock)} ${product.unit}).`)
    if (step === 'form') {
      setError(null)
      return setStep('confirm')
    }
    const ok = await execute(
      'transfer',
      { sku: product.sku, from, to, quantity, notes: notes.trim().slice(0, 300) },
      `Transferidos ${formatNumber(quantity)} ${product.unit} de ${product.name} a ${storeName(to)}`,
    )
    if (ok) {
      reset()
      onDone()
    }
  }

  if (step === 'confirm' && product) {
    return (
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="flex items-center justify-center gap-3 rounded-lg bg-muted px-3 py-3 text-sm font-medium">
          <span>{storeName(from)}</span>
          <ArrowRight className="size-4 text-terracotta" aria-label="hacia" />
          <span>{storeName(to)}</span>
        </div>
        <SummaryList
          rows={[
            ['Producto', product.name],
            ['Cantidad', `${formatNumber(quantity)} ${product.unit}`],
            ['Origen', storeName(from)],
            ['Destino', storeName(to)],
            ['Stock restante en origen', `${formatNumber(round(originStock - quantity))} ${product.unit}`],
            ['Stock resultante en destino', `${formatNumber(round(destStock + quantity))} ${product.unit}`],
          ]}
        />
        {!destination && <p className="text-xs text-muted-foreground">El producto no existe en destino: se dará de alta automáticamente con los mismos umbrales.</p>}
        <p className="text-xs text-muted-foreground">La transferencia no se contabiliza como venta ni como merma.</p>
        <FormError message={error} />
        <StepFooter step="confirm" pending={pending} onBack={() => setStep('form')} onCancel={() => { reset(); onDone() }} confirmLabel="Confirmar transferencia" />
      </form>
    )
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
        <Field label="Tienda de origen" htmlFor="tr-from">
          <NativeSelect
            id="tr-from"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value as StoreId)
              setProductId(null)
            }}
          >
            {STORES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <ArrowRight className="mx-auto mb-2.5 hidden size-4 text-muted-foreground sm:block" aria-hidden="true" />
        <Field label="Tienda de destino" htmlFor="tr-to">
          <NativeSelect id="tr-to" value={to} onChange={(e) => setFrom(other(e.target.value as StoreId))}>
            {STORES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      <ProductPicker products={originProducts} value={productId} onChange={setProductId} />

      <Field
        label="Cantidad"
        htmlFor="tr-qty"
        hint={product ? `Disponible en origen: ${formatNumber(originStock)} ${product.unit} · En destino: ${formatNumber(destStock)} ${product.unit}` : undefined}
      >
        <Input id="tr-qty" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" className="h-9 font-mono" />
      </Field>

      <Field label="Observaciones (opcional)" htmlFor="tr-notes">
        <Textarea id="tr-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} rows={2} />
      </Field>

      <FormError message={error} />
      <StepFooter step="form" pending={pending} onBack={() => setStep('form')} onCancel={() => { reset(); onDone() }} confirmLabel="Confirmar" reviewLabel="Revisar transferencia" />
    </form>
  )
}
