import { PassThrough } from 'node:stream'
import { ApiError, Client, events, type ApiEvent } from '@kittycad/lib'
import { Response as CrossFetchResponse } from 'cross-fetch'
import { afterEach, beforeEach, expect, expectTypeOf, it, vi } from 'vitest'

const ready = 'event: ready\ndata: {}\n\n'
const saved = {
  type: 'project_changed',
  id: 'event-1',
  created_at: '2026-12-17T12:00:00Z',
  project_id: 'project-1',
  revision: 'revision-1',
  parent_revision: null,
  changes: null,
} satisfies ApiEvent

function eventFrame(event: ApiEvent) {
  return `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`
}

function stream() {
  let controller: ReadableStreamDefaultController<Uint8Array>
  const cancel = vi.fn()
  const body = new ReadableStream<Uint8Array>({
    start(value) {
      controller = value
    },
    cancel,
  })
  const response = new Response(body, {
    headers: { 'Content-Type': 'Text/Event-Stream; charset=UTF-8' },
  })
  return {
    body,
    response,
    cancel,
    end: () => controller.close(),
    fail: () => controller.error(new TypeError('connection reset')),
    send(data: string | Uint8Array) {
      controller.enqueue(
        typeof data === 'string' ? new TextEncoder().encode(data) : data
      )
    },
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(Math, 'random').mockReturnValue(0)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('opens the raw stream with the injected URL, fetch, bearer token, and signal', async () => {
  const source = stream()
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValue(source.response)
  const client = new Client({
    baseUrl: 'https://example.test/api///',
    token: 'token',
    fetch,
  })
  const { signal } = new AbortController()

  await expect(events.user_events_raw({ client, signal })).resolves.toBe(
    source.response
  )
  expect(fetch).toHaveBeenCalledExactlyOnceWith(
    'https://example.test/api/user/events',
    {
      method: 'GET',
      headers: { Accept: 'text/event-stream', Authorization: 'Bearer token' },
      credentials: 'omit',
      cache: 'no-store',
      signal,
    }
  )
  expect(source.response.bodyUsed).toBe(false)
  await source.response.body.cancel()
})

it('uses browser session cookies without an authorization header', async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', fetcher)
  await events.user_events({ onEvent: vi.fn() })
  expect(fetcher).toHaveBeenCalledExactlyOnceWith(
    'https://api.zoo.dev/user/events',
    expect.objectContaining({
      credentials: 'include',
      headers: { Accept: 'text/event-stream' },
    })
  )
})

it('uses the OAuth-decorated fetch and gets a fresh token on reconnect', async () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() })
  const first = stream()
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(first.response)
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
  const client = new Client({
    clientId: 'client',
    redirectUrl: 'https://app.example.test',
    fetch: fetcher,
  })
  vi.spyOn(client.oauth2, 'getAccessToken')
    .mockResolvedValueOnce({ token: { value: 'original', expiry: '' } })
    .mockResolvedValueOnce({ token: { value: 'refreshed', expiry: '' } })
  const result = events.user_events({ client, onEvent: vi.fn() })
  first.end()
  await vi.advanceTimersByTimeAsync(1_000)
  await result
  expect(fetcher.mock.calls.map(([, init]) => init.headers)).toEqual([
    { Accept: 'text/event-stream', Authorization: 'Bearer original' },
    { Accept: 'text/event-stream', Authorization: 'Bearer refreshed' },
  ])
  expect(fetcher.mock.calls[1][1].credentials).toBe('omit')
})

