import { Client, buildQuery } from '../../client.js'
import { BSON } from 'bson'
import type { Document } from 'bson'
import { isArrayBufferViewLike } from '../../ws-utils.js'
import {
  MlCopilotReplayAttachmentMode,
  MlCopilotClientMessage,
  MlCopilotServerMessage,
} from '../../models.js'

interface MlCopilotWsParams {
  client?: Client
  replay?: boolean
  conversation_id?: string
  replay_attachment_mode?: MlCopilotReplayAttachmentMode
  replay_pagination?: boolean
  replay_attachment_ids?: boolean
  pr?: number
}

/**
 * Open a websocket to a Zookeeper agent instance.
 *
 * Remember to authenticate before sending messages. [For WebSockets it's a little different.](/docs/developer-tools/api/authentication?lang=curl#websockets)
 *
 * As with all Zoo WebSockets, you must implement a ping-pong interval / heartbeat to keep the connection open. This involves a simple `{ type: "ping" }` every ~5s and **check that a `{ pong: {} } ` is received**.
 *
 * For the "standard experience" where the agent continues off conversations, you'll want to set the `replay` query string param to `true` and record "conversation ids", which are then passed as the other query string parameter.
 *
 * A list of past conversations can be fetch from [/ml/conversations](/docs/developer-tools/api/ml/list-conversations?lang=curl).
 *
 * The general use-case is to fire off `{ type: "user", content: "my prompt goes here" }` messages and interpret the various message types that return.
 *
 * Fresh user message content is limited to 5,000 UTF-16 code units, matching JavaScript string length. Larger prompts receive an error before a turn starts; send larger text through `additional_files` instead. Attached files, project context, and replayed conversation history are outside this limit.
 *
 * Notable behavior: **ONLY KCL IS RETURNED.** It's a common misunderstanding that Zookeeper returns models in formats such as STEP and STL directly. This is incorrect. All outputs are in KCL, which can then be fed into the [Engine API](/docs/developer-tools/engine-api) (specifically the `exec_kcl_project` command) or the [Zoo CLI](/docs/developer-tools/cli/manual) (`zoo kcl snapshot ...`).
 *
 * In the future we may add a more direct method, but you can always rely on those.
 *
 * Tags: ml
 *
 * @template Req WebSocket request message type
 * @template Res WebSocket response message type
 */
export default class MlCopilotWs {
  constructor() {}

  /**
   * @param functionNameParams Parameters for URL templating and auth
   * @property {Client} [client] Optional client with auth token.
   * @property {boolean} replay If `true`, emit MsgPack Replay for the specified conversation and continue. (query)
   * @property {string} conversation_id Conversation to replay (UUID). Required when `replay` is `true`. (query)
   * @property {MlCopilotReplayAttachmentMode} replay_attachment_mode Controls whether replayed attachment payloads are sent in full or replaced with metadata that can be used with `FetchAttachments`. (query)
   * @property {boolean} replay_pagination Opt into paginated replay. Requires `replay=true`, a conversation, and `replay_attachment_mode=metadata_only`. Receives a first `ReplayPage` followed by older pages requested with `FetchReplayPage`. (query)
   * @property {boolean} replay_attachment_ids Opt into logical attachment UUIDs on paginated metadata-only replay. (query)
   * @property {number} pr Optional Pull Request number to route traffic. (query)
   */
  static urlConstructFrom(functionNameParams: MlCopilotWsParams): URL {
    const path = `/ws/ml/copilot`
    const qs = buildQuery({
      replay: functionNameParams.replay,
      conversation_id: functionNameParams.conversation_id,
      replay_attachment_mode: functionNameParams.replay_attachment_mode,
      replay_pagination: functionNameParams.replay_pagination,
      replay_attachment_ids: functionNameParams.replay_attachment_ids,
      pr: functionNameParams.pr,
    })
    const url = path + qs
    // Backwards compatible for the BASE_URL env variable
    // That used to exist in only this lib, ZOO_HOST exists in the all the other
    // sdks and the CLI.
    const urlBase = functionNameParams.client?.baseUrl || 'https://api.zoo.dev'
    const httpUrl = urlBase + url
    const wsUrl = httpUrl.replace(/^http/, 'ws')
    return new URL(wsUrl)
  }

  static authenticate(functionNameParams: MlCopilotWsParams, ws: WebSocket) {
    // The other sdks use to use KITTYCAD_API_TOKEN, now they still do for
    // backwards compatibility, but the new standard is ZOO_API_TOKEN.
    // For some reason only this lib supported KITTYCAD_TOKEN, so we need to
    // check for that as well.
    const kittycadToken = functionNameParams.client
      ? functionNameParams.client.token || ''
      : ''
    if (kittycadToken) {
      try {
        const headersMsg: { type: 'headers'; headers: Record<string, string> } =
          {
            type: 'headers',
            headers: { Authorization: `Bearer ${kittycadToken}` },
          }
        ws.send(JSON.stringify(headersMsg))
      } catch {}
    }
  }

  static toBSON(data: MlCopilotClientMessage): Uint8Array {
    return BSON.serialize(data as unknown as Document)
  }

  /**
   * Parse an incoming browser MessageEvent into a typed response.
   * @param {MessageEvent} ev Event from the WebSocket.
   * @returns MlCopilotServerMessage Parsed payload.
   */
  static parseMessage(ev: MessageEvent): MlCopilotServerMessage {
    const data = ev?.data as unknown
    if (typeof data === 'string') return JSON.parse(data)
    if (typeof Buffer !== 'undefined' && Buffer.isBuffer?.(data)) {
      const buf = data as Buffer
      try {
        return JSON.parse(buf.toString('utf8'))
      } catch {}
      return BSON.deserialize(buf) as unknown as MlCopilotServerMessage
    }
    if (data instanceof ArrayBuffer) {
      const bytes = new Uint8Array(data)
      try {
        const text = new TextDecoder().decode(bytes)
        return JSON.parse(text)
      } catch {}
      return BSON.deserialize(bytes) as unknown as MlCopilotServerMessage
    }
    if (isArrayBufferViewLike(data)) {
      const bytes = new Uint8Array(
        data.buffer,
        data.byteOffset,
        data.byteLength
      )
      try {
        const text = new TextDecoder().decode(bytes)
        return JSON.parse(text)
      } catch {}
      return BSON.deserialize(bytes) as unknown as MlCopilotServerMessage
    }
    return data as MlCopilotServerMessage
  }
}
