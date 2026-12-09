import { Client, buildQuery } from '../../client.js'
import { throwIfNotOk } from '../../errors.js'

import {} from '../../models.js'

interface UserEventsInput {
  client?: Client
}

type UserEventsReturn = unknown

/**
 * Listen for project changes.
 *
 * Streams notifications for the authenticated user's personal projects and active organization's projects.
 *
 * Returns text/event-stream. Authenticate with session cookies or a bearer token.
 *
 * Wait for `ready` before loading project state with a GET. The stream sends it once its subscriptions are active. Buffer events during the GET and repeat this sequence after reconnecting. Notifications are best effort and may be duplicated or arrive out of order. Missed events are not replayed; Last-Event-ID is ignored.
 *
 * Named events carry an ApiEvent JSON object. Supported events are project_changed, project_metadata_changed, project_access_changed, and project_deleted. A null changes list requires a full project manifest read. File IDs in project_changed belong to its immutable revision; use that version's download endpoint to read the notified bytes.
 *
 * Tags: events
 *
 * @param params Function parameters.
 * @property {Client} [client] Optional client with auth token.
 * @returns {Promise<UserEventsReturn>} Live project notifications over SSE.
 */
export default async function user_events(
  { client }: UserEventsInput = {} as UserEventsInput
): Promise<UserEventsReturn> {
  const path = `/user/events`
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
  const result = (await response.json()) as UserEventsReturn
  return result
}
