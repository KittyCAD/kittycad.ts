import { Client, buildQuery } from '../../client.js'
import { throwIfNotOk } from '../../errors.js'

import { FactoryInvoiceDocument, Uuid } from '../../models.js'

interface GetUserFactoryInvoiceInput {
  client?: Client
  job_id: Uuid
}

type GetUserFactoryInvoiceReturn = FactoryInvoiceDocument

/**
 * Get an itemized paid Factory invoice for your account.
 *
 * Tags: factory
 *
 * @param params Function parameters.
 * @property {Client} [client] Optional client with auth token.
 * @property {Uuid} job_id The requested job's identifier. (path)
 * @returns {Promise<GetUserFactoryInvoiceReturn>} successful operation
 *
 * Possible return types: FactoryInvoiceDocument
 */
export default async function get_user_factory_invoice({
  client,
  job_id,
}: GetUserFactoryInvoiceInput): Promise<GetUserFactoryInvoiceReturn> {
  const path = `/user/factory/jobs/${job_id}/invoice`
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
  const result = (await response.json()) as GetUserFactoryInvoiceReturn
  return result
}
