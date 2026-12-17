import { Client, buildQuery } from '../../client.js'
import { throwIfNotOk } from '../../errors.js'

import { Uuid } from '../../models.js'

interface DownloadProjectArtifactInput {
  client?: Client
  id: Uuid
  version_id: Uuid
  artifact_id: Uuid
}

type DownloadProjectArtifactReturn = Response

/**
 * Download the exact contents of an artifact belonging to a saved project version.
 *
 * Tags: projects
 *
 * @param params Function parameters.
 * @property {Client} [client] Optional client with auth token.
 * @property {Uuid} id Project identifier. (path)
 * @property {Uuid} version_id Source version identifier. (path)
 * @property {Uuid} artifact_id Immutable artifact identifier. (path)
 * @returns {Promise<DownloadProjectArtifactReturn>} The immutable artifact contents.
 * The response exposes `Content-Disposition`, `ETag`, `X-Content-SHA256`, `X-Content-Type-Options` through `response.headers`.
 */
export default async function download_project_artifact({
  client,
  id,
  version_id,
  artifact_id,
}: DownloadProjectArtifactInput): Promise<DownloadProjectArtifactReturn> {
  const path = `/user/projects/${id}/versions/${version_id}/artifacts/${artifact_id}/contents`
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
