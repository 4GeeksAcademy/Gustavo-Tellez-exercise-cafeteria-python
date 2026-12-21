'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { useInventory } from '@/lib/inventory/store'
import { currentStock, round, stockStatus, storeName } from '@/lib/inventory/logic'
import { STORES, type Product, type StockStatus, type StoreId } from '@/lib/inventory/types'
import { formatNumber } from '@/lib/format'
import { StatusBadge } from '../shared'
import { NativeSelect } from '../native-select'
import { ProductPicker } from './product-picker'
import { Field, FormError, StepFooter, SummaryList, parseQuantity, useOperation } from './form-parts'

type Mode = 'entrada' | 'salida'

function projectedStatus(p: Product, next: number): StockStatus {
  return stockStatus({ ...p, stockInicial: next, entradas: 0, salidas: 0, mermas: 0, transferenciasEntrada: 0, transferenciasSalida: 0 })
}

export function StockMovementForm({ mode, initialProductId, onDone }: { mode: Mode; initialProductId?: string; onDone: () => void }) {
  const { state, store: storeFilter } = useInventory()
  const initialProduct = state.products.find((p) => p.id === initialProductId)
  const [store, setStore] = useState<StoreId>(initialProduct?.store ?? (storeFilter === 'all' ? 'espana' : storeFilter))
  const [productId, setProductId] = useState<string | null>(initialProduct?.id ?? null)
  const [qty, setQty] = useState('')
  const [kind, setKind] = useState<'salida' | 'merma'>('salida')
  const [notes, setNotes] = useState('')
  const [step, setStep] = useState<'form' | 'confirm'>('form')
  const { execute, pending, error, setError } = useOperation()

  const storeProducts = state.products.filter((p) => p.store === store)
  const product = storeProducts.find((p) => p.id === productId) ?? null
  const quantity = parseQuantity(qty)
  const stock = product ? currentStock(product) : 0
  const next = round(mode === 'entrada' ? stock + quantity : stock - quantity)

  function validate() {
    if (!product) return 'Selecciona un producto.'
    if (!Number.isFinite(quantity) || quantity <= 0) return 'Introduce una cantidad mayor que cero.'
    if (quantity > 100000) return 'La cantidad es demasiado alta.'
    if (mode === 'salida' && quantity > stock) return `No puedes registrar más de lo disponible (${formatNumber(stock)} ${product.unit}).`
    return null
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const problem = validate()
    if (problem) return setError(problem)
    if (step === 'form') {
      setError(null)
      return setStep('confirm')
    }
    const ok =
      mode === 'entrada'
        ? await execute('registerEntry', { productId: product!.id, quantity, notes: notes.trim().slice(0, 300) }, `Entrada registrada: ${formatNumber(quantity)} ${product!.unit} de ${product!.name}`)
        : await execute(
            'registerExit',
            { productId: product!.id, quantity, kind, notes: notes.trim().slice(0, 300) },
            `${kind === 'salida' ? 'Salida' : 'Merma'} registrada: ${formatNumber(quantity)} ${product!.unit} de ${product!.name}`,
          )
    if (ok) onDone()
  }

  if (step === 'confirm' && product) {
    return (
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">Revisa los datos antes de confirmar la operación.</p>
        <SummaryList
          rows={[
            ['Producto', product.name],
            ['Tienda', storeName(product.store)],
            ['Tipo', mode === 'entrada' ? 'Entrada de mercancía' : kind === 'salida' ? 'Venta o consumo' : 'Merma o pérdida'],
            ['Cantidad', `${formatNumber(quantity)} ${product.unit}`],
            ['Stock actual', `${formatNumber(stock)} ${product.unit}`],
            ['Stock resultante', <span key="n" className="font-mono">{`${formatNumber(next)} ${product.unit}`}</span>],
            ['Nuevo estado', <StatusBadge key="s" status={projectedStatus(product, next)} />],
          ]}
        />
        <FormError message={error} />
        <StepFooter step="confirm" pending={pending} onBack={() => setStep('form')} onCancel={onDone} confirmLabel="Confirmar" />
      </form>
    )
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <Field label="Tienda" htmlFor="mv-store">
        <NativeSelect
          id="mv-store"
          value={store}
          onChange={(e) => {
            setStore(e.target.value as StoreId)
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

      <ProductPicker products={storeProducts} value={productId} onChange={setProductId} />

      {mode === 'salida' && (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Tipo de movimiento</legend>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['salida', 'Venta o consumo'],
                ['merma', 'Merma o pérdida'],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value}
                className={cn(
                  'flex cursor-pointer items-center justify-center rounded-md border px-3 py-2 text-sm transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/30',
                  kind === value ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted',
                )}
              >
                <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} className="sr-only" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <Field
          label={mode === 'entrada' ? 'Cantidad recibida' : 'Cantidad'}
          htmlFor="mv-qty"
          hint={product ? `Disponible: ${formatNumber(stock)} ${product.unit}` : undefined}
        >
          <Input id="mv-qty" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" className="h-9 font-mono" />
        </Field>
        <Field label="Unidad" htmlFor="mv-unit">
          <Input id="mv-unit" value={product?.unit ?? '—'} readOnly className="h-9 bg-muted" />
        </Field>
      </div>

      <Field label="Observaciones (opcional)" htmlFor="mv-notes">
        <Textarea id="mv-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} rows={2} />
      </Field>

      <FormError message={error} />
      <StepFooter step="form" pending={pending} onBack={() => setStep('form')} onCancel={onDone} confirmLabel="Confirmar" />
    </form>
  )
}
