import { Client, buildQuery } from '../../client.js'
import { throwIfNotOk } from '../../errors.js'

import { PublicBundleOffer } from '../../models.js'

interface GetPublicCreditBundlesInput {
  client?: Client
}

type GetPublicCreditBundlesReturn = PublicBundleOffer[]

/**
 * List credit bundles currently available for sale.
 *
 * Tags: payments
 *
 * @param params Function parameters.
 * @property {Client} [client] Optional client with auth token.
 * @returns {Promise<GetPublicCreditBundlesReturn>} successful operation
 *
 * Possible return types: PublicBundleOffer[]
 */
export default async function get_public_credit_bundles(
  { client }: GetPublicCreditBundlesInput = {} as GetPublicCreditBundlesInput
): Promise<GetPublicCreditBundlesReturn> {
  const path = `/billing/credit-bundles`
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
  const result = (await response.json()) as GetPublicCreditBundlesReturn
  return result
}
