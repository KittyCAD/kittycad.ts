import { buildQuery, type Client } from '../../client.js'
import type { ApiEvent } from '../../models.js'
import { openSse, subscribeToSse, type SseOptions } from '../../sse.js'

interface UserEventsRequest {
  client?: Client
  signal?: AbortSignal
}

/** Opens the authenticated stream and returns its response for manual consumption. */
export function user_events_raw({
  client,
  signal,
}: UserEventsRequest = {}): Promise<Response> {
  const path = `/user/events`
  const query = buildQuery({})
  const headers: Record<string, string> = {}
  return openSse(path + query, 'GET', headers, client, signal)
}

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
 * @returns {Promise<void>} Resolves on cancellation or HTTP 204. Rejects on a terminal failure.
 */
export default function user_events(
  params: UserEventsRequest & SseOptions<ApiEvent>
): Promise<void> {
  return subscribeToSse<ApiEvent>(
    (signal) => user_events_raw({ ...params, signal }),
    {
      project_changed: [
        { name: 'changes', type: 'array', optional: true, nullable: true },
        { name: 'created_at', type: 'string' },
        { name: 'id', type: 'string' },
        {
          name: 'parent_revision',
          type: 'string',
          optional: true,
          nullable: true,
        },
        { name: 'project_id', type: 'string' },
        { name: 'revision', type: 'string' },
        { name: 'type', type: 'string' },
      ],
      project_metadata_changed: [
        { name: 'created_at', type: 'string' },
        { name: 'id', type: 'string' },
        { name: 'project_id', type: 'string' },
        { name: 'type', type: 'string' },
      ],
      project_access_changed: [
        { name: 'created_at', type: 'string' },
        { name: 'id', type: 'string' },
        { name: 'project_id', type: 'string' },
        { name: 'type', type: 'string' },
      ],
      project_deleted: [
        { name: 'created_at', type: 'string' },
        { name: 'id', type: 'string' },
        { name: 'project_id', type: 'string' },
        { name: 'type', type: 'string' },
      ],
    },
    params
  )
}
