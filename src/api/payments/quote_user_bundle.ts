import { Client, buildQuery } from '../../client.js'
import { throwIfNotOk } from '../../errors.js'

import { BundleQuote, BundleQuoteRequest } from '../../models.js'

interface QuoteUserBundleInput {
  client?: Client
  body: BundleQuoteRequest
}

type QuoteUserBundleReturn = BundleQuote

/**
 * Quote a personal credit bundle, including tax and the saved card to charge.
 *
 * Tags: payments
 *
 * @param params Function parameters.
 * @property {Client} [client] Optional client with auth token.
 * @property {BundleQuoteRequest} body Request body payload
 * @returns {Promise<QuoteUserBundleReturn>} successful operation
 *
 * Possible return types: BundleQuote
 */
export default async function quote_user_bundle({
  client,
  body,
}: QuoteUserBundleInput): Promise<QuoteUserBundleReturn> {
  const path = `/user/billing/bundle-quotes`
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
  const result = (await response.json()) as QuoteUserBundleReturn
  return result
}
