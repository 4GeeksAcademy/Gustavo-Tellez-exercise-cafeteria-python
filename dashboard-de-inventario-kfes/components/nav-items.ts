import { ArrowLeftRight, Bell, Boxes, History, LayoutDashboard, Package, Settings } from 'lucide-react'

export const NAV_ITEMS = [
  { href: '/', label: 'Resumen', icon: LayoutDashboard },
  { href: '/inventario', label: 'Inventario', icon: Boxes },
  { href: '/alertas', label: 'Alertas', icon: Bell },
  { href: '/movimientos', label: 'Movimientos', icon: History },
  { href: '/transferencias', label: 'Transferencias', icon: ArrowLeftRight },
  { href: '/productos', label: 'Productos', icon: Package },
  { href: '/configuracion', label: 'Configuración', icon: Settings },
] as const

export function titleFor(pathname: string) {
  return NAV_ITEMS.find((i) => i.href === pathname)?.label ?? 'Resumen'
}
