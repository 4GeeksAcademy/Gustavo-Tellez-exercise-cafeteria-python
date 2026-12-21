import { SettingsView } from '@/components/settings/settings-view'

export const metadata = { title: 'Configuración · KFES' }

export default function ConfiguracionPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <SettingsView />
    </div>
  )
}
