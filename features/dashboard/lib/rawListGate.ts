import { notFound } from 'next/navigation'
import { getAuthenticatedUser } from '@/features/dashboard/actions/auth'

/**
 * The raw record pages (list, create, item) are for the owner only; staff work from the Platform pages.
 * Anyone may still open their own user record, which the profile menu links to.
 */
export async function requireRawListAccess(listPath: string, itemId?: string) {
  const me = await getAuthenticatedUser()
  const user = me.success
    ? (me.data as { authenticatedItem?: { id?: string; role?: { canManageRoles?: boolean | null } | null } | null } | undefined)?.authenticatedItem
    : null
  if (user?.role?.canManageRoles === true) return
  if (listPath === 'users' && itemId && user?.id === itemId) return
  notFound()
}
