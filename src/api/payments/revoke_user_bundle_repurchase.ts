import { Client, buildQuery } from '../../client.js'
import { throwIfNotOk } from '../../errors.js'

import { Uuid } from '../../models.js'

interface RevokeUserBundleRepurchaseInput {
  client?: Client
  authorization_id: Uuid
}

type RevokeUserBundleRepurchaseReturn = void

/**
 * Revoke permission for future repurchases. A payment already in progress may finish.
 *
 * Tags: payments
 *
 * @param params Function parameters.
 * @property {Client} [client] Optional client with auth token.
 * @property {Uuid} authorization_id The exact authorization to disable. (query)
 * @returns {Promise<RevokeUserBundleRepurchaseReturn>} successful deletion
 */
export default async function revoke_user_bundle_repurchase({
  client,
  authorization_id,
}: RevokeUserBundleRepurchaseInput): Promise<RevokeUserBundleRepurchaseReturn> {
  const path = `/user/billing/auto-repurchase`
  const qs = buildQuery({ authorization_id: authorization_id })
  const url = path + qs
  // Backwards compatible for the BASE_URL env variable
  // That used to exist in only this lib, ZOO_HOST exists in the all the other
  // sdks and the CLI.
  const urlBase = client?.baseUrl || 'https://api.zoo.dev'
  const fullUrl = urlBase + url
  const kittycadToken = client ? client.token || '' : ''
  const headers: Record<string, string> = {}
  if (kittycadToken) headers.Authorization = `Bearer ${kittycadToken}`
  const fetchOptions: RequestInit = {
    method: 'DELETE',
    headers,
  }
  const _fetch = client?.fetch || fetch
  const response = await _fetch(fullUrl, fetchOptions)
  await throwIfNotOk(response)
  return undefined as RevokeUserBundleRepurchaseReturn
}
