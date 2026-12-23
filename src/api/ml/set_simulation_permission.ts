import { Client, buildQuery } from '../../client.js'
import { throwIfNotOk } from '../../errors.js'

import { SimulationPermissionSettings } from '../../models.js'

interface SetSimulationPermissionInput {
  client?: Client
  body: SimulationPermissionSettings
}

type SetSimulationPermissionReturn = SimulationPermissionSettings

/**
 * Set the signed-in user's simulation permission.
 *
 * Send the version from the last read or save. A stale version returns 409.
 *
 * Tags: ml
 *
 * @param params Function parameters.
 * @property {Client} [client] Optional client with auth token.
 * @property {SimulationPermissionSettings} body Request body payload
 * @returns {Promise<SetSimulationPermissionReturn>} successful operation
 *
 * Possible return types: SimulationPermissionSettings
 */
export default async function set_simulation_permission({
  client,
  body,
}: SetSimulationPermissionInput): Promise<SetSimulationPermissionReturn> {
  const path = `/user/zookeeper/simulation-permission`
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
    method: 'PUT',
    headers,
    body: JSON.stringify(body),
  }
  const _fetch = client?.fetch || fetch
  const response = await _fetch(fullUrl, fetchOptions)
  await throwIfNotOk(response)
  const result = (await response.json()) as SetSimulationPermissionReturn
  return result
}
