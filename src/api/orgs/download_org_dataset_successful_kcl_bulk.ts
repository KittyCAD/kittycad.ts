import { Client, buildQuery } from '../../client.js'
import { throwIfNotOk } from '../../errors.js'

import { Uuid } from '../../models.js'

interface DownloadOrgDatasetSuccessfulKclBulkInput {
  client?: Client
  id: Uuid
}

type DownloadOrgDatasetSuccessfulKclBulkReturn = Response

/**
 * Bulk-download KCL outputs for successful dataset conversions.
 *
 * Tags: orgs
 *
 * @param params Function parameters.
 * @property {Client} [client] Optional client with auth token.
 * @property {Uuid} id The identifier. (path)
 * @returns {Promise<DownloadOrgDatasetSuccessfulKclBulkReturn>} A TAR archive of the dataset's successful KCL conversions.
 * The response exposes `Content-Disposition`, `X-Api-Call-Id` through `response.headers`.
 */
export default async function download_org_dataset_successful_kcl_bulk({
  client,
  id,
}: DownloadOrgDatasetSuccessfulKclBulkInput): Promise<DownloadOrgDatasetSuccessfulKclBulkReturn> {
  const path = `/org/datasets/${id}/bulk-download/kcl`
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
  return response
}
