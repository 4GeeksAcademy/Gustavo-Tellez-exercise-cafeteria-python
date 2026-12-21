'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { useInventory } from '@/lib/inventory/store'
import { validateNewProduct } from '@/lib/inventory/logic'
import { STORES, UNITS, type NewProductInput, type StoreId, type Unit } from '@/lib/inventory/types'
import { NativeSelect } from '../native-select'
import { Field, FormError, StepFooter, parseQuantity, useOperation } from './form-parts'

export function NewProductForm({ onDone }: { onDone: (id?: string) => void }) {
  const { state, store: storeFilter, openProduct } = useInventory()
  const [form, setForm] = useState({
    sku: '',
    name: '',
    store: (storeFilter === 'all' ? 'espana' : storeFilter) as StoreId,
    unit: 'ud' as Unit,
    stockInicial: '',
    min: '',
    max: '',
    cost: '',
    expiry: '',
  })
  const { execute, pending, error, setError } = useOperation()
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const input: NewProductInput = {
      sku: form.sku.trim().toUpperCase(),
      name: form.name.trim(),
      store: form.store,
      unit: form.unit,
      stockInicial: parseQuantity(form.stockInicial || '0'),
      min: parseQuantity(form.min),
      max: parseQuantity(form.max),
      cost: parseQuantity(form.cost),
      expiry: form.expiry || null,
    }
    const problem = validateNewProduct(state, input)
    if (problem) return setError(problem)
    const ok = await execute('createProduct', input, `Producto ${input.name} añadido al inventario`)
    if (ok) {
      onDone()
      openProduct(`${input.sku}@${input.store}`)
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <div className="grid grid-cols-2 gap-3">
        <Field label="SKU" htmlFor="np-sku">
          <Input id="np-sku" value={form.sku} onChange={set('sku')} placeholder="CAF-003" className="h-9 font-mono uppercase" maxLength={20} />
        </Field>
        <Field label="Tienda" htmlFor="np-store">
          <NativeSelect id="np-store" value={form.store} onChange={set('store')}>
            {STORES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <Field label="Nombre" htmlFor="np-name">
        <Input id="np-name" value={form.name} onChange={set('name')} placeholder="Café colombiano" className="h-9" maxLength={80} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Unidad de medida" htmlFor="np-unit">
          <NativeSelect id="np-unit" value={form.unit} onChange={set('unit')}>
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Stock inicial" htmlFor="np-stock">
          <Input id="np-stock" inputMode="decimal" value={form.stockInicial} onChange={set('stockInicial')} placeholder="0" className="h-9 font-mono" />
        </Field>
        <Field label="Stock mínimo" htmlFor="np-min">
          <Input id="np-min" inputMode="decimal" value={form.min} onChange={set('min')} placeholder="0" className="h-9 font-mono" />
        </Field>
        <Field label="Stock máximo" htmlFor="np-max">
          <Input id="np-max" inputMode="decimal" value={form.max} onChange={set('max')} placeholder="0" className="h-9 font-mono" />
        </Field>
        <Field label="Coste unitario (€)" htmlFor="np-cost">
          <Input id="np-cost" inputMode="decimal" value={form.cost} onChange={set('cost')} placeholder="0,00" className="h-9 font-mono" />
        </Field>
        <Field label="Caducidad (opcional)" htmlFor="np-exp">
          <Input id="np-exp" type="date" value={form.expiry} onChange={set('expiry')} className="h-9" />
        </Field>
      </div>
      <FormError message={error} />
      <StepFooter step="confirm" pending={pending} onBack={() => onDone()} onCancel={() => onDone()} confirmLabel="Guardar producto" />
    </form>
  )
}