it('emits ready once and decodes split UTF-8, CRLF, CR, LF, and multiline data', async () => {
  const source = stream()
  const client = new Client({ fetch: async () => source.response })
  const controller = new AbortController()
  const order: string[] = []
  const onEvent = vi.fn<(event: ApiEvent) => void>()
  const result = events.user_events({
    client,
    signal: controller.signal,
    onReady: () => order.push('ready'),
    onEvent(event) {
      expectTypeOf(event).toEqualTypeOf<ApiEvent>()
      if (event.type === 'project_changed') {
        expectTypeOf(event.revision).toEqualTypeOf<string>()
        expectTypeOf(event.changes).toEqualTypeOf<
          import('../src/models').ProjectFileChange[] | null | undefined
        >()
      }
      order.push(event.type)
      onEvent(event)
    },
  })
  const changed: ApiEvent = {
    ...saved,
    changes: [{ relative_path: 'piñata.kcl', file_id: null, sha256: null }],
  }
  const bytes = new TextEncoder().encode(
    '\uFEFF' +
      eventFrame(saved) +
      'event: ready\r\ndata: {}\r\n\r\n' +
      ready +
      ': heartbeat\r\r' +
      'event: project_changed\rdata: {\rdata:' +
      JSON.stringify(changed).slice(1) +
      '\r\r' +
      'event: project_metadata_changed\ndata: invalid json\n\n' +
      'event: project_changed\ndata: {"type":"project_changed"}\n\n' +
      eventFrame({ ...saved, project_id: 123 as unknown as string }) +
      'event: future_event\ndata: {"type":"future_event"}\n\n' +
      eventFrame(saved)
  )
  for (const byte of bytes) source.send(Uint8Array.of(byte))
  await vi.advanceTimersByTimeAsync(0)
  expect(order).toEqual(['ready', 'project_changed', 'project_changed'])
  expect(onEvent.mock.calls).toEqual([[changed], [saved]])

  controller.abort()
  await result
  expect(source.cancel).toHaveBeenCalledOnce()
  expect(source.body.locked).toBe(false)
  expect(vi.getTimerCount()).toBe(0)
})

it('reconnects after EOF or a stream error and refires ready without replaying an ID', async () => {
  const first = stream()
  const second = stream()
  const third = stream()
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(first.response)
    .mockResolvedValueOnce(second.response)
    .mockResolvedValueOnce(third.response)
  const client = new Client({ fetch: fetcher, token: 'first-token' })
  const controller = new AbortController()
  const onReady = vi.fn()
  const onDisconnect = vi.fn()
  const onEvent = vi.fn()
  const result = events.user_events({
    client,
    signal: controller.signal,
    onReady,
    onDisconnect,
    onEvent,
  })

  first.send(ready + 'id: event-1\n' + eventFrame(saved).slice(0, -1))
  first.end()
  await vi.advanceTimersByTimeAsync(999)
  expect(onReady).toHaveBeenCalledOnce()
  expect(onEvent).not.toHaveBeenCalled()
  expect(onDisconnect).toHaveBeenCalledWith(new Error('Event stream closed.'))
  expect(fetcher).toHaveBeenCalledOnce()

  client.token = 'second-token'
  await vi.advanceTimersByTimeAsync(1)
  expect(fetcher.mock.calls[1][1].headers).toEqual({
    Accept: 'text/event-stream',
    Authorization: 'Bearer second-token',
  })
  second.send(ready)
  await vi.advanceTimersByTimeAsync(0)
  second.fail()
  await vi.advanceTimersByTimeAsync(1_000)
  expect(onDisconnect).toHaveBeenLastCalledWith(
    new TypeError('connection reset')
  )
  expect(fetcher).toHaveBeenCalledTimes(3)
  third.send(ready)
  await vi.advanceTimersByTimeAsync(0)
  expect(onReady).toHaveBeenCalledTimes(3)
  controller.abort()
  await result
})

it('counts heartbeat comments as activity and reconnects after a stall', async () => {
  const source = stream()
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(source.response)
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
  const onDisconnect = vi.fn()
  const result = events.user_events({
    client: new Client({ fetch: fetcher }),
    onEvent: vi.fn(),
    onDisconnect,
  })
  source.send(ready)
  await vi.advanceTimersByTimeAsync(30_000)
  source.send(': heartbeat\n\n')
  await vi.advanceTimersByTimeAsync(44_999)
  expect(onDisconnect).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(onDisconnect).toHaveBeenCalledWith(
    new Error('Event stream timed out.')
  )
  expect(source.cancel).toHaveBeenCalledOnce()
  await vi.advanceTimersByTimeAsync(1_000)
  await result
})

it('uses the server retry field and ignores invalid retry fields', async () => {
  const source = stream()
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(source.response)
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
  const result = events.user_events({
    client: new Client({ fetch: fetcher }),
    onEvent: vi.fn(),
  })
  source.send('retry: 2500\nretry: 1e3\n' + ready)
  source.end()
  await vi.advanceTimersByTimeAsync(2_499)
  expect(fetcher).toHaveBeenCalledOnce()
  await vi.advanceTimersByTimeAsync(1)
  await result
  expect(fetcher).toHaveBeenCalledTimes(2)
})

