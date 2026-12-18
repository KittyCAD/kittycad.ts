import { payments, Client, ApiError } from '@kittycad/lib'

const client = new Client()

async function example() {
  const response = await payments.quote_user_bundle({
    body: { bundle_id: 'A UUID usually v4 or v7' },
    client,
  })
  return response
}

describe('Testing payments.quote_user_bundle', () => {
  it('should be truthy or throw', async () => {
    try {
      await example()
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError)
    }
  })
})
