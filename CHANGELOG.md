# Changelog

## Unreleased

### Added

- Copilot clients can check `conversation_id.cloud_project_save`, send the
  saved revision in `cloud_project`, and read `cloud_project_saved` receipts.
- Subscribe to typed project notifications with `events.user_events()`.
  It reports server readiness and disconnects and retries transient failures.
  Use `events.user_events_raw()` to read the authenticated response directly.

### Fixed

- Endpoints whose successful OpenAPI responses declare binary bodies or
  `Content-Disposition` return the original `Response` after checking HTTP
  errors. This preserves bytes, content type, filenames, and checksums for
  project archives, thumbnails, saved artifacts, and dataset downloads.
- `ApiError.retryAfterMs` preserves `Retry-After` delays, including HTTP dates.

### Migration

Pass an `onEvent` callback to `events.user_events({ client, onEvent, signal })`
and await the promise to track the subscription's lifetime. To read the response
body yourself, call `events.user_events_raw({ client, signal })`. Use `onReady`
to refetch after the initial connection and each reconnect. See
[Live project events](README.md#live-project-events).

For project archives, thumbnails, and artifacts, and for
`download_execution_job_artifact`, `download_org_dataset_conversion_original`,
and `download_org_dataset_successful_kcl_bulk`, use `response.body`,
`await response.arrayBuffer()`, or `await response.blob()`. Read filenames
from `response.headers.get('content-disposition')` when the endpoint supplies them.

Remove checks for `org_dataset_cloud_projects` from code that uses the
`Feature` union. The API no longer returns that flag. Treat `OAuth2Scope` as
a string because supported scopes now depend on the resource.

All notable changes to this project will be documented in this file.

## v4.5.13

### Fixed

- Pagination helpers now reject malformed page envelopes and missing, blank, or
  repeated continuation tokens instead of silently returning partial results or
  refetching the same page. Legacy arrays are not accepted. Empty pages with a
  valid continuation still advance, and `reset()` preserves the initial cursor.

### Caller guidance

Collect every page before publishing a complete catalog. If `next()` rejects,
propagate that failure rather than exposing previously collected items as a
complete result. HTTP and authentication errors continue to propagate.

## v3.0.0

### Features

- Pagination helpers: generate snake_case pager helpers for list endpoints
  that return `*ResultsPage` with `items` and `next_page`.
  - New helpers: `<operationId>_pager(params)` under each tag, e.g.
    `users.list_users_pager`, `api_calls.list_api_calls_pager`.
  - Generic utilities exported from root: `Pager` and `createPager`.
  - Examples: generated example files now include an `example_pager()` usage
    snippet (type-checked by `tsc`).
- WebSocket endpoints: add generated clients for
  `ml_copilot_ws`, `ml_reasoning_ws`, and `modeling_commands_ws`.
- Handlebars templates: migrate generator to Handlebars-based templates for
  REST, multipart, and WebSocket operations (`src/templates/*.hbs`).
- Example generation: create per-endpoint example tests in `__tests__/gen` for
  REST and WS endpoints.
- Error handling helpers: introduce `ApiError` and `throwIfNotOk` utilities for
  consistent HTTP error surfaces. (src/errors.ts)
- Top-level types: re-export all schema types from the package root so you can
  `import type { User } from '@kittycad/lib'` instead of `Models['User']`.
  - Aliases to avoid name collisions: `ApiError` (model) → `ApiErrorModel`,
    and `Error` (error-body model) → `ApiErrorBody`.

### Improvements

- Client injection: REST and WS code now honor `client.baseUrl` and
  `client.fetch` (useful in SSR/Next.js). Falls back to env and global fetch.
- JSDoc: add rich JSDoc to generated functions and models, including
  `@property` docs for params and typed `@returns`.
- 204 responses: endpoints declaring `204` are typed as `void` and skip
  JSON parsing.
- Pager naming: use snake_case for helper names to match the rest of the SDK.
- Windows TLS root CAs: refine dynamic import for `win-ca` with typed
  indirection and `NodeJS.Process` narrowing. (src/client.ts)
- WebSocket binary parsing: add robust ArrayBufferView detection and safer BSON
  fallbacks; avoid global `any`/`Buffer` guards. (src/templates/ws.hbs)
- Generator resiliency: better request/response type collection, multipart
  handling, and spec patch emission. (src/apiGen.ts)
- Formatting and linting: apply Biome formatting across generated sources.

### Breaking Changes

- Type strictness: remove explicit `any` from generated and template code.
  - Models generator now falls back to `unknown` (not `any`) for ambiguous
    OpenAPI shapes, and uses `Record<string, unknown>` instead of bare
    `object` for index signatures. (src/modelsGen.ts)
  - WebSocket template no longer uses `any` internally; it narrows binary
    payloads and returns `Res` with typed parsing. (src/templates/ws.hbs)

### Regenerated SDK

- Regenerate `src/api/**` and `src/models.ts` from `spec.json` to reflect the
  above template and typing changes. This touches many files; behavior is
  unchanged aside from stricter TypeScript types.

### Migration Guide

- If your application relied on permissive `any` fields, you may see new
  TypeScript errors. Prefer safe narrowing, type guards, or an explicit cast to
  the expected type.

  Before:

  ```ts
  // `output` previously typed as any
  doStuff(resp.output.foo)
  ```

  After:

  ```ts
  // `output` is now unknown
  const out = resp.output as { foo: string }
  doStuff(out.foo)
  ```

- You can now import types directly from the root:

  ```ts
  // Before
  import type { Models } from '@kittycad/lib'
  type User = Models['User']

  // After
  import type { User, ApiErrorModel, ApiErrorBody } from '@kittycad/lib'
  ```

- WebSocket usage still uses generics to control payload shapes:

  ```ts
  const conn = new SomeWs<{ type: 'ping' }, { type: 'pong' }>({ client })
  ```

- If you need permissive behavior, cast at the call site instead of loosening
  library types.
