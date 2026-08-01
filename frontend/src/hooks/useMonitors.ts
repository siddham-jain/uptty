import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '../api/client'

const MONITORS_KEY = ['monitors']
const POLL_INTERVAL_MS = 10_000

export function useHealth() {
  return useQuery({ queryKey: ['health'], queryFn: api.health, staleTime: Infinity })
}

export function useMonitors() {
  return useQuery({
    queryKey: MONITORS_KEY,
    queryFn: api.listMonitors,
    refetchInterval: POLL_INTERVAL_MS,
    refetchOnWindowFocus: true,
  })
}

export function useChecks(monitorId: string | null, limit = 50) {
  return useQuery({
    queryKey: ['checks', monitorId, limit],
    queryFn: () => api.listChecks(monitorId!, limit),
    enabled: monitorId !== null,
    refetchInterval: POLL_INTERVAL_MS,
  })
}

/** every mutation ends with fresh server state rather than a hand-patched cache */
function useRefreshingMutation<TArgs>(mutationFn: (args: TArgs) => Promise<unknown>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries(),
  })
}

export function useCreateMonitor() {
  return useRefreshingMutation(({ url, name }: { url: string; name?: string }) =>
    api.createMonitor(url, name),
  )
}

export function useDeleteMonitor() {
  return useRefreshingMutation((id: string) => api.deleteMonitor(id))
}

export function useCheckNow() {
  return useRefreshingMutation((id: string) => api.checkNow(id))
}
