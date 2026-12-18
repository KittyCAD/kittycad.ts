import { EErrorOAuth2 } from '@kittycad/oauth2-auth-code-pkce'
import type { Client } from './client.js'
import { ApiError, throwIfNotOk } from './errors.js'

const INITIAL_RETRY_MS = 1_000
const MAX_RETRY_MS = 30_000
const IDLE_TIMEOUT_MS = 45_000
const MAX_FRAME_LENGTH = 1024 * 1024

export interface SseOptions<T> {
  /** Receives a resource notification from a ready connection. */
  onEvent: (event: T) => void
  /** Called once per connection, when the server's subscriptions are active. */
  onReady?: () => void
  /** Called after a recoverable failure, before the SDK waits and reconnects. */
  onDisconnect?: (error: Error) => void
  /** Cancels the current connection or retry delay. */
  signal?: AbortSignal
}

type NodeBody = AsyncIterable<Uint8Array> & { destroy(): void }
type StreamBody = ReadableStream<Uint8Array> | NodeBody
type EventField = {
  name: string
  type?: string
  optional?: boolean
  nullable?: boolean
}

export async function openSse(
  path: string,
  method: string,
  headers: Record<string, string>,
  client?: Client,
  signal?: AbortSignal
): Promise<Response> {
  if (signal?.aborted) throw abortError()
  const baseUrl = client?.baseUrl || 'https://api.zoo.dev'
  let baseUrlEnd = baseUrl.length
  while (baseUrl[baseUrlEnd - 1] === '/') baseUrlEnd--
  const authorization = client?.token
  headers.Accept = 'text/event-stream'
  if (authorization) headers.Authorization = `Bearer ${authorization}`
  const fetcher =
    client?.fetch || globalThis.fetch || (await import('cross-fetch')).default
  if (signal?.aborted) throw abortError()
  const pending = fetcher(baseUrl.slice(0, baseUrlEnd) + path, {
    method,
    headers,
    credentials: authorization || client?.oauth2 ? 'omit' : 'include',
    cache: 'no-store',
    signal,
  }).then((response) => {
    if (signal?.aborted) {
      closeBody(response.body)
      throw abortError()
    }
    return response
  })
  const response = await untilAborted(pending, signal)
  try {
    await untilAborted(throwIfNotOk(response), signal)
    // A 204 tells the client to stop reconnecting.
    if (
      response.status !== 204 &&
      (response.status !== 200 ||
        !response.body ||
        response.headers
          .get('content-type')
          ?.split(';', 1)[0]
          .trim()
          .toLowerCase() !== 'text/event-stream')
    ) {
      throw new ApiError(
        response.status,
        undefined,
        'Expected a text/event-stream response.'
      )
    }
    if (signal?.aborted) throw abortError()
    return response
  } catch (error) {
    closeBody(response.body)
    throw error
  }
}

export async function subscribeToSse<T extends { type: string }>(
  open: (signal: AbortSignal) => Promise<Response>,
  eventFields: Record<T['type'], readonly EventField[]>,
  { onEvent, onReady, onDisconnect, signal }: SseOptions<T>
): Promise<void> {
  const fieldsByType = new Map(
    Object.entries<readonly EventField[]>(eventFields)
  )
  let retryMs = INITIAL_RETRY_MS
  let serverRetryMs = INITIAL_RETRY_MS
  while (!signal?.aborted) {
    let ready = false
    let failure: { error: unknown } | undefined
    for await (const frame of connectionFrames(open, signal)) {
      if (signal?.aborted) return
      if ('error' in frame) {
        failure = frame
        break
      }
      if ('retryMs' in frame) {
        serverRetryMs = Math.max(
          INITIAL_RETRY_MS,
          Math.min(MAX_RETRY_MS, frame.retryMs)
        )
        retryMs = Math.max(retryMs, serverRetryMs)
        continue
      }
      if (frame.event === 'ready') {
        if (!ready) {
          ready = true
          retryMs = serverRetryMs
          onReady?.()
        }
      } else if (ready) {
        const fields = fieldsByType.get(frame.event)
        if (!fields) continue
        let data: unknown
        try {
          data = JSON.parse(frame.data)
        } catch {
          continue
        }
        if (
          data &&
          typeof data === 'object' &&
          'type' in data &&
          data.type === frame.event &&
          matchesFields(data, fields)
        ) {
          onEvent(data as T)
        }
      }
    }
    // A clean end means HTTP 204 or cancellation.
    if (!failure || signal?.aborted) return
    const { error } = failure
    if (!canRetry(error)) throw error
    onDisconnect?.(
      error instanceof Error
        ? error
        : new Error('Event stream disconnected.', { cause: error })
    )
    const retryAfterMs =
      error instanceof ApiError ? (error.retryAfterMs ?? 0) : 0
    const backoff = Math.min(MAX_RETRY_MS, retryMs * (1 + Math.random() * 0.25))
    await waitForRetry(Math.max(backoff, retryAfterMs), signal)
    retryMs = Math.min(MAX_RETRY_MS, retryMs * 2)
  }
}

