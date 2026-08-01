import { useState } from 'react'

import { AddMonitorForm } from './components/AddMonitorForm'
import { Header } from './components/Header'
import { EmptyState, ErrorBanner, LoadingState } from './components/Messages'
import { MonitorCard } from './components/MonitorCard'
import { MonitorDrawer } from './components/MonitorDrawer'
import { useCheckNow, useCreateMonitor, useDeleteMonitor, useHealth, useMonitors } from './hooks/useMonitors'

export default function App() {
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const health = useHealth()
  const { data: monitors = [], isLoading, error, dataUpdatedAt } = useMonitors()
  const createMonitor = useCreateMonitor()
  const deleteMonitor = useDeleteMonitor()
  const checkNow = useCheckNow()

  // read the selection out of the live list so the drawer follows polled updates
  const selected = monitors.find((monitor) => monitor.id === selectedId) ?? null

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <Header
        monitors={monitors}
        checkIntervalSeconds={health.data?.check_interval_seconds}
        updatedAt={dataUpdatedAt}
      />

      <AddMonitorForm
        onSubmit={(url, name) => createMonitor.mutateAsync({ url, name })}
        isPending={createMonitor.isPending}
        error={createMonitor.error?.message ?? null}
      />

      {error && <ErrorBanner message={error.message} />}

      {isLoading ? (
        <LoadingState />
      ) : monitors.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {monitors.map((monitor) => (
            <MonitorCard
              key={monitor.id}
              monitor={monitor}
              onOpen={() => setSelectedId(monitor.id)}
              onCheckNow={() => checkNow.mutate(monitor.id)}
              onDelete={() => deleteMonitor.mutate(monitor.id)}
              isChecking={checkNow.isPending && checkNow.variables === monitor.id}
            />
          ))}
        </div>
      )}

      {selected && <MonitorDrawer monitor={selected} onClose={() => setSelectedId(null)} />}
    </div>
  )
}
