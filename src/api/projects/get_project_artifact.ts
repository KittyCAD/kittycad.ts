import { Client, buildQuery } from '../../client.js'
import { throwIfNotOk } from '../../errors.js'

import { ProjectArtifact, Uuid } from '../../models.js'

interface GetProjectArtifactInput {
  client?: Client
  id: Uuid
  version_id: Uuid
  artifact_id: Uuid
}

type GetProjectArtifactReturn = ProjectArtifact

/**
 * Get metadata for one artifact belonging to a saved project version.
 *
 * Tags: projects
 *
 * @param params Function parameters.
 * @property {Client} [client] Optional client with auth token.
 * @property {Uuid} id Project identifier. (path)
 * @property {Uuid} version_id Source version identifier. (path)
 * @property {Uuid} artifact_id Immutable artifact identifier. (path)
 * @returns {Promise<GetProjectArtifactReturn>} successful operation
 *
 * Possible return types: ProjectArtifact
 */
export default async function get_project_artifact({
  client,
  id,
  version_id,
  artifact_id,
}: GetProjectArtifactInput): Promise<GetProjectArtifactReturn> {
  const path = `/user/projects/${id}/versions/${version_id}/artifacts/${artifact_id}`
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
  const result = (await response.json()) as GetProjectArtifactReturn
  return result
}
