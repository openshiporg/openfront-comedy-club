/**
 * CreatePage for Dashboard 2
 * Server component following Dashboard 1's pattern
 */

import { notFound } from 'next/navigation'
import { CreatePageClient } from './CreatePageClient'
import { getListByPath } from '../../actions/getListByPath'
import { requireRawListAccess } from '../../lib/rawListGate'

interface CreatePageParams {
  params: Promise<{
    listKey: string
  }>
}

export async function CreatePage({ params }: CreatePageParams) {
  const resolvedParams = await params
  const { listKey } = resolvedParams

  await requireRawListAccess(listKey)
  const list = await getListByPath(listKey)

  // A list hidden from this role (its query access is denied) does not exist for them.
  // Lists this role cannot create in (hideCreate) have no create page either.
  if (!list || list.isHidden || list.hideCreate) {
    notFound()
  }

  return <CreatePageClient listKey={listKey} list={list} />
}

export default CreatePage