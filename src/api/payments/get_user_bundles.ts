import { Client, buildQuery } from '../../client.js'
import { throwIfNotOk } from '../../errors.js'

import { BundleOverview } from '../../models.js'

interface GetUserBundlesInput {
  client?: Client
}

type GetUserBundlesReturn = BundleOverview

/**
 * Get your personal credit bundle offers, recent purchases and repurchase settings.
 *
 * General credits can also fund Factory orders and existing usage invoices. Checking this page never charges a payment method.
 *
 * Tags: payments
 *
 * @param params Function parameters.
 * @property {Client} [client] Optional client with auth token.
 * @returns {Promise<GetUserBundlesReturn>} successful operation
 *
 * Possible return types: BundleOverview
 */
export default async function get_user_bundles(
  { client }: GetUserBundlesInput = {} as GetUserBundlesInput
): Promise<GetUserBundlesReturn> {
  const path = `/user/billing/bundles`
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
  const fetchOptions: RequestInit = {
    method: 'GET',
    headers,
  }
  const _fetch = client?.fetch || fetch
  const response = await _fetch(fullUrl, fetchOptions)
  await throwIfNotOk(response)
  const result = (await response.json()) as GetUserBundlesReturn
  return result
}
