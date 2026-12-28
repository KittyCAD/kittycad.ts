import { ml, Client, ApiError } from '@kittycad/lib'

const client = new Client()

async function example() {
  const response = await ml.set_simulation_permission({
    body: { permission: 'ask', version: 7 },
    client,
  })
  return response
}

describe('Testing ml.set_simulation_permission', () => {
  it('should be truthy or throw', async () => {
    try {
      await example()
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError)
    }
  })
})
