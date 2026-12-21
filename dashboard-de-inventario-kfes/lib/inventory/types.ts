export type StoreId = 'espana' | 'ramon'
export type StoreFilter = StoreId | 'all'

export const STORES: { id: StoreId; name: string; fullName: string }[] = [
  { id: 'espana', name: 'Plaza España', fullName: 'KFES – Plaza España' },
  { id: 'ramon', name: 'Plaza Ramón y Cajal', fullName: 'KFES – Plaza Ramón y Cajal' },
]

export const UNITS = ['ud', 'kg', 'L', 'paq'] as const
export type Unit = (typeof UNITS)[number]

export type StockStatus = 'OK' | 'PEDIR' | 'EXCESO'
export type Priority = 'critica' | 'alta' | 'atencion'

export interface Product {
  id: string
  sku: string
  name: string
  store: StoreId
  unit: Unit
  stockInicial: number
  entradas: number
  salidas: number
  mermas: number
  transferenciasEntrada: number
  transferenciasSalida: number
  min: number
  max: number
  cost: number
  expiry: string | null
}

export type MovementType = 'entrada' | 'salida' | 'merma' | 'transferencia' | 'alta'

export interface Movement {
  id: string
  date: string
  productId: string
  sku: string
  productName: string
  store: StoreId
  toStore?: StoreId
  type: MovementType
  quantity: number
  unit: Unit
  user: string
  notes: string
}

export interface InventoryState {
  products: Product[]
  movements: Movement[]
  updatedAt: string
}

export interface EntryInput {
  productId: string
  quantity: number
  notes: string
}

export interface ExitInput {
  productId: string
  quantity: number
  kind: 'salida' | 'merma'
  notes: string
}

export interface TransferInput {
  sku: string
  from: StoreId
  to: StoreId
  quantity: number
  notes: string
}

export interface NewProductInput {
  sku: string
  name: string
  store: StoreId
  unit: Unit
  stockInicial: number
  min: number
  max: number
  cost: number
  expiry: string | null
}
