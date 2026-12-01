import { Client, buildQuery } from '../../client.js'
import { throwIfNotOk } from '../../errors.js'

import { Uuid } from '../../models.js'

interface GetKclMigrationOriginalInput {
  client?: Client
  operation_id: Uuid
}

type GetKclMigrationOriginalReturn = Record<string, number[]>

/**
 * Get the original files for a KCL migration.
 *
 * Returns the project as it was before migration, keyed by file path. Only the user who started the migration can retrieve it.
 *
 * Tags: ml
 *
 * @param params Function parameters.
 * @property {Client} [client] Optional client with auth token.
 * @property {Uuid} operation_id The request ID used to start the migration. (path)
 * @returns {Promise<GetKclMigrationOriginalReturn>} successful operation
 */
export default async function get_kcl_migration_original({
  client,
  operation_id,
}: GetKclMigrationOriginalInput): Promise<GetKclMigrationOriginalReturn> {
  const path = `/ml/kcl/migrations/${operation_id}/original`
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
  const result = (await response.json()) as GetKclMigrationOriginalReturn
  return result
}
