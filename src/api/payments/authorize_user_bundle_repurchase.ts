import { Client, buildQuery } from '../../client.js'
import { throwIfNotOk } from '../../errors.js'

import { AutoRepurchase, RepurchaseApproval } from '../../models.js'

interface AuthorizeUserBundleRepurchaseInput {
  client?: Client
  body: RepurchaseApproval
}

type AuthorizeUserBundleRepurchaseReturn = AutoRepurchase

/**
 * Authorize automatic repurchase after a successful manual bundle purchase.
 *
 * Metered API usage that spends the last available credit can trigger one purchase of the same bundle on the same card. The total including tax cannot exceed the approved charge or the remaining period limit. A decline pauses repurchases. Enabling at zero does not initiate a charge.
 *
 * Tags: payments
 *
 * @param params Function parameters.
 * @property {Client} [client] Optional client with auth token.
 * @property {RepurchaseApproval} body Request body payload
 * @returns {Promise<AuthorizeUserBundleRepurchaseReturn>} successful operation
 *
 * Possible return types: AutoRepurchase
 */
export default async function authorize_user_bundle_repurchase({
  client,
  body,
}: AuthorizeUserBundleRepurchaseInput): Promise<AuthorizeUserBundleRepurchaseReturn> {
  const path = `/user/billing/auto-repurchase`
  const qs = buildQuery({})
  const url = path + qs
  // Backwards compatible for the BASE_URL env variable
  // That used to exist in only this lib, ZOO_HOST exists in the all the other
  // sdks and the CLI.
  const urlBase = client?.baseUrl || 'https://api.zoo.dev'
  const fullUrl = urlBase + url
  const kittycadToken = client ? client.token || '' : ''
  const headers: Record<string, string> = {}
  if (kittycadToken) headers.Authorization = `Bearer ${kittycadToken}`
  headers['Content-Type'] = 'application/json'
  const fetchOptions: RequestInit = {
    method: 'PUT',
    headers,
    body: JSON.stringify(body),
  }
  const _fetch = client?.fetch || fetch
  const response = await _fetch(fullUrl, fetchOptions)
  await throwIfNotOk(response)
  const result = (await response.json()) as AuthorizeUserBundleRepurchaseReturn
  return result
}
