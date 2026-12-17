# KittyCAD JS/TS API library

Fully typed js library, compatible with js and ts.

**Please see [CONTRIBUTING.md](./CONTRIBUTING.md) for how to to publish AND
AN EXPLANATION BEHIND THE DERIVATION PROCESS!**

### [Full documentation here](https://zoo.dev/docs/api?lang=typescript)

### Install

```bash
npm install @kittycad/lib
# or
yarn add @kittycad/lib

## set your token
export ZOO_API_TOKEN=<your token>
```

### Local development

To get started and check that all of the tests pass locally you must `npm install` and `npm run build` otherwise the tests will not pass. 

```
npm install
npm run build
npm run test
```

### Basic example
```typescript
import { Client, file } from '@kittycad/lib';
import fsp from 'fs/promises';

async function main() {
    const client = new Client()
    // zoo.dev/docs/api/get-cad-file-mass?lang=typescript
    const response = await file.create_file_mass({
      client,
      src_format: 'obj',
      material_density_unit: 'kg:m3',
      output_unit: 'g',
      material_density: 0.007,
      body: await fsp.readFile('./example.obj', 'base64'),
    })
    if ('error_code' in response) throw 'error'

    const { status, mass } = response
    console.log(status, mass);
}

main();
```

### Live project events

`events.user_events()` subscribes with the SDK client's base URL and fetch.
Pass a `Client` with a bearer token or OAuth configuration, or omit the token
for browser session cookies. Use one subscription per application session and
abort it when that session ends.

Studio can wire the subscription into its existing project watcher. In this
example, `setStreamReady(true)` schedules a check of the current project and
`invalidate()` schedules or coalesces a check for the matching project.

```typescript
import { Client, events } from '@kittycad/lib'

function watchProjectEvents(
  client: Client,
  watcher: {
    setStreamReady(ready: boolean): void
    invalidate(projectId: string): void
  }
) {
  const controller = new AbortController()
  const done = events.user_events({
    client,
    signal: controller.signal,
    onReady: () => watcher.setStreamReady(true),
    onEvent: (event) => watcher.invalidate(event.project_id),
    onDisconnect: () => watcher.setStreamReady(false),
  }).finally(() => watcher.setStreamReady(false))

  return { done, dispose: () => controller.abort() }
}
```

`onReady` fires after the server activates its subscriptions, including after
every reconnect. Refetch current state then and queue or coalesce notifications
that arrive during the read. `onEvent` receives an `ApiEvent` discriminated by
`type`. For `project_changed`, apply file changes only when the local revision
matches `parent_revision`. A null `changes` list calls for a full manifest
read. Events can be duplicated, reordered, or missed. The server ignores
`Last-Event-ID` and does not replay missed notifications.

The SDK calls `onDisconnect` before retrying after EOF, a network failure,
45 seconds without stream data (including heartbeat comments), or HTTP
408, 429, or 5xx. Retries use exponential backoff and honor `Retry-After`.
Handle the returned promise to detect terminal `ApiError` responses such as
401, 403, or 404. The promise resolves on abort or HTTP 204.

For direct access, `events.user_events_raw({ client, signal })` returns the
authenticated `Response` with its body unread. The caller owns reading or
cancelling the body and deciding when to reconnect.
