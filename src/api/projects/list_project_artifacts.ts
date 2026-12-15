import { Client, buildQuery } from '../../client.js'
import { throwIfNotOk } from '../../errors.js'
import { Pager, createPager } from '../../pagination.js'

import {
  ProjectArtifactResultsPage,
  Uuid,
  ProjectArtifact,
} from '../../models.js'

interface ListProjectArtifactsInput {
  client?: Client
  id: Uuid
  version_id: Uuid
  limit?: number
  page_token?: string
}

type ListProjectArtifactsReturn = ProjectArtifactResultsPage

/**
 * List artifacts belonging to one saved project version. Results are ordered newest first.
 *
 * Tags: projects
 *
 * @param params Function parameters.
 * @property {Client} [client] Optional client with auth token.
 * @property {Uuid} id Project identifier. (path)
 * @property {Uuid} version_id Requested version identifier. (path)
 * @property {number} limit Maximum number of items returned by a single call (query)
 * @property {string} page_token Token returned by previous call to retrieve the subsequent page (query)
 * @returns {Promise<ListProjectArtifactsReturn>} successful operation
 *
 * Possible return types: ProjectArtifactResultsPage
 */
export default async function list_project_artifacts({
  client,
  id,
  version_id,
  limit,
  page_token,
}: ListProjectArtifactsInput): Promise<ListProjectArtifactsReturn> {
  const path = `/user/projects/${id}/versions/${version_id}/artifacts`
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
  const result = (await response.json()) as ListProjectArtifactsReturn
  return result
}

export function list_project_artifacts_pager(
  params: ListProjectArtifactsInput
): Pager<
  ListProjectArtifactsInput,
  ListProjectArtifactsReturn,
  ProjectArtifact
> {
  return createPager<
    ListProjectArtifactsInput,
    ListProjectArtifactsReturn,
    ProjectArtifact
  >(list_project_artifacts, params, 'page_token')
}
