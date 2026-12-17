import { Client, buildQuery } from '../../client.js'
import { throwIfNotOk } from '../../errors.js'

import { BundleCheckout, BundleApproval } from '../../models.js'

interface PurchaseUserBundleInput {
  client?: Client
  body: BundleApproval
}

type PurchaseUserBundleReturn = BundleCheckout

/**
 * Pay for a personal bundle or resume the same payment.
 *
 * Show the quoted total and card before submitting. The first successful purchase switches off pay-as-you-go. Reuse the same quote ID after network errors or bank authentication. Never store the client secret or include it in a URL.
 *
 * Tags: payments
 *
 * @param params Function parameters.
 * @property {Client} [client] Optional client with auth token.
 * @property {BundleApproval} body Request body payload
 * @returns {Promise<PurchaseUserBundleReturn>} successful operation
 *
 * Possible return types: BundleCheckout
 */
export default async function purchase_user_bundle({
  client,
  body,
}: PurchaseUserBundleInput): Promise<PurchaseUserBundleReturn> {
  const path = `/user/billing/bundle-purchases`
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
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  }
  const _fetch = client?.fetch || fetch
  const response = await _fetch(fullUrl, fetchOptions)
  await throwIfNotOk(response)
  const result = (await response.json()) as PurchaseUserBundleReturn
  return result
}
