import { api } from '../../../shared/api/config'
import { get } from '../../../shared/api/http-client'

export interface AuthProfile {
  id: number
  email: string
  fullName: string
  googleSubject?: string | null
  role: string
  active: boolean
}

export function getCurrentUser(signal?: AbortSignal): Promise<AuthProfile> {
  return get<AuthProfile>(api.authMe(), signal, { skipAuthFailure: true })
}
