import { vi } from 'vitest'
import { Client } from '../src/client'
import { user_events_raw } from '../src/api/events/user_events'
import downloadExecutionJobArtifact from '../src/api/executor/download_execution_job_artifact'
import downloadOrgDatasetConversionOriginal from '../src/api/orgs/download_org_dataset_conversion_original'
import downloadOrgDatasetSuccessfulKclBulk from '../src/api/orgs/download_org_dataset_successful_kcl_bulk'
import downloadProjectArtifact from '../src/api/projects/download_project_artifact'
import downloadProject from '../src/api/projects/download_project'
import downloadPublicProject from '../src/api/projects/download_public_project'
import downloadProjectVersion from '../src/api/projects/download_project_version'
import getProjectThumbnail from '../src/api/projects/get_project_thumbnail'
import getPublicProjectThumbnail from '../src/api/projects/get_public_project_thumbnail'
import getProjectVersionThumbnail from '../src/api/projects/get_project_version_thumbnail'

const id = '00000000-0000-0000-0000-000000000001'
const version_id = '00000000-0000-0000-0000-000000000002'
const endpoints = [
  {
    name: 'execution job artifact',
    call: (client: Client) =>
      downloadExecutionJobArtifact({ client, id, artifact_id: id }),
  },
  {
    name: 'dataset original',
    call: (client: Client) =>
      downloadOrgDatasetConversionOriginal({ client, id, conversion_id: id }),
  },
  {
    name: 'dataset KCL archive',
    call: (client: Client) =>
      downloadOrgDatasetSuccessfulKclBulk({ client, id }),
  },
  {
    name: 'version artifact',
    call: (client: Client) =>
      downloadProjectArtifact({ client, id, version_id, artifact_id: id }),
  },
  {
    name: 'owner archive',
    call: (client: Client) => downloadProject({ client, id, format: 'zip' }),
  },
  {
    name: 'public archive',
    call: (client: Client) =>
      downloadPublicProject({ client, id, format: 'zip' }),
  },
  {
    name: 'version archive',
    call: (client: Client) =>
      downloadProjectVersion({ client, id, version_id, format: 'zip' }),
  },
  {
    name: 'owner thumbnail',
    call: (client: Client) => getProjectThumbnail({ client, id }),
  },
  {
    name: 'public thumbnail',
    call: (client: Client) => getPublicProjectThumbnail({ client, id }),
  },
  {
    name: 'version thumbnail',
    call: (client: Client) =>
      getProjectVersionThumbnail({ client, id, version_id }),
  },
]

describe.each(endpoints)('$name', ({ call }) => {
  it('preserves binary bytes and response headers without consuming the body', async () => {
    const bytes = new Uint8Array([0, 255, 128, 80, 75, 3, 4])
    const response = new Response(bytes, {
      headers: {
        'content-type': 'application/octet-stream',
        'content-disposition': 'attachment; filename="project.zip"',
      },
    })
    const client = new Client({ fetch: async () => response })
    const result = await call(client)
    expect(result).toBe(response)
    expect(result.bodyUsed).toBe(false)
    expect(result.headers.get('content-disposition')).toBe(
      'attachment; filename="project.zip"'
    )
    expect(new Uint8Array(await result.arrayBuffer())).toEqual(bytes)
  })

  it.each([400, 401, 404, 409, 429, 503])(
    'preserves HTTP %i errors before returning binary bodies',
    async (status) => {
      const client = new Client({
        fetch: async () =>
          Response.json(
            { message: 'Request failed', error_code: 'Conflict' },
            { status, headers: { 'Retry-After': '7' } }
          ),
      })
      await expect(call(client)).rejects.toMatchObject({
        status,
        message: 'Request failed',
        error_code: 'Conflict',
        retryAfterMs: 7000,
      })
    }
  )

  it('keeps a seven-second response pending and returns its late binary body', async () => {
    vi.useFakeTimers()
    try {
      const gate = Promise.withResolvers<Response>()
      const request = vi.fn(async () => gate.promise)
      const client = new Client({ fetch: request })
      const resolved = vi.fn()
      const pending = call(client).then(resolved)
      await vi.advanceTimersByTimeAsync(7000)
      expect(resolved).not.toHaveBeenCalled()
      expect(request).toHaveBeenCalledTimes(1)
      const response = new Response(new Uint8Array([255]))
      gate.resolve(response)
      await pending
      expect(resolved).toHaveBeenCalledWith(response)
      expect(new Uint8Array(await response.arrayBuffer())).toEqual(
        new Uint8Array([255])
      )
    } finally {
      vi.useRealTimers()
    }
  })
})

it('returns the live project event stream without reading its body', async () => {
  const response = new Response('event: ready\ndata: {}\n\n', {
    headers: { 'content-type': 'text/event-stream' },
  })
  const client = new Client({ fetch: async () => response })
  const result = await user_events_raw({ client })
  expect(result).toBe(response)
  expect(result.bodyUsed).toBe(false)
  await result.body?.cancel()
})
