import { tr } from '../locale'
import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { get, notify, persist } from '../store'

export function Release() {
  const [update, setUpdate] = useState<ServiceWorker>()
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    const workers = navigator.serviceWorker
    let registration: ServiceWorkerRegistration | undefined
    let disposed = false
    function watch() {
      if (!registration || disposed) return
      if (registration.waiting && workers.controller) setUpdate(registration.waiting)
      const candidate = registration.installing
      candidate?.addEventListener('statechange', () => {
        if (!disposed && candidate.state === 'installed' && workers.controller) setUpdate(candidate)
      })
    }
    function refresh() {
      if (document.visibilityState === 'visible') registration?.update().catch(() => {})
    }
    workers
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        if (disposed) return
        registration = reg
        reg.addEventListener('updatefound', watch)
        watch()
        document.addEventListener('visibilitychange', refresh)
      })
      .catch(() => console.warn('Offline cache unavailable'))
    return () => {
      disposed = true
      registration?.removeEventListener('updatefound', watch)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  async function apply() {
    if (!update || busy) return
    setBusy(true)
    if (get().status !== 'Saved' && !(await persist())) {
      setBusy(false)
      notify('Save a copy of your work before updating.')
      return
    }
    const workers = navigator.serviceWorker
    const finish = () => {
      clearTimeout(timeout)
      workers.removeEventListener('controllerchange', ready)
      workers.removeEventListener('message', message)
      setBusy(false)
    }
    function ready() {
      finish()
      setUpdate(undefined)
      if (get().status === 'Saved' && !get().dialog) window.location.reload()
      else notify('Update installed. Reload when your work is saved.')
    }
    function message(event: MessageEvent) {
      if (event.source !== update || event.data !== 'other-tabs') return
      finish()
      notify('Close other Habitat tabs first, then select Update again.')
    }
    const timeout = setTimeout(() => {
      finish()
      notify('Close and reopen Habitat to finish the update.')
    }, 12000)
    workers.addEventListener('controllerchange', ready)
    workers.addEventListener('message', message)
    if (update.state === 'activated') ready()
    else if (update.state === 'installed') update.postMessage('apply-update')
    else {
      finish()
      notify('A newer release is loading. Try again shortly.')
    }
  }
  return update ? (
    <button
      className="release"
      onClick={apply}
      disabled={busy}
      title={tr('Save and reload Habitat with the latest release')}
    >
      <RefreshCw />
      {busy ? tr('Updating…') : tr('Update Habitat')}
    </button>
  ) : null
}
