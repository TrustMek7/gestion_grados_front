export const ADMIN_ROLE = 'ADMIN_GT'

export function canManageExpedients(role: string | undefined): boolean {
  return role === ADMIN_ROLE
}
