import type {
  EntryInput,
  ExitInput,
  InventoryState,
  Movement,
  NewProductInput,
  Priority,
  Product,
  StockStatus,
  StoreFilter,
  StoreId,
  TransferInput,
} from './types'
import { STORES, UNITS } from './types'

export function round(value: number) {
  return Math.round(value * 1000) / 1000
}

export function currentStock(p: Product) {
  return round(
    p.stockInicial + p.entradas - p.salidas - p.mermas + p.transferenciasEntrada - p.transferenciasSalida,
  )
}

export function stockStatus(p: Product): StockStatus {
  const stock = currentStock(p)
  if (stock <= p.min) return 'PEDIR'
  if (stock > p.max) return 'EXCESO'
  return 'OK'
}

export function priority(p: Product): Priority | null {
  const stock = currentStock(p)
  if (stock === 0) return 'critica'
  if (stock < p.min) return 'alta'
  if (stock === p.min) return 'atencion'
  return null
}

export function recommendedOrder(p: Product) {
  return Math.max(0, round(p.max - currentStock(p)))
}

export function excess(p: Product) {
  return Math.max(0, round(currentStock(p) - p.max))
}

export function stockValue(p: Product) {
  return currentStock(p) * p.cost
}

export function toDateKey(date: Date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(date: Date, days: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function daysUntil(dateKey: string, today = new Date()) {
  const [y, m, d] = dateKey.split('-').map(Number)
  const target = new Date(y, m - 1, d)
  const base = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((target.getTime() - base.getTime()) / 86_400_000)
}

export const EXPIRY_WINDOW_DAYS = 30

export function isExpiringSoon(p: Product, windowDays = EXPIRY_WINDOW_DAYS) {
  if (!p.expiry || currentStock(p) <= 0) return false
  return daysUntil(p.expiry) <= windowDays
}

export function filterByStore<T extends { store: StoreId }>(items: T[], store: StoreFilter) {
  return store === 'all' ? items : items.filter((i) => i.store === store)
}

export function storeName(id: StoreId) {
  return STORES.find((s) => s.id === id)?.name ?? id
}

export function summarize(products: Product[]) {
  return {
    total: products.length,
    ok: products.filter((p) => stockStatus(p) === 'OK').length,
    pedir: products.filter((p) => stockStatus(p) === 'PEDIR').length,
    exceso: products.filter((p) => stockStatus(p) === 'EXCESO').length,
    sinStock: products.filter((p) => currentStock(p) <= 0).length,
    valor: products.reduce((acc, p) => acc + stockValue(p), 0),
    caducidades: products.filter((p) => isExpiringSoon(p)).length,
  }
}

function makeId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function assertPositive(quantity: number) {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error('La cantidad debe ser un número mayor que cero.')
  }
}

function findProduct(state: InventoryState, id: string) {
  const product = state.products.find((p) => p.id === id)
  if (!product) throw new Error('El producto seleccionado no existe.')
  return product
}

function movementFor(p: Product, partial: Pick<Movement, 'type' | 'quantity' | 'notes' | 'user'> & Partial<Movement>): Movement {
  return {
    id: makeId('mov'),
    date: new Date().toISOString(),
    productId: p.id,
    sku: p.sku,
    productName: p.name,
    store: p.store,
    unit: p.unit,
    ...partial,
  }
}

function commit(state: InventoryState, products: Product[], movements: Movement[]): InventoryState {
  return { products, movements: [...movements, ...state.movements], updatedAt: new Date().toISOString() }
}

export function applyEntry(state: InventoryState, input: EntryInput, user: string): InventoryState {
  assertPositive(input.quantity)
  const product = findProduct(state, input.productId)
  const updated = { ...product, entradas: round(product.entradas + input.quantity) }
  return commit(
    state,
    state.products.map((p) => (p.id === product.id ? updated : p)),
    [movementFor(product, { type: 'entrada', quantity: input.quantity, notes: input.notes, user })],
  )
}

export function applyExit(state: InventoryState, input: ExitInput, user: string): InventoryState {
  assertPositive(input.quantity)
  const product = findProduct(state, input.productId)
  const available = currentStock(product)
  if (input.quantity > available) {
    throw new Error(`No hay suficiente stock. Disponible: ${available} ${product.unit}.`)
  }
  const updated =
    input.kind === 'salida'
      ? { ...product, salidas: round(product.salidas + input.quantity) }
      : { ...product, mermas: round(product.mermas + input.quantity) }
  return commit(
    state,
    state.products.map((p) => (p.id === product.id ? updated : p)),
    [movementFor(product, { type: input.kind, quantity: input.quantity, notes: input.notes, user })],
  )
}

export function applyTransfer(state: InventoryState, input: TransferInput, user: string): InventoryState {
  assertPositive(input.quantity)
  if (input.from === input.to) throw new Error('La tienda de origen y destino deben ser distintas.')
  const origin = state.products.find((p) => p.sku === input.sku && p.store === input.from)
  if (!origin) throw new Error('El producto no existe en la tienda de origen.')
  const available = currentStock(origin)
  if (input.quantity > available) {
    throw new Error(`Stock insuficiente en origen. Disponible: ${available} ${origin.unit}.`)
  }

  let products = state.products
  let destination = products.find((p) => p.sku === input.sku && p.store === input.to)
  if (!destination) {
    destination = {
      ...origin,
      id: `${origin.sku}@${input.to}`,
      store: input.to,
      stockInicial: 0,
      entradas: 0,
      salidas: 0,
      mermas: 0,
      transferenciasEntrada: 0,
      transferenciasSalida: 0,
    }
    products = [...products, destination]
  }

  const destId = destination.id
  products = products.map((p) => {
    if (p.id === origin.id) return { ...p, transferenciasSalida: round(p.transferenciasSalida + input.quantity) }
    if (p.id === destId) return { ...p, transferenciasEntrada: round(p.transferenciasEntrada + input.quantity) }
    return p
  })

  return commit(state, products, [
    movementFor(origin, { type: 'transferencia', quantity: input.quantity, notes: input.notes, user, toStore: input.to }),
  ])
}

export function validateNewProduct(state: InventoryState, input: NewProductInput): string | null {
  if (!/^[A-Z0-9-]{3,20}$/.test(input.sku)) return 'El SKU debe tener entre 3 y 20 caracteres (letras, números o guiones).'
  if (input.name.trim().length < 2 || input.name.length > 80) return 'Introduce un nombre de producto válido.'
  if (!STORES.some((s) => s.id === input.store)) return 'Selecciona una tienda válida.'
  if (!UNITS.includes(input.unit)) return 'Selecciona una unidad válida.'
  for (const [label, value] of [
    ['stock inicial', input.stockInicial],
    ['stock mínimo', input.min],
    ['stock máximo', input.max],
    ['coste unitario', input.cost],
  ] as const) {
    if (!Number.isFinite(value) || value < 0) return `El ${label} debe ser un número igual o mayor que cero.`
  }
  if (input.max <= input.min) return 'El stock máximo debe ser mayor que el mínimo.'
  if (input.expiry && !/^\d{4}-\d{2}-\d{2}$/.test(input.expiry)) return 'La fecha de caducidad no es válida.'
  if (state.products.some((p) => p.sku === input.sku && p.store === input.store)) {
    return 'Ya existe un producto con ese SKU en esta tienda.'
  }
  return null
}

export function applyNewProduct(state: InventoryState, input: NewProductInput, user: string): InventoryState {
  const error = validateNewProduct(state, input)
  if (error) throw new Error(error)
  const product: Product = {
    id: `${input.sku}@${input.store}`,
    sku: input.sku,
    name: input.name.trim(),
    store: input.store,
    unit: input.unit,
    stockInicial: input.stockInicial,
    entradas: 0,
    salidas: 0,
    mermas: 0,
    transferenciasEntrada: 0,
    transferenciasSalida: 0,
    min: input.min,
    max: input.max,
    cost: input.cost,
    expiry: input.expiry,
  }
  return commit(state, [...state.products, product], [
    movementFor(product, { type: 'alta', quantity: input.stockInicial, notes: 'Alta de producto', user }),
  ])
}
