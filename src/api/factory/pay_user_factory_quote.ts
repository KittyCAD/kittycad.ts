import { Client, buildQuery } from '../../client.js'
import { throwIfNotOk } from '../../errors.js'

import {
  PurchaseOutcome,
  Uuid,
  FactoryPaymentAuthorization,
} from '../../models.js'

interface PayUserFactoryQuoteInput {
  client?: Client
  job_id: Uuid
  quote_id: Uuid
  body: FactoryPaymentAuthorization
}

type PayUserFactoryQuoteReturn = PurchaseOutcome

/**
 * Pay for a personal Factory order at its reviewed total.
 *
 * Tags: factory
 *
 * @param params Function parameters.
 * @property {Client} [client] Optional client with auth token.
 * @property {Uuid} job_id The manufacturing job being purchased. (path)
 * @property {Uuid} quote_id The exact published quote accepted by the customer. (path)
 * @property {FactoryPaymentAuthorization} body Request body payload
 * @returns {Promise<PayUserFactoryQuoteReturn>} successful operation
 *
 * Possible return types: PurchaseOutcome
 */
export default async function pay_user_factory_quote({
  client,
  job_id,
  quote_id,
  body,
}: PayUserFactoryQuoteInput): Promise<PayUserFactoryQuoteReturn> {
  const path = `/user/factory/jobs/${job_id}/quotes/${quote_id}/pay`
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
  const result = (await response.json()) as PayUserFactoryQuoteReturn
  return result
}
