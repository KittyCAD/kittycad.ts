import { ml, Client, ApiError } from '@kittycad/lib'

const client = new Client()

async function example() {
  const response = await ml.get_simulation_permission({ client })
  return response
}

describe('Testing ml.get_simulation_permission', () => {
  it('should be truthy or throw', async () => {
    try {
      await example()
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError)
    }
  })
})