function matchesFields(
  data: Record<string, unknown>,
  fields: readonly EventField[]
): boolean {
  return fields.every(({ name, type, optional, nullable }) => {
    if (!Object.prototype.hasOwnProperty.call(data, name))
      return Boolean(optional)
    if (!type) return true
    const value = data[name]
    if (value === null) return Boolean(nullable)
    if (type === 'array') return Array.isArray(value)
    if (type === 'object')
      return typeof value === 'object' && !Array.isArray(value)
    return typeof value === type
  })
}

type Frame = { event: string; data: string } | { retryMs: number }

async function* connectionFrames(
  open: (signal: AbortSignal) => Promise<Response>,
  signal?: AbortSignal
): AsyncGenerator<Frame | { error: unknown }> {
  const controller = new AbortController()
  const abort = () => controller.abort()
  let timer: ReturnType<typeof setTimeout>
  let timedOut = false
  let error: unknown
  const recordActivity = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      timedOut = true
      abort()
    }, IDLE_TIMEOUT_MS)
  }

  signal?.addEventListener('abort', abort, { once: true })
  recordActivity()
  try {
    const response = await open(controller.signal)
    if (response.status === 204) return
    yield* parseFrames(
      readBody(response.body, controller.signal, recordActivity)
    )
    throw new Error('Event stream closed.')
  } catch (cause) {
    error = timedOut ? new Error('Event stream timed out.') : cause
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
    abort()
  }
  if (!signal?.aborted) yield { error }
}

// cross-fetch uses a Node readable body when native Fetch is unavailable.
async function* readBody(
  body: StreamBody,
  signal: AbortSignal,
  recordActivity: () => void
) {
  const reader = 'getReader' in body ? body.getReader() : undefined
  const iterator =
    'getReader' in body ? undefined : body[Symbol.asyncIterator]()
  const cancel = () => {
    if (reader) void reader.cancel().catch(() => {})
    else closeBody(body)
  }
  signal.addEventListener('abort', cancel, { once: true })
  try {
    while (!signal.aborted) {
      const chunk = await (reader ? reader.read() : iterator.next())
      if (chunk.done || signal.aborted) return
      if (chunk.value.length) recordActivity()
      yield chunk.value
    }
  } finally {
    signal.removeEventListener('abort', cancel)
    cancel()
    reader?.releaseLock()
  }
}

async function* parseFrames(
  chunks: AsyncIterable<Uint8Array>
): AsyncGenerator<Frame> {
  const decoder = new TextDecoder()
  let line = ''
  let skipLF = false
  let event = ''
  let data = ''
  for await (const chunk of chunks) {
    const text = decoder.decode(chunk, { stream: true })
    if (!text) continue
    // Keep a partial line across chunks, including CRLF split across reads.
    const endings = /[\r\n]/g
    let start = skipLF && text[0] === '\n' ? 1 : 0
    skipLF = false
    endings.lastIndex = start
    for (let end = endings.exec(text); end; end = endings.exec(text)) {
      line += text.slice(start, end.index)
      if (line.length + data.length > MAX_FRAME_LENGTH)
        throw new Error('Event stream frame is too large.')
      start = endings.lastIndex
      if (end[0] === '\r') {
        if (text[start] === '\n') endings.lastIndex = ++start
        else skipLF = start === text.length
      }
      if (!line) {
        if (data) yield { event: event || 'message', data: data.slice(0, -1) }
        event = ''
        data = ''
      } else {
        const colon = line.indexOf(':')
        const field = colon < 0 ? line : line.slice(0, colon)
        const value = colon < 0 ? '' : line.slice(colon + 1).replace(/^ /, '')
        if (field === 'event') event = value
        if (field === 'data') data += value + '\n'
        if (field === 'retry' && /^[0-9]+$/.test(value))
          yield { retryMs: Number(value) }
      }
      line = ''
    }
    line += text.slice(start)
    if (line.length + data.length > MAX_FRAME_LENGTH)
      throw new Error('Event stream frame is too large.')
  }
  // EOF discards any frame without a terminating blank line.
}

function canRetry(error: unknown): boolean {
  if (error instanceof ApiError) {
    return (
      error.status === 408 ||
      error.status === 429 ||
      (error.status >= 500 && error.status < 600)
    )
  }
  if (error && typeof error === 'object' && 'kind' in error) {
    return error.kind === EErrorOAuth2.ErrorInvalidToken
  }
  return true
}

function closeBody(body: StreamBody | null) {
  if (!body) return
  if ('cancel' in body) void body.cancel().catch(() => {})
  else body.destroy()
}

function abortError() {
  const error = new Error('Event stream request aborted.')
  error.name = 'AbortError'
  return error
}

function untilAborted<T>(
  pending: Promise<T>,
  signal?: AbortSignal
): Promise<T> {
  if (!signal) return pending
  return new Promise((resolve, reject) => {
    const abort = () => reject(abortError())
    signal.addEventListener('abort', abort, { once: true })
    if (signal.aborted) abort()
    void pending
      .then(resolve, reject)
      .finally(() => signal.removeEventListener('abort', abort))
  })
}

function waitForRetry(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.resolve()
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', finish)
      resolve()
    }
    const timer = setTimeout(finish, Math.min(ms, 2 ** 31 - 1))
    signal?.addEventListener('abort', finish, { once: true })
  })
}