it('backs off before readiness, honors Retry-After, and cancels a pending retry', async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockRejectedValueOnce(new TypeError('offline'))
    .mockResolvedValueOnce(new Response('unavailable', { status: 503 }))
    .mockResolvedValueOnce(
      new Response('slow down', {
        status: 429,
        headers: { 'Retry-After': '10' },
      })
    )
    .mockRejectedValueOnce(new TypeError('offline again'))
  const controller = new AbortController()
  const onDisconnect = vi.fn()
  const result = events.user_events({
    client: new Client({ fetch: fetcher }),
    signal: controller.signal,
    onEvent: vi.fn(),
    onDisconnect,
  })
  await vi.advanceTimersByTimeAsync(1_000)
  expect(fetcher).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(1_999)
  expect(fetcher).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(1)
  expect(onDisconnect).toHaveBeenLastCalledWith(
    expect.objectContaining({ status: 429, retryAfterMs: 10_000 })
  )
  await vi.advanceTimersByTimeAsync(9_999)
  expect(fetcher).toHaveBeenCalledTimes(3)
  await vi.advanceTimersByTimeAsync(1)
  expect(fetcher).toHaveBeenCalledTimes(4)

  controller.abort()
  await result
  expect(vi.getTimerCount()).toBe(0)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(fetcher).toHaveBeenCalledTimes(4)
})

it('cancels an in-flight connection and cleans up a late response', async () => {
  const source = stream()
  const pending = Promise.withResolvers<Response>()
  const fetcher = vi.fn<typeof fetch>().mockReturnValue(pending.promise)
  const client = new Client({ fetch: fetcher })
  const controller = new AbortController()
  const onReady = vi.fn()
  const result = events.user_events({
    client,
    signal: controller.signal,
    onReady,
    onEvent: vi.fn(),
  })
  controller.abort()
  await result
  expect(fetcher.mock.calls[0][1].signal.aborted).toBe(true)
  pending.resolve(source.response)
  await vi.advanceTimersByTimeAsync(0)
  expect(source.cancel).toHaveBeenCalledOnce()
  expect(onReady).not.toHaveBeenCalled()
  await events.user_events({
    client,
    signal: controller.signal,
    onEvent: vi.fn(),
  })
  expect(fetcher).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
})

it.each([401, 403, 404])(
  'surfaces terminal HTTP %i with SDK error details',
  async (status) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          message: 'Stream unavailable',
          error_code: 'forbidden',
          request_id: 'req-1',
        }),
        { status }
      )
    )
    const client = new Client({ fetch: fetcher })
    const result = events.user_events({ client, onEvent: vi.fn() })
    await expect(result).rejects.toBeInstanceOf(ApiError)
    await expect(result).rejects.toMatchObject({
      status,
      message: 'Stream unavailable',
      error_code: 'forbidden',
      request_id: 'req-1',
    })
    expect(fetcher).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(0)
  }
)

it('rejects a successful non-SSE response and cancels its body', async () => {
  const source = stream()
  const response = new Response(source.body, {
    headers: { 'Content-Type': 'text/html' },
  })
  const client = new Client({ fetch: async () => response })
  await expect(
    events.user_events({ client, onEvent: vi.fn() })
  ).rejects.toMatchObject({
    status: 200,
    message: 'Expected a text/event-stream response.',
  })
  expect(source.cancel).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
})

it('reads and cancels a cross-fetch Node stream body', async () => {
  const body = new PassThrough()
  const response = new CrossFetchResponse(body as unknown as BodyInit, {
    headers: { 'Content-Type': 'text/event-stream' },
  })
  const controller = new AbortController()
  const onEvent = vi.fn()
  const result = events.user_events({
    client: new Client({ fetch: async () => response }),
    signal: controller.signal,
    onEvent,
  })
  body.write(ready + eventFrame(saved))
  await vi.advanceTimersByTimeAsync(0)
  expect(onEvent).toHaveBeenCalledExactlyOnceWith(saved)
  controller.abort()
  await result
  expect(body.destroyed).toBe(true)
})
