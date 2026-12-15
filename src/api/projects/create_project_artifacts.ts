import { File } from '../../models.js'
import { Client, buildQuery } from '../../client.js'
import { throwIfNotOk } from '../../errors.js'

import { ProjectArtifact, Uuid } from '../../models.js'

interface CreateProjectArtifactsInput {
  client?: Client
  files: File[]
  id: Uuid
  version_id: Uuid
}

type CreateProjectArtifactsReturn = ProjectArtifact[]

/**
 * Upload one or more immutable artifacts for a saved project version.
 *
 * Send a JSON `body` part containing `artifacts` with name, kind, and content_type, plus one file part per name. All files are published atomically. An upload contains at most 32 outputs and 64 MiB of file contents. Metadata is an object of at most 16 KiB per artifact. The server records the authenticated uploader and assigns user_upload provenance.
 *
 * Tags: projects
 *
 * @param params Function parameters.
 * @property {Client} [client] Optional client with auth token.
 * @property {Uuid} id Project identifier. (path)
 * @property {Uuid} version_id Requested version identifier. (path)
 * @property {File[]} files Files attached as multipart/form-data.
 * @returns {Promise<CreateProjectArtifactsReturn>} successful operation
 *
 * Possible return types: ProjectArtifact[]
 */
export default async function create_project_artifacts({
  client,
  files,
  id,
  version_id,
}: CreateProjectArtifactsInput): Promise<CreateProjectArtifactsReturn> {
  const path = `/user/projects/${id}/versions/${version_id}/artifacts`
  const qs = buildQuery({})
  const url = path + qs
  // Backwards compatible for the BASE_URL env variable
  // That used to exist in only this lib, ZOO_HOST exists in the all the other
  // sdks and the CLI.
  const urlBase = client?.baseUrl || 'https://api.zoo.dev'
  const fullUrl = urlBase + url
  // The other sdks use to use KITTYCAD_API_TOKEN, now they still do for
  // backwards compatibility, but the new standard is ZOO_API_TOKEN.
  // For some reason only this lib supported KITTYCAD_TOKEN, so we need to
  // check for that as well.
  const kittycadToken = client ? client.token || '' : ''
  const headers: Record<string, string> = {}
  if (kittycadToken) headers.Authorization = `Bearer ${kittycadToken}`

  const formData = new FormData()
  files.forEach((file) => {
    formData.append(file.name, file.data, file.name)
  })

  const fetchOptions: RequestInit = {
    method: 'POST',
    headers,
    body: formData,
  }
  const _fetch = client?.fetch || fetch
  const response = await _fetch(fullUrl, fetchOptions)
  await throwIfNotOk(response)
  const result = (await response.json()) as CreateProjectArtifactsReturn
  return result
}
