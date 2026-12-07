import { useEffect, useState } from 'react'
import { searchExpedients } from '../api/expedients-service'

export function useExpedientNumber(number: string, currentId?: number, originalNumber?: string) {
  const normalized = number.trim().toUpperCase()
  const needsCheck = Boolean(normalized && normalized !== originalNumber?.trim().toUpperCase())
  const [result, setResult] = useState<{ number: string; duplicate: boolean; failed: boolean } | null>(null)

  useEffect(() => {
    if (!needsCheck) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)])
      void searchExpedients({ search: normalized }, signal).then((items) => {
        if (!controller.signal.aborted) setResult({
          number: normalized,
          duplicate: items.some((item) => item.id !== currentId && item.number.trim().toUpperCase() === normalized),
          failed: false,
        })
      }).catch(() => {
        if (!controller.signal.aborted) setResult({ number: normalized, duplicate: false, failed: true })
      })
    }, 300)
    return () => { clearTimeout(timer); controller.abort() }
  }, [normalized, currentId, needsCheck])

  const current = needsCheck && result?.number === normalized ? result : null
  return {
    duplicate: Boolean(current?.duplicate),
    checking: needsCheck && !current,
    failed: Boolean(current?.failed),
  }
}
