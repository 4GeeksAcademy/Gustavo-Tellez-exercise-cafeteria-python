'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { applyEntry, applyExit, applyNewProduct, applyTransfer } from './logic'
import { createDemoState } from './seed'
import type { EntryInput, ExitInput, InventoryState, NewProductInput, StoreFilter, TransferInput } from './types'

/**
 * Contract for the inventory backend. The demo implementation below works in memory;
 * a real implementation only needs to persist the operation and return the new state.
 */
export interface InventoryRepository {
  source: 'demo' | 'live'
  registerEntry(state: InventoryState, input: EntryInput, user: string): Promise<InventoryState>
  registerExit(state: InventoryState, input: ExitInput, user: string): Promise<InventoryState>
  transfer(state: InventoryState, input: TransferInput, user: string): Promise<InventoryState>
  createProduct(state: InventoryState, input: NewProductInput, user: string): Promise<InventoryState>
}

const DEMO_LATENCY_MS = 350
const wait = () => new Promise((r) => setTimeout(r, DEMO_LATENCY_MS))

export const demoRepository: InventoryRepository = {
  source: 'demo',
  async registerEntry(state, input, user) {
    await wait()
    return applyEntry(state, input, user)
  },
  async registerExit(state, input, user) {
    await wait()
    return applyExit(state, input, user)
  },
  async transfer(state, input, user) {
    await wait()
    return applyTransfer(state, input, user)
  },
  async createProduct(state, input, user) {
    await wait()
    return applyNewProduct(state, input, user)
  },
}

export type ActionKind = 'entrada' | 'salida' | 'transferencia' | 'producto'
export interface ActionRequest {
  kind: ActionKind
  productId?: string
}

interface InventoryContextValue {
  state: InventoryState
  source: InventoryRepository['source']
  store: StoreFilter
  setStore: (s: StoreFilter) => void
  user: string
  setUser: (u: string) => void
  run: <K extends 'registerEntry' | 'registerExit' | 'transfer' | 'createProduct'>(
    op: K,
    input: Parameters<InventoryRepository[K]>[1],
  ) => Promise<void>
  resetDemo: () => void
  selectedProductId: string | null
  openProduct: (id: string | null) => void
  action: ActionRequest | null
  openAction: (req: ActionRequest | null) => void
}

const InventoryContext = createContext<InventoryContextValue | null>(null)

export function InventoryProvider({ children, repository = demoRepository }: { children: React.ReactNode; repository?: InventoryRepository }) {
  const [state, setState] = useState<InventoryState | null>(null)
  const stateRef = useRef<InventoryState | null>(null)

  // Demo data depends on the browser's clock and timezone, so it is created after mount.
  useEffect(() => {
    const initial = createDemoState()
    stateRef.current = initial
    setState(initial)
  }, [])
  const [store, setStore] = useState<StoreFilter>('all')
  const [user, setUser] = useState('Empleado')
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null)
  const [action, setAction] = useState<ActionRequest | null>(null)

  const run = useCallback<InventoryContextValue['run']>(
    async (op, input) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (!stateRef.current) throw new Error('El inventario todavía se está cargando.')
      const next = await (repository[op] as any)(stateRef.current, input, user)
      stateRef.current = next
      setState(next)
    },
    [repository, user],
  )

  const resetDemo = useCallback(() => {
    const fresh = createDemoState()
    stateRef.current = fresh
    setState(fresh)
  }, [])

  const value = useMemo<InventoryContextValue | null>(
    () =>
      state && ({
      state,
      source: repository.source,
      store,
      setStore,
      user,
      setUser,
      run,
      resetDemo,
      selectedProductId,
      openProduct: setSelectedProductId,
      action,
      openAction: setAction,
    }),
    [state, repository.source, store, user, run, resetDemo, selectedProductId, action],
  )

  if (!value) {
    return (
      <div className="flex min-h-dvh items-center justify-center gap-2 bg-background text-sm text-muted-foreground" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Cargando inventario…
      </div>
    )
  }

  return <InventoryContext.Provider value={value}>{children}</InventoryContext.Provider>
}

export function useInventory() {
  const ctx = useContext(InventoryContext)
  if (!ctx) throw new Error('useInventory debe usarse dentro de InventoryProvider')
  return ctx
}
