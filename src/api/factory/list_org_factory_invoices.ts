import { Client, buildQuery } from '../../client.js'
import { throwIfNotOk } from '../../errors.js'
import { Pager, createPager } from '../../pagination.js'

import {
  FactoryInvoiceSummaryResultsPage,
  FactoryInvoiceSummary,
} from '../../models.js'

interface ListOrgFactoryInvoicesInput {
  client?: Client
  limit?: number
  page_token?: string
}

type ListOrgFactoryInvoicesReturn = FactoryInvoiceSummaryResultsPage

/**
 * List paid Factory invoices for your organization.
 *
 * Tags: factory
 *
 * @param params Function parameters.
 * @property {Client} [client] Optional client with auth token.
 * @property {number} limit Maximum number of items returned by a single call (query)
 * @property {string} page_token Token returned by previous call to retrieve the subsequent page (query)
 * @returns {Promise<ListOrgFactoryInvoicesReturn>} successful operation
 *
 * Possible return types: FactoryInvoiceSummaryResultsPage
 */
export default async function list_org_factory_invoices({
  client,
  limit,
  page_token,
}: ListOrgFactoryInvoicesInput): Promise<ListOrgFactoryInvoicesReturn> {
  const path = `/org/factory/invoices`
  const qs = buildQuery({ limit: limit, page_token: page_token })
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
  const result = (await response.json()) as ListOrgFactoryInvoicesReturn
  return result
}

export function list_org_factory_invoices_pager(
  params: ListOrgFactoryInvoicesInput
): Pager<
  ListOrgFactoryInvoicesInput,
  ListOrgFactoryInvoicesReturn,
  FactoryInvoiceSummary
> {
  return createPager<
    ListOrgFactoryInvoicesInput,
    ListOrgFactoryInvoicesReturn,
    FactoryInvoiceSummary
  >(list_org_factory_invoices, params, 'page_token')
}
