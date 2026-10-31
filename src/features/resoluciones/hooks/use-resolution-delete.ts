import { useCallback, useState } from 'react'
import { mapResolutionDeleteError } from '../api/resolution-errors'
import { deleteResolution } from '../api/resolutions-service'
import type { ResolutionResponse } from '../api/resolution-types'
import { findResolutionLinks, linkedResolutionMessage } from '../resolution-usage'

export function useResolutionDelete() {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  const remove = useCallback(async (resolution: ResolutionResponse): Promise<boolean> => {
    setDeleting(true)
    setError('')
    let phase: 'verify' | 'delete' = 'verify'
    try {
      const links = await findResolutionLinks(resolution)
      if (links.length) {
        setError(linkedResolutionMessage(links))
        return false
      }
      phase = 'delete'
      await deleteResolution(resolution.id)
      return true
    } catch (cause: unknown) {
      setError(mapResolutionDeleteError(cause, phase))
      return false
    } finally {
      setDeleting(false)
    }
  }, [])

  return { remove, deleting, error }
}
