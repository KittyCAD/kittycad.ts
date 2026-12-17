import { Client, events } from '@kittycad/lib'

const client = new Client({
  fetch: async () => new Response(null, { status: 204 }),
})
const controller = new AbortController()

function example() {
  return events.user_events({
    client,
    signal: controller.signal,
    onReady() {
      // Read current state after the initial connection and every reconnect.
    },
    onEvent(event) {
      console.log(event)
    },
    onDisconnect(error) {
      console.error(error)
    },
  })
}

it('finishes the SSE subscription on HTTP 204', async () => {
  await expect(example()).resolves.toBeUndefined()
})
